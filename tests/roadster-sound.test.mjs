import assert from 'node:assert/strict'
import test from 'node:test'
import {Sound} from '../public/src/sound.js'

// Observe the actual Sound.update targets and allocations without a speaker.
function cockpit(){
  const sound=new Sound(),starts=[],params=()=>({
    value:0,setTargetAtTime(value,now,decay){
      assert.ok(Number.isFinite(value)&&Number.isFinite(now)&&decay>0)
      this.value=value
    }
  })
  const connect=()=>{}
  sound.context={state:'running',currentTime:0,
    createGain:()=>({connect,gain:params()}),
    createBiquadFilter:()=>({connect,frequency:params(),Q:params()}),
    createBufferSource:()=>({connect,start:(time,offset)=>starts.push(offset)})
  }
  sound.enabled=true
  sound.master={gain:params()};sound.exhaust={frequency:params()};sound.waves=new Map()
  for(const name of ['motor','mechanics','grain','inverter','electricRotor','nearby','siren',
    'rain','road','wind','skid','squeal']){
    sound[name]={gain:params(),filter:{frequency:params()},source:{frequency:params(),setPeriodicWave(){}}}
  }
  const tick=(flight=null,extra={})=>{
    sound.context.currentTime+=1/30
    sound.update({type:'roadster',speed:22,throttle:.8,skid:.8,flight,...extra},1/30)
  }
  return {sound,tick,starts}
}

test('the Roadster spools its jets once and trades tyre sound for air pressure in flight',()=>{
  const {sound,tick,starts}=cockpit()
  tick()
  assert.equal(starts.length,0)
  assert.ok(sound.road.gain.value>0&&sound.skid.gain.value>0)
  tick({mode:'ramp',height:3,thrust:1})
  assert.equal(new Set(starts).size,2)
  const {jet,wash}=sound.thrusters
  assert.equal(jet.gain.value,0)
  assert.ok(wash.gain.value>0&&sound.road.gain.value>0)
  tick({height:5,thrust:.27})
  const idleGain=jet.gain.value,idlePitch=jet.filter.frequency.value
  const idleHum=sound.electricRotor.source.frequency.value
  assert.ok(idleGain>0&&wash.gain.value>0)
  assert.equal(sound.road.gain.value+sound.skid.gain.value+sound.squeal.gain.value,0)
  tick({height:7,thrust:1})
  assert.ok(jet.gain.value>idleGain&&jet.filter.frequency.value>idlePitch)
  assert.ok(sound.electricRotor.source.frequency.value>idleHum)
  assert.equal(sound.inverter.gain.value,0)
  const jetLoud=jet.gain.value,washFar=wash.gain.value
  tick({height:.1,thrust:1})
  assert.ok(wash.gain.value>washFar)
  assert.ok(jetLoud<.23&&wash.gain.value<.42)
  assert.equal(starts.length,2)
  tick()
  assert.equal(jet.gain.value+wash.gain.value,0)
  assert.ok(sound.road.gain.value>0)
})

test('pausing, muting, dismounting and changing cars release both pressure layers',async()=>{
  const {sound,tick,starts}=cockpit()
  const flight={height:6,thrust:.6}
  const released=()=>assert.equal(sound.thrusters.jet.gain.value+sound.thrusters.wash.gain.value,0)
  for(const mode of [{paused:true},{walking:true},{type:'sport'}]){
    tick(flight);assert.ok(sound.thrustAudible)
    tick(flight,mode);released()
  }
  tick(flight);await sound.setEnabled(false);released()
  clearTimeout(sound.suspendTimer)
  assert.equal(starts.length,2)
})

test('launch, roll and landing use distinct pressure bursts and respect pause, mute and cooldown',()=>{
  const {sound}=cockpit(),events=[]
  sound.burst=(...args)=>events.push(args)
  for(const name of ['liftoff','kickflip','touchdown']){
    sound.play(name);sound.play(name)
    sound.context.currentTime++
  }
  assert.equal(events.length,6)
  assert.deepEqual(events.map(e=>e[0]),['lowpass','bandpass','bandpass','lowpass','lowpass','bandpass'])
  assert.ok(events.every(([,start,length,gain,from,to])=>start>=0&&length<.50&&gain<=.35&&from>to))
  assert.ok(events[0][3]>events[4][3]&&events[1][3]>events[5][3])
  sound.enabled=false;sound.play('liftoff')
  sound.enabled=true;sound.paused=true;sound.play('touchdown')
  assert.equal(events.length,6)
})
