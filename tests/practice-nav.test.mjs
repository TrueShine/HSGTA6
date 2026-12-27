import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {practiceBridge} from '../public/src/practice-bridge.js'
import {practiceLanes,practiceStart,skidpad,courseMission,coursePoint,circuitLength} from '../public/src/practice.js'

const gate=world.practice.gate
const hasPoint=(path,x,z)=>path.some(p=>Math.hypot(p.x-x,p.z-z)<.01)
const street={x:-100,z:775,roadIndex:634,lift:0}

test('both directions between town and the practice circuit use the entrance and elevated crossing',()=>{
  for(const [a,b] of [[street,practiceStart],[practiceStart,street]]){
    const path=world.route(a,b)
    assert.ok(hasPoint(path,gate.x,gate.z))
    assert.ok(hasPoint(path,practiceBridge.x,practiceBridge.start))
    assert.ok(hasPoint(path,practiceBridge.x,practiceBridge.end))
  }
  assert.equal(world.roadFor(practiceStart).s.index,practiceStart.roadIndex)
  assert.equal(world.navPoint(practiceStart.x,practiceStart.z).s.index,practiceStart.roadIndex)
  assert.equal(world.navPoint(gate.x,gate.z).s.index,634)
  for(const target of courseMission().targets){
    assert.equal(world.roadFor(target).s.index,practiceStart.roadIndex)
    assert.ok(world.route(practiceStart,target).length>=2)
  }
})

test('skidpad and loop branches are linked only through their explicit junctions',()=>{
  assert.ok(world.isPracticePavement(skidpad.x-skidpad.radius+1,skidpad.z))
  assert.ok(!world.isPracticePavement(skidpad.x-skidpad.radius-2,skidpad.z))
  assert.ok(!world.isPracticePavement(-170,615))
  // At the southeast edge the practice centreline is well beyond a lane width.
  const edge={x:skidpad.x+32,z:skidpad.z+34,lift:0}
  assert.ok(world.isPracticePavement(edge.x,edge.z))
  assert.ok(world.navPoint(edge.x,edge.z).s.practice)
  assert.ok(world.roadFor(edge).s.practice)
  const path=world.route(practiceStart,skidpad)
  assert.ok(hasPoint(path,-174,1067))
  assert.ok(!hasPoint(path,gate.x,gate.z))
  for(const lane of practiceLanes){
    const [x,z]=lane.points[Math.floor(lane.points.length/2)]
    const p=world.navPoint(x,z,15)
    assert.ok(p.s.practice&&Number.isInteger(p.s.index)&&p.s.name)
  }
  assert.ok(!world.segments.some(s=>s.practice))
  assert.ok(!world.graph.some(n=>n.edges.some(e=>e.s.practice)))
  assert.ok(!world.streetEdges.some(e=>e.s.practice))
  assert.ok(!world.route(street,practiceStart,true).some(p=>p.x===practiceBridge.x&&p.z===practiceBridge.end))
})

test('the entire racing line and both shoulders stay at ground level through the northwest turn',()=>{
  for(let d=0;d<circuitLength;d+=.5)for(const side of [-6,0,6]){
    const {x,z,heading}=coursePoint(d,side)
    assert.equal(world.viaducts.surface(x,z,0,heading),0,'unexpected ramp at '+[d,side,x,z])
    assert.equal(world.viaducts.nearestDeck(x,z,.5,null,-1),null)
  }
})

test('no public farm lane crosses the race course or the northern training loop',()=>{
  for(const lane of practiceLanes){
    if(lane.id==='access'||lane.id==='bridge')continue
    for(let i=1;i<lane.points.length;i++){
      const [x,z]=lane.points[i-1],[a,b]=lane.points[i],n=Math.ceil(Math.hypot(a-x,b-z))
      for(let j=0;j<=n;j++){
        const p=world.nearest(x+(a-x)*j/n,z+(b-z)*j/n,lane.width/2+5)
        assert.ok(!p||p.d>(p.s.width+lane.width)/2+1,'road '+p?.s.index+' crosses '+lane.id)
      }
    }
  }
  assert.ok(!world.nearest(skidpad.x,skidpad.z,skidpad.radius+2))
  for(const [x,z,index] of [[110.7,1019.7,355],[-286.2,859.2,356],[-401.2,1066.7,977]]){
    assert.equal(world.nearest(x,z,1,s=>s.index===index)?.s.a.component,world.mainComponent)
  }
  assert.equal(world.viaducts.surface(-286.2,859.2,-1,Math.PI/2,356),0)
  assert.ok(!world.nearest(-280,844,4))
})

test('street names, pavement and guidance distinguish both streets underneath the practice bridge',()=>{
  for(const [index,z] of [[754,855],[356,872]]){
    const x=practiceBridge.x,lift=world.viaducts.surface(x,z,-1,Math.PI,practiceBridge.index)
    assert.ok(!world.isPracticePavement(x,z,0))
    assert.ok(world.isPracticePavement(x,z,lift))
    assert.equal(world.streetAt({x,z,lift:0}).s.index,index)
    assert.equal(world.streetAt({x,z,lift}).s.index,practiceBridge.index)
    assert.ok(hasPoint(world.route({x,z,lift:0},practiceStart),gate.x,gate.z))
    assert.ok(!hasPoint(world.route({x,z,lift},practiceStart),gate.x,gate.z))
  }
})

test('lane edges remain paved through merges and clear of barriers on both lots',()=>{
  for(const lane of practiceLanes){
    for(let i=1;i<lane.points.length;i++){
      const [x,z]=lane.points[i-1],[a,b]=lane.points[i],length=Math.hypot(a-x,b-z)
      const dx=(a-x)/length,dz=(b-z)/length
      for(let d=0;d<=length;d+=.5)for(const side of [-1,0,1]){
        const off=side*(lane.width/2-.8),px=x+dx*d-dz*off,pz=z+dz*d+dx*off
        const lift=lane.id==='bridge'?world.viaducts.surface(px,pz,-1,0,practiceBridge.index):0
        assert.ok(world.isPracticePavement(px,pz,lift),lane.id+' pavement at '+[px,pz])
        assert.ok(!world.viaducts.collision(px,pz,.68,lift))
        assert.equal(world.blocked(px,pz,.68,lift),'')
      }
    }
  }
  for(const wall of world.practiceWalls){
    assert.ok(world.hitBuilding(wall.x,wall.z,.12))
    assert.ok(!world.isPracticePavement(wall.x,wall.z))
  }
})
