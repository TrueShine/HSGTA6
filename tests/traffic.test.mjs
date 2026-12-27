import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Traffic, Path, streetPath} from '../public/src/traffic.js'
import {SPAWN, collisions} from '../public/src/driver.js'
import {closestSegment, distance} from '../public/src/math.js'

function roadAt(p) {
  let onRoad=false, legal=false
  for (const s of world.roads.at(p.x,p.z)) {
    if (s.kind<2) continue
    const near=closestSegment(p.x,p.z,s.ax,s.az,s.bx,s.bz)
    if (near.d>s.width/2+.26) continue
    onRoad=true
    const alignment=Math.cos(s.angle-p.heading)
    const signed=-(p.x-near.x)*s.dz+(p.z-near.z)*s.dx
    // Where approaches meet, legal turns may cross the opposite lane.
    if (Math.min(near.t,1-near.t)*s.d<3.3 || Math.abs(alignment)<.8 ||
      (s.one ? alignment>0 : signed*Math.sign(alignment)>=-.35)) legal=true
  }
  return {onRoad,legal}
}

test('all mapped bus routes remain on the carriageway and on the lawful side between junctions',()=>{
  const sim=new Traffic(world)
  let inspected=0,off=0,wrong=0
  for (const path of sim.paths) for(let at=0;at<path.length;at+=1.7) {
    const s=roadAt(path.sample(at));inspected++
    if (!s.onRoad) off++
    else if (!s.legal) wrong++
  }
  assert.ok(inspected>45000)
  assert.deepEqual({off,wrong},{off:0,wrong:0})
})

test('vehicles and sidewalk pedestrians avoid overlapping during six minutes of town-centre traffic',()=>{
  const sim=new Traffic(world),player={...SPAWN,type:'sport',speed:0}
  sim.opening(player)
  let cars=0,people=0,vehiclesSeen=0,peopleSeen=0,stops=0
  for(let i=0;i<3600;i++){
    if (sim.buses.some(b=>b.hold>0&&b.hold<=.1)) stops++
    sim.update(player,.1,i/10)
    if(i%10) continue
    const actors=sim.near.filter(a=>distance(a,player)<170)
    vehiclesSeen+=actors.length;peopleSeen+=sim.people.length
    for(let a=0;a<actors.length;a++)for(let b=0;b<a;b++)
      if(collisions(actors[a],actors[b],-.17))cars++
    for(let a=0;a<sim.people.length;a++)for(let b=0;b<a;b++)
      if(distance(sim.people[a],sim.people[b])<.45)people++
  }
  assert.ok(vehiclesSeen>1200 && peopleSeen>3500 && stops>40)
  assert.deepEqual({cars,people},{cars:0,people:0})
  const gridlocked=sim.buses.filter(v=>distance(v,player)<205&&v.stuck>65)
  assert.equal(gridlocked.length,0,'turn reservations left a permanent queue')
})

test('a bus reaching the edge of its mapped run cannot teleport while visible',()=>{
  const sim=new Traffic(world),b=sim.buses[0],p=b.path.sample(b.path.length-.19)
  Object.assign(b,p,{at:b.path.length-.19,speed:5,next:-1,hold:0})
  const player={x:b.x+35,z:b.z+35,type:'sport',speed:0,heading:0}
  sim.buses=[b];sim.reset(player)
  for(let i=0;i<110;i++){
    const from={x:b.x,z:b.z}
    sim.update(player,.1,i*.1)
    assert.ok(distance(from,b)<2.1,'visible terminal moved '+distance(from,b).toFixed(1)+' metres in one frame')
  }
})

test('traffic approaching a red signal brakes behind the intersection and resumes on green',()=>{
  const signal={x:0,z:0,s:{dx:0,dz:-1,width:9}}
  const sim=new Traffic(world)
  sim.w=Object.assign(Object.create(world),{signals:[signal]})
  const path=new Path([{x:2,z:45},{x:2,z:-80}])
  const v={...path.sample(0),path,at:0,type:'sedan',speed:15,cruise:15,heading:0,wheel:0,stuck:0,hold:0}
  const observer={x:40,z:0,type:'sport',speed:0,heading:0}
  sim.near=[v]
  for(let i=0;i<80;i++)sim.move(v,.1,10,observer,true)
  assert.ok(v.z>4 && v.speed<.3,'red light overshoot '+v.z.toFixed(1)+' m, speed '+v.speed.toFixed(1))
  for(let i=0;i<80;i++)sim.move(v,.1,1,observer,true)
  assert.ok(v.z<0 && v.speed>3)
})

test('perpendicular approaches yield during the other direction’s green phase',()=>{
  const sim=new Traffic(world)
  sim.w=Object.assign(Object.create(world),{signals:[{x:0,z:0,s:{dx:0,dz:-1,width:10}}]})
  const path=new Path([{x:-50,z:2},{x:80,z:2}]),observer={x:28,z:27,type:'sport',heading:0,speed:0}
  const v={...path.sample(0),path,at:0,type:'truck',speed:12,cruise:12,wheel:0,stuck:0,hold:0}
  sim.near=[v]
  for(let i=0;i<90;i++)sim.move(v,.1,2,observer,true)
  assert.ok(v.x < -4 && v.speed<.3, 'cross traffic entered on red')
  for(let i=0;i<70;i++)sim.move(v,.1,11,observer,true)
  assert.ok(v.x>0&&v.speed>3)
})

test('a parked vehicle on a four-lane stretch of Gwangdeok-ro can be passed on a legal lane',()=>{
  const sim=new Traffic(world)
  const path=sim.paths.find(p=>p.route==='217'&&p.destination==='광주')
  const parkedAt=path.project(SPAWN.x,SPAWN.z).pos
  const player={...path.sample(parkedAt),type:'sport',speed:0}
  const v={...path.sample(parkedAt-55),at:parkedAt-55,path,type:'sedan',speed:11,cruise:12,wheel:0,hold:0,stuck:0}
  sim.buses=[];sim.cars=[v];sim.near=[v]
  for(let i=0;i<260;i++) {
    sim.move(v,.1,i/10,player,true)
    assert.ok(!collisions(v,player),'passed through parked player')
    assert.ok(roadAt(v).legal,'passed in an opposing lane')
  }
  assert.ok(v.at>parkedAt+15,'traffic remained queued behind an unobstructed adjacent lane')
})

test('the 1003 yields when its front corner will sweep across the waiting 200 on the turn',()=>{
  const sim=new Traffic(world)
  const bus=(route,destination,at,order,speed)=>{
    const path=sim.paths.find(p=>p.route===route&&p.destination===destination)
    const front=path.sample(at+3.4),rear=path.sample(at-3.4)
    return {...path.sample(at),heading:Math.atan2(front.x-rear.x,rear.z-front.z),
      path,at,type:'bus',order,speed,hold:0,lift:0}
  }
  const turning=bus('1003','세하동',1540.5,1,3.35),waiting=bus('200','천암',2764.5,2,0)
  const turnAt=d=>bus('1003','세하동',turning.at+d,1,3.35)
  assert.ok(!collisions(turnAt(6),waiting,.20)&&!collisions(turnAt(10),waiting,.20))
  assert.ok(collisions(turnAt(9),waiting,.20),'the bus corner enters the reserved clearance')
  turning.others=[waiting];waiting.others=[turning]
  sim.crossingPriorities([turning,waiting],0,SPAWN)
  assert.ok(turning.yieldAt<turning.at+9)
  assert.equal(waiting.yieldAt,Infinity)
})

test('local traffic takes an exit on returning to the same roundabout junction',()=>{
  const ring=world.segments.filter(s=>s.circle&&s.name==='고인돌공원교차로')
  const lap=ring.reduce((total,s)=>total+s.d,0)
  const seg=world.nearest(1127,512,30,s=>ring.includes(s)).s
  const first=seg.a.edges.find(e=>e.s===seg)
  // Equal random scores favour staying on this shallow, same-name curve.
  const path=streetPath(first,()=>.5)
  assert.ok(path.length>lap+25)
  const afterLap=path.sample(lap+25)
  assert.equal(world.nearest(afterLap.x,afterLap.z,6,s=>ring.includes(s)),null)
})

test('crossing buses continue through the central roundabout after their queue forms',()=>{
  const sim=new Traffic(world)
  const observer={x:SPAWN.x+26,z:SPAWN.z,type:'sport',speed:0,heading:0,walking:true}
  sim.opening(observer)
  for(let i=0;i<3600;i++)sim.update(observer,.1,i/10)
  const stuck=sim.buses.filter(v=>distance(v,observer)<205&&v.stuck>65)
  assert.equal(stuck.length,0,'stationary buses at '+stuck.map(v=>[v.route,Math.round(v.x),Math.round(v.z)]).join(' / '))
})

test('traffic retains impacted actors and leaves their transforms and route progress to the physics system',()=>{
  const sim=new Traffic(world),player={...SPAWN,type:'sport',speed:0}
  sim.opening(player)
  const car=sim.cars[0],bus=sim.buses[0],ped=sim.people[0]
  const snapshot=v=>[v.x,v.z,v.heading,v.speed,v.at,v.t,v.phase,v.wheel]
  bus.x=player.x+360;bus.z=player.z+30
  for(const v of [car,bus,ped])v.impact={elapsed:0}
  const before=[car,bus,ped].map(snapshot)
  for(let i=0;i<10;i++)sim.update(player,.1,i/10)
  assert.deepEqual([car,bus,ped].map(snapshot),before)
  assert.ok(sim.cars.includes(car)&&sim.near.includes(car)&&sim.buses.includes(bus)&&sim.near.includes(bus)&&sim.people.includes(ped))
})

test('a vehicle on Hwabo-ro can cross a stationary vehicle directly below on Oseong-ro',async()=>{
  const {Viaducts}=await import('../public/src/viaducts.js')
  const w=Object.create(world)
  w.viaducts=new Viaducts(w)
  const sim=new Traffic(w),x=-693,z=759
  const bridge=w.nearest(x,z,22,s=>s.index===427).s
  const under=w.nearest(x,z,22,s=>s.index===560).s
  const path=new Path([-12,12].map(d=>({x:x+d*bridge.dx,z:z+d*bridge.dz})),false,false)
  const v={...path.sample(8),path,at:8,type:'sedan',speed:4,cruise:5,wheel:0,hold:0,stuck:0}
  v.lift=w.viaducts.surface(v.x,v.z,-1,v.heading)
  const low={x,z,type:'sedan',heading:under.angle,speed:0,lift:w.viaducts.surface(x,z,-1,under.angle)}
  assert.ok(v.lift>7 && low.lift===0)
  sim.buses=[];sim.cars=[v];sim.near=[low];sim.userParked=[]
  for(let i=0;i<18;i++)sim.move(v,.1,i/10,low,true)
  assert.ok(v.at>14 && v.lift>7)
  assert.ok(Math.abs(v.y-w.height(v.x,v.z)-v.lift)<1e-7)
})
