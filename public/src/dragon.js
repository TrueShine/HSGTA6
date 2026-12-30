// Blue Dragon is a custom wooden coaster in the west field. Heights are in
// world metres so all six cars follow one smooth centreline over the terrain.
import {clamp,lerpAngle,mix,pose,smooth,wrap} from './math.js'

const controls=[
  [947,57.25,1444],[932,57.25,1444],[916,59,1444],[891,76,1444],
  [853,102,1444],[835,115,1444],[824,116.2,1444],[815,105,1444],
  [806,76,1444],[793,60,1444],[775,57.6,1444],[750,61,1442],
  [718,74,1424],[699,79,1380],[700,62,1333],[710,58,1298],
  [733,66,1258],[768,86,1234],[805,87,1230],[849,64,1234],
  [890,59,1253],[914,73,1289],[912,77,1329],[879,65,1352],
  [843,59,1348],[804,73,1331],[766,76,1331],[739,68,1352],
  [738,66,1388],[765,66,1411],[803,75,1412],[841,66,1404],
  [876,59,1384],[911,63,1378],[946,67,1386],[970,62,1400],
  [982,58,1422],[978,57.25,1441],[967,57.25,1444],[958,57.25,1444]
]
export const carSpacing=3.1
const gravity=9.81
const mod=(x,n)=>(x%n+n)%n
function spline(i,t){
  const weights=[(1-t)**3,4-6*t*t+3*t**3,1+3*t+3*t*t-3*t**3,t**3]
  const v=[0,0,0]
  for(let k=0;k<4;k++){
    const p=controls[mod(i+k-1,controls.length)]
    for(let j=0;j<3;j++)v[j]+=p[j]*weights[k]/6
  }
  return {x:v[0],y:v[1],z:v[2],s:0,t:0,heading:0,pitch:0,roll:0,speed:0}
}
const samples=[]
for(let i=0;i<controls.length;i++)for(let j=0;j<45;j++){
  const p=spline(i,j/45),a=samples.at(-1)
  if(a)p.s=a.s+Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)
  samples.push(p)
}
const origin=samples[0],last=samples.at(-1)
export const dragonLength=last.s+Math.hypot(last.x-origin.x,last.y-origin.y,last.z-origin.z)
const end={...origin,s:dragonLength}
samples.push(end)
function segment(value,key){
  let lo=0,hi=samples.length-1
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(samples[mid][key]<=value)lo=mid
    else hi=mid
  }
  const a=samples[lo],b=samples[hi]
  return {a,b,k:(value-a[key])/(b[key]-a[key])}
}
function point(s){
  const {a,b,k}=segment(mod(s,dragonLength),'s')
  return {x:mix(a.x,b.x,k),y:mix(a.y,b.y,k),z:mix(a.z,b.z,k)}
}
const height=s=>{
  const {a,b,k}=segment(mod(s,dragonLength),'s')
  return mix(a.y,b.y,k)
}
const meanHeight=s=>{
  let y=0
  for(let k=0;k<6;k++)y+=height(s-k*carSpacing)
  return y/6
}
const crest=samples.reduce((top,p)=>p.y>top.y?p:top)
const release=crest.s+2.5*carSpacing
const peak=meanHeight(release)
const drag=.023
for(const [i,p] of samples.entries()){
  const a=point(p.s-.5),b=point(p.s+.5)
  p.heading=Math.atan2(b.x-a.x,a.z-b.z)
  p.pitch=Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z))
  // The lift chain pulls the entire train over the crest. After release,
  // gravity acts on the mean height of the cars, with losses per metre.
  const descent=peak-meanHeight(p.s)-Math.max(0,p.s-release)*drag
  const gravitySpeed=Math.sqrt(Math.max(0,5.6**2+2*gravity*descent))
  const brakes=Math.sqrt(5**2+2*3.65*Math.max(0,dragonLength-p.s-34))
  const station=Math.sqrt(2*1.5*Math.max(0,Math.min(p.s,dragonLength-p.s)))
  p.speed=Math.min(p.s<release?5.6:Math.max(5,gravitySpeed),brakes,station)
  if(i){
    const prev=samples[i-1]
    p.t=prev.t+2*(p.s-prev.s)/(p.speed+prev.speed)
  }
}
const angleAt=s=>{
  const {a,b,k}=segment(mod(s,dragonLength),'s')
  return lerpAngle(a.heading,b.heading,k)
}
for(const p of samples){
  const k=wrap(angleAt(p.s+8)-angleAt(p.s-8))/16
  const bank=-Math.atan(k*p.speed*p.speed/gravity)
  p.roll=clamp(bank,-1.03,1.03)*smooth(0,12,dragonLength-p.s)
}
const delay=2.5
export const dragonRide={id:'dragon',name:'청룡열차',x:954,z:1444,slots:12,color:'#8de9da',
  duration:end.t+delay+1.25,board:{x:969,z:1453.5,heading:-1.66,lift:0}}
export const dragonStats={height:crest.y-57.25,drop:Math.max(...samples.map(p=>-p.pitch))*180/Math.PI,
  maxSpeed:Math.max(...samples.map(p=>p.speed))*3.6,crest:delay+crest.t,length:dragonLength}
export function dragonDistance(seconds){
  const t=clamp(seconds-delay,0,end.t)
  const {a,b,k}=segment(t,'t')
  return mix(a.s,b.s,k)
}
export function trackAt(s){
  const {a,b,k}=segment(mod(s,dragonLength),'s')
  return {x:mix(a.x,b.x,k),y:mix(a.y,b.y,k),z:mix(a.z,b.z,k),
    heading:lerpAngle(a.heading,b.heading,k),pitch:mix(a.pitch,b.pitch,k),roll:mix(a.roll,b.roll,k),speed:mix(a.speed,b.speed,k)}
}
export function trackFrame(s){
  const p=trackAt(s)
  return pose(p.x,p.y,p.z,p.heading,p.pitch,p.roll)
}
export const localPoint=(m,x,y,z)=>[m[12]+m[0]*x+m[4]*y+m[8]*z,m[13]+m[1]*x+m[5]*y+m[9]*z,m[14]+m[2]*x+m[6]*y+m[10]*z]
export function dragonSeat(s,slot){
  const at=s-carSpacing*Math.floor(slot/2),m=trackFrame(at)
  const [x,y,z]=localPoint(m,slot%2?.45:-.45,.83,.11)
  return {x,y,z,heading:trackAt(at).heading}
}

export function dragonCamera(seconds,slot,firstPerson,aspect){
  const d=dragonDistance(seconds),s=d-carSpacing*Math.floor(slot/2)
  const m=trackFrame(s),car=trackAt(s),v=trackAt(d).speed
  const x=slot%2?.45:-.45
  // Tilt with the actual chassis, easing the third-person horizon on banked turns.
  const outside=smooth(8,40,Math.min(Math.abs(s),dragonLength-s))
  const eye=firstPerson?localPoint(m,x,1.81,-.05):localPoint(trackFrame(s-8),.84+2.31*outside,2.88+1.32*outside,0)
  const target=firstPerson?localPoint(m,x,1.02,-14):localPoint(trackFrame(s+4),0,1.25,0)
  const dx=target[0]-eye[0],dz=target[2]-eye[2],span=Math.hypot(dx,dz)||1
  const mixUp=firstPerson?1:.57
  return {eye,target,fx:dx/span,fz:dz/span,viewUp:[m[4]*mixUp,1+(m[5]-1)*mixUp,m[6]*mixUp],
    fov:(firstPerson?1.03:.9)+.16*clamp(v/31,0,1)+.22*clamp(1-aspect,0,1),speed:v,pitch:car.pitch}
}
export function nearDragon(x,z,pad=0){
  if(x>993+pad||x<690-pad||z<1218-pad||z>1461+pad)return false
  return x<923+pad||z>1362-pad
}
export const onDragonPlatform=(x,z)=>x>=937&&x<=993&&z>=1437&&z<=1458
