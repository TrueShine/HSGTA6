import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildSportage,sportageSpec as spec} from '../public/src/sportage.js'

test('2016 QL uses its published footprint, 19-inch tyres, and four clear wheel openings',()=>{
  const m=new Mesh();buildSportage(m)
  assert.equal(spec.length,4.48);assert.equal(spec.width,1.855)
  assert.ok(Math.abs(spec.axleFront+spec.axleRear-2.670)<1e-6)
  assert.ok(Math.abs(spec.radius-(.245*.45+19*.0254/2))<.0001)
  let rear=-Infinity,nose=Infinity,top=0
  for(let i=0;i<m.count;i++){
    const [x,y,z]=m.f.subarray(i*6,i*6+3)
    assert.ok([x,y,z].every(Number.isFinite))
    rear=Math.max(rear,z);nose=Math.min(nose,z);top=Math.max(top,y)
    if(Math.abs(x)>.82)for(const axle of [-spec.axleFront,spec.axleRear])
      assert.ok(Math.hypot(z-axle,y-spec.radius)>=spec.radius-.006)
  }
  assert.ok(Math.abs(rear-nose-spec.length)<.01)
  assert.ok(Math.abs(top-1.645)<.008)
  assert.ok(m.count/3<4000)
})

test('the four ice-cube fog lamps on each side face forward and the hatch garnish separates the rear lamps',()=>{
  const m=new Mesh();buildSportage(m)
  const cubes=new Set(),tailSides=new Set()
  let middleRearLight=0,midGarnish=0
  for(let i=0;i<m.count;i++){
    const [x,y,z]=m.f.subarray(i*6,i*6+3),material=m.u[i*6+3]>>>24
    if(z<-2.0&&material===5&&y>.43&&y<.65)
      cubes.add([x<0?'L':'R',Math.abs(x)>.674?1:0,y>.53?1:0].join('-'))
    if(z>2&&y>.98&&y<1.15){
      if(material===4){tailSides.add(Math.sign(x));if(Math.abs(x)<.25)middleRearLight++}
      if(material===6&&Math.abs(x)<.25)midGarnish++
    }
  }
  assert.equal(cubes.size,8)
  assert.equal(tailSides.size,2)
  assert.equal(middleRearLight,0)
  assert.ok(midGarnish>0)
})
