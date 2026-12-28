import test from 'node:test'
import assert from 'node:assert/strict'
import {bumpPedestrian,shoveWalker,walkImpact} from '../public/src/walker-bump.js'

function walker(){
  const events=[]
  return {x:0,y:2,z:0,walking:true,heading:0,jump:0,vy:0,speed:0,phase:1,stride:1,w:{height:()=>2},
    events,emit:e=>events.push(e),canStand:()=>true,traffic:{people:[]}}
}
const resident=(x,z)=>({x,y:2,z,speed:1.2,heading:Math.PI,dir:-1,
  s:{dx:1,dz:0,ax:-10,az:0,d:20},t:x+10})

test('a shoulder bump separates both walkers and releases controls quickly',()=>{
  const p=walker(),v=resident(0,-.49)
  p.speed=6
  assert.equal(bumpPedestrian(p,v),true)
  assert.ok(p.z>0&&v.z<-.49&&Math.hypot(p.x-v.x,p.z-v.z)>=.66)
  assert.ok(v.x!==0&&v.t===10+v.x)
  assert.ok(p.impact.vz>0)
  const h=p.impact
  v.z=p.z-.62
  assert.equal(bumpPedestrian(p,v),false)
  assert.equal(p.impact,h)
  for(let i=0;i<13;i++)walkImpact(p,1/60)
  assert.equal(p.impact,null)
  assert.equal(p.jump,0)
  assert.deepEqual(p.events,[])
})

test('high-speed contact throws and lands once at multiple frame rates',()=>{
  for(const fps of [15,60,120]){
    const p=walker()
    assert.ok(shoveWalker(p,13,0,6))
    let top=0,tilt=0
    for(let i=0;i<fps*2;i++){
      if(walkImpact(p,1/fps))assert.equal(p.stride,0)
      top=Math.max(top,p.jump);tilt=Math.min(tilt,p.impact?.tilt||0)
    }
    assert.ok(top>1.28&&top<1.32)
    assert.ok(tilt<-.9&&p.x>6&&p.x<10)
    assert.equal(p.impact,null)
    assert.deepEqual(p.events,['land'])
  }
})

test('an oblique shove slides along a wall without crossing it',()=>{
  const p=walker()
  p.canStand=(x,z)=>x<.3||x>.7
  shoveWalker(p,100,18,3)
  for(let i=0;i<15;i++)walkImpact(p,1/15)
  assert.ok(p.x<.3&&p.z>.5)
})

test('a resident cannot be pushed into a parked car or a neighbouring pedestrian',()=>{
  const p=walker(),v=resident(0,-.5)
  p.speed=4;p.canStand=(x,z)=>z>=-.5
  p.traffic.people=[v,resident(-.6,-.5)]
  bumpPedestrian(p,v)
  assert.equal(v.z,-.5)
  assert.equal(v.x,0)
  assert.ok(p.z>.15)
})

test('different levels and out-of-range walkers do not collide',()=>{
  const p=walker(),v=resident(0,-.51)
  v.y+=3
  assert.equal(bumpPedestrian(p,v),false)
  v.y=2;p.jump=2.1
  assert.equal(bumpPedestrian(p,v),false)
  p.jump=0;v.z=-2
  assert.equal(bumpPedestrian(p,v),false)
  p.walking=false
  assert.equal(shoveWalker(p,2,1,1),false)
  assert.equal(walkImpact(p,.02),false)
})
