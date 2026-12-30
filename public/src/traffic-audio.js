// Listen only to actual vehicles whose projected paths take them past the listener.
import {clamp} from './math.js'
import {electricCar,flatbed} from './fleet.js'

const radius=38
export function passBy(car,ear,yaw,cockpit=false){
  if(!ear||car===ear||!car||car.wreck||car.flight||car.walking||
    !Number.isFinite(car.speed)||!Number.isFinite(car.heading)||Math.abs(car.speed)<2.2)return null
  const dx=car.x-ear.x,dz=car.z-ear.z,dy=(car.y??0)-(ear.y??0)-(ear.jump||0)
  if(!Number.isFinite(dx+dz+dy)||Math.abs(dy)>6||dx*dx+dz*dz>radius*radius)return null
  const speed=Math.abs(car.speed),sh=Math.sin(car.heading),ch=Math.cos(car.heading)
  const lh=Number.isFinite(ear.heading)?ear.heading:0
  const ls=Number.isFinite(ear.speed)?ear.speed:0,side=Number.isFinite(ear.lateral)?ear.lateral:0
  const vx=car.speed*sh-(ls*Math.sin(lh)+side*Math.cos(lh))
  const vz=-car.speed*ch-(-ls*Math.cos(lh)+side*Math.sin(lh))
  const velocity=vx*vx+vz*vz
  if(velocity<12.25)return null
  const closestTime=-(dx*vx+dz*vz)/velocity
  if(closestTime>2.35||closestTime< -1.85)return null
  const miss=Math.hypot(dx+vx*closestTime,dz+vz*closestTime,dy)
  if(miss>14)return null
  const distance=Math.max(2,Math.hypot(dx,dz,dy))
  const approach=-(dx*vx+dz*vz)/distance
  const sourceRadial=car.speed*(dx*sh-dz*ch)/distance
  const doppler=(343+clamp(sourceRadial+approach,-74,74))/(343+clamp(sourceRadial,-74,74))
  const speedGain=clamp((Math.sqrt(velocity)-3.5)/7.5,0,1)
  const timeGain=clamp((2.35-closestTime)/.63,0,1)*clamp((1.85+closestTime)/.55,0,1)
  const distanceGain=Math.max(0,1-distance/radius)**2/(1+.035*distance)
  const gain=timeGain*distanceGain*speedGain*(1-.44*(miss/14)**2)*(cockpit?.54:ear.walking?1:.80)
  if(gain<.015)return null
  const heavy=car.type==='bus'||car.type==='truck'||car.type==='rexton'||flatbed(car.type)
  const electric=electricCar(car.type)||car.type==='bus',speedRatio=clamp(speed/23,0,1.45)
  // The tyre's bright edge is strongest as it approaches and softens behind it.
  const edge=clamp(.77+approach/90,.56,1.18)
  const look=Number.isFinite(yaw)?yaw:lh
  return {car,gain,pan:clamp((dx*Math.cos(look)+dz*Math.sin(look))/Math.max(4,distance),-.94,.94),
    frequency:(electric?160+5.9*speed:heavy?45+1.6*speed:65+3.05*speed)*doppler,
    motor:gain*(electric?.036:heavy?.10:.071),road:gain*(.09+.11*speedRatio),
    tireHz:(440+1060*speedRatio)*edge*doppler*(cockpit?.62:1)}
}

// At most two persistent voices. Keeping a source on its existing channel prevents
// its stereo image jumping when two passing cars exchange distance ranking.
export class TrafficPasses{
  constructor(create){this.create=create;this.channels=[]}
  fade(now){
    for(const channel of this.channels)if(channel.car){
      channel.car=null
      channel.tone.gain.setTargetAtTime(0,now,.05)
      channel.tire.gain.setTargetAtTime(0,now,.065)
      channel.quietUntil=now+.09
    }
  }
  update(state,now){
    if(!Array.isArray(state.traffic)||!state.listener||state.listener.fair||state.listener.flight||
      state.listener.fall||state.bumper||state.train||state.thrill){this.fade(now);return}
    const yaw=Number.isFinite(state.listenerYaw)?state.listenerYaw:state.listener.heading||0
    const ranked=[]
    const consider=car=>{
      const pass=passBy(car,state.listener,yaw,state.cockpit)
      if(!pass)return
      const rank=pass.gain*(this.channels.some(c=>c.car===car)?1.16:1)
      const candidate={pass,rank}
      if(!ranked[0]||rank>ranked[0].rank)ranked.unshift(candidate)
      else if(!ranked[1]||rank>ranked[1].rank)ranked[1]=candidate
      if(ranked.length>2)ranked.pop()
    }
    for(const car of state.traffic)consider(car)
    if(state.trafficPeers)for(const car of state.trafficPeers.values()){
      if(car.ready&&!car.riding&&!car.fair)consider(car)
    }
    const wanted=ranked.map(item=>item.pass)
    for(const channel of this.channels){
      if(channel.car&&!wanted.some(p=>p.car===channel.car)){
        channel.car=null;channel.quietUntil=now+.09
        channel.tone.gain.setTargetAtTime(0,now,.045)
        channel.tire.gain.setTargetAtTime(0,now,.055)
      }
    }
    for(const pass of wanted){
      let c=this.channels.find(c=>c.car===pass.car)
      c??=this.channels.find(c=>!c.car&&now>=c.quietUntil)
      if(!c&&this.channels.length<2){
        c=this.create(this.channels.length)
        this.channels.push(c)
      }
      if(!c)continue
      c.car=pass.car
      c.pan(pass.pan,now)
      c.tone.source.frequency.setTargetAtTime(pass.frequency,now,.075)
      c.tone.gain.setTargetAtTime(pass.motor,now,.055)
      c.tire.filter.frequency.setTargetAtTime(pass.tireHz,now,.075)
      c.tire.gain.setTargetAtTime(pass.road,now,.05)
    }
  }
}
