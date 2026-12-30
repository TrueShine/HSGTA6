import test from 'node:test'
import assert from 'node:assert/strict'
import {DriveRoom} from '../worker/index.js'
import {readMessage} from '../worker/protocol.js'

function connect(t){
  const sockets=[]
  let now=1900000000000
  t.mock.method(Date,'now',()=>now)
  const ctx={getWebSockets:()=>sockets.filter(s=>s.readyState===1),acceptWebSocket:s=>sockets.push(s),
    storage:{async setAlarm(){}},waitUntil(){}}
  let room=new DriveRoom(ctx)
  const add=name=>{
    const s={readyState:1,messages:[],send(v){this.messages.push(JSON.parse(v))},close(){this.readyState=3},
      serializeAttachment(v){this.data=structuredClone(v)},deserializeAttachment(){return structuredClone(this.data)},accept(){}}
    room.connect(s,name);return s
  }
  const emit=(s,payload)=>room.webSocketMessage(s,JSON.stringify(payload))
  return {add,emit,step:ms=>{now+=ms},wake:()=>{room=new DriveRoom(ctx)},raw:(s,text)=>room.webSocketMessage(s,text)}
}
const chat=text=>({op:'chat',text})
const read=text=>readMessage(JSON.stringify(chat(text)))

test('chat counts Unicode code points, composes Korean and keeps family emoji joined',()=>{
  const emoji='🏎️',family='👩‍👩‍👧'
  assert.equal(read(' \t'+'한글'.normalize('NFD')+'  '+family+'\n🏎️\u202e\u0001\u2066 ').text,'한글 '+family+' '+emoji)
  assert.equal(read('🚗'.repeat(100)).text,'🚗'.repeat(100))
  for(const text of ['🚗'.repeat(101),null,9,{},[],false,'\u202e \u200b \u200d','\ud800','   '])assert.equal(read(text).text,'')
  assert.equal(read('괜찮아\u0000  좋아').text,'괜찮아 좋아')
  assert.equal(read('<b>친구</b>').text,'<b>친구</b>')
})

test('a chat broadcast includes the sender and distant peers, attributes names in the room and has no replay',t=>{
  const g=connect(t),a=g.add('레이서'),b=g.add('동승자'),c=g.add('관람객')
  for(const [s,x] of [[a,0],[b,4200],[c,-3200]])g.emit(s,{op:'state',state:{x,y:1,z:0,heading:0}})
  assert.deepEqual(a.data.links,[])
  const lines=['하얀이집에서 출발!','🏎️ 출발했어']
  for(const text of lines)g.emit(a,{op:'chat',id:c.data.id,name:'가짜',text})
  for(const s of [a,b,c]){
    assert.deepEqual(s.messages.filter(p=>p.op==='chat'),lines.map(text=>({op:'chat',id:a.data.id,name:a.data.name,text})))
    assert.ok(!lines.some(text=>JSON.stringify(s.data).includes(text)))
  }
  g.wake()
  const late=g.add('새친구')
  assert.ok(!late.messages.some(p=>p.op==='chat'))
  g.emit(b,chat('안녕!'))
  assert.equal(late.messages.findLast(p=>p.op==='chat').name,'동승자')
})

test('invalid or flooding chat stays private, preserves the connection and spends its own allowance',t=>{
  const g=connect(t),a=g.add('친구'),b=g.add('이웃')
  g.emit(a,{op:'chat',text:123})
  g.raw(a,'{"op":"chat","text":')
  g.emit(a,chat('🚗'.repeat(101)))
  g.emit(a,chat('x'.repeat(25000)))
  assert.equal(a.messages.filter(m=>m.op==='chatError'&&m.reason==='invalid').length,4)
  assert.ok(!b.messages.some(m=>m.op==='chat'||m.op==='chatError'))
  g.wake()
  for(let i=0;i<30;i++)g.emit(a,chat('대기'))
  assert.equal(a.messages.filter(m=>m.op==='chatError'&&m.reason==='slow').length,1)
  assert.equal(a.readyState,1)
  assert.equal(a.data.tokens,24);assert.equal(a.data.rtcTokens,undefined)
  g.emit(a,{op:'state',state:{x:0,y:3,z:0,heading:0}})
  assert.equal(a.data.tokens,23)
  g.step(999);g.emit(a,chat('아직'));g.step(1);g.emit(a,chat('지금'))
  assert.deepEqual(b.messages.filter(m=>m.op==='chat').map(m=>m.text),['지금'])
  g.emit(b,chat('별도 한도'));assert.equal(a.messages.at(-1).text,'별도 한도')
  g.step(4000)
  for(let i=0;i<5;i++)g.emit(a,chat('연속'+i))
  assert.deepEqual(b.messages.filter(m=>m.text?.startsWith('연속')).map(m=>m.text),['연속0','연속1','연속2','연속3'])
})
