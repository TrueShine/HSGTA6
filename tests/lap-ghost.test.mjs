import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver} from '../public/src/driver.js'
import {Journey} from '../public/src/journey.js'
import {busPath} from '../public/src/traffic.js'
import {practiceStart,circuit} from '../public/src/practice.js'
import {clamp,wrap} from '../public/src/math.js'

const key='hs-drive-practice-ghost-v1',dt=1/30
const paths=world.data.lines.map(l=>busPath(world,l))
function setup(t){
  const storage=new Map(),old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}})
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage})
  return storage
}
const index=circuit.findIndex(([x,z])=>practiceStart.x===x&&practiceStart.z===z)
const route=[...circuit.slice(index),...circuit.slice(1,index+1),[practiceStart.x+19,practiceStart.z]]
const points=[route[0]]
for(let i=1;i<route.length;i++){
  const [x,z]=route[i-1],[a,b]=route[i],n=Math.ceil(Math.hypot(a-x,b-z)/1.5)
  for(let j=1;j<=n;j++)points.push([x+(a-x)*j/n,z+(b-z)*j/n])
}
function session(){
  const p=new Driver(world,null)
  return new Journey(world,p,{paths})
}
// A driver following the painted centreline with only throttle, brakes and steering.
function drive(j,delay=0,afterStep=(_j,_n)=>{}){
  j.start('practice')
  const p=j.player
  p.registration='PRIVATE-PLATE';p.nickname='PRIVATE-NAME'
  for(let i=0;i<90;i++)j.update(dt)
  assert.equal(j.elapsed,0)
  const dist=q=>Math.hypot(q[0]-p.x,q[1]-p.z)
  const angle=q=>Math.atan2(q[0]-p.x,p.z-q[1])
  let cursor=0
  for(let i=0;i<6000&&j.active;i++){
    while(cursor+1<points.length&&dist(points[cursor+1])<=dist(points[cursor]))cursor++
    const q=points[Math.min(cursor+4,points.length-1)],f=points[Math.min(cursor+12,points.length-1)]
    const speed=clamp(16/(1+2*Math.abs(wrap(angle(f)-angle(q)))),4,16)
    const turn=clamp(Math.atan(5.6*Math.sin(wrap(angle(q)-p.heading))/Math.max(2,dist(q)))*(1+p.speed*.058)/.58,-1,1)
    p.update({forward:p.speed<speed?1:0,turn,footBrake:p.speed>speed+.7},dt,p.heading)
    if(i===12)for(let n=0;n<delay/dt;n++)j.update(dt)
    const step=j.step
    j.update(dt)
    if(j.active&&j.step>step)afterStep(j,j.step)
  }
  assert.equal(j.result?.mission.id,'practice')
  return j.result.time
}
test('normal laps record, interpolate, compare at actual gates and replace only a quicker replay',t=>{
  const store=setup(t)
  store.set('hs-drive-progress-v1',JSON.stringify({records:{practice:2}}))
  const j=session(),slow=drive(j,3)
  assert.ok(j.ghost.best>0&&Math.abs(j.ghost.best-slow)<.001)
  assert.equal(j.records.practice,2)
  const text=store.get(key)
  assert.ok(text.length<60000&&!text.includes('PRIVATE'))
  const rec=JSON.parse(text)
  assert.equal(rec.splits.length,j.result.mission.targets.length)
  assert.ok(rec.frames.length<slow*9)
  const next=session()
  assert.equal(next.ghost.best,j.ghost.best)
  next.start('practice')
  assert.equal(next.ghost.pose.type,'sport')
  assert.ok(Math.abs(next.ghost.pose.x-practiceStart.x)<.02)
  const f=rec.frames.findIndex(a=>a[0]>8000)
  const a=rec.frames[f-1],b=rec.frames[f]
  next.player.speed=1
  next.update((a[0]+b[0])/2000)
  assert.ok(Math.abs(next.ghost.pose.x-(a[1]+b[1])/200)<.01)
  assert.ok(Number.isFinite(next.ghost.pose.wheel))
  assert.equal(next.ghost.delta,null)
  next.clear();assert.equal(next.ghost.pose,null)
  const deltas=[]
  const fast=drive(next,0,j=>deltas.push(j.ghost.delta))
  assert.ok(fast<slow&&deltas.length===12&&deltas.every(v=>v< -2.95&&v> -3.05))
  const best=store.get(key)
  assert.notEqual(best,text)
  drive(next,1)
  assert.equal(best,store.get(key))
  next.start('sprint')
  assert.equal(next.ghost.pose,null)
  assert.equal(next.ghost.delta,null)
})
test('warps, reverse progress, changing vehicles and leaving the ground cannot install a ghost',t=>{
  const storage=setup(t),j=session()
  for(const problem of ['reverse','warp','change','flight','cut']){
    j.start('practice')
    const p=j.player
    if(problem==='warp')p.teleport({...p,x:p.x+.001})
    if(problem==='change')p.type='morning'
    if(problem==='flight')p.flight={mode:'ramp'}
    if(problem==='cut')p.x+=30
    if(problem==='reverse'){
      for(let i=0;i<24;i++){p.speed=-8;p.x-=8*dt;j.update(dt)}
    }else j.update(dt)
    assert.equal(j.ghost.run,null,problem)
    // Existing mission logic still accepts ordered gate hits; replay eligibility is independent.
    p.flight=null
    for(const target of j.active.targets){
      Object.assign(p,{x:target.x+.001,z:target.z,lift:0})
      j.update(dt)
    }
    assert.ok(j.result)
    assert.equal(j.ghost.best,0)
    assert.ok(!storage.has(key))
  }
})
test('malformed, oversized, unsupported or geometrically invalid recordings fail closed',t=>{
  const storage=setup(t),j=session()
  drive(j)
  const source=storage.get(key)
  for(const damaged of ['{','x'.repeat(300001),...[
    r=>{r.type='__proto__'},r=>{r.splits[0]=r.splits[1]+1},r=>{r.frames[4][0]=0},
    r=>{r.frames[4][1]+=100000},r=>{r.frames.at(-1)[8]=null}
  ].map(change=>{const r=JSON.parse(source);change(r);return JSON.stringify(r)})]){
    storage.set(key,damaged)
    const loaded=session()
    loaded.start('practice')
    assert.equal(loaded.ghost.best,0)
    assert.equal(loaded.ghost.pose,null)
  }
})
test('blocked storage still retains the session best and a rival disappears after its finish',t=>{
  setup(t)
  globalThis.localStorage.getItem=()=>{throw new Error('disabled')}
  globalThis.localStorage.setItem=()=>{throw new Error('quota')}
  const j=session(),lap=drive(j)
  j.start('practice')
  assert.ok(j.ghost.best>0&&j.ghost.pose)
  j.player.speed=1
  j.update(lap+.01)
  assert.equal(j.ghost.pose,null)
  j.goTo(j.places[0])
  assert.equal(j.ghost.pose,null)
  assert.equal(j.ghost.delta,null)
  assert.ok(j.ghost.best>0)
})
