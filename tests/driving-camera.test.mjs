import test from 'node:test'
import assert from 'node:assert/strict'
import {Camera,Driver} from '../public/src/driver.js'
import {wrap} from '../public/src/math.js'

const flat={height:()=>20,blocked:()=>false,hitBuilding:()=>null}
function setup(speed=0,aspect=1.78){
  const p=new Driver(flat,null)
  p.teleport({x:0,z:0,lift:0,heading:0})
  p.speed=speed
  const camera=new Camera(flat,p)
  const update=(dt=1/60)=>camera.update(p,dt,aspect)
  update()
  return {p,camera,update}
}
const boom=(p,c)=>Math.hypot(p.x-c.eye[0],p.z-c.eye[2])

test('road chase gently widens with speed, preserves the horizon and stays bounded at supercar speeds',()=>{
  for(const aspect of [.46,1.78]){
    const {p,camera:c,update}=setup(0,aspect)
    for(let i=0;i<120;i++)update()
    const base=c.fov,parked=boom(p,c)
    // Pressing the brake at rest leaves the composition steady.
    p.braking=true
    for(let i=0;i<60;i++)update()
    assert.equal(c.fov,base);assert.ok(Math.abs(boom(p,c)-parked)<.001)
    p.speed=65
    update()
    assert.ok(c.fov>base&&c.fov<base+.012)
    let previous=c.fov
    for(let i=0;i<240;i++){
      update()
      assert.ok(c.fov>=previous&&c.fov-previous<.006);previous=c.fov
    }
    assert.ok(c.fov>base+.112&&c.fov<base+.121)
    assert.ok(boom(p,c)>parked+.95&&boom(p,c)<parked+1.65)
    assert.equal(c.viewUp,null)
  }
})

test('braking weight transfer shortens the boom relative to steady travel at the same speed',()=>{
  const braking=setup(32),steady=setup(23)
  for(let i=0;i<60;i++){
    braking.p.speed-=9/60
    braking.update();steady.update()
  }
  assert.ok(braking.camera.roadMotion.load<-.65)
  assert.ok(boom(braking.p,braking.camera)<boom(steady.p,steady.camera)-.09)
  assert.ok(braking.camera.eye[1]>steady.camera.eye[1])
  assert.ok(braking.camera.eye[1]-steady.camera.eye[1]<.19)
  for(let i=0;i<240;i++)braking.update()
  assert.ok(Math.abs(braking.camera.roadMotion.load)<.001)
})

test('a slide frames the outside flank while turns lead the view smoothly across frame rates',()=>{
  function sample(hz){
    const {p,camera:c,update}=setup(25),dt=1/hz
    let last=c.yaw
    for(let i=0;i<2*hz;i++){
      p.heading+=.63*dt;p.lateral=-13
      p.x+=Math.sin(p.heading)*25*dt;p.z-=Math.cos(p.heading)*25*dt
      update(dt)
      assert.ok(Math.abs(wrap(c.yaw-last))<2.3*dt)
      last=c.yaw
    }
    assert.ok(c.yaw<p.heading-.25&&c.yaw>p.heading-.7)
    const targetSide=(c.target[0]-p.x)*Math.cos(c.yaw)+(c.target[2]-p.z)*Math.sin(c.yaw)
    assert.ok(targetSide>.25&&targetSide<1.1)
    c.drag(30,0,false)
    for(let i=0;i<1.2*hz;i++)update(dt)
    const manualSide=(c.target[0]-p.x)*Math.cos(c.yaw)+(c.target[2]-p.z)*Math.sin(c.yaw)
    assert.ok(Math.abs(manualSide)<.001)
    return {yaw:last,targetSide}
  }
  const coarse=sample(30),fine=sample(120)
  assert.ok(Math.abs(coarse.yaw-fine.yaw)<.03)
  assert.ok(Math.abs(coarse.targetSide-fine.targetSide)<.02)
})

test('teleports clear velocity history and speed effects leave the driving seat, mount and special cameras alone',()=>{
  const {p,camera:c,update}=setup(30)
  p.lateral=-16
  for(let i=0;i<60;i++)update()
  assert.ok(c.roadMotion.slip<-.3)
  p.teleport({x:300,z:400,heading:2,lift:0});update()
  assert.ok(Math.abs(wrap(c.yaw-2))<.001)
  assert.equal(c.roadMotion.load,0);assert.equal(c.roadMotion.slip,0)
  assert.ok(boom(p,c)<9)
  c.mode=3;update();assert.equal(c.roadMotion,null);assert.ok(c.seat)
  c.mode=0;p.type='tank';update();assert.equal(c.roadMotion,null)
  p.type='sport';p.walking=true;p.mount='horse';update();assert.equal(c.roadMotion,null)
})
