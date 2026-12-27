import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {hyundaiSedans} from '../public/src/hyundai-sedans.js'

function vertices(car){
  const mesh=new Mesh()
  car.build(mesh,'#75868d')
  return Array.from({length:mesh.count},(_,i)=>({
    x:mesh.f[6*i],y:mesh.f[6*i+1],z:mesh.f[6*i+2],
    material:mesh.u[6*i+3]>>>24,color:mesh.u[6*i+4]
  }))
}
const near=(a,b)=>Math.abs(a-b)<1e-5
for(const [type,car] of Object.entries(hyundaiSedans)){
  const points=vertices(car)
  test(type+' has cut wheel arches at all four axle positions',()=>{
    const {axleFront,axleRear,track,radius}=car.spec
    for(const axle of [-axleFront,axleRear])for(const side of [-1,1]){
      // Check the body skin where the outside wheel face crosses it.
      const skin=points.filter(v=>v.x*side>track/2&&Math.abs(v.z-axle)<.015&&v.material===1)
      assert.ok(skin.length>0)
      const topOfArch=Math.min(...skin.map(v=>v.y))
      assert.ok(topOfArch>2*radius+.025&&topOfArch<2*radius+.08)
      const sill=points.some(v=>v.x*side>track/2&&Math.abs(v.z-axle)<radius+.10&&v.y<radius&&v.material===1)
      assert.ok(sill)
      assert.ok(points.some(v=>v.color===0x141719&&v.x*side>0&&Math.abs(v.z-axle)<.001&&v.y<radius))
    }
  })
  test(type+' rear bumper projects beyond the inset trunk face',()=>{
    const backEdge=y=>Math.max(...points.filter(v=>v.material===1&&Math.abs(v.x)<.01&&near(v.y,y)).map(v=>v.z))
    assert.ok(backEdge(.490)-backEdge(.770)>.045)
  })
  test(type+' has full-size plate faces and separate exterior lamps',()=>{
    for(const [y,z] of [[car.plates[0],car.plates[1]],[car.plates[2],car.plates[3]]]){
      const plate=points.filter(v=>near(v.z,z)&&v.color===0xeeede6)
      for(const x of [-.260,.260])for(const dy of [-.055,.055])assert.ok(plate.some(v=>near(v.x,x)&&near(v.y,y+dy)))
    }
    const nose=points.filter(v=>v.z<-car.spec.length/2+.32)
    const tail=points.filter(v=>v.z>car.spec.length/2-.32)
    assert.ok(nose.some(v=>v.material===5&&v.x>.45))
    assert.ok(nose.some(v=>v.material===5&&v.x<-.45))
    assert.equal(nose.some(v=>v.material===3&&Math.abs(v.x)<.01),type!=='avante')
    assert.ok(tail.some(v=>v.material===4&&Math.abs(v.x)<.01))
    assert.ok(points.some(v=>v.material===2&&v.y>1.10))
    assert.ok(points.length/3<=3600)
  })
}
