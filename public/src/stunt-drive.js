import {park,parkLocal,parkPoint,onPark,stuntLanes,bridgeGates,rampHeight,rampWidth} from './stunt-park.js'
import {drivePower,setupFor} from './powertrain.js'
import {TAU,clamp,mix,smooth,damp,wrap} from './math.js'
import {canTune} from './tuning.js'

export const canStunt=type=>type==='bike'||canTune(type)
const gravity=9.81
const laneAt=e=>stuntLanes[clamp(Math.round(e/36)+1,0,2)]
export function activeLane(p){
  if(p.walking||p.demo||p.fall||p.wreck||p.riding||!canStunt(p.type))return null
  if(p.flight)return p.flight.mode==='park'?p.flight.lane:null
  if(p.parkResult?.age<8)return p.parkResult.lane
  return onPark(p.x,p.z)?laneAt(parkLocal(p.x,p.z).e):null
}

// All ramps taper to the ground. Stop a ground vehicle at the truss or the
// rear of the take-off lip instead of popping it up onto a raised surface.
export function besideRamp(x,z,r=0){
  if(Math.abs(x-park.x)>100||Math.abs(z-park.z)>95)return false
  const {t,e}=parkLocal(x,z),l=laneAt(e),side=e-l.e
  if(t<l.rampStart-r||t>l.lip+r||Math.abs(side)>rampWidth(l,t)+r)return false
  return rampHeight(l,clamp(t,l.rampStart,l.lip),side)>.28
}

function surface(w,l,t,e){
  const p=parkPoint(t,e)
  // The front wheels leave the lip before the rear axle. Continue the tangent
  // while the rear still has support instead of pitching down over the edge.
  const end=Math.min(t,l.lip)
  let h=rampHeight(l,end,e-l.e)
  if(t>end&&l.id!==2)h+=(t-end)*(h-rampHeight(l,end-1,e-l.e))
  return w.height(p.x,p.z)+h
}
function onDeck(p,f,spec){
  const l=f.lane,{t,e}=parkLocal(p.x,p.z),angle=p.heading-park.heading
  const c=Math.cos(angle),s=Math.sin(angle)
  const at=(along,right)=>surface(p.w,l,t+c*along-s*right,e+s*along+c*right)
  const front=at(spec.axleFront,0),rear=at(-spec.axleRear,0)
  const span=spec.axleFront+spec.axleRear
  p.pitch=Math.atan2(front-rear,span)
  p.roll=Math.atan2(at(0,spec.track/2)-at(0,-spec.track/2),spec.track)
  const y=p.w.height(p.x,p.z)
  p.y=Math.max(y,mix(rear,front,spec.axleRear/span))+.046
  p.lift=f.height=p.y-y
}

export function enterParkRamp(p,next,spec){
  if(p.roof||p.lift>.2||!p.speed||Math.abs(next.x-park.x)>99||Math.abs(next.z-park.z)>90||!canStunt(p.type))return false
  const {t,e}=parkLocal(next.x,next.z),lane=laneAt(e)
  const direction=p.speed*Math.cos(p.heading-park.heading)
  const near=direction>0?t-lane.rampStart:lane.lip-t
  if(near< -Math.max(spec.axleFront,spec.axleRear)||near>1.7||direction<=0&&lane.id!==2||
    Math.abs(e-lane.e)>rampWidth(lane,t)-spec.width*.42)return false
  const f=p.flight={mode:'park',lane,air:false,time:0,height:0,thrust:0,gates:0,turns:0,
    reverse:direction<0,offset:0,vy:0}
  p.x=next.x;p.z=next.z;p.parkResult=null
  p.lateral=0;p.spin=0;p.skid=0;p.drifting=false;p.driftLoad=0;p.driftDirection=0;p.offroad=false
  onDeck(p,f,spec)
  return true
}

// A wheel can leave the sloped edge before the rear bumper clears its
// supports. Separate only a touching footprint, choosing the nearest clear
// side of the truss, instead of letting the next ground step wedge the car.
function clearSupports(p){
  if(!p.hitAt(p.x,p.z,p.heading,0))return
  const {t,e}=parkLocal(p.x,p.z),side=Math.sign(e-laneAt(e).e)||1
  const dirs=[[0,side],[1,0],[-1,0],[0,-side]]
  const dt=Math.cos(p.heading-park.heading),de=Math.sin(p.heading-park.heading)
  dirs.push([dt,de],[-dt,-de])
  for(let d=.16;d<10;d+=.16)for(const [a,b] of dirs){
    const {x,z}=parkPoint(t+d*a,e+d*b)
    if(p.hitAt(x,z,p.heading,0))continue
    p.x=x;p.z=z
    if(d>1)p.speed*=.35
    return
  }
}
function release(p){
  clearSupports(p)
  p.flight=null;p.roll=0;p.pitch=0;p.lateral=0;p.lift=0;p.y=p.w.height(p.x,p.z)
  p.lastSafe={x:p.x,z:p.z,heading:p.heading,lift:0}
}
function finish(p,f,score,detail){
  release(p)
  p.parkResult={lane:f.lane,score,gates:f.gates,turns:f.turns,time:f.time,detail,age:0}
  p.emit(score?'stuntDone':'stuntMiss',detail)
}
function launch(p,f,missed){
  f.air=true;f.time=0;f.missed=missed
  f.launchY=p.y;f.bank=p.roll
  f.vy=clamp(p.speed*Math.sin(p.pitch),-8,13.3)
  p.speed*=Math.cos(p.pitch);p.boosting=false;p.throttle=0;p.braking=false
  f.toGround=(f.vy+Math.sqrt(f.vy*f.vy+2*gravity*f.height))/gravity
  if(missed){
    const {e}=parkLocal(p.x,p.z)
    f.side=Math.sign(e-f.lane.e)
  }
  if(!missed)p.emit('liftoff')
}

// A trick needs a deliberate tap or tilt in the air. Angular motion is
// independent of the parabola. A late command cannot extend the jump.
export function startTrick(p,dir=1){
  const f=p.flight
  if(!f?.air||f.mode!=='park'||f.missed||f.spin||f.turns>=2)return
  const remaining=f.toGround-f.time
  if(remaining<.84)return
  f.spin={at:f.time,duration:Math.min(1.14,remaining*.85),dir:Math.sign(dir)}
}
function fly(p,f,input,dt,spec){
  const l=f.lane,from=parkLocal(p.x,p.z),y=p.y
  f.time+=dt
  const turn=input.turn||0
  if(l.id===1&&Math.abs(turn)>.32&&!f.held)startTrick(p,turn)
  f.held=Math.abs(turn)>.24
  const drag=input.brake||input.footBrake||input.forward<0?.48:.044
  p.speed*=Math.exp(-drag*dt)
  p.lateral=damp(p.lateral,l.id===0?turn*5.6:0,3,dt)
  const s=Math.sin(p.heading),c=Math.cos(p.heading)
  // On an edge drop let gravity slide the vehicle out from the support rail.
  const slip=f.missed&&f.side?f.side*Math.min(3.2,f.time*8)*dt:0
  const x=p.x+(p.speed*s+p.lateral*c)*dt+Math.cos(park.heading)*slip
  const z=p.z+(-p.speed*c+p.lateral*s)*dt+Math.sin(park.heading)*slip
  const nextY=y+(f.vy-gravity*dt/2)*dt
  if(p.w.inside(x,z)&&!p.w.hitBuilding(x,z,spec.width*.44,nextY)){p.x=x;p.z=z}
  else{p.speed=0;p.lateral=0;f.missed=true}
  const q=parkLocal(p.x,p.z),ground=p.w.height(p.x,p.z)
  f.vy-=gravity*dt
  p.y=Math.max(ground,nextY);p.lift=f.height=p.y-ground
  p.pitch=Math.atan2(f.vy,Math.max(12,Math.abs(p.speed)))*smooth(0,4,p.lift)*.89
  p.roll=f.bank*(1-smooth(0,.42,f.time))
  if(f.spin){
    const k=(f.time-f.spin.at)/f.spin.duration
    const angle=f.spin.dir*TAU*smooth(0,1,k)
    if(l.id===1)p.roll-=angle
    else p.pitch-=angle
    if(k>=1){f.spin=null;f.turns++}
  }
  if(!f.missed&&from.t<l.ring&&q.t>=l.ring){
    const k=(l.ring-from.t)/(q.t-from.t),center=parkPoint(l.ring,l.e)
    const dy=mix(y,p.y,k)+(spec.height||1.5)*.5-p.w.height(center.x,center.z)-l.ringHeight
    if(Math.hypot(mix(from.e,q.e,k)-l.e,dy)<=l.radius-spec.width*.38){
      f.gates=1;p.emit('waypoint')
    }
  }
  if(nextY>ground||f.vy>0)return
  const outside=f.missed||Math.abs(wrap(p.roll))>.75||Math.abs(wrap(p.pitch))>.75
  const error=Math.hypot(q.t-l.target,q.e-l.e)
  const pad=Math.round(500*clamp(1-error/l.targetRadius,0,1))
  const score=outside?0:pad+f.gates*300+f.turns*200
  p.shock=outside?.36:.095;p.speed*=outside?.28:.82
  const detail=outside?'코스 이탈':(f.gates?'링 통과 · ':'')+(f.turns?f.turns+'회전 · ':'')+
    (pad?'착지 오차 '+error.toFixed(1)+' m':'비거리 '+Math.max(0,q.t-l.lip).toFixed(1)+' m')
  finish(p,f,score,detail)
}

export function ridePark(p,input,dt,spec){
  const f=p.flight,l=f.lane
  if(f.air){fly(p,f,input,dt,spec);return p.speed*dt}
  const prev=parkLocal(p.x,p.z)
  f.time+=dt
  drivePower(p,input,dt)
  if(Math.abs(p.speed)>.08&&!p.braking){
    const v=p.speed-gravity*Math.sin(p.pitch)*dt
    p.speed=v*p.speed>0?v:0
  }
  const wheelbase=spec.axleFront+spec.axleRear
  const steer=p.steer*.55/(1+.062*Math.abs(p.speed))
  p.heading+=clamp(p.speed*Math.tan(steer)/wheelbase,-1.5,1.5)*setupFor(p.type,p.tune).grip*dt
  const step=p.speed*dt,travel=step*Math.cos(p.pitch)
  p.x+=Math.sin(p.heading)*travel;p.z-=Math.cos(p.heading)*travel
  const {t,e}=parkLocal(p.x,p.z),side=Math.abs(e-l.e)
  onDeck(p,f,spec)
  if(side>rampWidth(l,t)-spec.track*.42){
    if(f.height>.32)launch(p,f,true)
    else release(p)
  }else if(l.id!==2&&t>=l.lip){
    launch(p,f,false)
  }else if(l.id===2){
    if(t>=-34&&t<=42)f.offset=Math.max(f.offset,side)
    const gate=bridgeGates[f.reverse?2-f.gates:f.gates]
    if(f.reverse?prev.t>=gate&&t<gate:prev.t<=gate&&t>gate){
      f.gates++;p.emit('waypoint')
    }
    const axle=Math.max(spec.axleFront,spec.axleRear)
    if(t>l.lip+axle||t<l.rampStart-axle){
      if(f.gates===3)finish(p,f,600+Math.round(400*clamp(1-f.offset/1.6,0,1)),'균형 주행 완료 · '+f.time.toFixed(1)+'초')
      else release(p)
    }
  }else if(t<l.rampStart-Math.max(spec.axleFront,spec.axleRear))release(p)
  return step
}
