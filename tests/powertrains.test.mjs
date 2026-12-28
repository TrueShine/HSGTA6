import test from 'node:test'
import assert from 'node:assert/strict'
import {Sound} from '../public/src/sound.js'
import {exotics,electricCar,motors} from '../public/src/fleet.js'
import {specs} from '../public/src/actors.js'

// Record the Web Audio targets without requiring a sound device on the test runner.
function dashboard(){
  const sound=new Sound()
  const param=()=>({value:0,setTargetAtTime(value){assert.ok(Number.isFinite(value));this.value=value}})
  sound.context={currentTime:0,state:'running'}
  sound.enabled=true
  sound.waves={get:name=>name}
  sound.exhaust={frequency:param()}
  for(const name of ['motor','mechanics','grain','inverter','electricRotor','nearby','siren','rain','road','wind','skid','squeal']){
    sound[name]={gain:param(),filter:{frequency:param()},source:{frequency:param(),setPeriodicWave(v){this.voice=v}}}
  }
  return sound
}

test('all twelve electric cars have silent idle, variable motor pitch and no engine pulses',()=>{
  const ev=Object.keys(specs).filter(electricCar)
  assert.deepEqual(ev.sort(),['cybercab','cybertruck','ev6','ev9','ioniq5','ioniq6','model3','modely','nevera','roadster','semi','taycan'])
  assert.equal(Object.keys(motors).length,ev.length)
  const s=dashboard(),signatures=new Set()
  for(const type of ev){
    s.update({type:'sport',speed:12,throttle:1},.08)
    assert.ok(s.motor.gain.value>0)
    s.update({type,speed:0},.08)
    for(const layer of [s.motor,s.mechanics,s.grain,s.electricRotor,s.inverter])assert.equal(layer.gain.value,0)
    s.update({type,speed:6,throttle:.55},.08)
    const slow=s.electricRotor.source.frequency.value
    s.update({type,speed:23,throttle:.92},.08)
    assert.equal(s.gear,0)
    assert.ok(s.inverter.gain.value>0&&s.electricRotor.gain.value>0)
    assert.equal(s.motor.gain.value,0)
    assert.ok(s.electricRotor.source.frequency.value>slow)
    signatures.add([s.electricRotor.source.frequency.value,s.inverter.source.frequency.value].join('/'))
    s.update({type,walking:true,speed:5},.08)
    assert.equal(s.electricRotor.gain.value+s.inverter.gain.value,0)
  }
  assert.equal(signatures.size,ev.length)
})

test('each combustion exotic uses a dedicated engine family and stops sounding on exit',()=>{
  const s=dashboard(),profiles=new Set()
  for(const type of Object.keys(exotics).filter(id=>!electricCar(id))){
    s.update({type,speed:18,throttle:.8},.08)
    const voice=s.motor.source.voice
    assert.ok(voice&&voice!=='sport',type)
    profiles.add(voice)
    assert.ok(s.motor.gain.value>0&&s.motor.source.frequency.value>30)
    assert.equal(s.electricRotor.gain.value+s.inverter.gain.value,0)
    s.update({type,walking:true,speed:4},.08)
    assert.equal(s.motor.gain.value+s.mechanics.gain.value+s.grain.gain.value,0)
  }
  assert.equal(profiles.size,9)
})

test('M4 shifts through all eight gears and tracks the same RPM with audio locked',()=>{
  const audible=dashboard(),silent=new Sound(),gears=new Set()
  for(let frame=0;frame<=600;frame++){
    const state={type:'m4',speed:frame/10,throttle:.20}
    for(const sound of [audible,silent])sound.update(state,1/30)
    gears.add(audible.gear+1)
    assert.equal(silent.gear,audible.gear)
    assert.equal(silent.rpm,audible.rpm)
  }
  assert.deepEqual([...gears],[1,2,3,4,5,6,7,8])
  assert.equal(audible.motor.source.voice,'m4')
  // A four-stroke inline six fires three times per crankshaft revolution.
  const firingFrequency=audible.rpm*3/60
  assert.ok(Math.abs(audible.motor.source.frequency.value/firingFrequency-1)<.006)
  assert.equal(audible.inverter.gain.value+audible.electricRotor.gain.value,0)
})

test('M4 eighth gear, kickdown, reverse and idle follow road speed',()=>{
  const sound=new Sound()
  function settle(speed,throttle){
    for(let frame=0;frame<180;frame++)sound.update({type:'m4',speed,throttle},1/30)
  }
  const rpm=(speed,ratio)=>speed*60/(2*Math.PI*(specs.m4?.radius||.34))*3.154*ratio
  settle(45,.2)
  assert.equal(sound.gear,7)
  assert.ok(Math.abs(sound.rpm-rpm(45,.640))<1)
  const cruise=sound.rpm
  settle(45,1)
  assert.ok(sound.gear<7&&sound.rpm>cruise)
  settle(-5,.4)
  assert.equal(sound.gear,0)
  assert.ok(Math.abs(sound.rpm-rpm(5,3.478))<1)
  settle(0,0)
  assert.ok(Math.abs(sound.rpm-760)<1)
})
