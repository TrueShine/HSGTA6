import {clamp,damp} from './math.js'
import {vehicleField} from './fleet.js'

export const tuning={
  ...vehicleField('tuning'),
  sport:[53,7.6,1.03],sedan:[47,5.8,1],compact:[39,5.1,1.08],
  x5:[58,7.9,.99],rexton:[42,4.75,.86],sportage:[47,5.7,.96],
  countryman:[59,8.5,1.1],morning:[39,5.3,1.08],
  suv:[44,5.5,.94],truck:[35,4.1,.9],bus:[27.8,3.25,.77]
}
const approach=(v,to,step)=>v+clamp(to-v,-step,step)

// Road and loop share the same engine, brakes, steering response and boost tank.
export function drivePower(p,input,dt,sliding=false){
  const [limit,accel]=p.tagIt?[57,8.6]:tuning[p.type],v=Math.abs(p.speed)
  const target=input.footBrake?0:input.forward||0,cap=p.offroad?limit*.7:limit
  p.throttle=Math.abs(target)
  p.braking=input.footBrake||input.brake||p.speed*target<-.08
  p.steer=damp(p.steer,input.turn||0,Math.abs(input.turn)>.04?8.1:11.5,dt)
  p.boosting=!input.brake&&input.sprint&&target>.2&&p.speed>2&&p.boost>.018&&!p.offroad&&p.type!=='bus'
  p.boost=clamp(p.boost+dt*(p.boosting?-.235:input.sprint?0:.078),0,1)
  if(input.footBrake)p.speed=approach(p.speed,0,dt*13.3)
  else if(sliding){
    const slideSpeed=target>0?Math.min(cap,6+Math.min(12,limit*.22)*target):0
    p.speed=approach(p.speed,slideSpeed,(target>0?accel*.55:4.6)*dt)
  }else if(input.brake)p.speed=approach(p.speed,0,dt*(p.type==='bus'?8.7:12.6))
  else if(target){
    const drag=1-Math.min(.92,v/limit)*.76
    const rate=p.braking?13.3:(target<0?4.5:accel*drag)*(p.boosting?1.85:1)
    p.speed=approach(p.speed,target>0?cap:-Math.min(10,cap),rate*Math.abs(target)*dt)
  }else p.speed=approach(p.speed,0,(1.15+v*(p.offroad?.09:.024)+v*v*.0015)*dt)
  // Bleed off excess speed on entry. Rolling resistance applies while
  // coasting so even a low-powered car can reach its own dirt limit.
  if(Math.abs(p.speed)>cap)p.speed=approach(p.speed,Math.sign(p.speed)*cap,dt*12)
  return cap
}
