import test from 'node:test'
import assert from 'node:assert/strict'
import {Maps} from '../public/src/map.js'
import {world} from './fixture.mjs'
import {Journey} from '../public/src/journey.js'
import {Traffic} from '../public/src/traffic.js'

test('browsing a place keeps the real driver marker and recenter returns to it',()=>{
  const map=Object.create(Maps.prototype)
  const driver={x:1132,z:349,heading:.005}
  Object.assign(map,{player:driver,scale:.1,fit:()=>.02,draw:()=>{}})
  map.center({x:-1629,z:914})
  assert.deepEqual(map.focus,{x:-1629,z:914})
  assert.equal(map.player,driver)
  map.center()
  assert.deepEqual(map.focus,{x:1132,z:349})
})

test('station destination is on the north entrance road, clear of the platform',()=>{
  const j=new Journey(world,{},new Traffic(world))
  const p=j.places.find(p=>p.id==='station')
  assert.ok(Math.hypot(p.x+1629.1,p.z-914.3)<15)
  assert.ok(world.inside(p.x,p.z))
  assert.equal(world.hitBuilding(p.x,p.z,1.5),null)
})
