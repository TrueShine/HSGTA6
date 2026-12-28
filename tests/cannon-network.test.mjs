import test from 'node:test'
import assert from 'node:assert/strict'
import {Online} from '../public/src/online.js'
import {DriveRoom} from '../worker/index.js'
import {readMessage} from '../worker/protocol.js'

const shot={op:'cannon',origin:[0,52,-4.32],direction:[0,0,-1]}
const tank={type:'tank',x:0,y:50,z:0,heading:0,solid:true}
const transmit=(room,socket,message)=>room.webSocketMessage(socket,JSON.stringify(message))
const shots=socket=>socket.messages.filter(m=>m.op==='cannon')
function setup(){
  const sockets=[]
  const ctx={getWebSockets:()=>sockets,acceptWebSocket:s=>sockets.push(s),storage:{async setAlarm(){}},waitUntil(){}}
  const room=new DriveRoom(ctx)
  const add=(state)=>{
    const socket={readyState:1,messages:[],serializeAttachment(d){this.data=structuredClone(d)},
      deserializeAttachment(){return structuredClone(this.data)},send(wire){this.messages.push(JSON.parse(wire))}}
    room.connect(socket);transmit(room,socket,{op:'state',state})
    return socket
  }
  return {ctx,room,add}
}

test('only nearby observers receive a single cannon animation and cooldown survives hibernation',t=>{
  let now=30000
  t.mock.method(Date,'now',()=>now)
  const {ctx,room,add}=setup(),owner=add(tank),near=add({...tank,x:20}),far=add({...tank,x:450})
  transmit(room,owner,shot)
  assert.deepEqual(shots(near),[{...shot,id:owner.data.id}])
  assert.deepEqual(shots(owner),[]);assert.deepEqual(shots(far),[])
  const resumed=new DriveRoom(ctx)
  now+=1400;transmit(resumed,owner,shot)
  assert.equal(shots(near).length,1)
  now+=400;transmit(resumed,owner,shot)
  assert.equal(shots(near).length,2)
  // The observer can leave range between the one-second visibility refreshes.
  transmit(resumed,near,{op:'state',state:{...tank,x:319}})
  now+=1800;transmit(resumed,near,{op:'state',state:{...tank,x:319}})
  now+=30;transmit(resumed,near,{op:'state',state:{...tank,x:325}})
  transmit(resumed,owner,shot)
  assert.equal(shots(near).length,2)
})

test('the room checks the occupied active tank and its position before rendering a shot',()=>{
  const {room,add}=setup(),owner=add(tank),viewer=add({...tank,x:22})
  for(const patch of [{type:'sport'},{walking:true},{solid:false},{demo:true},{flight:'fall'},{explosion:0}]){
    transmit(room,owner,{op:'state',state:{...tank,...patch}})
    transmit(room,owner,shot)
  }
  transmit(room,owner,{op:'state',state:tank})
  transmit(room,owner,{...shot,origin:[0,100,0]})
  assert.equal(shots(viewer).length,0)
  transmit(room,owner,shot)
  assert.equal(shots(viewer).length,1)
})

test('an online client sends or displays a nearby visible animation with valid vectors',()=>{
  const online=new Online(()=>{},{document:{hidden:false}}),draws=[],wire=[]
  online.onCannon=(...args)=>draws.push(args)
  online.socket={readyState:1,bufferedAmount:0,send:m=>wire.push(JSON.parse(m))}
  assert.equal(online.sendCannon(shot.origin,shot.direction),false)
  online.id='viewer';online.peers.set('other',{})
  assert.ok(online.sendCannon(shot.origin,shot.direction))
  assert.deepEqual(wire,[shot])
  assert.deepEqual(readMessage(JSON.stringify({...shot,unused:42})),shot)
  for(const value of [null,[],[0,1],['0',1,0],[0,3,0]]){
    assert.equal(readMessage(JSON.stringify({...shot,direction:value})),null)
    assert.equal(online.sendCannon(shot.origin,value),false)
    online.receive({...shot,id:'other',direction:value})
  }
  online.receive({...shot,id:'missing'})
  assert.equal(draws.length,0)
  online.receive({...shot,id:'other'})
  online.env.document.hidden=true
  online.receive({...shot,id:'other'})
  assert.deepEqual(draws,[[shot.origin,shot.direction]])
  assert.equal(online.sendCannon(shot.origin,shot.direction),false)
})
