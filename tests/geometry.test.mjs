import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'
import {building} from '../public/src/architecture.js'
import {closestSegment} from '../public/src/math.js'
import {buildCar,buildWheel,carSpec} from '../public/src/vehicles.js'
import {buildBus,buildBusWheel} from '../public/src/buses.js'
import {buildPerson} from '../public/src/people.js'

const atlas={writer:m=>(a,b,c,d)=>m.quad(a,b,c,d,0,7)}
test('all model vertices of walls, canopies and signs below 4.1 metres clear the carriageways',()=>{
  let count=0
  for(const b of w.buildings){
    const m=new Mesh()
    building(m,atlas,w,b)
    const seen=new Set()
    for(let i=0;i<m.count;i++){
      const x=m.f[i*6],y=m.f[i*6+1],z=m.f[i*6+2]
      if(y>w.height(x,z)+4.1)continue
      const key=Math.round(x*100)*1e7+Math.round(z*100)
      if(seen.has(key))continue
      seen.add(key);count++
      for(const s of w.roads.at(x,z)){
        if(!s.kind||x<s.x0-13||x>s.x1+13||z<s.z0-13||z>s.z1+13)continue
        const d=closestSegment(x,z,s.ax,s.az,s.bx,s.bz).d
        if(d<s.width/2-.01)assert.fail('Building '+b.i+' intersects '+s.name+' at '+x+', '+z)
      }
    }
  }
  assert.ok(count>80000)
})
test('both directions of Jungang-ro remain clear near the post office',()=>{
  for(let x=920;x<=1120;x+=1){
    const p=w.nearest(x,-49,10,s=>s.name==='중앙로')
    assert.ok(p)
    for(let side=-6;side<=6;side+=.5)assert.equal(w.hitBuilding(p.x,p.z+side,.4),null)
  }
})
test('vehicles, wheels and animated pedestrians emit finite triangles',()=>{
  const m=new Mesh()
  for(const type of Object.keys(carSpec))buildCar(m,'#fc6327',type)
  buildBus(m,'220','주도리',atlas.writer(m))
  buildBusWheel(m);buildWheel(m)
  for(let i=0;i<7;i++)for(let f=0;f<5;f++)buildPerson(m,f*.87,f*.25,i,f===3)
  assert.ok(m.count>50000)
  assert.equal(m.count%3,0)
  for(let i=0;i<m.count;i++)for(let j=0;j<3;j++)assert.ok(Number.isFinite(m.f[i*6+j]))
})
