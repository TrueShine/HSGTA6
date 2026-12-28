import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver} from '../public/src/driver.js'
import {specs} from '../public/src/actors.js'
import {isAircraft} from '../public/src/fleet.js'
import {tuning} from '../public/src/powertrain.js'

const field={height:()=>0,streetAt:()=>null,blocked:()=>''}
const asphalt={...field,streetAt:()=>({s:{width:7},d:1.5})}
const track={...field,isPracticePavement:()=>true}
function run(car,seconds,forward=1,extra={},hz=30){
  for(let i=0;i<seconds*hz;i++)car.update({forward,turn:0,...extra},1/hz,0)
  return car.speed
}

test('all land vehicles can hold 70% of their own paved maximum off road, even with boost held',()=>{
  for(const type of Object.keys(specs).filter(type=>!isAircraft(type))){
    const paved=new Driver(asphalt,null),offroad=new Driver(field,null)
    paved.type=offroad.type=type
    const max=run(paved,40)
    const speed=run(offroad,40,1,{sprint:true})
    assert.ok(Math.abs(max-tuning[type][0])<.001&&Math.abs(speed-.70*max)<.0001,type+' off road '+speed+' vs '+max)
    assert.equal(offroad.boosting,false)
    assert.equal(run(offroad,1),speed)
  }
})

test('M4 eases down to 175 km/h on dirt and can regain 250 km/h on the circuit',()=>{
  for(const hz of [30,60,120]){
    const car=new Driver(track,null)
    car.type='m4'
    const max=run(car,25,1,{},hz)
    assert.equal(Math.round(max*3.6),250)
    car.w=field
    const first=run(car,1/hz,1,{},hz)
    assert.ok(first<max&&first>max-1)
    assert.equal(Math.round(run(car,4,1,{},hz)*3.6),175)
    car.w=track
    assert.equal(run(car,20,1,{},hz),max)
  }
})

test('braking on dirt stops without reversing and the reverse gear retains its own limit',()=>{
  const car=new Driver(field,null)
  assert.equal(Math.round(run(car,20)*3.6),134)
  assert.equal(run(car,4,1,{footBrake:true}),0)
  assert.equal(run(car,6,-1),-10)
  assert.equal(run(car,3,0,{footBrake:true}),0)
})
