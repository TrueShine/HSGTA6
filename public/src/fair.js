// The fictional fair occupies an open field west of Gwangdeok-ro.
// Coordinates, signage, paving, boarding and animated seat positions share this layout.
import {clamp,closestSegment,pose,TAU} from './math.js'
import {onDragonPlatform} from './dragon.js'

export const fair={x:1048,z:1444,halfWidth:60,halfDepth:40,lookAt:{x:1019,z:1429}}
export const fairGateRoad=258
const entrance=[1140.883987,1442.605578]
export const fairRoads=[
  {id:'entry',name:'별빛랜드 주차장 진입로',index:1000300,width:9,points:[entrance,[1125,1444],[1117,1444]]}
]
export const fairPlace={id:'fair',name:'화순 별빛랜드',road:'광덕로 놀이공원 입구',x:1117,z:1444,
  heading:-Math.PI/2,lift:0,driveway:true,roadIndex:1000300,real:{x:1117,z:1444}}
const rr=(x,z,heading)=>({x:fair.x+x,z:fair.z+z,heading,lift:0})
export const fairRides=[
  {id:'wheel',name:'별빛 대관람차',x:1019,z:1429,heading:-Math.PI/2,duration:48,slots:24,
    color:'#69d6d0',board:rr(-19,-15,-Math.PI/2)},
  {id:'carousel',name:'달빛 회전목마',x:1030,z:1463,heading:0,duration:24,slots:10,
    color:'#fcac8e',board:rr(-6,19,-Math.PI/2)},
  {id:'ship',name:'초승달 바이킹',x:1069,z:1427,heading:-.12,duration:30,slots:10,
    color:'#f7c963',board:rr(21,-8,0)}
]
export const wheelRig={height:20.5,radius:17.4,cabins:12,axleDepth:2.58}
export const carouselRig={floor:.45,radius:5.45}
export const shipRig={height:13.7,length:11.7}
const rideById=Object.fromEntries(fairRides.map(r=>[r.id,r]))
export const fairRide=id=>typeof id==='string'?rideById[id]:id
export function onFair(x,z,pad=0){
  if(onDragonPlatform(x,z))return true
  if(x>=995-pad&&x<=1073+pad&&z>=1480-pad&&z<=1511+pad)return true
  if(x>=998-pad&&x<=1054+pad&&z>=1361-pad&&z<=1405+pad)return true
  if(Math.abs(z-fair.z)>fair.halfDepth+pad||x<fair.x-fair.halfWidth-pad||x>entrance[0]+5+pad)return false
  if(x<=fair.x+fair.halfWidth+pad)return true
  if(x<=1126+pad&&Math.abs(z-fair.z)<14+pad)return true
  return closestSegment(x,z,entrance[0],entrance[1],1125,1444).d<=4.5+pad
}
const point=(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]
const foundationLevels=new WeakMap()
export function rideOrigin(w,ride){
  const r=fairRide(ride)
  let sites=foundationLevels.get(w)
  if(!sites){sites=new Map();foundationLevels.set(w,sites)}
  if(sites.has(r.id))return sites.get(r.id)
  // A level footing at the highest corner seats each machine stably on the survey terrain.
  const reach=r.id==='wheel'?7:r.id==='ship'?10:8.5
  const y=Math.max(...[-1,1].flatMap(dx=>[-1,1].map(dz=>w.height(r.x+dx*reach,r.z+dz*reach))))+.055
  sites.set(r.id,y)
  return y
}
export const rideAngle=(ride,t)=>((t%ride.duration+ride.duration)%ride.duration)/ride.duration*TAU
export function wheelCabin(w,r,angle,index){
  const a=angle+index*TAU/wheelRig.cabins
  const x=Math.sin(a)*wheelRig.radius
  return {x:r.x+Math.cos(r.heading)*x-Math.sin(r.heading)*wheelRig.axleDepth,
    z:r.z+Math.sin(r.heading)*x+Math.cos(r.heading)*wheelRig.axleDepth,
    y:rideOrigin(w,r)+wheelRig.height-Math.cos(a)*wheelRig.radius,heading:r.heading}
}
export function carouselHorse(w,r,angle,index){
  const a=angle+index*TAU/r.slots,rad=carouselRig.radius+(index%2?-.72:.24)
  return {x:r.x+Math.cos(a)*rad,z:r.z+Math.sin(a)*rad,
    y:rideOrigin(w,r)+carouselRig.floor+.63+.26*Math.sin(3*angle+index*1.97),heading:a+Math.PI}
}
export function shipFrame(w,r,angle){
  // Three sweeps with slowly changing amplitude over each admission.
  const roll=Math.sin(angle*3)*(.83-.19*Math.cos(angle))
  return {model:pose(r.x,rideOrigin(w,r)+shipRig.height,r.z,r.heading,0,roll),roll}
}
export function fairSeat(w,ride,time,slot=0){
  const r=fairRide(ride),a=rideAngle(r,time)
  const s=((Math.trunc(slot)%r.slots)+r.slots)%r.slots
  let x,y,z,heading,pitch=0,roll=0
  if(r.id==='wheel'){
    const p=wheelCabin(w,r,a,s%wheelRig.cabins)
    const lateral=s<wheelRig.cabins?-.43:.43
    const at=point(pose(p.x,p.y,p.z,p.heading),lateral,-1.76,-.28)
    ;[x,y,z]=at;heading=p.heading+Math.PI
  }else if(r.id==='carousel'){
    const p=carouselHorse(w,r,a,s)
    ;[x,y,z]=point(pose(p.x,p.y,p.z,p.heading),0,1.18,.06);heading=p.heading
  }else{
    const f=shipFrame(w,r,a)
    const row=Math.floor(s/2)-2,side=s%2?1:-1
    ;[x,y,z]=point(f.model,row*1.66,-shipRig.length+.66,side*.70)
    heading=r.heading+(row<=0?Math.PI/2:-Math.PI/2)
    pitch=f.roll*(row<=0?1:-1)
  }
  return {x,y:y-.24,z,hipsY:y,heading,pitch,roll}
}
export function fairBoardSlot(w,ride,time,occupied=[]){
  const r=fairRide(ride),used=new Set(occupied)
  let best=-1,nearest=Infinity
  for(let slot=0;slot<r.slots;slot++){
    if(used.has(slot))continue
    const p=fairSeat(w,r,time,slot),b=r.board
    const d=Math.hypot(p.x-b.x,p.z-b.z,p.y-w.height(b.x,b.z))
    if(d<nearest){nearest=d;best=slot}
  }
  return best
}
export function fairCamera(w,ride,time,slot=0,firstPerson=false,aspect=1.7){
  const r=fairRide(ride),seat=fairSeat(w,r,time,slot)
  const portrait=clamp(1.12-aspect,0,.75)
  let eye,target
  if(firstPerson){
    const m=pose(seat.x,seat.hipsY,seat.z,seat.heading,seat.pitch,seat.roll)
    eye=point(m,0,.72,-.13)
    target=point(m,0,r.id==='wheel'?-2.9:-.75,-18)
  }else if(r.id==='wheel'){
    eye=[seat.x+6.8+portrait*3,seat.hipsY+2.35,seat.z+3.55]
    target=[seat.x,seat.hipsY+.63,seat.z]
  }else if(r.id==='carousel'){
    const dx=seat.x-r.x,dz=seat.z-r.z
    eye=[seat.x+dx*1.21-dz*.38,seat.hipsY+1.62,seat.z+dz*1.21+dx*.38]
    target=[seat.x,seat.hipsY+.55,seat.z]
  }else{
    eye=[seat.x+1.30,seat.hipsY+3.05,seat.z+7.15+portrait*2.6]
    target=[seat.x,seat.hipsY+.45,seat.z]
  }
  eye[1]=Math.max(eye[1],w.height(eye[0],eye[2])+.7)
  const dx=target[0]-eye[0],dz=target[2]-eye[2],d=Math.hypot(dx,dz)||1
  return {eye,target,fx:dx/d,fz:dz/d,fov:(firstPerson?1.08:.91)+portrait*.27}
}
const rectangle=(id,x,z,width,depth,height)=>({
  id,height,ring:[x-width/2,z-depth/2,x+width/2,z-depth/2,x+width/2,z+depth/2,x-width/2,z+depth/2]
})
const disk=(id,x,z,r,height)=>({id,height,ring:Array.from({length:24},(_,i)=>
  [x+Math.cos(i*TAU/24)*r,z+Math.sin(i*TAU/24)*r]).flat()})
export const fairBooths=[
  {x:1099,z:1436.3,w:7.1,d:4.8,name:'매표소',color:'#2d7779'},
  {x:1064,z:1473,w:6.4,d:4.5,name:'별빛 팝콘',color:'#cd6957'}
]
export const fairBenches=[[1039,1449.1],[1055,1438.6],[1049,1475],[1001,1450],[1085,1468]]
export const fairPlanters=[[1001,1410],[1000,1468],[1051,1409],[1051,1476],[1086,1475],[1093,1411]]
export const fairLamps=[[1085,1438],[1085,1452],[1066,1453],[1045,1441],[1003,1441],[1038,1470],[1047,1413]]
export const fairSolids=[
  rectangle('wheel',1017,1429,12.8,14.6,5.2),disk('carousel',1030,1463,8.55,1.9),
  rectangle('ship',1069,1427,30,10,2.55),
  ...[-1,1].map(s=>rectangle('gate',1103,1444+s*6.1,.95,1.06,6.25)),
  ...fairBooths.map(b=>rectangle(b.name,b.x,b.z,b.w,b.d,4.05)),
  ...fairBenches.map(([x,z])=>rectangle('bench',x,z,2.48,.79,1.0)),
  ...fairPlanters.map(([x,z])=>disk('planter',x,z,1.48,.92)),
  ...fairLamps.map(([x,z])=>disk('lamp',x,z,.23,5.25)),
  ...fairRides.map(r=>rectangle('sign',r.board.x,r.board.z-2.8,.22,2.46,2.03))
]
