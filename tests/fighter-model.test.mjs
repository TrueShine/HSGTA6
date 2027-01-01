import assert from 'node:assert/strict'
import test from 'node:test'
import {Mesh} from '../public/src/mesh.js'
import {pose} from '../public/src/math.js'
import {aircraft,drawAircraftParts} from '../public/src/aircraft-models.js'
import {buildFighterAirframe} from '../public/src/fighter.js'

const identity=pose(0,0,0)
function mesh(build){
  const m=new Mesh()
  build(m)
  assert.ok(m.count>0&&m.count%3===0)
  for(let i=0;i<m.count*6;i+=6){
    assert.ok(m.f.subarray(i,i+3).every(Number.isFinite))
    assert.ok(m.u[i+3]&0xffffff,'degenerate triangle')
  }
  return m
}
function range(m,axis,frame=identity){
  let min=Infinity,max=-Infinity
  for(let i=0;i<m.count*6;i+=6){
    const n=frame[12+axis]+m.f[i]*frame[axis]+m.f[i+1]*frame[4+axis]+m.f[i+2]*frame[8+axis]
    min=Math.min(min,n)
    max=Math.max(max,n)
  }
  return [min,max]
}
const near=(n,want)=>assert.ok(Math.abs(n-want)<.003,`${n} vs ${want}`)
function model(state={},occupied=true,dist=10){
  const queue=[],contacts=[]
  const actors={r:{contacts,push:(mesh,model,shadow)=>queue.push({mesh,model,shadow})},
    geometry(key,build){
      const part=mesh(build)
      part.key=key
      return part
    }}
  drawAircraftParts(actors,{type:'fighter',speed:0,...state},identity,dist,occupied)
  return Object.fromEntries([...queue,...contacts].map(item=>[item.mesh.key.replace('fighter-',''),item]))
}
function materials(m){
  const result=new Set()
  for(let i=0;i<m.count*6;i+=6)result.add(m.u[i+3]>>>24)
  return [...result]
}

test('HS-21 matches its nose direction, wingspan, height and the shared cockpit shell',()=>{
  const f=aircraft.fighter,body=mesh(m=>f.build(m)),shell=mesh(m=>buildFighterAirframe(m))
  assert.equal(f.name,'전투기')
  assert.equal(f.spec.length,15.2)
  assert.deepEqual(f.eye,[0,2.25,-3.23])
  for(const m of [body,shell]){
    const [left,right]=range(m,0),[nose,tail]=range(m,2)
    near(left,-f.span/2);near(right,f.span/2)
    near(tail-nose,f.spec.length);near(nose,-7.8);near(range(m,1)[1],f.spec.height)
    assert.ok(range(m,1)[0]>1)
    assert.ok(m.count/3<4000,'static airframe mobile budget')
  }
  const parts=model()
  assert.deepEqual(materials(parts.canopy.mesh),[44])
  assert.equal(parts.canopy.glazing,true)
  assert.ok(range(parts.pilot.mesh,1)[1]<range(parts.canopy.mesh,1)[1])
  assert.ok(range(parts.pilot.mesh,2)[0]<f.eye[2]&&range(parts.pilot.mesh,2)[1]>f.eye[2])
  const total=body.count+Object.values(parts).reduce((n,v)=>n+v.mesh.count,0)
  assert.ok(total/3<6300,'full parked aircraft triangle budget')
})

test('three tyres touch the taxi plane, fold during liftoff and redeploy for touchdown',()=>{
  const parked=model({lift:500},false),rising=model({flight:{height:10},lift:500})
  const cruise=model({flight:{height:45},roll:.48,pitch:.10})
  const landing=model({flight:{height:0,mode:'landing'},lift:492})
  for(const s of [-1,0,1]){
    const key='gear-'+s,ground=parked[key],partial=rising[key],down=landing[key]
    near(range(ground.mesh,1,ground.model)[0],0)
    near(range(down.mesh,1,down.model)[0],0)
    assert.ok(range(partial.mesh,1,partial.model)[0]>0)
    assert.equal(cruise[key],undefined)
  }
  assert.equal(parked.pilot,undefined)
  assert.notDeepEqual([...cruise['stabilator--1'].model.slice(4,7)],[...cruise['stabilator-1'].model.slice(4,7)])
})

test('heated twin nozzles and a blended wake follow throttle, occupancy and distance',()=>{
  const state={speed:82,throttle:.9,flight:{height:32}}
  const powered=model(state),faster=model({...state,speed:128,throttle:1})
  assert.deepEqual(materials(powered['hot-core'].mesh),[3])
  assert.deepEqual(materials(powered.exhaust.mesh),[24])
  assert.equal(powered.exhaust.glazing,true)
  assert.ok(faster.exhaust.model[10]>powered.exhaust.model[10])
  assert.ok(range(powered.exhaust.mesh,0)[0]<-.7&&range(powered.exhaust.mesh,0)[1]>.7)
  assert.ok(model(state,true,85)['hot-core'])
  assert.equal(model(state,true,85).exhaust,undefined)
  for(const p of [model(state,false),model({...state,speed:0}),model({...state,throttle:0}),
    model({...state,braking:true}),model({...state,flight:{height:10,mode:'landing'}}),model(state,true,200)]){
    assert.equal(p.exhaust,undefined)
    assert.equal(p['hot-core'],undefined)
  }
})
