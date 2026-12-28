import test from 'node:test'
import assert from 'node:assert/strict'
import {Traffic} from '../public/src/traffic.js'
import {Driver} from '../public/src/driver.js'
import {lineup} from '../public/src/rocket-pad.js'
import {Patrol} from '../public/src/patrol.js'
import {world as w} from './fixture.mjs'

const go={turn:0,forward:1}
function walk(x,z){
  const t=new Traffic(w),p=new Driver(w,t)
  p.pursuit=new Patrol(w,t)
  p.teleport({x:-58,z:976,heading:0,lift:0})
  p.interact();assert.ok(p.walking)
  p.x=x;p.z=z;p.setHeight()
  return {p,t}
}

for(const v of lineup)test(v.type+' is a real loaner, the space it leaves has no collision proxy',()=>{
  const {p,t}=walk(v.x+v.width*.5+.45,v.z)
  const model=p.nearCar()
  assert.equal(model?.type,v.type)
  assert.ok(model.display)
  p.interact()
  assert.ok(!p.walking)
  assert.equal(p.type,v.type)
  assert.equal(p.pursuit.level,0)
  assert.ok(!t.parked.includes(model))
  assert.equal(p.hitAt(p.x,p.z,p.heading),'')
  for(let j=0;j<110;j++)p.update(go,1/60,p.heading)
  assert.ok(p.z<v.z-4)
  assert.equal(p.damage.length,0)
  t.parking(p)
  assert.ok(!t.parked.some(c=>c.showSlot===v.type))
  p.speed=0;p.interact()
  assert.ok(p.walking)
  assert.equal(p.car.showSlot,v.type)
  p.interact()
  assert.equal(p.type,v.type)
  assert.ok(!p.walking)
})

test('a stopped unit transfers out of pursuit control with its patrol equipment',()=>{
  const {p,t}=walk(-63,973)
  const car={x:p.x+1.64,z:p.z,heading:0,type:'sedan',patrol:true,color:'#eeeeee',speed:3,lift:0}
  t.near=[car];p.pursuit.cars.push(car)
  assert.notEqual(p.nearCar(),car)
  car.speed=0
  assert.equal(p.nearCar(),car)
  p.interact()
  assert.ok(!p.walking&&p.patrol)
  assert.ok(!p.pursuit.cars.includes(car)&&!t.near.includes(car))
  assert.ok(p.pursuit.level>0)
  p.interact()
  assert.ok(p.car.patrol)
  p.interact()
  assert.ok(!p.walking&&p.patrol)
  p.change('sport')
  assert.ok(!p.patrol)
})

test('a new demonstration resets the five obstacles after a free drive collision',()=>{
  const {p,t}=walk(-86,980)
  Object.assign(t.exhibits[0],{x:-140,damage:[0,1,.4,0],impact:{vx:3,vz:1}})
  p.type='roadster'
  p.teleport({x:-58,z:976,heading:-Math.PI/2,lift:0},{id:'kickflip'})
  const visible=t.parked.filter(c=>c.display)
  assert.equal(visible.length,5)
  for(const c of lineup)assert.ok(visible.some(v=>v.type===c.type&&v.x===c.x&&v.z===c.z&&!v.impact&&!v.damage))
})
