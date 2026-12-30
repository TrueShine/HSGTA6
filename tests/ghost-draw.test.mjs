import test from 'node:test'
import assert from 'node:assert/strict'
import {Actors} from '../public/src/actors.js'

test('lap reference never contributes solid objects, shadows, plates or real driving lights',()=>{
  const road={},decal={}
  const renderer={objects:[road],contacts:[decal],ghosts:[],upload:m=>m,
    push(mesh,model){this.objects.push({mesh,model})},lights:{track(){assert.fail('lit ghost')}}}
  const actors=new Actors(renderer,{height:()=>0},{})
  const player={x:0,z:0},view={eye:[0,2,6]}
  const car=Object.freeze({x:0,z:-15,type:'sport',heading:0,wheel:2.1,steer:.3,y:0,lift:0})
  for(const z of [0,6,-152])actors.ghost({...car,z},player,view)
  assert.equal(renderer.ghosts.length,0)
  actors.ghost(car,player,view,.8)
  assert.ok(renderer.ghosts.length>=5)
  assert.equal(renderer.ghostAlpha,.8)
  assert.deepEqual(renderer.objects,[road])
  assert.deepEqual(renderer.contacts,[decal])
  assert.equal(actors.plates.size,0)
  actors.ghost({...car,z:-3},player,view)
  assert.ok(renderer.ghostAlpha>0&&renderer.ghostAlpha<.8)
  const count=renderer.ghosts.length
  actors.ghost({...car,type:'not-a-car'},player,view)
  assert.equal(renderer.ghosts.length,count)
})
