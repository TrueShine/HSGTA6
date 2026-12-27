import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh } from '../public/src/mesh.js'
import { buildCar, buildWheel, carSpec } from '../public/src/vehicles.js'

test('sport uses the domestic DL3 dimensions and keeps its rendered body within collision clearance', () => {
  const s=carSpec.sport
  assert.equal(s.length,4.905)
  assert.equal(s.width,1.860)
  assert.equal(s.axleFront+s.axleRear,2.850)
  assert.equal(s.radius,.33435)
  const mesh=new Mesh()
  buildCar(mesh)
  const vertices=Array.from({length:mesh.count},(_,i)=>({
    x:mesh.f[i*6],y:mesh.f[i*6+1],z:mesh.f[i*6+2],
    material:mesh.u[i*6+3]>>>24,color:mesh.u[i*6+4]
  }))
  assert.ok(vertices.some(v=>v.color===0x12161d && v.material===1))
  assert.ok(Math.abs(Math.max(...vertices.map(v=>v.y))-1.445)<.001)
  assert.ok(vertices.every(v=>v.y>.13 && Math.abs(v.x)<=s.width/2+.13 && Math.abs(v.z)<=s.length/2+.034))
  const markers=vertices.filter(v=>v.color===0xff5243 && v.material===3)
  assert.ok(markers.length>=120 && markers.every(v=>v.z>2.36))
  assert.ok(vertices.some(v=>v.material===5 && v.z< -2.40))
  assert.ok(vertices.filter(v=>v.color===0xeff0e8 && v.material===0).every(v=>Math.abs(v.x)<=.261))
  const wheel=new Mesh()
  buildWheel(wheel,true)
  const radius=Math.max(...Array.from({length:wheel.count},(_,i)=>Math.hypot(wheel.f[i*6+1],wheel.f[i*6+2])))
  assert.ok(Math.abs(radius-.34)<1e-5)
})
