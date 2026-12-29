// The fictional park uses metres along the driving direction (t) and right (e).
// Every tyre, ramp panel, scoring gate and map marker uses the same layout.
import {clamp,closestSegment,smooth} from './math.js'

export const park={x:308,z:1388,heading:Math.PI/3,halfLength:133,halfWidth:62}
const s=Math.sin(park.heading),c=Math.cos(park.heading)
export function parkPoint(t,e){
  return {x:park.x+s*t+c*e,z:park.z-c*t+s*e}
}
export function parkLocal(x,z){
  const a=x-park.x,b=z-park.z
  return {t:s*a-c*b,e:c*a+s*b}
}
export const parkEntry=[{x:192.3,z:1340.5},parkPoint(-77,-park.halfWidth)]
export const bridgeGates=[-25,4,33]
export const stuntLanes=[
  {id:0,key:'jump',name:'정밀 점프',color:'#36d6e6',e:-36,start:-112,rampStart:-42,lip:-16,halfWidth:6.5,
    ring:13,ringHeight:10.8,radius:6.7,target:52,targetRadius:14},
  {id:1,key:'roll',name:'배럴 롤',color:'#ff8247',e:0,start:-112,rampStart:-42,lip:-16,halfWidth:6.5,
    ring:15,ringHeight:11.4,radius:7.6,target:58,targetRadius:14},
  {id:2,key:'bridge',name:'밸런스 브리지',color:'#c4f54e',e:36,start:-112,rampStart:-66,lip:74,halfWidth:2.1,
    ring:0,ringHeight:0,radius:0,target:88,targetRadius:0}
]
export function rampWidth(lane,t){
  return lane.id===2?2.1+3.9*(1-smooth(-66,-34,t)+smooth(42,74,t)):lane.halfWidth
}
export function rampHeight(lane,t,side=0){
  if(t<lane.rampStart||t>lane.lip)return 0
  if(lane.id===2)return 5.8*smooth(-66,-34,t)*(1-smooth(42,74,t))
  const u=clamp((t-lane.rampStart)/(lane.lip-lane.rampStart),0,1)
  return u*u*(5.18+(lane.id===1?side*.15*u:0))
}
export function onPark(x,z,pad=0){
  if(Math.abs(x-park.x)>150+pad||Math.abs(z-park.z)>130+pad)return false
  const {t,e}=parkLocal(x,z)
  if(Math.abs(t)<=park.halfLength+pad&&Math.abs(e)<=park.halfWidth+pad)return true
  const [a,b]=parkEntry
  return closestSegment(x,z,a.x,a.z,b.x,b.z).d<=5+pad
}
export function parkStart(lane=stuntLanes[0]){
  return {...parkPoint(lane.start,lane.e),heading:park.heading,driveway:true,lift:0,roadIndex:1000201+lane.id}
}
export const parkPlace={id:'stunt',name:'화순 스턴트 파크',road:'점프 · 배럴 롤 · 균형 주행',...parkStart(),real:parkStart()}
const pair=({x,z})=>[x,z]
const point=(t,e)=>pair(parkPoint(t,e))
export const parkRoads=[
  {id:'entry',index:1000200,name:'스턴트 파크 진입로',width:10,
    points:[...parkEntry.map(pair),...stuntLanes.map(l=>point(-77,l.e))]},
  ...stuntLanes.map(l=>({id:l.key,index:1000201+l.id,name:l.name,width:12,
    points:[point(l.start,l.e),point(-77,l.e),point(l.rampStart,l.e)]}))
]
