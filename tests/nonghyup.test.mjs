import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'
import {buildNonghyup} from '../public/src/nonghyup.js'

const b={...world.buildings.find(b=>b.i===852),floors:1,height:6.35}
function draw(detail){
  const m=new Mesh(),labels=[]
  assert.ok(buildNonghyup(m,world,b,(a,b,c,d,text)=>{
    labels.push({x:(a[0]+b[0])/2,z:(a[2]+b[2])/2,text})
    m.quad(a,b,c,d,0xffffff,9)
  },detail))
  return {m,labels}
}
test('market, bakery and ATM face their own forecourts',()=>{
  const {labels,m}=draw(true)
  for(const [name,x,z] of [['화순농협 서부지점',-213,797],['하나로마트',-205,797],['미담',-194,782],['365 Auto Bank',-220,799]]){
    const l=labels.find(l=>l.text===name)
    assert.ok(l&&Math.hypot(x-l.x,z-l.z)<2,name)
  }
  assert.equal(labels.filter(l=>l.text==='LOCAL FOOD').length,2)
  assert.ok(m.count/3<2100)
  for(let i=0;i<m.count*6;i+=6)assert.ok(m.f[i+2]<805)
})
test('one-storey market roof has the full surveyed area available as geometry at both detail levels',()=>{
  for(const detail of [true,false]){
    const {m}=draw(detail)
    let horizontalArea=0
    for(let i=0;i<m.count*6;i+=18){
      if(m.u[i+4]!==0x8b9694)continue
      const pts=[0,6,12].map(j=>m.f.slice(i+j,i+j+3))
      assert.ok(pts.every(p=>Math.abs(p[1]-b.y-b.height)<.001))
      const [a,c,d]=pts
      horizontalArea+=Math.abs((c[0]-a[0])*(d[2]-a[2])-(d[0]-a[0])*(c[2]-a[2]))/2
    }
    const r=b.ring
    let surveyed=0
    for(let i=0;i<r.length;i+=2){
      const j=(i+2)%r.length
      surveyed+=r[i]*r[j+1]-r[i+1]*r[j]
    }
    assert.ok(Math.abs(horizontalArea-Math.abs(surveyed)/2)<.01)
    if(!detail)assert.ok(m.count/3<110)
  }
})

test('world registration and driveway provide a direct paved approach to the doors',async()=>{
  const {offPavement}=await import('../public/src/terrain.js')
  const {bays,marketPosts}=await import('../public/src/parking.js')
  const market=world.buildings.find(b=>b.i===852)
  assert.equal(market.name,'화순농협 서부지점')
  assert.equal(market.floors,1)
  assert.equal(market.height,6.35)
  for(let z=798.2;z<831;z+=.25){
    assert.equal(world.hitBuilding(-216,z,1.05),null)
    for(const x of [-216.9,-215.1])assert.equal(offPavement(world,{x,z}),false)
  }
  for(const x of marketPosts)assert.ok(world.hitBuilding(x,798.45,.06))
  const spots=bays.filter(b=>b.z===816&&b.x< -230)
  assert.equal(spots.length,8)
  assert.equal(spots.filter(b=>b.type).length,2)
  for(const bay of spots){
    const near=world.nearest(bay.x,bay.z,24)
    assert.ok(near.d>near.s.width/2+bay.length/2)
    assert.equal(world.hitBuilding(bay.x,bay.z,2.65),null)
    assert.equal(offPavement(world,bay),false)
  }
})
