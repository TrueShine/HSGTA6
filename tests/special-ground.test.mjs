import test from 'node:test'
import assert from 'node:assert/strict'
import {groundSpecials,drawGroundParts} from '../public/src/special-ground.js'
import {buildGroundCockpit} from '../public/src/ground-cockpit.js'
import {Mesh} from '../public/src/mesh.js'
import {ID,pose} from '../public/src/math.js'

const build=fn=>{const mesh=new Mesh();fn(mesh);return mesh}
function renderer(){
  const cache=new Map(),draws=[]
  const scene={geometry:(key,fn)=>{
    if(!cache.has(key))cache.set(key,{mesh:build(fn),key})
    return cache.get(key)
  },r:{push:(part,frame)=>draws.push({...part,frame})}}
  return {cache,render:(v,occupied=true,body=ID)=>{
    draws.length=0;drawGroundParts(scene,v,body,25,occupied)
    return draws.slice()
  }}
}
function vertices(m,frame=ID){
  const result=[]
  for(let i=0;i<m.count*6;i+=6){
    const x=m.f[i],y=m.f[i+1],z=m.f[i+2]
    result.push([0,1,2].map(n=>frame[n]*x+frame[n+4]*y+frame[n+8]*z+frame[n+12]))
  }
  return result
}
function extent(points,axis){const values=points.map(p=>p[axis]);return [Math.min(...values),Math.max(...values)]}
for(const [type,s] of Object.entries(groundSpecials)){
  test(type+' has finite sized bodywork, ground contact on both axles and a distinct driver eye',()=>{
    const m=build(mesh=>s.build(mesh,'#6d775e')),r=renderer()
    assert.ok(m.count/3>1000&&m.count/3<4000)
    const parts=r.render({type})
    const all=[...vertices(m),...parts.flatMap(({mesh,frame})=>vertices(mesh,frame))]
    assert.ok(all.every(v=>v.every(Number.isFinite)))
    const [lo,hi]=extent(all,1),[left,right]=extent(all,0),[front,back]=extent(all,2)
    assert.ok(lo>=-.015&&lo<.045,type+' ground contact '+lo)
    assert.ok(hi>s.hood&&Math.max(...s.eye.map(Math.abs))<s.spec.length)
    assert.ok(right-left>s.spec.width*.85&&right-left<s.spec.width*1.05)
    assert.ok(back-front>=s.spec.length*.92&&back-front<s.spec.length*1.16)
    assert.ok(all.length/3<13500)
    const down=r.render({type,wheel:.8},true,pose(2,5,3))
    assert.ok(down.every(o=>o.frame[13]>4.5))
  })
}
test('track shoes cycle in bounded cached phases, with six paired road wheels and two paired idlers',()=>{
  const r=renderer()
  const a=r.render({type:'tank',wheel:0}),b=r.render({type:'tank',wheel:.07})
  assert.equal(a.length,9);assert.notEqual(a[0].key,b[0].key)
  assert.equal(new Set(a.slice(1).map(o=>o.key)).size,1)
  assert.notDeepEqual(a[2].frame,b[2].frame)
  for(let i=-120;i<=120;i++)r.render({type:'tank',wheel:i*.024})
  assert.equal(r.cache.size,9)
})
test('the four axle pairs of the APC steer progressively at the front and rotate on both sides',()=>{
  const r=renderer(),neutral=r.render({type:'apc'}),posed=r.render({type:'apc',steer:1,wheel:.7})
  assert.equal(neutral.length,8)
  for(let i=0;i<posed.length;i++){
    const p=posed[i].frame,n=neutral[i].frame
    assert.equal(Math.abs(p[12]),Math.abs(n[12]))
    assert.equal(p[14],n[14])
    assert.equal(Math.abs(p[2])>.03,i<4)
    assert.notEqual(p[5],n[5])
  }
})
test('the motorcycle forks steer with the front wheel, and only the occupied bike has a rider',()=>{
  const r=renderer(),parked=r.render({type:'bike'},false),riding=r.render({type:'bike',steer:.9,wheel:.8})
  assert.equal(parked.length,3);assert.equal(riding.length,4)
  assert.equal(riding.at(-1).key,'special-bike-rider-0')
  const changed=r.render({type:'bike',outfit:1})
  assert.notDeepEqual(changed.at(-1).mesh.u,riding.at(-1).mesh.u)
  assert.equal(changed[1].mesh,riding[1].mesh)
  assert.equal(riding[0].frame[2],riding[1].frame[2]);assert.ok(riding[0].frame[2]>.2)
  assert.equal(riding[2].frame[2],0)
  assert.ok(extent(vertices(riding[3].mesh),1)[1]>1.55)
})

// Möller–Trumbore for rays from the driver's eye (origin).
const dot=(a,b)=>a.reduce((v,n,i)=>v+n*b[i],0)
const sub=(a,b)=>a.map((n,i)=>n-b[i])
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
function firstHit(points,ray){
  let min=Infinity
  for(let i=0;i<points.length;i+=3){
    const a=points[i],edge=sub(points[i+1],a),side=sub(points[i+2],a)
    const h=cross(ray,side),det=dot(edge,h)
    if(Math.abs(det)<1e-8)continue
    const back=a.map(n=>-n),baryX=dot(back,h)/det
    if(baryX<0||baryX>1)continue
    const q=cross(back,edge),baryY=dot(ray,q)/det
    if(baryY<0||baryY+baryX>1)continue
    const t=dot(side,q)/det
    if(t>.06)min=Math.min(min,t)
  }
  return min
}
test('open hatches and motorcycle bars preserve the forward road view and have solid geometry below the driver',()=>{
  for(const type of Object.keys(groundSpecials)){
    const points=vertices(build(m=>buildGroundCockpit(m,type,'#6b765d')))
    assert.ok(points.every(v=>v.every(Number.isFinite)))
    for(const x of [-.10,0,.08])assert.equal(firstHit(points,[x,-.075,-1]),Infinity,type+' windscreen')
    for(const z of [-.21,0,.18])assert.ok(firstHit(points,[0,-1,z])<1.25,type+' floor')
    if(type==='bike')for(const angle of [.55,.68,.76,.84])assert.ok(firstHit(points,[0,-angle,-1])<.8,'mounted cluster')
    if(type!=='bike')for(const x of [-1,1])for(const z of [-.43,0,.43])
      assert.ok(firstHit(points,[x,-1,z])<1.3,type+' hatch side opening')
  }
})
