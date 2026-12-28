import assert from 'node:assert/strict'
import test from 'node:test'
import {drawCannon} from '../public/src/cannon-effects.js'
import {Mesh} from '../public/src/mesh.js'
import {Sound} from '../public/src/sound.js'

function scene(quality=1){
  const cache=new Map(),draws=[]
  return {cache,draws,w:{height:()=>0},geometry(key,build){
    if(!cache.has(key)){
      const mesh=new Mesh();build(mesh);mesh.key=key
      assert.ok(mesh.count>0&&mesh.count<1300)
      for(let i=0;i<mesh.count;i++)assert.ok(mesh.f.subarray(i*6,i*6+3).every(Number.isFinite))
      cache.set(key,mesh)
    }
    return cache.get(key)
  },r:{quality,push(mesh,matrix,shadow){
    assert.ok(matrix.every(Number.isFinite));assert.equal(shadow,false);draws.push([mesh.key,matrix])
  }}}
}
const origin=[2,14,8],position=[14,23,8],direction=[.8,.6,0]
function frame(actors,age,hitAge=null,water=false){
  actors.draws.length=0
  drawCannon(actors,{origin,direction,position,age,hitAge,water})
  return new Map(actors.draws)
}

test('the flash and tracer point out of the muzzle, retain distinct positions and reuse GPU geometry',()=>{
  const actors=scene()
  const first=frame(actors,.035),flash=first.get('cannon-muzzle'),shell=first.get('cannon-tracer')
  for(const [mat,where] of [[flash,origin],[shell,position]]){
    assert.deepEqual([...mat.slice(12,15)],where)
    const length=Math.hypot(...mat.slice(8,11))
    for(let i=0;i<3;i++)assert.ok(Math.abs(-mat[8+i]/length-direction[i])<1e-6)
  }
  assert.ok(first.has('cannon-puff'))
  const shellMesh=actors.cache.get('cannon-tracer')
  assert.ok(!frame(actors,.25).has('cannon-muzzle'))
  assert.deepEqual([...frame(actors,1).keys()],['cannon-tracer'])
  assert.equal(actors.cache.get('cannon-tracer'),shellMesh)
})
test('dry impact debris settles, water raises a splash, and distant and mobile draws stay bounded',()=>{
  for(const quality of [0,1]){
    const actors=scene(quality),burst=frame(actors,1.1,.045)
    assert.ok(burst.has('cannon-debris')&&burst.has('cannon-burst')&&burst.has('cannon-puff'))
    assert.ok(!burst.has('cannon-tracer'))
    assert.equal(actors.draws.length,quality?5:3)
    assert.deepEqual([...frame(actors,1.9,.8).keys()],['cannon-puff'])
    assert.equal(frame(actors,2.55,1.45).size,0)
    const water=frame(actors,1.4,.15,true)
    assert.ok(water.has('splash-crown')&&water.has('splash-ripple')&&!water.has('cannon-debris'))
    assert.equal(water.has('splash-droplets'),!!quality)
  }
})
test('launch and impact use distinct audio envelopes and respect pause, mute and cooldown',()=>{
  const sound=new Sound(),events=[]
  sound.context={state:'running',currentTime:1}
  sound.burst=(...args)=>events.push(args)
  for(const [enabled,paused] of [[false,false],[true,true]]){
    sound.enabled=enabled;sound.paused=paused;sound.play('cannon');sound.play('shellHit')
  }
  assert.equal(events.length,0)
  sound.paused=false
  for(const name of ['cannon','shellHit']){
    sound.play(name);sound.play(name)
  }
  assert.deepEqual(events.map(e=>e[0]),['bandpass','sine','lowpass','bandpass','lowpass','bandpass','sine','highpass'])
  assert.ok(events.every(([,start,duration,gain])=>start>=1&&duration>0&&gain>0&&gain<.5))
})
