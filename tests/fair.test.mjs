import assert from 'node:assert/strict'
import test from 'node:test'
import {world} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'
import {inRing,pose} from '../public/src/math.js'
import {drawFair} from '../public/src/fair-art.js'
import {thrillRides} from '../public/src/thrill.js'
import {wheelFrame} from '../public/src/fair-models.js'
import {paintFair,paintFairMap} from '../public/src/fair-paint.js'
import {fair,fairRoads,fairRides,fairSolids,fairPlace,fairGateRoad,onFair,wheelRig,
  fairBoardSlot,fairSeat,fairCamera,rideAngle,rideOrigin,wheelCabin,carouselHorse,shipFrame} from '../public/src/fair.js'

const [wheel,carousel,ship]=fairRides
const at=(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]
const near=(a,b,eps=.002)=>Math.abs(a-b)<eps
const same=(a,b,eps=.002)=>assert.ok(a.every((v,i)=>near(v,b[i],eps)),a+' / '+b)
const boxOf=b=>[Math.min(...b.ring.filter((_,i)=>i%2===0)),Math.max(...b.ring.filter((_,i)=>i%2===0)),
  Math.min(...b.ring.filter((_,i)=>i%2===1)),Math.max(...b.ring.filter((_,i)=>i%2===1))]

test('the fair occupies reachable dry land west of Gwangdeok-ro, clear of mapped roads and buildings',()=>{
  const [[gx,gz]]=fairRoads[0].points
  const gate=world.nearest(gx,gz,.1,s=>s.index===fairGateRoad)
  assert.ok(gate&&gate.s.a.component===world.mainComponent)
  assert.equal(gate.s.name,'광덕로')
  assert.ok(onFair(fairPlace.x,fairPlace.z)&&world.inside(fair.x,fair.z))
  assert.equal(world.blocked(fairPlace.x,fairPlace.z,3),'')
  const heights=[]
  for(let x=fair.x-60;x<=fair.x+60;x+=10)for(let z=fair.z-40;z<=fair.z+40;z+=8){
    assert.ok(onFair(x,z))
    assert.ok(world.inside(x,z)&&!world.wet(x,z))
    assert.equal(world.nearest(x,z,4),null)
    heights.push(world.height(x,z))
  }
  assert.ok(Math.max(...heights)-Math.min(...heights)<2.0)
  assert.ok(world.buildings.every(b=>b.x1<fair.x-60||b.x0>fair.x+60||b.z1<fair.z-40||b.z0>fair.z+40))
  for(let x=988;x<=1117;x+=.8)assert.equal(world.blocked(x,1444,.45),'','west promenade at '+x)
  for(const r of fairRides){
    assert.ok(onFair(r.board.x,r.board.z))
    assert.equal(world.blocked(r.board.x,r.board.z,1),'',r.id+' return platform')
  }
  for(const s of fairSolids){
    const [a,b,c,d]=boxOf(s)
    assert.ok(a< b&&c<d&&s.height>0&&inRing(s.ring,(a+b)*.5,(c+d)*.5))
    assert.ok(a>=fair.x-60&&b<=fair.x+60&&c>=fair.z-40&&d<=fair.z+40)
  }
})
test('the three thrill rides share dry, walkable paths from the promenade and have solid foundations',()=>{
  for(let x=998;x<=1054;x+=3)for(let z=1361;z<=1405;z+=3){
    assert.ok(onFair(x,z)&&world.inside(x,z)&&!world.wet(x,z))
    assert.equal(world.nearest(x,z,5),null)
  }
  for(const ride of thrillRides){
    const {x,z}=ride.board
    assert.ok(onFair(x,z)&&world.isPracticePavement(x,z))
    assert.equal(world.blocked(x,z,.6),'')
    for(const solid of ride.solids){
      const [x0,x1,z0,z1]=boxOf(solid)
      assert.ok(world.blocked((x0+x1)/2,(z0+z1)/2,.2))
    }
  }
  const walks=[[[1041,1444],[1041,1428.5],[1030,1429],[1030,1413],[1026,1392]],[[1074,1444],[1074,1453.5]]]
  for(const walk of walks)for(let i=1;i<walk.length;i++){
    const [x,z]=walk[i-1],[endX,endZ]=walk[i]
    for(let j=0;j<60;j++)assert.equal(world.blocked(x+(endX-x)*j/60,z+(endZ-z)*j/60,.48),'')
  }
})
test('all 44 individual seats are distinct, cycle smoothly on the shared clock, and return to their exact pose',()=>{
  assert.deepEqual(fairRides.map(r=>r.slots),[24,10,10])
  for(const r of fairRides){
    const seen=new Set(),time=1789103317.23
    for(let i=0;i<r.slots;i++){
      const p=fairSeat(world,r,time,i),again=fairSeat(world,r,time+r.duration,i),end=fairSeat(world,r,time+.016,i)
      same([p.x,p.y,p.z],[again.x,again.y,again.z])
      assert.ok(p.y-world.height(p.x,p.z)>.45)
      assert.ok(Math.hypot(p.x-end.x,p.y-end.y,p.z-end.z)<.24)
      seen.add([p.x,p.y,p.z].map(v=>v.toFixed(2)).join('/'))
      for(const fp of [true,false])for(const aspect of [.46,1.78]){
        const cam=fairCamera(world,r,time,i,fp,aspect)
        assert.ok(cam.eye[1]>world.height(cam.eye[0],cam.eye[2])+.50)
        assert.ok([...cam.target,...cam.eye,cam.fov,cam.fx,cam.fz].every(Number.isFinite))
        assert.ok(near(Math.hypot(cam.fx,cam.fz),1))
        if(fp)assert.ok(Math.hypot(cam.eye[0]-p.x,cam.eye[1]-p.hipsY,cam.eye[2]-p.z)<1)
      }
    }
    assert.equal(seen.size,r.slots)
    const occupied=[]
    for(let i=0;i<r.slots;i++){
      const slot=fairBoardSlot(world,r.id,time,occupied)
      assert.ok(slot>=0&&!occupied.includes(slot))
      occupied.push(slot)
    }
    assert.equal(fairBoardSlot(world,r.id,time,occupied),-1)
  }
})
test('wheel supports clear the east cabins and the exterior camera as each passenger leaves the platform',()=>{
  const m=new Mesh()
  wheelFrame(m)
  for(let i=0;i<m.count;i++){
    const [x,y,z]=m.f.subarray(i*6,i*6+3)
    if(y<1.6||Math.hypot(x,y-wheelRig.height)<2)continue
    assert.ok(z< -1.6)
  }
})
test('wheel gondolas counterrotate and carousel and pendulum seats stay attached to their transformed geometry',()=>{
  const start=1912345678
  for(let dt=0;dt<48;dt+=.41){
    const t=start+dt,wa=rideAngle(wheel,t),ca=rideAngle(carousel,t),sa=rideAngle(ship,t)
    for(let i=0;i<wheel.slots;i++){
      const cabin=wheelCabin(world,wheel,wa,i%12),p=fairSeat(world,wheel,t,i)
      const axleOffset=Math.hypot((cabin.x-wheel.x)*Math.cos(wheel.heading)+(cabin.z-wheel.z)*Math.sin(wheel.heading),
        cabin.y-rideOrigin(world,wheel)-wheelRig.height)
      assert.ok(near(axleOffset,wheelRig.radius));assert.equal(p.roll,0)
      assert.ok(near(-(cabin.x-wheel.x)*Math.sin(wheel.heading)+(cabin.z-wheel.z)*Math.cos(wheel.heading),wheelRig.axleDepth))
      same([p.x,p.hipsY,p.z],at(pose(cabin.x,cabin.y,cabin.z,cabin.heading),i<12?-.43:.43,-1.76,-.28))
    }
    for(let i=0;i<10;i++){
      const h=carouselHorse(world,carousel,ca,i),p=fairSeat(world,carousel,t,i)
      same([p.x,p.hipsY,p.z],at(pose(h.x,h.y,h.z,h.heading),0,1.18,.06))
      const f=shipFrame(world,ship,sa),q=fairSeat(world,ship,t,i)
      same([q.x,q.hipsY,q.z],at(f.model,(Math.floor(i/2)-2)*1.66,-11.7+.66,(i%2?1:-1)*.7))
    }
  }
})
function capture(){
  const models=new Map(),objects=[],signs=[]
  const actors={r:{push:(m,model)=>objects.push({m,model})},
    geometry(key,builder){
      if(!models.has(key)){const m=new Mesh();builder(m);models.set(key,m)}
      return models.get(key)
    },
    atlas:{writer:m=>(a,b,d,e,s)=>{signs.push(s);m.quad(a,b,d,e,'#ffffff',7)}}}
  return {actors,models,objects,signs}
}
test('fair art shares each ride mesh, lights and signs, hides the first-person rider, and culls distant views',()=>{
  const {actors,models,objects,signs}=capture()
  const guest={id:'carousel',slot:1,outfit:2},local={id:'ship',slot:3,outfit:1}
  drawFair(actors,world,fair,12345,local,[guest])
  const count=models.size
  assert.ok(objects.length<=34)
  assert.ok(objects.reduce((sum,{m})=>sum+m.count/3,0)<44000)
  for(const name of ['화순 별빛랜드','매표소','별빛 팝콘',...fairRides.map(r=>r.name)])assert.ok(signs.includes(name))
  for(const mesh of models.values()){
    for(let i=0;i<mesh.count;i++)for(let k=0;k<3;k++)assert.ok(Number.isFinite(mesh.f[i*6+k]))
  }
  const has=(key)=>objects.some(o=>o.m===models.get('fair-'+key))
  assert.ok(has('passenger-1')&&has('equestrian-2'))
  objects.length=0
  drawFair(actors,world,fair,12346,{...local,firstPerson:true},[guest])
  assert.equal(models.size,count);assert.ok(!has('passenger-1')&&has('equestrian-2'))
  objects.length=0
  drawFair(actors,world,{x:0,z:0},12347);assert.equal(objects.length,0)
})
test('terrain and map share the entrance and boarding marks and skip tiles outside the fair',()=>{
  const log=[],ctx=new Proxy({},{get(o,id){return (...args)=>log.push([id,...args])},set(){return true}})
  for(const paint of [()=>paintFair(ctx,fair.x,fair.z,130,true),()=>paintFairMap(ctx,fair.x-128,fair.z-128,256,.54)]){
    log.length=0;paint()
    assert.ok(log[0][0]==='save'&&log.at(-1)[0]==='restore')
    assert.ok(log.some(a=>a[0]==='moveTo'&&a[1]===988&&a[2]===1444))
    for(const r of [...fairRides,...thrillRides])assert.ok(log.some(a=>a[0]==='arc'&&a[1]===r.board.x&&a[2]===r.board.z))
  }
  paintFair(null,0,0,10,true);paintFairMap(null,0,0,64,.5);paintFairMap(null,fair.x,fair.z,128,.01)
})
