import test from 'node:test'
import assert from 'node:assert/strict'
import {arenaFloor} from '../public/src/bumper-visit.js'
import {starts,previewAttraction,orbitView} from '../public/src/showcase.js'
import {world} from './fixture.mjs'
import {Journey} from '../public/src/journey.js'
import {Traffic} from '../public/src/traffic.js'
import {Driver} from '../public/src/driver.js'

test('every featured start links to a real selectable place and uses an isolated preview pose',()=>{
  const traffic=new Traffic(world),driver=new Driver(world,traffic)
  const places=new Journey(world,driver,traffic).places,arena=arenaFloor(world)
  const live={x:driver.x,y:driver.y,z:driver.z,heading:driver.heading}
  assert.deepEqual(starts.map(s=>s.id),['drive','lap','fighter','bumper','ranch','dragon','stunt'])
  for(const s of starts){
    const spawn=places.find(p=>p.id===s.place)
    assert.ok(spawn)
    for(const aspect of [.44,1.28,2.7])for(const t of [0,3,37,258,3410]){
      const p={...spawn,y:world.height(spawn.x,spawn.z),outfit:3}
      const scene=previewAttraction(s.id,p,world,arena,t,aspect,.13)
      const view=scene?.view??orbitView(p,p.heading,8,2.1,.7,.95)
      if(s.id==='bumper')assert.equal(scene.cars.length,3)
      if(s.id==='dragon')assert.equal(scene.active.outfit,3)
      if(s.id==='lap')assert.ok(scene.ghost.type==='m4'&&scene.ghost.y>0)
      assert.ok([...view.eye,...view.target,view.fov].every(Number.isFinite))
      assert.ok(view.fov>.26&&view.fov<2.1)
      assert.ok(Math.hypot(...view.eye.map((x,i)=>x-view.target[i]))>1)
    }
    assert.deepEqual({x:driver.x,y:driver.y,z:driver.z,heading:driver.heading},live)
  }
})
