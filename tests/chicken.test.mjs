import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver,collisions} from '../public/src/driver.js'
import {Mesh} from '../public/src/mesh.js'
import {distance,inRing,ringsDistance} from '../public/src/math.js'
import {CHICKEN_HOLD,CHICKEN_MS,CHICKEN_RADIUS,chickenVehicle,chickenCart,chickenRecipient,chickenCartSolid,chickenStart,chickenGrid,
  chickenStops,createDelivery,tickDelivery,impactDelivery,deliveryHeat,deliveryTip} from '../public/src/chicken.js'
import {drawDeliveryBox,drawChicken} from '../public/src/chicken-art.js'

const stop=(i)=>({...chickenStops[i],type:chickenVehicle,life:1,speed:0,lateral:0,crush:0})
const pickedUp=()=>{
  const run=createDelivery(0),p=stop(0)
  assert.equal(tickDelivery(run,p,0),'')
  assert.equal(tickDelivery(run,p,CHICKEN_HOLD),'pickup')
  return {run,p}
}
const drive=(run,p,path,t)=>{
  for(const target of path){
    const from={x:p.x,z:p.z},steps=Math.ceil(distance(from,target)/2.94)
    for(let j=1;j<=steps;j++){
      p.x=from.x+(target.x-from.x)*j/steps;p.z=from.z+(target.z-from.z)*j/steps
      p.y=world.height(p.x,p.z);p.speed=21
      assert.equal(tickDelivery(run,p,t+=140),'')
    }
  }
  return t
}

test('market pickup, doorstep, sign and truck grid leave the real roads and buildings usable',()=>{
  const truck=new Driver(world,null);truck.type=chickenVehicle
  const slots=Array.from({length:10},(_,i)=>({...chickenGrid(i),type:truck.type}))
  assert.deepEqual(chickenGrid(0),chickenStart)
  for(const [i,s] of slots.entries()){
    const street=world.roadFor(s,30)
    assert.equal(street.s.name,'시장길')
    assert.ok(street.d+1.0<street.s.width/2)
    assert.equal(truck.hitAt(s.x,s.z,s.heading,0),'')
    for(const other of slots.slice(i+1))assert.equal(collisions(s,other,.4),false)
  }
  for(const [i,s] of chickenStops.entries()){
    assert.equal(world.roadFor(s,30).s.name,i===0?'시장길':'광덕로')
    assert.ok(Math.abs(s.y-world.height(s.x,s.z))<.025)
    assert.equal(truck.hitAt(s.x,s.z,s.heading,0),'')
  }
  const ring=chickenCartSolid.ring
  for(let i=0;i<ring.length;i+=2){
    const [x,z]=ring.slice(i,i+2),s=world.navPoint(x,z,30)
    assert.ok(s.d>s.s.width/2+.6)
    assert.ok(!world.wet(x,z))
    assert.ok(!world.buildings.some(b=>inRing(b.ring,x,z)||ringsDistance(b.ring,x,z)<.45))
  }
  assert.ok(inRing(ring,chickenCart.x,chickenCart.z))
  assert.ok(ringsDistance(ring,chickenStops[0].x,chickenStops[0].z)>4.2)
  assert.ok(!world.blocked(chickenRecipient.x,chickenRecipient.z,.5))
  const s=world.roadFor(chickenRecipient,25)
  assert.ok(s.d>s.s.width/2+.5)
  assert.ok(world.buildings.some(b=>b.name==='화순부영5차 505동'&&distance(b,chickenRecipient)<48))
  const rr=world.route(...chickenStops)
  const metres=rr.slice(1).reduce((n,p,i)=>n+distance(p,rr[i]),0)
  assert.ok(rr.length>=12&&metres>1000&&metres<1600)
})
test('one full delivery follows the GPS itinerary and pays for intact pieces and warmth exactly once',()=>{
  const run=createDelivery(0),p={...stop(0),...chickenStart,y:world.height(chickenStart.x,chickenStart.z)}
  let t=0
  assert.equal(tickDelivery(run,p,t),'')
  t=drive(run,p,[...world.route(chickenStart,chickenStops[0]),chickenStops[0]],t);p.speed=0
  assert.equal(tickDelivery(run,p,t+=100),'')
  assert.equal(tickDelivery(run,p,t+=CHICKEN_HOLD),'pickup')
  assert.equal(deliveryHeat(run,t),84);assert.equal(deliveryTip(run,t),6000)
  t=drive(run,p,[...world.route(...chickenStops),chickenStops[1]],t);p.speed=0
  assert.equal(tickDelivery(run,p,t+=100),'')
  assert.equal(tickDelivery(run,p,t+=CHICKEN_HOLD),'finish')
  assert.equal(run.pieces,8);assert.ok(deliveryHeat(run,t)>45&&deliveryHeat(run,t)<84)
  assert.equal(run.score,run.pieces*1500+deliveryTip(run,t))
  const score=run.score,heat=deliveryHeat(run,t)
  assert.equal(tickDelivery(run,p,t+CHICKEN_MS),'');assert.equal(deliveryHeat(run,t+CHICKEN_MS),heat)
  assert.equal(score,run.score)
})
test('loading and delivery each require the right truck to remain stopped on the street level for one second',()=>{
  const run=createDelivery(0),p=stop(0),step=(t,paused=false)=>tickDelivery(run,p,t,paused)
  assert.equal(step(0),'');assert.equal(step(600),'');assert.equal(run.hold,.6)
  p.speed=2;assert.equal(step(800),'');assert.equal(run.hold,0);p.speed=0
  assert.equal(step(1300),'');assert.equal(step(1450,true),'');assert.equal(step(1600),'')
  p.lift=8;p.y+=8;assert.equal(step(2400),'');assert.equal(run.hold,0);p.lift=0;p.y-=8
  assert.equal(step(2600),'');assert.equal(step(4200),'');assert.equal(run.hold,0)
  assert.equal(step(4600),'');assert.equal(step(5500),'');assert.equal(step(5600),'pickup')
  assert.ok(run.pickedAt===5600&&run.phase==='delivery')
  assert.equal(CHICKEN_RADIUS,6)
})
test('crashes spill pieces in proportion to the impact and a single collision is counted once',()=>{
  const {run,p}=pickedUp()
  assert.equal(impactDelivery(run,p,1200,2),0)
  assert.equal(impactDelivery(run,p,1500,5),1)
  p.crush=.10
  assert.equal(tickDelivery(run,p,1501),'')
  assert.equal(impactDelivery(run,p,1700,22),0);assert.equal(run.pieces,7)
  assert.equal(impactDelivery(run,p,2600,11),2);assert.equal(run.pieces,5)
  assert.equal(impactDelivery(run,p,3800,20),3);assert.equal(run.pieces,2)
  p.crush=.55;assert.equal(tickDelivery(run,p,5100),'failed')
  assert.equal(run.pieces,0);assert.equal(run.score,0);assert.equal(deliveryTip(run,5100),0)
  assert.match(run.reason,/쏟아/)
})
test('timeouts, respawns, fast travel and remote idle jumps cannot score',()=>{
  for(const fn of [
    (p)=>{p.life++},(p)=>Object.assign(p,stop(1)),(p)=>{p.walking=true},
    (p)=>{p.wreck={}},(p)=>{p.riding='someone'},(p)=>{p.type='bike'}]){
    const {run,p}=pickedUp();fn(p);assert.equal(tickDelivery(run,p,1400),'failed');assert.equal(run.score,0)
  }
  const {run,p}=pickedUp();assert.equal(tickDelivery(run,p,CHICKEN_MS),'failed');assert.equal(run.score,0)
  const other=pickedUp();Object.assign(other.p,stop(1));assert.equal(tickDelivery(other.run,other.p,70000,true),'failed')
})
const fakeActors=()=>{
  const cache=new Map(),calls=[],people=[],labels=[]
  const a={w:world,geometry:(key,build)=>{
    if(!cache.has(key)){const m=new Mesh();build(m);cache.set(key,m)}
    return key
  },atlas:{writer:m=>(a,b,c,d,label,bg)=>{labels.push(label);m.quad(a,b,c,d,bg||'#ffffff')}},
  r:{push:(key,frame)=>{assert.ok(frame.every(Number.isFinite));calls.push(key)}},
  person:p=>people.push(p)}
  return {a,cache,calls,people,labels}
}
test('local and remote cargo, warm market cart, spills and 505 resident use the appropriate scene and bounded geometry',()=>{
  const {a,cache,calls,people,labels}=fakeActors(),{run,p}=pickedUp()
  drawChicken(a,world,{...p,x:-9000},0)
  assert.equal(calls.length,0)
  drawChicken(a,world,p,1)
  assert.ok(calls.includes('market-chicken-cart'))
  assert.ok(calls.includes('chicken-steam'))
  assert.ok(labels.includes('픽업')&&labels.includes('별빛치킨'))
  drawChicken(a,world,p,1.1,createDelivery(0));assert.ok(calls.includes('chicken-stop-market'))
  impactDelivery(run,p,1200,12);tickDelivery(run,p,1350);drawChicken(a,world,p,1.35,run)
  assert.ok(calls.includes('market-chicken-cargo')&&calls.includes('chicken-spill'))
  Object.assign(p,stop(1));drawChicken(a,world,p,5,run)
  assert.ok(calls.includes('chicken-stop-home'));assert.deepEqual(people,[chickenRecipient])
  calls.length=0;drawDeliveryBox(a,p);assert.deepEqual(calls,['market-chicken-cargo'])
  drawDeliveryBox(a,{...p,type:'morning'});assert.equal(calls.length,1)
  for(const m of cache.values()){
    assert.ok(m.count>0&&m.count<24000)
    for(let i=0;i<m.count;i++)assert.ok(m.f.slice(i*6,i*6+3).every(Number.isFinite))
  }
})
