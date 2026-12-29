import {clamp,damp} from './math.js'
import {vehicleField} from './fleet.js'
import {canTune,normalizeTune,tuneParts} from './tuning.js'

export const tuning={
  ...vehicleField('tuning'),
  sport:[53,7.6,1.03],sedan:[47,5.8,1],compact:[39,5.1,1.08],
  x5:[58,7.9,.99],rexton:[42,4.75,.86],sportage:[47,5.7,.96],
  countryman:[59,8.5,1.1],morning:[39,5.3,1.08],
  suv:[44,5.5,.94],truck:[35,4.1,.9],bus:[27.8,3.25,.77]
}
const approach=(v,to,step)=>v+clamp(to-v,-step,step)

// The garage, tyres, loop and road all use the same numbers. Paint and trim
// bits are ignored so switching wheels cannot change a performance result.
const setups=new Map()
export function setupFor(type,tune=0){
  const code=tune&&canTune(type)?normalizeTune(tune)&~511:0
  const key=code?type+'/'+code:type
  if(!setups.has(key)){
    const [limit,accel,grip]=tuning[type],{engine,brake,tires,boost}=tuneParts(code)
    setups.set(key,{limit:limit*(1+.06*engine),accel:accel*(1+.12*engine),
      grip:grip*(1+.055*tires),brake:1+brake*.14,thrust:1.85+boost*.14,
      burn:.235/(1+boost*.15),charge:.078*(1+boost*.14)})
  }
  return setups.get(key)
}

// Road and loop share the same engine, brakes, steering response and boost tank.
export function drivePower(p,input,dt,sliding=false){
  const setup=setupFor(p.type,p.tagIt||p.taxi||p.patrol?0:p.tune),v=Math.abs(p.speed)
  const limit=p.tagIt?57:setup.limit,accel=p.tagIt?8.6:setup.accel
  const target=input.footBrake?0:input.forward||0,cap=p.offroad?limit*.7:limit
  p.throttle=Math.abs(target)
  p.braking=input.footBrake||input.brake||p.speed*target<-.08
  p.steer=damp(p.steer,input.turn||0,Math.abs(input.turn)>.04?8.1:11.5,dt)
  p.boosting=!input.brake&&input.sprint&&target>.2&&p.speed>2&&p.boost>.018&&!p.offroad&&p.type!=='bus'
  p.boost=clamp(p.boost+dt*(p.boosting?-setup.burn:input.sprint?0:setup.charge),0,1)
  if(input.footBrake)p.speed=approach(p.speed,0,dt*13.3*setup.brake)
  else if(sliding){
    const slideSpeed=target>0?Math.min(cap,6+Math.min(12,limit*.22)*target):0
    p.speed=approach(p.speed,slideSpeed,(target>0?accel*.55:4.6)*dt)
  }else if(input.brake)p.speed=approach(p.speed,0,dt*(p.type==='bus'?8.7:12.6)*setup.brake)
  else if(target){
    const drag=1-Math.min(.92,v/limit)*.76
    const rate=p.braking?13.3*setup.brake:(target<0?4.5:accel*drag)*(p.boosting?setup.thrust:1)
    p.speed=approach(p.speed,target>0?cap:-Math.min(10,cap),rate*Math.abs(target)*dt)
  }else p.speed=approach(p.speed,0,(1.15+v*(p.offroad?.09:.024)+v*v*.0015)*dt)
  // Bleed off excess speed on entry. Rolling resistance applies while
  // coasting so even a low-powered car can reach its own dirt limit.
  if(Math.abs(p.speed)>cap)p.speed=approach(p.speed,Math.sign(p.speed)*cap,dt*12)
  return cap
}
