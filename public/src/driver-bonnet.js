import {Mesh} from './mesh.js'
import {pose} from './math.js'
import {finishNormals} from './finish.js'
import {cabinFit,driverEye} from './seat-fit.js'

// Slice the rendered car at the base of its windscreen. Keep the real wheel
// shoulders, panel gaps, intakes, centre crest and paint even on a convertible.
// Only this small triangle set is retained in the active cockpit's GPU buffer.
function clipAtCowl(points,limit){
  const out=[]
  let a=points[2]
  for(const b of points){
    if((a[2]<=limit)!==(b[2]<=limit)){
      const t=(limit-a[2])/(b[2]-a[2])
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,limit])
    }
    if(b[2]<=limit)out.push(b)
    a=b
  }
  return out
}

export function driverBonnet(type,spec,body){
  const [x,y,z]=driverEye(type,spec)
  const near=Math.min(z-.92,(cabinFit(type)?.front??-spec.length*.257)-.025)
  const {f,u}=body,deck=new Mesh()
  let tangent=1
  for(let i=0;i<body.count*6;i+=18){
    const mat=u[i+3]>>>24
    if(mat!==0&&mat!==1&&mat!==6)continue
    if(Math.min(f[i+2],f[i+8],f[i+14])>=near)continue
    const faces=[i,i+6,i+12].map(j=>[f[j],f[j+1],f[j+2]])
    const points=clipAtCowl(faces,near)
    if(points.length<3||points.every(p=>y-p[1]>.455*(z-p[2])))continue
    // Exclude any pillars projecting forward of the nominal windscreen.
    if(points.some(p=>y-p[1]<.063*(z-p[2])))continue
    if(mat===1)for(const p of points)tangent=Math.min(tangent,(p[1]-y)/(p[2]-z))
    for(let j=2;j<points.length;j++)deck.tri(points[0],points[j-1],points[j],u[i+4],mat)
  }
  // Small eye-relief adjustment for very low seats. Preserve all the hood
  // creases instead of flattening tall points against the driver's sightline.
  const limit=type==='phantom'||type==='dawn'?.194:.170
  const tilt=Math.max(0,limit-tangent)+Math.min(0,.252-tangent)*.56
  // Stay in body coordinates so the common dent shader samples collision
  // points in exactly the same x/z positions as the exterior. Only the
  // mounting height is corrected. The dashboard and hands are independent.
  for(let i=0;i<deck.count*6;i+=6){
    const depth=deck.f[i+2]-z
    deck.f[i+1]=Math.min(y+depth*.158,deck.f[i+1]+depth*tilt)
  }
  finishNormals(deck)
  return {deck,offset:pose(-x,-y,-z)}
}
