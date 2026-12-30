import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver,Camera} from '../public/src/driver.js'
import {mountAnimal,dismountAnimal,mountTypes,saddleHeight} from '../public/src/mounts.js'
import {world} from './fixture.mjs'

const ground={height:()=>20,blocked:()=>false,hitBuilding:()=>null}
const frame=1/60
function make(w=ground){
  const events=[],p=new Driver(w,null,e=>events.push(e))
  p.teleport({x:0,z:0,heading:0,lift:0})
  const tick=(n,input={})=>{
    for(let i=0;i<n;i++)p.update({forward:0,turn:0,...input},frame,-2)
  }
  return {p,tick,events}
}

test('mounting, swapping and dismounting preserve the exact parked car',()=>{
  const {p}=make()
  p.registration='183가 9217';p.tune=5;p.outfit=4
  assert.ok(mountAnimal(p,'pig'))
  const original=p.car
  assert.equal(p.mount,'pig');assert.ok(p.walking)
  assert.equal(original.tune,5);assert.equal(original.registration,'183가 9217')
  assert.equal(p.outfit,4)
  const rev=p.life
  assert.ok(mountAnimal(p,'pig'));assert.equal(p.life,rev)
  for(const kind of ['cow','horse']){
    assert.ok(mountAnimal(p,kind));assert.equal(p.mount,kind);assert.equal(p.car,original)
  }
  p.attack();assert.equal(p.strike,0)
  p.interact();assert.equal(p.mount,'');assert.ok(p.walking);assert.equal(p.car,original)
  assert.equal(p.speed,0);assert.equal(p.jump,0)
  assert.ok(mountAnimal(p,'horse'));p.reset()
  assert.ok(!p.walking);assert.equal(p.mount,'');assert.equal(p.registration,'183가 9217')
  assert.deepEqual([p.x,p.z],[original.x,original.z])
})

test('each animal turns at rest, steers independently of the camera, trots, sprints, reverses and brakes',()=>{
  for(const [kind,spec] of Object.entries(mountTypes)){
    const {p,tick,events}=make()
    assert.ok(mountAnimal(p,kind))
    tick(20,{turn:-1})
    assert.ok(p.heading<-.2)
    const start={x:p.x,z:p.z}
    tick(110,{forward:1})
    assert.equal(p.speed,spec.pace)
    assert.ok(p.x<start.x-1&&p.z<start.z-1)
    tick(220,{forward:1,sprint:true})
    assert.equal(p.speed,spec.sprint)
    assert.ok(events.filter(e=>e==='hoof').length>4)
    assert.ok(!events.includes('step'))
    tick(150,{forward:-1});assert.equal(p.speed,-spec.reverse)
    tick(90,{footBrake:true,forward:-1})
    assert.equal(p.speed,0);assert.equal(p.stride,0)
    const phase=p.phase,length=events.length
    tick(65)
    assert.equal(p.phase,phase);assert.equal(events.length,length)
  }
})

test('mounts stay on supported ground at walls, river banks and elevated deck edges',()=>{
  for(const stop of ['building','water','boundary']){
    const {p,tick,events}=make({...ground,blocked:(x,z,radius)=>z-radius< -9?stop:''})
    assert.ok(mountAnimal(p,'horse'))
    tick(200,{forward:1,sprint:true})
    assert.ok(p.z> -9&&p.z< -7.5,stop);assert.ok(p.speed<.13)
    const n=events.length
    tick(80,{forward:1,sprint:true})
    assert.equal(events.length,n);assert.ok(p.stride<.03)
  }
  const w={...ground,viaducts:{surface:(x,z)=>z> -3?8:0,collision:()=>false}}
  const {p,tick}=make(w)
  p.teleport({x:0,z:0,heading:0,lift:8})
  assert.ok(mountAnimal(p,'cow'));tick(160,{forward:1,sprint:true})
  assert.ok(p.z> -3);assert.equal(p.y,28);assert.ok(p.speed<.13)
})

test('airborne mounts stay silent, land once and resume their hoofbeats',()=>{
  const tops=[]
  for(const kind of Object.keys(mountTypes)){
    const {p,tick,events}=make()
    mountAnimal(p,kind);tick(65,{forward:1})
    events.length=0
    p.leap();p.leap()
    assert.ok(!dismountAnimal(p));assert.ok(!mountAnimal(p,'cow'))
    let top=0
    for(let i=0;i<100;i++){
      tick(1,{forward:1});top=Math.max(top,p.jump)
      if(p.jump===0)break
      assert.deepEqual(events,['jump']);assert.equal(p.y,20)
    }
    assert.deepEqual(events,['jump','land'])
    assert.equal(p.vy,0);tick(45,{forward:1});assert.ok(events.includes('hoof'))
    tops.push(top)
  }
  assert.ok(tops[0]<tops[1]&&tops[1]<tops[2])
})

test('moving cars, active rides and invalid mount requests preserve their current state',()=>{
  for(const state of [{speed:4},{flight:{mode:'cruise'}},{fair:4},{riding:'friend'},{passenger:'friend'},{fall:{}}]){
    const {p}=make();Object.assign(p,state)
    assert.ok(!mountAnimal(p,'horse'));assert.equal(p.mount,'');assert.ok(!p.walking)
  }
  const {p}=make()
  for(const id of ['',{},'__proto__','constructor','pet'])assert.ok(!mountAnimal(p,id))
  const narrow=make({...ground,blocked:(x,z,r)=>r>.3})
  assert.ok(!mountAnimal(narrow.p,'horse'))
  assert.ok(!narrow.p.walking);assert.equal(narrow.p.car,null)
  assert.deepEqual([narrow.p.x,narrow.p.z],[0,0])
})

test('mounted camera cycles between chase, high and saddle views at each species’ eye height',()=>{
  for(const kind of Object.keys(mountTypes)){
    const {p}=make();assert.ok(mountAnimal(p,kind))
    const cam=new Camera(ground,p)
    for(const aspect of [.48,1.78]){
      cam.mode=0;cam.snap(p);cam.update(p,frame,aspect)
      assert.ok(cam.eye[2]>p.z+3&&cam.eye[1]>p.y+saddleHeight(kind))
      assert.equal(cam.cycle(p),'높은 시점');assert.equal(cam.cycle(p),'안장 1인칭')
      p.jump=.4;cam.update(p,frame,aspect)
      assert.ok(Math.abs(cam.eye[1]-(p.y+p.jump+saddleHeight(kind)+.76))<.05)
      assert.ok(cam.target[2]<cam.eye[2])
      cam.drag(130,0,false);cam.update(p,frame,aspect);assert.ok(cam.fx>.45)
      assert.equal(cam.cycle(p),'추적 시점');p.jump=0
    }
  }
})

test('riding and dismounting preserve both road layers at the real Hwabo-ro junction',()=>{
  for(const [heading,upper] of [[-2.885,true],[1.698,false]]){
    const p=new Driver(world,null)
    p.teleport({x:-693,z:759,heading})
    assert.ok(mountAnimal(p,'horse'))
    for(let i=0;i<32;i++){
      p.update({turn:0,forward:1},frame,heading)
      assert.equal(p.lift>7,upper)
      assert.equal(p.y,world.walkHeight(p.x,p.z,p.lift))
    }
    assert.ok(dismountAnimal(p));assert.equal(p.lift>7,upper)
  }
})
