import test from 'node:test'
import assert from 'node:assert/strict'
import {Cannon,reloadTime} from '../public/src/cannon.js'
import {TargetRange} from '../public/src/target-range.js'
import {Mesh} from '../public/src/mesh.js'
import {world} from './fixture.mjs'
import {Driver} from '../public/src/driver.js'
import {targetPad} from '../public/src/airfield.js'

function game(heading=0,world={}){
  const w={height:()=>32,blocked:()=>'',...world},site={x:170,z:230,heading}
  const range=new TargetRange(w,site),gun=new Cannon(range),events=[]
  const p={...site,y:w.height(site.x,site.z),lift:0,type:'tank',w,emit:(...args)=>events.push(args)}
  return {gun,p,range,events}
}
function hit(gun,p,shot,dt=1/60){
  for(let n=0;n<200&&shot.hitAge===null;n++)gun.update(p,dt)
  assert.ok(shot.hitAge!==null)
}
function faceTarget(gun,p,t){
  p.heading=Math.atan2(t.x-p.x,p.z-t.z)
  gun.update(p,.081)
}
test('steering from the actual mountain pad can score 750 without moving or overshooting on release',()=>{
  const p=new Driver(world,null),range=new TargetRange(world,targetPad),gun=new Cannon(range)
  p.type='tank';p.teleport(targetPad)
  const turn=value=>{
    p.update({turn:value,forward:0},1/60,p.heading)
    gun.update(p,1/60)
  }
  for(const i of [2,3,4,1,0]){
    const board=range.targets[i]
    for(let frame=0;frame<180&&Math.abs(p.heading-board.heading)>.0045;frame++){
      turn(Math.sign(board.heading-p.heading))
    }
    const aim=p.heading
    for(let frame=0;frame<24;frame++)turn(0)
    assert.equal(p.heading,aim)
    assert.ok(gun.sight.target)
    hit(gun,p,gun.fire(p))
    assert.ok(board.down!==null)
    gun.update(p,reloadTime)
  }
  assert.equal(range.score,750)
  assert.deepEqual([p.x,p.z],[targetPad.x,targetPad.z])
})
test('all five painted discs can be hit with the ordinary tank from a rotated pad at 15 and 60 Hz',()=>{
  for(const [heading,dt] of [[.74,1/60],[-1.08,1/15]]){
    const {range,gun,p,events}=game(heading)
    assert.equal(range.total,5)
    for(const board of range.targets){
      faceTarget(gun,p,board)
      assert.ok(gun.sight.target)
      assert.equal(range.hits,range.shots)
      const marker=gun.sight.point,shot=gun.fire(p)
      assert.ok(shot)
      assert.equal(gun.fire(p),null)
      hit(gun,p,shot,dt)
      assert.ok(board.down!==null)
      assert.ok(Math.hypot(...shot.position.map((v,i)=>v-marker[i]))<.005)
      gun.update(p,reloadTime)
      assert.equal(gun.sight.target,false)
    }
    assert.ok(range.complete)
    assert.deepEqual([range.shots,range.hits],[5,5])
    assert.equal(range.score,750,'all five bullseyes are attainable without leaving the pad')
    assert.equal(events.filter(([name])=>name==='targetHit').length,5)
    const end=range.elapsed;gun.update(p,1)
    assert.equal(range.elapsed,end)
    range.reset()
    assert.equal(range.elapsed+range.shots+range.hits+range.score,0)
    assert.ok(range.targets.every(b=>b.down===null))
  }
})
test('a nearer obstruction blocks scoring and out-of-range, remote or pre-restart shots cannot fold a target',()=>{
  const {range,gun,p}=game()
  const center=range.targets[2]
  const barrier=p.z-12
  p.w.hitBuilding=(_x,z,r)=>Math.abs(z-barrier)<=r
  faceTarget(gun,p,center)
  assert.ok(!gun.sight.target)
  const blocked=gun.fire(p);hit(gun,p,blocked)
  assert.equal(range.hits,0)
  assert.equal(range.shots,1)
  p.w.hitBuilding=()=>false;gun.update(p,reloadTime)
  const prev=gun.fire(p);range.reset();hit(gun,p,prev);gun.update(p,reloadTime)
  const local=gun.fire(p),remote=gun.launch(local.origin,local.direction)
  range.reset();hit(gun,p,remote);gun.update(p,reloadTime)
  assert.ok(!range.hits&&center.down===null)
  p.z+=19;faceTarget(gun,p,center)
  const outside=gun.fire(p);hit(gun,p,outside)
  assert.ok(!range.hits&&!range.shots)
})
test('the target faces are drawn on their ground elevation and fold about their bases after each hit',()=>{
  const {p,range}=game(-.2,{height:(x,z)=>10+x*.003+z*.02})
  const meshes=new Map(),draws=[]
  const actors={geometry(k,build){
    if(!meshes.has(k)){const m=new Mesh();build(m);meshes.set(k,m)}
    return meshes.get(k)
  },r:{push:(mesh,matrix)=>draws.push({mesh,matrix})}}
  range.draw(actors,{x:p.x+500,z:p.z});assert.equal(draws.length,0)
  range.draw(actors,p)
  assert.equal(draws.length,1+range.total*2)
  const board=range.targets[2],pose=draws[6].matrix
  assert.ok(Math.abs(pose[13]-board.y)<.001)
  range.hit({board,distance:.14},range.fired(p))
  assert.equal(range.score,150)
  range.update(p,.5);draws.length=0;range.draw(actors,p)
  const folded=draws[6].matrix
  assert.ok(folded[13]<board.ground+.4&&folded[13]>board.ground)
  assert.ok(Math.hypot(folded[12]-board.x,folded[14]-board.z)>.9)
  assert.equal(meshes.size,2+range.total)
})
