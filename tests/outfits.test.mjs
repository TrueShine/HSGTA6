import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {outfits,buildPerson,buildStrikePose,buildSeatedDriver,buildDrivingArms} from '../public/src/people.js'

function geometry(build,...args){
  const mesh=new Mesh()
  build(mesh,...args)
  const colors=new Map()
  for(let i=0;i<mesh.count;i++){
    const j=i*6,key=mesh.u[j+4],point=[mesh.f[j],mesh.f[j+1],mesh.f[j+2]]
    assert.ok(point.every(Number.isFinite))
    if(!colors.has(key))colors.set(key,[])
    colors.get(key).push(point)
  }
  return {mesh,colors}
}
const rgb=s=>parseInt(s.slice(1),16)
const skin=0xc89375,hair=0x28242a,belt=0x20262a

test('every wardrobe choice dresses the same avatar on foot, in both seats and during actions',()=>{
  assert.equal(outfits.length,6)
  assert.equal(new Set(outfits.map(x=>x.name)).size,outfits.length)
  const base=geometry(buildPerson,0,0,0,false,0)
  for(const [id,{name,colors}] of outfits.entries()){
    assert.match(name,/[가-힣]/)
    assert.equal(colors.length,3)
    for(const c of colors)assert.match(c,/^#[0-9a-f]{6}$/i)
    const [body,sleeve,pants]=colors.map(rgb)
    const walker=geometry(buildPerson,0,0,0,false,id)
    assert.deepEqual(walker.colors.get(hair),base.colors.get(hair))
    for(const g of [walker,geometry(buildSeatedDriver,id),geometry(buildSeatedDriver,id,true),geometry(buildStrikePose,'punch',.46,false,id)]){
      assert.ok(g.colors.has(body)&&g.colors.has(pants),name)
    }
    for(const g of [geometry(buildDrivingArms,.41,id),geometry(buildStrikePose,'punch',.46,true,id),
      geometry(buildStrikePose,'kick',.46,true,id),geometry(buildSeatedDriver,id,true)]){
      assert.ok(g.colors.has(sleeve)&&g.colors.has(skin),name)
    }
    if(id===1)assert.ok(walker.colors.get(skin).length>base.colors.get(skin).length+150,'short sleeves expose both forearms')
  }
})

test('a front passenger has two hands on their lap and the seat belt crosses their outer shoulder',()=>{
  const seated=geometry(buildSeatedDriver,2),rider=geometry(buildSeatedDriver,2,true)
  const highX=g=>g.colors.get(belt).filter(([,y])=>y>.39).map(([x])=>x)
  assert.ok(highX(seated).every(x=>x<0))
  assert.ok(highX(rider).every(x=>x>0))
  assert.deepEqual(rider.colors.get(hair),seated.colors.get(hair))
  for(const sign of [-1,1]){
    const hand=([x,y,z])=>sign*x>.052&&sign*x<.18&&y<.14&&y>.01&&z<-.12&&z>-.31
    assert.ok(rider.colors.get(skin).filter(hand).length>45)
    assert.equal(seated.colors.get(skin).filter(hand).length,0)
  }
})

test('unknown outfits fall back to the original driver and residents preserve their own clothing',()=>{
  const current=geometry(buildPerson,.27,.64,0,false).mesh.data
  for(const id of [-1,6,1.4,null,'3','constructor']){
    assert.deepEqual(geometry(buildPerson,.27,.64,0,false,id).mesh.data,current)
  }
  for(let variant=1;variant<=6;variant++){
    assert.deepEqual(geometry(buildPerson,.27,.64,variant,true,3).mesh.data,
      geometry(buildPerson,.27,.64,variant,true).mesh.data)
  }
})
