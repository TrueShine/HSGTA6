import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {roofAt,roofSupport} from '../public/src/rooftops.js'

const roadster={length:4.7,width:2}
const east=Math.PI/2

test('105동 supports an entire Roadster, with separate edge and lift overrun checks',()=>{
  const b=w.buildings.find(b=>b.i===878)
  assert.equal(roofAt(w,-167,693,east,roadster),b)
  assert.equal(roofSupport(w,b,-159,693,east,roadster),'obstacle')
  assert.equal(roofSupport(w,b,-169,673,east,roadster),'edge')
  assert.equal(roofAt(w,-159,693,east,roadster),null)
})

test('shop roof supports walking near its edge where a parked car would overhang',()=>{
  const b=w.buildings.find(b=>b.i===865)
  assert.equal(roofAt(w,68,762,east,roadster),b)
  assert.equal(roofAt(w,65,761,east,null),b)
  assert.equal(roofSupport(w,b,65,761,east,roadster),'edge')
  assert.equal(roofAt(w,65,756,east,null),null)
})

test('a pitched house roof does not offer its eaves as a flat landing surface',()=>{
  const b=w.buildings.find(b=>b.i===2)
  assert.equal(roofSupport(w,b,b.x,b.z,0,null),'edge')
  assert.equal(roofAt(w,b.x,b.z,0,roadster),null)
})
