import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildX5} from '../public/src/x5.js'
import {buildCountryman} from '../public/src/countryman.js'
import {buildRexton} from '../public/src/rexton.js'

function vertices(mesh,color){
  const points=[]
  for(let i=0;i<mesh.count;i++){
    const k=i*6
    if(mesh.u[k+4]===color){
      const p=mesh.f.subarray(k,k+3),normal=mesh.u[k+3]
      points.push({x:p[0],y:p[1],z:p[2],nz:(normal<<8)>>24,mat:normal>>>24})
    }
  }
  return points
}
const models=[['X5',buildX5,4000,4],['Countryman',buildCountryman,7333,0],['Rexton',buildRexton,4250,6]]
for(const [name,build,budget,projectors] of models){
  test(name+' exterior trim fits the cached mesh and its lamp chambers face the road',()=>{
    const mesh=new Mesh()
    build(mesh)
    assert.ok(mesh.count/3<budget)
    const bezel=vertices(mesh,0xb4c1c7)
    assert.ok(bezel.some(p=>p.z< -2&&p.mat===6),'enamel badge has a separate metal lip')
    const optics=vertices(mesh,0xbcdaeb)
    assert.equal(optics.length,projectors*15)
    assert.ok(optics.every(p=>p.mat===5&&p.nz<0&&p.z< -2))
    if(projectors)assert.ok(vertices(mesh,0x9eaeb7).every(p=>p.mat===6&&p.nz<0))
    if(name==='Countryman'){
      const intake=vertices(mesh,0x1e282d)
      assert.ok(intake.length>200&&intake.every(p=>p.z < -2),'recessed honeycomb walls')
    }
    if(name==='Rexton'){
      const wrap=vertices(mesh,0x682936),guides=vertices(mesh,0xdb4246)
      assert.ok(wrap.length>0&&wrap.every(p=>p.mat===1&&p.z>2))
      assert.ok(guides.length>wrap.length&&guides.every(p=>p.mat===4&&p.z>2))
    }
  })
}
