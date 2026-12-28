import test from 'node:test'
import assert from 'node:assert/strict'
import {DriveRoom} from '../worker/index.js'
import {readMessage} from '../worker/protocol.js'
import {TAXI_MS,taxiTarget} from '../public/src/taxi-course.js'

function setup(t){
  let now=1900000000000
  t.mock.method(Date,'now',()=>now)
  const sockets=[],alarms=[]
  const ctx={getWebSockets:()=>sockets.filter(s=>s.readyState===1),acceptWebSocket:s=>sockets.push(s),
    storage:{setAlarm:async at=>{alarms.push(at)}},waitUntil(){}}
  let room=new DriveRoom(ctx)
  const add=name=>{
    const socket={readyState:1,data:null,messages:[],serializeAttachment(m){this.data=structuredClone(m)},
      deserializeAttachment(){return structuredClone(this.data)},send(str){this.messages.push(JSON.parse(str))},
      close(){this.readyState=3},accept(){}}
    room.connect(socket,name);return socket
  }
  const send=(s,m)=>room.webSocketMessage(s,JSON.stringify(m))
  const state=(s,values)=>send(s,{op:'state',state:{x:0,z:0,y:60,heading:0,speed:0,solid:true,life:1,type:'sport',...values}})
  return {add,send,state,alarms,step:ms=>{now+=ms},now:()=>now,
    play:(s,mode)=>send(s,{op:'play',mode}),last:s=>s.messages.findLast(m=>m.op==='games'),
    resume:()=>{room=new DriveRoom(ctx)},close:s=>room.webSocketClose(s),alarm:()=>room.alarm()}
}

test('match choices and appearance state have bounded wire formats',()=>{
  for(const mode of ['','tag','taxi']){
    assert.deepEqual(readMessage(JSON.stringify({op:'play',mode,id:'spoofed',score:999})),{op:'play',mode})
  }
  for(const mode of [null,1,'all',{}])assert.equal(readMessage(JSON.stringify({op:'play',mode})),null)
  const packet=extra=>JSON.stringify({op:'state',state:{x:0,y:0,z:0,heading:0,...extra}})
  for(const canopy of [0,.5,1])assert.equal(readMessage(packet({canopy,taxi:true})).state.canopy,canopy)
  for(const bad of [{canopy:1.01},{canopy:-.1},{taxi:1},{taxi:'yes'}])assert.equal(readMessage(packet(bad)),null)
})

test('first tag entrant is the patrol officer, contacts are authoritative and a new officer gets three seconds',t=>{
  const g=setup(t),a=g.add('나'),b=g.add('너'),other=g.add('구경')
  g.play(b,'tag');g.play(a,'tag')
  assert.deepEqual(g.last(other).tag.players.map(p=>p.id),[b.data.id,a.data.id])
  assert.equal(g.last(a).tag.it,b.data.id)
  const sweep=(driver,parked,life=1)=>{
    g.state(driver,{z:10,speed:30,life});g.state(parked,{z:0,life});g.step(500)
    g.state(driver,{z:2,speed:30,life})
  }
  sweep(a,b);assert.equal(g.last(a).tag.it,b.data.id)
  g.step(2700);sweep(a,b,2)
  assert.equal(g.last(other).tag.it,a.data.id);assert.equal(g.last(other).tag.immuneMs,3000)
  const seen=g.add('관중');assert.equal(g.last(seen).tag.it,a.data.id)
  g.resume();sweep(a,b,3);assert.equal(g.last(a).tag.it,a.data.id)
  g.step(2600);sweep(a,b,4);assert.equal(g.last(a).tag.it,b.data.id)
  g.close(b);assert.equal(g.last(a).tag.it,'')
  g.play(a,'taxi');assert.equal(g.last(other).taxi.phase,'waiting');assert.deepEqual(g.last(other).tag.players,[])
})

test('walking, menus, spectators and other activities cannot transfer the tag',t=>{
  const g=setup(t),a=g.add('한'),b=g.add('두'),c=g.add('셋')
  g.play(a,'tag');g.play(b,'tag');g.play(c,'taxi');g.step(3500)
  for(const [i,[target,extra]] of [[c,{}],[b,{walking:true}],[b,{solid:false}],[b,{flight:'cruise'}]].entries()){
    g.state(a,{z:10,speed:30,life:i});g.state(target,{z:0,life:i,...extra});g.step(600);g.state(a,{z:2,speed:30,life:i})
    assert.equal(g.last(a).tag.it,a.data.id)
  }
})

test('taxi countdown is cancellable and hibernation preserves clock, earned fares and finish',async t=>{
  const g=setup(t),a=g.add('택시1'),b=g.add('택시2')
  g.play(a,'taxi');g.play(b,'taxi')
  assert.equal(g.last(a).taxi.remainingMs,5000);assert.equal(g.alarms.at(-1),g.now()+5000)
  g.step(1000);g.play(b,'');assert.equal(g.last(a).taxi.phase,'waiting')
  g.play(b,'taxi');const start=g.now()+5000
  g.step(2500);g.resume()
  const observer=g.add('관객')
  assert.equal(g.last(observer).taxi.remainingMs,2500)
  g.step(2500);await g.alarm()
  assert.equal(g.last(a).taxi.phase,'race');assert.equal(g.last(b).taxi.remainingMs,TAXI_MS)
  const from=taxiTarget(0),to=taxiTarget(1)
  const cab=(spot,extra={})=>g.state(a,{x:spot.x,y:spot.y,z:spot.z,taxi:true,...extra})
  cab(from);g.step(100);cab(from);g.step(1000);cab(from)
  assert.equal(g.last(b).taxi.players[0].step,1)
  assert.equal(g.last(b).taxi.players[0].score,0)
  g.resume()
  // The server sees a plausible trip, followed by a short standstill.
  for(let i=1;i<=20;i++){
    g.step(500)
    cab({x:from.x+(to.x-from.x)*i/20,y:from.y+(to.y-from.y)*i/20,z:from.z+(to.z-from.z)*i/20},{speed:25})
  }
  cab(to);g.step(1000);cab(to)
  assert.equal(g.last(b).taxi.players[0].score,to.fare)
  g.play(observer,'taxi');assert.equal(g.last(a).taxi.players[2].score,0)
  g.close(observer);g.close(b);assert.equal(g.last(a).taxi.phase,'race')
  while(g.now()<start+TAXI_MS-1000){g.step(Math.min(30000,start+TAXI_MS-1000-g.now()));g.send(a,{op:'ping'})}
  g.step(1000);await g.alarm()
  assert.equal(g.last(a).taxi.phase,'finish');assert.equal(g.last(a).taxi.players[0].score,to.fare)
  const late=g.add('늦게');g.play(late,'taxi')
  assert.equal(g.last(late).taxi.players.length,1);assert.equal(late.data.play,undefined)
  g.step(12000);await g.alarm()
  assert.deepEqual(g.last(a).taxi,{players:[],phase:'waiting',remainingMs:0})
  g.play(a,'taxi');assert.equal(g.last(a).taxi.players[0].score,0)
})

test('a taxi cannot get paid by warping between stops, flying, or sending a score',t=>{
  const g=setup(t),a=g.add('운전'),b=g.add('동료'),from=taxiTarget(0),to=taxiTarget(1)
  g.play(a,'taxi');g.play(b,'taxi');g.step(5000)
  const drive=(p,extra={})=>g.state(a,{x:p.x,y:p.y,z:p.z,taxi:true,...extra})
  const board=()=>{drive(from);g.step(200);drive(from);g.step(1000);drive(from);assert.equal(g.last(b).taxi.players[0].step,1)}
  board();g.step(100);drive(to);g.step(1000);drive(to)
  assert.equal(g.last(b).taxi.players[0].step,0)
  board();drive(from,{flight:'cruise'});assert.equal(g.last(b).taxi.players[0].step,0)
  board();g.step(500);drive({...from,z:from.z+9},{solid:false,speed:25});assert.equal(g.last(b).taxi.players[0].step,0)
  for(const extra of [{solid:false},{walking:true},{taxi:false},{type:'bus'},{life:3,speed:8},{y:from.y+8}]){
    g.step(100);drive(from,extra);g.step(1100);drive(from,extra)
    assert.equal(g.last(b).taxi.players[0].step,0)
  }
  g.send(a,{op:'play',mode:'taxi',score:94000,step:7});assert.equal(a.data.play.run.score,0)
})

test('a replacement driver reuses a vacant launch position without displacing existing drivers',t=>{
  const g=setup(t),a=g.add('가'),b=g.add('나'),c=g.add('다')
  for(const mode of ['taxi','tag']){
    g.play(a,mode);g.play(b,mode)
    const assigned=g.last(a)[mode].players
    assert.deepEqual(assigned.map(q=>q.slot),[0,1])
    g.play(a,'');g.resume();g.play(c,mode)
    assert.deepEqual(g.last(a)[mode].players.map(q=>q.slot),[1,0])
    g.play(c,'');g.play(b,'')
  }
})

test('taxi results retain the finishing rank even when the winner leaves immediately',async t=>{
  const g=setup(t),a=g.add('우승'),b=g.add('다음')
  g.play(a,'taxi');g.play(b,'taxi')
  g.step(5000);await g.alarm()
  const from=taxiTarget(0),to=taxiTarget(1)
  const cab=(point,speed=0)=>g.state(a,{...point,taxi:true,speed})
  cab(from);g.step(200);cab(from);g.step(1200);cab(from)
  for(let i=1;i<=20;i++){
    g.step(500)
    cab({x:from.x+(to.x-from.x)*i/20,y:from.y+(to.y-from.y)*i/20,z:from.z+(to.z-from.z)*i/20},25)
  }
  cab(to);g.step(1200);cab(to)
  for(const dt of [90000,TAXI_MS-90000-12600]){
    g.step(dt);g.send(a,{op:'ping'});g.send(b,{op:'ping'})
  }
  await g.alarm()
  assert.equal(g.last(b).taxi.phase,'finish')
  assert.deepEqual(g.last(b).taxi.players.map(p=>p.rank),[1,2])
  g.resume();g.close(a)
  assert.equal(g.last(b).taxi.players[0].rank,2)
})
