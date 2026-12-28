import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver} from '../public/src/driver.js'

const road={height:()=>0,streetAt:()=>({s:{width:12},d:0}),blocked:()=>''}
function car(speed=12){
  const driver=new Driver(road,null)
  driver.teleport({x:0,z:0})
  driver.speed=speed
  return driver
}
function drive(driver,seconds,controls,rate=60){
  const input={forward:0,turn:0,brake:false,footBrake:false,...controls}
  for(let i=0;i<Math.round(seconds*rate);i++)driver.update(input,1/rate,0)
}
const clockwise={forward:1,turn:1,brake:true}

test('the motorcycle sustains and measures rear-wheel slides in either direction then recovers',()=>{
  for(const rate of [30,60,120])for(const turn of [-1,1]){
    const p=car()
    p.type='bike'
    drive(p,4,{...clockwise,turn},rate)
    assert.ok(p.drifting&&p.driftDistance>40)
    assert.ok(turn*p.heading>Math.PI*2&&turn*p.roll<-.15)
    assert.ok(-turn*p.lateral>p.speed*.3)
    const h=p.heading
    drive(p,.5,{...clockwise,turn:-turn},rate)
    assert.equal(p.driftDirection,turn)
    assert.ok(Math.abs(p.heading-h)<.55)
    drive(p,1.5,{forward:1},rate)
    assert.equal(p.drifting,false)
    assert.ok(Math.abs(p.lateral)<.1)
    drive(p,1,{...clockwise,turn},rate)
    drive(p,3,{...clockwise,turn,footBrake:true},rate)
    assert.equal(p.speed,0)
    assert.equal(p.drifting,false)
  }
})

test('braking at low bike speed or in reverse stops the bike, and heavy special vehicles cannot drift',()=>{
  for(const [type,speed] of [['bike',4],['bike',-8],['tank',12],['apc',12],['plane',12]]){
    const p=car(speed)
    p.type=type
    drive(p,2,clockwise)
    assert.equal(p.speed,0,type)
    assert.equal(p.driftDistance,0,type)
  }
})

test('held throttle and handbrake sustain a sliding circle in either direction',()=>{
  for(const turn of [-1,1]){
    for(const rate of [30,60,120]){
      const driver=car()
      drive(driver,5,{...clockwise,turn},rate)
      assert.ok(driver.drifting)
      assert.ok(turn*driver.heading>Math.PI*2)
      assert.ok(-turn*driver.lateral>driver.speed*.5)
      assert.ok(driver.speed>9&&driver.skid>.6&&driver.skid<=1)
    }
  }
})

test('counter-steering reduces rotation and releasing the handbrake restores grip',()=>{
  const driver=car()
  drive(driver,1,clockwise)
  const first=driver.heading
  drive(driver,.5,clockwise)
  const arc=driver.heading-first,second=driver.heading
  drive(driver,.08,{...clockwise,turn:0}) // The thumb passes through centre.
  drive(driver,.42,{...clockwise,turn:-1})
  assert.equal(driver.driftDirection,1)
  assert.ok(Math.abs(driver.heading-second)<arc*.65)
  drive(driver,1.5,{forward:1})
  assert.equal(driver.drifting,false)
  assert.ok(Math.abs(driver.lateral)<.1)
  assert.ok(driver.skid<.05)
})

test('straight, low-speed and reverse handbraking stop the car; foot brake overrides a drift',()=>{
  for(const [speed,turn] of [[18,0],[4,1],[-8,1]]){
    const driver=car(speed)
    drive(driver,2,{...clockwise,turn})
    assert.equal(driver.speed,0)
    assert.equal(driver.drifting,false)
  }
  const driver=car()
  drive(driver,1,clockwise)
  drive(driver,2,{...clockwise,footBrake:true})
  assert.equal(driver.speed,0)
  assert.equal(driver.drifting,false)
  assert.ok(driver.skid<.01)
})

test('relocating or hitting an obstacle ends a slide immediately',()=>{
  const driver=car()
  drive(driver,1,clockwise)
  driver.w={...road,blocked:()=>'boundary'}
  drive(driver,1/60,clockwise)
  assert.equal(driver.drifting,false)
  assert.equal(driver.skid,0)
  driver.teleport({x:0,z:0})
  assert.equal(driver.lateral,0)
  assert.equal(driver.driftLoad,0)
})

test('the practice pavement supports a sustained drift beyond the mapped roads',()=>{
  const driver=car()
  driver.w={...road,streetAt:()=>null,isPracticePavement:()=>true}
  drive(driver,7,clockwise)
  assert.ok(driver.speed>14)
  assert.ok(driver.drifting)
})

test('drift distance tracks movement only during a slide and resets after a break or relocation',()=>{
  const driver=car()
  drive(driver,1.4,clockwise)
  const metres=driver.driftDistance
  assert.ok(metres>14&&metres<=driver.odometer)
  drive(driver,.1,{forward:1})
  assert.equal(driver.driftDistance,metres)
  drive(driver,.3,clockwise)
  assert.ok(driver.driftDistance>metres)
  drive(driver,.8,{forward:1})
  drive(driver,.2,clockwise)
  assert.ok(driver.driftDistance>0&&driver.driftDistance<metres)
  driver.teleport({x:84,z:-20})
  assert.equal(driver.driftDistance,0)
})
