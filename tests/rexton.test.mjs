import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh } from '../public/src/mesh.js'
import { buildRexton, rextonSpec } from '../public/src/rexton.js'

test('2022 regular-bed pickup uses the short wheelbase and published overhangs',()=>{
  const s=rextonSpec,close=(a,b)=>Math.abs(a-b)<1e-6
  assert.equal(s.length,5.095)
  assert.equal(s.width,1.950)
  assert.ok(close(s.axleFront+s.axleRear,3.100))
  assert.ok(close(s.length/2-s.axleFront,.890) && close(s.length/2-s.axleRear,1.105))
  const m=new Mesh()
  buildRexton(m)
  const verts=Array.from({length:m.count},(_,i)=>({
    x:m.f[i*6],y:m.f[i*6+1],z:m.f[i*6+2],col:m.u[i*6+4],mat:m.u[i*6+3]>>>24
  }))
  assert.ok(verts.some(v=>v.col===0x545b63 && v.mat===1))
  assert.ok(close(Math.max(...verts.map(v=>v.y)),s.height))
  assert.ok(verts.every(v=>v.y>=.2149 && Math.abs(v.z)<2.578 && Math.abs(v.x)<1.09))
  assert.ok(verts.some(v=>v.col===0xb6bec1 && v.z>2.50 && v.y>.83))
  assert.ok(verts.some(v=>v.col===0x4a5050 && v.y<.75 && v.z>2))
  assert.equal(verts.filter(v=>Math.abs(v.x)<.65 && v.z>1.15 && v.z<2.38 && v.y>1).length,0)
  for(const sign of [-1,1])assert.ok(verts.some(v=>v.z*sign>2.577 && v.col===0xeff0e8))
})
