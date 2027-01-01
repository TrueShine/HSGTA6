import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver,Camera,collisions} from '../public/src/driver.js'
import {airStart,toggleFlight} from '../public/src/flight.js'
import {specialFleet,regularFleet,canLoop} from '../public/src/fleet.js'
import {convertibles} from '../public/src/convertibles.js'
import {specs} from '../public/src/actors.js'
import {world} from './fixture.mjs'
import {distance} from '../public/src/math.js'
import {bodies} from '../worker/bodies.js'
import {taxiTarget,taxiStep,atTaxiStop} from '../public/src/taxi-course.js'
import {raceGrid,taxiRank,taxiRanking} from '../public/src/challenges.js'

const drive=(p,frames,input={})=>{
  for(let i=0;i<frames;i++)p.update({turn:0,forward:0,...input},1/60,p.heading)
}
test('all nine special vehicles and convertibles have matching online bodies, garage paint and real ground contact',()=>{
  const list=Object.keys({...specialFleet,...convertibles})
  assert.equal(list.length,9)
  for(const type of list){
    assert.ok(!Object.hasOwn(regularFleet,type))
    const p=new Driver(world,null)
    p.change(type)
    assert.equal(p.type,type)
    assert.equal(bodies[type].length,specs[type].length)
    assert.ok(!p.hitAt(p.x,p.z,p.heading),type)
    assert.ok(Math.abs(p.y-world.height(p.x,p.z)-p.lift)<.005,type)
    assert.equal(canLoop(type),!!convertibles[type]||type==='bike')
    p.interact()
    assert.ok(p.walking,type+' exits')
    p.interact()
    assert.ok(!p.walking&&p.type===type,type+' boards again')
  }
})
test('the propeller plane accelerates along the runway before flying, banks and lands with room to brake',()=>{
  const p=new Driver(world,null)
  p.change('plane')
  toggleFlight(p)
  assert.equal(p.flight,null,'no vertical takeoff')
  drive(p,200,{forward:1})
  assert.ok(!p.flight&&p.speed>10&&p.speed<21)
  for(let i=0;i<260&&!p.flight;i++)drive(p,1,{forward:1})
  assert.ok(p.flight&&p.speed>=21&&p.x> -180&&p.x< -100)
  drive(p,200)
  assert.ok(p.flight.height>28&&p.speed>20)
  const c=new Camera(world,p);c.mode=3;c.update(p,.01,1.8)
  assert.ok(c.seat&&c.eye.every(Number.isFinite))
  toggleFlight(p,true);assert.equal(p.flight.flip,0)
  toggleFlight(p);assert.equal(p.flight.mode,'landing')
  for(let i=0;i<600&&p.flight;i++)drive(p,1)
  assert.equal(p.flight,null)
  assert.ok(p.speed>10&&p.speed<=15)
  drive(p,120,{footBrake:true})
  assert.equal(p.speed,0)
  p.reset()
  assert.ok(distance(airStart('plane'),p)<.01)
  drive(p,400,{forward:1})
  drive(p,60,{turn:1,sprint:true})
  assert.ok(p.flight&&p.roll<-.08&&p.heading> -1.4)
})
test('helicopter rises and hovers on the correct terrain, steers, descends and supports a manual landing',()=>{
  const p=new Driver(world,null)
  p.change('helicopter')
  const here=airStart('helicopter')
  toggleFlight(p)
  drive(p,240)
  assert.ok(distance(p,here)<.01&&p.wheel!==0&&p.flight.height>30)
  const altitude=p.y
  drive(p,75,{sprint:true,turn:-.5})
  assert.ok(p.y>altitude+8&&p.heading<here.heading-.5)
  drive(p,145,{brake:true})
  assert.ok(p.y<altitude+4)
  toggleFlight(p)
  drive(p,430)
  assert.equal(p.flight,null)
  assert.ok(Math.abs(p.y-world.height(p.x,p.z))<.01)
  p.interact();assert.ok(p.walking)
})
test('tank pivots from rest, bike banks into a turn and APC follows wheelbase steering',()=>{
  for(const type of ['tank','apc','bike']){
    const p=new Driver(world,null)
    p.change(type)
    p.teleport({x:-240,z:979,heading:0,lift:0})
    drive(p,60,{turn:1})
    assert.equal(p.speed,0)
    if(type==='tank')assert.ok(p.heading>.9)
    else{
      assert.equal(p.heading,0)
      drive(p,110,{turn:.6,forward:1})
      assert.ok(p.heading>.1)
      if(type==='bike')assert.ok(p.roll<-.2)
    }
  }
})
test('convertible top supports reversal mid-motion, boarding, and never follows a driver into a different car',()=>{
  for(const id of Object.keys(convertibles)){
    const p=new Driver(world,null)
    p.change(id);p.toggleCanopy();drive(p,65)
    assert.ok(p.canopy>.4&&p.canopy<.6)
    p.toggleCanopy();drive(p,80);assert.equal(p.canopy,0)
    p.toggleCanopy();drive(p,45);p.interact();assert.ok(p.walking)
    drive(p,100);assert.equal(p.car.canopy,1)
    p.interact();assert.equal(p.canopy,1)
    p.speed=5;p.toggleCanopy();assert.equal(p.canopyTarget,1)
    p.change('sport');assert.equal(p.canopy,0)
  }
})
test('two disjoint starting grids accommodate all ten room members, with no overlap or obstacles',()=>{
  for(const tag of [true,false]){
    const all=[]
    for(let i=0;i<10;i++){
      const p=new Driver(world,null)
      p.type=tag&&!i?'sedan':'sport';p.teleport(raceGrid(tag,i))
      assert.equal(p.hitAt(p.x,p.z,p.heading),'')
      for(const other of all)assert.ok(!collisions(p,other,.35))
      all.push(p)
    }
  }
})
test('a complete fare loop has connected, accessible stops and pays only for proper dropoffs',()=>{
  const p=new Driver(world,null),run={step:0,score:0,waiting:null}
  p.taxi=true
  let sum=0
  for(let i=0;i<12;i++){
    const point=taxiTarget(i),next=taxiTarget(i+1)
    assert.ok(world.route(point,next).length>=2,point.name)
    p.teleport(point)
    assert.equal(p.hitAt(p.x,p.z,p.heading),'',point.name)
    assert.ok(atTaxiStop(p,i))
    assert.equal(taxiStep(run,p,0),false)
    p.speed=3;assert.equal(taxiStep(run,p,1010),false)
    p.speed=0;assert.equal(taxiStep(run,p,1200),false)
    assert.equal(taxiStep(run,p,2199),false)
    assert.equal(taxiStep(run,p,2200),true)
    assert.equal(run.step,i+1);sum+=point.fare
    assert.equal(run.score,sum)
    assert.equal(point.fare>0,i%2===1)
  }
  assert.equal(taxiTarget(run.step),taxiTarget(0))
  const players=[{score:2300,step:2},{score:4800,step:2},{score:4800,step:3}]
  assert.equal(taxiRank(players,4800),1);assert.equal(taxiRank(players,2300),3)
  assert.equal(taxiRanking(players)[0].step,3)
})
