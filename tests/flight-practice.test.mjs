import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver,SPAWN} from '../public/src/driver.js'
import {Traffic} from '../public/src/traffic.js'
import {specs} from '../public/src/actors.js'
import {distance} from '../public/src/math.js'
import {toggleFlight} from '../public/src/flight.js'
import {fieldPoint,fieldPlaces,helipad,onField,runway,trainingLanes} from '../public/src/airfield.js'
import {FlightPractice,crossedHoop} from '../public/src/flight-practice.js'
import {practiceStart} from '../public/src/practice.js'

function training(type){
  const events=[],p=new Driver(world,null,event=>events.push(event))
  p.type=type
  p.teleport(type==='plane'?runway:helipad)
  const school=new FlightPractice(world)
  school.update(p,0)
  return {p,school,events}
}
function frame(p,school,dt,forward){
  for(let left=dt;left>0;left-=1/60)p.update({forward,turn:0},Math.min(left,1/60),p.heading)
  school.update(p,dt)
}

for(const [type,hover] of [['plane',0],['helicopter',0],['helicopter',3]]){
  test(type+' passes all four gates on the real terrain, hover '+hover+' s, and restarts',()=>{
    for(const times of [[1/60],[.09,.021,.042,.011]]){
      const {p,school,events}=training(type)
      if(hover)toggleFlight(p)
      let t=0
      for(let i=0;t<20&&!school.complete;i++){
        const dt=times[i%times.length]
        frame(p,school,dt,t<hover?0:1)
        t+=dt
      }
      assert.equal(school.hits,4)
      assert.ok(p.flight&&school.complete&&school.elapsed>5)
      assert.equal(events.filter(e=>e==='waypoint').length,3)
      assert.equal(events.filter(e=>e==='finishFlight').length,1)
      const done=school.elapsed
      for(let i=0;i<220;i++){
        frame(p,school,1/60,1)
        assert.ok(p.flight.height>4.7,'clears the rising terrain after the final gate')
      }
      assert.equal(school.elapsed,done)
      p.reset();school.update(p,.01)
      assert.ok(school.active&&!school.complete&&!school.hits&&!school.elapsed)
      assert.equal(distance(p,type==='plane'?runway:helipad),0)
    }
  })
}

test('a hoop is a swept aperture, not a proximity or elapsed-time trigger',()=>{
  const {p,school}=training('plane'),g=school.gates[0]
  const point=(t,y=g.y)=>({...fieldPoint(t,0),y})
  assert.ok(crossedHoop(g,point(35),point(65)))
  assert.ok(!crossedHoop(g,point(49),point(49.9)))
  assert.ok(!crossedHoop(g,point(44,g.y+17),point(56,g.y+17)))
  for(let i=0;i<180;i++)frame(p,school,.06,0)
  assert.ok(!p.flight&&!school.hits&&!school.elapsed)
  p.interact();school.update(p,.1)
  assert.ok(!school.active)
  p.teleport(SPAWN);school.update(p,.1)
  assert.ok(!school.active)
})

test('airfield access connects to both the public road network and the river circuit',()=>{
  for(const pad of fieldPlaces){
    assert.ok(onField(pad.x,pad.z))
    for(const from of [SPAWN,practiceStart,runway]){
      for(const [a,b] of [[from,pad],[pad,from]]){
        const path=world.route(a,b)
        assert.ok(path.length>=2)
        assert.ok(distance(path[0],a)<8&&distance(path.at(-1),b)<8)
      }
    }
  }
  for(const lane of trainingLanes)for(let i=1;i<lane.points.length;i++){
    const [x,z]=lane.points[i-1],[u,v]=lane.points[i]
    const count=Math.ceil(Math.hypot(u-x,v-z))
    for(let j=0;j<=count;j++){
      const a=x+(u-x)*j/count,b=z+(v-z)*j/count
      assert.ok(!world.blocked(a,b,1.3),lane.name+' at '+[a,b])
      assert.ok(world.isPracticePavement(a,b,0))
    }
  }
})

test('the training vehicles remain visible on approach and can each be boarded once',()=>{
  const traffic=new Traffic(world),p=new Driver(world,traffic)
  for(const spot of fieldPlaces){
    p.type='sport'
    const point=d=>({x:spot.x+Math.cos(spot.heading)*d,z:spot.z+Math.sin(spot.heading)*d,heading:spot.heading,lift:0})
    p.teleport(point(10))
    const parked=()=>traffic.parked.filter(v=>v.type===spot.vehicle)
    assert.equal(parked().length,1)
    Object.assign(p,point(6));traffic.syncExhibits(p)
    assert.equal(parked().length,1)
    p.interact();assert.ok(p.walking)
    Object.assign(p,point(specs[spot.vehicle].width/2+.48))
    assert.equal(p.nearCar(),parked()[0])
    p.interact();traffic.syncExhibits(p)
    assert.ok(!p.walking&&p.trainingBase===spot)
    assert.equal(parked().length,0)
  }
})
