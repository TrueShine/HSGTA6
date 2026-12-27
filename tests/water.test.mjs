import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {Driver} from '../public/src/driver.js'
import {Path,Traffic} from '../public/src/traffic.js'
import {specs} from '../public/src/actors.js'
import {distance} from '../public/src/math.js'

const seoyang=w.segments.find(s=>s.index===368)
const lane=(s,along,side)=>({
  x:s.ax+s.dx*along-s.dz*side,z:s.az+s.dz*along+s.dx*side,
  heading:s.angle+(side<0?Math.PI:0),roadIndex:s.index
})

test('a narrow service road must not mask the outer lane of a wider bridge',()=>{
  const p=new Driver(w,null)
  for(const [x,z,id] of [[-332.6,810.9,368],[-341.2,821,368],[767.587,468.916,745]]){
    const s=w.nearest(x,z,12,s=>s.index===id).s
    const lift=w.viaducts.surface(x,z,-1,s.angle,id)
    assert.equal(w.wet(x,z,lift),false,id+' lane')
    assert.equal(p.hitAt(x,z,s.angle,lift),'',id+' vehicle')
    p.lift=lift
    assert.equal(p.canStand(x,z),true,id+' walking')
  }
})

test('the real stream below Seoyang-ro is water except at the mapped lower road',()=>{
  const x=-338.166,z=810.664
  const lift=w.viaducts.surface(x,z,-1,seoyang.angle,368)
  assert.ok(lift>8)
  assert.equal(w.blocked(x,z,.28,lift),'')
  assert.equal(w.blocked(x,z,.28,0),'water')
  assert.equal(w.blocked(-332.5,816.8,.28,0),'')
  assert.equal(w.wet(x,z,40),true,'a stale height cannot create a road')
  const pond=w.areas.find(a=>a.type==='lake'&&w.wet(a.x,a.z)&&!w.nearest(a.x,a.z,20))
  assert.ok(pond)
  assert.equal(w.blocked(pond.x,pond.z,0,8.2),'water','height alone cannot create a bridge')
})

test('all garage vehicles drive through both outer lanes above Beolgo-cheon with no water stop',()=>{
  for(const type of Object.keys(specs))for(const side of [-1,1]){
    const events=[],p=new Driver(w,null,(k,v)=>events.push([k,v]))
    p.type=type
    const start=lane(seoyang,side>0?-8:seoyang.d+8,side*seoyang.width*3/8)
    p.teleport({...start,lift:w.viaducts.surface(start.x,start.z,-1,start.heading)})
    p.speed=12
    for(let i=0;i<260&&distance(start,p)<seoyang.d+14;i++){
      p.update({forward:1,turn:0,sprint:false,brake:false},1/60,p.heading)
      assert.ok(p.lift>7.5,type+' fell through')
    }
    assert.ok(!events.some(([k])=>k==='blocked'),type+' '+JSON.stringify(events))
    assert.ok(distance(start,p)>seoyang.d+13,type+' did not cross')
    assert.equal(p.damage.length,0)
  }
})

test('ordinary traffic and the player can use the same lane over the stream',()=>{
  const sim=new Traffic(w),path=new Path([lane(seoyang,-6,5.325),lane(seoyang,seoyang.d+6,5.325)],false,false)
  const v={...path.sample(0),path,at:0,type:'sedan',speed:7,cruise:9,wheel:0,hold:0,stuck:0}
  v.lift=w.viaducts.surface(v.x,v.z,-1,v.heading)
  sim.cars=[v];sim.near=[];sim.buses=[]
  const driver=new Driver(w,null)
  driver.type=v.type
  for(let i=0;i<120&&!v.done;i++){
    sim.move(v,.08,i*.08,{x:0,z:0},false)
    assert.equal(driver.hitAt(v.x,v.z,v.heading,v.lift),'')
    assert.ok(v.lift>7)
  }
  assert.ok(v.done)
})
