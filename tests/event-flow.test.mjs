import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver,Camera} from '../public/src/driver.js'
import {Journey} from '../public/src/journey.js'
import {busPath} from '../public/src/traffic.js'
import {Challenges} from '../public/src/challenges.js'
import {DriveRoom} from '../worker/index.js'
import {shuffleCars,shuffleGates,shuffleGrid,shuffleRespawn,SHUFFLE_MS} from '../public/src/shuffle-course.js'
import {chickenGrid,chickenStops,CHICKEN_HOLD,CHICKEN_MS} from '../public/src/chicken.js'
import {taxiTarget} from '../public/src/taxi-course.js'

const paths=world.data.lines.map(line=>busPath(world,line))
function element(){
  const classes=new Set(),attributes=new Set()
  return {textContent:'',hidden:false,children:[],dataset:{},style:{},attributes,
    classList:{add:key=>classes.add(key),remove:key=>classes.delete(key),contains:key=>classes.has(key)},
    append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
    toggleAttribute(key,on){if(on)attributes.add(key);else attributes.delete(key)}}
}
function install(t,key,value){
  const old=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{configurable:true,value})
  t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
}
function game(t){
  const nodes=new Map(),stored=new Map(),sent=[],sounds=[]
  const node=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)}
  install(t,'document',{getElementById:node,createElement:element})
  install(t,'localStorage',{getItem:key=>stored.get(key)||null,setItem:(key,v)=>stored.set(key,v)})
  let now=50000
  t.mock.method(performance,'now',()=>now)
  t.mock.method(Math,'random',()=>.371)
  const p=new Driver(world,null)
  const j=new Journey(world,p,{paths})
  const net={id:'',names:[],peers:new Map(),dots:new Map(),send:data=>{sent.push(JSON.parse(data));return true}}
  const g={world,player:p,journey:j,cam:new Camera(world,p),online:net,sound:{play:s=>sounds.push(s)},
    patrol:{reset(){}},lobby:{dialog:{open:false},open(){this.dialog.open=true},close(){this.dialog.open=false}},
    ui:{tab:null,updateControls(){},rocketHUD(){},missions(){},toast(){},open(tab){this.tab=tab},close(){this.tab=null}}}
  const games=g.games=new Challenges(g)
  const tick=ms=>{now+=ms;j.update(Math.min(.2,ms/1000));games.tick(now)}
  // Feed ground positions along the same navigation polyline drawn to a driver,
  // keeping the real driver, event clock, journey and chassis changes active.
  function driveTo(target,speed=15,until=()=>false){
    const path=[...j.route,target]
    assert.ok(j.route.length>=2,'GPS route is present')
    for(const dest of path){
      const from={x:p.x,z:p.z},dx=dest.x-from.x,dz=dest.z-from.z,length=Math.hypot(dx,dz)
      if(length<.01)continue
      const samples=Math.ceil(length/4),heading=Math.atan2(dx,-dz)
      for(let i=1;i<=samples;i++){
        p.x=from.x+dx*i/samples;p.z=from.z+dz*i/samples;p.heading=heading;p.speed=speed
        p.steer=.14;p.lateral=.18;p.setHeight()
        const before={heading,life:p.life,x:p.x,z:p.z}
        tick(length/samples/speed*1000)
        if(until())return before
      }
    }
  }
  return {p,j,g,net,games,events:games.events,stored,sounds,sent,node,tick,driveTo,now:()=>now}
}
const sameSpot=(p,q)=>assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.02,'driver is at the selected spot')
const savedRecords=s=>JSON.parse(s.stored.get('hs-drive-progress-v1')).records
const tag={players:[],it:'',immuneMs:0}
const taxi={players:[],phase:'waiting',remainingMs:0}
const shuffle={phase:'waiting',seed:913846,remainingMs:0,players:[]}
const board=(race,other=taxi)=>({op:'games',tag,taxi:other,shuffle:race})

test('a solo racer transforms in motion, recovers at the last gate and keeps the quicker complete run',t=>{
  const s=game(t),{games,events,p,j,g}=s
  p.change('dawn','#123359',126)
  Object.assign(p,{registration:'167가 1947',canopy:.7,canopyTarget:1,damage:[0,0,.18,.12],crush:.18,boost:.57})
  const original={x:p.x,z:p.z,heading:p.heading,life:p.life}
  g.cam.mode=3
  function lap(extra){
    games.choose('race')
    assert.equal(games.held,true);assert.equal(s.node('eventCount').textContent,'3')
    s.tick(2000);assert.equal(s.node('eventCount').textContent,'1')
    s.tick(1000);assert.equal(games.held,false)
    if(extra)s.tick(extra)
    const cars=events.cars.slice();assert.equal(new Set(cars).size,shuffleGates.length)
    for(const [i,gate] of shuffleGates.entries()){
      assert.equal(p.type,cars[i]);assert.equal(j.target.name,gate.name);assert.ok(j.target.event)
      if(i===3){
        p.teleport(shuffleGrid(0));s.tick(16)
        sameSpot(p,shuffleRespawn(3,0));assert.equal(events.step,3);assert.equal(j.target.name,gate.name)
      }
      const before=s.driveTo(gate,15,()=>!games.mode||events.step!==i)
      assert.ok(before,'crossed '+gate.name)
      if(i<shuffleGates.length-1){
        assert.equal(p.type,cars[i+1]);assert.equal(p.life,before.life)
        assert.equal(p.speed,15);assert.equal(p.heading,before.heading);assert.equal(p.steer,.14)
        assert.equal(j.target.name,shuffleGates[i+1].name)
      }
    }
    const result=events.result
    assert.ok(result.success);assert.equal(result.step,8);assert.equal(g.ui.tab,'eventResult')
    assert.equal(games.mode,'');assert.equal(j.target,null);assert.equal(p.racing,false)
    sameSpot(p,original);assert.equal(p.heading,original.heading);assert.ok(p.life>original.life)
    assert.equal(p.type,'dawn');assert.equal(p.registration,'167가 1947');assert.equal(p.tune,126)
    assert.deepEqual(p.damage,[0,0,.18,.12]);assert.equal(p.crush,.18);assert.equal(p.boost,.57)
    assert.equal(p.canopy,.7);assert.equal(p.canopyTarget,1);assert.equal(g.cam.mode,3)
    return result
  }
  const first=lap(0)
  assert.equal(first.best,true);assert.equal(savedRecords(s).race,first.elapsed)
  const second=lap(2300)
  assert.equal(second.best,false);assert.ok(second.elapsed>first.elapsed)
  assert.equal(second.record,first.elapsed);assert.equal(savedRecords(s).race,first.elapsed)
})

test('online gates and rank come from the room, and changing to taxi restores the original car afterwards',t=>{
  const s=game(t),{net,games,events,p,j}=s
  p.change('m4','#173769',173)
  const original={x:p.x,z:p.z},me={id:'abc',name:'나',slot:0,step:0,rank:2,elapsedMs:null,recovering:false}
  const friend={...me,id:'def',name:'친구',slot:1,rank:1}
  games.choose('shuffle');assert.equal(s.g.lobby.dialog.open,true)
  Object.assign(net,{id:me.id,name:me.name,names:[me.name,friend.name]})
  games.connected();assert.deepEqual(s.sent.at(-1),{op:'play',mode:'shuffle'})
  const push=(phase,remainingMs,you,other)=>net.onGames(board({...shuffle,phase,remainingMs,players:[you,other]}))
  push('waiting',0,me,friend);assert.equal(games.mode,'shuffle');assert.ok(games.held)
  push('countdown',5000,me,friend);s.tick(5000)
  push('race',SHUFFLE_MS,me,friend);s.tick(30)
  assert.equal(games.held,false);assert.equal(p.type,shuffleCars(shuffle.seed)[0])
  assert.match(s.node('matchTitle').textContent,/^2위/)
  assert.match(s.node('raceStandings').children[0].children[0].textContent,/1위.*친구/)
  s.driveTo(shuffleGates[0]);assert.equal(events.step,0,'crossing locally waits for the server')
  push('race',SHUFFLE_MS-7000,{...me,step:1,rank:1},{...friend,rank:2})
  assert.equal(p.type,shuffleCars(shuffle.seed)[1]);assert.equal(j.target.name,shuffleGates[1].name)
  push('race',SHUFFLE_MS-8000,{...me,step:1,recovering:true},friend)
  sameSpot(p,shuffleRespawn(1,me.slot))
  games.choose('taxi');assert.deepEqual(s.sent.at(-1),{op:'play',mode:'taxi'})
  net.onGames(board(shuffle,{phase:'waiting',remainingMs:0,players:[{...me,score:0}]}))
  assert.equal(games.mode,'taxi');assert.equal(p.racing,false);assert.equal(p.taxi,true)
  assert.equal(j.target.name,taxiTarget(0).name);assert.ok(s.node('eventMeter').hidden)
  games.leave();assert.deepEqual(s.sent.at(-1),{op:'play',mode:''})
  sameSpot(p,original);assert.equal(p.type,'m4');assert.equal(p.tune,173)
})

test('loaded chicken is visible after pickup, loses pieces on impact and awards a personal best only for delivery',t=>{
  const s=game(t),{games,events,p,j}=s
  p.change('countryman','#80634f',71)
  p.interact();assert.ok(p.walking)
  const parked=p.car,starting={x:p.x,z:p.z}
  games.choose('chicken')
  assert.equal(p.type,'rexton');sameSpot(p,chickenGrid());assert.equal(j.target.name,chickenStops[0].name)
  assert.equal(p.walking,false);assert.ok(!p.delivery)
  s.driveTo(chickenStops[0]);p.speed=0;p.lateral=0;s.tick(60);s.tick(CHICKEN_HOLD-1)
  assert.equal(events.delivery.phase,'pickup')
  s.tick(1);assert.equal(p.delivery,true);assert.equal(j.target.name,chickenStops[1].name)
  p.shock=.74;events.impact(s.now())
  assert.equal(events.delivery.pieces,6)
  s.driveTo(chickenStops[1],19);p.speed=0;p.lateral=0;s.tick(16);s.tick(CHICKEN_HOLD)
  const success=events.result
  assert.ok(success)
  assert.equal(success.success,true);assert.equal(success.pieces,6);assert.ok(success.tip>0)
  assert.equal(success.score,6*1500+success.tip);assert.equal(savedRecords(s).chicken,success.score)
  assert.equal(games.mode,'');assert.equal(p.delivery,false);assert.equal(p.walking,true)
  sameSpot(p,starting);assert.equal(p.car,parked);assert.equal(parked.tune,71)
  games.choose('chicken');s.tick(CHICKEN_MS+16)
  assert.equal(events.result.success,false);assert.match(events.result.reason,/시간/)
  assert.equal(savedRecords(s).chicken,success.score);assert.equal(events.result.record,success.score)
  assert.equal(p.car,parked)
})

test('a late standings update while leaving an online race cannot replace the local delivery just selected',t=>{
  const s=game(t),{games,net,p}=s
  const me={id:'local',name:'나',slot:0,step:0,rank:1,elapsedMs:null}
  Object.assign(net,{id:me.id,name:me.name,names:[me.name]})
  const oldBoard=board({...shuffle,phase:'race',remainingMs:120000,players:[me]})
  net.onGames(oldBoard)
  assert.equal(games.mode,'shuffle')
  games.choose('chicken');assert.equal(games.mode,'chicken')
  assert.deepEqual(s.sent.at(-1),{op:'play',mode:''})
  net.onGames(oldBoard)
  net.onGames(board(shuffle))
  assert.equal(games.mode,'chicken');assert.equal(p.type,'rexton')
  assert.equal(s.j.target.name,chickenStops[0].name)
})

test('online final places survive result publication and closing the results restores the car',t=>{
  const s=game(t),{games,net,events,p}=s
  p.change('morning','#597764',72)
  const me={id:'me',name:'나',slot:1,step:7,rank:2,elapsedMs:null},other={...me,id:'other',name:'친구',slot:0,rank:1}
  Object.assign(net,{id:me.id,name:me.name,names:[me.name,other.name]})
  net.onGames(board({...shuffle,phase:'race',remainingMs:10000,players:[me,other]}))
  const mine={...me,step:8,elapsedMs:230123},theirs={...other,step:8,elapsedMs:225001}
  net.onGames(board({...shuffle,phase:'finish',remainingMs:12000,players:[mine,theirs]}))
  assert.ok(games.held);assert.equal(s.j.target,null)
  net.onGames(board(shuffle))
  assert.equal(games.mode,'');assert.equal(p.type,'morning');assert.equal(p.tune,72)
  assert.deepEqual(events.result.players.map(r=>r.name),['친구','나'])
  assert.equal(events.result.success,true);assert.equal(events.result.rank,2);assert.equal(events.result.elapsed,mine.elapsedMs)
})

test('accelerating from the race grid through the first physical gate changes chassis without a teleport',t=>{
  const s=game(t),{games,events,p,j}=s
  games.choose('race');s.tick(3000)
  const life=p.life,first=p.type
  for(let i=0;i<60*30&&events.step===0;i++){
    p.update({forward:1,turn:0},1/60,p.heading)
    s.tick(1000/60)
  }
  assert.equal(events.step,1);assert.equal(p.life,life)
  assert.notEqual(p.type,first);assert.equal(p.type,events.cars[1])
  assert.ok(p.speed>4);assert.equal(j.target.name,shuffleGates[1].name)
})

test('the room confirms a moving driver crossing the first gate and the client keeps driving the shared next car',async t=>{
  const s=game(t),{net,games,events,p}=s
  t.mock.method(Date,'now',s.now)
  const room=new DriveRoom({getWebSockets:()=>[],acceptWebSocket(){},storage:{async setAlarm(){}},waitUntil(){}})
  function socket(onGames){
    return {readyState:1,serializeAttachment(v){this.data=structuredClone(v)},deserializeAttachment(){return this.data},
      send(raw){const m=JSON.parse(raw);if(m.op==='games')onGames(m)},close(){this.readyState=3},accept(){}}
  }
  const a=socket(m=>net.onGames(m)),other=socket(()=>{})
  room.connect(a,'내차');room.connect(other,'친구')
  Object.assign(net,{id:a.data.id,name:a.data.name,names:[a.data.name,other.data.name],
    send(raw){room.webSocketMessage(a,raw);return true}})
  games.choose('shuffle')
  room.webSocketMessage(other,JSON.stringify({op:'play',mode:'shuffle'}))
  const state=()=>net.send(JSON.stringify({op:'state',state:{x:p.x,y:p.y,z:p.z,lift:p.lift,speed:p.speed,
    heading:p.heading,type:p.type,life:p.life,solid:true}}))
  state();assert.ok(games.held);s.tick(5000);await room.alarm()
  assert.equal(games.held,false)
  const models=shuffleCars(games.shuffle.seed),life=p.life
  assert.equal(p.type,models[0])
  for(let i=0;i<60*30&&events.step===0;i++){
    p.update({forward:1,turn:0},1/60,p.heading);s.tick(1000/60)
    if(i%6===0)state()
  }
  assert.equal(a.data.play.step,1);assert.equal(events.step,1)
  assert.equal(a.data.play.recovering,false);assert.equal(p.life,life);assert.ok(p.speed>4)
  assert.equal(p.type,models[1]);assert.equal(s.j.target.name,shuffleGates[1].name)
  state();assert.ok(!a.data.play.recovering)
})
