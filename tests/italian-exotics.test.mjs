import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {italianExotics} from '../public/src/italian-exotics.js'
const close=(a,b)=>Math.abs(a-b)<1e-5
for(const [id,car] of Object.entries(italianExotics)){
  const mesh=new Mesh()
  car.build(mesh,'#e49a21')
  const vertices=Array.from({length:mesh.count},(_,i)=>({x:mesh.f[i*6],y:mesh.f[i*6+1],z:mesh.f[i*6+2],mat:mesh.u[i*6+3]>>>24,col:mesh.u[i*6+4]}))
  test(id+' leaves clear tyre apertures and closes the inner wheel houses',()=>{
    const {axleFront,axleRear,radius,track}=car.spec
    for(const axle of [-axleFront,axleRear])for(const s of [-1,1]){
      const near=vertices.filter(v=>Math.abs(v.z-axle)<.006)
      const outside=near.filter(v=>v.x*s>track*.5&&v.mat===1)
      assert.ok(outside.length)
      assert.ok(Math.min(...outside.map(v=>v.y))>2*radius+.015)
      assert.ok(near.some(v=>v.x*s>.45&&v.x*s<track/2&&v.y<radius&&v.col===0x111518))
    }
  })
  test(id+' has front and rear plate mounts facing out, working lamps and a consistent roof height',()=>{
    for(const [y,z] of [[car.plates[0],car.plates[1]],[car.plates[2],car.plates[3]]]){
      for(const x of [-.26,.26])for(const dy of [-.055,.055])
        assert.ok(vertices.some(v=>v.col===0xeeede6&&close(v.x,x)&&close(v.y,y+dy)&&close(v.z,z)))
    }
    for(const s of [-1,1]){
      assert.ok(vertices.some(v=>v.x*s>.37&&v.z<-car.spec.length*.35&&v.mat===5))
      assert.ok(vertices.some(v=>v.x*s>.39&&v.z>car.spec.length*.40&&v.mat===4))
    }
    const max=Math.max(...vertices.map(v=>v.y))
    assert.ok(Math.abs(car.spec.height-max)<.016)
    assert.ok(mesh.count/3<8500)
    assert.ok(vertices.every(v=>Number.isFinite(v.x+v.y+v.z)))
  })
}
test('both fixed wings stand clear of the engine deck across the car centreline',()=>{
  for(const id of ['f40','aventador']){
    const car=italianExotics[id],m=new Mesh()
    car.build(m,'#e34529')
    let gap=0
    for(let i=0;i<m.count;i++)if(Math.abs(m.f[6*i])<.035&&m.f[6*i+2]>car.spec.length*.36&&m.f[6*i+1]>.965)gap++
    assert.ok(gap>3,id)
  }
})
