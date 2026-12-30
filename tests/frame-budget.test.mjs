import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../public/src/frame-budget.js'

const run=(budget,frames,hz)=>{for(let i=0;i<frames;i++)budget.tick(1/hz)}

test('an isolated stall, capped 30 Hz display or suspended tab preserves the native view',()=>{
  const b=new FrameBudget()
  run(b,90,60);b.tick(.21);run(b,90,60);b.tick(9)
  run(b,301,30);run(b,60,120)
  assert.equal(b.scale,1)
  for(let i=0;i<20;i++){run(b,8,17);b.reset()}
  assert.equal(b.scale,1)
})

test('persistent pressure scales the scene in tiers with slower, hysteretic recovery',()=>{
  const b=new FrameBudget()
  run(b,14,10)
  assert.equal(b.scale,.76)
  run(b,200,24)
  assert.equal(b.scale,.66)
  run(b,480,45);run(b,144,60)
  assert.equal(b.scale,.66)
  run(b,180,60)
  assert.equal(b.scale,.76)
  run(b,900,60)
  assert.equal(b.scale,1)
})
