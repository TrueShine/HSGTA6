import test from 'node:test'
import assert from 'node:assert/strict'
import {sunMatrix,skies} from '../public/src/renderer.js'
import {Reflections} from '../public/src/reflections.js'
import {unit,screenPoint} from '../public/src/math.js'

test('the close shadow map follows the car in whole light-space texels only',()=>{
  for(const size of [1024,2048])for(const sky of skies){
    const sun=unit(...sky.sun)
    const point=[1167.53,53.1,-482]
    for(let i=0;i<50;i++){
      const centre=[point[0]+i*.004,point[1],point[2]+i*.003]
      const sm=sunMatrix(centre,sun,size)
      for(const axis of [12,13]){
        const texels=sm[axis]*size/2
        assert.equal(texels,Math.round(texels))
      }
      const q=screenPoint(sm,...centre)
      assert.ok(Math.max(Math.abs(q.x),Math.abs(q.y))<=1.01/size)
      const depth=sm[2]*centre[0]+sm[6]*centre[1]+sm[10]*centre[2]+sm[14]
      assert.ok(Math.abs(depth)<.10)
    }
  }
})

test('local reflections refresh at rest for dusk and lamps, with one shared exposure per sweep',()=>{
  const skiesRendered=[]
  const gl=new Proxy({TEXTURE_CUBE_MAP_POSITIVE_X:1,
    uniform3fv(name,v){if(name==='weather')skiesRendered.push([...v])}},
  {get:(gl,key)=>gl[key]??(()=>{})})
  const r=Object.assign(Object.create(Reflections.prototype),{
    shader:{u:{uWeather:'weather'}},size:128,face:0,origin:[],remaining:0})
  const step=(index,x=120)=>r.update(gl,[],null,x,40,145,1,skies[index])
  step(0);step(0)
  assert.equal(skiesRendered.length,1)
  step(2)
  for(let i=0;i<5;i++)step(4)
  assert.equal(r.remaining,0)
  assert.equal(skiesRendered.length,7)
  assert.ok(skiesRendered.slice(1).every(v=>v[0]===1&&v[2]===0))
  step(4)
  assert.equal(skiesRendered.at(-1)[2],1)
  step(1,800)
  assert.equal(r.remaining,0)
  assert.equal(skiesRendered.at(-1)[1],1)
})
