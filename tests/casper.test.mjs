import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {casper} from '../public/src/casper.js'

const mesh=new Mesh()
casper.build(mesh,'#788269')
const vertices=Array.from({length:mesh.count},(_,index)=>{
  const i=index*6
  return {x:mesh.f[i],y:mesh.f[i+1],z:mesh.f[i+2],
    normal:mesh.u[i+3]&0xffffff,material:mesh.u[i+3]>>>24,color:mesh.u[i+4]}
})
const close=(actual,expected,tolerance=.00002)=>assert.ok(Math.abs(actual-expected)<tolerance,actual+' ≠ '+expected)
test('gasoline Casper uses its domestic rack height, 17 inch wheel envelope, and clear arches',()=>{
  const {spec}=casper
  close(spec.length,3.595);close(spec.width,1.595);close(spec.height,1.605)
  close(spec.axleFront+spec.axleRear,2.4);close(spec.radius,.205*.45+.017*25.4/2)
  close(Math.max(...vertices.map(v=>v.y)),spec.height)
  close(Math.max(...vertices.map(v=>v.z))-Math.min(...vertices.map(v=>v.z)),spec.length)
  assert.ok(vertices.length/3<=4000)
  for(const {x,y,z,normal} of vertices){
    assert.ok(Number.isFinite(x+y+z)&&normal!==0)
    if(Math.abs(x)<spec.track*.5+.008)continue
    const dz=Math.min(Math.abs(z+spec.axleFront),Math.abs(z-spec.axleRear))
    assert.ok(Math.hypot(y-spec.radius,dz)>spec.radius-.002,'tyre intersects the body')
  }
})
test('each front light has a complete emissive circle and each upper rear cluster has triangular lenses',()=>{
  for(const side of [-1,1]){
    const ring=vertices.filter(v=>v.z< -1.56&&v.color===0xe8fbff&&v.material===3&&v.x*side>0)
    const angles=new Set()
    for(const v of ring){
      const x=v.x-side*.554,y=v.y-.574,r=Math.hypot(x,y)
      assert.ok(r>.112&&r<.130)
      angles.add(Math.round(Math.atan2(y,x)*10/Math.PI))
    }
    assert.ok(angles.size>=20)
    assert.ok(vertices.filter(v=>v.z>1.54&&v.x*side>.22&&v.y>.76&&v.material===4&&v.color===0xdb3739).length>=24)
    assert.ok(vertices.some(v=>v.material===2&&v.x*side>.60&&v.y>1.12))
    assert.ok(vertices.some(v=>v.material===6&&v.x*side>.65&&v.z>1.09&&v.z<1.25&&v.y>1.15))
  }
  assert.ok(vertices.some(v=>v.material===1&&v.color===0x788269))
})
test('both plate mounts align with the shared 520 by 110 mm registration text',()=>{
  for(const index of [0,2]){
    const [y,z]=casper.plates.slice(index,index+2)
    const face=vertices.filter(v=>v.color===0xe1e3df&&Math.abs(v.z-z)<.00001)
    assert.ok(face.length>=6)
    close(Math.max(...face.map(v=>v.x))-.26,0)
    close(Math.min(...face.map(v=>v.x))+.26,0)
    close(Math.min(...face.map(v=>v.y)),y-.055)
    close(Math.max(...face.map(v=>v.y)),y+.055)
  }
})
