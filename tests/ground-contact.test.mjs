import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Actors} from '../public/src/actors.js'
import {Camera,Driver} from '../public/src/driver.js'

function capture(w){
  const draws=[],gpu={contacts:[],upload:m=>m,push:(mesh,model)=>draws.push({mesh,model})}
  return {draws,actors:new Actors(gpu,w,{plate(){},writer:()=>()=>{}})}
}

// Inspect the actual submitted vertices, independently of the pose solver.
function clearance({mesh,model:m},floor){
  let min=Infinity
  for(let i=0;i<mesh.count*6;i+=6){
    const x=mesh.f[i],y=mesh.f[i+1],z=mesh.f[i+2]
    const a=m[0]*x+m[4]*y+m[8]*z+m[12],b=m[2]*x+m[6]*y+m[10]*z+m[14]
    min=Math.min(min,m[1]*x+m[5]*y+m[9]*z+m[13]-floor(a,b))
  }
  return min
}

test('all four tyres follow the bank and grade on a short car, K5 and long bus',()=>{
  const plane={height:(x,z)=>17+.48*x+.33*z}
  for(const [w,x,z,heading] of [[plane,0,0,.31],[world,-6677.661,1385.708,3.81445],[world,-2990.006,1872.877,.16515]]){
    const {actors,draws}=capture(w)
    for(const type of ['morning','sport','bus']){
      draws.length=0
      actors.vehicle({x,z,heading,type,color:'#12161d'},true)
      const rim=actors.cache.get(type==='bus'?'buswheel':'wheel-'+type)
      const wheels=draws.filter(o=>o.mesh===rim)
      assert.equal(wheels.length,4)
      for(const wheel of wheels){
        const gap=clearance(wheel,(a,b)=>w.height(a,b))
        assert.ok(gap>=-.001&&gap<.09,type+' wheel clearance '+gap)
      }
    }
  }
})

test('sprinting soles stay on top of the church steps and a cambered street',()=>{
  const {actors,draws}=capture(world)
  for(const [x,z,heading] of [[-154.187,631.95,-1.57],[-6677.661,1385.708,3.81445]]){
    for(let i=0;i<32;i++){
      draws.length=0
      actors.person({x,z,heading,stride:1,phase:Math.PI*i/16})
      const gap=clearance(draws[0],(a,b)=>world.walkHeight(a,b))
      assert.ok(gap>=-.001&&gap<.09,'frame '+i+' gap '+gap)
    }
  }
})

test('leaving a car, jumping, landing and boarding retain both layers of Hwabo-ro',()=>{
  for(const [heading,upper] of [[-2.885,true],[1.698,false]]){
    const p=new Driver(world,null)
    p.teleport({x:-693,z:759,heading})
    const cam=new Camera(world,p)
    p.interact()
    assert.ok(p.walking)
    p.leap()
    for(let i=0;i<65;i++){
      p.update({turn:0,forward:0},1/60,heading)
      cam.update(p,1/60,1.7)
      assert.equal(p.lift>7,upper)
      assert.equal(p.y,world.height(p.x,p.z)+p.lift)
      assert.ok(cam.eye[1]>world.height(cam.eye[0],cam.eye[2]))
    }
    assert.equal(p.jump,0)
    p.interact()
    assert.ok(!p.walking)
    assert.equal(p.lift>7,upper)
  }
})
