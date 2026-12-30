import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {ID,pose} from '../public/src/math.js'
import {buildCar,buildK5Windows} from '../public/src/vehicles.js'
import {buildOpenK5,drawK5Cabin} from '../public/src/k5-interior.js'

function geometry(build){const m=new Mesh();build(m);return m}
const closed=geometry(m=>buildCar(m,'#12161d','sport'))
const open=geometry(m=>buildOpenK5(m,'#12161d'))
const glass=geometry(buildK5Windows)
function trace(mesh,axis,p){
  const a=(axis+1)%3,b=(axis+2)%3,hit=[]
  for(let j=0;j<mesh.count*6;j+=18){
    const t=[0,6,12].map(i=>mesh.f.subarray(j+i,j+i+3))
    const ax=t[1][a]-t[0][a],ay=t[1][b]-t[0][b],bx=t[2][a]-t[0][a],by=t[2][b]-t[0][b]
    const dx=p[a]-t[0][a],dy=p[b]-t[0][b],d=ax*by-ay*bx
    if(Math.abs(d)<1e-9)continue
    const u=(dx*by-dy*bx)/d,v=(ax*dy-ay*dx)/d
    if(u>=0&&v>=0&&u+v<=1){
      hit.push({at:t[0][axis]+u*(t[1][axis]-t[0][axis])+v*(t[2][axis]-t[0][axis]),mat:mesh.u[j+3]>>>24})
    }
  }
  return hit
}
function groups(mesh,mat){
  const out=[]
  for(let i=0;i<mesh.count*6;i+=6)if(mesh.u[i+3]>>>24===mat)
    out.push([mesh.f[i],mesh.f[i+1],mesh.f[i+2]].join(','))
  return out.sort()
}
test('the near K5 transforms precisely its front, rear and four side window panes, preserving the fixed roof, mirrors and lamps',()=>{
  assert.deepEqual(groups(closed,2),[...groups(open,2),...groups(glass,44)].sort())
  assert.equal(groups(glass,44).length,glass.count)
  for(const m of [3,4,5,6])assert.deepEqual(groups(closed,m),groups(open,m))
  for(const z of [-.40,.55]){
    const probe=[0,1.142,z]
    assert.ok(trace(closed,0,probe).some(h=>h.mat===2))
    assert.deepEqual(trace(open,0,probe),[])
    assert.equal(trace(glass,0,probe).filter(h=>Math.abs(h.at)>.69).length,2)
  }
  const lengthwise=[.28,1.16,0]
  assert.ok(trace(glass,2,lengthwise).some(h=>h.at<-.69))
  assert.ok(trace(glass,2,lengthwise).some(h=>h.at>.74))
  assert.ok(trace(open,1,[.20,0,.03]).some(h=>h.mat===2&&h.at>1.4))
  assert.ok(trace(open,0,[0,1.13,.21]).some(h=>h.mat===0))
})
test('the passenger well opens beneath both front seats while the hood and boot keep their decks',()=>{
  for(const x of [-.39,.39]){
    const aboveBelt=h=>h.at>.80&&h.at<1.08
    assert.ok(trace(closed,1,[x,0,-.18]).some(aboveBelt))
    assert.equal(trace(open,1,[x,0,-.18]).some(aboveBelt),false)
    for(const z of [-1.63,1.91])assert.ok(trace(open,1,[x,0,z]).some(h=>h.at>.79))
  }
})
test('parked and occupied cabins reuse the upholstery, keep occupants inside and carry their wardrobe into the exterior',()=>{
  const models=new Map(),objects=[],contacts=[]
  const actors={geometry(key,build){
    if(!models.has(key))models.set(key,{mesh:geometry(build),key})
    return models.get(key)
  },r:{contacts,push:(part,model)=>objects.push({...part,model})}}
  const render=(occupied,extra={})=>{
    objects.length=contacts.length=0
    drawK5Cabin(actors,ID,{steer:.41,outfit:3,...extra},12,occupied)
    return objects
  }
  const parked=render(false)
  assert.equal(parked.length,2)
  assert.ok(parked[0].mesh.count<3800&&parked[1].mesh.count<1300)
  assert.equal(contacts.length,1)
  assert.equal(contacts[0].mesh.mesh.count,glass.count)
  const seated=render(true,{passenger:true,passengerOutfit:4})
  assert.equal(seated.length,5)
  assert.ok(seated.some(v=>v.key==='seated-driver-3'))
  assert.ok(seated.some(v=>v.key==='passenger-4'))
  assert.ok(seated.some(v=>v.key.startsWith('driver-arms-')&&v.key.endsWith('-3')))
  for(const {mesh,model} of seated.slice(2)){
    for(let i=0;i<mesh.count*6;i+=6){
      const x=mesh.f[i]+model[12],y=mesh.f[i+1]+model[13],z=mesh.f[i+2]+model[14]
      const clearance=.79-.36*Math.max(0,y-.94)
      assert.ok(Math.abs(x)<clearance&&y<1.39&&y>.24&&z>-1.25&&z<.15)
    }
  }
  const size=models.size
  render(true,{passenger:true,passengerOutfit:4})
  assert.equal(models.size,size)
  const body=pose(7,2,-4,.82)
  drawK5Cabin(actors,body,{steer:0,damage:{dents:[]}},5,false)
  assert.equal(contacts.at(-1).model,body)
  assert.ok(contacts.at(-1).damage)
})
