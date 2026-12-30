import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {TAU} from '../public/src/math.js'
import {drawMount,drawMountContact,saddleHeight} from '../public/src/mount-art.js'
import {mountTypes} from '../public/src/mounts.js'

const kinds=['pig','cow','horse'],flat={height:()=>0}
function scene(){
  const models=new Map(),objects=[],contacts=[]
  const actors={geometry(key,build){
    if(!models.has(key)){const mesh=new Mesh();build(mesh);models.set(key,{key,mesh})}
    return models.get(key)
  },r:{contacts,push:(mesh,model)=>objects.push({...mesh,model})}}
  return {models,objects,contacts,actors,draw(kind,props={},first=false,parked=false,w=flat){
    objects.length=contacts.length=0
    drawMount(actors,w,{x:0,y:0,z:0,heading:0,mount:kind,speed:0,phase:0,...props},first,parked)
    return objects
  }}
}
const at=(m,x,y,z)=>[0,1,2].map(i=>m[i]*x+m[4+i]*y+m[8+i]*z+m[12+i])
function vertices({mesh,model}){
  return Array.from({length:mesh.count},(_,i)=>at(model,...mesh.f.subarray(i*6,i*6+3)))
}
const hoofs=parts=>parts.filter(v=>v.key.endsWith('-hoof'))
test('distinct pig, cow and horse meshes fit their saddle; parked and first person show animal and tack',()=>{
  const vis=scene()
  assert.deepEqual(kinds.map(saddleHeight),[.94,1.48,1.64])
  for(const kind of kinds){
    const parts=vis.draw(kind,{outfit:2})
    assert.equal(parts.length,16)
    const rider=parts.find(v=>v.key.endsWith('rider-2'))
    assert.ok(Math.abs(rider.model[13]-saddleHeight(kind))<.015)
    const body=parts[0].mesh
    assert.ok(body.count>3500&&body.count<23000)
    const bounds=vertices(parts[0])
    assert.ok(bounds.every(v=>v.every(Number.isFinite)))
    assert.ok(Math.min(...bounds.map(v=>v[2]))<(kind==='pig'?-1.06:-1.45))
    const held=parts[1].key
    assert.ok(held.endsWith('reins-held'))
    assert.equal(vis.draw(kind,{},true).length,15)
    assert.equal(vis.objects[1].key,held)
    assert.equal(vis.draw(kind,{},false,true).length,15)
    assert.ok(vis.objects[1].key.endsWith('reins-rest'))
    assert.equal(vis.draw(kind,{outfit:999})[15].key,'mount-'+kind+'-rider-0')
  }
  assert.equal(vis.draw('unlisted').length,0)
})
test('all four resting hoof soles follow flat and sloping ground at arbitrary headings',()=>{
  const vis=scene()
  for(const slope of [0,.074])for(const kind of kinds)for(const heading of [0,.72,2.54]){
    const w={height:(x,z)=>.82+slope*(x*.4-z)}
    const x=21,z=-18,y=w.height(x,z)+3.65
    const parts=vis.draw(kind,{x,y,z,lift:3.65,heading},false,true,w)
    const feet=hoofs(parts)
    assert.equal(feet.length,4)
    for(const part of feet){
      const minimum=Math.min(...vertices(part).map(([x,y,z])=>y-w.height(x,z)-3.65))
      assert.ok(minimum>-.026&&minimum<.022,kind+' sole clearance '+minimum)
    }
  }
})
test('limbs reverse with travel, tuck on jumps and animate continuously without allocating new meshes per frame',()=>{
  const vis=scene()
  for(const kind of kinds){
    const spec=mountTypes[kind]
    const take=props=>hoofs(vis.draw(kind,props)).map(v=>Array.from(v.model))
    const rest=take({}),forward=take({speed:1.2,phase:1.0}),back=take({speed:-1.2,phase:1.0})
    for(let i=0;i<4;i++)assert.ok(Math.abs(forward[i][14]+back[i][14]-2*rest[i][14])<.003)
    const jumping=take({jump:.8})
    assert.ok(jumping.every((p,i)=>p[13]>rest[i][13]+.83))
    const size=vis.models.size
    for(const speed of [1.2,spec.pace,(spec.pace+spec.sprint)/2,spec.sprint]){
      const perLeg=Array.from({length:4},()=>[])
      for(let i=0;i<=32;i++){
        const pose=take({speed,phase:i*TAU/32})
        pose.forEach((p,j)=>perLeg[j].push(p))
      }
      for(const hoof of perLeg){
        assert.ok(hoof.every(m=>m.every(Number.isFinite)))
        assert.ok(Math.abs(hoof[0][13]-hoof.at(-1)[13])<.0001)
        assert.ok(Math.abs(hoof[0][14]-hoof.at(-1)[14])<.0001)
        assert.ok(Math.max(...hoof.map(p=>p[13]))-Math.min(...hoof.map(p=>p[13]))>.04)
      }
    }
    assert.equal(vis.models.size,size)
  }
})

test('each resting animal submits one blended quad per sole and belly in a single contact draw',()=>{
  const vis=scene(),w={height:(x,z)=>6+.05*x-.03*z}
  for(const mount of kinds){
    const p={mount,x:-.5,z:1.25,heading:1.14}
    vis.contacts.length=0
    drawMountContact(vis.actors,w,p)
    const [shadow]=vis.contacts
    assert.equal(vis.contacts.length,1)
    assert.equal(shadow.mesh.mesh.count,30)
    const material=i=>shadow.mesh.mesh.u[i*6+3]>>>24
    assert.equal(material(0),16)
    assert.deepEqual([6,12,18,24].map(material),[23,23,23,23])
    for(const [x,y,z] of vertices({...shadow.mesh,model:shadow.model})){
      const bias=y-w.height(x,z)
      assert.ok(bias>.03&&bias<.046)
    }
    const stationaryKey=shadow.mesh.key
    vis.draw(mount,{...p,y:w.height(p.x,p.z)},true,false,w)
    assert.equal(vis.contacts[0].mesh.key,stationaryKey)
  }
})
test('moving contacts follow planted feet, stay on the support when airborne and fade away',()=>{
  const vis=scene(),state={x:3,z:-5,y:8,lift:8,heading:.75,speed:4,phase:1.2}
  const deck={height:()=>0,viaducts:{surface:()=>8}}
  const feet=hoofs(vis.draw('horse',state,false,false,deck))
  const shadows=vis.contacts.filter(c=>c.mesh.key.endsWith('-hoof'))
  assert.ok(shadows.length>=2)
  for(const shadow of shadows){
    assert.ok(feet.some(f=>Math.hypot(f.model[12]-shadow.model[12],f.model[14]-shadow.model[14])<.001))
    assert.ok(Math.abs(shadow.model[13]-8.038)<.001)
  }
  vis.draw('horse',{...state,jump:.85},true,false,deck)
  assert.equal(vis.contacts.length,1)
  assert.ok(vis.contacts[0].fade>0&&vis.contacts[0].fade<1)
  assert.ok(Math.abs(vis.contacts[0].model[13]-8.038)<.001)
  vis.draw('horse',{...state,jump:2.9},false,false,deck)
  assert.equal(vis.contacts.length,0)
})
test('hooves over a deck edge do not leave contact decals in the air',()=>{
  const vis=scene(),deck={height:()=>0,viaducts:{surface:x=>x>0?8:0}}
  vis.draw('horse',{x:.05,y:8,lift:8},false,false,deck)
  assert.equal(vis.contacts.length,3)
  const patches=vis.contacts.filter(c=>c.mesh.key.endsWith('-hoof'))
  assert.equal(patches.length,2)
  assert.ok(patches.every(c=>c.model[12]>0&&c.model[13]>8))
})
