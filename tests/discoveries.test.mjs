import test from 'node:test'
import assert from 'node:assert/strict'
import {Discoveries,collectionSize,fullName} from '../public/src/discoveries.js'
import {exotics} from '../public/src/fleet.js'
import {Traffic} from '../public/src/traffic.js'
import {Driver,SPAWN,collisions} from '../public/src/driver.js'
import {distance,rng} from '../public/src/math.js'
import {world} from './fixture.mjs'

const ids=Object.keys(exotics)
function session(start){
  const storage=new Map()
  const save={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  const finds=new Discoveries(rng(1),save),traffic=new Traffic(world,finds),driver=new Driver(world,traffic)
  driver.teleport(start)
  assert.ok(traffic.cars.every(v=>!exotics[v.type]))
  finds.update(traffic,driver,finds.wait+.01)
  const car=finds.active
  assert.ok(car&&exotics[car.type])
  assert.ok(world.inside(car.x,car.z)&&!world.blocked(car.x,car.z,.75,car.lift))
  assert.ok([...traffic.cars,...traffic.parked,...traffic.buses].every(v=>v===car||!collisions(car,v)))
  return {save,finds,traffic,driver,car}
}
function beside(driver,car,gap){
  driver.x=car.x+Math.cos(car.heading)*gap
  driver.z=car.z+Math.sin(car.heading)*gap
  driver.lift=car.lift
}

test('a moving discovery stops on request and unlocks in its street colour only after boarding',()=>{
  const {save,finds,traffic,driver,car}=session(SPAWN)
  assert.ok(car.path&&car.speed>1.35&&distance(driver,car)>85)
  assert.equal(finds.available(car.type),false)
  assert.equal(finds.canHail(driver),false)
  driver.interact()
  assert.ok(driver.walking)
  const original=driver.car
  beside(driver,car,1.85)
  traffic.update(driver,.01,.01)
  driver.interact()
  assert.ok(driver.walking&&!finds.found.size,'a fast moving car cannot be boarded')
  beside(driver,car,24)
  driver.lift+=5
  assert.equal(finds.hail(driver),false,'horn cannot stop a car on another deck')
  driver.lift=car.lift
  assert.equal(finds.hail(driver),true)
  for(let i=0;i<180;i++)traffic.update(driver,1/60,i/60)
  assert.equal(car.speed,0)
  assert.ok(car.braking&&car.pullOver>0)
  beside(driver,car,exotics[car.type].spec.width/2+.65)
  assert.equal(driver.nearCar(),car)
  driver.interact()
  assert.deepEqual([driver.walking,driver.type,driver.color],[false,car.type,car.color])
  assert.ok(traffic.userParked.includes(original)&&!traffic.cars.includes(car)&&!traffic.near.includes(car))
  assert.equal(finds.active,null)
  assert.equal(new Discoveries(rng(9),save).found.get(car.type),car.color)
  assert.equal(finds.collect({...car,color:'#000000'}),false,'a second sighting preserves the first colour')
  assert.equal(finds.found.get(car.type),car.color)
  assert.ok(finds.wait>0)
  finds.update(traffic,driver,finds.wait/2)
  assert.equal(finds.active,null,'an encounter has a cooldown after collection')
})

test('a nearby parking bay retains the discovery until a driver boards it',()=>{
  const {finds,traffic,driver,car}=session({x:-161,z:660,heading:-.1})
  assert.ok(!car.path&&traffic.parked.includes(car)&&car.speed===0)
  assert.equal(finds.hail(driver),false)
  traffic.parking(driver)
  assert.equal(traffic.parked.filter(v=>v===car).length,1)
  driver.interact()
  assert.ok(driver.walking)
  beside(driver,car,exotics[car.type].spec.width/2+.30)
  assert.equal(driver.nearCar(),car)
  driver.interact()
  assert.ok(!driver.walking&&driver.type===car.type&&finds.available(car.type))
  traffic.parking(driver)
  assert.ok(!traffic.parked.includes(car),'taken car is not cloned on refresh')
})

test('failed spawns retry, pursuits postpone sightings, and an abandoned encounter expires',()=>{
  const finds=new Discoveries(rng(35),null),car={type:ids[0],x:2,z:12,speed:0}
  let attempts=0
  const traffic={cars:[],parked:[car],spawnRare:()=>++attempts===1?null:car}
  const player={x:0,z:0,speed:0,pursuit:{level:1}}
  finds.update(traffic,player,finds.wait+1)
  assert.equal(attempts,0)
  player.pursuit.level=0
  finds.update(traffic,player,.1)
  assert.equal(attempts,1)
  assert.ok(finds.wait>0)
  finds.update(traffic,player,finds.wait+.01)
  assert.equal(finds.active,car)
  player.x=250
  finds.update(traffic,player,10)
  player.x=0
  finds.update(traffic,player,1)
  player.x=250
  finds.update(traffic,player,10)
  assert.equal(finds.active,car)
  finds.update(traffic,player,11)
  assert.equal(finds.active,null)
  assert.ok(!finds.found.size&&finds.wait>0)
})

test('selection visits the catalogue without an immediate repeat, even after every model is unlocked',()=>{
  const finds=new Discoveries(rng(583),null)
  assert.equal(collectionSize,ids.length)
  let last=''
  const seen=new Set()
  for(const complete of [false,true]){
    if(complete)for(const type of ids)finds.collect({type,color:'#986348'})
    for(let i=0;i<ids.length*35;i++){
      const next=finds.choose()
      assert.ok(ids.includes(next)&&next!==last)
      assert.equal(fullName(next),exotics[next].make+' '+exotics[next].name)
      seen.add(next)
      finds.previous=last=next
    }
    assert.equal(seen.size,collectionSize)
    seen.clear()
  }
})

test('invalid saves and disabled storage never prevent collection in the current session',()=>{
  const [first,second]=ids
  const malformed=new Discoveries(rng(1),{getItem:()=>'{broken'})
  assert.equal(malformed.found.size,0)
  const mixed=new Discoveries(rng(2),{getItem:()=>JSON.stringify({[first]:'#aC139e',[second]:'transparent',unknown:'#abcdef'})})
  assert.deepEqual([...mixed.found],[[first,'#aC139e']])
  assert.equal(mixed.available('sport'),true)
  const denied=()=>{throw new Error('storage blocked')}
  const privateGame=new Discoveries(rng(3),{getItem:denied,setItem:denied})
  assert.equal(privateGame.collect({type:'sport',color:'#253449'}),false)
  assert.equal(privateGame.collect({type:first,color:'#123456'}),true)
  assert.equal(privateGame.found.get(first),'#123456')
})
