import assert from 'node:assert/strict'
import test from 'node:test'
import {Cannon,reloadTime} from '../public/src/cannon.js'
import {tickImpacts} from '../public/src/impact.js'
import {Driver,Camera} from '../public/src/driver.js'
import {vehicleFrame} from '../public/src/actors.js'
import {world} from './fixture.mjs'
import {loop} from '../public/src/loop.js'

function setup(w={},traffic={near:[],parked:[]}){
  const gun=new Cannon(),events=[]
  const p={x:0,z:0,y:0,heading:0,lift:0,type:'tank',shock:0,traffic,
    w:{height:()=>0,blocked:()=>'',...w},emit:event=>events.push(event)}
  return {p,gun,events}
}
function untilHit(gun,p,shot,hz=30){
  for(let i=0;i<hz*2&&shot.hitAge===null;i++)gun.update(p,1/hz)
  assert.ok(shot.hitAge!==null,'contact before projectile expires')
}

test('only a live occupied tank can fire, once per reload, and effects expire',()=>{
  const {gun,p,events}=setup()
  for(const change of [{walking:true},{fall:{}},{flight:{}},{wreck:{}},{demo:{}},{type:'apc'},{type:'sport'}]){
    assert.equal(gun.fire({...p,...change}),null)
  }
  const shell=gun.fire(p)
  assert.ok(shell.local&&p.shock>0)
  assert.deepEqual(events,['cannon'])
  assert.equal(gun.fire(p),null)
  gun.update(p,reloadTime-.01)
  assert.equal(gun.fire(p),null)
  gun.update(p,.02)
  assert.ok(gun.fire(p))
  gun.update(p,2);gun.update(p,2)
  assert.equal(gun.shots.length,0)
  assert.equal(events.filter(e=>e==='cannon').length,2)
})

test('sight and ground hits follow the barrel in all directions, including sloping terrain',()=>{
  for(const angle of [0,1.2,Math.PI,-1.57]){
    const {p,gun}=setup({height:(x,z)=>.08*x-.05*z})
    p.heading=angle
    gun.update(p,0)
    const m=vehicleFrame(p.w,p),shot=gun.fire(p)
    for(let i=0;i<3;i++)assert.ok(Math.abs(shot.origin[i]-(m[12+i]+m[4+i]*2.03-m[8+i]*4.315))<.001)
    const aim=gun.sight.point
    untilHit(gun,p,shot,15)
    const [x,y,z]=shot.position
    assert.ok(Math.hypot(x-aim[0],z-aim[2])<.3)
    assert.ok(Math.abs(y-p.w.height(x,z))<.1)
    assert.ok(Math.hypot(x,z)>25)
  }
})

test('a thin wall stops a shot before a vehicle even at low frame rates or with the barrel inside it',()=>{
  for(const wall of [-3.85,-20.68]){
    const v={x:0,y:0,z:-32,heading:0,type:'sport'}
    const {gun,p}=setup({hitBuilding:(x,z,r)=>Math.abs(z-wall)<r},{near:[v],parked:[]})
    const shot=gun.fire(p)
    untilHit(gun,p,shot,10)
    assert.ok(Math.abs(shot.position[2]-wall)<.16)
    assert.equal(v.damage,undefined)
  }
})

test('a local hit dents and moves traffic and two direct hits trigger the existing wreck sequence',()=>{
  const v={x:0,y:0,z:-29,heading:Math.PI/2,speed:0,type:'sport',lift:0}
  const {gun,p,events}=setup({},{near:[],parked:[v]})
  gun.update(p,.01);assert.ok(gun.sight.vehicle)
  for(let k=0;k<2;k++){
    const shot=gun.fire(p)
    untilHit(gun,p,shot)
    assert.ok(Math.abs(shot.position[2]-v.z)<1.3)
    assert.ok(v.impact.vz<0&&v.smoking&&v.damage.length>0)
    gun.update(p,reloadTime)
  }
  assert.ok(events.includes('shellHit'))
  for(let k=0;k<80;k++)tickImpacts(p,1/60,()=>false)
  assert.ok(v.z< -29&&v.wreck)
})

test('remote shots stay visual, and traffic on another level is left alone',()=>{
  const v={x:0,y:0,z:-31,heading:0,type:'x5',speed:2}
  const {gun,p}=setup({},{near:[v],parked:[]})
  const sender=new Cannon().fire(p)
  const shot=gun.launch(sender.origin,sender.direction)
  untilHit(gun,p,shot)
  assert.ok(shot.position[2]>-31)
  assert.equal(v.damage,undefined);assert.equal(v.speed,2)
  v.y=8
  const local=gun.fire(p)
  untilHit(gun,p,local)
  assert.ok(local.position[2]<-38)
  assert.equal(v.damage,undefined)
})

test('shots clear a high bridge, strike raised asphalt or splash on open water',()=>{
  for(const lift of [8,2]){
    const {gun,p,events}=setup({wet:()=>true,viaducts:{surface:()=>0,
      nearestDeck:(x,z)=>z< -22&&z> -27?{s:{bridge:true},lift}:null}})
    const shot=gun.fire(p)
    untilHit(gun,p,shot)
    assert.equal(shot.water,lift===8)
    assert.equal(events.at(-1),lift===8?'splash':'shellHit')
    assert.ok(lift===8?shot.position[2]<-30:Math.abs(shot.position[2]+22)<.3)
  }
})

test('the real Hwasun loop and tank chase view use the rendered elevations',()=>{
  const p=new Driver(world,null),gun=new Cannon()
  p.type='tank';p.teleport({x:loop.x-30,z:loop.z,heading:Math.PI/2})
  const camera=new Camera(world,p);camera.update(p,.016,1.78)
  assert.ok(camera.eye[1]>p.y+4.5)
  const shot=gun.fire(p)
  untilHit(gun,p,shot)
  assert.ok(shot.position[0]<loop.x-4&&shot.position[0]>loop.x-14)
})
