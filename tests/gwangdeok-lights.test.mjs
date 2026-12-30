import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildGwangdeok,gwangdeokLampHeads} from '../public/src/gwangdeok.js'
import {world} from './fixture.mjs'

test('each of the six physical Gwangdeok lamp lenses shares the actual world light position',()=>{
  const m=new Mesh()
  buildGwangdeok(m,world,()=>{})
  const heads=gwangdeokLampHeads(world)
  assert.equal(heads.length,6)
  const lensSamples=heads.map(()=>[])
  for(let i=0;i<m.count;i++){
    if((m.u[i*6+3]>>>24)!==5)continue
    const point=m.f.subarray(i*6,i*6+3)
    const index=heads.findIndex(h=>Math.hypot(h.x-point[0],h.y-point[1],h.z-point[2])<.45)
    assert.ok(index>=0)
    lensSamples[index].push(point)
  }
  for(const [i,h] of heads.entries()){
    assert.equal(lensSamples[i].length,12)
    // Two independently glazed panels share a centre above the curbside lane.
    for(const [axis,key] of ['x','y','z'].entries()){
      const center=lensSamples[i].reduce((a,p)=>a+p[axis],0)/12
      assert.ok(Math.abs(h[key]-center)<.001)
    }
    const asphalt=world.nearest(h.x,h.z,12,r=>r.name==='광덕로')
    assert.ok(asphalt&&asphalt.d<asphalt.s.width/2)
    assert.ok(h.y>world.height(h.x,h.z)+6.9)
  }
})

test('planters, bicycle and service cabinet occupy the frontage behind the paved footways',()=>{
  const m=new Mesh()
  buildGwangdeok(m,world,()=>{})
  const fixtures=[
    {colors:[0xb67187,0xe6c070,0xa49982,0xd2c4a4],zones:[[1120.53,314.80],[1140.68,257.60]]},
    {colors:[0x487c74,0x333d3d],zones:[[1117.08,316.34]]},
    {colors:[0xbbc3b6,0x87948c,0xa9a797],zones:[[1140.56,266]]}
  ]
  for(const {colors,zones} of fixtures){
    const seen=new Set()
    for(let i=0;i<m.count;i++){
      if(!colors.includes(m.u[6*i+4]))continue
      const [x,y,z]=m.f.subarray(6*i,6*i+3),axis=1130.60-.0061*(z-338.30)
      const zone=zones.findIndex(([cx,cz])=>Math.abs(x-cx)<.42&&Math.abs(z-cz)<1.15)
      assert.ok(zone>=0&&Math.abs(axis-x)>6.90+2.37,`footway clearance at ${x}, ${z}`)
      assert.ok(y-world.height(x,z)<1.3)
      seen.add(zone)
    }
    assert.equal(seen.size,zones.length)
  }
})
