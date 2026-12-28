import {clamp,mix,smooth,TAU,wrap} from './math.js'
import {drivePower,tuning} from './powertrain.js'

export const loop={x:-137,z:1029,exitZ:1039,radius:15,width:7.6,start:-57,end:-199,apron:8}
export const loopStart={x:loop.start,z:loop.z,heading:-Math.PI/2,lift:0}
const length=TAU*loop.radius,west=-Math.PI/2

// Distance increases west along the approach. Depth extends outwards into
// the track bed. The lane changes over the top so both mouths lie flat.
export function loopPoint(w,d,across=0,depth=0){
  const base=w.height(loop.x,loop.z)+.035,r=loop.radius
  if(d<0||d>length){
    const entry=d<0,offset=entry?d:d-length
    const x=loop.x-offset,z=(entry?loop.z:loop.exitZ)+across
    const y=mix(base,w.height(x,z)+.035,smooth(0,loop.apron,Math.abs(offset)))
    return [x,y-depth,z]
  }
  const angle=d/r,z=mix(loop.z,loop.exitZ,smooth(.28,.72,d/length))+across
  return [loop.x-(r+depth)*Math.sin(angle),base+r-(r+depth)*Math.cos(angle),z]
}

// The chord through the tyre contacts pitches long and short cars onto
// the curve at their own wheelbase. vehicleFrame rotates about the body
// centre, so offset that pivot to keep both axles down even at the ceiling.
function place(p,spec){
  const f=p.flight,ride=f.ride,d=ride.distance
  const q=crossGrade(d)
  const along=Math.cos(Math.atan(q)-ride.angle),side=-Math.sin(ride.angle)*Math.hypot(1,q)
  const rear=loopPoint(p.w,d-spec.axleRear*along,ride.across-spec.axleRear*side)
  const front=loopPoint(p.w,d+spec.axleFront*along,ride.across+spec.axleFront*side)
  const dx=front[0]-rear[0],dy=front[1]-rear[1],dz=front[2]-rear[2]
  const sign=dx>0?-1:1
  p.heading=west+Math.atan2(-dz*sign,Math.abs(dx))
  p.pitch=Math.atan2(dy,sign*Math.hypot(dx,dz))
  // The road bed changes lanes at the crown. Bank relative to the chord so
  // the outside tyres follow its radial normal through this diagonal section.
  const radialPitch=Math.atan2(dy,-dx),sh=Math.sin(p.heading),ch=Math.cos(p.heading)
  const sp=Math.sin(p.pitch),cp=Math.cos(p.pitch),radialX=Math.sin(radialPitch),radialY=Math.cos(radialPitch)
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
  ride.progress=clamp(d/length,0,1)
}

export function enterLoop(p,spec){
  const d=loop.x-p.x
  if(d< -loop.apron-spec.axleFront||d>.65||p.speed<=0||p.roof||p.lift>.3||
    Math.abs(p.z-loop.z)>(loop.width-spec.width)*.5)return false
  const angle=wrap(p.heading-west)
  if(Math.abs(angle)>.42)return false
  const ride={distance:d,angle,across:p.z-loop.z,progress:0}
  p.flight={mode:'loop',time:0,height:0,vy:0,thrust:0,ride}
  p.lateral=0;p.spin=0;p.roll=0;p.skid=0;p.drifting=false;p.driftLoad=0;p.driftDirection=0
  p.offroad=false
  place(p,spec)
  return true
}

// A rolling car must provide its own centripetal acceleration on the upper half.
// Losing contact hands the current tangent velocity to the ordinary fall solver.
function loseContact(p) {
  const speed=p.speed*Math.cos(p.pitch)
  p.fall={mode:'air',loop:true,time:0,waterY:0,vx:speed*Math.sin(p.heading),vz:-speed*Math.cos(p.heading),vy:p.speed*Math.sin(p.pitch)}
  p.flight=null;p.boosting=false;p.throttle=0;p.skid=0
  p.emit('hint','루프 이탈 · 속도를 더 높여 보세요')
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
  const [limit,accel,grip]=tuning[p.type]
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
  if(c.mode===2)return bonnet(c,p,aspect,spec)
  const d=p.flight.ride.distance,base=p.w.height(loop.x,loop.z)
  const portrait=clamp(1.3-aspect,0,1),wide=c.mode===1
  const reveal=smooth(-loop.apron,17,d)*(1-smooth(length-16,length+loop.apron,d))
  const distance=(wide?40:30)*(1+portrait*.55)
  const tx=mix(p.x-3.4,mix(p.x,loop.x,wide?.78:.36),reveal)
  const ty=mix(p.y+1.12,mix(p.y+1.2,base+loop.radius,wide?.75:.31),reveal)
  const tz=mix(p.z,(loop.z+loop.exitZ)*.5,.35*reveal)
  c.eye=[mix(p.x+7,tx+6,reveal),mix(p.y+3,base+12+Math.max(0,p.y-base)*.4,reveal),
    mix(p.z,tz+distance,reveal)]
  c.target=[tx,ty,tz];c.viewUp=null;c.yaw=west
  const dx=tx-c.eye[0],dz=tz-c.eye[2],range=Math.hypot(dx,dz)
  c.fx=dx/range;c.fz=dz/range;c.fov=(wide?1.04:.96)+portrait*.20
}
