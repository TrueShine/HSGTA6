import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver, SPAWN, collisions} from '../public/src/driver.js'
import {Journey} from '../public/src/journey.js'
import {World} from '../public/src/world.js'
import {busPath} from '../public/src/traffic.js'
import {distance, closestSegment} from '../public/src/math.js'

const paths=world.data.lines.map(line=>busPath(world,line))
const idle={forward:0,turn:0,sprint:false,brake:false}
const position=p=>({x:p.x,z:p.z,heading:p.heading})
const tick=(p,input,frames,yaw=p.heading)=>{for(let i=0;i<frames;i++)p.update({...idle,...input},1/60,yaw)}
const lengthOf=path=>path.slice(1).reduce((n,p,i)=>n+distance(p,path[i]),0)

function session(t){
  // Keep progress isolated from the machine running the tests.
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const items=new Map()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>items.get(key)??null,setItem:(key,value)=>items.set(key,value),
  }})
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  })
  const traffic={paths,near:[],parked:[],reset(){}}
  const events=[]
  const emit=(...args)=>events.push(args)
  const driver=new Driver(world,traffic,emit)
  return {driver,traffic,events,journey:new Journey(world,driver,traffic,emit)}
}

test('navigation follows one-way lanes forward and takes the legal loop to return',()=>{
  const data={origin:[0,0],scale:[1,1],boundary:[-20,-20,520,-20,520,520,-20,520],
    roads:[
      ['일방로',3,7,1,1,[0,0,100,0]],['도는길',2,7,1,1,[100,0,100,100,0,100,0,0]],
      ['독립도로',1,5,1,0,[400,400,410,400]],
    ],rivers:[],rail:[],land:[],buildings:[],points:[],stops:{},lines:[]}
  const w=new World(data,{width:3,height:3,west:0,north:0,stepDegrees:1},new Int16Array(9).buffer)
  const a={x:20,z:0},b={x:80,z:0}
  assert.equal(lengthOf(w.route(a,b)),60)
  assert.equal(lengthOf(w.route(b,a)),340)
  assert.ok(w.route(b,a).some(p=>p.z===100))
  assert.equal(w.navPoint(405,400,10),null,'isolated lane cannot become a destination')
})

test('all map destinations give guidance without moving the player, and explicit travel lands clear',t=>{
  const {journey:j,driver:p}=session(t)
  assert.ok(j.places.length>=13)
  for(const place of j.places){
    const old=position(p)
    j.goTo(place)
    assert.deepEqual(position(p),old)
    assert.equal(j.target,place)
    assert.ok(j.route.length>=2,place.name)
    assert.ok(distance(j.route.at(-1),place)<1.5,place.name)
    assert.ok(Number.isFinite(j.remaining))
    for(const type of ['sport','sedan','compact','suv','truck','bus']){
      p.type=type
      j.travel(place)
      assert.ok(distance(p,place)<3,place.name+' '+type)
      assert.ok(world.inside(p.x,p.z))
      assert.equal(p.hitAt(p.x,p.z,p.heading),'',place.name+' '+type)
      assert.equal(j.target,null)
      assert.equal(j.active,null)
    }
  }
})

test('each real mission leg stays on the connected road network inside Hwasun-eup',t=>{
  const {journey:j,driver:p}=session(t)
  let metres=0
  for(const mission of j.missions){
    j.start(mission.id)
    assert.equal(p.hitAt(p.x,p.z,p.heading),'',mission.id+' starting footprint')
    let prev=p
    for(const target of mission.targets){
      const route=world.route(prev,target),description=mission.id+' / '+target.name
      assert.ok(route.length>=2,description)
      assert.ok(distance(route.at(-1),target)<8,description+' road stop')
      for(let n=1;n<route.length;n++){
        const a=route[n-1],b=route[n],d=distance(a,b)
        for(let step=0;step<d;step+=4){
          const x=a.x+(b.x-a.x)*step/d,z=a.z+(b.z-a.z)*step/d
          assert.equal(world.blocked(x,z,.40),'',description+' at '+x+', '+z)
        }
        metres+=d
      }
      prev=target
    }
  }
  assert.ok(metres>15000)
})

test('all six missions advance through their own targets, respect arrival conditions and save records',t=>{
  const {journey:j,driver:p,traffic,events}=session(t)
  assert.deepEqual(new Set(j.missions.map(m=>m.id)),new Set(['practice','sprint','bus','parcel','night','hill']))
  for(const mission of j.missions){
    j.start(mission.id)
    assert.equal(j.active,mission)
    assert.equal(j.target,mission.targets[0])
    if(mission.vehicle)assert.equal(p.type,mission.vehicle)
    for(const [i,goal] of mission.targets.entries()){
      // Position the simulation at each real stop to exercise the mission state;
      // the separate road test checks the physical path connecting those stops.
      p.x=goal.x;p.z=goal.z;p.speed=0
      if(mission.stop){
        p.speed=3;j.update(.3);assert.equal(j.wait,0)
        p.speed=0;j.update(.4);assert.ok(j.wait>0)
        p.x+=35;j.update(.2);assert.equal(j.wait,0,'leaving the stop restarts the dwell')
        p.x=goal.x;p.walking=true;j.update(.2);assert.equal(j.step,i);assert.equal(j.wait,0)
        p.walking=false
        const type=p.type;p.type='sport';j.update(.2);assert.equal(j.wait,0);p.type=type
        j.update(mission.stop-.05);assert.equal(j.target,goal)
        j.update(.06)
      }else{
        if(mission.walkFinish && i===mission.targets.length-1){
          j.update(.1);assert.equal(j.target,goal,'the night tour ends on foot')
          p.interact();assert.equal(p.walking,true)
        }
        j.update(.1)
      }
      if(i+1<mission.targets.length)assert.equal(j.target,mission.targets[i+1])
    }
    assert.equal(j.active,null);assert.equal(j.target,null)
    assert.equal(j.result.mission,mission);assert.equal(j.result.best,true)
    assert.equal(j.records[mission.id],j.result.time)
  }
  const restored=new Journey(world,p,traffic)
  assert.deepEqual(restored.records,j.records)
  assert.equal(events.filter(([type])=>type==='finish').length,j.missions.length)
})

test('free navigation clears upon arrival and records a visited location only once',t=>{
  const {journey:j,driver:p,events}=session(t)
  const destination=j.places.find(place=>place.id==='station')
  j.goTo(destination)
  p.x=destination.x;p.z=destination.z
  j.update(.6);j.update(.6)
  assert.equal(j.target,null);assert.deepEqual(j.route,[])
  assert.ok(j.visited.has(destination.id))
  assert.equal(events.filter(([type])=>type==='arrive').length,1)
})

test('starting street supports acceleration, braking, reverse and vehicle-to-vehicle contact',t=>{
  const {driver:p,traffic,events}=session(t)
  const start=position(p)
  tick(p,{forward:1},90)
  assert.ok(p.speed>8);assert.ok(start.z-p.z>6)
  tick(p,{brake:true},90)
  assert.equal(p.speed,0)
  tick(p,{forward:-1},40)
  assert.ok(p.speed<0)
  p.teleport(SPAWN)
  const obstacle={type:'sedan',x:p.x,z:p.z-9,heading:p.heading,speed:0}
  traffic.parked.push(obstacle)
  let closest=Infinity
  for(let i=0;i<120;i++){tick(p,{forward:1},1);closest=Math.min(closest,distance(p,obstacle))}
  assert.ok(closest>3.5)
  assert.ok(events.some(([e])=>e==='impact'))
  assert.equal(collisions(p,obstacle,-.13),false)
  assert.equal(collisions({...p,heading:Math.PI/2},{...p,type:'bus'}),true)
  assert.equal(collisions(p,{...p,type:'bus',x:p.x+15}),false)
})

test('exit requires a slow car; walking, sprinting, jumping, returning and swapping work',t=>{
  const {driver:p,traffic}=session(t)
  p.speed=5;p.interact();assert.equal(p.walking,false)
  p.speed=0;p.interact();assert.equal(p.walking,true)
  const parked={...p.car},start=position(p)
  p.leap();tick(p,{},10)
  assert.ok(p.jump>.25)
  const rising=p.vy;p.leap();assert.equal(p.vy,rising,'no double jump')
  tick(p,{},70);assert.equal(p.jump,0);assert.equal(p.vy,0)
  tick(p,{forward:1,sprint:true},85,-Math.PI/2)
  assert.ok(p.speed>4.5);assert.ok(start.x-p.x>4)
  assert.deepEqual(p.car,parked)
  p.interact();assert.equal(p.walking,true,'cannot board from far away')
  p.reset();assert.equal(p.walking,false);assert.ok(distance(p,parked)<.01)
  p.interact();assert.equal(p.walking,true)
  traffic.parked.push({x:p.x+.45,z:p.z,heading:.3,type:'compact',color:'#cc8844'})
  p.interact()
  assert.equal(p.type,'compact');assert.equal(p.walking,false);assert.equal(p.car,null)
  assert.equal(traffic.parked.length,1);assert.equal(traffic.parked[0].type,parked.type)
})

test('town boundary, water and bridges affect physical movement',t=>{
  const {driver:p,events}=session(t)
  const b=world.boundary
  let edge
  for(let i=0;i<b.length;i+=2){
    const j=(i+2)%b.length,dx=b[j]-b[i],dz=b[j+1]-b[i+1],d=Math.hypot(dx,dz)
    if(d<45)continue
    const x=(b[i]+b[j])/2,z=(b[i+1]+b[j+1])/2
    for(const sign of [-1,1]){
      const nx=-sign*dz/d,nz=sign*dx/d
      const inside={x:x-nx*5,z:z-nz*5,heading:Math.atan2(nx,-nz)}
      if(world.blocked(inside.x,inside.z,.6)===''&&world.blocked(x+nx*4,z+nz*4)==='boundary'){
        edge=inside;break
      }
    }
    if(edge)break
  }
  assert.ok(edge)
  p.teleport(edge);p.speed=8
  tick(p,{forward:1},100,p.heading)
  assert.ok(world.inside(p.x,p.z));assert.ok(events.some(([type])=>type==='blocked'))
  assert.ok(world.areas.some(a=>a.type==='lake'&&world.blocked(a.x,a.z)==='water'))
  const crossing=world.segments.find(s=>{
    if(!s.bridge||s.kind<2)return false
    const x=(s.ax+s.bx)/2,z=(s.az+s.bz)/2
    return world.water.at(x,z).some(r=>closestSegment(x,z,r.ax,r.az,r.bx,r.bz).d<r.width*.45)
  })
  assert.ok(crossing)
  assert.equal(world.wet((crossing.ax+crossing.bx)/2,(crossing.az+crossing.bz)/2),false)
})

test('restart and switching missions discard elapsed time, stop dwell and checkpoint index',t=>{
  const {journey:j,driver:p}=session(t)
  j.start('sprint')
  j.update(4)
  p.x=j.target.x;p.z=j.target.z;j.update(.2)
  assert.equal(j.step,1);assert.ok(j.elapsed>4)
  j.start('sprint')
  assert.equal(j.step,0);assert.equal(j.elapsed,0);assert.equal(j.target,j.active.targets[0])
  j.start('bus')
  p.x=j.target.x;p.z=j.target.z;j.update(.7)
  assert.ok(j.wait>0)
  j.start('parcel')
  assert.equal(j.wait,0);assert.equal(j.elapsed,0);assert.equal(j.step,0)
  assert.equal(p.type,'truck')
})

test('guidance re-routes after leaving the previous route without changing the chosen target',t=>{
  const {journey:j,driver:p}=session(t)
  const aim=j.places.find(v=>v.id==='market'),detour=j.places.find(v=>v.id==='station')
  j.goTo(aim)
  const original=j.route
  p.teleport(detour);j.update(.82)
  assert.notEqual(j.route,original);assert.equal(j.target,aim)
  assert.ok(distance(j.route[0],p)<3)
  assert.ok(distance(j.route.at(-1),aim)<3)
  assert.ok(j.remaining>distance(detour,aim)*.95)
})

test('the car cannot enter a real building from a clear approach',t=>{
  const {driver:p,events}=session(t)
  let approach=null
  for(const b of world.buildings){
    if(b.flags||distance(b,SPAWN)>350)continue
    const r=b.ring
    for(let i=0;i<r.length;i+=2){
      const j=(i+2)%r.length,dx=r[j]-r[i],dz=r[j+1]-r[i+1],d=Math.hypot(dx,dz)
      if(d<12)continue
      const x=(r[i]+r[j])/2,z=(r[i+1]+r[j+1])/2
      for(const sign of [1,-1]){
        const nx=sign*dz/d,nz=-sign*dx/d
        const heading=Math.atan2(nx,-nz)
        if(p.hitAt(x-nx*7,z-nz*7,heading)===''&&world.hitBuilding(x+nx,z+nz)===b){
          approach={x:x-nx*7,z:z-nz*7,heading};break
        }
      }
      if(approach)break
    }
    if(approach)break
  }
  assert.ok(approach)
  p.teleport(approach);p.speed=10
  for(let i=0;i<65;i++){
    tick(p,{forward:1},1)
    assert.equal(p.hitAt(p.x,p.z,p.heading),'')
  }
  assert.ok(events.some(([type])=>type==='impact'))
  assert.ok(distance(approach,p)<7)
})
