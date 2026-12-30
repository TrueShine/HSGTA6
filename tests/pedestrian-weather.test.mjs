import test from 'node:test'
import assert from 'node:assert/strict'
import {Actors} from '../public/src/actors.js'
import {Mesh} from '../public/src/mesh.js'
import {buildPerson} from '../public/src/people.js'

function person(variant,gear,phase=0,air=false,outfit=0){
  const mesh=new Mesh()
  const feet=buildPerson(mesh,phase,1,variant,air,outfit,gear)
  return {mesh,feet}
}

function vertices(mesh,colors){
  const points=[]
  for(let i=0;i<mesh.count*6;i+=6)if(colors.includes(mesh.u[i+4])){
    points.push([...mesh.f.slice(i,i+3)])
  }
  return points
}

const fabrics=[0x397871,0x975367,0x435e75,0xb98c46,0x425465,0x806780]
const skins=[0xd0a384,0xd4a487,0xb98365,0xc99677,0xbc8b70,0xc59986]

test('each umbrella covers the head and its curved handle meets a gripping hand throughout the walk',()=>{
  for(let variant=1;variant<=6;variant++){
    for(const phase of [0,1.5,3.2,4.8]){
      const wet=person(variant,2,phase),dry=person(variant,0,phase)
      assert.deepEqual(wet.feet,dry.feet)
      const cloth=vertices(wet.mesh,[fabrics[variant-1]])
      const xs=cloth.map(p=>p[0]),ys=cloth.map(p=>p[1])
      assert.ok(Math.min(...xs)<-.37&&Math.max(...xs)>.37)
      assert.ok(Math.max(...ys)>1.81)
      const hook=vertices(wet.mesh,[0x694a3b]),skin=vertices(wet.mesh,[skins[variant-1]])
      assert.ok(hook.length>0&&hook.some(h=>skin.some(p=>Math.hypot(p[0]-h[0],p[1]-h[1],p[2]-h[2])<.045)))
      assert.ok(wet.mesh.count-dry.mesh.count<=3*145)
    }
  }
})

test('distance LOD keeps the canopy and shaft and omits close-up ribs and hooked handle',()=>{
  const v=3,far=person(v,1),near=person(v,2)
  assert.deepEqual(vertices(near.mesh,[fabrics[v-1]]),vertices(far.mesh,[fabrics[v-1]]))
  assert.ok(vertices(far.mesh,[0x93a19e]).length>0)
  assert.equal(vertices(far.mesh,[0x694a3b]).length,0)
  assert.ok(near.mesh.count-far.mesh.count>=3*50)
})

test('totes follow selected pedestrians and props do not change airborne or player avatar meshes',()=>{
  for(const [v,color] of [[3,0xab7852],[6,0x5c8077]]){
    assert.ok(vertices(person(v,0).mesh,[color]).length)
    assert.equal(vertices(person(v,-1).mesh,[color]).length,0)
    assert.deepEqual(person(v,2,1,true).mesh.data,person(v,0,1,true).mesh.data)
  }
  for(let outfit=0;outfit<6;outfit++){
    assert.deepEqual(person(0,2,2,false,outfit).mesh.data,person(0,0,2,false,outfit).mesh.data)
  }
})

test('actor dispatch reuses weather and LOD poses, suppresses props during impact and hides first-person avatars',()=>{
  const draws=[],gpu={contacts:[],light:{rain:0},upload:m=>m,push:m=>draws.push(m)}
  const actors=new Actors(gpu,{height:()=>0},null)
  const npc={x:0,z:0,heading:0,stride:.5,phase:.2}
  const draw=(v,d)=>{actors.person(npc,v,d);return draws.at(-1)}
  const dry=draw(3,10)
  gpu.light.rain=.3
  assert.equal(draw(3,10),dry)
  assert.ok(vertices(draw(1,10),[fabrics[0]]).length)
  gpu.light.rain=1
  const near=draw(3,10),far=draw(3,55)
  assert.ok(near.count>far.count&&far.count>dry.count)
  assert.equal(draw(3,10),near)
  npc.impact={tilt:0}
  assert.equal(vertices(draw(3,10),[fabrics[2],0xab7852]).length,0)
  delete npc.impact
  gpu.light.rain=0
  assert.equal(draw(3,10),dry)
  const previous=draws.length
  actors.person(npc,0,0,true)
  assert.equal(previous,draws.length)
})
