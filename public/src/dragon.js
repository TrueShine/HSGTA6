// Blue Dragon is a custom wooden coaster in the west field. Heights are in
// world metres so all six cars follow one smooth centreline over the terrain.
import {clamp,lerpAngle,mix,smooth,TAU,unit} from './math.js'

// Integrate a radius of 21 + 10 cos(a) metres. The wide pull-out and
// tighter crown follow the change in speed. Both ends point north, with
// the exit one track-width corridor east of the approach.
const loop=Array.from({length:13},(_,i)=>{
  const a=i*TAU/12,s=Math.sin(a),c=Math.cos(a)
  return [694+19*(a-s)/TAU,59+21*(1-c)+5*s*s,1359-21*s-5*(a+s*c)]
})
const rollCrest=[805,87,1230]
const controls=[
  [947,57.25,1444],[932,57.25,1444],[916,59,1444],[891,76,1444],
  [853,102,1444],[835,115,1444],[824,116.2,1444],[815,105,1444],
  [806,76,1444],[793,60,1444],[775,57.6,1444],[750,61,1442],
  [718,71,1424],[699,70,1400],[694,59,1375],...loop,[713,59,1311],[717,61,1290],
  [733,66,1258],[768,86,1234],rollCrest,[849,64,1234],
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
  return {x:v[0],y:v[1],z:v[2],s:0,t:0,heading:0,pitch:0,roll:0,speed:0,twist:0,
    forward:[0,0,0],right:[0,0,0]}
}
const samples=[],steps=45
const knot=p=>samples[steps*controls.indexOf(p)]
for(let i=0;i<controls.length;i++)for(let j=0;j<steps;j++)samples.push(spline(i,j/steps))
function measure(){
  for(let i=1;i<samples.length;i++){
    const a=samples[i-1],p=samples[i]
    p.s=a.s+Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)
  }
}
const end={...samples[0]}
samples.push(end)
measure()
const rollCenter=knot(rollCrest).s-16
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
// The roll winds the *rails* around a line through the riders' chests.
// Read all tangents before offsetting the spine, then remeasure its arc.
const rollSamples=samples.filter(p=>Math.abs(p.s-rollCenter)<54)
const offsets=rollSamples.map(p=>{
  const a=point(p.s-.7),b=point(p.s+.7)
  const f=unit(b.x-a.x,b.y-a.y,b.z-a.z),r=unit(-f[2],0,f[0]),u=cross(r,f)
  p.twist=TAU*smooth(-54,54,p.s-rollCenter)
  return r.map((v,i)=>1.35*(v*Math.sin(p.twist)+u[i]*(1-Math.cos(p.twist))))
})
rollSamples.forEach((p,i)=>{const [x,y,z]=offsets[i];p.x+=x;p.y+=y;p.z+=z})
measure()
export const dragonLength=end.s
export const dragonZones=[
  {id:'loop',label:'360° 루프',from:knot(loop[0]).s-7,to:knot(loop.at(-1)).s+7},
  {id:'roll',label:'하트라인 롤',from:rollSamples[0].s,to:rollSamples.at(-1).s}
]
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
  const {a,b,k}=segment(mod(s,end.s),'s')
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
const drag=.020,liftSpeed=8.2
for(const [i,p] of samples.entries()){
  const a=point(p.s-.5),b=point(p.s+.5)
  p.forward=unit(b.x-a.x,b.y-a.y,b.z-a.z)
  p.heading=Math.atan2(b.x-a.x,a.z-b.z)
  p.pitch=Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z))
  // The lift chain pulls the entire train over the crest. After release,
  // gravity acts on the mean height of the cars, with losses per metre.
  const descent=peak-meanHeight(p.s)-Math.max(0,p.s-release)*drag
  const gravitySpeed=Math.sqrt(Math.max(0,liftSpeed**2+2*gravity*descent))
  const brakes=Math.sqrt(5**2+2*3.65*Math.max(0,dragonLength-p.s-34))
  const station=Math.sqrt(2*1.5*Math.max(0,Math.min(p.s,dragonLength-p.s)))
  p.speed=Math.min(p.s<release?liftSpeed:Math.max(5,gravitySpeed),brakes,station)
  if(i){
    const prev=samples[i-1]
    p.t=prev.t+2*(p.s-prev.s)/(p.speed+prev.speed)
  }
}
function interpolate(a,b,k){
  return unit(mix(a[0],b[0],k),mix(a[1],b[1],k),mix(a[2],b[2],k))
}
const tangent=s=>{
  const {a,b,k}=segment(mod(s,dragonLength),'s')
  return interpolate(a.forward,b.forward,k)
}
for(const p of samples){
  // Heading is singular on vertical rail. Carry the local right vector
  // through both verticals by projecting east onto the normal plane.
  const f=p.forward,zone=dragonZones[0]
  const vertical=smooth(-12,7,Math.min(p.s-zone.from,zone.to-p.s))
  const east=unit(1-f[0]*f[0],-f[0]*f[1],-f[0]*f[2])
  const r=interpolate(unit(-f[2],0,f[0]),east,vertical),u=cross(r,f)
  const k=(dot(tangent(p.s+8),r)-dot(tangent(p.s-8),r))/16
  const bank=-Math.atan(k*p.speed*p.speed/gravity)
  const roll=dragonZones[1]
  const banking=1-smooth(-15,15,Math.min(p.s-roll.from,roll.to-p.s))
  p.roll=clamp(bank,-1.03,1.03)*smooth(0,12,dragonLength-p.s)*(1-vertical)*banking
  const a=p.roll+p.twist
  p.right=r.map((v,i)=>v*Math.cos(a)+u[i]*Math.sin(a))
}
const delay=2.5
export const dragonRide={id:'dragon',name:'청룡열차',x:954,z:1444,slots:12,color:'#8de9da',
  seat:(_w,time,slot)=>dragonSeat(dragonDistance(time),slot),
  camera:(_w,time,slot,firstPerson,aspect)=>dragonCamera(time,slot,firstPerson,aspect),
  status(time,slot){
    const s=dragonDistance(time),at=s-carSpacing*Math.floor(slot/2)
    const zone=dragonZones.find(z=>at>=z.from-24&&at<=z.to)
    const label=zone?.label||(at<0||s<1?'출발 준비':at<release?'체인 리프트':at<199?'69° 낙하':
      at>dragonLength-98?'브레이크':at<dragonZones[0].from?'고속 진입':'뱅크 턴')
    return {s,speed:trackAt(s).speed,label}
  },
  duration:end.t+delay+1.25,board:{x:969,z:1453.5,heading:-1.66,lift:0}}
export const dragonStats={height:crest.y-57.25,drop:Math.max(...samples.filter(p=>p.s<dragonZones[0].from).map(p=>-p.pitch))*180/Math.PI,
  maxSpeed:Math.max(...samples.map(p=>p.speed))*3.6,crest:delay+crest.t,length:dragonLength}
export function dragonHighlight(section){
  const zone=dragonZones.find(v=>v.id===section)
  if(!zone)return 0
  const {a,b,k}=segment(zone.from,'s')
  return delay+mix(a.t,b.t,k)-3.5
}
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
  const {a,b,k}=segment(mod(s,dragonLength),'s')
  const f=interpolate(a.forward,b.forward,k)
  const up=cross(interpolate(a.right,b.right,k),f)
  const u=unit(up[0],up[1],up[2]),r=cross(f,u)
  return new Float32Array([r[0],r[1],r[2],0,u[0],u[1],u[2],0,-f[0],-f[1],-f[2],0,
    mix(a.x,b.x,k),mix(a.y,b.y,k),mix(a.z,b.z,k),1])
}
export const localPoint=(m,x,y,z)=>[m[12]+m[0]*x+m[4]*y+m[8]*z,m[13]+m[1]*x+m[5]*y+m[9]*z,m[14]+m[2]*x+m[6]*y+m[10]*z]
export function dragonSeat(s,slot){
  const at=s-carSpacing*Math.floor(slot/2),m=trackFrame(at)
  const [x,y,z]=localPoint(m,slot%2?.45:-.45,.83,.11)
  return {x,y,z,heading:trackAt(at).heading,up:[m[4],m[5],m[6]]}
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
  const mixUp=firstPerson?1:.57+.43*smooth(0,1,.95-m[5])
  return {eye,target,fx:dx/span,fz:dz/span,viewUp:[m[4]*mixUp,1+(m[5]-1)*mixUp,m[6]*mixUp],
    fov:(firstPerson?1.03:.9)+.16*clamp(v/31,0,1)+.22*clamp(1-aspect,0,1),speed:v,pitch:car.pitch}
}
export function nearDragon(x,z,pad=0){
  if(x>993+pad||x<690-pad||z<1218-pad||z>1461+pad)return false
  return x<923+pad||z>1362-pad
}
export const onDragonPlatform=(x,z)=>x>=937&&x<=993&&z>=1437&&z<=1458
