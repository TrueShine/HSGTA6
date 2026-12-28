import assert from 'node:assert/strict'
import test from 'node:test'
import {Mesh} from '../public/src/mesh.js'
import {buildProp} from '../public/src/roadster-props.js'

const shapes=[
  ['semi',3.79,7.24,3],
  ['cybertruck',1.806,5.75,2],
  ['cybercab',1.448,4.535,2]
]
for(const [type,height,length,axles] of shapes){
  test(type+' fits the display plinth with glass, front and rear lamps and grounded tyres',()=>{
    const m=new Mesh()
    buildProp(m,type)
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
    const contacts=[],materials=new Set(),glass=[],coatings=new Set()
    let front=false,rear=false
    for(let i=0;i<m.count;i++){
      const j=i*6,[x,y,z]=m.f.subarray(j,j+3),mat=m.u[j+3]>>>24
      assert.ok(Number.isFinite(x+y+z)&&(m.u[j+3]&0xffffff)!==0)
      for(let k=0;k<3;k++){
        min[k]=Math.min(min[k],m.f[j+k]);max[k]=Math.max(max[k],m.f[j+k])
      }
      materials.add(mat);coatings.add(m.u[j+4])
      if(y<.0001&&mat===19)contacts.push([x,z])
      if(mat===2)glass.push(y)
      if(mat===3&&z<-length*.45)front=true
      if(mat===4&&z>length*.45)rear=true
    }
    assert.equal(min[1],0)
    assert.ok(Math.abs(max[1]-height)<.001)
    assert.ok(Math.abs(max[2]-min[2]-length)<.025)
    assert.ok(Math.abs(max[2]+min[2])<.04&&Math.abs(min[0]+max[0])<.001)
    assert.ok(max[0]-min[0]<=2.75&&max[2]-min[2]<7.6)
    assert.ok(m.count/3<3500)
    for(const s of [-1,1]){
      const touches=contacts.filter(([x])=>s*x>.5).map(([,z])=>z.toFixed(2))
      assert.equal(new Set(touches).size,axles)
    }
    assert.ok(front&&rear&&Math.max(...glass)>height*.75)
    assert.ok([2,3,4,5,6,19].every(v=>materials.has(v)))
    if(type==='cybercab')assert.ok(coatings.has(0xccb07b),'gold, covered wheel face')
    if(type==='semi')assert.ok(coatings.has(0x596064),'exposed tractor coupling')
    if(type==='cybertruck')assert.ok(coatings.has(0x555b5d),'ribbed tonneau cover')
  })
}
