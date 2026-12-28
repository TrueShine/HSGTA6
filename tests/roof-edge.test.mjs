import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver} from '../public/src/driver.js'
import {inRing} from '../public/src/math.js'

const tower=world.buildings[878],top=tower.y+tower.height
const west=-Math.PI/2,coast={turn:0,forward:.001}
function onWestRoof(x,heading=west){
  const car=new Driver(world,null),z=693
  car.type='roadster'
  car.teleport({x,z,heading,roof:tower,lift:top-world.height(x,z)})
  return car
}

test('a slow Roadster can stop with its nose over the edge of 105 and reverse onto the roof',()=>{
  const car=onWestRoof(-167)
  car.speed=.4
  for(let i=0;i<400&&car.x>-168.7;i++)car.update(coast,1/60,west)
  assert.ok(car.x<-168.69)
  car.update({turn:0,forward:0,footBrake:true},.06,west)
  assert.equal(car.speed,0)
  assert.equal(car.roof?.i,878)
  assert.equal(car.y,top)
  for(let i=0;i<100&&car.x<-166.8;i++)car.update({turn:0,forward:-1},1/60,west)
  assert.ok(car.x>=-166.8)
  assert.equal(car.roof?.i,878)
})

test('low-speed roof exits from 105 land outside the tower in either gear',()=>{
  for(const hz of [15,60,120])for(const dir of [-1,1]){
    const car=onWestRoof(-167,dir===1?west:-west),input={turn:0,forward:dir*.001}
    car.speed=dir*.4
    for(let i=0;i<hz*25&&!car.fall;i++)car.update(input,1/hz,car.heading)
    assert.equal(car.fall?.mode,'air')
    assert.equal(car.y,top)
    assert.equal(inRing(tower.ring,car.x,car.z),false)
    for(let i=0;i<hz*8&&car.fall;i++)car.update(input,1/hz,car.heading)
    assert.equal(car.fall,null)
    assert.equal(car.y,world.height(car.x,car.z))
    assert.equal(car.hitAt(car.x,car.z,car.heading,car.lift),'')
  }
})
