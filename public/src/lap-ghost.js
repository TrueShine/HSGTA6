import {specs} from './actors.js'
import {isAircraft} from './fleet.js'
import {circuit,circuitLength,practiceStart} from './practice.js'
import {clamp,mix,wrap} from './math.js'

const key='hs-drive-practice-ghost-v1'
const maxFrames=4096,maxBytes=300000,interval=125
const segments=[]
let length=0
for(let i=1;i<circuit.length;i++){
  const [x,z]=circuit[i-1],[a,b]=circuit[i],dx=a-x,dz=b-z,len=Math.hypot(dx,dz)
  segments.push({x,z,dx,dz,len,start:length,minX:Math.min(x,a)-9,maxX:Math.max(x,a)+9,
    minZ:Math.min(z,b)-9,maxZ:Math.max(z,b)+9})
  length+=len
}
// Arclength distinguishes reversing along the circuit from a drift through a turn.
function station(x,z){
  let distance=81,at=null
  for(const s of segments){
    if(x<s.minX||x>s.maxX||z<s.minZ||z>s.maxZ)continue
    const t=clamp(((x-s.x)*s.dx+(z-s.z)*s.dz)/(s.len*s.len),0,1)
    const a=x-s.x-t*s.dx,b=z-s.z-t*s.dz,d=a*a+b*b
    if(d<distance){distance=d;at=s.start+t*s.len}
  }
  return at
}
function advance(previous,next){
  let d=next-previous
  if(d>circuitLength/2)d-=circuitLength
  if(d<-circuitLength/2)d+=circuitLength
  return d
}
const groundCar=type=>typeof type==='string'&&Object.hasOwn(specs,type)&&!isAircraft(type)
const closeToStart=(x,z)=>Math.hypot(x-practiceStart.x,z-practiceStart.z)<12

// Integers keep a typical 90 s lap around 35 KB. Frames hold milliseconds,
// centimetres (x,z,y), heading milliradians, steering, speed cm/s, deck lift cm,
// and travelled centimetres for high-speed wheel rotation without phase aliasing.
function sample(p,ms,travel){
  return [ms,Math.round(p.x*100),Math.round(p.z*100),Math.round(p.y*100),Math.round(wrap(p.heading)*1000),
    Math.round((p.steer||0)*1000),Math.round(p.speed*100),Math.round((p.lift||0)*100),Math.round(travel*100)]
}
function valid(record,targets){
  if(!record||!groundCar(record.type)||!Number.isInteger(record.time)||record.time<5000||record.time>86400000)return false
  const {frames,splits,time}=record
  if(!Array.isArray(frames)||frames.length<3||frames.length>maxFrames||!Array.isArray(splits)||splits.length!==targets.length)return false
  if(!splits.every((t,i)=>Number.isInteger(t)&&t>(i?splits[i-1]:0)&&t<=time)||splits.at(-1)!==time)return false
  if(frames[0]?.[0]!==0||frames.at(-1)?.[0]!==time)return false
  let prev=null,previousStation=0,progress=0,peak=0,gate=0
  for(const f of frames){
    if(!Array.isArray(f)||f.length!==9||!f.every(Number.isSafeInteger))return false
    const [ms,x,z,y,heading,steer,speed,lift,travel]=f
    if(ms<0||ms>time||Math.abs(y)>100000||Math.abs(heading)>3142||Math.abs(steer)>1100||
       Math.abs(speed)>18000||Math.abs(lift)>200||Math.abs(travel)>1000000)return false
    const at=station(x/100,z/100)
    if(at===null)return false
    if(prev){
      const dt=(ms-prev[0])/1000,meters=Math.hypot(x-prev[1],z-prev[2])/100
      if(dt<=0||meters>dt*180+1)return false
      progress+=advance(previousStation,at);peak=Math.max(peak,progress)
      if(progress<peak-3.1)return false
    }else if(!closeToStart(x/100,z/100))return false
    if(ms===splits[gate]){
      const point=targets[gate++]
      if(Math.hypot(x/100-point.x,z/100-point.z)>9.02)return false
    }
    previousStation=at;prev=f
  }
  return gate===targets.length&&progress>=circuitLength-14&&prev[1]/100>=targets.at(-1).x-.01
}
function read(targets){
  try{
    const text=globalThis.localStorage?.getItem(key)
    if(!text||text.length>maxBytes)return null
    const rec=JSON.parse(text)
    return valid(rec,targets)?rec:null
  }catch{return null}
}
export class LapGhost{
  constructor(targets){
    this.targets=targets
    this.record=read(targets)
    this.best=(this.record?.time||0)/1000
    this.clear()
  }
  clear(){
    this.run=null;this.pose=null;this.delta=null;this.index=0
  }
  start(p){
    this.clear()
    const at=station(p.x,p.z)
    if(groundCar(p.type)&&at!==null&&closeToStart(p.x,p.z)){
      this.run={type:p.type,life:p.life,lastX:p.x,lastZ:p.z,lastSpeed:p.speed,elapsed:0,travel:0,
        station:at,progress:0,peak:0,cadence:interval,frames:[sample(p,0,0)],splits:[]}
    }
    this.replay(0)
  }
  replay(ms){
    const rec=this.record
    if(!rec||ms>rec.time){this.pose=null;return}
    const f=rec.frames
    while(this.index<f.length-2&&ms>=f[this.index+1][0])this.index++
    const a=f[this.index],b=f[this.index+1],u=clamp((ms-a[0])/(b[0]-a[0]),0,1)
    const lerp=i=>mix(a[i],b[i],u)/100
    const travel=lerp(8),spec=specs[rec.type]
    this.pose={type:rec.type,x:lerp(1),z:lerp(2),y:lerp(3),heading:a[4]/1000+wrap((b[4]-a[4])/1000)*u,
      steer:lerp(5)/10,speed:lerp(6),lift:lerp(7),wheel:travel/spec.radius,rearWheel:travel/(spec.rearRadius||spec.radius)}
  }
  update(p,elapsed){
    const ms=Math.round(elapsed*1000)
    this.replay(ms)
    const r=this.run
    if(!r)return
    const dt=elapsed-r.elapsed,travel=Math.hypot(p.x-r.lastX,p.z-r.lastZ)
    if(p.life!==r.life||p.type!==r.type||p.walking||p.flight||p.fall||p.demo||p.roof||p.wreck||p.riding||p.mount||
      Math.abs(p.lift||0)>2||!Number.isFinite(p.x+p.z+p.y+p.heading+p.speed+dt)||dt<0||
      travel>.65+dt*(Math.max(Math.abs(r.lastSpeed),Math.abs(p.speed))+9)*1.45){
      this.run=null;return
    }
    r.travel+=travel*(p.speed<0?-1:1)
    r.lastX=p.x;r.lastZ=p.z;r.lastSpeed=p.speed;r.elapsed=elapsed
    if(ms-r.frames.at(-1)[0]>=r.cadence)this.capture(p,ms)
  }
  capture(p,ms){
    const r=this.run
    if(!r)return
    const at=station(p.x,p.z)
    if(at===null){this.run=null;return}
    r.progress+=advance(r.station,at);r.station=at;r.peak=Math.max(r.peak,r.progress)
    if(r.progress<r.peak-3){this.run=null;return}
    if(r.frames.at(-1)[0]===ms)return
    if(r.frames.length>=maxFrames){
      r.frames=r.frames.filter((f,i)=>i%2===0||r.splits.includes(f[0]))
      r.cadence*=2
    }
    r.frames.push(sample(p,ms,r.travel))
  }
  checkpoint(p,step,elapsed){
    const ms=Math.round(elapsed*1000)
    if(this.record)this.delta=(ms-this.record.splits[step-1])/1000
    this.capture(p,ms)
    if(this.run)this.run.splits.push(ms)
  }
  finish(){
    const r=this.run
    if(!r)return
    const time=r.splits.at(-1)
    if(!time||this.record&&time>=this.record.time)return
    const record={type:r.type,time,splits:r.splits,frames:r.frames}
    if(!valid(record,this.targets))return
    // Another tab may already have saved a quicker lap since this one started.
    const stored=read(this.targets)
    this.record=stored&&stored.time<=time?stored:record
    this.best=this.record.time/1000
    if(this.record===record){
      try{globalThis.localStorage?.setItem(key,JSON.stringify(record))}catch{}
    }
  }
}
