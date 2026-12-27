import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'

// Adjacent 1 m grades on the same marked lane. These surveyed hills retain
// their uphill/downhill grade while the transition between grades is rounded.
test('ground road crests and junction approaches have a gradual change of grade',()=>{
  for(const [index,x,z,max] of [
    [188,519.54,1755.712,.08],       // Deogeum-ro
    [125,-6005.119,-1991.995,.10],  // Jigang-ro
    [1887,235.27,-777.201,.055],    // Seoyang-ro
    [867,1934.657,1635.877,.043],   // Chungui-ro
    [2053,471.825,-1338.711,.15]    // steep Jingak-ro approach
  ]){
    const {s}=world.nearest(x,z,12,s=>s.index===index)
    const at=d=>world.height(x+d*s.dx,z+d*s.dz)
    const incoming=at(0)-at(-1),outgoing=at(1)-at(0)
    assert.ok(Math.abs(outgoing-incoming)<max,s.name+' change in grade '+Math.abs(outgoing-incoming))
  }
})
