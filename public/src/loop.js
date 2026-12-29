import {clamp,mix,smooth,TAU,wrap} from './math.js'
import {canLoop} from './fleet.js'
import {drivePower,setupFor} from './powertrain.js'
import {loop,loopLength as length,loopPoint,sweepLoopTrack,trackDistance} from './loop-track.js'
export {loop,loopPoint,loopStart} from './loop-track.js'

const west=-Math.PI/2

// The chord through the tyre contacts pitches long and short cars onto
// the curve at their own wheelbase. vehicleFrame rotates about the body
// centre, so offset that pivot to keep both axles down even at the ceiling.
function place(p,spec){
  const f=p.flight,ride=f.ride,d=ride.distance
  const q=crossGrade(d)
  const along=Math.cos(Math.atan(q)-ride.angle),side=-Math.sin(ride.angle)*Math.hypot(1,q)
  const facing=ride.reverse?-1:1
  const point=(distance,across)=>loopPoint(p.w,ride.reverse?length-distance:distance,facing*across)
  const rear=point(d-spec.axleRear*along,ride.across-spec.axleRear*side)
  const front=point(d+spec.axleFront*along,ride.across+spec.axleFront*side)
  const dx=front[0]-rear[0],dy=front[1]-rear[1],dz=front[2]-rear[2]
  const sign=dx*facing>0?-1:1
  p.heading=facing*west+Math.atan2(-dz*facing*sign,Math.abs(dx))
  p.pitch=Math.atan2(dy,sign*Math.hypot(dx,dz))
  // The road bed changes lanes at the crown. Bank relative to the chord so
  // the outside tyres follow its radial normal through this diagonal section.
  const radialPitch=Math.atan2(dy,-dx*facing),sh=Math.sin(p.heading),ch=Math.cos(p.heading)
  const sp=Math.sin(p.pitch),cp=Math.cos(p.pitch),radialX=facing*Math.sin(radialPitch),radialY=Math.cos(radialPitch)
  p.roll=Math.atan2(-ch*radialX,-sh*sp*radialX+cp*radialY)
  const sr=Math.sin(p.roll),cr=Math.cos(p.roll)
  const upX=-ch*sr-sh*sp*cr,upY=cp*cr,upZ=-sh*sr+ch*sp*cr
  const pivot=(spec.height??(p.type==='bus'?3.4:1.5))*.5
  const lift=pivot+.012,weight=spec.axleRear/(spec.axleFront+spec.axleRear)
  p.x=mix(rear[0],front[0],weight)+upX*lift
  p.y=mix(rear[1],front[1],weight)+upY*lift-pivot-.045
  p.z=mix(rear[2],front[2],weight)+upZ*lift
  f.height=p.lift=Math.max(0,p.y-p.w.height(p.x,p.z))
  f.vy=p.speed*Math.sin(p.pitch)
  const canonical=ride.reverse?length-d:d
  ride.progress=clamp((ride.fromWest?length-canonical:canonical)/length,0,1)
}

function mount(p,spec,ride){
  p.flight={mode:'loop',time:0,height:0,vy:0,thrust:0,ride}
  p.fall=null;p.lateral=0;p.spin=0;p.roll=0;p.skid=0;p.drifting=false;p.driftLoad=0;p.driftDirection=0
  p.offroad=false
  place(p,spec)
  return true
}

export function enterLoop(p,spec,next=p){
  if(Math.abs(next.x-loop.x)>loop.apron+spec.length||Math.abs(next.z-(loop.z+loop.exitZ)/2)>12||
    !p.speed||p.roof||p.lift>.3)return false
  const reverse=Math.sin(p.heading)>0,facing=reverse?-1:1
  const angle=wrap(p.heading-west*facing)
  if(Math.abs(angle)>.42)return false
  const backing=p.speed<0,exit=backing!==reverse
  const z=exit?loop.exitZ:loop.z,across=(next.z-z)*facing
  const forward=(loop.x-next.x)*(exit?-1:1)
  if(forward < -loop.apron-(backing?spec.axleRear:spec.axleFront)||
    forward>Math.max(.65,Math.abs(next.x-p.x))||
    Math.abs(across)>(loop.width-spec.width*Math.cos(angle)-spec.length*Math.abs(Math.sin(angle)))*.5)return false
  return mount(p,spec,{reverse,backing,fromWest:exit,distance:backing?length-forward:forward,angle,across,progress:0})
}

// A rolling car must provide its own centripetal acceleration on the upper half.
// Losing contact hands the current tangent velocity to the ordinary fall solver.
function loseContact(p) {
  const speed=p.speed*Math.cos(p.pitch)
  const {reverse,backing,fromWest}=p.flight.ride
  p.fall={mode:'air',loop:true,time:0,waterY:0,reverse,backing,fromWest,pitchRate:p.speed/loop.radius,vx:speed*Math.sin(p.heading),vz:-speed*Math.cos(p.heading),vy:p.speed*Math.sin(p.pitch)}
  p.flight=null;p.boosting=false;p.throttle=0;p.skid=0
  p.emit('hint','루프 이탈 · 속도를 더 높여 보세요')
}

// Stop a ground vehicle at the actual skirt of the road bed. Its body may
// pass underneath higher panels or alongside the ring at the same height.
export function blockLoopGround(p,spec,next){
  const hit=sweepLoopTrack(p,spec,p,next)
  if(!hit)return false
  const t=Math.max(0,hit.t-.002)
  const dx=next.x-p.x,dz=next.z-p.z
  p.x+=dx*t;p.z+=dz*t
  const speed=Math.hypot(p.speed,p.lateral)
  p.speed=speed>2?-p.speed*.14:0;p.lateral=0;p.spin=0
  if(speed>2&&p.cooldown<=0){
    p.shock=clamp(speed*.018,.07,.5);p.cooldown=.4;p.emit('impact')
  }
  return true
}

export function catchLoopFall(p,from,spec){
  const f=p.fall,hit=sweepLoopTrack(p,spec,from,p)
  if(!hit)return false
  const {panel,normal,t}=hit
  p.x=mix(from.x,p.x,t);p.y=mix(from.y,p.y,t);p.z=mix(from.z,p.z,t)
  const pivot=(spec.height??(p.type==='bus'?3.4:1.5))*.5
  const d=trackDistance(p.w,p.x,p.y+.045+pivot,panel),angle=clamp(d/loop.radius,0,TAU)
  const [,surface,lane]=loopPoint(p.w,d)
  const across=p.z-lane,room=(loop.width-spec.width)/2
  const cs=Math.cos(angle),sn=Math.sin(angle),grade=crossGrade(d)
  const tangent=(-cs*f.vx+sn*f.vy+grade*f.vz)/Math.hypot(1,grade)
  const inward=normal[0]*panel.normal[0]+normal[1]*panel.normal[1]
  // A tyre can land on the kerb with the other side hanging out. Once
  // supported from below, settle inside that edge instead of bouncing forever.
  const onDeck=panel.road&&Math.abs(across)<=loop.width*.5
  const onKerb=f.loop&&normal[1]>.38&&p.y>surface-.35&&Math.hypot(f.vx,f.vy,f.vz)<2.5&&
    Math.abs(across)<=loop.width*.5+spec.width*.75
  if((onDeck||onKerb)&&canLoop(p.type)&&inward>.4&&tangent*tangent/loop.radius+9.81*cs>.4){
    const forward=Math.cos(p.pitch||0)
    const alignment=sn*Math.sin(p.pitch||0)-forward*(cs*Math.sin(p.heading)+grade*Math.cos(p.heading))
    const reverse=Math.abs(alignment)>.2?alignment<0:!!f.reverse,facing=reverse?-1:1
    p.speed=tangent*facing*.84
    p.shock=clamp(Math.abs(f.vy)*.012,.04,.4)
    const fromWest=f.fromWest??reverse
    mount(p,spec,{reverse,backing:reverse!==fromWest,fromWest,interrupted:true,distance:reverse?length-d:d,
      across:facing*clamp(across,-room,room),angle:0,progress:0})
    p.emit('fallLand')
    return true
  }
  // On the outer shell or the narrow edge, redirect just the incoming
  // normal velocity. The tangential component lets the car slide away.
  const incoming=f.vx*normal[0]+f.vy*normal[1]+f.vz*normal[2]
  const correction=hit.overlap+.016
  p.x+=normal[0]*correction;p.y+=normal[1]*correction;p.z+=normal[2]*correction
  const impulse=Math.min(0,incoming)*1.24
  f.vx=(f.vx-impulse*normal[0])*.92
  f.vy=(f.vy-impulse*normal[1])*.92
  f.vz=(f.vz-impulse*normal[2])*.92
  p.lift=Math.max(0,p.y-p.w.height(p.x,p.z))
  if(incoming< -2&&p.cooldown<=0){
    p.shock=clamp(-incoming*.02,.06,.48);p.cooldown=.3;p.emit('impact')
  }
  return true
}

// The top crossover is part of the road surface. Its tangent is independent of
// where the player is across the lane, including through both vertical slopes.
function crossGrade(d){
  const t=clamp((d/length-.28)/.44,0,1)
  return (loop.exitZ-loop.z)*6*t*(1-t)/(.44*length)
}

export function rideLoop(p,input,dt,spec){
  const f=p.flight,ride=f.ride,previous=p.speed
  const brake=!!(input.footBrake||input.brake)
  const {limit,accel,grip}=setupFor(p.type,p.tune)
  drivePower(p,input,dt)
  if(previous<0&&input.forward>0&&!brake)
    p.speed=Math.min(p.speed,previous+accel*input.forward*dt)
  // Gravity acts along the actual tyre path. A held brake can stop and hold
  // the vehicle on the lower half but never commands reverse.
  const next=p.speed-9.81*Math.sin(p.pitch)*dt
  p.speed=brake?Math.sign(previous)*Math.max(0,Math.sign(previous)*next):clamp(next,-25,limit)
  const step=(previous+p.speed)*.5*dt
  const q=crossGrade(ride.distance)
  const steer=p.steer*.55/(1+.072*Math.abs(p.speed))
  const yaw=clamp(p.speed*Math.tan(steer)/(spec.axleFront+spec.axleRear),-1.3,1.3)*grip
  ride.angle=clamp(ride.angle+yaw*dt,-.5,.5)
  const along=Math.cos(Math.atan(q)-ride.angle)
  ride.distance+=step*along;f.time+=dt
  ride.across-=step*Math.sin(ride.angle)*Math.hypot(1,q)
  // Only the painted edge kerbs correct a line. A glancing hit costs speed
  // and reflects the transverse component, never pulling the car to centre.
  const side=Math.sign(ride.across)
  const room=(loop.width-spec.width*Math.cos(ride.angle)-spec.length*Math.abs(Math.sin(ride.angle)))*.5-.08
  p.skid=0
  if(Math.abs(ride.across)>room){
    ride.across=side*Math.max(.05,room)
    if(side*step*ride.angle<0){
      const hit=Math.abs(p.speed*Math.sin(ride.angle))
      p.speed*=Math.cos(ride.angle);ride.angle*=-.2
      p.skid=clamp(hit*.14,0,1)
      if(hit>2&&p.cooldown<=0){
        p.shock=clamp(hit*.027,.06,.42);p.cooldown=.24;p.emit('impact')
      }
    }
  }
  place(p,spec)
  if(ride.distance>length+loop.apron+spec.axleRear||ride.distance< -loop.apron-spec.axleFront){
    p.flight=null;p.lift=0;p.pitch=0;p.roll=0;p.skid=0
    p.y=p.w.height(p.x,p.z)
  }else if((p.speed*along)**2/loop.radius+9.81*Math.cos(ride.progress*TAU)<0){
    loseContact(p)
  }
  return step
}

function bonnet(c,p,aspect,spec){
  // Use the track normal as camera up, including at both vertical tangents.
  const s=Math.sin(p.heading),z=-Math.cos(p.heading),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch)
  const cr=Math.cos(p.roll),sr=Math.sin(p.roll)
  const forward=[s*cp,sp,z*cp],up=c.viewUp=[z*sr-s*sp*cr,cp*cr,-s*sr-z*sp*cr]
  const pivot=(spec.height??(p.type==='bus'?3.4:1.5))*.5,base=[p.x,p.y+.045+pivot,p.z]
  c.eye=base.map((v,i)=>v+up[i]*(pivot+.08)+forward[i]*spec.axleFront*.85)
  c.target=c.eye.map((v,i)=>v+forward[i]*14-up[i]*(.8+c.up*7))
  c.fx=forward[0];c.fz=forward[2];c.fov=1.14+clamp(1.2-aspect,0,1)*.23
}

export function loopCamera(c,p,dt,aspect,spec){
  c.followY=p.y
  if(c.mode===2&&!p.fall)return bonnet(c,p,aspect,spec)
  // Keep the whole ring in view after losing grip, through the next contact.
  const ride=p.flight?.ride||p.fall
  const d=ride.distance??length*.5,base=p.w.height(loop.x,loop.z)
  const portrait=clamp(1.3-aspect,0,1),wide=c.mode===1
  const reveal=smooth(-loop.apron,17,d)*(1-smooth(length-16,length+loop.apron,d))
  const distance=(wide?40:30)*(1+portrait*.55)
  const facing=ride.reverse?-1:1
  const tx=mix(p.x-3.4*facing,mix(p.x,loop.x,wide?.78:.36),reveal)
  const ty=mix(p.y+1.12,mix(p.y+1.2,base+loop.radius,wide?.75:.31),reveal)
  const tz=mix(p.z,(loop.z+loop.exitZ)*.5,.35*reveal)
  c.eye=[mix(p.x+7*facing,tx+6*facing,reveal),mix(p.y+3,base+12+Math.max(0,p.y-base)*.4,reveal),
    mix(p.z,tz+distance,reveal)]
  c.target=[tx,ty,tz];c.viewUp=null;c.yaw=west*facing
  const dx=tx-c.eye[0],dz=tz-c.eye[2],range=Math.hypot(dx,dz)
  c.fx=dx/range;c.fz=dz/range;c.fov=(wide?1.04:.96)+portrait*.20
}
