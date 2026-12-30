import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver,Camera} from '../public/src/driver.js'
import {FairVisit,attractions} from '../public/src/fair-visit.js'
import {fairPlace, onFair} from '../public/src/fair.js'
import {dragonRide,dragonSeat,dragonDistance} from '../public/src/dragon.js'
import {Online} from '../public/src/online.js'
import {readMessage} from '../worker/protocol.js'

const now=1900000000
const keys=['kickflip','ramp','launch','loop']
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

test('all four attractions park the car once, switch cameras, disembark and return to the customised car',t=>{
  const {p,g,v,node}=setup(t)
  for(const [i,ride] of attractions.entries()){
    assert.ok(v.available()&&v.action(keys[i]));assert.equal(v.active.id,ride.id)
    assert.equal(p.fair,i+1);assert.ok(p.walking);assert.equal(p.car.tune,13)
    assert.equal(node('fairRide').hidden,false);assert.equal(node('fairTickets').hidden,true)
    assert.equal(node('fairName').textContent,ride.name)
    assert.equal(g.cam.mode,i===3?3:0)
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
    if(i===3)assert.match(node('fairLeft').textContent,/km\/h · \d+초/)
    v.update(start+ride.duration+.01)
    assert.equal(v.active,null);assert.equal(p.fair,0);assert.equal(p.lift,0)
    assert.ok(onFair(p.x,p.z)&&!world.blocked(p.x,p.z,.28))
    assert.equal(node('fairRide').hidden,true);assert.equal(node('fairCar').hidden,false)
    assert.equal(v.action('fairCar'),true)
    assert.ok(!p.walking&&!p.car&&p.tune===13&&p.color==='#715858'&&p.registration==='123가 9876')
    assert.equal(p.x,fairPlace.x);assert.equal(p.z,fairPlace.z)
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
