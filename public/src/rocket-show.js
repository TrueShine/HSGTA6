import {pad,ramp,rocketBay} from './rocket-pad.js'
import {rollWheels,specs} from './actors.js'
import {clamp,damp,mix,smooth,TAU,wrap} from './math.js'
import {rocketCamera} from './flight.js'
import {garagePreferences} from './tuning.js'

export const shows=['kickflip','ramp','launch']
export const showNames=['킥플립','수직 램프','가속 시험']
// Stop with both axles against the five-metre ceiling, including the front
// contact patch. The centre of the car must not reach the edge of the lip.
const wallStart=pad.start-ramp.x,arcLength=Math.PI*ramp.radius,holdX=ramp.x+ramp.lip-1.85
const lipEnd=wallStart+arcLength+holdX-ramp.x
const launchLine=36,rollLength=47,mph60=26.8224,wallLanding=-74
const approach=(v,target,amount)=>v+clamp(target-v,-amount,amount)

export function enterShow(p,id){
  if(!shows.includes(id))return
  if(p.type!=='roadster'){
    p.type='roadster';p.color=rocketBay.color;p.registration=undefined;p.tune=0
    Object.assign(p,garagePreferences.get(p.type))
  }
  const z=id==='ramp'?pad.wall:id==='launch'?pad.sprint:pad.flip
  const demo={id,phase:'ready',run:0,clock:0,armed:false,elapsed:0,mph:0,peak:0}
  p.teleport({x:pad.start,z,heading:-Math.PI/2,lift:0},demo)
  p.damage=[];p.boost=1
}

// The throttle controls the approach. Q can arm the pass early or fire it
// from the line. Once committed the thrusters stabilise the landing.
export function fireShow(p){
  const d=p.demo
  if(d&&d.phase!=='air'&&d.phase!=='brake')d.armed=true
}
function fire(p,d){
  d.phase='air';d.clock=0;d.takeoff=p.y
  p.flight={mode:'stunt',height:p.lift,vy:0,time:0,thrust:1}
  p.emit('liftoff')
}

// Enter from free driving at the front axle. No respawn or vehicle swap.
export function enterRamp(p){
  if(p.x>ramp.x+6||p.x<ramp.x-1.5||Math.abs(p.z-ramp.z)>ramp.width/2||
    p.lift>.1||p.speed<=0||Math.sin(p.heading)>-.79)return false
  const spec=specs[p.type]
  if(p.x>ramp.x+spec.axleFront+ramp.apron||Math.abs(p.z-ramp.z)>(ramp.width-spec.width)/2)return false
  const run=pad.start-p.x,entry={run,z:p.z,heading:p.heading}
  const d={id:'ramp',entry,phase:'drive',run,clock:0,armed:true,elapsed:0,peak:0}
  p.spin=0;p.roll=0;p.lateral=0;p.skid=0;p.drifting=false;p.driftLoad=0;p.driftDirection=0
  p.boosting=false
  if(p.type==='roadster')p.demo=d
  wallPose(p,d)
  return true
}
// Sample each axle independently so the car tips up progressively when
// only the front wheels are on the bend, and levels out again at the lip.
function wallPose(p,d){
  const r=ramp.radius,s=d.run-wallStart,spec=specs[p.type]
  const base=p.w.height(ramp.x,ramp.z)+.03
  if(d.entry){
    p.heading=-Math.PI/2+wrap(d.entry.heading+Math.PI/2)*(1-smooth(d.entry.run,wallStart+3,d.run))
    p.z=mix(d.entry.z,ramp.z,smooth(d.entry.run,wallStart+10,d.run))
  }
  const contact=u=>{
    if(u<0)return [ramp.x-u,mix(p.w.height(ramp.x-u,p.z),base,smooth(-ramp.apron,0,u))]
    if(u>=arcLength)return [ramp.x+u-arcLength,base+2*r]
    return [ramp.x-r*Math.sin(u/r),base+r*(1-Math.cos(u/r))]
  }
  const [ax,ay]=contact(s-spec.axleRear),[bx,by]=contact(s+spec.axleFront)
  const t=spec.axleRear/(spec.axleFront+spec.axleRear)
  const pivot=(spec.height??(p.type==='bus'?3.4:1.5))*.5
  const a=p.pitch=Math.atan2(by-ay,ax-bx)
  const offset=pivot+mix(.045,.015,smooth(-ramp.apron,0,s))
  p.x=mix(ax,bx,t)+offset*Math.sin(a)
  p.y=mix(ay,by,t)+offset*Math.cos(a)-pivot-.045
  p.lift=Math.max(0,p.y-p.w.height(p.x,p.z))
  p.flight={mode:'ramp',height:p.lift,vy:p.speed*Math.sin(a),time:d.clock,thrust:0,ride:d}
  d.peak=Math.max(d.peak,p.flight.height)
}

function backDown(p,d){
  if(!d.entry||d.run>d.entry.run||p.speed>=0)return
  p.flight=null;p.demo=null;p.lift=0;p.pitch=0
}

// Unpowered cars can use the curved lower face, but cannot stick to the
// ceiling. Shed excess speed over the bend, then roll back under gravity.
export function coastRamp(p,input,dt){
  const d=p.flight.ride,before=p.speed
  d.clock+=dt
  p.braking=!!(input.footBrake||input.brake)
  p.throttle=p.braking?0:Math.abs(input.forward)
  if(p.braking)p.speed=approach(before,0,24*dt)
  else{
    const grade=Math.max(0,Math.sin(p.pitch))
    const power=input.forward<0?5*input.forward:d.rolling?0:6*input.forward*(1-grade)
    const remaining=Math.max(.1,wallStart+12-d.run)
    const slow=before>0?before*before/(2*remaining):0
    p.speed=Math.max(-10,before+Math.min(power-9.81*grade,-slow+Math.max(0,power))*dt)
    if(p.speed<0)d.rolling=true
  }
  const step=(before+p.speed)*.5*dt
  rollWheels(p,step);d.run+=step
  wallPose(p,d)
  backDown(p,d)
}
function stunt(p,d,dt){
  const wall=d.id==='ramp',duration=wall?2.65:2.35
  const u=d.clock>=duration-1e-8?1:d.clock/duration,previous=p.y
  if(wall){
    // Convert the inverted pitch to the identical reversed yaw + half roll.
    p.heading=Math.PI/2
    p.roll=Math.PI*(1+smooth(.08,.65,u))
    p.pitch=-.11*Math.sin(Math.PI*u)
    p.x=mix(holdX,wallLanding,u)
  }else{
    p.x=pad.start-launchLine-rollLength*u
    p.roll=TAU*smooth(.075,.92,u)
    p.pitch=.095*Math.sin(TAU*u)
  }
  const ground=p.w.height(p.x,p.z),f=p.flight
  const arc=4*u*(1-u)
  const h=wall?(d.takeoff-ground)*(1-smooth(0,1,u)):10.2*arc
  // The last part of the descent is cushioned by the downward jets.
  f.height=Math.max(0,h)*(1-smooth(.80,1,u)*.88)
  p.y=ground+f.height
  f.vy=(p.y-previous)/dt;f.time=d.clock
  f.thrust=.2+.8*Math.max(1-smooth(.03,.29,u),smooth(.63,.94,u))
  p.speed=(wall?wallLanding-holdX:rollLength)/duration
  p.throttle=.62;p.braking=false
  d.peak=Math.max(d.peak,f.height)
  if(u>=1){
    p.flight=null;p.pitch=0;p.roll=0;p.y=ground;p.shock=.10
    d.phase='brake';d.clock=0
    p.emit('touchdown')
    if(d.entry)p.demo=null
  }
}

export function driveShow(p,input,dt){
  const d=p.demo,wall=d.id==='ramp',launch=d.id==='launch'
  const gas=input.footBrake||input.brake?0:d.armed?1:Math.max(0,input.forward)
  p.throttle=d.phase==='done'?0:gas;p.braking=false;p.boosting=false
  if(d.phase==='ready'&&gas>.01)d.phase='drive'
  if(d.phase==='ready'||d.phase==='done')return
  d.clock+=dt;d.elapsed+=dt
  if(d.phase==='drive'){
    const stop=wall?lipEnd:launch?76:launchLine
    const slow=wall||!launch&&!d.armed
    const cap=Math.min(launch?49:wall?mix(15,7,smooth(37,56,d.run)):20,
      slow?Math.sqrt(2*15*(stop-d.run)):Infinity)
    const before=p.speed
    const target=d.entry&&input.forward<0&&!input.footBrake&&!input.brake?-6:cap*gas
    const braking=d.entry?Math.max(24,(before*before-cap*cap)/Math.max(1,2*(stop-d.run-3))):24
    p.speed=approach(before,target,dt*(target<before?braking:launch?mph60/.81:12))
    if(d.entry)p.braking=!!(input.brake||input.footBrake||target<0)
    if(launch){
      if(!d.mph&&p.speed>=mph60)d.mph=d.elapsed-dt+dt*(mph60-before)/(p.speed-before)
      p.boosting=gas>.5&&p.speed<cap
      if(d.elapsed===dt)p.emit('liftoff')
    }
    const step=Math.min(stop-d.run,(before+p.speed)*dt*.5)
    rollWheels(p,step);d.run+=step
    if(wall&&(d.entry||d.run>=wallStart-specs[p.type].axleFront-ramp.apron)){
      wallPose(p,d)
      backDown(p,d)
    }
    else {p.x=pad.start-d.run;p.y=p.w.height(p.x,p.z)}
    if(d.run>=stop-.00001){
      d.clock=0
      if(launch)d.phase='brake'
      else if(!wall&&d.armed)fire(p,d)
      else {d.phase='hold';p.speed=0;p.throttle=0}
    }
  }else if(d.phase==='hold'){
    p.throttle=0
    if(d.armed&&d.clock>=(wall?.85:0))fire(p,d)
  }else if(d.phase==='air')stunt(p,d,dt)
  else if(d.phase==='brake'){
    p.throttle=0;p.braking=true;p.boosting=false
    const before=p.speed
    p.speed=Math.max(0,before-dt*(launch?34:16))
    const step=(before+p.speed)*dt*.5
    p.x+=step*(wall?1:-1);p.y=p.w.height(p.x,p.z)
    rollWheels(p,step)
    if(!p.speed){d.phase='done';d.armed=false}
  }
  p.lift=Math.max(0,p.y-p.w.height(p.x,p.z))
}

// Stable horizon, with the jump and the row of obstacles sharing the frame.
// The second view pulls back far enough to see the top of the entire ramp.
export function showCamera(c,p,dt,aspect){
  if(c.mode===2)return rocketCamera(c,p,p.heading,aspect)
  const d=p.demo||p.flight.ride,wall=d.id==='ramp',launch=d.id==='launch'
  const ground=p.w.height(p.x,p.z),height=Math.max(0,p.y-ground)
  const portrait=clamp((1.3-aspect)/.85,0,1)
  const sweep=d.entry?smooth(d.entry.run,d.entry.run+10,d.run):smooth(wall?19:10,wall?53:36,d.run)
  const wide=c.mode===1
  const facing=wall?1:-1
  const apex=d.id==='kickflip'?smooth(.3,10,height):0
  // Keep the high camera within its lane. The neighboring ramp and light
  // towers would otherwise pass between the lens and the car on narrow phones.
  const angle=wide?(wall?1.37:.96):mix(.3,wall?1.42:launch?1.24:1.31-.44*apex,sweep)
  if(c.dragTime<=0){
    c.yaw=damp(wrap(c.yaw+Math.PI/2),0,4,dt)-Math.PI/2
    c.up=damp(c.up,0,4,dt)
  }
  const orbit=wrap(c.yaw+Math.PI/2)
  c.dragTime-=dt
  const theta=facing*angle+orbit
  const portraitZoom=1+portrait*(wall?.46:mix(.55,.035+.2*apex,sweep))
  const distance=(wide?(wall?23:12):mix(8.4,launch?12.6:wall?15.8:10.5+10.5*apex,sweep)*portraitZoom)
  const groundEye=ground+(wide?(wall?14:17):mix(2.45,wall?5.1:3.4,sweep))
  const look=wide?0:(1-sweep)*3.4
  c.eye=[p.x+Math.cos(theta)*distance,groundEye+height*(wide?.52:.75)+c.up*distance,
    p.z+Math.sin(theta)*distance]
  c.target=[p.x-look,ground+(wide&&wall?9+height*.12:.77+height*(wide?.58:wall?.84:.49)),p.z]
  c.fov=(wide?1.06:.92)+portrait*.23
  c.fx=Math.sign(c.target[0]-c.eye[0])*Math.abs(Math.cos(theta));c.fz=-Math.sin(theta)
}
