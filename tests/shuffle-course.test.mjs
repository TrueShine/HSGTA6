import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {Driver} from '../public/src/driver.js'
import {specs} from '../public/src/actors.js'
import {shuffleGrid,shuffleGates,shuffleCars,shuffleRespawn,atShuffleGate} from '../public/src/shuffle-course.js'

test('the race visits eight connected streets and the draw changes chassis at every gate',()=>{
  const available=new Set(),first=new Set(),required=['morning','aventador','revuelto','bus','tank','bike']
  for(let i=0;i<400;i++){
    const seed=Math.imul(i,2654435761)>>>0,cars=shuffleCars(seed)
    assert.deepEqual(cars,shuffleCars(seed))
    assert.equal(cars.length,shuffleGates.length)
    assert.equal(new Set(cars).size,cars.length)
    cars.forEach(id=>available.add(id));first.add(cars[0])
  }
  for(const id of required){assert.ok(available.has(id));assert.ok(first.has(id))}
  let total=0
  for(const [step,gate] of shuffleGates.entries()){
    const from=step?shuffleGates[step-1]:shuffleGrid(0)
    const path=w.route(from,gate)
    assert.ok(path.length>=2,gate.name)
    const length=path.slice(1).reduce((v,q,i)=>v+Math.hypot(q.x-path[i].x,q.z-path[i].z),0)
    assert.ok(length>100&&length<650,gate.name+' '+length);total+=length
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i]
      const q=w.nearest((a.x+b.x)/2,(a.z+b.z)/2,10,s=>s.kind>=2&&s.width>=4.8)
      assert.ok(q,gate.name+' disconnected from a drivable main street')
    }
  }
  assert.ok(total>2200&&total<2550,'distance of the complete course')
  const driver=new Driver(w,null)
  for(let step=0;step<=shuffleGates.length;step++){
    const slots=Array.from({length:10},(_,i)=>shuffleRespawn(step,i))
    for(const [i,p] of slots.entries()){
      if(step===0)assert.deepEqual(shuffleGrid(i),p)
      assert.ok(w.inside(p.x,p.z)&&Math.abs(w.height(p.x,p.z)-p.y)<3.5)
      const road=w.nearest(p.x,p.z,20,s=>s.kind>=2&&s.width>=6&&Math.abs(Math.cos(s.angle-p.heading))>.8)
      assert.ok(road&&road.d<road.s.width*.5-1.2,step+' '+i)
      for(const type of available){
        assert.ok(Object.hasOwn(specs,type))
        driver.type=type
        assert.equal(driver.hitAt(p.x,p.z,p.heading,0),'',step+' '+i+' '+type)
      }
      assert.ok(slots.slice(i+1).every(q=>Math.hypot(p.x-q.x,p.z-q.z)>3.4))
    }
  }
})

test('a ground vehicle can cross a gate between samples, with either heading',()=>{
  const gate=shuffleGates[0],p={...gate,type:'bike',life:3,heading:gate.heading+Math.PI}
  assert.equal(atShuffleGate(p,0),true)
  assert.equal(atShuffleGate({...p,z:p.z-21},0,{...p,z:p.z+22}),true)
  for(const extra of [{walking:true},{lift:4},{rooftop:true},{roof:{}},{flight:'stunt'},
    {riding:'other'},{fall:{}},{wreck:{}},{explosion:0},{solid:false},{y:p.y+5}]){
    assert.equal(atShuffleGate({...p,...extra},0),false,Object.keys(extra)[0])
  }
  assert.equal(atShuffleGate({...p,z:p.z-22},0,{...p,z:p.z+22,life:2}),false)
  assert.equal(atShuffleGate(p,0,{...p,z:p.z+180}),false)
  assert.equal(atShuffleGate(p,0,{...p,walking:true}),false)
  assert.equal(atShuffleGate(p,1),false)
  assert.equal(atShuffleGate(p,99),false)
})
