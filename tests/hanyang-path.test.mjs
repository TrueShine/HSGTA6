import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver} from '../public/src/driver.js'
import {Mesh} from '../public/src/mesh.js'
import {specs} from '../public/src/actors.js'
import {stones,buildStones,touchesStone} from '../public/src/hanyang-path.js'

function start(x,z,heading=0){
  const events=[],p=new Driver(world,null,e=>events.push(e))
  p.teleport({x,z,heading,lift:0})
  return {p,events}
}
const tick=(p,forward=0)=>p.update({turn:0,forward},1/60,p.heading)

test('there are exactly two distinct, grounded boulders on the gravel side of the trail',()=>{
  assert.equal(stones.length,2)
  const mesh=new Mesh()
  buildStones(mesh,world)
  for(const rock of stones){
    const heights=[]
    for(let i=0;i<mesh.count*6;i+=6){
      const [x,y,z]=mesh.f.subarray(i,i+3)
      if(Math.abs(x-rock.x)>.7)continue
      heights.push(y-world.height(x,z))
    }
    assert.ok(heights.length>100&&Math.min(...heights)<0)
    assert.ok(Math.abs(Math.max(...heights)-rock.height)<.05)
    assert.ok(!world.blocked(rock.x,rock.z,.6))
  }
  assert.ok(stones[0].rx>stones[1].rx&&stones[0].tone!==stones[1].tone)
})

for(const [i,rock] of stones.entries()){
  for(const [speed,heading] of [[.5,0],[45,0],[-4,Math.PI],[100,0]]){
    test('stone '+(i+1)+' at '+speed+' m/s triggers one immediate explosion then a safe recovery',()=>{
      const {p,events}=start(rock.x,rock.z+specs.sport.length/2+rock.rz+.002,heading)
      p.speed=speed
      assert.ok(!p.smoking&&!p.crush)
      tick(p,Math.sign(speed))
      assert.equal(p.wreck?.age,0)
      assert.equal(p.speed,0)
      for(let i=0;i<240;i++)tick(p)
      assert.equal(events.filter(e=>e==='explode').length,1)
      assert.equal(events.filter(e=>e==='recovered').length,1)
      assert.ok(!p.wreck&&!p.smoking&&!p.crush)
      assert.equal(p.hitAt(p.x,p.z,p.heading),'')
    })
  }
}

test('a clean pass between or beside the rocks does not set off a car, nor do overflights or pedestrians',()=>{
  for(const x of [-186,-182,-178]){
    const {p,events}=start(x,682)
    p.speed=18
    for(let i=0;i<40;i++)tick(p,1)
    assert.ok(p.z<674&&!p.wreck&&!events.includes('explode'))
  }
  const {p,events}=start(-181.7,681)
  p.interact()
  assert.ok(p.walking)
  for(let i=0;i<210;i++)tick(p,1)
  assert.ok(!p.wreck&&!events.includes('explode')&&p.z>stones[0].z)
  for(const rock of stones)assert.equal(touchesStone(rock.x,rock.z,0,5,2,5),false)
})

test('a second player pushing a car onto a rock triggers the same one-shot effect',()=>{
  const rock=stones[1],{p,events}=start(rock.x,rock.z+specs.sport.length/2+rock.rz+.05)
  p.separate(0,-1,.5)
  assert.equal(p.wreck?.age,0)
  p.separate(0,-1,.5)
  assert.deepEqual(events,['explode'])
})
