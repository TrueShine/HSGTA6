import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Patrol} from '../public/src/patrol.js'
import {SPAWN} from '../public/src/driver.js'
import {distance,closestSegment} from '../public/src/math.js'

const operator=()=>({...SPAWN,type:'sport',speed:0,walking:false,
  relocate(point,heading){Object.assign(this,{x:point.x,z:point.z,heading,speed:0,returned:true})}})
function fixture(){
  const traffic={near:[],cars:[],buses:[],parked:[]},events=[]
  return {p:new Patrol(world,traffic,(kind,text)=>events.push([kind,text])),traffic,events,driver:operator()}
}
test('light contacts stay quiet, reports escalate up to three levels, and disabling clears active units',()=>{
  const {p,driver,traffic}=fixture()
  p.report('car',.2);p.report('person',.15);p.report('take',0)
  assert.equal(p.level,0);p.report('take');assert.equal(p.level,1)
  p.report('car',1);p.report('person',1);assert.equal(p.level,3)
  for(let i=0;i<25;i++)p.update(driver,.1)
  assert.equal(p.cars.length,3);assert.ok(p.cars.every(v=>v.patrol&&v.type==='sedan'))
  assert.ok(p.cars.every(v=>traffic.near.filter(other=>v===other).length===1))
  const ordinary={type:'compact'};traffic.near.push(ordinary)
  p.enabled=false
  assert.equal(p.level,0);assert.deepEqual(traffic.near,[ordinary]);p.report('take');assert.equal(p.level,0)
})
test('a dispatched patrol drives mapped roads to a stopped player and finishes with a safe road return',()=>{
  const {p,driver,events}=fixture()
  p.report('take')
  let moved=0,prior=null,entered=false,seen=0
  for(let i=0;i<1200&&p.level;i++){
    p.update(driver,.1)
    const car=p.cars[0];if(!car)continue
    seen++
    assert.ok(world.inside(car.x,car.z)&&!world.hitBuilding(car.x,car.z,.65))
    assert.ok(world.roads.at(car.x,car.z).some(s=>s.kind>0&&
      closestSegment(car.x,car.z,s.ax,s.az,s.bx,s.bz).d<=s.width*.5+.20),'patrol left mapped road')
    if(prior){const d=distance(car,prior);assert.ok(d<3.4);moved+=d}
    prior={x:car.x,z:car.z};entered ||=distance(car,driver)<14
    assert.ok(p.progress>=0&&p.progress<=1)
  }
  assert.ok(seen>25&&moved>35&&entered)
  assert.equal(p.level,0);assert.equal(driver.returned,true)
  assert.ok(events.some(([,text])=>text.includes('복귀')))
})
test('out-of-sight searches expire, and the patrol leaves active collision motion to the physics engine',()=>{
  const {p,driver,traffic}=fixture()
  p.report('take');p.update(driver,.1)
  const car=p.cars[0];assert.ok(car);car.impact={age:0};const previous={x:car.x,z:car.z,heading:car.heading,speed:car.speed}
  for(let i=0;i<10;i++)p.update(driver,.1)
  assert.deepEqual({x:car.x,z:car.z,heading:car.heading,speed:car.speed},previous)
  driver.x=-6200;driver.z=2500
  for(let i=0;i<450&&p.level;i++)p.update(driver,.1)
  assert.equal(p.level,0);assert.equal(driver.returned,undefined);assert.ok(!traffic.near.includes(car))
})

test('a real building hides a nearby player until the line of sight is clear',()=>{
  const {p,driver}=fixture()
  p.report('take');p.update(driver,.1)
  const car=p.cars[0]
  const b=world.buildings.find(b=>b.x>1000&&b.x<1260&&b.x1-b.x0>13&&b.x1-b.x0<31&&
    world.hitBuilding(b.x,b.z)===b&&!world.hitBuilding(b.x0-2,b.z)&&!world.hitBuilding(b.x1+2,b.z))
  assert.ok(b)
  Object.assign(car,{x:b.x0-2,z:b.z,heading:Math.PI/2,hold:4})
  Object.assign(driver,{x:b.x1+2,z:b.z,speed:2})
  for(let i=0;i<10;i++)p.update(driver,.1)
  assert.ok(p.message.includes('수색')&&p.progress>0)
  Object.assign(driver,{x:b.x0-3,z:b.z+.3,speed:2})
  for(let i=0;i<5;i++)p.update(driver,.1)
  assert.ok(p.message.includes('추격')&&p.progress===0)
})

test('a moving driver can be followed with continuous position through a road-network replan',()=>{
  const {p,driver}=fixture()
  p.report('take')
  const r=world.nearest(SPAWN.x,SPAWN.z,16,s=>s.name==='광덕로')
  assert.ok(r)
  const z0=SPAWN.z
  driver.speed=4;driver.heading=0
  let distanceDriven=0,replanned=false,previous=null,original=null
  for(let i=0;i<180;i++){
    driver.z=z0-i*.38
    p.update(driver,.1)
    const car=p.cars[0]
    assert.ok(car&&p.level===1)
    if(!original)original=car.path
    else replanned ||=car.path!==original
    if(previous) {const d=distance(car,previous);assert.ok(d<=2.5);distanceDriven+=d}
    assert.ok(!world.blocked(car.x,car.z,.5))
    previous={x:car.x,z:car.z}
  }
  assert.ok(replanned&&distanceDriven>60)
})

test('the driver can report incidents while only police sedans get a light bar and police markings',async()=>{
  const {Driver}=await import('../public/src/driver.js')
  const {Actors}=await import('../public/src/actors.js')
  const {p,driver}=fixture(),player=new Driver(world,null)
  player.pursuit=p
  p.report('take');p.update(driver,.1)
  const draws=[],labels=[]
  const actors=new Actors({contacts:[],upload:m=>m,push:m=>draws.push(m)},world,
    {plate:()=>{},writer:()=> (a,b,c,d,text)=>labels.push(text)})
  const lights=m=>Array.from({length:m.count},(_,i)=>m.u[i*6+3]>>>24).filter(k=>k===36||k===37)
  actors.vehicle(player,true)
  const own=draws[0]
  assert.equal(lights(own).length,0)
  assert.deepEqual(labels,[])
  draws.length=0
  actors.vehicle(p.cars[0])
  const police=draws[0]
  assert.notEqual(police,own)
  assert.ok(lights(police).includes(36)&&lights(police).includes(37))
  for(const name of ['경찰','POLICE'])assert.equal(labels.filter(x=>x===name).length,2)
  assert.ok(labels.includes('112'))
})
