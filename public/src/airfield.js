// A fictional training area on an open hillside. t runs along the airstrip,
// e across it. Ground art, scenery, traffic clearance and navigation share it.
import {jetPlace,onJetfield} from './jetfield.js'
import {closestSegment} from './math.js'

export const field={x:1900,z:1850,heading:140*Math.PI/180}
const s=Math.sin(field.heading),c=Math.cos(field.heading)
export function fieldPoint(t,e){
  return {x:field.x+s*t+c*e,z:field.z-c*t+s*e}
}
export function fieldLocal(x,z){
  const dx=x-field.x,dz=z-field.z
  return {t:dx*s-dz*c,e:dx*c+dz*s}
}
export const runway={...fieldPoint(-117,0),heading:field.heading,lift:0}
export const helipad={...fieldPoint(-50,55),heading:field.heading-Math.PI/2,lift:0}
export const targetPad={...fieldPoint(76,49),heading:field.heading,lift:0}
export const fieldPlaces=[
  {id:'airfield',name:'산악 경비행장',road:'14번 활주로',vehicle:'plane',color:'#e3e8e4',...runway},
  {id:'helipad',name:'헬기 연습장',road:'헬리패드',vehicle:'helicopter',color:'#e3452f',...helipad},
  {id:'targets',name:'탱크 표적장',road:'원형 표적 5개',vehicle:'tank',color:'#656d52',...targetPad}
].map(p=>({...p,real:{x:p.x,z:p.z},driveway:true}))
export function trainingBaseAt(p,type){
  if(type==='fighter')return onJetfield(p.x,p.z)?jetPlace:null
  return onField(p.x,p.z)?fieldPlaces.find(v=>v.vehicle===type):null
}
const pair=({x,z})=>[x,z]
const point=(t,e)=>pair(fieldPoint(t,e))
const hub=point(-34,49)
export const trainingLanes=[
  {id:'entry',index:1000100,name:'산악 비행장 진입로',width:8,points:[[1753.90962,1991.57065],point(-36,77),hub]},
  {id:'service',index:1000101,name:'표적장 연결로',width:8,points:[hub,point(0,49),pair(targetPad)]},
  {id:'taxi',index:1000102,name:'산악 비행장 계류장',width:9,points:[pair(helipad),point(-50,30),point(-50,0)]},
  {id:'pad',index:1000103,name:'헬기 연습장',width:9,points:[hub,pair(helipad)]},
  {id:'runway',index:1000104,name:'산악 경비행장',width:30,points:[point(-145,0),pair(runway),point(-50,0),point(145,0)]}
]
const atLane=(x,z,lane,pad)=>{
  const pts=lane.points
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i]
    if(closestSegment(x,z,a[0],a[1],b[0],b[1]).d<=lane.width/2+pad)return true
  }
  return false
}
export function onField(x,z,pad=0){
  if(Math.abs(x-field.x)>230+pad||Math.abs(z-field.z)>205+pad)return false
  const {t,e}=fieldLocal(x,z)
  return Math.abs(t)<=145+pad&&Math.abs(e)<=15+pad||
    t>=-93-pad&&t<=15+pad&&e>=15-pad&&e<=76+pad||
    t>=59-pad&&t<=125+pad&&e>=24-pad&&e<=74+pad||
    atLane(x,z,trainingLanes[0],pad)||atLane(x,z,trainingLanes[1],pad)
}
/** @type {[string,number,number,number,number,number][]} */
const structures=[
  ['hangar',-74,62,24.5,16.5,7.2],
  ['tower',-21,68,6.9,7,9.9],
  ['wind',-12,23,.91,.91,5.3],
  ['wind',108,-21,.91,.91,5.3]
]
export const fieldStructures=structures.map(([id,t,e,w,d,h])=>{
  const ring=[]
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    ring.push(...point(t+a*w/2,e+b*d/2))
  }
  return {id,...fieldPoint(t,e),heading:field.heading+Math.PI/2,ring,height:h}
})
