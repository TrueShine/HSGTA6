// Static district meshes may extend well beyond the tile that owns them.
// Use their actual vertices, including bridges, canopies and train tracks.
export function meshBox(mesh){
  if(!mesh.f||!mesh.count)return null
  const {f,count}=mesh
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
  for(let i=0;i<count*6;i+=6){
    x0=Math.min(x0,f[i]);y0=Math.min(y0,f[i+1]);z0=Math.min(z0,f[i+2])
    x1=Math.max(x1,f[i]);y1=Math.max(y1,f[i+1]);z1=Math.max(z1,f[i+2])
  }
  return {x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,
    w:(x1-x0)*.5,h:(y1-y0)*.5,d:(z1-z0)*.5}
}

// Test the support point against each homogeneous clipping plane. A
// conservative world box covers rotation, nonuniform scale and damaged panels.
export function inView(obj,m){
  const b=obj.mesh.box
  if(!b)return true
  const t=obj.model
  const x=t[0]*b.x+t[4]*b.y+t[8]*b.z+t[12]
  const y=t[1]*b.x+t[5]*b.y+t[9]*b.z+t[13]
  const z=t[2]*b.x+t[6]*b.y+t[10]*b.z+t[14]
  const pad=obj.damage?.length?1.12:.045
  const w=Math.abs(t[0])*b.w+Math.abs(t[4])*b.h+Math.abs(t[8])*b.d+pad
  const h=Math.abs(t[1])*b.w+Math.abs(t[5])*b.h+Math.abs(t[9])*b.d+pad
  const d=Math.abs(t[2])*b.w+Math.abs(t[6])*b.h+Math.abs(t[10])*b.d+pad
  const depth=m[3]*x+m[7]*y+m[11]*z+m[15]
  for(let i=0;i<3;i++){
    const c=m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12]
    if(depth+c<0&&depth+c+Math.abs(m[3]+m[i])*w+Math.abs(m[7]+m[4+i])*h+Math.abs(m[11]+m[8+i])*d<0)return false
    if(depth-c<0&&depth-c+Math.abs(m[3]-m[i])*w+Math.abs(m[7]-m[4+i])*h+Math.abs(m[11]-m[8+i])*d<0)return false
  }
  return true
}
