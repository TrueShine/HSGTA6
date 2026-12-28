import test from 'node:test'
import assert from 'node:assert/strict'
import {Camera,Driver} from '../public/src/driver.js'
import {specs} from '../public/src/actors.js'
import {look,multiply,projection,screenPoint} from '../public/src/math.js'
import {world as w} from './fixture.mjs'

const player=()=>{
  const p=new Driver(w,null)
  p.teleport({x:-63,z:1007,heading:0,lift:0})
  return p
}
const norm=a=>Math.hypot(...a)
test('convertible chase frames the head and shoulders above the controls, then widens for driving',()=>{
  for(const type of ['m4c','cabrio','dawn'])for(const aspect of [.46,1.78,2.16]){
    const p=player()
    p.type=type
    const c=new Camera(w,p),spec=specs[type]
    const view=(canopy,speed)=>{
      p.speed=speed;p.canopy=canopy
      for(let i=0;i<50;i++)c.update(p,1/60,aspect)
      const matrix=multiply(projection(c.fov,aspect,.1,1e3),look(c.eye,c.target))
      const point=(x,y,z)=>screenPoint(matrix,p.x+x,p.y+y,p.z+z)
      const crown=point(-spec.width*.235,spec.height-.01,.15)
      const shoulder=point(-spec.width*.235,spec.height-.38,.15)
      assert.ok(Math.abs(crown.x)<.6&&Math.abs(crown.y)<.5)
      assert.ok(shoulder.y>-.6&&crown.y>shoulder.y)
      return {size:crown.y-shoulder.y,height:c.eye[1],fov:c.fov}
    }
    const open=view(0,0),closed=view(1,0),fast=view(0,24)
    assert.ok(closed.height<open.height&&open.height<fast.height)
    assert.ok(open.size>fast.size*1.12&&open.fov<fast.fov)
  }
})
test('the first-person control cycles through eyes, not the hood, on foot',()=>{
  const p=player(),c=new Camera(w,p)
  assert.deepEqual([c.cycle(p),c.cycle(p),c.cycle(p)],['높은 시점','보닛 시점','운전석 1인칭'])
  p.interact();c.snap(p);c.update(p,1/60,1.77)
  assert.equal(p.walking,true)
  assert.equal(c.mode,3)
  assert.equal(c.seat,null)
  assert.ok(Math.hypot(c.eye[0]-p.x,c.eye[2]-p.z)<.0001)
  assert.ok(Math.abs(c.eye[1]-p.y-1.63)<.001)
  p.leap();p.update({turn:0,forward:0},.07,0)
  c.drag(85,155,true);c.update(p,.07,1.77)
  assert.ok(c.eye[1]>p.y+1.86&&c.target[1]<c.eye[1]&&c.target[0]>c.eye[0])
  assert.deepEqual([c.cycle(p),c.cycle(p),c.cycle(p)],['추적 시점','높은 시점','도보 1인칭'])
  assert.equal(c.mode,3)
})
test('left seat fits all body styles, moves with steering and looks through the side window',()=>{
  const p=player(),c=new Camera(w,p)
  c.mode=3
  for(const type of Object.keys(specs)){
    p.type=type;c.snap(p)
    c.update(p,.02,.46)
    if(type==='bike'){
      assert.ok(Math.abs(c.eye[0]-p.x)<.015&&c.eye[1]>p.y+1.4,'helmet above the seat')
      continue
    }
    assert.ok(c.eye[0]<p.x&&c.eye[0]>p.x-specs[type].width*.5,type)
    assert.ok(c.eye[1]>p.y+.7&&c.eye[1]<p.y+(specs[type].height||3.4),type)
    assert.ok(c.eye.every(Number.isFinite)&&c.seat.every(Number.isFinite))
    assert.ok(c.fz<-.98)
    assert.ok(Math.abs(c.eye[2]-p.z)<specs[type].length/2)
    c.drag(100,0,false);p.heading+=.42;c.update(p,.016,1.77)
    assert.ok(c.fx>.7)
    c.rear=true;c.update(p,.016,1.77)
    assert.ok(c.fz>.49)
    c.rear=false;p.heading=0
  }
})
test('the driver view never loses its local up vector while inverted or vertical',()=>{
  const p=player(),c=new Camera(w,p)
  p.type='roadster'
  p.flight={mode:'ramp',height:12}
  c.mode=3
  for(const pitch of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
    p.pitch=pitch;p.roll=pitch*.6
    c.update(p,.02,1.6)
    const sight=c.target.map((t,i)=>t-c.eye[i])
    assert.ok(Math.abs(norm(c.viewUp)-1)<1e-4)
    assert.ok(Math.abs(sight.reduce((d,x,i)=>d+x*c.viewUp[i],0))/norm(sight)<.12)
  }
})
