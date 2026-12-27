import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver, SPAWN} from '../public/src/driver.js'
import {world} from './fixture.mjs'
import {Path} from '../public/src/traffic.js'
import {distance} from '../public/src/math.js'

const coast={forward:0,turn:0,sprint:false,brake:false}
function fixture(type='sedan',offset=0){
  const t={near:[],parked:[],people:[],reset(){}}
  const p=new Driver(world,t)
  p.heading=0;p.speed=22
  const other={x:p.x+offset,z:p.z-10,heading:0,speed:0,type,color:'#ddd'}
  t.parked.push(other)
  return {p,t,other}
}
function step(p,n){for(let i=0;i<n;i++)p.update(coast,1/60,0)}
test('rear impact transfers momentum to the lighter vehicle and deforms only the contact panels',()=>{
  const {p,other}=fixture('compact')
  const z=other.z
  step(p,38)
  assert.ok(z-other.z>2)
  assert.ok(p.speed<12)
  assert.ok(p.damage.length>=4&&p.damage[1]<-1)
  assert.ok(other.damage.length>=4&&other.damage[1]>1)
  const damage=p.damage.slice()
  p.speed=0;p.interact();assert.ok(p.walking)
  assert.deepEqual(p.car.damage,damage)
  p.interact()
  assert.deepEqual(p.damage,damage)
  p.repair()
  assert.deepEqual(p.damage,[])
  assert.ok(other.damage.length>0)
})
test('a bus pushes back more than a compact and a corner strike induces rotation',()=>{
  const big=fixture('bus'),small=fixture('compact'),side=fixture('sedan',1.24)
  for(const {p} of [big,small,side])step(p,37)
  assert.ok(big.p.speed<0)
  assert.ok(big.p.speed<small.p.speed)
  assert.ok(Math.abs(side.other.heading)>.10)
  assert.ok(Math.abs(side.p.heading)>.02)
})
test('an impacted AI vehicle slides, then merges without teleporting',()=>{
  const {p,t,other}=fixture('sedan',.8)
  other.path=new Path([{x:other.x,z:p.z+30},{x:other.x,z:p.z-100}])
  other.at=40
  t.parked=[];t.near.push(other)
  step(p,20);assert.ok(other.impact)
  const at=other.at
  p.speed=0
  let prev={...other}
  for(let i=0;i<540;i++){
    step(p,1)
    assert.ok(distance(prev,other)<.85)
    assert.ok(!world.hitBuilding(other.x,other.z,.8))
    prev={...other}
  }
  assert.ok(!other.impact)
  assert.ok(other.at>at)
  assert.ok(distance(other,other.path.sample(other.at))<.25)
})
test('a struck pedestrian goes airborne, lands, gets up and is never pushed inside a wall',()=>{
  const {p,t}=fixture()
  t.parked=[]
  const person={x:p.x+.44,z:p.z-6,speed:1,heading:0,phase:0,stride:.5,variant:4}
  t.people.push(person)
  let peak=0,fall=false
  for(let i=0;i<330;i++){
    step(p,1)
    peak=Math.max(peak,person.jump||0)
    fall ||= Math.abs(person.impact?.tilt||0)>1
    assert.ok(!world.hitBuilding(person.x,person.z,.18))
  }
  assert.ok(peak>.85&&fall)
  assert.ok(distance(person,SPAWN)>9)
  assert.ok(!person.impact)
  assert.equal(person.jump,0)
})
test('parking speed nudges do not launch pedestrians or crush a car',()=>{
  const {p,t,other}=fixture()
  p.speed=2;other.z=p.z-4.69
  t.people.push({x:p.x,z:p.z-2.45,speed:1,heading:0})
  step(p,40)
  assert.equal(p.damage.length,0)
  assert.ok(!t.people[0].impact)
})

test('a collision on an elevated deck leaves vehicles and pedestrians underneath untouched',async()=>{
  const {strikeVehicle,tickImpacts}=await import('../public/src/impact.js')
  const {p,t,other}=fixture()
  p.lift=8.2
  Object.assign(other,{x:p.x,z:p.z-1,lift:0})
  const pedestrian={x:p.x,z:p.z-1,lift:0}
  t.people.push(pedestrian)
  strikeVehicle(p,other,p)
  tickImpacts(p,.1,()=>true)
  assert.equal(other.impact,undefined)
  assert.equal(pedestrian.impact,undefined)
  assert.equal(p.speed,22)
})
