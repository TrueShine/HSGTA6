import test from 'node:test'
import assert from 'node:assert/strict'
import {DriveHistory,highlightMoments,replayAvailable} from '../public/src/replay.js'
import {Renderer} from '../public/src/renderer.js'
import {Driver} from '../public/src/driver.js'
import {world} from './fixture.mjs'
import {bumperNumber,court} from '../public/src/bumper.js'

function setup(){
  const player=new Driver(world,null)
  const g={time:0,weather:4,games:{mode:''},rides:{},player,
    traffic:{near:[],parked:[],people:[]},online:{peers:new Map()},
    fair:{guests:[],time:184945782}}
  const clip=new DriveHistory()
  function record(time){
    g.time=time
    g.fair.time=184945782+time
    clip.record(g)
  }
  return {g,clip,player,record}
}
test('12 seconds at bounded frequency, real Driver, no unbounded actors or writable live data',()=>{
  const {g,clip,player:p,record}=setup()
  assert.equal(clip.read(0),null)
  for(let frame=0;frame<=26*120;frame++){
    p.speed=10;p.z=350-frame/12
    record(frame/120)
  }
  assert.ok(clip.duration>11.92&&clip.duration<=12.000001)
  assert.ok(clip.frames.length<=289)
  assert.ok(clip.read(-9).time>=13.99999)
  assert.equal(clip.read(99).time,26)
  assert.equal(clip.read(0).weather,4)
  for(let i=0;i<81;i++){
    const actor={x:p.x+i,z:p.z,y:p.y,type:'sport',heading:0,path:world}
    g.traffic.near.push(actor);g.traffic.parked.push(actor);g.traffic.people.push(actor)
    g.online.peers.set(i,{...actor,ready:true,name:'private',voice:{},messages:['test']})
  }
  record(26.1)
  const end=clip.read(99)
  assert.equal(end.near.length,26);assert.equal(end.parked.length,20)
  assert.equal(end.people.length,18);assert.equal(end.peers.length,9)
  assert.ok(end.near.every(v=>!v.path&&!v.w&&v.x-p.x<=25))
  assert.ok(end.peers.every(v=>!v.name&&!v.voice&&!v.messages))
  assert.doesNotThrow(()=>JSON.stringify(end))
})
test('an off-camera car keeps the same plate while seeking and never mutates the live car',()=>{
  const {g,clip,player:p,record}=setup()
  const parked=Object.freeze({x:p.x+20,z:p.z,type:'sport',heading:0})
  g.traffic.parked.push(parked)
  record(0);record(.1);record(.2)
  const plate=clip.read(.2).parked[0].registration
  assert.ok(plate)
  assert.equal(clip.read(.034).parked[0].registration,plate)
  assert.equal(parked.registration,undefined)
})

test('poses interpolate through the angle seam and preserve identity on list reorder',()=>{
  const {g,clip,player:p,record}=setup()
  const a={x:p.x,y:p.y,z:p.z,speed:5,type:'morning',heading:0}
  const b={...a,x:a.x+17,type:'bus'}
  g.traffic.near=[a,b]
  Object.assign(p,{heading:Math.PI-.1,wheel:2*Math.PI-.1,speed:20})
  record(0)
  p.heading=-Math.PI+.1;p.wheel=.1;p.speed=30
  g.traffic.near.reverse();a.x+=1;b.x+=2
  record(.05)
  const mid=clip.read(.025)
  assert.ok(Math.abs(Math.abs(mid.player.heading)-Math.PI)<1e-6)
  assert.ok(Math.abs(Math.sin(mid.player.wheel))<1e-5)
  assert.equal(mid.player.speed,25)
  assert.equal(mid.near[0].type,'morning')
  assert.equal(mid.near[0].x,a.x-.5);assert.equal(mid.near[1].x,b.x-1)
  assert.equal(mid.fairTime,184945782.025)
  assert.deepEqual(clip.read(.025),mid)
})
test('parked cars, mounted jumps, damage and bumper hits survive backwards seeking',()=>{
  const {g,clip,player:p,record}=setup()
  Object.assign(p,{walking:true,mount:'pig',car:{type:'sport',x:p.x,z:p.z,heading:2,damage:[1,2,3,4]}})
  for(const [i,jump] of [0,.12,.42,.68,.49,.22,0].entries()){p.jump=jump;record(i/10)}
  const moments=highlightMoments(clip.frames)
  assert.equal(moments.length,1)
  assert.equal(moments[0].at,.3)
  p.car.damage.fill(9);p.car.x+=3
  const apex=clip.read(.3).player
  assert.deepEqual(apex.car.damage,[1,2,3,4]);assert.equal(apex.car.x,p.x)
  assert.ok(Math.abs(apex.jump-.68)<1e-6)
  const cars=[{x:court.x,z:court.z,heading:.45,slot:0,hit:0},{x:court.x,z:court.z+4,heading:3,slot:1,hit:0}]
  g.fair.active={};g.fair.bumper={models:first=>cars.map(v=>({...v,firstPerson:first}))}
  Object.assign(p,{mount:'',fair:bumperNumber,fairSlot:0})
  record(.7)
  assert.equal(clip.duration,0)
  cars[0].hit=1;cars[0].x+=.6;cars.reverse()
  record(.8)
  assert.equal(highlightMoments(clip.frames)[0].label,'충돌')
  assert.equal(clip.read(0).cars[0].hit,0)
  assert.equal(clip.read(.10).cars[1].hit,1)
  assert.equal(clip.read(.05).cars[0].slot,0)
  assert.ok(Math.abs(clip.read(.05).cars[0].hit-.5)<1e-5)
})
test('warps and seat changes reset the clip, matches and timed rides do not build one',()=>{
  const {g,clip,player:p,record}=setup()
  record(1);record(1.1);p.x+=700;record(1.2)
  assert.equal(clip.duration,0)
  for(const [obj,key,value] of [[g.games,'mode','tag'],[p,'passenger','friend'],[p,'riding','host'],
    [g.rides,'pending',true],[g.fair,'active',{id:'dragon'}]]){
    obj[key]=value
    assert.equal(replayAvailable(g),false)
    record(1.3)
    assert.equal(clip.frames.length,0)
    obj[key]=null
  }
  assert.equal(replayAvailable(g),true)
})
test('seeks rebuild only isolated tyre, dust and jet effects and paused frames do not accumulate',()=>{
  const {player:p}=setup(),calls=[]
  const queue=key=>({count:7,next:7,update(...args){calls.push([key,...args.slice(-2)])}})
  const live={skidmarks:queue('live'),dust:queue('live'),thrusters:queue('live')}
  const fx={skidmarks:queue('mark'),dust:queue('dust'),thrusters:queue('jet'),rain:queue('rain')}
  const options={trails:live,terrain:world,makeTrails:()=>fx}
  const update=(t,clip)=>Renderer.prototype.updateTrails.call(options,p,null,t,false,clip)
  const history=[{player:p,time:0},{player:p,time:9},{player:p,time:10},{player:p,time:11}]
  assert.equal(update(10,{rewind:true,history}),fx)
  assert.deepEqual(calls.filter(a=>a[0]==='jet'),[['jet',9,true],['jet',10,false]])
  calls.length=0
  update(10,{history})
  assert.equal(calls.length,0)
  update(9,{history})
  assert.deepEqual(calls.filter(a=>a[0]==='jet'),[['jet',9,true]])
  assert.equal(live.skidmarks.count,7);assert.equal(fx.skidmarks.count,0)
  assert.equal(update(11,null),live)
})
