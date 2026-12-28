// Use the same triangulated roofs and rooftop fittings that the player sees.
import {building} from './architecture.js'
import {Mesh} from './mesh.js'
import {inRing} from './math.js'

const cache=new WeakMap(),noSigns={writer:()=>()=>{}}
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const area=p=>p.slice(2).reduce((sum,v,i)=>sum+cross(p[0],p[i+1],v),0)

function surfaces(w,b){
  if(cache.has(b))return cache.get(b)
  const mesh=new Mesh(),flat=[],above=[],h=b.y+b.height
  building(mesh,noSigns,w,b,true)
  for(let i=0;i<mesh.count*6;i+=18){
    const y=[mesh.f[i+1],mesh.f[i+7],mesh.f[i+13]]
    const level=y.every(n=>Math.abs(n-h)<.003)
    if(!level&&Math.max(...y)<=h+.035)continue
    const tri=[0,6,12].map(j=>[mesh.f[i+j],mesh.f[i+j+2]])
    if(level){
      const a=area(tri)
      if(a<-.0001)flat.push(tri.reverse()) // upward face, counterclockwise in XZ after reversal
    }else{
      const xs=tri.map(p=>p[0]),zs=tri.map(p=>p[1])
      above.push({tri,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)})
    }
  }
  const result={flat,above}
  cache.set(b,result)
  return result
}

// Clip a convex polygon by a directed line, retaining the indicated half-plane.
function clip(poly,a,b,side){
  const out=[]
  let prev=poly.at(-1),prevD=cross(a,b,prev)*side
  for(const next of poly){
    const d=cross(a,b,next)*side
    if((d<0)!==(prevD<0)){
      const t=prevD/(prevD-d)
      out.push([prev[0]+(next[0]-prev[0])*t,prev[1]+(next[1]-prev[1])*t])
    }
    if(d>=0)out.push(next)
    prev=next;prevD=d
  }
  return out
}

function intersection(triangle,corners){
  let hit=triangle
  for(let k=0;k<corners.length&&hit.length;k++)
    hit=clip(hit,corners[k],corners[(k+1)%corners.length],1)
  return hit
}

function fullySupported(flat,corners){
  // Subtract supporting triangles from the load footprint. This also catches
  // concave roof notches that lie between two supported corners.
  let gaps=[corners]
  for(const tri of flat){
    const pending=[]
    for(const gap of gaps){
      let rest=gap
      for(let k=0;k<3&&rest.length;k++){
        const a=tri[k],d=tri[(k+1)%3]
        const outside=clip(rest,a,d,-1)
        if(Math.abs(area(outside))>1e-7)pending.push(outside)
        rest=clip(rest,a,d,1)
      }
    }
    gaps=pending
    if(!gaps.length)break
  }
  return !gaps.length
}

export function roofSupport(w,b,x,z,heading,spec,rolling=false){
  const c=Math.cos(heading),s=Math.sin(heading)
  if(!rolling&&!inRing(b.ring,x,z))return 'edge'
  let corners
  if(spec){
    const width=spec.width/2+.06,length=spec.length/2+.06
    corners=[[-width,-length],[width,-length],[width,length],[-width,length]]
      .map(([u,v])=>[x+u*c-v*s,z+u*s+v*c])
  }else{
    // Circumscribe the 28 cm walking radius, with less than 6 mm excess.
    const r=.28/Math.cos(Math.PI/16)
    corners=Array.from({length:16},(_,i)=>[x+r*Math.cos(i*Math.PI/8),z+r*Math.sin(i*Math.PI/8)])
  }
  if(!rolling&&!corners.every(([px,pz])=>inRing(b.ring,px,pz)))return 'edge'
  const {flat,above}=surfaces(w,b)
  // During a rolling exit the sill can still rest on the slab after an axle
  // leaves it. Begin the vertical drop once the body clears the actual edge.
  const supported=rolling?flat.some(tri=>Math.abs(area(intersection(tri,corners)))>1e-7):
    fullySupported(flat,corners)
  if(!supported)return 'edge'
  const xs=corners.map(p=>p[0]),zs=corners.map(p=>p[1])
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs)
  for(const item of above){
    if(item.maxX<minX||item.minX>maxX||item.maxZ<minZ||item.minZ>maxZ)continue
    if(intersection(item.tri,corners).length)return 'obstacle'
  }
  return 'clear'
}

export function roofAt(w,x,z,heading,spec){
  let best=null
  for(const b of w.homes.at(x,z)){
    if((!best||b.y+b.height>best.y+best.height)&&roofSupport(w,b,x,z,heading,spec)==='clear')best=b
  }
  return best
}
