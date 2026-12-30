import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newBumper,steerBumper,stepBumpers,radius,court,bumperRide} from '../public/src/bumper.js'
import {arenaFloor} from '../public/src/bumper-visit.js'
import {DriveRoom} from '../worker/index.js'
import {readMessage} from '../worker/protocol.js'
import {world as w} from './fixture.mjs'
import {rng} from '../public/src/math.js'
import {serialize} from 'node:v8'

test('the bumper rink is a solid level floor clear of water, surveyed buildings, traffic and foot exits',()=>{
  const {x,z,halfWidth,halfDepth,y}=arenaFloor(w)
  for(let i=x-halfWidth;i<=x+halfWidth;i++)for(let j=z-halfDepth;j<=z+halfDepth;j++){
    assert.ok(w.inside(i,j)&&!w.wet(i,j)&&!w.nearest(i,j,5))
    assert.ok(w.blocked(i,j,.22))
    assert.ok(y>w.height(i,j)&&y-w.height(i,j)<.54)
  }
  assert.equal(w.blocked(bumperRide.board.x,bumperRide.board.z,.38),'')
})
test('head-on, oblique and rail contacts conserve the rebound direction without duplicate resting hits',()=>{
  const a=newBumper(0),b=newBumper(1)
  for(const c of [a,b])steerBumper(c,1,0,false)
  for(let i=0;i<200&&!a.hits;i++)stepBumpers([a,b],1/120)
  assert.ok(a.hits===1&&b.hits===1&&a.hit>.8&&b.hit>.8)
  assert.ok(a.vz>5&&b.vz< -5&&Math.abs(a.vz+b.vz)<.01)
  assert.equal(a.last,1);assert.equal(b.last,0)
  for(const c of [a,b])steerBumper(c,0,0,true)
  for(let i=0;i<50;i++)stepBumpers([a,b],.033)
  assert.equal(a.hits,1);assert.equal(b.hits,1)
  assert.ok(Math.abs(a.vz)<.01&&Math.abs(b.vz)<.01)
  Object.assign(a,{x:court.x,z:court.z,vx:7,vz:-4})
  Object.assign(b,{x:court.x+2.1,z:court.z})
  stepBumpers([a,b],.016)
  assert.ok(a.spin*b.spin<0&&b.vx>3)
  Object.assign(a,{x:court.x+court.halfWidth-radius-.01,vx:7,vz:0,delay:0})
  stepBumpers([a],.028)
  assert.equal(a.last,-1);assert.ok(a.vx<0&&a.hits===2)
})
test('ten independent slots remain enclosed through turns, reversals, brakes, traffic and long frames',()=>{
  const cars=[],r=rng(1964)
  for(let s=0;s<10;s++)cars.push(newBumper(s,cars))
  for(let k=0;k<900;k++){
    if(k%6===0)for(const c of cars)steerBumper(c,r()*1.45-.45,r()*2-1,r()<.07)
    stepBumpers(cars,k%30===0?.28:.045)
    for(const a of cars){
      assert.ok(Number.isFinite(a.heading+a.vx+a.vz+a.spin))
      assert.ok(Math.abs(a.x-court.x)<=court.halfWidth-radius+.001)
      assert.ok(Math.abs(a.z-court.z)<=court.halfDepth-radius+.001)
      for(const b of cars)if(b!==a)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>radius*2-.1)
    }
  }
  assert.ok(cars.every(c=>c.hits>0))
})

class Socket {
  messages=[];readyState=1
  send(w){this.messages.push(JSON.parse(w))}
  serializeAttachment(m){this.data=structuredClone(m)}
  deserializeAttachment(){return structuredClone(this.data)}
  close(){this.readyState=3}
  accept(){}
}
const kart=(overrides={})=>JSON.stringify({op:'state',state:{
  x:court.x,y:55,z:court.z,heading:0,walking:true,fair:8,fairSlot:0,steer:0,pedal:1,life:3,
  rev:0,parked:[1117,54,1444,0,0],outfit:2,...overrides
}})
const onFoot=JSON.stringify({op:'state',state:{x:1054,z:1483,y:54,walking:true,heading:0,life:4,rev:0}})
function roomFor(t,count){
  let time=1891000000000
  t.mock.method(Date,'now',()=>time)
  const ws=[]
  const ctx={getWebSockets:()=>ws.filter(s=>s.readyState===1),acceptWebSocket:s=>ws.push(s),storage:{setAlarm(){}},waitUntil(){}}
  const room=new DriveRoom(ctx)
  for(let i=0;i<count;i++)room.connect(new Socket(),'')
  return {room,ws,ctx,tick:(ms=100)=>time+=ms}
}
test('only a valid 8th ticket carries pedals, and mounts are mutually exclusive with other rides',()=>{
  assert.equal(readMessage(kart({solid:true})).state.solid,false)
  for(const invalid of [{fairStart:4},{fair:4},{pedal:1.1},{pedal:undefined},{walking:false},{mount:'pig'},{fairSlot:10},{life:undefined}]){
    assert.equal(readMessage(kart(invalid)),null)
  }
  for(const mount of ['pig','cow','horse','unicorn','constructor']){
    const msg=JSON.parse(onFoot)
    msg.state.mount=mount;msg.state.solid=true
    if(['unicorn','constructor'].includes(mount))assert.equal(readMessage(JSON.stringify(msg)),null)
    else{
      assert.equal(readMessage(JSON.stringify(msg)).state.mount,mount)
      assert.equal(readMessage(JSON.stringify(msg)).state.solid,false)
      msg.state.strike=1
      assert.equal(readMessage(JSON.stringify(msg)),null)
    }
  }
})
test('one room assigns distinct cars, rejects client position claims, shares impacts and restores from hibernation',t=>{
  const {room,ws:[a,b,spectator],ctx,tick}=roomFor(t,3)
  room.webSocketMessage(a,kart({x:-13000,z:220}))
  room.webSocketMessage(b,kart({x:3000}))
  room.webSocketMessage(spectator,onFoot)
  assert.equal(a.data.kart.slot,0);assert.equal(b.data.kart.slot,1)
  assert.equal(a.data.state.x,court.x)
  const resumed=new DriveRoom(ctx)
  for(let i=0;i<25&&!a.data.kart.hits;i++){
    tick()
    for(const ws of [a,b])resumed.webSocketMessage(ws,kart({x:0,z:0}))
  }
  for(const s of [a,b]){
    assert.equal(s.data.kart.hits,1)
    const pair=s.messages.filter(m=>m.op==='rink').at(-1).cars
    assert.equal(pair.length,2)
    assert.ok(pair[0].vz>3&&pair[1].vz< -3)
    assert.equal(pair[0].hits,pair[1].hits)
    assert.ok(!s.messages.some(m=>m.op==='bump'))
  }
  assert.ok(!spectator.messages.some(m=>m.op==='rink'))
  tick();resumed.webSocketMessage(b,onFoot)
  assert.ok(!b.data.kart);assert.equal(a.messages.filter(m=>m.op==='rink').at(-1).cars.length,1)
  resumed.webSocketMessage(spectator,kart())
  assert.equal(spectator.data.kart.slot,1)
  resumed.webSocketClose(a)
  assert.equal(spectator.messages.filter(m=>m.op==='rink').at(-1).cars.length,1)
})
test('ten-way pileups fit in hibernating WebSocket attachments and stale throttle falls to zero',t=>{
  const {room,ws,tick}=roomFor(t,10)
  const packet=kart({type:'countryman',color:'#eddacb',registration:'123가 1234',lift:.24,speed:8.82,
    braking:false,jump:0,lateral:.42,lean:0,stride:0,wing:0,canopy:0,pitch:0,roll:0,phase:0,wheel:0,
    descending:false,demo:false,patrol:false,taxi:false,smoking:false,solid:false,flight:null,tune:9,
    damage:[1.74,3.01,.29,.58,-1.74,-3.01,-.29,-.58,1.74,-3.01,-.59,.34,-1.74,3.01,.56,-.27]})
  for(const s of ws){
    room.webSocketMessage(s,'{"op":"voice","on":true}')
    room.webSocketMessage(s,'{"op":"chat","text":"출발"}')
    room.webSocketMessage(s,packet)
  }
  for(let i=0;i<30;i++){
    tick()
    for(const s of ws)room.webSocketMessage(s,packet)
  }
  assert.equal(new Set(ws.map(s=>s.data.state.fairSlot)).size,10)
  for(const s of ws){
    const bytes=serialize({...s.data,name:'가나다라마바사아자차',rtcTokens:48,rtcAt:1891000000000}).byteLength
    assert.ok(bytes<2048,bytes+' bytes')
    assert.equal(s.readyState,1)
    assert.ok(Math.hypot(s.data.kart.vx,s.data.kart.vz)<18)
  }
  tick(2000)
  room.webSocketMessage(ws[0],kart())
  assert.ok(ws[1].data.kart.brake&&ws[1].data.kart.drive===0)
})
