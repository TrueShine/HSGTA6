import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver,Camera} from '../public/src/driver.js'
import {toggleFlight} from '../public/src/flight.js'
import {vehicleFrame} from '../public/src/actors.js'
import {world as w} from './fixture.mjs'

const still={turn:0,forward:0}
function descend(i,x,z,hz=60){
  const p=new Driver(w,null),b=w.buildings[i]
  p.type='roadster'
  p.teleport({x:-58,z:996,heading:Math.PI/2,lift:0})
  toggleFlight(p)
  p.x=x;p.z=z;p.y=b.y+b.height+16;p.lift=p.y-w.height(x,z)
  p.flight.height=p.lift;p.flight.vy=0
  toggleFlight(p)
  for(let j=0;j<hz*6&&p.flight;j++)p.update(still,1/hz,p.heading)
  return p
}
test('a free flight can land on the flat part of 105 and a shop without falling through',()=>{
  for(const [i,x,z] of [[878,-167,693],[865,71,764]])for(const hz of [15,60,120]){
    const p=descend(i,x,z,hz),b=w.buildings[i],height=b.y+b.height
    assert.equal(p.flight,null)
    assert.equal(p.roof,b)
    for(let j=0;j<30;j++)p.update(still,1/hz,p.heading)
    assert.ok(Math.abs(p.y-height)<.001)
    assert.ok(Math.abs(vehicleFrame(w,p)[13]-height-.045)<.001)
    const camera=new Camera(w,p)
    camera.update(p,.02,1.8)
    assert.ok(camera.target[1]>height)
    p.interact()
    assert.ok(p.walking)
    p.leap()
    for(let j=0;j<hz;j++)p.update(still,1/hz,p.heading)
    assert.equal(p.y,height)
    p.interact()
    assert.ok(!p.walking&&p.roof===b)
    toggleFlight(p)
    p.update(still,1/hz,p.heading)
    assert.ok(p.flight&&p.y>height&&p.roof===null)
    for(let j=0;j<hz*4;j++)p.update(still,1/hz,p.heading)
    assert.ok(p.y>=height+5)
  }
})
test('overshoot and rooftop machinery both prevent touchdown',()=>{
  for(const x of [-169.6,-159]){
    const p=descend(878,x,693)
    assert.equal(p.flight?.mode,'cruise')
    assert.ok(p.y>w.buildings[878].y+w.buildings[878].height)
  }
})
test('a car leaving a roof keeps momentum until it reaches the lower surface',()=>{
  const p=descend(865,71,764),y=p.y
  assert.ok(p.roof)
  p.heading=Math.PI
  p.speed=10
  for(let i=0;i<60&&!p.fall;i++)p.update({turn:0,forward:1},1/60,p.heading)
  assert.equal(p.fall?.mode,'air')
  assert.equal(p.roof,null)
  assert.ok(Math.abs(p.y-y)<.03)
  for(let i=0;i<180&&p.fall;i++)p.update(still,1/60,p.heading)
  assert.equal(p.fall,null)
  assert.ok(p.y<y-2&&p.z>772)
})
