// Speeds are metres per second. Phase advances by distance so hooves stay quiet at a stop.
import {clamp,TAU,wrap} from './math.js'
import {boardVehicle} from './boarding.js'

export const mountTypes={
  pig:{name:'돼지',pace:2.7,sprint:6.1,reverse:1.2,accel:3.9,turn:2.15,jump:3.5,stride:1.22,reach:.41,radius:.35,saddle:.94},
  cow:{name:'소',pace:3.3,sprint:8.3,reverse:1.35,accel:3.25,turn:1.34,jump:4.05,stride:2.02,reach:.75,radius:.44,saddle:1.48},
  horse:{name:'말',pace:5.2,sprint:15,reverse:1.65,accel:5.8,turn:1.68,jump:5.55,stride:2.54,reach:.82,radius:.36,saddle:1.64}
}
export const saddleHeight=kind=>Object.hasOwn(mountTypes,kind)?mountTypes[kind].saddle:0

function roomFor(p,x,z,heading,spec){
  // Test both ends of the body as well as the centre. The existing walking checks
  // cover bridge level, the river bank, vegetation barriers, traffic and parked cars.
  const dx=Math.sin(heading)*spec.reach,dz=-Math.cos(heading)*spec.reach
  for(const k of [0,1,-1])if(!p.canStand(x+k*dx,z+k*dz,p.traffic?.peers,spec.radius))return false
  // At an unprotected elevated edge the next sample can be dry ground far below.
  if(p.lift>1.65&&p.w.viaducts){
    const lift=p.w.viaducts.surface(x,z,p.lift,heading)
    if(Math.abs(p.w.height(x,z)+lift-p.y)>1)return false
  }
  return true
}
function stop(p){
  p.speed=p.lateral=p.stride=p.phase=p.strike=p.vy=p.jump=p.throttle=0
  p.impact=null
  p.life=(p.life+1)%65536
}
export function mountAnimal(p,kind){
  if(!Object.hasOwn(mountTypes,kind)||p.riding||p.passenger||p.fair||p.flight||p.fall||p.roof||p.demo||
    p.impact||p.wreck||p.vy||p.jump||(!p.walking&&Math.abs(p.speed)>1.35))return false
  if(p.mount===kind)return true
  const fromCar=!p.walking
  if(fromCar)p.interact()
  if(!p.walking)return false
  const spec=mountTypes[kind],c=Math.cos(p.heading),s=Math.sin(p.heading)
  // A little extra room beside a car is useful when a longer nose or tail
  // would otherwise start inside another parked vehicle.
  for(const d of [0,.65,-.65,1.2,-1.2]){
    const x=p.x+d*c,z=p.z+d*s
    if(!roomFor(p,x,z,p.heading,spec))continue
    stop(p);p.mount=kind;p.x=x;p.z=z;p.setHeight()
    return true
  }
  if(fromCar&&p.car)boardVehicle(p,p.car)
  return false
}
export function dismountAnimal(p){
  if(!p.mount||!p.walking||p.vy||p.jump||p.impact)return false
  const c=Math.cos(p.heading),s=Math.sin(p.heading)
  for(const side of [-1,1,0]){
    const x=p.x+side*.88*c,z=p.z+side*.88*s
    if(!p.canStand(x,z,p.traffic?.peers))continue
    if(p.lift>1.65&&p.w.viaducts&&Math.abs(p.w.height(x,z)+p.w.viaducts.surface(x,z,p.lift,p.heading)-p.y)>1)continue
    p.mount='';p.x=x;p.z=z;stop(p);p.setHeight()
    return true
  }
  return false
}
export function moveMount(p,input,dt){
  const spec=mountTypes[p.mount],airborne=p.jump>0||p.vy>0
  const forward=input.footBrake?0:clamp(input.forward||0,-1,1)
  const target=forward*(forward<0?spec.reverse:input.sprint?spec.sprint:spec.pace)
  const slowing=p.speed*forward<0||Math.abs(target)<Math.abs(p.speed)
  const change=dt*spec.accel*(slowing?2.1:1)
  p.speed+=clamp(target-p.speed,-change,change)
  const turnRate=spec.turn*(1-.42*Math.abs(p.speed)/spec.sprint)*(airborne?.25:1)
  const heading=wrap(p.heading+turnRate*clamp(input.turn||0,-1,1)*dt)
  if(heading!==p.heading&&roomFor(p,p.x,p.z,heading,spec))p.heading=heading
  const travel=p.speed*dt
  if(Math.abs(travel)>.00001){
    const x=p.x+Math.sin(p.heading)*travel,z=p.z-Math.cos(p.heading)*travel
    if(roomFor(p,x,z,p.heading,spec)){p.x=x;p.z=z}
    else p.speed=0
  }
  p.stride=clamp(Math.abs(p.speed)/spec.pace,0,1)
  if(airborne){
    p.jump=Math.max(0,p.jump+p.vy*dt-6.9*dt*dt)
    p.vy-=13.8*dt
    if(!p.jump){p.vy=0;p.emit('land')}
  }else if(Math.abs(p.speed)>.15){
    const gallop=clamp((Math.abs(p.speed)-spec.pace)/(spec.sprint-spec.pace),0,1)
    const phase=p.phase+Math.abs(travel)*TAU/(spec.stride*(1+1.25*gallop))
    if(Math.floor(phase/Math.PI)!==Math.floor(p.phase/Math.PI))p.emit('hoof')
    p.phase=phase%TAU
  }
}
