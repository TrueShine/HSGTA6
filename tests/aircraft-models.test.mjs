import assert from 'node:assert/strict'
import test from 'node:test'
import {Mesh} from '../public/src/mesh.js'
import {pose} from '../public/src/math.js'
import {aircraft,drawAircraftParts} from '../public/src/aircraft-models.js'
import {buildAircraftCockpit} from '../public/src/aircraft-cockpit.js'

const approx=(a,b,eps=.001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const verts=m=>Array.from({length:m.count},(_,i)=>Array.from(m.f.subarray(i*6,i*6+3)))
const range=(pts,k)=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))]
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const mul=(frame,p)=>p.map((_,i)=>frame[12+i]+p[0]*frame[i]+p[1]*frame[4+i]+p[2]*frame[8+i])
function checkMesh(m){
 assert.ok(m.count>0&&m.count%3===0)
 for(let i=0;i<m.count*6;i+=6){
  assert.ok([m.f[i],m.f[i+1],m.f[i+2]].every(Number.isFinite))
  assert.ok(m.u[i+3]&0xffffff,'zero-area face')
 }
}
// Rays start at the local driver's eye. A true hit covers a visible hole,
// irrespective of a pair of bridge triangles sharing a boundary.
function ray(pts,d){
 let nearest=Infinity
 for(let i=0;i<pts.length;i+=3){
  const a=pts[i],u=sub(pts[i+1],a),v=sub(pts[i+2],a),h=cross(d,v),det=dot(h,u)
  if(Math.abs(det)<1e-8)continue
  const s=a.map(v=>-v),k=dot(s,h)/det,q=cross(s,u),l=dot(d,q)/det,t=dot(v,q)/det
  if(k>=-1e-6&&l>=-1e-6&&k+l<=1+1e-6&&t>.11)nearest=Math.min(nearest,t)
 }
 return nearest
}
// Propeller and rotor pivots. The twin jet has retractable gear and its own cockpit tests.
for(const type of ['plane','helicopter']){
 const def=aircraft[type]
 test(type+' geometry rests on its landing gear and carries a continuous glazed cabin',()=>{
  const m=new Mesh();def.build(m,'#698b91');checkMesh(m)
  const pts=verts(m),[low,high]=range(pts,1),[left,right]=range(pts,0)
  assert.ok(low>=-.005&&low<.005)
  assert.ok(high>2.7&&high<def.spec.height+.10)
  assert.ok(def.eye[1]<high&&def.eye[1]>1)
  assert.ok(def.spec.width>2&&def.spec.width<2.5)
  assert.ok(m.count/3<3800)
  const glazing=[]
  for(let i=0;i<m.count;i++)if(m.u[i*6+3]>>>24===2)glazing.push(pts[i])
  assert.ok(glazing.length>500&&range(glazing,0)[0]<-.50&&range(glazing,0)[1]>.50)
  if(type==='plane'){
   approx(right-left,def.span,.035)
   for(const [x,z] of [[-1.09,.49],[1.09,.49],[0,-2.24]])
    assert.ok(pts.some(p=>Math.abs(p[0]-x)<.11&&Math.abs(p[2]-z)<.02&&p[1]<.002))
  }else{
   approx(right-left,def.spec.width,.02)
   for(const s of [-1,1])for(const z of [-1.72,1.5])
    assert.ok(pts.some(p=>Math.abs(p[0]-s*1.05)<.09&&Math.abs(p[2]-z)<.02&&p[1]<.01))
  }
 })
 test(type+' moving parts rotate about fixed pivots and stay attached to a banked body',()=>{
  const body=pose(18,25,-14,.6,.27,-.40),cache=new Map(),draws=[]
  const actors={geometry(key,build){
   if(!cache.has(key)){const mesh=new Mesh();build(mesh);checkMesh(mesh);cache.set(key,mesh)}
   return cache.get(key)
  },r:{push(mesh,frame,shadow){draws.push({mesh,frame,shadow})}}}
  for(const angle of [0,.56])drawAircraftParts(actors,{type,wheel:angle},body,50)
  const n=type==='plane'?1:2;assert.equal(draws.length,n*2)
  const pivots=type==='plane'?[[0,1.33,-3.48]]:[[0,3.04,-.25],[-.18,2.17,5.20]]
  for(let i=0;i<n;i++){
   const a=draws[i],b=draws[i+n],pivot=mul(body,pivots[i])
   assert.equal(a.mesh,b.mesh);assert.equal(a.shadow,true)
   for(let k=0;k<3;k++){approx(a.frame[12+k],pivot[k]);approx(b.frame[12+k],pivot[k])}
   const pts=verts(a.mesh),axis=type==='plane'?2:i?0:1
   const radius=Math.max(...pts.map(p=>Math.hypot(...p.filter((_,k)=>k!==axis))))
   const expected=type==='plane'?.98:i?.82:aircraft.helicopter.span/2
   approx(radius,expected,.04)
   const tip=pts.reduce((a,b)=>dot(a,a)>dot(b,b)?a:b)
   assert.ok(Math.hypot(...sub(mul(a.frame,tip),mul(b.frame,tip)))>.30)
  }
 })
 test(type+' floor, door liners and rear seat cover downward views with the windscreen and side windows clear',()=>{
  const m=new Mesh();buildAircraftCockpit(m,type,'#596e77');checkMesh(m);assert.ok(m.count/3<2900)
  const pts=verts(m)
  for(let deg=0;deg<360;deg+=9){
   const yaw=deg*Math.PI/180
   // A shallow look out of the pilot's nearby side window can see the ground.
   for(const down of (Math.sin(yaw)<-.42?[-1.2,-1.04]:[-.94,-.65,-.51])){
    const d=[Math.sin(yaw),down,-Math.cos(yaw)]
    assert.ok(ray(pts,d)<3,type+' uncovered floor at '+deg+' / '+down)
   }
  }
  for(const x of [-.15,0,.15])for(const y of [-.12,0,.16])
   assert.equal(ray(pts,[x,y,-1]),Infinity,'forward glass obstructed')
  for(const d of [[-1,.03,.09],[1,.03,.09],[.03,.02,1]])
   assert.equal(ray(pts,d),Infinity,'side/rear glass obstructed')
 })
}
