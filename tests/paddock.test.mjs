import test from 'node:test'
import assert from 'node:assert/strict'
import {drawPaddock,paddockAnimals,paddockSolids,paddockLampHeads} from '../public/src/paddock.js'
import {world} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'

test('parking, the approach and all three outward riding lanes remain clear on dry ground',()=>{
  assert.deepEqual(paddockAnimals.map(p=>p.mount),['pig','cow','horse'])
  assert.equal(world.blocked(1002,1481,2.2),'')
  let minimum=Infinity,maximum=-Infinity
  for(let x=996;x<=1033;x+=2)for(let z=1485;z<=1510;z+=2){
    const h=world.height(x,z)
    minimum=Math.min(minimum,h);maximum=Math.max(maximum,h)
    assert.ok(world.inside(x,z)&&!world.wet(x,z))
    assert.equal(world.nearest(x,z,2),null)
  }
  assert.ok(maximum-minimum<.5)
  for(const a of paddockAnimals){
    assert.equal(a.heading,0)
    for(let z=1484;z<=1502.5;z+=.35)assert.equal(world.blocked(a.x,z,.7),'')
    for(const d of [-1,1])assert.equal(world.blocked(a.x+d*.88,a.z,.48),'')
  }
  for(const o of paddockSolids){
    const xs=o.ring.filter((_,i)=>i%2===0),zs=o.ring.filter((_,i)=>i%2===1)
    const x=(Math.min(...xs)+Math.max(...xs))*.5,z=(Math.min(...zs)+Math.max(...zs))*.5
    assert.ok(Math.min(...xs)>=996&&Math.max(...xs)<=1033&&Math.min(...zs)>=1485&&Math.max(...zs)<=1510)
    assert.ok(o.height>0&&world.hitBuilding(x,z,.1))
  }
})
test('the stable, animated-model resting poses and signs render in four cached submissions or fewer',()=>{
  const objects=[],cache=new Map(),labels=[]
  const actors={geometry(key,build){
    if(!cache.has(key)){
      const mesh=new Mesh()
      build(mesh)
      cache.set(key,mesh)
    }
    return cache.get(key)
  },r:{push:mesh=>objects.push(mesh)},atlas:{writer(m){return (a,b,c,d,text)=>{
    labels.push(text);m.quad(a,b,c,d,'#ffffff',8)
  }}}}
  const render=p=>{objects.length=0;drawPaddock(actors,world,p);return objects}
  render({x:1002,z:1481})
  assert.equal(objects.length,4)
  assert.deepEqual(new Set(labels),new Set(['별빛 목장','돼지','소','말']))
  for(const m of objects){
    assert.ok(m.count>150&&m.count<30000)
    for(let i=0;i<m.count;i++){
      const [x,y,z]=m.f.subarray(i*6,i*6+3)
      assert.ok(x>=996&&x<=1033&&z>=1485&&z<=1510)
      assert.ok(y>=world.height(x,z)-.26&&y<world.height(x,z)+5)
    }
  }
  const lightVertices=[],yard=objects[0]
  for(let i=0;i<yard.count;i++)if((yard.u[i*6+3]>>>24)===5){
    lightVertices.push([...yard.f.subarray(i*6,i*6+3)])
  }
  for(const p of paddockLampHeads(world)){
    const lens=lightVertices.filter(([x,y,z])=>Math.hypot(x-p.x,y-p.y,z-p.z)<.12)
    assert.ok(lens.length>=24,'emissive mesh at every source')
    assert.ok(lens.some(v=>v[1]>p.y)&&lens.some(v=>v[1]<p.y))
  }
  for(const a of paddockAnimals){
    assert.equal(render(a).length,3)
    assert.ok(!objects.includes(cache.get('paddock-resting-'+a.mount)))
  }
  assert.equal(render({x:900,z:1497}).length,1)
  assert.equal(render({x:0,z:0}).length,0)
  assert.equal(cache.size,4)
})
test('the full stable sign has a clear sightline from the approach at walking and riding height',()=>{
  const signFaces=[],w=world
  let yard
  const actors={geometry(key,build){
    const m=new Mesh();build(m)
    if(key==='paddock-stable')yard=m
    return m
  },atlas:{writer:m=>(a,b,c,d,text)=>{
    if(text==='별빛 목장')signFaces.push([a,b,c,d])
    m.quad(a,b,c,d,'#ffffff',8)
  }},r:{push(){}}}
  drawPaddock(actors,w,{x:1015,z:1485})
  const face=signFaces.find(([a])=>a[2]>1500)
  assert.ok(face,'North face of the stable sign')
  const [bl,br,,tl]=face
  const sub=(a,b)=>a.map((v,i)=>v-b[i])
  const dot=(a,b)=>a.reduce((v,k,i)=>v+k*b[i],0)
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const pt=i=>[...yard.f.subarray(i*6,i*6+3)]
  function blocked(eye,target){
    const ray=sub(target,eye)
    for(let i=0;i<yard.count;i+=3){
      const a=pt(i),one=sub(pt(i+1),a),two=sub(pt(i+2),a)
      const p=cross(ray,two),det=dot(one,p)
      if(Math.abs(det)<1e-7)continue
      const s=sub(eye,a),u=dot(s,p)/det
      if(u<0||u>1)continue
      const q=cross(s,one),v=dot(ray,q)/det
      if(v<0||v+u>1)continue
      const t=dot(two,q)/det
      if(t>1e-5&&t<.9999)return true
    }
    return false
  }
  for(const [x,z,height] of [[1015,1485,1.7],[1015,1485,3.9],[1007,1483,2.5],[1022,1484,2.5]]){
    const eye=[x,w.height(x,z)+height,z]
    for(const u of [.04,.50,.96])for(const v of [.04,.50,.96]){
      const target=bl.map((p,i)=>p+(br[i]-p)*u+(tl[i]-p)*v)
      assert.equal(blocked(eye,target),false,'sign at '+[x,z,height,u,v])
    }
  }
})

test('five warm lights follow terrain and illuminate the animal faces and fronts of the signs',()=>{
  const lamps=paddockLampHeads(world)
  assert.equal(lamps.length,5)
  const lifted=paddockLampHeads({height:(x,z)=>world.height(x,z)+31.7})
  for(let i=0;i<lamps.length;i++){
    assert.equal(lamps[i].x,lifted[i].x)
    assert.equal(lamps[i].z,lifted[i].z)
    assert.ok(Math.abs(lifted[i].y-lamps[i].y-31.7)<1e-9)
  }
  // The shader's downward cone starts at cosine .20 and reaches full at .69.
  const nearPool=(x,y,z,minCos)=>lamps.some(p=>{
    const d=Math.hypot(p.x-x,p.y-y,p.z-z)
    return p.z<z&&d<8&&(p.y-y)/d>minCos
  })
  for(const a of paddockAnimals){
    assert.ok(nearPool(a.x,world.height(a.x,a.z)+(a.mount==='horse'?1.9:a.mount==='pig'?.7:1.5),a.z-.8,.39))
  }
  const signY=Math.max(...[1002,1028].flatMap(x=>[1504.9,1509].map(z=>world.height(x,z))))+2.89
  for(const x of [1012,1015,1018])assert.ok(nearPool(x,signY,1503.89,.34))
  for(const x of [1004,1026])assert.ok(lamps.some(p=>Math.hypot(p.x-x,p.z-1488)<4))
})
