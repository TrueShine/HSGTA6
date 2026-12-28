import test from 'node:test'
import assert from 'node:assert/strict'
import {buildLoop} from '../public/src/loop-scenery.js'
import {loop,loopPoint} from '../public/src/loop.js'
import {loopRoads,loopGates,loopFeet,onRocketPad,loopLine,nearRocketPad} from '../public/src/rocket-pad.js'
import {world} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'

const arc=2*Math.PI*loop.radius,half=loop.width/2,mesh=new Mesh(),labels=[]
buildLoop(mesh,world,(a,b,c,d,text,bg)=>{
  labels.push(text)
  mesh.quad(a,b,c,d,bg,7)
})
const key=v=>v.map(c=>c.toFixed(3)).join('/')
const position=i=>[mesh.f[i*6],mesh.f[i*6+1],mesh.f[i*6+2]]
const signedByte=(n,offset)=>(n<<(24-offset))>>24
const floorVertices=new Set()

test('the inner asphalt surface and visible underside follow the full physical loop',()=>{
  let upward=0,inverted=0,outer=0,side=0
  const base=world.height(loop.x,loop.z)+.035,mid=base+loop.radius
  for(let i=0;i<mesh.count;i++){
    const [x,y,z]=position(i),col=mesh.u[i*6+4],normal=mesh.u[i*6+3]
    assert.ok([x,y,z].every(Number.isFinite))
    if(col!==0x41494c&&col!==0x79898d&&col!==0x849295&&col!==0xec682d)continue
    const dx=x-loop.x,dy=y-mid,r=Math.hypot(dx,dy)
    if(col===0x41494c)floorVertices.add(key([x,y,z]))
    if(Math.abs(r-loop.radius)<.02&&col===0x41494c){
      assert.ok((dx*signedByte(normal,0)+dy*signedByte(normal,8))/r< -124)
      if(dy< -14.9)upward++
      if(dy>14.9)inverted++
    }else if(Math.abs(r-loop.radius-.24)<.02&&[0x849295,0x79898d].includes(col)){
      assert.ok((dx*signedByte(normal,0)+dy*signedByte(normal,8))/r>124)
      outer++
    }
    if(col===0xec682d&&Math.abs(dy-loop.radius-1.37)<.01){
      const sign=Math.sign(z-(loop.z+loop.exitZ)*.5)
      if(Math.abs(Math.abs(z-(loop.z+loop.exitZ)*.5)-half-.47)<.001){
        assert.ok(signedByte(normal,16)*sign>115)
        side++
      }
    }
  }
  assert.ok(upward&&inverted&&outer&&side)
  for(const frac of [0,.0625,.125,.25,.375,.5,.625,.75,.875,.9375,1]){
    for(const across of [-half+.47,half-.47]){
      assert.ok(floorVertices.has(key(loopPoint(world,frac*arc,across))),frac+' fraction lacks matching tyre surface')
    }
  }
  assert.deepEqual(labels,['360° 수직 루프','360° 역방향 루프'])
  assert.ok(mesh.count/3<6400)
})

test('the approach and exit remain paved and passable for a bus and join the practice roads',()=>{
  for(const {x0,x1,z} of loopRoads){
    for(let x=x0;x<=x1;x+=.5)for(const offset of [-1.35,0,1.35]){
      assert.equal(onRocketPad(x,z+offset),true)
      assert.ok(world.isPracticePavement(x,z+offset,0))
      assert.equal(world.blocked(x,z+offset,.65,0),'','static obstacle at '+[x,z+offset])
    }
  }
  const circuit=world.practiceAt(loopRoads[0].x1,loop.z,15,0,null,true)
  const skidpadRoad=world.practiceAt(loopRoads[1].x0,loop.exitZ,15,0,null,true)
  assert.equal(circuit.s.index,1000001)
  assert.equal(skidpadRoad.s.index,1000005)
  for(const [x,z] of loopFeet)assert.ok(world.blocked(x,z,.28,0))
  for(const gate of loopGates){
    const {x,z,width,start,side}=gate
    for(const s of [-1,1])assert.ok(world.blocked(x,z+s*width/2,.28,0))
    assert.ok(nearRocketPad(start))
    assert.equal(loopLine(start),side)
    assert.equal(loopLine({...start,speed:8}),undefined)
    assert.equal((loop.x-start.x)*Math.sin(start.heading),80)
  }
})
