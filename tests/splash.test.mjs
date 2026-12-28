import assert from 'node:assert/strict'
import test from 'node:test'
import {Mesh} from '../public/src/mesh.js'
import {drawSplash} from '../public/src/splash.js'
import {Sound} from '../public/src/sound.js'

function scene(quality=1){
  const meshes=new Map(),draws=[]
  return {meshes,draws,w:{height:(x,z)=>5+x*.05-z*.03},r:{quality,push(mesh,matrix,shadow){
    assert.ok(matrix.every(Number.isFinite));assert.equal(shadow,false);draws.push({mesh,matrix})}},
    geometry(name,build){if(!meshes.has(name)){const mesh=new Mesh();build(mesh);meshes.set(name,mesh)}
      return meshes.get(name)}}
}
const fall={mode:'sinking',waterX:5,waterZ:7,waterY:5.04,time:.25}
test('spray and foam remain at water contact, reuse meshes, and subside before recovery',()=>{
  const a=scene(),p={x:11,z:15,heading:.7,fall:{...fall}}
  drawSplash(a,{...p,fall:null});drawSplash(a,{...p,fall:{mode:'air'}})
  assert.equal(a.meshes.size,0)
  drawSplash(a,p)
  const count=a.meshes.size,peak=a.draws.length
  assert.ok(peak>=3&&peak<=5)
  for(const {matrix} of a.draws){assert.equal(matrix[12],5);assert.equal(matrix[14],7)}
  a.draws.length=0;p.fall.time=.32;drawSplash(a,p)
  assert.equal(a.meshes.size,count)
  a.draws.length=0;p.fall.time=1.45;drawSplash(a,p)
  assert.ok(a.draws.length>=1&&a.draws.length<peak)
  a.draws.length=0;p.fall.time=2.65;drawSplash(a,p)
  assert.equal(a.draws.length,0)
  const lite=scene(0);drawSplash(lite,{...p,fall})
  assert.ok(lite.draws.length<peak)
  assert.ok([...a.meshes.values()].reduce((n,m)=>n+m.count/3,0)<450)
})
test('water entry and a dry landing have distinct short envelopes and respect mute',()=>{
  const s=new Sound(),bursts=[]
  s.context={state:'running',currentTime:1};s.burst=(...args)=>bursts.push(args)
  s.play('splash',17);assert.equal(bursts.length,0)
  s.enabled=true;s.play('splash',17)
  assert.ok(bursts.length>=3&&bursts.some(b=>b[2]>.42)&&bursts.every(b=>b[3]>0&&b[3]<.55))
  const n=bursts.length;s.play('splash',17);assert.equal(bursts.length,n)
  bursts.length=0;s.play('fallLand',17)
  assert.ok(bursts.length>=2&&bursts.some(b=>b[0]==='sine')&&bursts.every(b=>b[2]<.32))
})
