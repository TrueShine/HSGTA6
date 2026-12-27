import test from 'node:test'
import assert from 'node:assert/strict'
import {Sound} from '../public/src/sound.js'

function drive(type='m4'){
  const sound=new Sound(),bursts=[],param={setTargetAtTime(){}}
  sound.context={state:'running',currentTime:0}
  sound.enabled=true
  sound.master={gain:param};sound.exhaust={frequency:param};sound.waves=new Map()
  for(const name of ['motor','mechanics','grain','inverter','electricRotor','nearby','siren','rain','road','wind','skid','squeal'])
    sound[name]={gain:param,filter:{frequency:param},source:{frequency:param,setPeriodicWave(){}}}
  sound.burst=(...args)=>bursts.push(args)
  const tick=(throttle,speed=12,extra={})=>{
    sound.context.currentTime+=1/30
    sound.update({type,speed,throttle,...extra},1/30)
  }
  for(let i=0;i<60;i++)tick(1)
  return {sound,bursts,tick}
}

test('a loaded M4 produces a brief two-part exhaust pop on lift-off, followed by one quieter crackle',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {bursts,tick}=drive()
  assert.deepEqual(bursts,[])
  tick(0)
  assert.deepEqual(bursts.map(b=>b[0]),['bandpass','sine'])
  for(let i=0;i<120;i++)tick(0)
  assert.equal(bursts.length,4)
  assert.ok(bursts[2][1]-bursts[0][1]>.05&&bursts[2][1]-bursts[0][1]<.18)
  assert.ok(bursts[2][3]<bursts[0][3])
  assert.ok(bursts.every(b=>b[2]<.12&&b[3]<.65&&b[8]<.003))
})

test('lifting at low RPM, in reverse or in a quiet vehicle has no exhaust effect',()=>{
  for(const [type,speed] of [['m4',2],['m4',-12],['sport',18],['phantom',18],['ev6',18],['nevera',18],['bus',18]]){
    const {bursts,tick}=drive(type)
    for(let i=0;i<60;i++)tick(1,speed)
    tick(0,speed)
    assert.deepEqual(bursts,[],type)
  }
})

test('changing vehicle or mode and pressing the accelerator cancel the trailing pop',t=>{
  t.mock.method(Math,'random',()=>.5)
  for(const extra of [{walking:true},{paused:true},{type:'countryman'},{throttle:1},{speed:0}]){
    const {bursts,tick}=drive()
    tick(0)
    tick(0,12,extra)
    for(let i=0;i<12;i++)tick(0)
    assert.equal(bursts.length,2)
  }
  const {sound,tick,bursts}=drive()
  sound.enabled=false
  tick(0)
  sound.enabled=true
  for(let i=0;i<12;i++)tick(0)
  assert.deepEqual(bursts,[])
})

test('full-throttle upshifts occasionally produce a single softer bark',t=>{
  const random=t.mock.method(Math,'random',()=>.1)
  for(const chance of [.1,.9]){
    random.mock.mockImplementation(()=>chance)
    const {sound,bursts,tick}=drive()
    const gear=sound.gear
    for(let i=0;i<25;i++)tick(1,12+i*.22)
    assert.ok(sound.gear>gear)
    assert.equal(bursts.length,chance<.28?2:0)
  }
})
