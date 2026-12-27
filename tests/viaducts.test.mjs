import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {Viaducts} from '../public/src/viaducts.js'
import {Mesh} from '../public/src/mesh.js'
import {closestSegment} from '../public/src/math.js'
const v=new Viaducts(w)
test('real highway crossings offer two independently traversable layers',()=>{
  for(const [upper,lower,x,z] of [[427,560,-693,759],[46,426,-185,-547],[118,114,-195,-530],[477,111,-428,-1039]]){
    const a=w.nearest(x,z,20,s=>s.index===upper).s,b=w.nearest(x,z,20,s=>s.index===lower).s
    const h=v.surface(x,z,-1,a.angle,upper)
    assert.ok(v.has(upper)&&h>7.7)
    assert.equal(v.surface(x,z,0,b.angle),0)
    assert.equal(v.surface(x,z,-1,b.angle,lower),0)
    assert.equal(v.surface(x,z,-1,b.angle),0)
    assert.ok(v.surface(x,z,-1,a.angle)>7.7)
    assert.equal(v.collision(x,z,1,0),false)
    assert.equal(v.collision(x,z,1,h),false)
  }
  assert.equal(v.has(256),false,'Samcheon river bridge')
  assert.equal(v.has(257),false,'ordinary Gwangdeok-ro river crossing')
  assert.equal(v.has(745),false,'small urban stream crossing')
})
test('north approach of Hwabo-ro rises smoothly with ground-layer tracking and remains continuous on the curved deck',()=>{
  const parts=w.segments.filter(s=>s.index===427),s=parts[0]
  const approach=v.spans.filter(span=>span.s.index===114)
  let lift=0
  for(const span of approach)for(let d=0;d<=span.d;d+=.5){
    const x=span.ax+d*span.dx,z=span.az+d*span.dz
    const next=v.surface(x,z,lift,span.s.angle)
    assert.ok(Math.abs(next-lift)<.3)
    lift=next
  }
  assert.ok(lift>7.9,'ground-level vehicle follows the approach onto the elevated carriageway')
  const connector=v.spans.filter(span=>span.s.index===1846)
  assert.ok(connector.length>10&&connector.every(span=>span.ha>8&&span.hb>8))
  const first=v.surface(s.ax,s.az,-1,s.angle,427)
  assert.ok(first>7.9)
  for(const part of parts)for(let d=0;d<part.d;d+=.5){
    const x=part.ax+part.dx*d-part.dz,z=part.az+part.dz*d+part.dx
    assert.ok(v.surface(x,z,first,part.angle)>7.3)
  }
  const middle=parts[Math.floor(parts.length/2)],p=middle.d/2
  const x=middle.ax+middle.dx*p,z=middle.az+middle.dz*p
  assert.equal(v.collision(x-middle.dz*(middle.width/2-.13),z+middle.dx*(middle.width/2-.13),.7,8.2),true)
})
test('concrete piers clear every lower road and railway, and block ground-level vehicles',()=>{
  assert.ok(v.piers.length>80)
  for(const pier of v.piers)for(const p of pier.columns){
    assert.ok(v.collision(p.x,p.z,.5,0))
    for(const s of w.roads.at(p.x,p.z)){
      if(!s.kind||v.has(s.index))continue
      assert.ok(closestSegment(p.x,p.z,s.ax,s.az,s.bx,s.bz).d>s.width/2+2.33)
    }
    for(const s of w.tracks.near(p.x,p.z,7))assert.ok(closestSegment(p.x,p.z,s.ax,s.az,s.bx,s.bz).d>=4)
  }
})
test('mesh ownership partitions exactly across a pair of adjacent 112 m chunks',()=>{
  const get=(a,b,detail)=>{
    const m=new Mesh();v.build(m,{x0:a,z0:672,x1:b,z1:784},detail)
    for(let i=0;i<m.count;i++)assert.ok(Number.isFinite(m.f[6*i]+m.f[6*i+1]+m.f[6*i+2]))
    return m.count
  }
  assert.equal(get(-784,-560,true),get(-784,-672,true)+get(-672,-560,true))
  assert.ok(get(-784,-560,true)>get(-784,-560,false)&&get(-784,-560,false)>100)
})
test('Hwabo-ro twin columns leave a passage under their tapered caps',()=>{
  for(const road of [427,428]){
    const group=v.piers.filter(p=>p.s.index===road)
    assert.ok(group.length>=12)
    for(const p of group){
      assert.equal(p.columns.length,2)
      const [a,b]=p.columns
      assert.equal(v.collision((a.x+b.x)/2,(a.z+b.z)/2,.4,0),false)
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>3.5)
    }
  }
  assert.ok(v.piers.filter(p=>![427,428].includes(p.s.index)).every(p=>p.columns.length===1))
})
test('Oseong-ro crossing has ribbed decks, open fencing, lamps and a bounded near-field mesh',()=>{
  const bounds={x0:-730,x1:-662,z0:712,z1:818}
  function render(detail){
    const m=new Mesh(),colors=new Map(),quad=m.quad.bind(m)
    m.quad=(a,b,c,d,color,...options)=>{
      colors.set(color,1+(colors.get(color)||0))
      quad(a,b,c,d,color,...options)
    }
    v.build(m,bounds,detail)
    return {m,colors}
  }
  const near=render(true),far=render(false)
  for(const color of ['#aab2aa','#c8c9bc','#777c75','#d4d8ca','#9d9f94'])assert.ok(near.colors.has(color),color)
  assert.ok(!far.colors.has('#aab2aa'))
  assert.ok(near.m.count/3<16000)
})
