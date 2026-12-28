import assert from 'node:assert/strict'
import test from 'node:test'
import {Mesh} from '../public/src/mesh.js'
import {Sound} from '../public/src/sound.js'
import {drawWreck} from '../public/src/wreck-effects.js'

function scene(quality){
  const draws=[],cache=new Map()
  return {draws,cache,w:{height:()=>70},r:{quality,push(mesh,matrix,shadow){
    assert.ok(matrix.every(Number.isFinite));assert.equal(shadow,false)
    draws.push({name:mesh.name,matrix})
  }},geometry(name,build){
    if(!cache.has(name)){const mesh=new Mesh();mesh.name=name;build(mesh)
      for(let i=0;i<mesh.count*6;i+=6)assert.ok(Number.isFinite(mesh.f[i]+mesh.f[i+1]+mesh.f[i+2]))
      cache.set(name,mesh)}
    return cache.get(name)
  }}
}
const v={x:5,z:12,y:70,lift:0,heading:0,type:'sport',speed:0}
test('warning smoke starts at the bonnet and drifts with time and movement',()=>{
  const a=scene(1)
  drawWreck(a,v,1);assert.equal(a.cache.size,0)
  drawWreck(a,{...v,smoking:true},1)
  assert.ok(a.draws.length>=2&&a.draws.every(d=>d.name.includes('smoke')&&d.matrix[13]>v.y))
  const near=a.draws.map(d=>d.matrix[14])
  assert.ok(Math.min(...near)<v.z-1)
  a.draws.length=0;drawWreck(a,{...v,smoking:true,speed:14},1)
  assert.ok(Math.max(...a.draws.map(d=>d.matrix[14]))>Math.max(...near)+1)
})
test('a wreck flashes, throws sparks, burns and cools into rising smoke within the same mesh budget',()=>{
  const a=scene(1),light=scene(0)
  const at=(t,r=a)=>{r.draws.length=0;drawWreck(r,{...v,wreck:{age:t}},t);return r.draws.map(d=>d.name)}
  for(const name of ['flash','fire','sparks'])assert.ok(at(.12).some(n=>n.includes(name)),name)
  const max=at(.43).length
  assert.ok(max<18&&at(.43,light).length<max)
  assert.ok(at(.68).some(n=>n.includes('smoke')))
  assert.ok(at(2.08).every(n=>n.includes('smoke'))&&a.draws.length>0)
  assert.ok(a.draws.some(d=>d.matrix[13]>74))
  assert.equal(at(2.82).length,0)
  const count=a.cache.size;at(.12);assert.equal(a.cache.size,count)
  assert.ok([...a.cache.values()].reduce((sum,m)=>sum+m.count/3,0)<2000)
})
test('explosion sound has an onset, air blast, debris and delayed tail with mute and cooldown',()=>{
  const s=new Sound(),bursts=[]
  s.context={state:'running',currentTime:2};s.burst=(...args)=>bursts.push(args)
  s.play('explode');assert.equal(bursts.length,0)
  s.enabled=true;s.play('explode')
  const n=bursts.length;assert.ok(n>=4&&bursts.every(b=>b[3]>=0&&b[3]<=.55))
  assert.ok(bursts.some(b=>b[0]==='sine')&&bursts.some(b=>b[1]>2.13))
  s.play('explode');assert.equal(bursts.length,n)
})

test('hot centres blend into curling, tapered flame tips and embers disperse as the plume rises',()=>{
  const a=scene(1)
  const snapshot=age=>{a.draws.length=0;drawWreck(a,{...v,wreck:{age}},age);return a.draws.slice()}
  const early=snapshot(.12),rolling=snapshot(.38),late=snapshot(1.9)
  const fire=a.cache.get('wreck-fire')
  let blended=0
  for(let i=0;i<fire.count*6;i+=18)if(fire.u[i+4]!==fire.u[i+10]||fire.u[i+4]!==fire.u[i+16])blended++
  assert.ok(blended>fire.count/9)
  const first=early.find(d=>d.name==='wreck-sparks'),next=rolling.find(d=>d.name==='wreck-sparks')
  assert.ok(next.matrix[0]>first.matrix[0]*1.6)
  assert.ok(rolling.some(d=>d.name==='wreck-flash')&&rolling.some(d=>d.name==='wreck-smokeDark'))
  assert.ok(late.every(d=>d.name==='wreck-smokeDark'&&d.matrix[13]>v.y+3))
})
