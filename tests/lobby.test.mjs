import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver,SPAWN} from '../public/src/driver.js'
import {world} from './fixture.mjs'
import {loopStart} from '../public/src/loop.js'
import {westStart} from '../public/src/rocket-pad.js'
import {onlineNames} from '../public/src/online.js'
import {driverMarkers} from '../public/src/map.js'
import {staggerSpawn,tagPoint,tagSlot} from '../public/src/lobby.js'

test('ten drivers selecting the same street together spread over distinct valid starts',()=>{
  const initial=new Driver(world,null)
  const peers=new Map(onlineNames.map(name=>[name,{...initial,name,ready:true}]))
  const starts=[]
  for(const name of onlineNames){
    const p=new Driver(world,null)
    const o={name,names:onlineNames,peers}
    assert.equal(staggerSpawn(p,o),name!==onlineNames[0])
    assert.equal(p.hitAt(p.x,p.z,p.heading,p.lift),'')
    assert.ok(starts.every(other=>Math.hypot(p.x-other.x,p.z-other.z)>6))
    starts.push(p)
  }
  const p=new Driver(world,null)
  p.speed=5
  assert.equal(staggerSpawn(p,{name:onlineNames[1],names:onlineNames,peers}),false)
  assert.equal(p.x,SPAWN.x)
})
for(const start of [loopStart,westStart])test('ten drivers and a returning host face the loop gate at x='+start.x,()=>{
  const peers=new Map(),p=new Driver(world,null),dir=Math.sign(start.heading)
  for(const name of onlineNames){
    p.teleport(start)
    assert.equal(staggerSpawn(p,{name,names:onlineNames,peers}),peers.size>0)
    assert.equal(p.heading,start.heading)
    assert.equal(p.z,start.z)
    const offset=(p.x-start.x)*dir
    assert.ok(offset>=-7&&offset<=56)
    assert.ok([...peers.values()].every(peer=>Math.abs(peer.x-p.x)>=7))
    peers.set(name,{name,x:p.x,y:p.y,z:p.z,type:p.type,ready:true})
  }
  const name=onlineNames[0]
  peers.delete(name)
  peers.get(onlineNames[1]).x=start.x
  p.teleport(start)
  assert.ok(staggerSpawn(p,{name,names:onlineNames,peers},true))
  assert.equal(p.x,start.x-7*dir)
})
test('radar prefers the live position and includes distant drivers without the local driver',()=>{
  const online={id:'me',peers:new Map([['a',{x:5,z:0,name:'찌',ready:true}]]),
    dots:new Map([['me',{x:0,z:0}],['a',{x:1,z:1}],['b',{x:40,z:5,name:'뽕'}]])}
  const v={s:1,cx:50,cy:50,h:100,w:100,x:0,z:0,cos:1,sin:0}
  assert.deepEqual(driverMarkers(online,v),[{id:'a',x:55,y:50,name:'찌'},{id:'b',x:90,y:55,name:'뽕'}])
  online.id=''
  assert.deepEqual(driverMarkers(online,v),[])
})
test('walking labels rise on jump and vehicle labels follow roof height and clip behind the eye',()=>{
  const m=[1,0,0,0,0,1,0,0,0,0,0,-1,0,0,0,0]
  const p={x:0,y:0,z:-10,type:'sport',walking:true,jump:0}
  const ground=tagPoint(p,m).y
  assert.ok(tagPoint({...p,jump:1},m).y>ground)
  assert.ok(tagPoint({...p,walking:false,type:'semi'},m).y>ground)
  assert.equal(tagPoint({...p,z:1},m),null)
})

test('overlapping nicknames stack above cars and stay on a phone screen',()=>{
  for(const y of [15,460]){
    const placed=[]
    for(const name of [...onlineNames,'화순드라이버']){
      const t=tagSlot(7,y,name,placed,390,844)
      assert.ok(t.x>=t.half&&t.y>=36&&t.y<=840)
      assert.ok(placed.every(slot=>t===slot||Math.abs(t.y-slot.y)>=31))
    }
  }
})

test('only active tag opponents get off-screen bearings on the small map',()=>{
  const v={x:0,z:0,s:1,cx:110,cy:80,w:220,h:150,cos:1,sin:0}
  const online={id:'me',tag:{it:'it',players:[{id:'it'},{id:'me'},{id:'runner'}]},
    dots:new Map([['it',{x:900,z:0}],['runner',{x:-800,z:240}],['other',{x:0,z:-900}]]),peers:new Map()}
  assert.deepEqual(driverMarkers(online,v),[])
  let m=driverMarkers(online,v,true)
  assert.equal(m.length,1);assert.equal(m[0].id,'it');assert.equal(m[0].edge,0)
  assert.equal(m[0].x,v.w-13)
  online.tag.it='me'
  m=driverMarkers(online,v,true)
  assert.deepEqual(m.map(p=>p.id),['it','runner'])
  assert.ok(m[1].edge>Math.PI/2)
  online.id='observer'
  assert.deepEqual(driverMarkers(online,v,true),[])
})
