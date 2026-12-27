import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {britishGrand} from '../public/src/british-grand.js'

function build(car,color='#234147'){
  const m=new Mesh()
  car.build(m,color)
  return m
}
function points(mesh){
  return Array.from({length:mesh.count},(_,i)=>({
    x:mesh.f[i*6],y:mesh.f[i*6+1],z:mesh.f[i*6+2],
    material:mesh.u[i*6+3]>>>24,color:mesh.u[i*6+4],normal:mesh.u[i*6+3]&0xffffff
  }))
}
const near=(a,b,tol=.0001)=>Math.abs(a-b)<tol
const dimensions={phantom:[5.762,2.018,1.646,3.552],continental:[4.850,1.966,1.405,2.851],dbs:[4.712,1.968,1.280,2.805],amggt:[4.604,2.023,1.280,2.635]}

for(const [id,car] of Object.entries(britishGrand)){
  const mesh=build(car),vertices=points(mesh)
  test(id+' body has correct wheelbase, four open wheel arches, liners and axle clearance',()=>{
    const {length,width,height,axleFront,axleRear,radius,track}=car.spec
    assert.deepEqual([length,width,height],dimensions[id].slice(0,3))
    assert.ok(near(axleFront+axleRear,dimensions[id][3]))
    for(const axle of [-axleFront,axleRear])for(const side of [-1,1]){
      const wheel=vertices.filter(v=>Math.abs(v.z-axle)<.003&&side*v.x>=track/2)
      const skin=wheel.filter(v=>v.material===1)
      assert.ok(skin.length>0)
      assert.ok(Math.min(...skin.map(v=>v.y))>=radius*2+.032)
      assert.ok(Math.min(...skin.map(v=>v.y))<=radius*2+.051)
      assert.ok(wheel.some(v=>v.color===0x202427))
    }
    assert.ok(vertices.some(v=>near(v.y,height)&&Math.abs(v.x)<.01))
    assert.ok(vertices.every(v=>Number.isFinite(v.x+v.y+v.z)&&v.normal!==0))
  })
  test(id+' includes physical front/rear plates, luminous lamps and reflection-ready paint',()=>{
    for(const side of [-1,1]){
      assert.ok(vertices.some(v=>side*v.x>.45&&v.z<-.82*car.spec.length/2&&v.material===5))
      assert.ok(vertices.some(v=>side*v.x>.45&&v.z>.82*car.spec.length/2&&v.material===4))
    }
    const alternate=build(car,'#ddcb92')
    assert.equal(mesh.count,alternate.count)
    for(let i=0;i<mesh.count;i++){
      const j=i*6
      for(let k=0;k<4;k++)assert.equal(mesh.u[j+k],alternate.u[j+k])
    }
    for(let i=0;i<4;i+=2){
      const [y,z]=car.plates.slice(i,i+2)
      const plate=vertices.filter(v=>v.color===0xeeede6&&near(v.z,z))
      for(const x of [-.260,.260])for(const dy of [-.055,.055])assert.ok(plate.some(v=>near(v.x,x)&&near(v.y,y+dy)))
    }
    assert.ok(mesh.count/3<=9500)
  })
}
test('distinctive hardware includes folded grille blades, four projector clusters and a two-plane wing',()=>{
  const phantom=points(build(britishGrand.phantom))
  const channels=new Set(phantom.filter(p=>p.color===0x303b43&&p.z<-2.8).map(p=>p.x.toFixed(3)))
  assert.ok(channels.size>=36)
  const bentley=points(build(britishGrand.continental))
  for(const side of [-1,1])for(const center of [.573,.792])
    assert.ok(bentley.some(p=>Math.abs(p.x-side*center)<.035&&p.material===5&&p.z<-2.19))
  const amg=points(build(britishGrand.amggt))
  for(const y of [1.03,1.20])assert.ok(amg.some(p=>Math.abs(p.x)>.7&&p.z>1.8&&Math.abs(p.y-y)<.035&&p.color===0x292f33))
  const dbs=points(build(britishGrand.dbs))
  assert.ok(dbs.some(p=>Math.abs(p.x)<.09&&p.z>2&&p.material===4))
})
