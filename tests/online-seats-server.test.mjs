import test from 'node:test'
import assert from 'node:assert/strict'
import {DriveRoom} from '../worker/index.js'
import {readMessage} from '../worker/protocol.js'

const base={x:0,y:55,z:0,lift:0,heading:0,rev:0,life:17,solid:true,type:'m4c',color:'#305f48',registration:'123가 9876',canopy:.7,outfit:2}
const walker={...base,x:1.8,type:'x5',color:'#123123',registration:'322아 1234',canopy:0,walking:true,parked:[27,55,11,.8,0],outfit:5}
const owner={...base,walking:true,x:-5,parked:[0,55,0,0,0],damage:[.1,.5,.3,.3],smoking:true}
const packet=(socket,op)=>socket.messages.filter(m=>m.op===op)
const ride=s=>packet(s,'ride').at(-1)
function roomSetup(t){
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const sockets=[],ctx={getWebSockets:()=>sockets.filter(s=>s.readyState===1),acceptWebSocket:s=>sockets.push(s),storage:{async setAlarm(){}},waitUntil(){}}
  let room=new DriveRoom(ctx)
  const post=(s,msg)=>{now+=100;room.webSocketMessage(s,JSON.stringify(msg))}
  const update=(socket,state)=>post(socket,{op:'state',state})
  const add=(state)=>{
    const s={readyState:1,messages:[],data:null,send(wire){this.messages.push(JSON.parse(wire))},
      serializeAttachment(data){this.data=structuredClone(data)},deserializeAttachment(){return structuredClone(this.data)},
      close(){this.readyState=3}}
    room.connect(s,'');update(s,state)
    return s
  }
  const board=(guest,host,seat,life=host.data.state.life)=>post(guest,{op:'board',to:host.data.id,seat,life})
  return {post,update,add,board,resume(){room=new DriveRoom(ctx)},close(s){s.readyState=3;room.webSocketClose(s)},wakeClose(s){s.readyState=3;room=new DriveRoom(ctx);room.webSocketClose(s)}}
}

test('seat requests validate identifiers, target lives and revisions, and movement strips supplied occupants',()=>{
  const read=m=>readMessage(JSON.stringify(m))
  const msg={op:'board',to:'peer',seat:'passenger',life:3}
  assert.deepEqual(read(msg),msg)
  for(const patch of [{to:''},{to:'x'.repeat(65)},{seat:'owner'},{life:3.1},{life:65536}])assert.equal(read({...msg,...patch}),null)
  assert.deepEqual(read({op:'unride',to:'fake'}),{op:'unride'})
  const parse=patch=>read({op:'state',state:{...base,...patch}})
  for(const patch of [{rev:-1},{rev:65536},{rev:'0'},{rooftop:1},{strike:2},{outfit:-1},{outfit:5.5},{outfit:6}])assert.equal(parse(patch),null)
  const s=parse({passenger:'fake',riding:'fake',rev:65535,rooftop:false,outfit:0,strike:-.6}).state
  assert.ok(!Object.hasOwn(s,'riding')&&!Object.hasOwn(s,'passenger'))
  assert.deepEqual([s.rev,s.rooftop,s.outfit,s.strike],[65535,false,0,-.6])
})

test('parked cars swap with their pose, plates, damage and paint, one claimant wins and stale packets cannot restore them',t=>{
  const sim=roomSetup(t),a=sim.add(walker),b=sim.add(owner),c=sim.add({...walker,x:-1.8})
  sim.board(a,b,'drive')
  const am=ride(a),bm=ride(b)
  assert.deepEqual([am.mode,bm.mode,am.id,bm.id],['drive','swap',b.data.id,a.data.id])
  assert.deepEqual([am.state.type,am.state.color,am.state.registration,am.state.canopy,am.state.smoking,am.state.damage],
    [owner.type,owner.color,owner.registration,owner.canopy,true,owner.damage])
  assert.deepEqual([am.state.x,am.state.y,am.state.z,am.state.heading,am.state.lift],owner.parked)
  assert.deepEqual([am.state.walking,am.state.rev,am.state.life,am.state.outfit],[false,1,18,5])
  assert.deepEqual([bm.state.type,bm.state.registration,bm.state.outfit,bm.state.rev,bm.state.life],[walker.type,walker.registration,2,1,18])
  assert.deepEqual(bm.state.parked,walker.parked)
  assert.equal(bm.state.x,owner.x)
  assert.equal(bm.state.damage,undefined)
  assert.equal(am.state.parked,undefined)
  assert.equal(packet(c,'state').findLast(m=>m.id===a.data.id).state.registration,owner.registration)
  sim.board(c,b,'drive',owner.life)
  assert.equal(ride(c).mode,'denied')
  sim.resume()
  sim.update(a,walker);sim.update(b,owner)
  sim.update(b,{...owner,rev:undefined});sim.update(a,{...walker,rev:8})
  assert.deepEqual(a.data.state,am.state);assert.deepEqual(b.data.state,bm.state)
  sim.update(a,{...am.state,z:9});assert.equal(a.data.state.z,9)
})

test('a single passenger keeps their parked car, follows the host and exits beside the stopped car even after hibernation',t=>{
  const sim=roomSetup(t),host=sim.add(base),guest=sim.add(walker),observer=sim.add({...walker,x:-2})
  sim.board(guest,host,'passenger')
  const boarded=ride(guest)
  assert.equal(boarded.mode,'passenger')
  assert.equal(ride(host).mode,'joined');assert.equal(host.data.state.passenger,guest.data.id)
  assert.deepEqual([guest.data.state.riding,guest.data.state.solid,guest.data.state.walking,guest.data.state.rev],[host.data.id,false,true,1])
  assert.deepEqual(guest.data.state.parked,walker.parked)
  assert.equal(packet(observer,'state').findLast(m=>m.id===host.data.id).state.passenger,guest.data.id)
  sim.board(observer,host,'passenger');assert.equal(ride(observer).reason,'full')
  sim.update(guest,{...boarded.state,x:899,walking:false,parked:undefined,type:'tank',solid:true})
  sim.update(guest,{...walker,x:700})
  assert.equal(guest.data.state.x,base.x)
  sim.update(host,{...base,z:-18,y:56,speed:16,heading:.4})
  sim.resume();sim.update(host,{...base,z:-40,y:57,speed:0,heading:.7})
  assert.deepEqual([guest.data.state.z,guest.data.state.y,guest.data.state.heading],[-40,57,.7])
  sim.post(guest,{op:'unride'})
  const off=ride(guest).state
  assert.equal(ride(guest).mode,'exit');assert.equal(ride(host).mode,'left')
  assert.deepEqual([off.riding,off.solid,off.walking,off.rev,off.life,off.outfit],[undefined,true,true,2,19,5])
  assert.equal(host.data.state.passenger,undefined);assert.deepEqual(off.parked,walker.parked)
  assert.ok(Math.hypot(off.x-host.data.state.x,off.z-host.data.state.z)<3)
  assert.ok(!packet(guest,'bump').length)
  sim.update(guest,{...boarded.state,x:7000})
  assert.deepEqual(guest.data.state,off)
})

test('height, approach, life, room activity, roof, speed and seat availability are verified at the room',t=>{
  const sim=roomSetup(t),host=sim.add(base),guest=sim.add(walker)
  const reason=(h,g,seat='passenger',targetLife=17)=>{
    sim.update(host,{...base,...h});sim.update(guest,{...walker,...g})
    sim.board(guest,host,seat,targetLife)
    return ride(guest).reason
  }
  for(const patch of [{x:84},{y:53},{lift:2},{z:8}]){
    assert.equal(reason({},patch),'far')
  }
  for(const patch of [{walking:false,parked:undefined},{parked:undefined},{solid:false},{rooftop:true},{jump:1},{demo:true},{flight:'fall'},{explosion:0}]){
    assert.equal(reason({},patch),'busy')
  }
  for(const h of [{type:'bike'},{type:'tank'},{type:'apc'},{type:'helicopter'},{type:'plane'},{flight:'cruise'},{life:92},{solid:false},{rooftop:true}]){
    assert.equal(reason(h,{}),'busy')
  }
  assert.equal(reason({speed:-1.5},{}),'moving')
  assert.equal(reason({...owner,parked:[80,55,0,0,0]},{} ,'drive'),'far')
  sim.update(host,base);sim.post(host,{op:'play',mode:'tag'})
  sim.board(guest,host,'passenger');assert.equal(ride(guest).reason,'busy')
  sim.post(host,{op:'play',mode:''});sim.post(guest,{op:'play',mode:'taxi'})
  sim.board(guest,host,'passenger');assert.equal(ride(guest).reason,'busy')
  const legacy=sim.add({...base,rev:undefined})
  sim.post(guest,{op:'play',mode:''});sim.board(guest,legacy,'passenger')
  assert.equal(ride(guest).reason,'busy')
})

test('a passenger automatically dismounts on driver life, vehicle or flight changes and game entry',t=>{
  const sim=roomSetup(t),host=sim.add(base),guest=sim.add(walker)
  for(const change of [{life:23},{type:'dawn'},{explosion:0},{demo:true},{flight:'stunt'},{walking:true,parked:owner.parked},{rooftop:true},'game']){
    sim.update(host,base)
    sim.update(guest,{...walker,rev:guest.data.state.rev,life:guest.data.state.life})
    sim.board(guest,host,'passenger');assert.equal(ride(guest).mode,'passenger')
    if(change==='game')sim.post(host,{op:'play',mode:'tag'})
    else sim.update(host,{...base,...change})
    assert.equal(ride(guest).mode,'exit')
    assert.equal(guest.data.state.riding,undefined);assert.equal(host.data.state.passenger,undefined)
  }
})

test('normal and hibernation wakeup disconnects release both directions of the seat',t=>{
  const sim=roomSetup(t)
  for(const close of [sim.close,sim.wakeClose]){
    for(const guestLeaves of [false,true]){
      const host=sim.add(base),guest=sim.add(walker)
      sim.board(guest,host,'passenger');assert.equal(ride(guest).mode,'passenger')
      close(guestLeaves?guest:host)
      const left=guestLeaves?host:guest
      assert.equal(ride(left).mode,guestLeaves?'left':'exit')
      assert.deepEqual([left.data.state.passenger,left.data.state.riding],[undefined,undefined])
      assert.ok(left.data.state.solid);sim.close(left)
    }
  }
})

test('seat revisions survive wrapping through zero, and the passenger can change their outfit without moving the vehicle',t=>{
  const sim=roomSetup(t),host=sim.add(base),guest=sim.add({...walker,life:65535})
  guest.data.state.rev=65535
  sim.resume()
  sim.board(guest,host,'passenger')
  assert.deepEqual([guest.data.state.rev,guest.data.state.life],[0,0])
  sim.update(guest,{...walker,rev:65535,x:200})
  sim.update(guest,{...walker,rev:0,x:900,outfit:1})
  assert.deepEqual([guest.data.state.x,guest.data.state.outfit,guest.data.state.riding],[base.x,1,host.data.id])
  assert.equal(packet(host,'state').findLast(p=>p.id===guest.data.id).state.outfit,1)
  sim.post(guest,{op:'unride'})
  assert.deepEqual([guest.data.state.rev,guest.data.state.life,guest.data.state.outfit],[1,1,1])
})
