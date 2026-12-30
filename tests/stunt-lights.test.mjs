import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {drawStuntPark,stuntLampHeads} from '../public/src/stunt-art.js'
import {buildStuntLights} from '../public/src/stunt-lights.js'
import {park,parkLocal,parkPoint,stuntLanes,rampHeight,rampWidth} from '../public/src/stunt-park.js'
import {world} from './fixture.mjs'

const terrain=(t,e)=>{const p=parkPoint(t,e);return world.height(p.x,p.z)}
function lightFaces(mesh){
  const faces=[]
  for(let n=0;n<mesh.count;n+=3){
    if((mesh.u[n*6+3]>>>24)!==5)continue
    const verts=[0,1,2].map(i=>Array.from(mesh.f.subarray((n+i)*6,(n+i)*6+3)))
    faces.push(verts)
  }
  return faces
}

test('all fifteen light banks map to visible emissive optics and follow surveyed terrain',()=>{
  let service
  drawStuntPark({w:world,r:{push(){}},geometry(key,build){
    const m=new Mesh();build(m);if(key==='stunt-park-service')service=m;return m
  },atlas:{writer:()=>()=>{}}},park)
  const faces=lightFaces(service),heads=stuntLampHeads(world)
  assert.equal(heads.length,15)
  const raised=stuntLampHeads({height:(x,z)=>world.height(x,z)+6.5})
  for(const [i,source] of heads.entries()){
    const {t,e}=parkLocal(source.x,source.z)
    assert.ok(source.power>=.85&&source.power<=1)
    assert.ok(Math.abs(raised[i].y-source.y-6.5)<1e-5)
    // The six old banks have a narrow dark joint between the two centre lenses.
    const point=[e,source.y,-t]
    assert.ok(faces.some(face=>point.every((v,j)=>v>=Math.min(...face.map(p=>p[j]))-.045&&v<=Math.max(...face.map(p=>p[j]))+.045)),String(i))
  }
})

test('each start box, takeoff and catch is inside the warm pool of a trackside lamp',()=>{
  const heads=stuntLampHeads(world)
  for(const l of stuntLanes){
    for(const t of [l.start,l.id===2?-46:l.lip,l.target]){
      const p=parkPoint(t,l.e),floor=terrain(t,l.e)+rampHeight(l,t)
      assert.ok(heads.some(head=>{
        const dy=head.y-floor,d=Math.hypot(head.x-p.x,dy,head.z-p.z)
        return dy>0&&d<22&&dy/d>.31
      }),l.key+' at '+t)
    }
  }
})

test('festival hardware clears the entrance, ramp surfaces, jumping apertures and landing disks',()=>{
  const m=new Mesh()
  buildStuntLights(m,world)
  assert.ok(m.count/3<1700)
  for(let i=0;i<m.count;i++){
    const [e,y,nt]=m.f.subarray(i*6,i*6+3),t=-nt
    assert.ok(Math.abs(t+77)>5.3)
    for(const l of stuntLanes){
      if(t>=l.rampStart&&t<=l.lip)assert.ok(Math.abs(e-l.e)>rampWidth(l,t)+.30)
      if(l.radius){
        assert.ok(Math.hypot(t-l.target,e-l.e)>l.targetRadius+.25)
        if(Math.abs(t-l.ring)<2)assert.ok(Math.abs(e-l.e)>l.radius+2)
      }
    }
    assert.ok(Number.isFinite(y))
  }
})
