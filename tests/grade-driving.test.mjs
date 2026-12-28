import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver} from '../public/src/driver.js'

function simulate(slope,speed,forward=0,footBrake=false,seconds=1){
  const w={height:(x,z)=>60-z*slope,streetAt:()=>null,blocked:()=>''}
  const p=new Driver(w,null)
  p.teleport({x:0,z:0,heading:0,lift:0})
  p.speed=speed
  for(let i=0;i<60*seconds;i++)p.update({turn:0,forward,footBrake},1/60,p.heading)
  return p.speed
}
test('slope affects coast and acceleration in both gears, without overriding the brakes or dirt cap',()=>{
  for(const gas of [0,1]){
    const level=simulate(0,12,gas)
    assert.ok(simulate(-.14,12,gas)>level+1)
    assert.ok(simulate(.14,12,gas)<level-1)
  }
  assert.ok(simulate(.14,-6,-1)>-10.001)
  assert.ok(simulate(.14,-6)<simulate(-.14,-6))
  assert.equal(simulate(-.25,0),0)
  assert.equal(simulate(.25,5,1,true),0)
  assert.equal(simulate(-.25,5,1,true),0)
  assert.ok(Math.abs(simulate(-.25,31,1,false,9)-53*.7)<.01)
})
