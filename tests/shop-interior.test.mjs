import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {building} from '../public/src/architecture.js'
import {shopGlass,roomFamily} from '../public/src/shop-interior.js'
import {world} from './fixture.mjs'

function windows(mesh){
  const out=[]
  for(let i=0;i<mesh.count;i+=3){
    if(mesh.u[i*6+3]>>>24!==45)continue
    out.push([i,i+1,i+2].map(j=>{
      const k=j*6,uv=mesh.u[k+5]
      return {x:mesh.f[k],y:mesh.f[k+1],z:mesh.f[k+2],u:(uv&65535)/1024,v:(uv>>>16)/1024}
    }))
  }
  return out
}
test('store windows encode complete room bays within the signed short UV and keep the room family across the glass',()=>{
  const p=(x,y,z)=>[x,y,z]
  for(const seed of [-138,8,9999])for(const kind of ['dining','grocer','salon','upstairs']){
    const family=kind==='upstairs'?3:roomFamily(kind)
    const m=new Mesh()
    shopGlass(m,p,0,4.5,.2,2.4,.105,'#b4b0a2',family,seed,37)
    const glass=windows(m).flat()
    assert.equal(glass.length,6)
    assert.ok(glass.every(v=>Math.floor(v.v)===family&&v.u>0&&v.u<32&&v.z>.1&&v.z<.11))
    assert.ok(Math.max(...glass.map(v=>v.u))-Math.min(...glass.map(v=>v.u))>11.99)
    assert.equal(m.u[4],0xb4b0a2)
    shopGlass(m,p,0,.003,.2,2,.105,'#b4b0a2',family,seed)
    assert.equal(m.count,6)
  }
})
test('display, dining and upper floor interiors reach the shopfronts facing both real streets with a near-only draw budget',()=>{
  const atlas={writer:m=>(a,b,c,d)=>m.quad(a,b,c,d,'#ffffff',7)}
  const rows=[]
  for(const number of [135,136,138,140,'140-1',142]){
    const b=world.buildings.find(v=>v.address==='광덕로 '+number)
    const near=new Mesh(),far=new Mesh()
    building(near,atlas,world,b,true)
    building(far,atlas,world,b,false)
    const glass=windows(near).flat()
    assert.ok(glass.length>=12)
    assert.deepEqual(windows(far),[])
    assert.ok(near.count<2200)
    rows.push(...glass.map(v=>Math.floor(v.v)))
    if(number===138){
      const dining=glass.filter(v=>Math.floor(v.v)===0)
      assert.ok(dining.some(v=>v.x<b.x0&&v.y<b.y+2.45))
      assert.ok(dining.some(v=>v.z>b.z1&&v.y<b.y+2.45))
      const upper=glass.filter(v=>Math.floor(v.v)===3)
      assert.ok(upper.length>12&&upper.every(v=>v.y>b.y+3.6))
    }
  }
  assert.deepEqual([...new Set(rows)].sort(),[0,1,2,3])
})
