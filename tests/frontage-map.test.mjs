import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'
import {building} from '../public/src/architecture.js'
import {Atlas} from '../public/src/atlas.js'

test('the opening stretch has the correct sides and public storefront names in the 3D mesh',()=>{
  for(const [n,name,side] of [[135,'화성숯불구이',-1],[136,'교촌치킨',1],[138,'광덕포차',1],
    [140,'친구야놀자',1],['140-1','네일드날',1],[142,'페리카나치킨',1],[141,'네일리',-1]]){
    const b=w.buildings.find(b=>b.address==='광덕로 '+n)
    assert.equal(b.type,'shop')
    const labels=[]
    building(new Mesh(),{writer:()=> (a,c,d,e,text)=>labels.push({a,c,text})},w,b)
    const label=labels.find(q=>q.text===name)
    assert.ok(label,b.address+' / '+name)
    assert.ok((b.x-1130)*side>0)
    assert.ok((b.x-(label.a[0]+label.c[0])/2)*side>0,b.address+' faces the street')
  }
})
test('all unique signs around town fit the atlas without reusing another name',()=>{
  const atlas=Object.create(Atlas.prototype)
  Object.assign(atlas,{ctx:{fillRect(){},fillText(){}},keys:new Map(),version:0})
  for(const b of w.buildings)building(new Mesh(),atlas,w,b)
  assert.ok(atlas.keys.size>650)
  assert.ok(atlas.keys.size<1900,'reserve remaining capacity for vehicles and road signs')
})
test('estimated roofprints are marked and linked to commercial evidence',()=>{
  const extra=w.buildings.filter(b=>b.flags&8)
  assert.equal(extra.length,w.data.stats.estimatedShops)
  assert.ok(extra.length>0)
  for(const b of extra){
    assert.equal(b.type,'shop')
    assert.ok(b.shops.length)
    assert.ok(b.clearance>=.55)
    assert.ok(w.inside(b.x,b.z))
  }
})
