import test from 'node:test'
import assert from 'node:assert/strict'
import {Online} from '../public/src/online.js'
import {specs} from '../public/src/actors.js'
import {Driver} from '../public/src/driver.js'
import {DriveRoom} from '../worker/index.js'
import {world} from './fixture.mjs'

const coast={forward:0,turn:0},brake={...coast,footBrake:true},accelerate={...coast,forward:1}
const east=Math.PI/2

// Advance two browser simulation loops, four ordered WebSocket channels and
// one room on the same deterministic clock. Each channel has its own jitter.
function driveTogether(t,poses,fps){
  let now=0
  const epoch=Date.UTC(2026,0,1),packets=[]
  t.mock.method(Date,'now',()=>epoch+Math.round(now))
  const room=new DriveRoom({getWebSockets:()=>[],acceptWebSocket(){},waitUntil(){},storage:{async setAlarm(){}}})
  function channel(delay,deliver){
    let serial=0,last=0
    return payload=>{
      last=Math.max(last,now+delay+(serial++%2?40:0))
      packets.push({at:last,run:()=>deliver(payload)})
    }
  }
  const players=poses.map((pose,index)=>{
    const effects=[],damage=[],confirmations=[]
    const p=new Driver(world,null,event=>{if(event==='impact')effects.push(now)})
    p.teleport({...pose,z:pose.z??1014})
    const online=new Online(()=>{},{performance:{now:()=>now},clearTimeout(){}})
    const down=channel(80,wire=>{
      const msg=JSON.parse(wire)
      if(msg.op==='bump')confirmations.push({now,msg})
      online.receive(msg)
    })
    const socket={readyState:1,send:down,serializeAttachment(){},close(code){assert.fail('unexpected disconnect '+code)}}
    const up=channel(index?80:10,wire=>{
      const msg=JSON.parse(wire)
      if(msg.op==='state')assert.ok(Math.abs(Date.now()-msg.sent)<200)
      room.webSocketMessage(socket,wire)
    })
    online.socket={readyState:1,bufferedAmount:0,send:up};online.lastChecked=-Infinity
    room.connect(socket,'테스트'+index)
    return {p,online,effects,confirmations,damage}
  })
  const advance=frames=>{
    for(let frame=0;frame<frames;frame++){
      now+=1000/fps
      packets.sort((a,b)=>a.at-b.at)
      while(packets.length&&packets[0].at<=now)packets.shift().run()
      players.forEach(owner=>{
        const {p,online}=owner
        const steps=Math.ceil(60/fps)
        for(let i=0;i<steps;i++)p.update(owner.input??coast,1/(fps*steps),p.heading)
        const before=p.crush||0
        online.update(p,1/fps)
        if((p.crush||0)>before)owner.damage.push({now,delta:p.crush-before})
      })
    }
  }
  advance(fps*2)
  assert.ok(players.every(o=>o.online.peers.size===1))
  return {players,advance}
}

for(const fps of [30,60]){
  test('a braking occupied car remains in front while the other driver holds the accelerator at '+fps+' fps',t=>{
    const {players:[rear,front],advance}=driveTogether(t,[{x:-132,heading:east},{x:-118,heading:east}],fps)
    rear.input=accelerate;front.input=brake
    let minimumGap=Infinity
    for(let i=0;i<6*fps;i++){
      advance(1)
      minimumGap=Math.min(minimumGap,front.p.x-rear.p.x)
    }
    const bumperGap=minimumGap-(specs[rear.p.type].length+specs[front.p.type].length)/2
    assert.ok(bumperGap>-.10,'bumpers penetrated by '+(-bumperGap)+' metres')
    assert.ok(front.p.x>-117,'the struck driver must receive momentum')
    for(const owner of [rear,front])assert.ok(owner.effects.length>0&&owner.damage.length>0)
  })
}
test('two approaching drivers both rebound and take damage once with a delayed room confirmation',t=>{
  const {players,advance}=driveTogether(t,[{x:-141,heading:east},{x:-99,heading:-east}],60)
  for(const {p} of players)p.speed=23
  advance(126)
  for(const owner of players){
    assert.ok(owner.p.speed<0)
    assert.equal(owner.damage.length,1,'one body deformation per owner')
    assert.equal(owner.effects.length,1)
  }
  assert.ok(players.every(o=>o.confirmations.some(c=>c.now>o.damage[0].now)),
    'each owner must receive the room confirmation after local damage')
})
test('striking an occupied car from the side pushes its owner sideways at 30 fps',t=>{
  const {players:[hitter,target],advance}=driveTogether(t,[{x:-130,heading:east},{x:-108,heading:0}],30)
  hitter.p.speed=22;target.input=brake
  advance(56)
  assert.ok(target.p.x>-107,'sideways displacement of the stationary car')
  for(const owner of [hitter,target])assert.ok(owner.p.damage.length>=4)
  assert.ok(target.p.x-hitter.p.x>1,'the striking car must remain on the incoming side')
})
