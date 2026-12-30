import test from 'node:test'
import assert from 'node:assert/strict'
import handler,{DriveRoom} from '../worker/index.js'
import {LIMIT,visibleLimit,readMessage,displayName} from '../worker/protocol.js'
const packet=x=>JSON.stringify({op:'state',state:{x,y:59,z:800,heading:0,color:'#131516',type:'m4'}})
class Socket{
  readyState=1; messages=[];data=null;closed=0
  serializeAttachment(d){this.data=structuredClone(d)}
  deserializeAttachment(){return structuredClone(this.data)}
  send(s){this.messages.push(JSON.parse(s))}
  close(c){this.closed=c;this.readyState=3}
  accept(){}
}
function setup(){
  const sockets=[],ctx={getWebSockets:()=>sockets.filter(s=>s.readyState===1),acceptWebSocket:s=>sockets.push(s),
    storage:{async setAlarm(){}},waitUntil(){}}
  const room=new DriveRoom(ctx)
  return {ctx,room,add:(r=room)=>{const s=new Socket();r.connect(s,'');return s}}
}
test('strict state validation and short safe nicknames',()=>{
  assert.ok(readMessage(packet(10)))
  for(const m of [packet(20000),packet(0).replace('m4','constructor'),'[]',new Uint8Array(5),'x'.repeat(5000)])assert.equal(readMessage(m),null)
  assert.equal(displayName('찌'),'찌')
  assert.ok(!/[<>\u202e]/u.test(displayName('<나>\u202e')))
})
test('capacity, hibernation recovery, close notification and replacement',()=>{
  const {room,ctx,add}=setup(),ss=Array.from({length:LIMIT},()=>add())
  assert.equal(ss[0].messages[0].op,'hello')
  const spare=add()
  assert.equal(spare.closed,1013);assert.equal(spare.messages[0].op,'full')
  const resumed=new DriveRoom(ctx)
  resumed.webSocketMessage(ss[0],packet(1));resumed.webSocketMessage(ss[1],packet(15))
  assert.ok(ss[0].messages.some(m=>m.op==='join'))
  resumed.webSocketMessage(ss[1],packet(14))
  assert.ok(ss[0].messages.some(m=>m.op==='state'&&m.state.x===14))
  resumed.webSocketClose(ss[1],1000,'',true)
  assert.ok(ss[0].messages.some(m=>m.op==='leave'))
  assert.equal(add(resumed).messages[0].op,'hello')
})
test('bounded dense fanout and distant minimap dots',()=>{
  const {room,add}=setup(),ss=Array.from({length:LIMIT},()=>add())
  for(const [i,s] of ss.entries())room.webSocketMessage(s,packet(i===LIMIT-1?1500:i))
  room.refreshVisibility(Date.now()+2000)
  for(const s of ss)s.messages=[]
  room.webSocketMessage(ss[0],packet(1))
  const recipients=ss.filter(s=>s.messages.some(m=>m.op==='state'))
  assert.ok(recipients.length>0&&recipients.length<=visibleLimit)
  assert.equal(ss.at(-1).messages.some(m=>m.op==='state'),false)
})
test('coaster departures still reach the fair gate when the train is on the far side of the loop',()=>{
  const {room,add}=setup(),train=add(),gate=add(),town=add()
  const visit=(s,x,z,state={})=>room.webSocketMessage(s,JSON.stringify({op:'state',state:{x,y:67,z,heading:0,...state}}))
  visit(gate,1117,1444);visit(town,1640,1230)
  const fairStart=Date.now()-33500
  visit(train,702,1341,{walking:true,fair:4,fairSlot:3,fairStart})
  assert.ok(gate.messages.some(m=>m.op==='join'&&m.state.fairStart===fairStart))
  assert.ok(!town.messages.some(m=>m.op==='join'||m.op==='state'))
  visit(train,702,1341,{walking:true})
  assert.ok(gate.messages.some(m=>m.op==='leave'&&m.id===train.data.id))
})
test('burst and malformed messages close without broadcasting arbitrary contents',()=>{
  const {room,add}=setup(),s=add(),b=add()
  for(let i=0;i<80&&!s.closed;i++)room.webSocketMessage(s,packet(1))
  assert.equal(s.closed,1008)
  room.webSocketMessage(b,'[]');assert.equal(b.closed,1008)
})
test('same origin, one room and asset fallback',async()=>{
  const names=[],env={ROOMS:{getByName:n=>{names.push(n);return {fetch:()=>new Response('room')}}},ASSETS:{fetch:()=>new Response('asset')}}
  const origin='https://hsgta6.j1n.uk',ws=o=>new Request(origin+'/online/ws',{headers:{Upgrade:'websocket',Origin:o}})
  assert.equal((await handler.fetch(ws('https://elsewhere.example'),env)).status,403)
  assert.equal((await handler.fetch(new Request(origin+'/online/ws'),env)).status,426)
  assert.equal((await handler.fetch(new Request(origin+'/online/ws/foo'),env)).status,404)
  await handler.fetch(ws(origin),env)
  await handler.fetch(new Request(origin+'/online/status'),env)
  assert.deepEqual(names,['hwasun','hwasun'])
  assert.equal(await (await handler.fetch(new Request(origin),env)).text(),'asset')
})

test('custom and preset names share one atomic reservation, also across hibernation',async()=>{
  const {room,ctx}=setup(),given=name=>{const s=new Socket();room.connect(s,name);return s}
  const first=given('  Ｋ5_찌  ')
  assert.equal(first.messages[0].name,'K5_찌')
  assert.equal(given('k5_찌').messages[0].op,'taken')
  for(const name of ['<hi>','aa bb','가'.repeat(11),'www.test','😈','가\u202e'])
    assert.deepEqual(given(name).messages[0],{op:'invalid',reason:'name'})
  const preset=given('화')
  assert.equal(given('화').closed,1008)
  const resumed=new DriveRoom(ctx)
  const status=await (await resumed.fetch(new Request('https://test/online/status'))).json()
  assert.deepEqual(status,{online:true,count:2,limit:10,names:['K5_찌','화']})
  resumed.webSocketClose(preset)
  const next=new Socket();resumed.connect(next,'화')
  assert.equal(next.messages[0].name,'화')
})
test('idle sockets release the slot and its nickname after hibernation',async()=>{
  const {ctx,add}=setup(),s=add()
  const name=s.data.name
  s.data.last-=125000
  const resumed=new DriveRoom(ctx)
  await resumed.alarm()
  assert.equal(s.closed,1001)
  const next=new Socket();resumed.connect(next,name)
  assert.equal(next.messages[0].name,name)
})

test('a distant driver remains on the minimap and changes to the local feed when approaching',t=>{
  const {room,add}=setup(),a=add(),b=add()
  let now=Date.now();t.mock.method(Date,'now',()=>now)
  room.webSocketMessage(a,packet(0))
  room.webSocketMessage(b,packet(1200))
  now+=5500
  room.webSocketMessage(a,'{"op":"ping"}')
  const dots=a.messages.findLast(m=>m.op==='dots')
  assert.deepEqual(dots.dots.find(p=>p[0]===b.data.id),[b.data.id,1200,800])
  assert.equal(a.messages.some(m=>m.op==='join'),false)
  now+=1500;room.webSocketMessage(b,packet(225))
  assert.ok(a.messages.some(m=>m.op==='join'&&m.name===b.data.name))
  now+=1500;room.webSocketMessage(b,packet(555))
  assert.ok(a.messages.some(m=>m.op==='leave'&&m.id===b.data.id))
})
test('a close waking a hibernated room releases the absent peer for all remaining clients',()=>{
  const {room,ctx,add}=setup(),a=add(),b=add()
  room.webSocketMessage(a,packet(2));room.webSocketMessage(b,packet(3))
  const id=b.data.id;b.readyState=3
  const resumed=new DriveRoom(ctx);a.messages=[]
  resumed.webSocketClose(b)
  assert.deepEqual(a.messages.map(m=>m.op),['leave','count'])
  assert.equal(a.messages[0].id,id)
  assert.equal(a.messages[1].count,1)
})

const voice=on=>JSON.stringify({op:'voice',on})
const sampleSdp='v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'
const candidate={candidate:'candidate:1 1 udp 1 192.0.2.1 4100 typ host',sdpMid:'0',sdpMLineIndex:0,usernameFragment:'xn0Y'}
test('voice participation is room-wide, optional, hibernation safe and cleans up on exit',()=>{
  const {room,ctx,add}=setup(),a=add(),b=add(),silent=add()
  room.webSocketMessage(a,packet(1000));room.webSocketMessage(b,packet(-4000))
  room.webSocketMessage(a,voice(true));room.webSocketMessage(b,voice(true))
  const members=[a,b].map(s=>({id:s.data.id,name:s.data.name}))
  assert.deepEqual(a.messages.findLast(m=>m.op==='voice').members,members)
  assert.equal(silent.messages.some(m=>m.op==='voice'),false)
  const resumed=new DriveRoom(ctx)
  resumed.webSocketMessage(b,voice(false))
  assert.deepEqual(a.messages.findLast(m=>m.op==='voice').members,members.slice(0,1))
  resumed.webSocketMessage(b,voice(true));resumed.webSocketClose(a)
  assert.deepEqual(b.messages.findLast(m=>m.op==='voice').members,members.slice(1))
})
test('signaling is directed, strips spoofed fields, never persists SDP, and has a separate ICE burst budget',()=>{
  const {room,add}=setup(),a=add(),b=add(),c=add()
  const offer={type:'offer',sdp:sampleSdp,extra:'drop'}
  const emit=(from,to,payload)=>room.webSocketMessage(from,JSON.stringify({op:'signal',from:'fake',to:to.data.id,...payload}))
  room.webSocketMessage(a,voice(true))
  emit(a,b,{description:offer});emit(b,a,{description:offer})
  assert.ok(!a.messages.concat(b.messages).some(m=>m.op==='signal'))
  room.webSocketMessage(b,voice(true));emit(a,b,{description:offer})
  assert.deepEqual(b.messages.findLast(m=>m.op==='signal'),{op:'signal',from:a.data.id,description:{type:'offer',sdp:sampleSdp}})
  for(let i=0;i<72;i++)emit(b,a,{candidate:{...candidate,extra:'drop'}})
  assert.equal(a.messages.filter(m=>m.op==='signal').length,72)
  assert.deepEqual(a.messages.findLast(m=>m.op==='signal').candidate,candidate)
  assert.equal(c.messages.some(m=>m.op==='signal'),false)
  assert.ok(!JSON.stringify([a.data,b.data]).includes('m=audio'))
  room.webSocketMessage(b,packet(2));assert.equal(b.closed,0)
})
test('invalid signal sizes, types, mixed payloads and malformed candidate metadata are rejected',()=>{
  const parsed=payload=>readMessage(JSON.stringify({op:'signal',to:'abc-123',...payload}))
  for(const payload of [{description:{type:'offer',sdp:'x'.repeat(20000)}},{description:{type:'rollback',sdp:sampleSdp}},
    {description:{type:'offer',sdp:sampleSdp+'m=video 9 RTP/AVP 96\r\n'}},
    {description:{type:'offer',sdp:sampleSdp},candidate},{candidate:{...candidate,sdpMLineIndex:-1}},
    {candidate:{...candidate,sdpMid:{}}},{candidate:{...candidate,candidate:'x'.repeat(2200)}}])assert.equal(parsed(payload),null)
})
test('parked cars and dents are bounded numeric data; invisible names are rejected',()=>{
 const base={x:0,y:55,z:0,heading:0,walking:true,type:'sedan',patrol:true}
 const parked=[.4,55,2,-.9,0],damage=[.5,-2,.3,-.4]
 const read=extra=>readMessage(JSON.stringify({op:'state',state:{...base,...extra}}))
 const good=read({parked,damage,siren:true}).state
 assert.deepEqual(good.parked,parked);assert.deepEqual(good.damage,damage);assert.equal(good.siren,true)
 for(const invalid of [{parked:{parked}},{parked,walking:false},{parked:[0,55,{},0,0]},
   {parked:[20000,0,0,0,0]},{damage:[0,0,1.7,0]},{damage:Array(20).fill(0)}])assert.equal(read(invalid),null)
 for(const name of ['\u115f','\u1160','\u3164','\u115f\u3164'])assert.equal(displayName(name),'')
})

test('a parked listener sees distant arrivals, movement and departures without sending more state',t=>{
  const {room,add}=setup(),a=add(),b=add()
  let now=Date.now();t.mock.method(Date,'now',()=>now)
  room.webSocketMessage(a,packet(0));room.webSocketMessage(b,packet(1250))
  const latest=()=>a.messages.findLast(m=>m.op==='dots')
  assert.equal(latest().names[latest().dots.findIndex(d=>d[0]===b.data.id)],b.data.name)
  now+=5200;room.webSocketMessage(b,packet(1450))
  assert.ok(latest().dots.some(([id,x])=>id===b.data.id&&x===1450))
  const id=b.data.id
  room.webSocketClose(b)
  assert.ok(a.messages.some(m=>m.op==='leave'&&m.id===id))
})

const driving=(z,speed=0,overrides={})=>({x:0,y:55,z,heading:0,speed,life:4,solid:true,walking:false,type:'sport',...overrides})
const impacts=s=>s.messages.filter(m=>m.op==='bump')
function traffic(t){
  const {room,add}=setup(),a=add(),b=add()
  let now=Date.now();t.mock.method(Date,'now',()=>now)
  const move=(s,state)=>room.webSocketMessage(s,JSON.stringify({op:'state',state}))
  return {room,add,a,b,move,tick:(ms=100)=>{now+=ms}}
}
test('a sprint into a standing player produces one equal and opposite shove, only for participants',t=>{
  const {room,add,a,b,move,tick}=traffic(t),spectator=add()
  const foot=(z,speed=0)=>driving(z,speed,{walking:true})
  move(a,foot(1.2));move(b,foot(0));move(spectator,foot(-5));tick(500)
  move(a,foot(.61,6))
  const [one]=impacts(a),[two]=impacts(b)
  assert.ok(one.kick>3&&one.nz===1&&two.nz===-1&&Math.abs(one.x-two.x)<.001)
  assert.equal(one.peer,b.data.id);assert.equal(two.peer,a.data.id)
  assert.equal(one.kick,two.kick);assert.equal(one.launch,0)
  tick(35);move(b,foot(.08,.8));move(a,foot(.52,4))
  assert.deepEqual([a,b,spectator].map(s=>impacts(s).length),[1,1,0])
  room.webSocketClose(a);assert.equal(room.contacts.size,0)
})
test('a fast car sweeps through a walker, a bus transfers more momentum than a compact',t=>{
  const {a,b,move,tick}=traffic(t)
  move(a,driving(4,88));move(b,driving(0,0,{walking:true}));tick(400)
  move(a,driving(-4.8,88))
  const [hit]=impacts(b)
  assert.ok(hit.walking&&hit.launch>7&&hit.nz===-1&&hit.kick<=18)
  assert.ok(impacts(a)[0].kick<hit.kick)
  for(const [i,type] of ['compact','bus'].entries()){
    const car=z=>driving(z,40,{life:i+7})
    move(a,car(10));move(b,driving(0,0,{type,life:i+7}));tick(1500)
    move(a,car(3))
  }
  assert.equal(impacts(a).length,3)
  assert.ok(impacts(a)[2].kick>impacts(a)[1].kick)
  assert.ok(impacts(b)[2].kick<impacts(b)[1].kick)
})
test('running into a stopped car pushes the walker back without a launch or vehicle damage',t=>{
  const {a,b,move,tick}=traffic(t)
  move(a,driving(3.2,6,{walking:true}));move(b,driving(0));tick(400)
  move(a,driving(2.6,6,{walking:true}))
  assert.equal(impacts(a)[0].launch,0);assert.equal(impacts(b)[0].kick,0)
  assert.ok(impacts(a)[0].kick>0)
})
test('overpasses, menus, flights, wrecks, teleports and newly joined players are protected',t=>{
  const {a,b,move,tick}=traffic(t)
  for(const change of [{y:61},{solid:false},{flight:'cruise'},{flight:'fall'},{explosion:0},{walking:true,jump:2.4}]){
    move(a,driving(6,28));move(b,driving(0,0,change));tick(900);move(a,driving(1,28))
  }
  move(a,driving(100));move(b,driving(0));tick(400);move(a,driving(0,30))
  move(a,driving(6,20,{life:10}));tick(100);move(a,driving(4,20,{life:10}))
  assert.equal(impacts(a).length,0);assert.equal(impacts(b).length,0)
  for(const state of [{life:-1},{life:2.3},{solid:1},{lateral:104},{lean:3}]){
    assert.equal(readMessage(JSON.stringify({op:'state',state:driving(0,0,state)})),null)
  }
  assert.equal(readMessage(JSON.stringify({op:'bump',peer:b.data.id,kick:255})),null)
})
test('perpendicular sweeps catch a fast intersection crossing regardless of message order',t=>{
  const {a,b,move,tick}=traffic(t)
  for(const reverse of [false,true]){
    const across=(x)=>driving(0,100,{x,heading:Math.PI/2,life:reverse?2:1})
    const along=(z)=>driving(z,100,{life:reverse?2:1})
    move(a,across(-15));move(b,along(15));tick(600)
    move(a,across(-5));move(b,along(5));tick()
    if(reverse){move(b,along(-5));move(a,across(5))}
    else {move(a,across(5));move(b,along(-5))}
    const hit=impacts(a).at(-1)
    assert.ok(hit&&hit.kick>0&&hit.x<0)
    assert.equal(impacts(a).length,reverse?2:1)
    assert.equal(impacts(b).length,impacts(a).length)
  }
})
test('one sweep transfers momentum to the first car in a queue in either roster order',t=>{
  const {add,a,b,move,tick}=traffic(t),c=add()
  move(a,driving(13,100));move(b,driving(-7));move(c,driving(0));tick(400)
  move(a,driving(-13,100))
  assert.equal(impacts(a).length,1);assert.equal(impacts(a)[0].peer,c.data.id)
  assert.equal(impacts(b).length,0);assert.equal(impacts(c).length,1)
  tick(700);move(a,driving(13,100,{life:5}));move(c,driving(-7,0,{life:6}));move(b,driving(0,0,{life:7}))
  tick(400);move(a,driving(-13,100,{life:5}))
  assert.equal(impacts(a).length,2);assert.equal(impacts(a)[1].peer,b.data.id)
})

test('an intersection uses the time of travel across jitter and unequal uplinks, not the packet arrival order',t=>{
  const epoch=Date.now()
  let now=epoch
  t.mock.method(Date,'now',()=>now)
  for(const lagging of [0,1])for(const delay of [0,500]){
    const {room,add}=setup(),drivers=[add(),add()],frames=[]
    for(const i of [0,1])for(let n=0;n<23;n++){
      const sent=epoch+n*100+i*37
      const time=(sent-epoch-1040-i*delay)/1000
      const state=i?driving(0,60,{x:60*time,heading:Math.PI/2}):driving(-60*time,60)
      const received=sent+(i===lagging?160:0)+(n%2?40:0)
      frames.push({i,sent,received,state})
    }
    for(const {i,sent,received,state} of frames.sort((a,b)=>a.received-b.received)){
      now=received
      room.webSocketMessage(drivers[i],JSON.stringify({op:'state',state,sent}))
    }
    assert.deepEqual(drivers.map(s=>impacts(s).length),delay?[0,0]:[1,1])
    if(!delay)assert.ok(drivers.every(s=>impacts(s)[0].peerLife===4))
    now=epoch
  }
})
