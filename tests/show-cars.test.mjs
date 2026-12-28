import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {showCars,buildShowWheel} from '../public/src/show-cars.js'

for(const [id,car] of Object.entries(showCars)){
  test(id+' uses a paintable wheel-free body and full-scale independently rotating wheels',()=>{
    const body=new Mesh()
    car.build(body,'#1274ab')
    let paint=0
    for(let i=0;i<body.count*6;i+=6){
      if(body.u[i+4]===0x1274ab)paint++
      assert.notEqual(body.u[i+3]>>>24,19)
    }
    assert.ok(paint>50)
    assert.ok(car.plates[1]<-car.spec.length*.48&&car.plates[3]>car.spec.length*.48)
    const {spec}=car
    for(const side of [-1,1]){
      const wheel=new Mesh()
      buildShowWheel(wheel,id,side)
      let radius=0,outer=0
      for(let i=0;i<wheel.count*6;i+=6){
        radius=Math.max(radius,Math.hypot(wheel.f[i+1],wheel.f[i+2]))
        outer=Math.max(outer,wheel.f[i]*side)
      }
      assert.ok(Math.abs(radius-spec.radius)<1e-6&&outer>.10)
      for(const z of [-spec.axleFront,...(spec.extraRearAxles||[]),spec.axleRear]){
        assert.ok(Math.abs(z)+radius<spec.length/2)
      }
    }
    assert.equal(2+(spec.extraRearAxles?.length||0),id==='semi'?3:2)
  })
}
