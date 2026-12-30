import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh } from '../public/src/mesh.js'
import { buildMorning, morningSpec } from '../public/src/morning.js'

test('TA five-door mesh has its own dimensions, tall rear lenses and separate front and rear plate surfaces',()=>{
  const spec=morningSpec
  assert.deepEqual([spec.length,spec.width,spec.height],[3.595,1.595,1.485])
  assert.ok(Math.abs(spec.axleFront+spec.axleRear-2.385)<1e-10)
  const m=new Mesh()
  buildMorning(m)
  const verts=Array.from({length:m.count},(_,i)=>({
    x:m.f[i*6],y:m.f[i*6+1],z:m.f[i*6+2],col:m.u[i*6+4],mat:m.u[i*6+3]>>>24
  }))
  assert.ok(verts.some(v=>v.col===0xf1f0eb && v.mat===1))
  assert.ok(verts.every(v=>v.y>.14 && v.y<=1.486 && Math.abs(v.x)<.90 && Math.abs(v.z)<1.828))
  for(const sign of [-1,1]) {
    const lens=verts.filter(v=>v.x*sign>.50 && v.z>1.48 && v.mat===4)
    assert.ok(Math.max(...lens.map(v=>v.y))-Math.min(...lens.map(v=>v.y))>.40)
    assert.ok(verts.some(v=>v.z*sign>1.827 && v.col===0xeff0e8))
  }
  const custom=new Mesh()
  buildMorning(custom,'#38a4bb')
  assert.ok(custom.u.includes(0x38a4bb))
  assert.equal(custom.count,m.count)
})

test('TA optical chambers, corner indicators and red light guides remain separate from the body paint',()=>{
  const mesh=new Mesh()
  buildMorning(mesh,'#92a8bc')
  const colors=new Map()
  for(let i=0;i<mesh.count;i++){
    const k=i*6,colour=mesh.u[k+4],material=mesh.u[k+3]>>>24
    if(!colors.has(colour))colors.set(colour,[])
    colors.get(colour).push({x:mesh.f[k],y:mesh.f[k+1],z:mesh.f[k+2],material,nz:mesh.u[k+3]<<8>>24})
  }
  for(const sign of [-1,1]){
    const lens=colors.get(0xbcdaeb).filter(v=>v.x*sign>0)
    assert.ok(lens.length>=15&&lens.every(v=>v.z< -1.72&&v.nz<0&&v.material===5))
    const turn=colors.get(0xc88c43).filter(v=>v.x*sign>0)
    assert.ok(Math.max(...turn.map(v=>v.z))-Math.min(...turn.map(v=>v.z))>.10)
    for(const [col,mat] of [[0x622530,1],[0xdc4949,4],[0xc75155,4]]){
      const rear=colors.get(col).filter(v=>v.x*sign>.5)
      assert.ok(rear.length>0&&rear.every(v=>v.material===mat&&v.z>1.48))
    }
  }
  assert.ok(mesh.count/3<3200)
})
