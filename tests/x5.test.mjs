import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildX5,x5Spec} from '../public/src/x5.js'

test('2024 X5 body matches xDrive40i dimensions and uses open wheel wells',()=>{
  const mesh=new Mesh()
  buildX5(mesh)
  assert.equal(x5Spec.length,4.935);assert.equal(x5Spec.width,2.004)
  assert.ok(Math.abs(x5Spec.axleFront+x5Spec.axleRear-2.975)<1e-6)
  let lo=Infinity,hi=-Infinity,top=0,lamps=0,glass=0
  for(let i=0;i<mesh.count;i++){
    const [x,y,z]=mesh.f.subarray(i*6,i*6+3),mat=mesh.u[i*6+3]>>>24
    assert.ok([x,y,z].every(Number.isFinite))
    lo=Math.min(lo,z);hi=Math.max(hi,z);top=Math.max(top,y)
    if(mat===4&&z>2.25)lamps++
    if(mat===2&&y>1.2)glass++
    if(Math.abs(x)>.86)for(const axle of [-x5Spec.axleFront,x5Spec.axleRear]){
      assert.ok(Math.hypot(z-axle,y-x5Spec.radius)>x5Spec.radius-.006,'wheel clearance')
    }
  }
  assert.ok(Math.abs(hi-lo-x5Spec.length)<.01&&Math.abs(top-1.765)<.01)
  assert.ok(lamps>30&&glass>40)
  assert.ok(mesh.count/3<4000)
})
test('X5 paint selection changes the painted body without changing its silhouette',()=>{
  const a=new Mesh(),b=new Mesh();buildX5(a);buildX5(b,'#2c6384')
  assert.equal(a.count,b.count)
  let repaint=0
  for(let i=0;i<a.count;i++){
    for(let j=0;j<3;j++)assert.equal(a.f[i*6+j],b.f[i*6+j])
    if(a.u[i*6+4]!==b.u[i*6+4])repaint++
  }
  assert.ok(repaint>a.count*.20)
})
