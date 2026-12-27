import assert from 'node:assert/strict'
import test from 'node:test'
import {backgroundTerrain,terrainTile} from '../public/src/terrain.js'
import {world} from './fixture.mjs'

// Actual road and shoulder positions where the coarse terrain used to bury actors.
const roadPoints=[
  [-7246.899,-1390.627],[-6677.661,1385.708], // western valley and 지강로
  [-1003.754,-1050.865],[-2990.006,1872.877] // 압곡길 and a hillside road
]

// Intersect the submitted Float32 triangles independently of the height sampler.
function surface(mesh,x,z){
  const f=mesh.f
  for(let i=0;i<mesh.count*6;i+=18){
    const ax=f[i],az=f[i+2],bx=f[i+6],bz=f[i+8],cx=f[i+12],cz=f[i+14]
    if(x<Math.min(ax,bx,cx)||x>Math.max(ax,bx,cx)||z<Math.min(az,bz,cz)||z>Math.max(az,bz,cz))continue
    const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax)
    const u=((x-ax)*(cz-az)-(z-az)*(cx-ax))/det
    const v=((bx-ax)*(z-az)-(bz-az)*(x-ax))/det
    if(u>=-1e-9&&v>=-1e-9&&u+v<=1+1e-9)return f[i+1]+u*(f[i+7]-f[i+1])+v*(f[i+13]-f[i+1])
  }
  assert.fail(`missing terrain at ${x}, ${z}`)
}

test('the simulated road height follows both faces of the rendered terrain',()=>{
  for(const [x,z] of [...roadPoints,[-.25,-3.5],[-3.5,-.25],[-2,-2],[1.25,3.5],[3.5,1.25]]){
    const tile=terrainTile(world.elevation,128*Math.floor(x/128),128*Math.floor(z/128),128)
    assert.ok(Math.abs(surface(tile,x,z)-world.height(x,z))<.0001,`road height at ${x}, ${z}`)
  }
})

test('adjoining terrain tiles and physics share the same edge and corner',()=>{
  for(const [x0,z0] of [[-256,-256],[-128,-256],[-256,-128],[-128,-128]]){
    const mesh=terrainTile(world.elevation,x0,z0,128)
    const dx=x0===-256?-1:1,dz=z0===-256?-1:1
    for(const [x,z] of [[-128,-128],[-128+dx*.02,-128+dz*.03],[-128+dx*6.3,-128],[-128,-128+dz*5.7]]){
      assert.ok(Math.abs(surface(mesh,x,z)-world.height(x,z))<.0001,`seam at ${x}, ${z}`)
    }
  }
})

test('background terrain stays below the playable surface through valleys and road shoulders',()=>{
  const {mesh}=backgroundTerrain(world)
  for(const [cx,cz] of roadPoints){
    for(const [dx,dz] of [[0,0],[-11,7],[7,11],[23,-19],[-21,-23]]){
      const x=cx+dx,z=cz+dz
      assert.ok(world.height(x,z)-surface(mesh,x,z)>.19,`background clearance at ${x}, ${z}`)
    }
  }
})

test('Jigang-ro runs across the hillside without adopting its steep cross slope',()=>{
  const x=-6677.661,z=1385.708,s=world.nearest(x,z).s
  const cross=(h)=>Math.abs(h(x-s.dz,z+s.dx)-h(x+s.dz,z-s.dx))/2
  assert.ok(cross((x,z)=>world.elevation.at(x,z))>.40)
  assert.ok(cross((x,z)=>world.height(x,z))<.07)
})
