import test from 'node:test'
import assert from 'node:assert/strict'
import {nearestVehicle,boardVehicle} from '../public/src/boarding.js'
import {Traffic} from '../public/src/traffic.js'
import {world} from './fixture.mjs'

const make=(type,x=0,z=0)=>({type,x,z,heading:0,speed:0,color:'#416179',wheel:1.4,damage:[]})
const person=(own)=>({x:own.x-1.85,z:own.z,walking:true,jump:.3,vy:1,w:{height:()=>65.5},car:own,
  traffic:{near:[],cars:[],buses:[],parked:[]}})
test('stepping straight back into the original car preserves paint, wheel rotation and dents',()=>{
  const own=make('sport'),p=person(own),other=make('sedan',-3.58)
  own.damage=[1,0,-.4,.25]
  p.traffic.parked.push(other)
  assert.equal(nearestVehicle(p),own)
  assert.ok(boardVehicle(p,own))
  assert.deepEqual([p.type,p.color,p.wheel,p.damage,p.walking,p.car,p.y,p.jump,p.vy],
    ['sport',own.color,1.4,own.damage,false,null,65.5,0,0])
  assert.notEqual(p.damage,own.damage)
  assert.ok(!p.traffic.parked.includes(own))
  assert.equal(nearestVehicle(p),null)
})
test('a slow service bus can be boarded and taken out of every traffic list, and the previous car stays parked',()=>{
  const own=make('truck',-12),p=person(own),bus=make('bus',3,0)
  Object.assign(bus,{speed:1.0,route:'228',destination:'도웅리1구',wheel:3.2,damage:[0,1,.25,-.1]})
  p.x=5.2;p.z=-2.3;p.traffic.buses.push(bus);p.traffic.near.push(bus,bus)
  assert.equal(nearestVehicle(p),bus)
  assert.ok(boardVehicle(p,bus))
  assert.deepEqual([p.route,p.destination,p.wheel,p.damage,p.speed,p.steer,p.x,p.z],
    ['228','도웅리1구',3.2,bus.damage,0,0,3,0])
  assert.ok(!p.traffic.buses.includes(bus)&&!p.traffic.near.includes(bus))
  assert.ok(p.traffic.parked.includes(own)&&p.traffic.userParked.includes(own))
  assert.equal(boardVehicle(p,bus),false)
})
test('driving, impact, remote and despawned vehicles cannot be taken',()=>{
  const own=make('sport',-20),p=person(own),other=make('compact')
  p.x=1.82;p.z=0
  p.traffic.near.push(other);p.traffic.cars.push(other)
  other.speed=7;assert.equal(nearestVehicle(p),null)
  other.speed=0;other.impact={};assert.equal(boardVehicle(p,other),false)
  other.impact=null;p.impact={};assert.equal(nearestVehicle(p),null)
  p.impact=null;p.x=20;assert.equal(boardVehicle(p,other),false)
  p.x=1.82;p.traffic.cars=[];assert.equal(boardVehicle(p,other),false)
  assert.equal(p.car,own)
})
test('swapped vehicles survive traffic parking refreshes while the remembered collection stays bounded',()=>{
  const t=new Traffic(world)
  const own=make('sport',1130,342),p=person(own);p.traffic=t
  let previous=own
  for(let i=0;i<12;i++){
    const next=make('compact',1130+4*i,343)
    p.walking=true;p.car=previous;p.x=next.x+1.82;p.z=next.z
    t.parked.push(next)
    assert.ok(boardVehicle(p,next))
    previous={...next}
  }
  const remembered=t.userParked.slice()
  assert.ok(remembered.length>0&&remembered.length<=8)
  t.reset({x:p.x,z:p.z,type:p.type,heading:0})
  assert.ok(remembered.every(v=>t.parked.includes(v)))
  assert.equal(t.parked.filter(v=>remembered.includes(v)).length,remembered.length)
})

test('door access respects the viaduct level and boarding preserves deck altitude',()=>{
  const car=make('rexton'),p=person(car)
  car.lift=8.2
  assert.equal(nearestVehicle(p),null)
  assert.equal(boardVehicle(p,car),false)
  p.lift=8.2
  assert.equal(nearestVehicle(p),car)
  assert.ok(boardVehicle(p,car))
  assert.equal(p.lift,8.2)
  assert.equal(p.y,73.7)
})
