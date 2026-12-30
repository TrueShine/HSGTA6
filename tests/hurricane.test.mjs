import test from 'node:test'
import assert from 'node:assert/strict'
import {hurricaneRide as r} from '../public/src/hurricane.js'
import {fairSolids} from '../public/src/fair.js'
import {world as w} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'
import {inRing,look,ringsDistance} from '../public/src/math.js'

const slots=Array.from({length:12},(_,i)=>i)
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const near=(a,b,tolerance=.0001)=>assert.ok(Math.abs(a-b)<tolerance)
const at=(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]
test('both banks load all twelve seats low, complete six inversions and settle at the same platform',()=>{
  assert.equal(r.slots,12);assert.ok(r.duration>30&&r.duration<45)
  let fastest=0,highest=0,lowest=Infinity
  const counts=slots.map(()=>0),inverted=slots.map(()=>false)
  for(const n of slots){
    const start=r.seat(w,0,n),end=r.seat(w,r.duration,n)
    assert.ok(gap(start,end)<.0002&&start.y-w.height(start.x,start.z)<2)
    assert.equal(r.status(0,n).speed,0);assert.equal(r.status(r.duration,n).speed,0)
    assert.deepEqual(r.seat(w,-5,n),start);assert.deepEqual(r.seat(w,r.duration+12,n),end)
  }
  assert.ok(Math.abs(r.seat(w,0,0).x-r.seat(w,0,6).x)>3.8)
  for(let t=0;t<r.duration;t+=.08){
    const poses=[]
    for(const n of slots){
      const p=r.seat(w,t,n),s=r.status(t,n,w)
      assert.ok(poses.every(q=>gap(p,q)>.53));poses.push(p)
      assert.ok(p.x>=1053&&p.x<=1093&&p.z>=1456.5&&p.z<=1467.5)
      assert.ok(Number.isFinite(p.heading)&&s.speed>=0&&s.label.length>=2&&s.label.length<=5)
      fastest=Math.max(fastest,s.speed);highest=Math.max(highest,s.height);lowest=Math.min(lowest,s.height)
      if(!inverted[n]&&p.up[1]<-.98){inverted[n]=true;counts[n]++}
      else if(p.up[1]>.4)inverted[n]=false
    }
  }
  assert.deepEqual(counts,slots.map(()=>6))
  assert.ok(highest>35&&highest<37&&fastest>23&&fastest<30&&lowest>1.35)
})
test('the first-person eye and up vector follow the harness upside-down, while both cameras clear terrain',()=>{
  let old=null
  for(let t=0;t<r.duration;t+=.09)for(const n of [0,5,6,11]){
    const p=r.seat(w,t,n),c=r.camera(w,t,n,true,.48),{eye,target,viewUp}=c
    assert.deepEqual(viewUp,p.up);near(Math.hypot(...viewUp),1)
    const dir=eye.map((v,i)=>target[i]-v)
    assert.ok(Math.abs(viewUp.reduce((s,v,i)=>s+v*dir[i],0)/Math.hypot(...dir))<.007)
    near(Math.hypot(eye[0]-p.x,eye[1]-p.hipsY,eye[2]-p.z),Math.hypot(.72,.11))
    assert.ok(eye[1]>w.height(eye[0],eye[2])+1.3)
    assert.ok([...look(eye,target,viewUp),c.fov,c.fx,c.fz].every(Number.isFinite))
    if(n===0){
      if(old)assert.ok(Math.hypot(...eye.map((v,i)=>v-old[i]))<2.55)
      old=eye
    }
    const ext=r.camera(w,t,n,false,1.7)
    assert.ok(ext.eye[1]>=w.height(ext.eye[0],ext.eye[2])+1.48)
    assert.ok(Math.hypot(ext.target[0]-p.x,ext.target[1]-p.hipsY,ext.target[2]-p.z)<.41)
    assert.ok(c.fov>r.camera(w,t,n,true,1.7).fov)
  }
})
test('compact foundations and clear entry leave the other rides, benches and real buildings accessible',()=>{
  const b=r.board
  for(const s of r.solids){
    assert.ok(s.ring.length===8&&s.height>0&&!inRing(s.ring,b.x,b.z)&&ringsDistance(s.ring,b.x,b.z)>2.4)
    for(let j=0;j<s.ring.length;j+=2){
      const [x,z]=s.ring.slice(j,j+2)
      assert.ok(x>=1053&&x<=1093&&z>=1456.5&&z<=1467.5)
      assert.ok(!w.wet(x,z)&&!w.buildings.some(h=>inRing(h.ring,x,z)))
      assert.ok(!fairSolids.some(o=>!r.solids.includes(o)&&inRing(o.ring,x,z)))
    }
  }
  for(let i=0;i<=20;i++)assert.equal(w.blocked(b.x,1444+(b.z-1444)*i/20,.32),'')
  for(let i=-3;i<=3;i++)assert.equal(w.blocked(b.x+i,b.z,.32),'')
})
test('cached twin booms, gondolas, night signage and first-person rider visibility follow the seat frames',()=>{
  const meshes=new Map(),draws=[],labels=[],riders=slots.map(slot=>({slot,outfit:slot%6,firstPerson:slot===1}))
  const a={r:{push:(key,m)=>draws.push({key,m})},atlas:{writer:m=>(a,b,c,d,name,bg)=>{labels.push(name);m.quad(a,b,c,d,bg)}},
    geometry(key,build){if(!meshes.has(key)){const m=new Mesh();build(m);meshes.set(key,m)}return key}}
  r.draw(a,w,{x:r.x+600,z:r.z},12,riders);assert.equal(draws.length,0)
  r.draw(a,w,{x:r.x+200,z:r.z},10,riders);assert.equal(draws.length,5)
  assert.equal(meshes.size,5);assert.ok(labels.includes('허리케인'))
  for(const t of [0,12.3,16.1,27.6,r.duration]){
    draws.length=0;r.draw(a,w,r,t,[...riders,{slot:2,outfit:3},{slot:15,outfit:1}])
    const people=draws.slice(5);assert.equal(people.length,11)
    for(const [i,rider] of riders.filter(p=>!p.firstPerson).entries()){
      const {m,key}=people[i],p=r.seat(w,t,rider.slot),c=r.camera(w,t,rider.slot,true)
      near(m[12],p.x);near(m[13],p.hipsY);near(m[14],p.z)
      at(m,0,.72,-.11).forEach((v,j)=>near(v,c.eye[j],1e-9));assert.equal(key,'passenger-'+rider.outfit)
    }
  }
  assert.equal(meshes.size,11)
  for(const mesh of meshes.values()){
    assert.ok(mesh.count>0&&mesh.count%3===0&&mesh.count<18000)
    for(let i=0;i<mesh.count;i++)assert.ok(mesh.f.slice(i*6,i*6+3).every(Number.isFinite))
  }
})
