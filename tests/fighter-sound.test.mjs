import test from 'node:test'
import assert from 'node:assert/strict'
import {Sound} from '../public/src/sound.js'

// Exercise the same graph and time constants as Web Audio, including wave registration.
function cockpit(){
  const sound=new Sound(),sources=[]
  const param=()=>({value:0,setTargetAtTime(v,t,decay){assert.ok(Number.isFinite(v)&&Number.isFinite(t)&&decay>0);this.value=v}})
  const make=(params=[])=>Object.assign({connect(){}},Object.fromEntries(params.map(k=>[k,param()])))
  const source=()=>{
    const node=Object.assign(make(['frequency']),{
      setPeriodicWave(v){assert.ok(v);this.wave=v},start(){sources.push(this)}
    })
    return node
  }
  sound.context={currentTime:0,state:'running',sampleRate:8000,destination:make(),
    createGain:()=>make(['gain']),createBiquadFilter:()=>make(['frequency','Q']),
    createOscillator:source,createBufferSource:source,
    createDynamicsCompressor:()=>make(['threshold','knee','ratio','attack','release']),
    createBuffer:(channels,length)=>{const data=Array.from({length:channels},()=>new Float32Array(length));return {getChannelData:c=>data[c]}},
    createPeriodicWave:(real,imag)=>({real,imag})
  }
  sound.makeGraph();sound.enabled=true
  const tick=(state={},frames=1)=>{
    for(let i=0;i<frames;i++){
      sound.context.currentTime+=1/30
      sound.update({type:'fighter',...state},1/30)
    }
  }
  return {s:sound,tick,sources}
}
test('HS-21 engines spool with throttle, have separate shaft frequencies, and wind down after release',()=>{
  const {s,tick,sources}=cockpit(),count=sources.length
  tick()
  assert.equal(s.motor.source.wave,s.waves.get('fighter'))
  assert.notEqual(s.motor.source.wave,s.waves.get('plane'))
  const idle=s.motor.source.frequency.value,hush=s.grain.gain.value
  tick({throttle:1,speed:20})
  const onset=s.motor.source.frequency.value
  tick({throttle:1,speed:40},100)
  const high=s.motor.source.frequency.value,roar=s.grain.gain.value
  assert.ok(idle<onset&&onset<high&&high>idle*2)
  assert.ok(s.mechanics.source.frequency.value>high&&s.mechanics.source.frequency.value<high*1.03)
  assert.ok(roar>hush*4&&s.gear===0&&s.rpm<=s.redline)
  tick({throttle:0,speed:40})
  const release=s.motor.source.frequency.value
  assert.ok(release<high&&release>high*.94&&s.grain.gain.value<roar)
  tick({},160)
  assert.ok(s.motor.source.frequency.value<idle*1.04)
  assert.equal(sources.length,count)
})
test('airflow responds to airspeed and viewpoint while tyre noise stays on the runway',()=>{
  const {s,tick}=cockpit(),flight={mode:'cruise',thrust:.45}
  tick({speed:45,skid:.5})
  assert.ok(s.road.gain.value>0&&s.skid.gain.value>0)
  tick({speed:45,skid:.5,flight})
  const slow=s.wind.gain.value
  tick({speed:125,throttle:.8,flight},70)
  const fast=s.wind.gain.value,frequency=s.wind.filter.frequency.value
  assert.ok(fast>slow*2&&s.road.gain.value+s.skid.gain.value+s.squeal.gain.value===0)
  tick({speed:125,throttle:.8,flight,cockpit:true})
  assert.ok(s.wind.gain.value<fast*.7&&s.wind.filter.frequency.value<frequency*.7)
  assert.ok(!s.thrusters)
})
test('aircraft changes restore the right voice, pause silences the master, and walking releases both fans',()=>{
  const {s,tick}=cockpit()
  tick({throttle:1,speed:105,flight:{}},80)
  tick({paused:true})
  assert.equal(s.master.gain.value,0)
  tick({type:'plane',throttle:.6})
  assert.ok(s.master.gain.value>0)
  assert.equal(s.motor.source.wave,s.waves.get('plane'))
  tick({type:'sport',speed:5})
  assert.equal(s.motor.source.wave,s.waves.get('sport'))
  tick()
  assert.ok(s.motor.source.frequency.value<=86)
  tick({walking:true,speed:4})
  for(const layer of [s.motor,s.mechanics,s.grain,s.wind])assert.equal(layer.gain.value,0)
  s.enabled=false;tick({cockpit:true,speed:22,throttle:.7},40)
  assert.ok(s.rpm>5100&&s.motor.gain.value===0)
})
