import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver} from '../public/src/driver.js'
import {Sound} from '../public/src/sound.js'

const input={turn:0,forward:1,sprint:true}
const floor={height:()=>0,blocked:()=>false}
test('sprint audio follows planted feet, is silent in the air, then lands once before resuming',()=>{
  const events=[],player=new Driver(floor,null,event=>events.push(event))
  player.interact()
  const tick=()=>player.walk(input,1/60,0)
  for(let i=0;i<60;i++)tick()
  assert.ok(events.filter(e=>e==='step').length>=4)
  events.length=0
  const previous=player.phase
  player.leap()
  for(let i=0;i<42;i++){
    tick()
    assert.ok(player.jump>0&&player.speed>5)
    assert.equal(player.phase,previous)
  }
  assert.deepEqual(events,['jump'])
  for(let i=0;i<9;i++)tick()
  assert.deepEqual(events,['jump','land'])
  for(let i=0;i<27;i++)tick()
  assert.equal(events.filter(e=>e==='land').length,1)
  assert.equal(events[2],'step')
})
test('holding sprint against a solid wall never schedules a step',()=>{
  const events=[],player=new Driver(floor,null,event=>events.push(event))
  player.interact();player.w={...floor,blocked:()=>true}
  for(let i=0;i<60;i++)player.walk(input,1/60,0)
  assert.equal(player.stride,0)
  assert.ok(!events.includes('step'))
})
test('jump cuts off the previous shoe sound independently of the other effects',()=>{
  const sound=new Sound(),gain=[],bursts=[]
  sound.enabled=true;sound.context={state:'running',currentTime:1}
  sound.feet={gain:{setTargetAtTime:value=>gain.push(value)}}
  sound.burst=(...args)=>bursts.push(args)
  sound.play('step',6);sound.play('jump')
  assert.deepEqual(gain,[1,0])
  assert.ok(bursts.slice(0,3).every(b=>b.at(-1)===sound.feet))
  sound.context.currentTime=1.76;sound.play('land',6)
  assert.deepEqual(gain,[1,0,1])
  assert.equal(sound.step,2)
})
