import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildGwangdeok} from '../public/src/gwangdeok.js'
import {bays} from '../public/src/parking.js'
import {world} from './fixture.mjs'

const mesh=new Mesh(),signs=[]
buildGwangdeok(mesh,world,(a,b,c,d,label)=>{
  signs.push({a,b,c,d,label})
  mesh.quad(a,b,c,d,0xffffff,7)
})
test('the opening block has two outward street-name faces on the east corner and bounded roadside geometry',()=>{
  assert.equal(signs.length,2)
  const f=signs[0],back=signs[1]
  for(const s of signs){
    assert.equal(s.label,'일심4길')
    assert.ok(s.a[0]>1137.75&&s.b[0]<1140.8)
    assert.ok(s.c[1]>s.b[1])
  }
  assert.ok(f.b[0]>f.a[0]&&back.b[0]<back.a[0])
  assert.ok(mesh.count/3>2000&&mesh.count/3<6800)
  for(let i=0;i<mesh.count;i++){
    const [x,y,z]=mesh.f.subarray(i*6,i*6+3)
    assert.ok(x>=1096.7&&x<=1141.0&&z>=235.3&&z<=333.6)
    assert.ok(y>world.height(x,z)-.30&&y<world.height(x,z)+12.2)
  }
})
test('parked bays, building fronts and road surfaces remain clear of low street furniture',()=>{
  const adjacent=bays.filter(b=>b.x>1100&&b.x<1140&&b.z>310&&b.z<340)
  assert.equal(adjacent.length,2)
  const seen=new Set()
  let overRoad=0
  const check=(x,y,z)=>{
    const key=[x,y,z].map(v=>Math.round(v*80)).join(',')
    if(seen.has(key))return
    seen.add(key)
    const h=y-world.height(x,z),road=world.nearest(x,z,19,s=>s.kind>0)
    if(road&&road.d<road.s.width/2){
      assert.ok(h>5.55,`cross-street clearance ${h} m at ${x}, ${z}`)
      overRoad++
    }
    if(h<4.6){
      assert.equal(world.hitBuilding(x,z,.02),null,`building at ${x}, ${z}`)
      for(const bay of adjacent)assert.ok(Math.abs(x-bay.x)>1.43||Math.abs(z-bay.z)>bay.length*.5+.15,'parked car clearance')
    }
  }
  for(let i=0;i<mesh.count;i+=3){
    const vertices=[0,1,2].map(k=>mesh.f.subarray((i+k)*6,(i+k)*6+3))
    for(let j=0;j<3;j++){
      const a=vertices[j],b=vertices[(j+1)%3]
      check(a[0],a[1],a[2])
      check((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
    }
  }
  assert.ok(overRoad>25,'overhead lines span Gwangdeok-ro')
})
