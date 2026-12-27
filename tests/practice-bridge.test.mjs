import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {practiceBridge as bridge} from '../public/src/practice-bridge.js'
import {Driver} from '../public/src/driver.js'
import {Mesh} from '../public/src/mesh.js'

test('drivers and pedestrians can use both entrances of the practice bridge',()=>{
  for(const mode of ['sport','bus','walking'])for(const dir of [-1,1]){
    const actor=new Driver(world,null),heading=dir>0?Math.PI:0
    const start=dir>0?bridge.start-4:bridge.end+4,finish=dir>0?bridge.end+3:bridge.start-3
    actor.teleport({x:bridge.x+dir*2.2,z:start,heading,lift:0})
    actor.walking=mode==='walking'
    if(!actor.walking)actor.type=mode
    let peak=0
    for(let i=0;i<3600&&dir*(finish-actor.z)>0;i++){
      const prev=actor.lift
      actor.update({forward:1,turn:0,sprint:actor.walking},1/60,heading)
      assert.ok(Math.abs(actor.lift-prev)<.25,'discontinuous ramp')
      peak=Math.max(peak,actor.lift)
    }
    assert.ok(dir*(finish-actor.z)<=0)
    assert.ok(peak>7.4&&peak<7.8)
    assert.equal(actor.lift,0)
  }
})

test('the practice bridge clears both public roads under the deck',()=>{
  const v=world.viaducts,mesh=new Mesh()
  assert.equal(v.has(bridge.index),false)
  assert.ok(!world.segments.some(s=>s.index===bridge.index))
  v.build(mesh,{x0:bridge.x-9,x1:bridge.x+9,z0:bridge.start-1,z1:bridge.end+1},true)
  const soffit=[]
  for(let i=0;i<mesh.count*6;i+=6){
    if(mesh.u[i+4]===0x6b706d)soffit.push(mesh.f[i+1]-world.height(mesh.f[i],mesh.f[i+2]))
  }
  assert.ok(soffit.length>0&&soffit.every(h=>h>6.8&&h<7.2))
  const driver=new Driver(world,null)
  driver.type='bus'
  for(const index of [754,356]){
    const s=world.roads.near(bridge.x,862,35).find(s=>s.index===index&&s.x0<=bridge.x&&s.x1>=bridge.x)
    for(let x=bridge.x-12;x<=bridge.x+12;x+=.5)for(const side of [-1,0,1]){
      const z=s.az+(x-s.ax)*s.dz/s.dx+side*(s.width/2-1.25)
      assert.equal(v.surface(x,z,0,s.angle),0)
      assert.equal(driver.hitAt(x,z,s.angle,0),'')
    }
  }
  assert.ok(v.collision(bridge.x+bridge.width/2,856,.3,7.6))
})
