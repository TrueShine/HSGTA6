import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver} from '../public/src/driver.js'
import {dent} from '../public/src/impact.js'
import {world} from './fixture.mjs'

const controls={turn:0,forward:0}
const hit=(p,s=36)=>dent(p,p.x,p.z-2,0,1,s)
function scenario(){
  const events=[],p=new Driver(world,null,event=>events.push(event))
  const step=n=>{for(let i=0;i<n;i++)p.update(controls,1/60,0)}
  return {events,p,step}
}
test('minor scuffs never explode, damaged engines smoke and can be repaired',()=>{
  const {events,p,step}=scenario()
  for(let i=0;i<20;i++)hit(p,3.4)
  step(300)
  assert.ok(!p.smoking&&!p.wreck)
  hit(p)
  step(35)
  assert.ok(p.smoking&&!p.wreck)
  p.interact()
  assert.ok(p.car.smoking)
  p.interact()
  assert.ok(p.smoking)
  p.repair()
  assert.ok(!p.smoking&&!p.wreck)
  hit(p)
  step(250)
  assert.ok(!events.includes('explode'))
})
test('repeated severe deformation explodes once and recovers a controllable car',()=>{
  const {events,p,step}=scenario()
  hit(p);step(45);hit(p);step(90)
  assert.equal(events.filter(e=>e==='explode').length,1)
  assert.ok(p.wreck&&p.smoking)
  p.interact()
  assert.ok(!p.walking)
  assert.equal(p.speed,0)
  step(240)
  assert.ok(!p.wreck&&!p.smoking&&!p.damage.length)
  assert.equal(events.filter(e=>e==='explode').length,1)
  assert.equal(p.hitAt(p.x,p.z,p.heading),'')
  p.update({...controls,forward:1},1/60,0)
  assert.ok(p.speed>0)
})
test('repair during the final warning cancels ignition and a borrowed car brings its own damage',()=>{
  const {events,p,step}=scenario()
  hit(p);hit(p);step(12)
  p.repair();step(260)
  assert.ok(!events.includes('explode'))
  const other={x:p.x+6,z:p.z,type:'sedan',heading:0,speed:0,lift:0}
  p.traffic={near:[],people:[],parked:[other]}
  hit(other);hit(other);step(88)
  assert.ok(other.wreck)
  assert.ok(!p.wreck&&!p.smoking)
})
