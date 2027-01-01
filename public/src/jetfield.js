import {closestSegment,smooth} from './math.js'

// Fictional HS-21 base. Along the ridge, t is metres down runway 14 and e is right.
export const jetfield={x:-5580,z:-2640,heading:137*Math.PI/180}
const s=Math.sin(jetfield.heading),c=Math.cos(jetfield.heading)
export function jetPoint(t,e){
  return {x:jetfield.x+s*t+c*e,z:jetfield.z-c*t+s*e}
}
const point=(t,e)=>{
  const {x,z}=jetPoint(t,e)
  return [x,z]
}
export const jetSpawn={...jetPoint(-148,0),heading:jetfield.heading,lift:0}
export const jetPlace={id:'fighter',name:'북서 전투기 기지',road:'HS-21 · 14번 활주로',
  vehicle:'fighter',color:'#748995',...jetSpawn,real:jetPoint(-148,0),driveway:true,roadIndex:1000401}

// Reach the runway from the existing mountain road without crossing the hangar.
export const jetGateRoad=920
const entry=[[-5360.2,-2759.4],point(48,-213),point(34,-164),point(20,-139),point(0,-121),
  point(-72,-85),point(-94,-68),point(-107,-48),point(-110,-30),point(-110,0)]
export const jetLanes=[
  {id:'entry',index:1000400,name:'북서 전투기 기지 진입로',width:9,points:entry},
  {id:'runway',index:1000401,name:jetPlace.name,width:32,
    points:[point(-180,0),point(-148,0),point(-146,0),point(-110,0),point(-80,0),point(180,0)]},
  {id:'apron',index:1000402,name:'전투기 계류장',width:10,
    points:[point(-146,0),point(-146,45),point(-80,45),point(-80,0)]}
]

/** @type {[string,number,number,number,number,number][]} */
const structures=[
  ['hangar',-115,66,42,27,10.8],
  ['tower',-65,66,9.6,9.6,14.2],
  ['wind',119,23,1.2,1.2,5.8]
]
export const jetStructures=structures.map(([id,t,e,w,d,height])=>{
  const ring=[]
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])ring.push(...point(t+a*w/2,e+b*d/2))
  return {id,...jetPoint(t,e),heading:jetfield.heading+Math.PI/2,ring,height}
})

function fieldEdge(t,e){
  return Math.min(Math.max(Math.abs(t)-180,Math.abs(e)-16),
    Math.max(-166-t,t+48,16-e,e-82))
}
function driveEdge(x,z){
  let d=Infinity
  for(let i=1;i<entry.length;i++){
    const a=entry[i-1],b=entry[i]
    d=Math.min(d,closestSegment(x,z,a[0],a[1],b[0],b[1]).d)
  }
  return d-jetLanes[0].width/2
}
export function onJetfield(x,z,pad=0){
  const a=x-jetfield.x,b=z-jetfield.z
  if(Math.abs(a)>235+pad||Math.abs(b)>195+pad)return false
  const t=a*s-b*c,e=a*c+b*s
  return fieldEdge(t,e)<=pad+1e-7||e<pad+5&&driveEdge(x,z)<=pad
}

// A single press may hold the throttle for the roll, never steer the plane.
export function linedUp(p){
  const a=p.x-jetfield.x,b=p.z-jetfield.z,t=a*s-b*c,e=a*c+b*s
  const course=Math.cos(p.heading-jetfield.heading)
  return Math.abs(course)>.99&&Math.abs(e)<10&&Math.abs(t)<=178&&
    (p.takeoffRoll||180-t*Math.sign(course)>74)
}

// Blend the same graded surface into the DEM used by graphics and physics.
// Leave the mapped public road at its own elevation right through the junction.
export function jetGrade(x,z){
  const a=x-jetfield.x,b=z-jetfield.z,t=a*s-b*c,e=a*c+b*s
  const field=1-smooth(8,68,fieldEdge(t,e))
  if(field===1||e>42)return field
  const drive=(1-smooth(5,38,driveEdge(x,z)))*smooth(8,42,Math.hypot(x-entry[0][0],z-entry[0][1]))
  return Math.max(field,drive)
}
