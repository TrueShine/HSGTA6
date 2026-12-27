import test from 'node:test'
import assert from 'node:assert/strict'
import {urbanCars} from '../public/src/urban-cars.js'
import {Mesh} from '../public/src/mesh.js'

const dimensions={ioniq5:[4.655,1.890,1.605,3.000],ev6:[4.695,1.880,1.550,2.900],ray:[3.595,1.595,1.700,2.520]}
for(const [type,car] of Object.entries(urbanCars)){
  const m=new Mesh()
  car.build(m,'#446677')
  const vertices=Array.from({length:m.count},(_,i)=>({
    x:m.f[i*6],y:m.f[i*6+1],z:m.f[i*6+2],material:m.u[i*6+3]>>>24,
    normal:m.u[i*6+3]&0xffffff,color:m.u[i*6+4]
  }))
  const {length,width,height,axleFront,axleRear,radius,track}=car.spec
  test(type+' fits its footprint, leaves four open wheel arches and has no degenerate surfaces',()=>{
    const actual=[length,width,height,axleFront+axleRear]
    assert.ok(actual.every((value,i)=>Math.abs(value-dimensions[type][i])<1e-6))
    assert.ok(Math.abs(Math.max(...vertices.map(v=>v.y))-height)<1e-5)
    for(const {x,y,z,normal} of vertices){
      assert.ok(normal&&Number.isFinite(x+y+z))
      assert.ok(y>.13&&Math.abs(z)<=length*.5+.004&&Math.abs(x)<width*.5+.185)
      if(Math.abs(x)<track*.5+.012)continue
      const dz=Math.min(Math.abs(z+axleFront),Math.abs(z-axleRear))
      assert.ok(Math.hypot(y-radius,dz)>radius-.005,'tyre at '+[x,y,z].join(','))
    }
    assert.ok(m.count/3<6800)
  })
  test(type+' carries two readable plates, paint, glazing and independent light clusters',()=>{
    for(const k of [0,2]){
      const [cy,cz]=car.plates.slice(k,k+2)
      const face=vertices.filter(v=>Math.abs(v.z-cz)<1e-5&&v.color===0xeff0e8&&(v.normal&65535)===0)
      assert.equal(face.length,6)
      for(const {x,y} of face){
        assert.ok(Math.abs(Math.abs(x)-.260)<1e-5)
        assert.ok(Math.abs(Math.abs(y-cy)-.055)<1e-5)
      }
    }
    assert.ok(vertices.some(v=>v.material===1&&v.color===0x446677))
    for(const s of [-1,1]){
      const part=vertices.filter(v=>v.x*s>.32)
      assert.ok(part.some(v=>v.material===2&&v.y>1.20))
      for(const mat of [3,5])assert.ok(part.some(v=>v.material===mat&&v.z<-length*.40))
      assert.ok(part.some(v=>v.material===4&&v.z>length*.40&&v.y<1.10))
    }
  })
}
