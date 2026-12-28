import {clamp,damp,mix,smooth,TAU,wrap} from './math.js'

export const loop={x:-137,z:1029,exitZ:1039,radius:15,width:7.6,start:-57,end:-199,apron:8}
export const loopStart={x:loop.start,z:loop.z,heading:-Math.PI/2,lift:0}
const length=TAU*loop.radius,west=-Math.PI/2
const minimum=25/3.6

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
  const align=1-smooth(ride.entry,2,d),across=align*ride.across
  const rear=loopPoint(p.w,d-spec.axleRear,across),front=loopPoint(p.w,d+spec.axleFront,across)
  const dx=front[0]-rear[0],dy=front[1]-rear[1],dz=front[2]-rear[2]
  const sign=dx>0?-1:1
  p.heading=west+Math.atan2(-dz*sign,Math.abs(dx))+ride.angle*align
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
  const ride={distance:d,entry:d,angle,across:p.z-loop.z,progress:0,assisted:p.speed>=minimum,rolling:false}
  p.flight={mode:'loop',time:0,height:0,vy:0,thrust:0,ride}
  p.lateral=0;p.spin=0;p.roll=0;p.skid=0;p.drifting=false;p.driftLoad=0;p.driftDirection=0
  p.boosting=false;p.offroad=false
  place(p,spec)
  return true
}

export function rideLoop(p,input,dt,spec){
  const f=p.flight,ride=f.ride,previous=p.speed
  const brake=Boolean(input.footBrake||input.brake)
  p.boosting=false
  p.throttle=brake?0:Math.max(0,input.forward)
  p.braking=brake;p.steer=damp(p.steer,0,8,dt)
  const slope=Math.sin(p.pitch)
  if(ride.distance<1){
    if(brake||input.forward<0)ride.assisted=false
    else if(p.speed>=minimum)ride.assisted=true
  }
  if(ride.assisted){
    // Powered rails help at the minimum entry speed. A fast entry carries
    // its own kinetic energy uphill, then gravity accelerates the descent.
    const cruise=17+(1-clamp(f.height/(2*loop.radius),0,1))*4
    const thrust=clamp((cruise-previous)*2,0,16)
    const drag=.028*previous+Math.max(0,(previous-38)*1.8)
    p.speed=Math.max(1,previous+(thrust-9.81*slope-drag)*dt)
    p.boosting=thrust>3
  }else if(brake){
    p.speed=Math.sign(previous)*Math.max(0,Math.abs(previous)-14*dt)
  }else{
    const power=ride.rolling?Math.min(input.forward,0)*5:input.forward*5.8*(1-Math.max(0,slope))
    p.speed=clamp(previous+(power-9.81*slope-.035*previous)*dt,-12,35)
    if(p.speed<-.01)ride.rolling=true
  }
  const step=(previous+p.speed)*.5*dt
  ride.distance+=step;f.time+=dt
  place(p,spec)
  if(ride.distance>length+loop.apron+spec.axleRear||ride.distance< -loop.apron-spec.axleFront){
    p.flight=null;p.lift=0;p.pitch=0;p.roll=0;p.boosting=false
    p.y=p.w.height(p.x,p.z)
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
  if(c.mode===2)return bonnet(c,p,aspect,spec)
  const d=p.flight.ride.distance,base=p.w.height(loop.x,loop.z)
  const portrait=clamp(1.3-aspect,0,1),wide=c.mode===1
  const reveal=smooth(-loop.apron,17,d)*(1-smooth(length-16,length+loop.apron,d))
  const distance=(wide?40:30)*(1+portrait*.55)*c.zoom
  const tx=mix(p.x-3.4,mix(p.x,loop.x,wide?.78:.36),reveal)
  const ty=mix(p.y+1.12,mix(p.y+1.2,base+loop.radius,wide?.75:.31),reveal)
  const tz=mix(p.z,(loop.z+loop.exitZ)*.5,.35*reveal)
  c.eye=[mix(p.x+7,tx+6,reveal),mix(p.y+3,base+12+Math.max(0,p.y-base)*.4,reveal),
    mix(p.z,tz+distance,reveal)]
  c.target=[tx,ty,tz];c.viewUp=null;c.yaw=west
  const dx=tx-c.eye[0],dz=tz-c.eye[2],range=Math.hypot(dx,dz)
  c.fx=dx/range;c.fz=dz/range;c.fov=(wide?1.04:.96)+portrait*.20
}
