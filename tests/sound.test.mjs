import assert from 'node:assert/strict'
import test from 'node:test'
import {Sound} from '../public/src/sound.js'

function engine(){
  const s=new Sound(),param=()=>({value:0,setTargetAtTime(v){assert.ok(Number.isFinite(v));this.value=v}})
  s.enabled=true;s.context={currentTime:0,state:'running'};s.waves={get:key=>key}
  s.exhaust={frequency:param()};s.master={gain:param()}
  for(const name of ['motor','mechanics','grain','inverter','electricRotor','nearby','siren','rain','road','wind','skid','squeal'])
    s[name]={source:{frequency:param(),setPeriodicWave(v){this.voice=v}},filter:{frequency:param()},gain:param()}
  function run(type,state={},frames=100){
    for(let i=0;i<frames;i++){
      s.context.currentTime+=1/30
      s.update({type,speed:0,...state},1/30)
    }
  }
  return {s,run}
}

test('glass sweeps sound once per direction in a rainy cockpit, without phantom strokes on resume',()=>{
  const {s,run}=engine(),hits=[]
  s.play=(name,phase)=>hits.push([name,phase])
  const tick=(glassTime,extra)=>run('sport',{rain:1,cockpit:true,glassTime,...extra},1)
  for(let i=0;i<70;i++)tick(i/30)
  assert.deepEqual(hits,[['wiper',.02],['wiper',.36]])
  for(let i=70;i<140;i++)tick(i/30,{rain:0})
  for(let i=140;i<210;i++)tick(i/30,{cockpit:false})
  tick(7.05,{paused:true});tick(7.15)
  assert.equal(hits.length,2)
  tick(7.18,{fairTime:1.8,listener:{x:975,z:1306},light:{night:1,amber:.03}})
  tick(7.22,{fairTime:1.86,listener:{x:975,z:1306},light:{night:1,amber:.03}})
  assert.equal(hits.length,3)
  assert.equal(hits[2][0],'firework')
  assert.ok(hits[2][1]>.3&&hits[2][1]<.6)
})

test('three rotor blades pulse at governed hover RPM and a two-blade propeller follows engine RPM',()=>{
  const {s,run}=engine()
  run('helicopter')
  const ground=s.motor.source.frequency.value
  run('helicopter',{flight:{mode:'cruise',height:12,thrust:.62}})
  const hover=s.motor.source.frequency.value
  assert.equal(s.motor.source.voice,'helicopter')
  assert.ok(ground>=7.9&&ground<=8.1&&hover>16&&hover<18)
  assert.equal(hover,s.rpm*3/60)
  assert.ok(s.mechanics.source.frequency.value>600&&s.grain.gain.value>.10)
  assert.equal(s.road.gain.value+s.skid.gain.value+s.inverter.gain.value,0)
  run('plane',{speed:10,throttle:.36})
  const prop=s.motor.source.frequency.value
  assert.ok(s.road.gain.value>0)
  run('plane',{speed:53,throttle:1,skid:.8,flight:{mode:'cruise'}})
  assert.equal(s.motor.source.voice,'plane')
  assert.equal(s.motor.source.frequency.value,s.rpm*2/60)
  assert.ok(s.motor.source.frequency.value>prop*1.4&&s.gear===0)
  assert.equal(s.skid.gain.value+s.road.gain.value,0)
  assert.ok(!s.thrusters)
  run('plane',{walking:true,speed:3})
  assert.equal(s.motor.gain.value+s.mechanics.gain.value+s.grain.gain.value,0)
})

test('diesels, motorcycle and three convertibles get their own engine families and usable rev limits',()=>{
  const {s,run}=engine(),rpm={}
  for(const [type,voice] of [['bike','bike'],['tank','tank'],['apc','apc'],['dawn','luxury'],['m4c','m4'],['cabrio','boxer']]){
    run(type)
    const idle=s.rpm
    run(type,{speed:24,throttle:1})
    assert.equal(s.motor.source.voice,voice)
    assert.ok(s.rpm>idle*2)
    rpm[type]=s.rpm
    if(type==='tank'||type==='apc')assert.ok(s.grain.gain.value>.08)
    assert.equal(s.inverter.gain.value+s.electricRotor.gain.value,0)
  }
  assert.ok(rpm.bike>rpm.tank*3&&rpm.bike>rpm.apc*2.5)
  const silent=new Sound()
  for(let i=0;i<500;i++)silent.update({type:'m4c',speed:i/10,throttle:.2},1/30)
  assert.equal(silent.gear,7)
})

test('coaster wheels follow rail joints and the lift gives way to wind without starting the parked car',()=>{
  const {s,run}=engine(),hits=[]
  s.burst=(kind,...args)=>hits.push(kind)
  const train=(pos,speed)=>run('sport',{walking:true,train:{s:pos,speed}},3)
  train(0,0);assert.deepEqual(hits,[])
  train(20,5.6);train(20.1,5.6)
  assert.deepEqual(hits,['bandpass'])
  const lift=s.wind.gain.value
  train(210,31)
  assert.deepEqual(hits,['bandpass','lowpass','bandpass'])
  assert.ok(s.wind.gain.value>lift*5&&s.road.gain.value>.12)
  assert.equal(s.motor.gain.value,0)
  run('sport',{walking:true},4)
  assert.equal(s.road.gain.value+s.wind.gain.value,0)
})

test('ride latches and passes play once per event while wind follows the changing seat speed',()=>{
  const {s,run}=engine(),hits=[]
  s.burst=kind=>hits.push(kind)
  const move=(cue,speed)=>run('sport',{walking:true,thrill:{cue,speed}},6)
  move('release',0);move('release',1)
  assert.deepEqual(hits,['bandpass','lowpass'])
  const top=s.wind.gain.value
  move('',27)
  assert.ok(s.wind.gain.value>top+.25)
  assert.equal(s.motor.gain.value+s.road.gain.value,0)
  move('brake',22);move('',6);move('release',1);move('sweep',24)
  move('launch',18);move('rebound',14)
  assert.deepEqual(hits.slice(2),['highpass','bandpass','lowpass','bandpass','bandpass','lowpass','bandpass','lowpass'])
  run('sport',{walking:true},4)
  assert.equal(s.wind.gain.value,0)
})
