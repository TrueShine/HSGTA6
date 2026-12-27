import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {koreanElectric} from '../public/src/korean-electric.js'

function points(type){
  const mesh=new Mesh()
  koreanElectric[type].build(mesh,'#717b86')
  return Array.from({length:mesh.count},(_,i)=>({x:mesh.f[i*6],y:mesh.f[i*6+1],z:mesh.f[i*6+2],mat:mesh.u[i*6+3]>>>24,col:mesh.u[i*6+4]}))
}
const near=(a,b)=>Math.abs(a-b)<1e-5
for(const [id,car] of Object.entries(koreanElectric)){
  const v=points(id)
  test(id+' has four open arches, two plate faces and a complete wraparound glasshouse',()=>{
    assert.ok(v.length/3<7800)
    for(const z of [-car.spec.axleFront,car.spec.axleRear])for(const s of [-1,1]){
      const arch=v.filter(p=>Math.abs(p.z-z)<.004&&p.x*s>car.spec.track/2&&p.mat===1)
      assert.ok(arch.length>0)
      assert.ok(Math.min(...arch.map(p=>p.y))>2*car.spec.radius+.023)
    }
    for(const [y,z] of [[car.plates[0],car.plates[1]],[car.plates[2],car.plates[3]]]){
      for(const x of [-.26,.26])for(const dy of [-.055,.055])assert.ok(v.some(p=>p.col===0xeeede6&&near(p.x,x)&&near(p.y,y+dy)&&near(p.z,z)))
    }
    for(const s of [-1,1]){
      assert.ok(v.some(p=>p.x*s>.46&&p.y>1.35&&p.mat===2))
      assert.ok(v.some(p=>p.x*s>.46&&p.z<-car.spec.length*.40&&p.mat===5))
      assert.ok(v.some(p=>p.x*s>.46&&p.z>car.spec.length*.40&&p.mat===4))
    }
    assert.ok(Math.abs(Math.max(...v.map(p=>p.y))-car.spec.height)<.010)
  })
}
test('IONIQ 6 has a pixel stop lamp at the back window and a separate full-width rear strip',()=>{
  const v=points('ioniq6')
  const distinctXs=group=>new Set(group.map(p=>p.x.toFixed(3))).size
  assert.ok(distinctXs(v.filter(p=>p.mat===4&&p.y>1.145&&p.z>1.58))>50)
  assert.ok(distinctXs(v.filter(p=>p.mat===4&&p.y>.83&&p.y<.93&&p.z>2.2))>90)
})
test('EV9 has two vertical stacks of front projectors and tall rear-pillar lamps',()=>{
  const v=points('ev9')
  for(const s of [-1,1]){
    const lamps=v.filter(p=>p.mat===5&&p.x*s>.70&&p.z<-2.25)
    assert.ok(Math.max(...lamps.map(p=>p.y))-Math.min(...lamps.map(p=>p.y))>.18)
    assert.ok(v.some(p=>p.mat===4&&p.x*s>.69&&p.x*s<.86&&p.z>1.96&&p.y>1.59))
  }
})
