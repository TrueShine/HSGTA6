import test from 'node:test'
import assert from 'node:assert/strict'
import {DriveRoom} from '../worker/index.js'
import {readMessage} from '../worker/protocol.js'
import {shuffleCars,shuffleGates,shuffleGrid,shuffleRespawn,SHUFFLE_MS} from '../public/src/shuffle-course.js'
import {TAXI_MS} from '../public/src/taxi-course.js'

function session(t){
  let now=1900000000000
  t.mock.method(Date,'now',()=>now)
  const sockets=[],alarms=[]
  const ctx={getWebSockets:()=>sockets.filter(s=>s.readyState===1),acceptWebSocket:s=>sockets.push(s),
    storage:{setAlarm:async at=>{alarms.push(at)}},waitUntil(){}}
  let room=new DriveRoom(ctx)
  const send=(s,msg)=>room.webSocketMessage(s,JSON.stringify(msg))
  const add=name=>{
    const s={readyState:1,messages:[],send(v){this.messages.push(JSON.parse(v))},close(){this.readyState=3},
      serializeAttachment(v){this.data=structuredClone(v)},deserializeAttachment(){return structuredClone(this.data)},accept(){}}
    room.connect(s,name);return s
  }
  const race=s=>s.messages.findLast(m=>m.op==='games')?.shuffle
  const move=(s,spot,extra={})=>send(s,{op:'state',state:{x:spot.x,y:spot.y,z:spot.z,heading:spot.heading??0,
    type:shuffleCars(race(s).seed)[s.data.play?.step||0]||'morning',life:1,solid:true,speed:0,...extra}})
  const advance=(s,a,b,extra={})=>{
    const meters=Math.hypot(b.x-a.x,b.z-a.z),parts=Math.ceil(meters/11)
    for(let i=1;i<=parts;i++){
      now+=300
      move(s,{x:a.x+(b.x-a.x)*i/parts,y:a.y+(b.y-a.y)*i/parts,z:a.z+(b.z-a.z)*i/parts},{speed:37,...extra})
    }
  }
  const peep=(s,msg)=>s.messages.findLast(v=>v.op===msg)
  return {add,send,move,advance,race,alarms,peep,step:ms=>{now+=ms},now:()=>now,
    play:(s,mode)=>send(s,{op:'play',mode}),alarm:()=>room.alarm(),resume:()=>{room=new DriveRoom(ctx)},
    close:s=>{s.readyState=3;room.webSocketClose(s)}}
}

test('race and taxi clocks are independent and countdown resumes or cancels with the grid',async t=>{
  const g=session(t),a=g.add('가'),b=g.add('나'),c=g.add('다'),d=g.add('라')
  assert.deepEqual(readMessage(JSON.stringify({op:'play',mode:'shuffle',seed:7,step:8})),{op:'play',mode:'shuffle'})
  g.play(c,'taxi');g.play(d,'taxi');g.step(800)
  g.play(a,'shuffle');assert.equal(g.race(a).phase,'waiting')
  g.play(b,'shuffle')
  let race=g.race(a);const seed=race.seed
  assert.equal(race.phase,'countdown');assert.equal(race.remainingMs,5000)
  assert.equal(g.peep(a,'games').taxi.remainingMs,4200)
  g.step(1000);g.play(b,'')
  assert.equal(g.race(a).phase,'waiting');assert.equal(g.race(a).remainingMs,0)
  g.play(b,'shuffle');g.step(1100);g.resume()
  const watcher=g.add('관객')
  assert.equal(g.race(watcher).seed,seed)
  assert.equal(g.race(watcher).remainingMs,3900)
  g.step(2100);await g.alarm()
  assert.equal(g.peep(watcher,'games').taxi.phase,'race')
  assert.equal(g.peep(watcher,'games').taxi.remainingMs,TAXI_MS)
  assert.equal(g.race(watcher).remainingMs,1800)
  g.step(1800);await g.alarm()
  assert.equal(g.race(watcher).phase,'race')
  assert.equal(g.race(watcher).remainingMs,SHUFFLE_MS)
  assert.equal(g.peep(watcher,'games').taxi.remainingMs,TAXI_MS-1800)
  g.play(c,'shuffle')
  assert.equal(c.data.play.mode,'taxi','a rejected race entry retains the original match')
  g.play(watcher,'shuffle')
  assert.equal(watcher.data.play,undefined)
  assert.deepEqual(g.race(watcher).players.map(p=>p.slot),[0,1])
})

test('only a valid ground journey from the grid advances gates and a wreck returns to the last gate',async t=>{
  const g=session(t),a=g.add('뽕'),b=g.add('화'),grid=shuffleGrid(0)
  g.play(a,'shuffle');g.play(b,'shuffle')
  const cars=shuffleCars(g.race(a).seed)
  g.move(a,grid);g.step(5000);await g.alarm()
  g.move(a,shuffleGates[0],{speed:58})
  assert.equal(g.race(a).players[0].recovering,true,'a first teleport cannot arm a checkpoint')
  g.step(200);g.move(a,shuffleGates[0]);assert.equal(a.data.play.step,0)
  g.step(200);g.move(a,grid);assert.equal(g.race(a).players[0].recovering,false)
  g.advance(a,grid,shuffleGates[0],{type:cars[0]})
  assert.equal(a.data.play.step,1)
  g.resume()
  const resume=shuffleRespawn(1,0),gate=shuffleGates[1]
  g.step(200);g.move(a,shuffleGates[0],{type:cars[0],speed:20})
  assert.equal(a.data.play.recovering,false,'old chassis packets are expected while the server reply travels')
  g.step(180);g.move(a,{...shuffleGates[0],z:shuffleGates[0].z-4},{type:cars[1]})
  g.step(180);g.move(a,gate,{type:cars[1],solid:false})
  g.step(180);g.move(a,gate,{type:cars[1]})
  assert.equal(a.data.play.step,1);assert.equal(g.race(a).players[0].recovering,true)
  g.step(180);g.move(a,resume,{type:cars[1],life:2})
  assert.equal(a.data.play.recovering,false)
  g.advance(a,resume,gate,{type:cars[1],life:2})
  assert.equal(g.race(a).players[0].step,2)
  g.step(200);g.move(a,gate,{type:cars[2],explosion:0,solid:false,life:2})
  g.step(180);g.move(a,grid,{type:cars[2],life:3})
  assert.equal(g.race(a).players[0].recovering,true)
  assert.equal(a.data.play.step,2)
  g.step(180);g.move(a,shuffleRespawn(2,0),{type:cars[2],life:3})
  assert.equal(g.race(a).players[0].recovering,false)
})

test('finishers keep their official places after disconnect and the last finisher ends the race early',async t=>{
  const g=session(t),a=g.add('일등'),b=g.add('이등'),viewer=g.add('중계')
  g.play(a,'shuffle');g.play(b,'shuffle')
  g.move(a,shuffleGrid(0));g.move(b,shuffleGrid(1))
  g.step(5000);await g.alarm()
  const start=g.now()
  const finish=(s,slot)=>{
    for(const [i,target] of shuffleGates.entries()){
      g.advance(s,i?shuffleGates[i-1]:shuffleGrid(slot),target,{type:shuffleCars(g.race(s).seed)[i]})
      assert.equal(s.data.play.step,i+1)
    }
  }
  finish(a,0)
  const first=g.race(viewer).players[0]
  assert.equal(first.rank,1);assert.ok(first.elapsedMs>0&&first.elapsedMs<=g.now()-start)
  assert.equal(g.race(viewer).phase,'race')
  g.send(viewer,{op:'ping'});g.resume();g.close(a)
  assert.equal(g.race(b).players[0].rank,2)
  finish(b,1)
  assert.equal(g.race(viewer).phase,'finish')
  assert.equal(g.race(viewer).remainingMs,12000)
  assert.equal(g.race(viewer).players[0].rank,2)
  assert.ok(g.race(viewer).players[0].elapsedMs>first.elapsedMs)
  g.resume();g.step(12000);await g.alarm()
  assert.deepEqual(g.race(viewer),{phase:'waiting',seed:0,remainingMs:0,players:[]})
  g.play(b,'shuffle')
  const next=g.race(viewer)
  assert.equal(next.phase,'waiting');assert.equal(next.players[0].step,0)
})

test('an unfinished race times out and freezes standings before the results clear',async t=>{
  const g=session(t),a=g.add('앞'),b=g.add('뒤')
  g.play(a,'shuffle');g.play(b,'shuffle')
  g.move(a,shuffleGrid(0));g.move(b,shuffleGrid(1))
  g.step(5000);await g.alarm();const end=g.now()+SHUFFLE_MS
  g.advance(b,shuffleGrid(1),shuffleGates[0])
  while(g.now()<end){g.step(Math.min(45000,end-g.now()));g.send(a,{op:'ping'});g.send(b,{op:'ping'})}
  await g.alarm()
  assert.deepEqual(g.race(a).players.map(p=>[p.step,p.rank,p.elapsedMs]),[[0,2,null],[1,1,null]])
  g.close(b);g.resume()
  const viewer=g.add('구경')
  assert.equal(g.race(viewer).players[0].rank,2)
})

test('all ten racers share the same draw and a replacement before the start keeps everyone else in place',async t=>{
  const g=session(t),cars=Array.from({length:10},(_,i)=>g.add('레이서'+i))
  for(const s of cars)g.play(s,'shuffle')
  const board=g.race(cars[0])
  assert.deepEqual(board.players.map(p=>p.slot),[0,1,2,3,4,5,6,7,8,9])
  g.step(700);g.close(cars[4])
  const sub=g.add('교체');g.play(sub,'shuffle');cars[4]=sub
  assert.equal(sub.data.play.slot,4)
  for(const [i,s] of cars.entries()){
    assert.equal(s.data.play.slot,i)
    assert.equal(s.data.play.seed,board.seed)
    g.move(s,shuffleGrid(i))
  }
  g.step(4300);await g.alarm()
  for(const [i,s] of cars.entries()){
    const p=shuffleGrid(i)
    // A grid snapshot may be several seconds old when movement resumes.
    g.step(95);g.move(s,{...p,z:p.z-.18},{speed:1.8})
    assert.equal(s.data.play.tracked,true)
    assert.equal(s.data.play.recovering,false)
  }
})
