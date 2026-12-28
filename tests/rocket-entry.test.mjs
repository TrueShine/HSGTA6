import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver, Camera} from '../public/src/driver.js'
import {pad,ramp} from '../public/src/rocket-pad.js'
import {world as w} from './fixture.mjs'

const go={turn:0,forward:1}
function approach(type,offset=0){
  const events=[]
  const p=new Driver(w,null,e=>events.push(e))
  p.type=type
  p.teleport({x:pad.start,z:ramp.z+offset,heading:-Math.PI/2,lift:0})
  return {p,events}
}

test('driving straight into the open mouth climbs the loop without selecting a show',()=>{
  for(const hz of [15,30,60,120]){
    const {p,events}=approach('roadster',hz===30?1.8:0)
    const camera=new Camera(w,p)
    let peak=0,inverted=false
    for(let i=0;i<hz*16&&!events.includes('touchdown');i++){
      const x=p.x,y=p.y,z=p.z
      p.update(go,1/hz,p.heading)
      camera.update(p,1/hz,.65)
      assert.ok(camera.eye.every(Number.isFinite))
      assert.ok(Math.hypot(p.x-x,p.y-y,p.z-z)<50/hz,'continuous entry and landing')
      assert.ok(p.speed>=0,'no wall rebound')
      peak=Math.max(peak,p.lift)
      inverted||=p.pitch>3.13
    }
    assert.ok(peak>18&&inverted)
    assert.equal(p.damage.length,0)
    assert.equal(p.flight,null)
    assert.equal(p.demo,null)
    assert.equal(events.filter(e=>e==='touchdown').length,1)
    assert.ok(p.x>ramp.x&&p.heading>0)
    const before=p.x
    p.update(go,1/hz,p.heading)
    assert.ok(p.x>before,'returns to normal control')
  }
})

test('ordinary vehicles climb part way and coast back down the face without damage',()=>{
  for(const type of ['sport','m4','sedan','bus']){
    const {p}=approach(type)
    let climbed=false,returned=false
    for(let i=0;i<1100;i++){
      p.update(climbed?{turn:0,forward:0}:go,1/60,p.heading)
      assert.ok(Number.isFinite(p.y)&&p.pitch<Math.PI/2)
      climbed||=p.pitch>.4
      if(climbed&&!p.flight&&p.x>ramp.x+2){returned=true;break}
    }
    assert.ok(climbed&&returned,type)
    assert.equal(p.type,type)
    assert.equal(p.demo,null)
    assert.equal(p.damage.length,0)
    assert.equal(p.lift,0)
  }
})

test('brake holds then reverse backs off the ramp and the braces remain solid',()=>{
  for(const type of ['roadster','sport']){
    const {p}=approach(type)
    p.x=ramp.x+4;p.speed=3
    for(let i=0;i<90&&!p.flight;i++)p.update(go,1/60,p.heading)
    assert.equal(p.flight?.mode,'ramp')
    for(let i=0;i<90;i++)p.update({...go,footBrake:true},1/60,p.heading)
    assert.equal(p.speed,0)
    for(let i=0;i<80;i++)p.update({turn:0,forward:-1},1/60,p.heading)
    assert.equal(p.flight,null)
    assert.equal(p.demo,null)
    assert.ok(p.x>ramp.x+4)
    assert.equal(p.damage.length,0)
    assert.ok(!p.hitAt(ramp.x,ramp.z,p.heading))
  }
  for(const side of [-1,1])assert.ok(w.hitBuilding(ramp.x-1,ramp.z+side*4.5))
  assert.ok(w.hitBuilding(ramp.x-4,ramp.z))
})
