import assert from 'node:assert/strict'
import test from 'node:test'
import {world} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'
import {inRing,ringsDistance} from '../public/src/math.js'
import {buildSsangchung,ssangchungProfile} from '../public/src/ssangchung.js'

function draw(b,detail){
  const m=new Mesh(),labels=[]
  const sign=(a,c,d,e,text)=>{
    labels.push({text,x:(a[0]+c[0])/2,z:(a[2]+c[2])/2})
    m.quad(a,c,d,e,0xffffff,9)
  }
  assert.equal(buildSsangchung(m,world,b,sign,detail),true)
  return {m,labels}
}

for(const [id,height,names] of [[865,4.5,['빛고을닭강정','바다야','CU']],[859,7.8,['처갓집양념치킨','GS25']]]){
  test('registered shop facades and roof at building '+id,()=>{
    const b=world.buildings.find(b=>b.i===id),site=ssangchungProfile(b)
    assert.equal(site.height,height)
    assert.equal(site.floors,id===865?1:2)
    const {m,labels}=draw(b,true),low=draw(b,false)
    assert.equal(low.labels.length,0)
    assert.ok(low.m.count<m.count/4)
    assert.deepEqual(labels.map(l=>l.text),names)
    assert.ok(labels.every(l=>id===865?l.z>b.z1-.2:l.z<b.z0+.2))
    if(id===865)assert.ok(labels[0].x<labels[1].x&&labels[1].x<labels[2].x)
    for(const mesh of [m,low.m]){
      let roofTriangles=0
      for(let i=0;i<mesh.count;i+=3){
        const pts=[0,1,2].map(k=>Array.from(mesh.f.slice(6*(i+k),6*(i+k)+3)))
        if(pts.every(([,y])=>Math.abs(y-b.y-height)<.002))roofTriangles++
        for(const [x,y,z] of pts){
          assert.ok(Number.isFinite(y)&&y<=b.y+height+.002)
          assert.ok(inRing(b.ring,x,z)||ringsDistance(b.ring,x,z)<b.clearance)
        }
      }
      assert.ok(roofTriangles>=b.ring.length/2-2)
    }
  })
}

test('a different parcel cannot inherit the shop row',()=>{
  assert.equal(ssangchungProfile({i:865,address:'쌍충로 1'}),null)
  assert.equal(buildSsangchung(new Mesh(),world,{i:12},()=>{}),false)
})
