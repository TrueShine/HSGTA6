import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {koreanTrucks} from '../public/src/korean-trucks.js'

const expected={
  porter:{length:5.155,height:1.970,wheelbase:2.640,frontTrack:1.485,rearTrack:1.320,deck:.780},
  bongo:{length:5.115,height:1.995,wheelbase:2.615,frontTrack:1.490,rearTrack:1.340,deck:.784}
}
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,`${a} should be within ${eps} of ${b}`)
const vertices=v=>{
  const mesh=new Mesh()
  v.build(mesh,'#37658e')
  return Array.from({length:mesh.count},(_,i)=>{
    const j=i*6
    return {x:mesh.f[j],y:mesh.f[j+1],z:mesh.f[j+2],normal:mesh.u[j+3]&0xffffff,mat:mesh.u[j+3]>>>24,c:mesh.u[j+4]}
  })
}

for(const [id,v] of Object.entries(koreanTrucks)){
  const data=vertices(v),s=v.spec,e=expected[id]
  test(id+' has full-scale cab, body and wheelbase with clearance for both rear tyre pairs',()=>{
    close(s.length,e.length);close(s.width,1.740);close(s.height,e.height)
    close(s.axleFront+s.axleRear,e.wheelbase);close(s.track,e.frontTrack)
    close(s.rearTrack-.158,e.rearTrack);assert.ok(s.rearRadius<s.radius)
    close(Math.max(...data.map(p=>p.y)),e.height,.001)
    close(Math.min(...data.map(p=>p.z)),-s.length/2,.003)
    close(Math.max(...data.map(p=>p.z)),s.length/2,.003)
    assert.ok(data.length/3<4500)
    for(const {x,y,z,normal} of data){
      assert.ok(Number.isFinite(x+y+z)&&normal!==0)
      if(Math.abs(x)>s.track*.5-.088)assert.ok(Math.hypot(z+s.axleFront,y-s.radius)>s.radius-.008)
      if(Math.abs(x)>s.rearTrack*.5-.158-.066)assert.ok(Math.hypot(z-s.axleRear,y-s.rearRadius)>s.rearRadius-.008)
    }
  })
  test(id+' carries an empty ribbed steel bed, front rack and a raised fold-down gate',()=>{
    const bed=data.filter(v=>v.z>.1&&Math.abs(v.x)<.805)
    const loadSurface=bed.filter(v=>v.y>=e.deck-.0001&&v.y<e.deck+.014)
    assert.ok(loadSurface.length>=28)
    assert.ok(loadSurface.some(v=>v.z>s.length/2-.10))
    assert.ok(data.some(v=>v.z<-.25&&v.z>-.6&&v.y>1.7&&Math.abs(v.x)<.72))
    assert.ok(!bed.some(v=>v.z<s.length/2-.13&&v.y>e.deck+.02))
    assert.ok(data.some(v=>v.z>s.length/2-.1&&Math.abs(v.y-e.deck-.355)<.019))
    // At the rear edge, the deck and tailgate meet at the same height and overlap in depth.
    const floor=data.filter(v=>Math.abs(v.y-e.deck)<.0001&&Math.abs(v.x)>.83)
    assert.ok(floor.some(v=>v.z>s.length/2-.06))
  })
  test(id+' has paintable panels, working light materials and two readable plate surfaces',()=>{
    assert.ok(data.some(v=>v.mat===1&&v.c===0x37658e))
    for(const s of [-1,1]){
      assert.ok(data.some(v=>v.x*s>.77&&v.y>1.42&&v.mat===2))
      for(const mat of [3,5])assert.ok(data.some(v=>v.x*s>.48&&v.z< -2.11&&v.mat===mat))
      assert.ok(data.some(v=>v.x*s>.41&&v.z>2.3&&v.mat===4))
    }
    for(const i of [0,2]){
      const [y,z]=v.plates.slice(i,i+2)
      const face=data.filter(p=>Math.abs(p.z-z)<.00001&&p.c===0xe1e3df)
      assert.equal(face.length,6)
      close(Math.max(...face.map(p=>p.x))-Math.min(...face.map(p=>p.x)),.520)
      close(Math.max(...face.map(p=>p.y)),y+.055);close(Math.min(...face.map(p=>p.y)),y-.055)
    }
  })
}
