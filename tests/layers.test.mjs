import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {Driver,Camera,collisions} from '../public/src/driver.js'
import {specs} from '../public/src/actors.js'
import {Journey,landmarkViews} from '../public/src/journey.js'
import {Patrol} from '../public/src/patrol.js'
import {busPath} from '../public/src/traffic.js'
import {bays,forecourtSolids,buildForecourt} from '../public/src/parking.js'
import {Mesh} from '../public/src/mesh.js'
import {closestSegment,distance} from '../public/src/math.js'
import {signalSupport} from '../public/src/scenery.js'

const paths=w.data.lines.map(line=>busPath(w,line))
const lower={x:-693,z:759,lift:0,heading:1.698}
const upper={x:-693,z:759,lift:8.2,heading:-2.885}
test('signal supports at the foot of ramps and throughout town clear every carriageway',()=>{
  for(const p of w.signals)for(const side of [-1,1]){
    const base=signalSupport(w,p,side)
    assert.ok(base,'no verge for '+p.s.index)
    const {x,z}=base
    assert.ok(Number.isFinite(x+z)&&!w.hitBuilding(x,z,.35)&&!w.wet(x,z))
    for(const s of w.roads.at(x,z)){
      if(!s.kind)continue
      assert.ok(closestSegment(x,z,s.ax,s.az,s.bx,s.bz).d>=s.width/2+.3,'signal in '+s.index)
    }
  }
})
function session(t){
  t.mock.method(Journey.prototype,'save',()=>{})
  const driver=new Driver(w,null)
  const j=new Journey(w,driver,{paths})
  return {driver,j}
}

test('each of 34 map starts admits every garage model on the selected level',t=>{
  const {driver,j}=session(t)
  assert.equal(j.places.length,34)
  assert.ok(j.places.some(p=>p.id==='loop'&&p.driveway))
  assert.equal(Object.keys(specs).length,58)
  for(const p of j.places)for(const type of Object.keys(specs)){
    driver.type=type
    const spawn=driver.roadSpot(p,p.heading,true)
    assert.ok(spawn,p.id+' '+type)
    assert.ok(w.inside(spawn.x,spawn.z)&&distance(spawn,p)<3)
    assert.ok(Math.abs(spawn.lift-p.lift)<.25)
    assert.equal(driver.hitAt(spawn.x,spawn.z,spawn.heading,spawn.lift),'')
  }
  for(const id of ['nanum','office','hanyang','nonghyup','lips105','bu5','bu505']){
    const p=j.places.find(p=>p.id===id)
    j.travel(p)
    assert.equal(j.lookAt,landmarkViews[id])
    assert.ok(distance(driver,j.lookAt)<40)
  }
  assert.equal(j.places.find(p=>p.id==='office').roadIndex,470)
  for(const [id,road] of [['ramp',588],['exit',131],['seoyang',754],['gyori',105]]){
    const p=j.places.find(p=>p.id===id)
    assert.equal(p.roadIndex,road)
    assert.equal(p.lift>7,id==='exit')
  }
})

test('하얀이집 has a separate Gwangdeok-ro stop facing 505, clear of the original 503 stop',t=>{
  const {driver,j}=session(t)
  const home=j.places.find(p=>p.id==='bu505'),old=j.places.find(p=>p.id==='bu5')
  assert.equal(home.name,'하얀이집')
  assert.equal(old.name,'화순부영5차')
  assert.equal(home.road,'광덕로')
  assert.ok(distance(old,home)>45)
  j.travel(home)
  const b=w.buildings.find(b=>b.name==='화순부영5차 505동')
  assert.ok(Math.abs(j.lookAt.x-b.x0)<.5&&Math.abs(j.lookAt.z-b.z)<1)
  assert.ok(driver.x<b.x0&&distance(driver,j.lookAt)<24)
  assert.ok(w.route(old,home).length>=2)
  j.update(.1)
  assert.ok(j.visited.has('bu505')&&!j.visited.has('bu5'))
})

test('at a crossing, recovery and guidance stay on the selected carriageway',()=>{
  const player=new Driver(w,null)
  for(const [p,q,index,name] of [[lower,upper,560,'오성로'],[upper,lower,427,'화보로']]){
    assert.equal(w.streetAt(p,25,true).s.name,name)
    assert.equal(w.roadFor(p).s.index,index)
    const path=w.route(p,q)
    assert.ok(path.length>12,'changing levels needs a route through a ramp')
    player.teleport(p)
    player.reset()
    assert.ok(Math.abs(player.lift-p.lift)<.2)
    assert.equal(w.roadFor(player).s.index,index)
  }
})

test('an overhead marker neither completes navigation nor counts as a visit from below',t=>{
  const {driver,j}=session(t)
  const marker={...upper,roadIndex:427,id:'overhead',name:'화보로'}
  j.places=[marker]
  driver.teleport(lower)
  j.goTo(marker);j.update(1)
  assert.equal(j.target,marker)
  assert.ok(!j.visited.has(marker.id))
  driver.teleport(upper);j.update(1)
  assert.equal(j.target,null)
  assert.ok(j.visited.has(marker.id))
})

test('patrol cannot see through the slab or detain the player on the other road',()=>{
  const p=new Patrol(w,{near:[],parked:[]})
  const player={...lower,type:'sport',speed:0}
  p.report('take')
  p.cars.push({...upper,type:'sedan',speed:0,hold:8})
  for(let i=0;i<48;i++)p.update(player,.1)
  assert.equal(p.level,1);assert.equal(p.visible,false);assert.equal(p.halt,0)
  assert.ok(p.hidden>4)
})

test('responding patrol maintains continuous altitude on both Hwabo-ro and Oseong-ro',t=>{
  const {driver,j}=session(t)
  for(const id of ['flyover','underpass']){
    j.travel(j.places.find(p=>p.id===id))
    const patrol=new Patrol(w,{near:[],parked:[]})
    patrol.report('take')
    let samples=0
    for(let i=0;i<150&&patrol.level;i++){
      patrol.update(driver,.1)
      const car=patrol.cars[0]
      if(!car)continue
      assert.ok(Math.abs(car.lift-driver.lift)<.3)
      assert.ok(Math.abs(car.y-w.height(car.x,car.z)-car.lift)<.01)
      samples++
    }
    assert.ok(samples>50)
    assert.equal(patrol.level,0)
    assert.equal(driver.lift>7,id==='flyover')
  }
})

test('high chase view stays below the girders while a bus passes under Hwabo-ro',()=>{
  const player=new Driver(w,null)
  player.type='bus'
  player.teleport(lower)
  const cam=new Camera(w,player)
  cam.mode=1;cam.up=.43
  let seen=0
  for(let x=-714;x<-653;x+=.4){
    const p=w.nearest(x,759,20,s=>s.index===560||s.index===367)
    player.teleport({x:p.x,z:p.z,heading:p.s.angle+(p.s.dx<0?Math.PI:0),lift:0})
    cam.yaw=player.heading
    cam.follow(player,1/60,1.6)
    const [a,y,b]=cam.eye,deck=w.viaducts.nearestDeck(a,b,0,null,-1)
    if(deck){seen++;assert.ok(y-w.height(a,b)<deck.lift-1.95)}
  }
  assert.ok(seen>20)
})

test('the chase camera clears the solid ramp behind the Hwabo-ro service lane',()=>{
  const player=new Driver(w,null),road=w.nearest(-711,1071.5,5,s=>s.index===802)
  player.teleport({x:road.x,z:road.z,heading:road.s.angle,roadIndex:802})
  const cam=new Camera(w,player)
  for(const aspect of [1.65,.46])for(const mode of [0,1]){
    cam.mode=mode
    for(let i=0;i<45;i++)cam.follow(player,1/60,aspect)
    const [x,y,z]=cam.eye,wall=w.viaducts.nearestDeck(x,z,.45,null,-1)
    assert.ok(!wall||wall.s.bridge||y>w.height(x,z)+wall.lift+.2)
    assert.ok(cam.camDist>4,'keep the car in view')
  }
})

test('the church has eight off-road spaces, clear door approaches and solid carport posts',()=>{
  const lot=bays.filter(b=>b.z>600&&b.z<650&&b.x<0)
  assert.equal(lot.length,8)
  const driver=new Driver(w,null)
  for(const p of lot){
    driver.type=p.type||'sport'
    assert.ok(p.z+p.length/2<626)
    assert.equal(driver.hitAt(p.x,p.z,p.heading,0),'')
    const road=w.nearest(p.x,p.z,40,s=>s.kind>0)
    assert.ok(road.d>road.s.width/2+2.8)
    for(const other of lot)if(other!==p)assert.ok(!collisions({...p,type:driver.type},{...other,type:other.type||'sport'},.05))
  }
  for(const [x,z] of forecourtSolids)assert.ok(w.hitBuilding(x,z,.05))
  for(let z=629;z<640;z+=.2)assert.equal(w.blocked(-150.7,z,.4),'')
  const mesh=new Mesh()
  buildForecourt(mesh,w)
  assert.ok(mesh.count>2000&&mesh.count<15000)
  for(let i=0;i<mesh.count;i++){
    const x=mesh.f[i*6],y=mesh.f[i*6+1],z=mesh.f[i*6+2]
    assert.ok(Number.isFinite(x+y+z))
    if(y-w.height(x,z)>4.5)continue
    const s=w.nearest(x,z,7,v=>v.kind>0)
    if(s)assert.ok(s.d>s.s.width/2,'solid or garden on road at '+x+' '+z)
  }
})
