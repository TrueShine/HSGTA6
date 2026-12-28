import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {finishNormals} from '../public/src/finish.js'
import {roadster,buildRoadsterWheel,buildRoadsterWing} from '../public/src/roadster.js'

function meshOf(build,...args){
  const mesh=new Mesh()
  build(mesh,...args)
  return mesh
}
function vertices(m){
  return Array.from({length:m.count},(_,i)=>{
    const k=i*6
    return {x:m.f[k],y:m.f[k+1],z:m.f[k+2],normal:m.u[k+3]&0xffffff,
      material:m.u[k+3]>>>24,color:m.u[k+4]}
  })
}
const car=meshOf(roadster.build,'#eeefeb'),body=vertices(car)
const near=(a,b,tolerance=.0001)=>Math.abs(a-b)<tolerance

test('the Rocket retains its gold canopy, open wheel arches and full-width lighting in every paint',()=>{
  const alt=meshOf(roadster.build,'#812d37')
  assert.equal(car.count,alt.count)
  for(let i=0;i<car.count*6;i++)if(i%6!==4)assert.equal(car.u[i],alt.u[i])
  assert.deepEqual(finishNormals(alt),finishNormals(car))
  for(const p of body)assert.ok(Number.isFinite(p.x+p.y+p.z)&&p.normal)
  assert.ok(body.some(p=>p.material===43&&near(p.y,roadster.spec.height)))
  for(const s of [-1,0,1]){
    assert.ok(body.some(p=>p.material===3&&p.z<-2.07&&Math.abs(p.x-.80*s)<.05))
    assert.ok(body.some(p=>p.material===4&&p.z>2.17&&Math.abs(p.x-.82*s)<.05))
  }
  for(const [z,r] of [[-roadster.spec.axleFront,roadster.spec.radius],[roadster.spec.axleRear,roadster.spec.rearRadius]]){
    const edge=body.filter(p=>p.material===1&&Math.abs(p.x)>.90&&near(p.z,z,.002))
    assert.ok(edge.length>0&&edge.every(p=>p.y>2*r+.035))
  }
  for(let i=0;i<4;i+=2){
    const [y,z]=roadster.plates.slice(i,i+2)
    assert.equal(body.filter(p=>p.color===0xe9ebe7&&near(p.z,z)&&near(Math.abs(p.y-y),.055)).length,6)
  }
})
test('the four lift ports and four rear outlets meet their in-game cold gas plume origins',()=>{
  const lips=body.filter(v=>v.color===0xb18b54&&v.material===6)
  for(const side of [-1,1]){
    for(const z of [-1.96,1.99]){
      assert.ok(lips.some(p=>near(p.y,.148)&&near(p.x,side*.68+.088*1.10)&&near(p.z,z)))
    }
    for(const [x,z] of [[.515,2.31],[.73,2.29]]){
      assert.ok(lips.some(p=>near(p.z,z+.004)&&near(p.x,side*x+.066*1.10)&&near(p.y,.4)))
    }
  }
  for(const z of [-.61,.63]){
    const blades=body.filter(v=>v.color===0x4c5152&&Math.abs(z-v.z)<.36&&v.y<.16)
    assert.ok(blades.length>60)
  }
})
test('thin-spoke wheels use the same reference radius with a wider rear rim and tyre',()=>{
  const sets=[false,true].map(rear=>vertices(meshOf(buildRoadsterWheel,rear)))
  const halfWidths=sets.map(points=>Math.max(...points.map(p=>Math.abs(p.x))))
  assert.ok(halfWidths[1]>halfWidths[0])
  for(const wheel of sets){
    assert.ok(wheel.every(p=>p.normal&&Math.hypot(p.y,p.z)<=.34001))
    assert.ok(wheel.some(p=>p.material===19&&near(Math.hypot(p.y,p.z),.340)))
    assert.ok(wheel.some(p=>p.material===6&&p.color===0xa7a8a1))
  }
})
test('the moving wing covers the deck panel, with its two telescoping spars below the foil',()=>{
  const wing=vertices(meshOf(buildRoadsterWing,'#ded9cc'))
  assert.ok(wing.length<900&&wing.every(p=>p.normal&&Number.isFinite(p.x+p.y+p.z)))
  for(const s of [-1,1]){
    assert.ok(wing.some(p=>p.color===0xded9cc&&s*p.x>.87))
    assert.ok(wing.some(p=>p.y<-.35&&near(p.x,s*.54,.04)))
  }
})
