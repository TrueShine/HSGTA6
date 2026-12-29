import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver,SPAWN} from '../public/src/driver.js'
import {park,parkPoint,parkLocal,parkEntry,parkStart,parkPlace,stuntLanes,onPark} from '../public/src/stunt-park.js'
import {activeLane,canStunt,startTrick} from '../public/src/stunt-drive.js'
import {parkLane,ParkRecords} from '../public/src/stunt-panel.js'
import {practiceStart} from '../public/src/practice.js'
import {fieldPlaces} from '../public/src/airfield.js'
import {tunePart} from '../public/src/tuning.js'
import {distance} from '../public/src/math.js'
import {staggerSpawn} from '../public/src/lobby.js'

const [jump,roll,bridge]=stuntLanes,gas={forward:1,turn:0}
function runner(lane,type='sport',spot=parkStart(lane)){
  const events=[]
  const p=new Driver(world,null,(event,text)=>events.push({event,text}))
  p.type=type;p.teleport(spot)
  return {p,events}
}
function run({p},controls=()=>gas,dt=1/60){
  let peak=0,roll=0,pitch=0,maxDrop=0
  for(let i=0;i<18/dt&&!p.parkResult;i++){
    const before=p.y
    p.update(controls(p),dt,p.heading)
    assert.ok(p.y>=world.height(p.x,p.z)-1e-4)
    peak=Math.max(peak,p.lift);maxDrop=Math.max(maxDrop,before-p.y)
    if(p.flight?.air){
      roll=Math.max(Math.abs(p.roll),roll)
      pitch=Math.max(Math.abs(p.pitch),pitch)
    }
  }
  assert.ok(p.parkResult,'stunt ended')
  assert.equal(p.lift,0);assert.equal(p.flight,null)
  assert.equal(p.hitAt(p.x,p.z,p.heading),'')
  return {...p.parkResult,...parkLocal(p.x,p.z),peak,roll,pitch,maxDrop}
}

test('the three launch lines are on clear pavement and reachable from town, the riverside track and airfield',()=>{
  assert.equal(world.park.streetGate.s.index,347)
  for(const lane of stuntLanes){
    const {p}=runner(lane)
    assert.ok(onPark(p.x,p.z));assert.equal(activeLane(p),lane)
    assert.equal(p.hitAt(p.x,p.z,p.heading),'')
    assert.ok(distance(p.roadSpot(parkStart(lane),p.heading,true),p)<.01)
    for(const start of [SPAWN,practiceStart,fieldPlaces[0]]){
      for(const [a,b] of [[start,parkStart(lane)],[parkStart(lane),start]]){
        const route=world.route(a,b)
        assert.ok(route.length>2)
        assert.ok(distance(route[0],a)<10&&distance(route.at(-1),b)<10)
        assert.ok(route.some(pt=>distance(pt,parkEntry[0])<2))
      }
    }
  }
  assert.ok(distance(parkPlace,parkStart())<.01)
  assert.equal(canStunt('tank'),false)
  assert.equal(canStunt('bus'),false)
  assert.equal(canStunt('bike'),true)
})
test('same start, real throttle and suspension produce repeatable launches without an automatic trick',()=>{
  for(const lane of [jump,roll])for(const dt of [1/60,1/120]){
    const car=runner(lane)
    const result=run(car,()=>gas,dt)
    assert.ok(result.peak>10&&result.peak<13)
    assert.ok(result.maxDrop<.31)
    assert.equal(result.gates,1)
    assert.equal(result.turns,0)
    assert.ok(result.pitch<.6&&result.roll<.3)
    assert.ok(Math.abs(result.t-lane.target)<6)
    assert.ok(result.score>570&&result.score<=800)
    assert.deepEqual(car.events.map(e=>e.event),['liftoff','waypoint','stuntDone'])
  }
})
test('Q flips end before touchdown, award 200 per turn and cannot be repeated by holding one command',()=>{
  const plain=run(runner(jump))
  let pressed=false
  const trick=run(runner(jump),p=>{
    if(p.flight?.air&&!pressed){startTrick(p);startTrick(p);pressed=true}
    return gas
  })
  assert.equal(trick.turns,1)
  assert.ok(trick.pitch>5.9&&trick.roll<.2)
  assert.equal(trick.score,plain.score+200)
  assert.equal(trick.t,plain.t)
  const late=run(runner(jump),p=>{
    if(p.flight?.air&&p.flight.toGround-p.flight.time<.8)startTrick(p)
    return gas
  })
  assert.equal(late.turns,0)
  const twice=run(runner(jump),p=>{if(p.flight?.air)startTrick(p);return gas})
  assert.equal(twice.turns,2)
  assert.equal(twice.score,plain.score+400)
})
test('a barrel roll responds to either stick direction and is not repeated while the stick is held',()=>{
  for(const dir of [-1,1]){
    let most=0
    const result=run(runner(roll),p=>{
      if(!p.flight?.air)return gas
      most=Math.max(most,-dir*p.roll)
      return {forward:1,turn:dir}
    })
    assert.ok(most>6&&result.pitch<.6)
    assert.equal(result.turns,1)
    assert.equal(result.gates,1)
    assert.ok(result.score>800)
  }
})
test('launch speed, engine upgrade and braking in the air all change landing distance',()=>{
  const normal=run(runner(jump))
  const car=runner(jump)
  car.p.tune=tunePart(0,'engine',3)
  const fast=run(car)
  const short=run(runner(jump),p=>p.flight?.air?{forward:0,turn:0,footBrake:true}:gas)
  assert.ok(fast.t-normal.t>18)
  assert.ok(normal.t-short.t>15)
  assert.ok(fast.score<normal.score)
  for(const model of ['morning','m4','roadster','bike']){
    const result=run(runner(roll,model))
    assert.ok(result.peak>7&&result.gates===1)
  }
})
test('bridge accepts both approaches and scores all three gates in travel order',()=>{
  for(const direction of [1,-1]){
    const spot={...parkStart(bridge),...parkPoint(-direction*112,bridge.e),heading:park.heading+(direction<0?Math.PI:0)}
    const car=runner(bridge,'sport',spot)
    const result=run(car)
    assert.equal(result.gates,3)
    assert.equal(result.score,1000)
    assert.ok(result.peak>5.7&&result.peak<6)
    assert.ok(result.maxDrop<.2)
    assert.equal(car.events.filter(e=>e.event==='waypoint').length,3)
  }
})
test('slow edge drops clear supports, never award points and retry fully resets the flight',()=>{
  for(const [lane,level,when] of [[jump,.36,.15],[roll,.36,.27],[bridge,.36,0]]){
    for(const side of [-1,1]){
      const spot={...parkStart(lane),...parkPoint(lane.rampStart-4,lane.e)}
      const car=runner(lane,'sport',spot)
      car.p.speed=lane===bridge?4:0
      const result=run(car,p=>({forward:level,turn:p.flight&&p.flight.time>when?side:0}))
      assert.equal(result.score,0)
      assert.equal(result.detail,'코스 이탈')
      assert.equal(car.events.at(-1).event,'stuntMiss')
      car.p.teleport(parkStart(lane))
      assert.equal(car.p.parkResult,null);assert.equal(car.p.speed,0)
      assert.equal(activeLane(car.p),lane)
    }
  }
})
test('braking holds on the slope, reversing off the approach cancels the attempt and a raised lip blocks entry from behind',()=>{
  const {p}=runner(jump,'sport',{...parkStart(jump),...parkPoint(-46,jump.e)})
  for(let i=0;i<220&&p.lift<1;i++)p.update(gas,1/60,p.heading)
  assert.equal(p.flight.mode,'park')
  for(let i=0;i<100;i++)p.update({forward:0,turn:0,footBrake:true},1/60,p.heading)
  assert.equal(p.speed,0);assert.ok(p.lift>.8)
  for(let i=0;i<240&&p.flight;i++)p.update({forward:-1,turn:0},1/60,p.heading)
  assert.equal(p.flight,null)
  assert.equal(p.parkResult,null)
  const behind=parkPoint(jump.lip+1,jump.e)
  assert.equal(p.hitAt(behind.x,behind.z,p.heading+Math.PI,0),'building')
})
test('a joining player staggers on their lane, and courses do not take over missions or pedestrian controls',()=>{
  const {p}=runner(roll),peer={...parkStart(roll),type:'sport',y:p.y,ready:true,name:'A'}
  const online={names:['A','B'],name:'B',peers:new Map([['A',peer]])}
  assert.equal(staggerSpawn(p,online),true)
  assert.ok(distance(p,peer)>5)
  assert.ok(Math.abs(parkLocal(p.x,p.z).e-roll.e)<.05)
  assert.equal(parkLane({player:p}),roll)
  assert.equal(parkLane({player:p,games:{mode:'tag'}}),null)
  assert.equal(parkLane({player:p,journey:{target:SPAWN}}),null)
  p.walking=true;assert.equal(activeLane(p),null)
  p.walking=false;p.teleport(SPAWN);assert.equal(activeLane(p),null)
})
test('best scores are separate per lane and survive storage failures without invalid data',()=>{
  let saved='[200,1201,-1]'
  const store={getItem(){return saved},setItem(key,data){saved=data}}
  const scores=new ParkRecords(store)
  assert.deepEqual(scores.scores,[200,0,0])
  assert.equal(scores.submit(jump,100),false)
  assert.equal(scores.submit(bridge,1001),false)
  assert.equal(scores.submit(jump,800.5),false)
  assert.equal(scores.submit(roll,700),true)
  assert.equal(scores.submit(bridge,1000),true)
  assert.deepEqual(new ParkRecords(store).scores,[200,700,1000])
  const broken=new ParkRecords({getItem(){throw Error()},setItem(){throw Error()}})
  assert.equal(broken.submit(jump,700),true)
  assert.deepEqual(broken.scores,[700,0,0])
})
