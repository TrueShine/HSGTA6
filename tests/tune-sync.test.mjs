import test from 'node:test'
import assert from 'node:assert/strict'
import {Online} from '../public/src/online.js'
import {SharedRides} from '../public/src/rides.js'
import {Driver} from '../public/src/driver.js'
import {RoomSeats} from '../worker/seats.js'
import {readMessage} from '../worker/protocol.js'

const parked={x:0,y:53,z:0,heading:0,lift:0,type:'m4',color:'#134565',speed:0}
const wheelsAndEngine=3+(2<<9)
const fullTune=3+(2<<2)+(3<<4)+(4<<6)+(255<<9)
const decode=fields=>readMessage(JSON.stringify({op:'state',state:{...parked,...fields}}))

test('vehicle equipment fits a single optional 17-bit field and rejects reserved codes',()=>{
  for(const tune of [1,2<<2,3<<4,4<<6,3<<9,3<<11,3<<13,3<<15,fullTune]){
    assert.equal(decode({tune}).state.tune,tune)
  }
  for(const tune of [-1,131072,'1',2.5,false,null,3<<2,5<<6,6<<6,7<<6]){
    assert.equal(decode({tune}),null)
  }
  assert.ok(!Object.hasOwn(decode({tune:0}).state,'tune'))
  assert.ok(!Object.hasOwn(decode({}).state,'tune'))
})

test('ordinary movement and stunt poses render with the equipped car, including after resets and parking',()=>{
  let now=0
  const net=new Online(()=>{},{performance:{now:()=>now}})
  net.id='viewer'
  let wire
  net.send=data=>{wire=readMessage(data).state;return true}
  const host={...parked,tune:fullTune,flight:{mode:'park'},y:61,lift:8,pitch:.27,roll:-.13}
  net.broadcast(host,true,now)
  assert.equal(wire.tune,fullTune)
  assert.equal(wire.flight,'park')
  assert.equal(wire.solid,false)
  net.add({id:'host',state:wire})
  const render=()=>{
    let vehicle
    net.draw({vehicle:v=>{vehicle=v},person(){}},null,parked)
    return vehicle
  }
  assert.deepEqual([render().tune,render().flight.mode,render().pitch,render().roll],[fullTune,'park',.27,-.13])
  const next=fields=>{
    now+=100
    net.broadcast(fields,true,now)
    net.receive({op:'state',id:'host',state:wire})
    now+=200;net.update(null,.016)
  }
  next({...parked})
  assert.ok(!Object.hasOwn(wire,'tune'))
  assert.equal(render().tune,0)
  assert.equal(render().flight,null)
  const walker={...parked,x:-4,walking:true,tune:fullTune,car:{...parked,tune:wheelsAndEngine}}
  next(walker)
  assert.equal(wire.tune,wheelsAndEngine)
  assert.deepEqual([render().x,render().tune],[parked.x,wheelsAndEngine])
  delete walker.car.tune
  next(walker)
  assert.ok(!Object.hasOwn(wire,'tune'))
  assert.equal(render().tune,0)
})

function member(id,state){
  const socket={serializeAttachment(){},messages:[]}
  return {socket,member:{id,name:id,state,links:[]}}
}
function exchange(aTune,bTune,seat='drive'){
  const ground={...parked,solid:true,life:2,rev:0}
  const parkA=[20,53,4,0,0],parkB=[0,53,0,0,0]
  const a=member('A',{...ground,tune:aTune,x:1.8,walking:true,parked:parkA})
  const b=member('B',seat==='drive'?{...ground,tune:bTune,x:8,walking:true,parked:parkB}:{...ground,tune:bTune})
  const members=new Map([[a.socket,a.member],[b.socket,b.member]])
  const room=new RoomSeats({members,segments:new WeakMap(),refreshVisibility(){}},(s,wire)=>s.messages.push(JSON.parse(wire)))
  a.member.links.push('B');b.member.links.push('A')
  room.board(a.socket,a.member,{seat,to:'B',life:2},1000)
  return {a,b,room}
}
function scene(id){
  const online=new Online()
  online.id=id
  const player=new Driver({height:()=>53,blocked:()=>false},null)
  player.teleport(parked)
  player.interact()
  const rides=new SharedRides({online,player,games:{mode:''},input:{clear(){}},journey:{clear(){}},
    cam:{mode:0,snap(){}},ui:{updateControls(){},toast(){}}})
  return {online,player,rides}
}
test('exchanging parked cars transfers their complete equipment in both directions, including stock',()=>{
  for(const [ours,theirs] of [[fullTune,wheelsAndEngine],[undefined,fullTune],[wheelsAndEngine,undefined]]){
    const {a,b}=exchange(ours,theirs)
    const one=scene('A'),two=scene('B')
    one.player.tune=ours||0;two.player.tune=theirs||0
    for(const [actor,client] of [[a,one],[b,two]]){
      client.online.receive(actor.socket.messages.find(m=>m.op==='ride'))
    }
    assert.ok(!one.player.walking&&two.player.walking)
    assert.equal(one.player.tune,theirs||0)
    assert.equal(two.player.car.tune,ours||0)
    assert.equal(two.player.tune,ours||0)
    assert.equal(a.member.state.tune,theirs)
    assert.equal(b.member.state.tune,ours)
  }
})

test('a passenger views the host’s equipment while their independently tuned parked car survives dismount',()=>{
  const {a,b,room}=exchange(wheelsAndEngine,fullTune,'passenger')
  const {rides,online,player}=scene('A')
  player.car.tune=wheelsAndEngine
  online.add({id:'B',state:b.member.state})
  online.receive(a.socket.messages.find(m=>m.op==='ride'))
  assert.equal(rides.host.tune,fullTune)
  assert.equal(player.car.tune,wheelsAndEngine)
  room.release(a.member,1100)
  online.receive(a.socket.messages.find(m=>m.mode==='exit'))
  assert.equal(rides.host,null)
  assert.equal(player.car.tune,wheelsAndEngine)
  assert.equal(b.member.state.tune,fullTune)
})

test('stunt support switches between bridge and air for the guest while room contacts stay off',()=>{
  const {a,b,room}=exchange(wheelsAndEngine,fullTune,'passenger')
  const {rides,online,player}=scene('A')
  const driver=new Online()
  let now=1000,wire
  driver.send=data=>{wire=readMessage(data).state;return true}
  online.env={performance:{now:()=>now}}
  online.add({id:'B',state:b.member.state})
  online.receive(a.socket.messages.find(m=>m.op==='ride'))
  for(const flight of [{mode:'park',air:false},{mode:'park',air:true},null]){
    const airborne=!!flight?.air
    const y=flight?(airborne?77:59):53
    driver.broadcast({...parked,y,lift:y-53,x:10,flight,life:b.member.state.life,tune:fullTune},true,now)
    assert.equal(wire.parkGround,flight&&!airborne?true:undefined)
    assert.equal(wire.solid,!flight)
    assert.ok(room.acceptMove(b.member,wire,now))
    b.member.state=wire
    assert.equal(wire.passenger,'A')
    online.receive({op:'state',id:'B',state:wire})
    now+=100;online.update(null,.01);rides.follow()
    assert.equal(rides.host.flight?.air,flight?airborne:undefined)
    assert.equal(player.y,y)
    room.unride(a.socket,a.member,now)
    if(flight){
      assert.equal(a.socket.messages.at(-1).reason,'stunt')
      assert.equal(a.member.state.riding,'B')
    }
  }
  assert.equal(a.member.state.riding,undefined)
  assert.equal(a.member.state.y,53)
  assert.equal(decode({flight:'park',solid:true}).state.solid,false)
  assert.equal(decode({parkGround:true}),null)
  assert.equal(decode({flight:'park',parkGround:1}),null)
})

test('disconnecting during a stunt returns the guest to their safe boarding position',()=>{
  const {a,b,room}=exchange(wheelsAndEngine,fullTune,'passenger')
  const next={...b.member.state,x:140,y:83,lift:30,flight:'park',solid:false}
  assert.ok(room.acceptMove(b.member,next,1001))
  b.member.state=next
  room.remove(b.member,1002)
  assert.deepEqual([a.member.state.x,a.member.state.y,a.member.state.lift],[1.8,53,0])
  assert.equal(a.member.state.riding,undefined)
  assert.equal(a.member.rideEntry,undefined)
})
