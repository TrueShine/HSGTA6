import {clamp,mix,smooth,TAU,pose} from './math.js'

export const loop={x:-137,z:1029,exitZ:1039,radius:15,width:7.6,start:-57,end:-199,apron:8,segments:112,skin:.24}
export const loopStart={x:loop.start,z:loop.z,heading:-Math.PI/2,lift:0}
export const loopLength=TAU*loop.radius

// Distance increases west along the approach. Depth extends outwards into
// the track bed. The lane changes over the top so both mouths lie flat.
export function loopPoint(w,d,across=0,depth=0){
  const base=w.height(loop.x,loop.z)+.035,r=loop.radius
  if(d<0||d>loopLength){
    const entry=d<0,offset=entry?d:d-loopLength
    const x=loop.x-offset,z=(entry?loop.z:loop.exitZ)+across
    const y=mix(base,w.height(x,z)+.035,smooth(0,loop.apron,Math.abs(offset)))
    return [x,y-depth,z]
  }
  const angle=d/r,z=mix(loop.z,loop.exitZ,smooth(.28,.72,d/loopLength))+across
  return [loop.x-(r+depth)*Math.sin(angle),base+r-(r+depth)*Math.cos(angle),z]
}

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const n=Math.hypot(...a);return n<1e-8?null:a.map(v=>v/n)}
const difference=(a,b)=>a.map((v,i)=>v-b[i])
const radius=(axis,edges)=>Math.abs(dot(axis,edges[0]))+Math.abs(dot(axis,edges[1]))+Math.abs(dot(axis,edges[2]))
const panelsByWorld=new WeakMap()

// Each finite slab uses the two painted edges, the asphalt and its underside.
function panels(w){
  let list=panelsByWorld.get(w)
  if(list)return list
  list=[]
  const arc=Array.from({length:loop.segments+1},(_,i)=>loopLength*i/loop.segments)
  const ds=[-loop.apron,-loop.apron/2,...arc,loopLength+loop.apron/2,loopLength+loop.apron]
  const add=(start,end,across,depth,halfWidth,thickness,road=false)=>{
    const a=loopPoint(w,start,across,depth),b=loopPoint(w,end,across,depth),step=difference(b,a)
    const normal=unit([step[1],-step[0],0]),zAxis=[0,0,1]
    const edges=[step.map(v=>v*.5),[0,0,halfWidth],normal.map(v=>-v*thickness*.5)]
    const center=a.map((n,k)=>(n+b[k])*.5+edges[2][k])
    const directions=[unit(step),zAxis,normal]
    const axes=[normal,unit(cross(normal,directions[0])),unit(cross(zAxis,normal))]
    const extent=center.map((_,k)=>edges.reduce((v,edge)=>v+Math.abs(edge[k]),0))
    list.push({center,edges,directions,axes,extent,normal,road,d:(start+end)*.5})
  }
  const half=loop.width/2
  for(let i=1;i<ds.length;i++)add(ds[i-1],ds[i],0,0,half,loop.skin,true)
  // Match the two steel edge beams, outer orange flanges and intermittent
  // transverse members. The bays between those members stay hollow.
  for(let i=0;i<loop.segments;i+=2){
    for(const side of [-1,1]){
      add(arc[i],arc[i+2],side*(half+.13),loop.skin-.13,.13,.26)
      add(arc[i],arc[i+2],side*(half+.47),.85,.06,.52)
      add(arc[i],arc[i+2],side*(half+.47),1.06,.16,.32)
    }
    if(i%4===0)add(Math.max(0,arc[i]-.14),arc[i]+.14,0,.21,half+.1,.28)
  }
  panelsByWorld.set(w,list)
  return list
}

// Sweep the chassis against a ribbon panel on all separating axes. This keeps
// contact continuous at mobile frame rates without filling the open loop.
function sweepPanel(panel,center,delta,carAxes,carEdges){
  const offset=difference(center,panel.center)
  let enter=-Infinity,leave=1,entryNormal,nearest=Infinity,escape
  const clip=axis=>{
    if(!axis)return true
    const extent=radius(axis,panel.edges)+radius(axis,carEdges)
    const start=dot(offset,axis),velocity=dot(delta,axis)
    const overlap=extent-Math.abs(start)
    if(overlap<nearest){nearest=overlap;escape=axis.map(v=>v*Math.sign(start||1))}
    if(Math.abs(velocity)<1e-9)return overlap>=0
    const t1=(-extent-start)/velocity,t2=(extent-start)/velocity,first=Math.min(t1,t2)
    if(first>enter){enter=first;entryNormal=axis.map(v=>-v*Math.sign(velocity))}
    leave=Math.min(leave,Math.max(t1,t2))
    return leave>=0&&enter<=leave
  }
  for(const axis of panel.axes)if(!clip(axis))return null
  for(const axis of carAxes)if(!clip(axis))return null
  for(const u of panel.directions)for(const v of carAxes)if(!clip(unit(cross(u,v))))return null
  // Backing away from an existing contact always remains possible.
  const normal=enter>=0?entryNormal:escape
  if(!normal||dot(normal,delta)>=-1e-8)return null
  return {t:Math.max(0,enter),normal,overlap:enter<0?nearest:0,panel}
}

export function sweepLoopTrack(p,spec,from,to){
  const padding=spec.length*.55+1
  if(Math.min(from.x,to.x)>loop.x+loop.radius+padding||Math.max(from.x,to.x)<loop.x-loop.radius-padding||
    Math.min(from.z,to.z)>loop.exitZ+loop.width/2+padding||Math.max(from.z,to.z)<loop.z-loop.width/2-padding)return null
  const nextY=to.y??p.w.height(to.x,to.z)+(p.lift||0)
  const height=spec.height??(p.type==='bus'?3.4:1.5),midY=p.w.height(loop.x,loop.z)+loop.radius+.035
  if(Math.min(from.y,nextY)>midY+loop.radius+padding||Math.max(from.y,nextY)<midY-loop.radius-padding)return null
  const frame=pose(0,0,0,p.heading,p.pitch||0,p.roll||0)
  const carAxes=[0,4,8].map(i=>[frame[i],frame[i+1],frame[i+2]])
  const sizes=[spec.width*.47,height*.43,spec.length*.42]
  const carEdges=carAxes.map((axis,i)=>axis.map(n=>n*sizes[i]))
  const delta=[to.x-from.x,nextY-from.y,to.z-from.z]
  const center=[from.x,from.y+.045+height*.5,from.z]
  const middle=center.map((n,k)=>n+delta[k]/2)
  const bounds=middle.map((_,k)=>Math.abs(delta[k]/2)+carEdges.reduce((v,e)=>v+Math.abs(e[k]),0))
  let best=null
  for(const panel of panels(p.w)){
    if(Math.abs(panel.center[0]-middle[0])>panel.extent[0]+bounds[0]+.001||
      Math.abs(panel.center[1]-middle[1])>panel.extent[1]+bounds[1]+.001||
      Math.abs(panel.center[2]-middle[2])>panel.extent[2]+bounds[2]+.001)continue
    const hit=sweepPanel(panel,center,delta,carAxes,carEdges)
    if(hit&&(!best||hit.t<best.t))best=hit
  }
  return best
}

// Both aprons meet the circle at 0°. Use the struck panel to distinguish them.
export function trackDistance(w,x,y,panel){
  if(panel.d<0)return clamp(loop.x-x,-loop.apron,0)
  if(panel.d>loopLength)return loopLength+clamp(loop.x-x,0,loop.apron)
  const cy=w.height(loop.x,loop.z)+.035+loop.radius
  let angle=Math.atan2(loop.x-x,cy-y)
  if(angle<0)angle+=TAU
  const distance=angle*loop.radius
  if(Math.abs(distance-panel.d)>loopLength/2)return panel.d<loopLength/2?0:loopLength
  return distance
}
