import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {Viaducts} from '../public/src/viaducts.js'
import {Mesh} from '../public/src/mesh.js'
import {Driver} from '../public/src/driver.js'
import {closestSegment} from '../public/src/math.js'
const v=new Viaducts(w)
test('the sides of the sharp service lane bend share the same corners beside the Hwabo-ro ramp',()=>{
  const [a,b]=v.spans.filter(s=>s.s.index===802)
  for(const side of [-1,1]){
    const x=a.bx+side*a.wb*a.nb[0],z=a.bz+side*a.wb*a.nb[1]
    assert.ok(Math.hypot(x-b.ax-side*b.wa*b.na[0],z-b.az-side*b.wa*b.na[1])<.001)
    assert.ok(Math.abs(a.yb+side*a.wb*a.tb-b.ya-side*b.wa*b.ta)<.001)
  }
})

test('deck edges blend into the ground across both shoulders on hillside approaches',()=>{
  for(const id of [112,957,968,1818]){
    const parts=v.spans.filter(s=>s.s.index===id)
    let checked=0
    for(const s of parts)for(const end of ['a','b']){
      if(s['h'+end]>.001)continue
      const opposite=end==='a'?'b':'a'
      if(parts.some(b=>Math.hypot(s[end+'x']-b[opposite+'x'],s[end+'z']-b[opposite+'z'])<.01))continue
      const n=s['n'+end]
      checked++
      for(const fraction of [-.91,-.6,0,.6,.91]){
        const off=fraction*s['w'+end],x=s[end+'x']+off*n[0],z=s[end+'z']+off*n[1]
        assert.ok(v.surface(x,z,0,s.s.angle)<.025,id+' lip at '+[x,z])
      }
    }
    assert.ok(checked>0)
  }
})

test('a stationary car stays on the rendered asphalt at overlapping ramps and banked lane edges',()=>{
  const driver=new Driver(w,null)
  for(const [roadIndex,x,z] of [[114,-485.09,329.93],[1111,-303.53,792.83],[138,-5631.75,771.31]]){
    const mesh=new Mesh()
    v.build(mesh,{x0:x-24,x1:x+24,z0:z-24,z1:z+24},false)
    let asphalt=-Infinity
    for(let i=0;i<mesh.count*6;i+=18){
      if(mesh.u[i+4]!==0x696b6c)continue
      const [a,b,c]=[0,6,12].map(j=>mesh.f.subarray(i+j,i+j+3))
      const edge=(p,q)=>(p[0]-x)*(q[2]-z)-(p[2]-z)*(q[0]-x)
      const wa=edge(b,c),wb=edge(c,a),wc=edge(a,b),area=wa+wb+wc
      if(Math.abs(area)<1e-8||Math.min(wa/area,wb/area,wc/area)<0)continue
      asphalt=Math.max(asphalt,(wa*a[1]+wb*b[1]+wc*c[1])/area)
    }
    assert.ok(Number.isFinite(asphalt),'rendered asphalt on road '+roadIndex)
    const heading=w.nearest(x,z,20,s=>s.index===roadIndex).s.angle
    driver.teleport({x,z,heading,roadIndex})
    // The render mesh adds a 36 mm offset for the asphalt finish.
    assert.ok(Math.abs(driver.y+.036-asphalt)<.002,'spawn on road '+roadIndex)
    driver.update({turn:0,forward:0},1/60,0)
    assert.ok(Math.abs(driver.y+.036-asphalt)<.002,'idle on road '+roadIndex)
  }
})
test('all mapped ramp junctions have a common elevation on every connecting arm',()=>{
  const ends=new Map()
  for(const t of v.spans){
    const s=t.s
    if(!ends.has(s))ends.set(s,[0,0])
    if(Math.hypot(s.ax-t.ax,s.az-t.az)<.05)ends.get(s)[0]=t.ha
    if(Math.hypot(s.bx-t.bx,s.bz-t.bz)<.05)ends.get(s)[1]=t.hb
  }
  let raised=0
  for(const n of w.graph){
    if(n.all.length<2)continue
    const heights=n.all.map(s=>ends.get(s)?.[n===s.a?0:1]??0)
    if(Math.max(...heights)>0)raised++
    assert.ok(Math.max(...heights)-Math.min(...heights)<.1,'height step at '+n.x+', '+n.z)
  }
  // Five former ramp nodes now sit at grade along the Nonghyup access lanes.
  assert.ok(raised>=276)
})
test('long decks reach street level before the Jigang-ro intersections, with clearance over the lower road',()=>{
  for(const [id,end] of [[551,true],[1834,false]]){
    const parts=w.segments.filter(s=>s.index===id),len=parts.at(-1).start+parts.at(-1).d
    let previous=0
    for(let i=0;i<=145;i+=.5){
      const d=end?len-i:i,s=parts.find(s=>s.start<=d&&d<=s.start+s.d)
      const x=s.ax+(d-s.start)*s.dx,z=s.az+(d-s.start)*s.dz
      const lift=v.surface(x,z,-1,s.angle,id)
      assert.ok(Math.abs(lift-previous)<.13,id+' abrupt change at '+i)
      assert.equal(w.wet(x,z,lift),false)
      previous=lift
    }
    assert.ok(previous>8)
  }
  for(const [x,z] of [[-6386.8,773.2],[-6376.4,777.8],[-79.6,-393.6]]){
    assert.equal(v.nearestDeck(x,z,0,null,-1),null,'raised intersection at '+x+', '+z)
  }
  for(const p of v.piers.filter(p=>[551,1834].includes(p.s.index))){
    const lift=v.surface(p.x,p.z,-1,p.s.angle,p.s.index)
    assert.ok(Math.abs(p.rise-lift)<.12,'pier must end below the sloping deck')
  }
})
test('Hwabo-ro entry and exit rails follow the perimeter and leave both tapers open',()=>{
  const mesh=new Mesh(),beam=mesh.beam.bind(mesh)
  let rails=0
  mesh.beam=(a,b,r,color,...rest)=>{
    if(color==='#a8b0ae'){
      rails++
      for(const t of [.05,.25,.5,.75,.95]){
        const x=a[0]+t*(b[0]-a[0]),z=a[2]+t*(b[2]-a[2])
        assert.equal(v.nearestDeck(x,z,-.10,null,-1),null,'guardrail inside a lane at '+x+', '+z)
      }
    }
    beam(a,b,r,color,...rest)
  }
  v.build(mesh,{x0:-730,x1:-641,z0:1100,z1:1230})
  assert.ok(rails>100,'outer safety rails still present')
  for(const id of [588,1086,429,109]){
    assert.ok(v.spans.some(t=>t.s.index===id&&t.edges),'open taper on road '+id)
  }
})
test('only the level sections of a partially elevated way are drawn on the ground',()=>{
  const pieces=id=>w.segments.filter(s=>s.index===id).flatMap(s=>v.groundSections.get(s)??s)
  assert.deepEqual(pieces(429),[])
  assert.deepEqual(pieces(129),[])
  const ramp=pieces(588)
  assert.ok(ramp.length&&ramp[0].az<970&&ramp.at(-1).bz>1040&&ramp.at(-1).bz<1080)
  assert.ok(pieces(1932).some(s=>s.ax>-333&&s.bx<-333),'lower service road survives')
})
test('both Nonghyup driveways are at street level without lowering the crossing over the riverside lane',()=>{
  const branch=w.segments.find(s=>s.index===1130)
  for(let i=0;i<=24;i++)for(const side of [-2,0,2]){
    const x=branch.ax+branch.dx*branch.d*i/24-branch.dz*side
    const z=branch.az+branch.dz*branch.d*i/24+branch.dx*side
    assert.ok(!v.nearestDeck(x,z,.1,null,-1),'no elevated barrier at '+[x,z])
  }
  for(const [x,z] of [[-216,831],[-238,823],[-241.2,807.4],[-237,812],[-235,814],[-223.9,807.1],[-269.6,802.5],[-260.47,806.36]]){
    assert.equal(v.surface(x,z,0,0),0)
    assert.equal(v.collision(x,z,1,0),false)
  }
  const under=w.nearest(-334,816,8,s=>s.index===1932)
  assert.ok(v.surface(under.x,under.z,-1,0,368)>7.7)
  assert.equal(v.surface(under.x,under.z,0,under.s.angle),0)
})
test('all four Seoyang-ro lanes stay smooth across the raised side-street junctions',()=>{
  const road=[754,368,367].flatMap(id=>w.segments.filter(s=>s.index===id))
  for(const lane of [-3,-1,1,3]){
    let lift=0,peak=0
    for(const s of road)for(let d=0;d<s.d;d+=.2){
      const offset=lane*s.width/8
      const x=s.ax+s.dx*d-s.dz*offset,z=s.az+s.dz*d+s.dx*offset
      const h=v.surface(x,z,lift,s.angle)
      assert.ok(Math.abs(h-lift)<.1,'step at '+x+', '+z)
      peak=Math.max(peak,h)
      lift=h
    }
    assert.ok(peak>7.8&&lift<.1)
  }
})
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
