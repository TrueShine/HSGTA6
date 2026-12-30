import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver,Camera} from '../public/src/driver.js'
import {FairVisit,attractions} from '../public/src/fair-visit.js'
import {fairPlace, onFair} from '../public/src/fair.js'
import {dragonRide,dragonSeat,dragonDistance,dragonHighlight,dragonZones} from '../public/src/dragon.js'
import {look} from '../public/src/math.js'
import {Online} from '../public/src/online.js'
import {readMessage} from '../worker/protocol.js'
import {mountAnimal,dismountAnimal} from '../public/src/mounts.js'
import {court,newBumper,radius} from '../public/src/bumper.js'

const now=1900000000
const keys=['kickflip','ramp','launch','loop','ride-drop','ride-hurricane','ride-slingshot']
function setup(t){
  const nodes=new Map()
  function node(id){
    if(!nodes.has(id))nodes.set(id,{style:{},textContent:'',classList:{toggle(){},remove(){}}})
    return nodes.get(id)
  }
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{value:{getElementById:node},configurable:true})
  t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document})
  const player=new Driver(world,null)
  player.teleport(fairPlace)
  Object.assign(player,{color:'#715858',tune:13,registration:'123가 9876',outfit:3})
  const online={id:'profile',peers:new Map()}
  const game={player,world,cam:new Camera(world,player),online,rides:{},journey:{},games:{mode:''},input:{clear(){}},
    patrol:{reset(){}},sound:{play(){}},ui:{updateControls(){},toast(){},close(){}},paused:false}
  const visit=new FairVisit(game)
  visit.update(now)
  return {p:player,g:game,v:visit,node,online}
}

test('bumper practice waits for a driver, runs indefinitely, reconnects and restores the exact parked car',t=>{
  const {v,p,g,online,node}=setup(t)
  online.id=''
  v.action('ride-bumper')
  assert.equal(p.fair,8);assert.equal(v.bumper.cars.length,4)
  const initial=v.bumper.cars.map(c=>[c.x,c.z])
  assert.match(node('fairPhase').textContent,/WASD/)
  for(let i=0;i<300;i++)v.bumper.drive(.02,{forward:0,turn:0})
  assert.deepEqual(v.bumper.cars.map(c=>[c.x,c.z]),initial)
  for(let i=0;i<260;i++)v.bumper.drive(.02,{forward:1,turn:0})
  assert.ok(v.bumper.hits>=1)
  v.update(now+7200);v.panel()
  assert.match(node('fairLeft').textContent,/충돌 [1-9]/)
  assert.ok(v.action('camera')&&g.cam.mode===3)
  g.paused=true
  v.bumper.drive(.02,{forward:1,turn:-1})
  assert.ok(p.braking&&!p.pedal&&!p.steer)
  online.id='profile';g.paused=false
  v.bumper.drive(.02,{forward:1,turn:-.5})
  assert.equal(v.bumper.cars.length,1)
  const client=new Online(()=>{}),wire=[]
  client.send=w=>{wire.push(w);return true}
  client.broadcast(p,true,20);client.broadcast(p,true,130)
  assert.equal(wire.length,2)
  const state=readMessage(wire[0]).state
  assert.equal(state.pedal,1);assert.equal(state.steer,-.5)
  v.bumper.slot=2;online.id=''
  v.bumper.drive(.02,{forward:0,turn:0})
  assert.deepEqual(v.bumper.cars.map(c=>c.slot),[0,1,2,3])
  assert.ok(v.action('interact')&&v.bumper===null&&p.walking&&!p.fair&&!p.braking)
  assert.ok(v.action('fairCar')&&p.registration==='123가 9876'&&!p.walking&&p.tune===13)
})
test('bumper cameras clear the illuminated rim from every slot, side and corner',t=>{
  const {v,p}=setup(t)
  v.action('ride-bumper')
  const points=Array.from({length:10},(_,i)=>newBumper(i))
  for(const dx of [-1,0,1])for(const dz of [-1,0,1]){
    points.push({x:court.x+dx*(court.halfWidth-radius),z:court.z+dz*(court.halfDepth-radius),heading:0})
  }
  for(const {x,z,heading} of points)for(const aspect of [.46,2.1]){
    Object.assign(p,{x,z,heading})
    for(let k=0;k<24;k++)for(const tilt of [-.65,.65]){
      const {eye,target}=v.bumper.camera(false,aspect,k*Math.PI/12,tilt)
      assert.ok([...eye,...target].every(Number.isFinite))
      assert.ok(eye[1]>p.y+1.35)
      assert.ok(Math.abs(eye[0]-court.x)<court.halfWidth-.27)
      assert.ok(Math.abs(eye[2]-court.z)<court.halfDepth-.27)
    }
  }
})

test('ranch guests can switch species, travel together and see each other dismount',t=>{
  const {p,v}=setup(t),wire=[],client=new Online(()=>{}),other=new Online(()=>{})
  client.send=w=>{wire.push(w);return true}
  const observe=()=>{
    client.broadcast(p,true,wire.length*500)
    const {state}=readMessage(wire.at(-1))
    if(!other.peers.size)other.add({name:'친구',id:'a',state})
    else other.receive({op:'state',id:'a',state})
    other.id='b';other.update(null,0,false)
    return other.peers.get('a')
  }
  assert.ok(v.action('ride-ranch')&&v.atRanch())
  for(const kind of ['pig','cow','horse']){
    assert.ok(mountAnimal(p,kind))
    const guest=observe()
    assert.equal(guest.mount,kind)
    assert.ok(guest.walking&&!guest.solid&&guest.parked&&guest.outfit===3)
  }
  assert.ok(dismountAnimal(p))
  const guest=observe()
  assert.ok(!guest.mount&&guest.solid&&guest.walking)
})
test('all seven timed rides park the car once, switch cameras, disembark and return to the customised car',t=>{
  const {p,g,v,node}=setup(t)
  assert.equal(attractions.length,8)
  for(const [i,ride] of attractions.slice(0,7).entries()){
    assert.ok(v.available()&&v.action(keys[i]));assert.equal(v.active.id,ride.id)
    assert.equal(p.fair,i+1);assert.ok(p.walking);assert.equal(p.car.tune,13)
    assert.equal(node('fairRide').hidden,false);assert.equal(node('fairTickets').hidden,true)
    assert.equal(node('fairName').textContent,ride.name)
    assert.equal(g.cam.mode,i>=3?3:0)
    const start=v.active.start
    v.update(start+ride.duration/2);v.panel()
    assert.ok(p.lift>0&&Number.isFinite(p.y)&&Math.abs(p.lift+world.height(p.x,p.z)-p.y)<.001)
    for(const mode of [0,1]){
      const c=v.camera(.46)
      assert.ok([...c.eye,...c.target].every(Number.isFinite))
      v.drag(16,15)
      const b=v.camera(1.8)
      assert.ok([...b.eye,...b.target].every(Number.isFinite))
      assert.equal(v.action('camera'),true)
      assert.equal(v.pan,0);assert.equal(v.tilt,0)
    }
    if(i>=3){
      assert.match(node('fairLeft').textContent,/km\/h · \d+초/)
      assert.match(node('fairPhase').textContent,/ · \d+ m$/)
      assert.equal(node('fairPhase').hidden,false)
    }else assert.ok(node('fairPhase').hidden)
    v.update(start+ride.duration+.01)
    assert.equal(v.active,null);assert.equal(p.fair,0);assert.equal(p.lift,0)
    assert.ok(onFair(p.x,p.z)&&!world.blocked(p.x,p.z,.28))
    assert.equal(node('fairRide').hidden,true);assert.equal(node('fairCar').hidden,false)
    assert.equal(v.action('fairCar'),true)
    assert.ok(!p.walking&&!p.car&&p.tune===13&&p.color==='#715858'&&p.registration==='123가 9876')
    assert.equal(p.x,fairPlace.x);assert.equal(p.z,fairPlace.z)
  }
})
test('offline shortcuts lead into the full inversion and dragging stays relative to the seat',t=>{
  const {v,node,online,p}=setup(t)
  online.id=''
  for(const zone of dragonZones){
    v.update(now);v.board(dragonRide,zone.id)
    assert.ok(Math.abs(v.active.start-now+dragonHighlight(zone.id))<.001)
    v.drag(54,-27)
    let last,inverted=false
    for(let n=0;n<270;n++){
      v.update(now+n/30);v.panel()
      const c=v.camera(.46),m=look(c.eye,c.target,c.viewUp)
      assert.ok(m.every(Number.isFinite))
      if(last)assert.ok(Math.hypot(m[1]-last[1],m[5]-last[5],m[9]-last[9])<.14)
      if(p.fairUp[1]<-.98){
        assert.ok(m[5]<-.89&&node('fairPhase').textContent.startsWith(zone.label))
        inverted=true
      }
      last=m
    }
    assert.ok(inverted)
    v.exit()
  }
  online.id='guest';v.update(now);v.board(dragonRide,'loop')
  assert.equal(v.active.start,now)
})

test('each dispatch shares elapsed time and distinct real seats through the online protocol',t=>{
  const {v,p,online}=setup(t),wire=[],client=new Online(()=>{})
  client.send=data=>{wire.push(data);return true}
  for(const [i,ride] of attractions.entries()){
    if(!ride.seat)continue
    const other={id:'a',ready:true,outfit:4,walking:true,fair:i+1,fairSlot:0,fairStart:(now-8)*1000}
    online.peers.set('a',other)
    v.update(now);v.board(ride);v.positionGuests()
    assert.equal(v.active.start,now-8)
    assert.equal(p.fairSlot,1)
    for(const [slot,guest] of [other,p].entries()){
      const seat=ride.seat(world,8,slot)
      assert.ok(Math.hypot(guest.x-seat.x,guest.y-seat.y,guest.z-seat.z)<.001)
    }
    client.broadcast(p,true,1000+i*400)
    const {state}=readMessage(wire.at(-1))
    assert.equal(state.fairStart,other.fairStart);assert.equal(state.fair,i+1);assert.equal(state.solid,false)
    const accept=diff=>readMessage(JSON.stringify({op:'state',state:{...state,...diff}}))
    assert.ok(accept({fairSlot:ride.slots-1}))
    for(const bad of [{fairSlot:ride.slots},{fairSlot:-1},{fairStart:undefined},{fairSlot:undefined},{walking:false},{fair:8}])assert.equal(accept(bad),null)
    v.exit();online.peers.clear()
  }
})
test('the six-place capsule refuses a full load and resolves a last-seat tie at the gate',t=>{
  const {v,p,online,g}=setup(t),notices=[]
  g.ui.toast=s=>notices.push(s)
  const board=slot=>online.peers.set('a'+slot,{id:'a'+slot,ready:true,walking:true,fair:7,fairSlot:slot,fairStart:now*1000})
  for(let i=0;i<6;i++)board(i)
  v.update(now);v.action('ride-slingshot')
  assert.ok(!v.active&&!p.walking)
  online.peers.delete('a5');v.update(now+.5);v.action('ride-slingshot')
  assert.equal(p.fairSlot,5);assert.ok(p.walking)
  board(5);v.update(now+1)
  assert.equal(p.fair,0);assert.ok(!v.active&&p.walking&&!world.blocked(p.x,p.z,.3))
  assert.deepEqual(notices,['좌석이 모두 찼어요','좌석이 모두 찼어요'])
  v.update(now+25)
  assert.deepEqual(v.guests,[])
  v.action('ride-slingshot')
  assert.equal(p.fairSlot,0)
  assert.equal(p.fairStart,(now+25)*1000)
})
test('clock correction during an online join preserves the rider’s time and pose',t=>{
  const {v,p,online}=setup(t)
  online.id=''
  v.action('ride-slingshot')
  v.update(now+4.6)
  const seat=[p.x,p.y,p.z]
  online.id='friend'
  for(const clockOffset of [-60000,60000,0]){
    online.clockOffset=clockOffset
    v.update(now+4.6)
    assert.equal(p.fairStart,1000*now+clockOffset)
    assert.equal(p.fair,7)
    assert.deepEqual([p.x,p.y,p.z],seat)
  }
})
test('dispatch countdowns lead into the first and second drops and capsule launch',t=>{
  const {v,node}=setup(t)
  v.action('ride-drop')
  for(const [s,label] of [[20.5,'낙하 2초 전'],[22.1,'낙하 1초 전'],[22.5,'자유낙하']]){
    v.update(now+s);v.panel()
    assert.ok(node('fairPhase').textContent.startsWith(label))
  }
  const tower=v.active.ride
  const second=Array.from({length:200},(_,i)=>30+i/20).find(t=>tower.status(t).label==='낙하대기')
  v.update(now+second);v.panel()
  assert.ok(node('fairPhase').textContent.startsWith('낙하 2초 전'))
  v.exit();v.action('ride-slingshot')
  const start=v.active.start
  for(const [s,label] of [[.5,'발사 2초 전'],[1.5,'발사 1초 전'],[2.1,'발사 ·']]){
    v.update(start+s);v.panel()
    assert.ok(node('fairPhase').textContent.startsWith(label))
  }
})
test('no boarding while in motion, in a live event, riding with a friend or following GPS',t=>{
  const {p,g,v}=setup(t)
  for(const [obj,key,blocked] of [[p,'speed',4],[g.games,'mode','shuffle'],[p,'passenger','someone'],
    [g.rides,'pending',{}],[p,'flight',{}],[g.journey,'target',{}],[g.journey,'active',{}],[p,'fall',{}]]){
    const previous=obj[key];obj[key]=blocked
    v.board(dragonRide);assert.equal(v.active,null)
    obj[key]=previous
  }
  assert.ok(v.action('ride-dragon'));assert.ok(v.action('garage'));assert.equal(p.fair,4)
  assert.ok(v.action('interact'));assert.equal(v.active,null)
  assert.ok(v.action('ride-carousel'));assert.equal(p.fair,2)
  assert.ok(v.action('leaveFair'))
})
test('photo mode forwards capture and both exit controls while the train is moving',t=>{
  const {g,v}=setup(t)
  v.board(dragonRide)
  g.photo=true;v.update(now+31)
  for(const key of ['capture','weather','photo','pause'])assert.equal(v.action(key),false,key)
  assert.ok(v.action('camera')&&!v.active.firstPerson)
  assert.ok(v.action('interact')&&v.active)
  g.photo=false;v.action('interact')
  assert.equal(v.active,null)
})
test('an existing train is shared across clients, including two people boarding the same seat simultaneously',t=>{
  const {p,g,v,online}=setup(t)
  v.board(dragonRide);assert.equal(p.fairSlot,0)
  const other={id:'a',ready:true,outfit:4,walking:true,fair:4,fairSlot:0,fairStart:1000*now-175}
  online.peers.set('a',other)
  v.update(now+2.5);v.positionGuests()
  assert.equal(p.fairSlot,1);assert.equal(p.fairStart,other.fairStart)
  v.update(now+35);v.positionGuests()
  const seat=dragonSeat(dragonDistance(35.175),0)
  assert.ok(Math.hypot(seat.x-other.x,seat.y-other.y,seat.z-other.z)<.001)
  assert.ok(Math.abs(Math.hypot(p.x-other.x,p.y-other.y,p.z-other.z)-.9)<.002)
  v.exit();v.board(dragonRide)
  assert.equal(p.fairStart,other.fairStart);assert.equal(p.fairSlot,1)
  g.paused=true;v.update(now+100)
  assert.ok(v.active);g.paused=false;v.update(now+101)
  assert.ok(!v.active&&p.fairStart===0&&p.fair===0)
  v.board(dragonRide);assert.equal(v.active.start,now+101)
})
test('the room accepts only real seats and never enables rider contact, releasing the slot after disembarking',t=>{
  const {p,v}=setup(t)
  const messages=[]
  const client=new Online(()=>{})
  client.send=payload=>{messages.push(payload);return true}
  v.board(dragonRide);v.update(now+35)
  client.broadcast(p,true,10)
  const sent=messages.at(-1)
  const m=readMessage(sent)
  assert.equal(m.state.fair,4);assert.equal(m.state.fairSlot,0);assert.equal(m.state.solid,false)
  assert.equal(m.state.fairStart,now*1000)
  for(const invalid of [{fairSlot:12},{fair:3},{fairStart:-1},{fairStart:42.45},{walking:false}]){
    assert.equal(readMessage(JSON.stringify({op:'state',state:{...m.state,...invalid}})),null)
  }
  v.exit();client.broadcast(p,true,500)
  const after=readMessage(messages.at(-1)).state
  assert.ok(after.walking&&after.solid)
  assert.ok(!('fair' in after)&&!('fairSlot' in after)&&!('fairStart' in after))
})
