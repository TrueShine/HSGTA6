import test from 'node:test'
import assert from 'node:assert/strict'
import {Traffic,Path} from '../public/src/traffic.js'
import {world} from './fixture.mjs'
import {collisions} from '../public/src/driver.js'
import {closestSegment,rng} from '../public/src/math.js'

const seg=world.segments.find(s=>s.index===560&&s.d>240)
const lane=seg.width/seg.lanes
const point=(distance,side=lane*.5)=>({x:seg.ax+seg.dx*distance-seg.dz*side,z:seg.az+seg.dz*distance+seg.dx*side,heading:seg.angle})
const path=new Path([point(0),point(seg.d)])
const player=(at,speed)=>({...point(at),type:'m4',speed,lift:0})
function setup(){
  const sim=new Traffic(world)
  const v={...path.sample(85),at:85,path,type:'sport',speed:11,cruise:11,wheel:0,hold:0,stuck:0,lift:0}
  sim.near=[v]
  return {sim,v}
}
const side=v=>(v.z-seg.az)*seg.dx-(v.x-seg.ax)*seg.dz
function simulate(npc=false){
  const {sim,v}=setup(),fast=player(38,27)
  if(npc)sim.near.push(fast)
  let most=0,last=side(v),met=false
  for(let i=0;i<530;i++){
    Object.assign(fast,point(38+27*i/60))
    sim.move(v,1/60,i/60,npc?player(-100,0):fast,true)
    const offset=side(v)-lane*.5
    assert.ok(Math.abs(side(v)-last)<.075,'smooth lateral motion')
    last=side(v);most=Math.max(most,offset)
    const road=closestSegment(v.x,v.z,seg.ax,seg.az,seg.bx,seg.bz)
    assert.ok(road.d+1<seg.width/2,'vehicle stays inside the carriageway')
    if(Math.abs((fast.x-v.x)*seg.dx+(fast.z-v.z)*seg.dz)<2){
      met=true;assert.ok(!collisions(v,fast,.03),'passenger cars clear during overtake')
    }
  }
  assert.ok(met&&most>2.6,'front vehicle made room')
  assert.ok(Math.abs(side(v)-lane*.5)<.09,'returns to its route after overtake')
}

test('an approaching player passes through the original lane while traffic yields right on Oseong-ro',()=>simulate())
test('a rapidly closing NPC also triggers the maneuver',()=>simulate(true))

test('side by side, oncoming, slow, elevated and airborne vehicles do not trigger a lane change',()=>{
  for(const change of [{speed:12},{heading:seg.angle+Math.PI},{lift:8},{flight:{}},{walking:true},
    {heading:seg.angle+Math.PI/2},{...point(45,lane*1.5)},{...point(91)}]){
    const {sim,v}=setup(),behind={...player(45,27),...change}
    sim.move(v,.05,1,behind,true)
    assert.ok(!v.pass)
  }
})

test('a blocked outer lane and a pedestrian in its path prevent yielding into them',()=>{
  for(const pedestrian of [false,true]){
    const {sim,v}=setup(),other={...point(100,lane*1.5),lift:0,speed:0}
    if(pedestrian)sim.people=[other]
    else sim.near.push({...other,type:'x5'})
    sim.move(v,.05,1,player(45,27),true)
    assert.ok(!v.pass)
  }
})

test('large-road car counts halve while local-road cars and scheduled buses keep their allocation',()=>{
  for(const [x,z] of [[1132,349],[0,750],[750,-550]]){
    const sim=new Traffic(world),reference=new Traffic(world),observer={x,z,type:'sport',speed:0,heading:0}
    // A different bus dispatch must not change the car-spawn comparison.
    sim.rnd=rng(836);reference.rnd=rng(836)
    reference.refresh(observer)
    for(let i=0;i<26;i++)reference.addCar(observer,true)
    sim.reset(observer)
    const major=cars=>cars.filter(v=>v.majorSpawn)
    const local=cars=>cars.filter(v=>!v.majorSpawn).map(v=>[v.x,v.z])
    assert.ok(major(reference.cars).length>=6)
    assert.equal(major(sim.cars).length,Math.ceil(major(reference.cars).length/2))
    assert.deepEqual(local(sim.cars),local(reference.cars))
    assert.equal(sim.buses.length,reference.buses.length)
    for(let i=0;i<100;i++)sim.addCar(observer)
    assert.ok(sim.cars.length+major(sim.cars).length<=26)
  }
})

test('a slower overtake holds the offset and returns once the driver has passed',()=>{
  const {sim,v}=setup(),fast=player(38,27)
  for(let i=0;!v.pass||v.at<v.pass.out;i++){
    assert.ok(i<190)
    Object.assign(fast,point(38+27*i/60))
    sim.move(v,1/60,i/60,fast,true)
  }
  const pass=v.pass
  for(let i=0;i<420;i++){
    Object.assign(fast,point(v.at),{speed:v.speed})
    sim.move(v,1/60,4+i/60,fast,true)
    assert.ok(!collisions(v,fast,.03))
  }
  assert.ok(v.at<=pass.back+.01&&side(v)>lane*1.3)
  for(let i=0;i<360;i++){
    Object.assign(fast,point(v.at+35+i/15),{speed:25})
    sim.move(v,1/60,11+i/60,fast,true)
  }
  assert.ok(!v.pass&&Math.abs(side(v)-lane*.5)<.01)
})

test('a close junction or a guardrail outside the supported deck cancels the maneuver',()=>{
  for(const kind of ['junction','guardrail']){
    const {sim,v}=setup(),feature=point(104,lane*1.5)
    if(kind==='junction')sim.w=Object.assign(Object.create(world),{props:{at:()=>[{...feature,type:'junction',rad:4}]}})
    else sim.w=Object.assign(Object.create(world),{viaducts:{surface:()=>6,
      nearestDeck:()=>null,collision:(x,z)=>side({x,z})>lane*.9}})
    const fast=player(45,27)
    if(kind==='guardrail')v.lift=fast.lift=6
    sim.move(v,1/60,1,fast,true)
    assert.ok(!v.pass)
  }
})
