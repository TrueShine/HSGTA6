import test from 'node:test'
import assert from 'node:assert/strict'
import {tryFall,updateFall} from '../public/src/fall.js'
import {world} from './fixture.mjs'
import {Driver} from '../public/src/driver.js'

function driver(w,lift=0){
  const events=[]
  return {w,events,type:'sport',x:0,z:0,lift,y:w.height(0,0)+lift,heading:Math.PI/2,speed:12,
    lastSafe:{x:-20,z:0,heading:0,lift:0},emit(e){events.push(e)},
    relocate(point){Object.assign(this,point);this.y=w.height(this.x,this.z);this.speed=0}}
}
const bank={height:()=>20,wet:(x,z,lift)=>x>=2&&!lift}
test('an ascending viaduct approach keeps supporting the vehicle between ground and deck height',()=>{
  for(const lift of [1.2,1.29,1.40,1.62]){
    const w={height:()=>40,viaducts:{surface:()=>lift+.02}}
    const p=driver(w,lift)
    assert.equal(tryFall(p,{x:.2,z:0},1/60),false)
    assert.equal(p.fall,undefined)
  }
})
test('front tyres entering a water bank splash once, sink, and recover to the last safe road',()=>{
  for(const hz of [15,60,120]){
    const p=driver(bank),dt=1/hz
    assert.ok(tryFall(p,{x:p.speed*dt,z:0},dt,'water'))
    for(let i=0;i<hz*.9;i++)updateFall(p,dt)
    assert.equal(p.fall.mode,'sinking')
    assert.ok(p.x>=2&&p.y<20)
    for(let i=0;i<hz*4&&p.fall;i++)updateFall(p,dt)
    assert.equal(p.fall,null)
    assert.equal(p.x,-20)
    assert.deepEqual(p.events,['splash','recovered'])
  }
})

test('parallel travel and low-speed rail contact stay on deck, fast outward motion clears it',()=>{
  const w={height:()=>20,wet:()=>false,viaducts:{
    surface:(x,z,ref)=>x<1.2&&ref>2?9:0,
    nearestDeck:x=>x<1.2?{s:{dx:0,dz:-1,ax:-4,az:0},lift:9}:null}}
  const p=driver(w,9)
  assert.equal(tryFall(p,{x:0,z:-.5},1/60,'building'),false)
  assert.equal(tryFall(p,{x:.05,z:0},1/60,'building'),false)
  assert.equal(tryFall(p,{x:-.3,z:0},1/60,'building'),false)
  assert.ok(tryFall(p,{x:.2,z:0},1/60,'building'))
  for(let i=0;i<25;i++)updateFall(p,1/60)
  assert.ok(p.fall&&p.x>4&&p.y<30&&p.y>20)
  for(let i=0;i<180&&p.fall;i++)updateFall(p,1/60)
  assert.equal(p.y,20)
  assert.equal(p.fall,null)
  assert.deepEqual(p.events,['fallLand'])
})

test('a roof exit preserves height and momentum, and then lands on an intermediate deck',()=>{
  const w={height:()=>20,wet:()=>false,viaducts:{nearestDeck:(x)=>x>3?{lift:6}:null,surface:()=>6}}
  const p=driver(w,18)
  assert.ok(tryFall(p,{x:.2,z:0},1/60,'',true))
  assert.equal(p.y,38)
  for(let i=0;i<180&&p.fall;i++)updateFall(p,1/60)
  assert.equal(p.y,26)
  assert.equal(p.lift,6)
  assert.ok(p.x>8)
})

test('a dry drop onto water splashes at the shoreline elevation, and normal land is solid',()=>{
  const p=driver({height:x=>x<.1?20:16,wet:x=>x>.1})
  assert.equal(tryFall(p,{x:0,z:.12},1/60),false)
  assert.equal(tryFall(p,{x:.2,z:0},1/60,'traffic'),false)
  assert.ok(tryFall(p,{x:.2,z:0},1/60))
  assert.equal(p.events.length,0)
  for(let i=0;i<180&&p.fall.mode==='air';i++)updateFall(p,1/60)
  assert.equal(p.fall.mode,'sinking')
  assert.deepEqual(p.events,['splash'])
})

test('the western Hwasun viaduct permits an outward fall to the lower ground',()=>{
  const x=-6518.25734,z=1155.12884,dx=-.88505105,dz=-.46549398
  const p=new Driver(world,null),heading=Math.atan2(dx,-dz)
  p.teleport({x,z,heading,roadIndex:5})
  p.speed=14
  const next={x:x+dx*14/60,z:z+dz*14/60},start=p.y
  const rail=p.hitAt(next.x,next.z,heading,p.lift)
  assert.equal(rail,'building')
  assert.ok(tryFall(p,next,1/60,rail))
  for(let i=0;i<180&&p.fall;i++)updateFall(p,1/60)
  assert.equal(p.fall,null)
  assert.ok(p.y<start-10&&p.lift===0)
  assert.ok(Math.abs(p.y-world.height(p.x,p.z))<.0001)
})
