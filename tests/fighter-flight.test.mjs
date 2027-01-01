import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {Driver,Camera,SPAWN,collisions} from '../public/src/driver.js'
import {specs,paintOptions,randomPaint} from '../public/src/actors.js'
import {Traffic} from '../public/src/traffic.js'
import {distance} from '../public/src/math.js'
import {jetfield,jetPlace,jetPoint,jetSpawn,jetLanes,jetStructures,linedUp,onJetfield} from '../public/src/jetfield.js'
import {fieldPlaces} from '../public/src/airfield.js'
import {FlightPractice} from '../public/src/flight-practice.js'
import {airStart,takeoffSpeed,toggleFlight,fighterWingHit} from '../public/src/flight.js'
import {Lobby,staggerSpawn} from '../public/src/lobby.js'
import {onlineNames} from '../public/src/online.js'
import {readMessage} from '../worker/protocol.js'

const near=(a,b,eps=.001)=>assert.ok(Math.abs(a-b)<eps,a+' versus '+b)
function pilot(){
  const p=new Driver(w,null)
  p.change('fighter',jetPlace.color)
  return p
}
function step(p,frames,input={}){
  for(let i=0;i<frames;i++)p.update({forward:0,turn:0,...input},1/60,p.heading)
}
test('northwest jet runway, apron, hillside road and structures share the graded surface',()=>{
  const level=w.height(jetfield.x,jetfield.z)
  assert.ok(jetfield.x< -5000&&jetfield.z< -2300&&level>235)
  assert.equal(airStart('fighter'),jetSpawn)
  assert.equal(w.jetfield.streetGate.s.index,920)
  for(let t=-180;t<=180;t+=3)for(let e=-16;e<=16;e+=4){
    const {x,z}=jetPoint(t,e)
    near(w.height(x,z),level)
    assert.ok(w.inside(x,z)&&onJetfield(x,z)&&w.isPracticePavement(x,z))
    assert.ok(!w.blocked(x,z,1)&&!w.nearest(x,z,22))
  }
  for(const {x,z} of jetStructures){
    assert.ok(w.hitBuilding(x,z,.3))
    near(w.height(x,z),level)
  }
  for(const lane of jetLanes)for(let i=1;i<lane.points.length;i++){
    const [x,z]=lane.points[i-1],[u,v]=lane.points[i]
    const count=Math.ceil(Math.hypot(u-x,v-z))
    let last=w.height(x,z)
    for(let j=0;j<=count;j++){
      const a=x+(u-x)*j/count,b=z+(v-z)*j/count
      assert.ok(onJetfield(a,b)&&w.isPracticePavement(a,b,0))
      assert.equal(w.blocked(a,b,1.35),'')
      const h=w.height(a,b)
      assert.ok(Math.abs(h-last)<.05,lane.name+' grade')
      last=h
    }
  }
  for(const other of [SPAWN,fieldPlaces[0]])for(const [a,b] of [[other,jetPlace],[jetPlace,other]]){
    const route=w.route(a,b)
    assert.ok(route.length>2&&distance(route[0],a)<8&&distance(route.at(-1),b)<8)
  }
})
test('an arriving driver can board the parked jet, exit by the cockpit and board again without a duplicate',()=>{
  const traffic=new Traffic(w),p=new Driver(w,traffic)
  p.teleport({...jetPlace,...jetPoint(-145,8.5)})
  const parked=()=>traffic.parked.filter(car=>car.type==='fighter')
  assert.equal(parked().length,1)
  assert.equal(traffic.parked.filter(car=>['plane','tank','helicopter'].includes(car.type)).length,0)
  p.interact();assert.ok(p.walking)
  for(let i=0;i<125;i++)p.update({turn:-1,forward:0},1/60,jetfield.heading)
  assert.equal(p.nearCar(),parked()[0])
  p.interact()
  assert.equal(p.type,'fighter');assert.equal(p.trainingBase,jetPlace)
  assert.equal(p.color,jetPlace.color)
  assert.ok(traffic.userParked.some(c=>c.type==='sport'))
  traffic.syncExhibits(p)
  assert.equal(parked().length,0)
  p.interact()
  assert.ok(p.walking&&p.car.type==='fighter'&&distance(p,jetPoint(-145,-2.38))<.3)
  traffic.syncExhibits(p);assert.equal(parked().length,0)
  p.interact();assert.ok(!p.walking)
  assert.equal(p.nearCar(),null)
  assert.equal(randomPaint('fighter',0),jetPlace.color)
  const [colors,names]=paintOptions('fighter')
  assert.equal(colors.length,names.length)
  assert.ok(colors.length>=6)
})
test('both wing tips stop at the hangar, including at low altitude and while banked',()=>{
  const p=pilot(),level=w.height(p.x,p.z)
  for(const turn of [0,Math.PI]){
    const heading=jetfield.heading+turn
    const clear=jetPoint(-115,46),overlap=jetPoint(-115,48.75)
    assert.equal(p.hitAt(clear.x,clear.z,heading,0),'')
    assert.equal(p.hitAt(overlap.x,overlap.z,heading,0),'building')
    const fly={type:'fighter',...overlap,heading,pitch:0,roll:0,y:level+10,flight:{}}
    assert.equal(fighterWingHit(w,fly),null)
    assert.ok(fighterWingHit(w,{...fly,y:level+4}))
    assert.ok(fighterWingHit(w,{...fly,roll:turn?.38:-.38}))
    assert.equal(fighterWingHit(w,{...fly,roll:turn?-.38:.38}),null)
  }
})
test('takeoff assist requires a clear direction, honors brake, cancel and disembarking, and never lifts vertically',()=>{
  const p=pilot()
  assert.ok(linedUp(p))
  toggleFlight(p)
  assert.ok(!p.flight&&p.takeoffRoll)
  step(p,45)
  assert.ok(p.speed>8&&p.speed<20&&!p.flight)
  step(p,90,{footBrake:true})
  assert.ok(!p.takeoffRoll&&p.speed===0&&!p.flight)
  toggleFlight(p);toggleFlight(p)
  step(p,90)
  assert.ok(!p.takeoffRoll&&p.speed===0&&!p.flight)
  toggleFlight(p);p.interact();step(p,1)
  assert.ok(!p.takeoffRoll&&p.walking)
  p.interact();step(p,6);assert.equal(p.speed,0)
  for(const pose of [{heading:jetfield.heading+Math.PI/2},jetPoint(152,0),jetPoint(-130,27)]){
    p.teleport({...jetSpawn,...pose})
    toggleFlight(p);step(p,45)
    assert.ok(!p.flight&&!p.takeoffRoll&&!p.speed)
  }
  p.teleport({...jetSpawn,...jetPoint(145,0),heading:jetfield.heading+Math.PI})
  toggleFlight(p);step(p,190)
  assert.ok(p.flight&&p.lift>0)
})
for(const [label,forward] of [['button',0],['partial joystick',.53],['keyboard',1]]){
  test('fighter clears all five ridge gates with '+label+' and retains full flight control',()=>{
    const p=pilot(),school=new FlightPractice(w),camera=new Camera(w,p)
    school.update(p,0)
    if(!forward)toggleFlight(p)
    let last=0
    for(let i=0;!school.complete&&i<2100;i++){
      step(p,1,{forward})
      if(!p.flight)assert.ok(p.speed<takeoffSpeed('fighter')&&p.lift===0)
      else if(last===0){
        assert.ok(p.speed>=36&&p.speed<37&&distance(p,jetPlace)<125)
        assert.ok(!p.takeoffRoll)
        p.interact();assert.ok(!p.walking)
      }else if(last>5)assert.ok(p.lift>4.7)
      last=p.flight?.time??0
      if(i%4===0)school.update(p,4/60)
    }
    assert.ok(p.flight&&school.complete&&school.hits===5&&school.elapsed>12)
    if(forward===1)near(p.speed,132)
    const heading=p.heading,alt=p.flight.target
    step(p,58,{forward:1,sprint:true,turn:1})
    assert.ok(p.heading>heading+.23&&p.roll<-.4&&p.flight.target>alt+40)
    for(const aspect of [.46,1.6,2.17])for(const mode of [0,1,2,3]){
      camera.mode=mode;camera.snap(p);camera.update(p,1/60,aspect)
      assert.ok([...camera.eye,...camera.target,camera.fov].every(Number.isFinite))
      if(mode===3)assert.ok(camera.seat)
    }
    step(p,80,{forward:0,brake:true,footBrake:true})
    assert.ok(p.speed>0&&p.speed<110&&p.flight.target<alt)
    p.reset();school.update(p,1/60)
    assert.ok(!p.flight&&!p.speed&&school.hits===0&&distance(p,jetPlace)===0)
  })
}
test('landing can be cancelled, then completed on the runway with a safe roll to a stop',()=>{
  const p=pilot()
  toggleFlight(p);step(p,235)
  assert.ok(p.flight&&p.lift>15)
  toggleFlight(p);assert.equal(p.flight.mode,'landing')
  toggleFlight(p);assert.equal(p.flight.mode,'cruise')
  toggleFlight(p)
  for(let i=0;i<720&&p.flight;i++)step(p,1)
  assert.ok(!p.flight&&p.lift===0&&p.speed>15&&p.speed<=22)
  step(p,115,{footBrake:true})
  assert.ok(!p.speed&&onJetfield(p.x,p.z)&&!p.wreck)
  p.interact();assert.ok(p.walking)
  p.interact();assert.ok(!p.walking)
  p.reset()
  assert.equal(distance(p,jetSpawn),0)
})
test('ten online jets have separate positions with space to launch and a valid flight packet',()=>{
  const peers=new Map()
  for(const name of onlineNames){
    const p=pilot()
    assert.equal(staggerSpawn(p,{name,names:onlineNames,peers}),!!peers.size)
    assert.ok(linedUp(p)&&p.trainingBase===jetPlace)
    for(const other of peers.values())assert.ok(!collisions(p,other,.3)&&distance(p,other)>specs.fighter.length+1)
    peers.set(name,{...p,name,ready:true})
    toggleFlight(p);step(p,660,{forward:1})
    const {x,y,z,heading,lift,pitch,roll,type,color,speed}=p
    const state={x,y,z,heading,lift,pitch,roll,type,color,speed,flight:p.flight.mode}
    const packet=readMessage(JSON.stringify({op:'state',state}))
    assert.equal(packet.state.type,'fighter')
    assert.ok(packet.state.speed>130&&packet.state.lift>4&&packet.state.flight==='cruise')
  }
  assert.equal(peers.size,10)
})


test('a returning pilot yields the runway to an existing jet even when the peer pose arrives late',()=>{
  const p=pilot(),cam=new Camera(w,p)
  const online={name:onlineNames[0],id:'first',names:onlineNames,peers:new Map(),update(){}}
  const lobby=Object.assign(Object.create(Lobby.prototype),{online,game:{cam,ui:{}},lastId:online.id})
  const other={...pilot(),name:onlineNames[2],ready:true}
  lobby.arrive(p)
  assert.equal(distance(p,other),0)
  online.peers.set('waiting',other)
  lobby.update(p,1/60)
  assert.ok(linedUp(p)&&distance(p,other)>16.45&&!collisions(p,other))
  p.reset()
  lobby.arrive(p)
  assert.ok(linedUp(p)&&distance(p,other)>16.45)
  // With both pilots entering at once, the earlier room slot has priority.
  lobby.lastId=''
  p.reset();lobby.arrive(p);lobby.update(p,1/60)
  assert.equal(distance(p,jetSpawn),0)
})
