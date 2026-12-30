import {clamp} from './math.js'
import {electricCar} from './fleet.js'
import {tuning} from './powertrain.js'

export const reversing=car=>car.speed<-.05

// Replays have poses but no live gearbox. Fall back to a speed-dependent
// display there. Normal play uses the same engine and shift data as the sound.
export function gaugeState(car,sound,minutes){
  const type=car.type,ev=electricCar(type)||type==='bus'
  const speed=Math.min(999,Math.round(Math.abs(car.speed||0)*3.6))
  const sync=!ev&&sound?.vehicle===type&&sound.redline>0
  const gear=reversing(car)?'R':ev||speed<2?'D':String(sync?sound.gear+1:Math.min(6,Math.floor(speed/33)+1))
  const redline=sync?sound.redline:7000
  const maxRPM=Math.ceil((redline+400)/1000)
  const rpm=sync?sound.rpm:speed?(1200+Math.min(4200,(speed%33)*129)):800
  const throttle=clamp(car.throttle||0,0,1)
  const power=car.braking&&speed>0?-.24:Math.min(1,throttle*(car.boosting?1:.76)+Math.min(.18,speed/460))
  const value=ev?power:clamp(rpm/(1000*maxRPM),0,1)
  const load=Math.round(100*clamp(power,0,1))
  const maxSpeed=Math.ceil(tuning[type][0]*3.6/40)*40
  return {speed,gear,ev,maxSpeed,maxRPM,redline,load,boost:Math.round(100*clamp(car.boost??1,0,1)),
    level:Math.round(value*180)/180,braking:!!car.braking,lights:minutes>=1100,
    clock:String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')}
}
