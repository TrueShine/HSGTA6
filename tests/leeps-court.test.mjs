import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {apartment} from '../public/src/apartments.js'
import {Mesh} from '../public/src/mesh.js'
import {HANYANG,westEntrance,westEntrySolids} from '../public/src/hanyang.js'
import {courtWalk,westGarden} from '../public/src/leeps-detail.js'

function vertices(m,accept){
  const points=[]
  for(let i=0;i<m.count;i++){
    const j=i*6
    if(accept(m.u[j+4],m.u[j+3]>>>24))points.push([m.f[j],m.f[j+1],m.f[j+2]])
  }
  return points
}

test('the west guardhouse has back and street glazing, a service door and two outward-facing Korean signs',()=>{
  const m=new Mesh(),labels=[]
  westEntrance(m,(a,b,c,d,text)=>labels.push({a,b,text}),w)
  const glass=vertices(m,(_,mat)=>mat===2),wall=labels.filter(s=>s.text==='경비실')
  assert.equal(wall.length,2)
  assert.ok(wall.some(s=>s.a[0]<-167&&s.b[2]>s.a[2]))
  assert.ok(wall.some(s=>s.a[2]<724.37&&s.a[0]>s.b[0]))
  assert.ok(glass.some(([x,y,z])=>z>727.65&&x>-166.8&&x<-164.45))
  assert.ok(glass.some(([x,y,z])=>z>727.65&&x>-164.05))
  assert.ok(glass.some(([x,y,z])=>x<-167.08&&z>724.8))
  assert.ok(vertices(m,(c,mat)=>c===0xffe2ac&&mat===5).length>=24)
  assert.ok(labels.some(l=>l.text==='PARKING'))
  assert.equal(westEntrySolids.length,8)
  assert.ok(m.count/3<2100)
})

test('the paved walk joins the west gate to tower 104 at survey grade and leaves the road and rail trail clear',()=>{
  const m=new Mesh()
  courtWalk(m,w)
  const p=vertices(m,()=>true),z=p.map(v=>v[2])
  assert.ok(Math.min(...z)>723&&Math.max(...z)>742&&Math.max(...z)<742.2)
  for(const [x,y,z] of p){
    const road=w.nearest(x,z,30,s=>s.kind>0)
    assert.ok(road.d>road.s.width/2+.45)
    assert.ok(!w.hitBuilding(x,z,.09))
    assert.ok(y-w.height(x,z)>.034&&y-w.height(x,z)<.059)
    assert.equal(w.tracks.near(x,z,7).length,0)
  }
  const tower=w.buildings.find(b=>b.complex===HANYANG&&b.number===104)
  let door
  apartment(new Mesh(),(a,b,c,d,t)=>{if(t==='104  1·2')door=[(a[0]+b[0])/2,(a[2]+b[2])/2]},w,tower)
  assert.ok(door&&Math.hypot(door[0]+156.76,door[1]-742.13)<2)
})

test('low landscaped pockets remain behind the booth with foliage and no intrusion into the carriageway or rail promenade',()=>{
  const m=new Mesh()
  westGarden(m,w)
  const leaves=vertices(m,(_,mat)=>mat===15),all=vertices(m,()=>true)
  assert.ok(leaves.length>300)
  assert.ok(leaves.some(([x,y,z])=>x<-166&&y-w.height(x,z)>2))
  assert.ok(leaves.some(([x,y,z])=>x>-155&&y-w.height(x,z)>3))
  for(const [x,y,z] of all){
    assert.ok(x>-171&&x<-149&&z>727.7&&z<737.4)
    assert.ok(y-w.height(x,z)<4.2)
    const road=w.nearest(x,z,30,s=>s.kind>0)
    assert.ok(road.d-road.s.width/2>5)
  }
})

test('104 and 105 each retain two entrance signs, two mailbox banks, tactile paving and canopy luminaires in close LOD',()=>{
  for(const n of [104,105]){
    const b=w.buildings.find(b=>b.complex===HANYANG&&b.number===n),m=new Mesh(),low=new Mesh(),labels=[]
    apartment(m,(a,b,c,d,t)=>{if(t.includes('·'))labels.push({a,b,t})},w,b)
    apartment(low,()=>{},w,b,false)
    assert.equal(labels.length,2)
    if(n===105){
      const north=labels.find(l=>Math.abs(l.b[2]-l.a[2])<.2)
      assert.equal(north.t,'105동  4·5라인')
      assert.ok(labels.find(l=>l!==north).t.includes('1·2·3'))
    }
    assert.equal(vertices(m,(c,mat)=>c===0xaaa89e&&mat===6).length,12*6)
    assert.equal(vertices(m,(c,mat)=>c===0xfff0d1&&mat===3).length,4*6)
    assert.equal(vertices(m,c=>c===0xbd9b5c).length,2*6)
    assert.equal(vertices(low,c=>c===0xaaa89e||c===0xbd9b5c).length,0)
    assert.ok(m.count<4800)
  }
})
