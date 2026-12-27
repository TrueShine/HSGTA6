import test from 'node:test'
import assert from 'node:assert/strict'
import {Renderer,damageUniforms} from '../public/src/renderer.js'
import {worldVS,shadowVS,worldFS} from '../public/src/shaders.js'

test('body damage stays per draw even when other vehicles and wheels reuse GPU geometry',()=>{
  const queue={objects:[]},shared={count:42},damage=[.92,-1.55,-.42,.16]
  Renderer.prototype.push.call(queue,shared,undefined,true,0,damage)
  Renderer.prototype.push.call(queue,shared)
  assert.equal(queue.objects[0].damage,damage)
  assert.ok(!queue.objects[1].damage)
  assert.equal(shared.damage,undefined)
})
test('the uniform binding resets after damage and performs no uploads for an undamaged scene',()=>{
  const writes=[]
  const gl={uniform1i:(location,count)=>writes.push(['count',count]),
    uniform4fv:(location,source,offset,length)=>writes.push(['positions',Array.from(source).slice(offset,offset+length)])}
  const set=damageUniforms(gl,{uDentCount:1,'uDents[0]':2})
  set();set([]);set(undefined)
  assert.equal(writes.length,0)
  const d=[1.0,0,-.32,0]
  set(d);set(d);set();set()
  assert.deepEqual(writes,[['count',1],['positions',d],['count',0]])
  set(d);d[2]=-.47;set(d)
  assert.equal(writes.at(-1)[1][2],-.47)
  set(new Array(24).fill(.1))
  assert.equal(writes.at(-2)[1],4);assert.equal(writes.at(-1)[1].length,16)
})
test('depth and colour programs use the same local-space deformation before model transformation',()=>{
  for(const source of [shadowVS,worldVS]) {
    assert.match(source,/deformBody\(aPos,wear\)/)
    assert.match(source,/uModel\*vec4\(local,1\.\)/)
  }
  assert.match(worldFS,/vDamage/)
})
