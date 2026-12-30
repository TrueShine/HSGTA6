import test from 'node:test'
import assert from 'node:assert/strict'
import {dropRide as tower} from '../public/src/drop-tower.js'
import {Mesh} from '../public/src/mesh.js'
import {inRing,wrap} from '../public/src/math.js'
import {world} from './fixture.mjs'

const near=(a,b,tol=.002)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const speed=(a,b,dt)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/dt
const samples=Array.from({length:Math.ceil(tower.duration*100)+1},(_,i)=>({t:i/100,...tower.status(i/100)}))

test('two free falls include a summit pause, independent acceleration and magnetic braking with a continuous handoff',()=>{
  assert.deepEqual([...new Set(samples.map(q=>q.label))],
    ['출발준비','상승중','정상대기','자유낙하','자기제동','재상승','낙하대기','재낙하','최종제동','복귀중','도착'])
  const summit=samples.filter(s=>s.label==='정상대기'),middle=samples.filter(s=>s.label==='낙하대기')
  assert.ok(summit.length>215&&middle.length>108)
  assert.ok(summit.every(s=>s.speed<.001&&s.height===70))
  assert.ok(middle.every(s=>s.speed<.001&&s.height===45))
  for(const [id,phase] of ['자유낙하','재낙하'].entries()){
    const q=samples.filter(s=>s.label===phase),first=q[0]
    assert.ok(first.speed<.01)
    assert.ok(q.at(-1).speed>(id?21:26))
    // Once released, the velocity changes by gravitational acceleration every second.
    const one=tower.status(first.t+.4),two=tower.status(first.t+1.4)
    near(two.speed-one.speed,9.81,.0005)
    near(one.height-two.height,one.speed+9.81/2,.0005)
  }
  near(tower.status(tower.duration).height,tower.status(0).height)
  assert.ok(samples.every(s=>s.height>=1.479&&s.height<=70.001&&s.speed>=0&&s.speed<=30))
  for(let i=2;i<samples.length;i++){
    // Detect frame teleports or a position/velocity kink at any transition.
    const acc=(samples[i].height-2*samples[i-1].height+samples[i-2].height)*10000
    assert.ok(Math.abs(acc)<34)
  }
  assert.deepEqual(tower.status(-20),tower.status(0))
  assert.deepEqual(tower.status(tower.duration+50),tower.status(tower.duration))
})
test('twelve seats rotate without intersecting and HUD speed matches the real 3D seat trajectory',()=>{
  for(const t of [0,2.7,13.1,20.1,23.53,25.98,30.35,39.65,tower.duration]){
    const seen=[]
    for(let i=0;i<tower.slots;i++){
      const s=tower.seat(world,t,i),last=tower.seat(world,t-.001,i),next=tower.seat(world,t+.001,i)
      near(Math.hypot(s.x-tower.x,s.z-tower.z),3.38)
      near(Math.atan2(s.x-tower.x,tower.z-s.z),wrap(s.heading),.0001)
      near(s.hipsY-s.y,.24)
      near(speed(last,next,.002),tower.status(t).speed,.001)
      assert.ok(s.y>world.height(s.x,s.z)+.90)
      for(const other of seen)assert.ok(Math.hypot(other.x-s.x,other.z-s.z)>1.7)
      seen.push(s)
    }
  }
  for(let i=0;i<tower.slots;i++){
    const a=tower.seat(world,0,i),b=tower.seat(world,tower.duration,i)
    near(a.x,b.x);near(a.y,b.y);near(a.z,b.z);near(wrap(a.heading-b.heading),0)
  }
})
test('onboard views stay outside the mast and keep a clear sight line above the station at every angle',()=>{
  for(let t=0;t<tower.duration;t+=.31)for(let i=0;i<tower.slots;i++){
    const s=tower.seat(world,t,i)
    for(const aspect of [.46,1.8])for(const onboard of [false,true]){
      const v=tower.camera(world,t,i,onboard,aspect)
      assert.ok([...v.eye,...v.target,v.fov].every(Number.isFinite))
      assert.ok(v.eye[1]>world.height(v.eye[0],v.eye[2])+.68)
      assert.ok(Math.hypot(v.eye[0]-tower.x,v.eye[2]-tower.z)>3.3)
      near(Math.hypot(v.fx,v.fz),1)
      if(onboard){
        assert.ok(Math.hypot(v.eye[0]-s.x,v.eye[2]-s.z)<.16);near(v.eye[1]-s.hipsY,.73)
        assert.ok(v.fx*Math.sin(s.heading)-v.fz*Math.cos(s.heading)>.99)
        assert.ok(v.target[1]<v.eye[1])
      }else{
        assert.ok(Math.hypot(v.target[0]-s.x,v.target[2]-s.z)<.16)
        if(tower.status(t).height<3.5)assert.ok(Math.hypot(v.eye[0]-tower.x,v.eye[2]-tower.z)<8)
      }
    }
  }
})
function fixture(){
  const meshes=new Map(),draws=[],signs=[]
  const a={geometry(key,build){if(!meshes.has(key)){const m=new Mesh();build(m);meshes.set(key,m)} return key},
    r:{push:(key,frame)=>draws.push({key,frame})},atlas:{writer:m=>(a,b,c,d,text,bg)=>{signs.push(text);m.quad(a,b,c,d,bg,8)}}}
  return {a,meshes,draws,signs}
}
test('the level station has an open return path and a 78 m mast, within a seven metre site',()=>{
  const {a,meshes,signs}=fixture()
  tower.draw(a,world,tower,0,[])
  assert.equal(signs[0],'번개 드롭')
  assert.equal(tower.board.heading,0)
  assert.equal(world.blocked(tower.board.x,tower.board.z,1.2),'')
  assert.equal(world.wet(tower.x,tower.z),false)
  for(const solid of tower.solids){
    assert.ok(solid.height>0&&inRing(solid.ring,tower.x,tower.z))
    assert.ok(!inRing(solid.ring,tower.board.x,tower.board.z))
  }
  for(const name of ['drop-tower','drop-station']){
    const m=meshes.get(name)
    let maxY=0
    for(let i=0;i<m.count;i++){
      const [x,y,z]=m.f.subarray(i*6,i*6+3)
      assert.ok(Number.isFinite(x+y+z)&&Math.hypot(x,z)<7)
      maxY=Math.max(maxY,y)
    }
    if(name==='drop-tower')assert.ok(maxY>77&&maxY<79)
  }
})
test('all chairs share a single rotating ring and wearers remain seated through a release',()=>{
  const {a,meshes,draws}=fixture()
  const users=[{slot:0,outfit:3,firstPerson:true},{slot:8,outfit:4},{slot:-1,outfit:0}]
  tower.draw(a,world,tower,24.9,users)
  assert.ok(draws.length<=10)
  assert.ok(draws.some(o=>o.key==='drop-chairs')&&draws.some(o=>o.key==='drop-bars-0'))
  assert.equal(draws.filter(d=>d.key.startsWith('drop-rider-')).length,1)
  const rider=draws.find(d=>d.key==='drop-rider-4')
  const p=tower.seat(world,24.9,8)
  near(rider.frame[12],p.x);near(rider.frame[13],p.hipsY);near(rider.frame[14],p.z)
  assert.ok([...meshes.values()].reduce((sum,m)=>sum+m.count/3,0)<20000)
  draws.length=0;tower.draw(a,world,tower,.82,[])
  assert.equal(draws.filter(d=>d.key==='drop-bar').length,12)
  draws.length=0;tower.draw(a,world,tower,tower.duration,[])
  assert.ok(draws.some(d=>d.key==='drop-bars-1'))
  draws.length=0;tower.draw(a,world,{x:tower.x+400,z:tower.z},8,users)
  assert.ok(draws.length<=4&&draws.some(d=>d.key==='drop-tower'))
  draws.length=0;tower.draw(a,world,{x:tower.x+980,z:tower.z},8,users);assert.equal(draws.length,0)
})

test('the hoist disconnects during free fall and its twin cables shorten and lengthen at the sheaves',()=>{
  const {a,draws}=fixture()
  for(const [t,held] of [[0,true],[15,true],[21,true],[24.9,false],[30.7,true],[39,false],[tower.duration,true]]){
    draws.length=0;tower.draw(a,world,tower,t,[])
    const lift=draws.find(d=>d.key==='drop-catch').frame,car=draws.find(d=>d.key==='drop-chairs').frame
    const ropes=draws.find(d=>d.key==='drop-cables').frame
    if(held)near(lift[13]-car[13],1.56)
    else assert.ok(lift[13]-car[13]>3)
    near(ropes[13]-lift[13],.48)
    assert.ok(ropes[5]>0)
    const mast=draws.find(d=>d.key==='drop-tower').frame
    near(ropes[13]+ropes[5]-mast[13],72.72)
  }
})
