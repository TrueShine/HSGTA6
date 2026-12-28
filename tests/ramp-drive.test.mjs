import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Traffic} from '../public/src/traffic.js'
import {Driver} from '../public/src/driver.js'
import {clamp,wrap} from '../public/src/math.js'

const dt=1/30
test('K5 crosses the full overlap at T junctions and shallow slip roads without a step in either direction',()=>{
  const car=new Driver(world,null)
  for(const [id,x,z] of [
    [1932,-304.19,791.59],[1111,-302.52,794.78],[356,-283.8,857.83],
    [1129,-267.92,804.43],[115,-532.87,-1179.94],[1840,-547.69,-1241.33]
  ]){
    const point=world.nearest(x,z,5,s=>s.index===id),s=point.s
    for(const sign of [1,-1]){
      const heading=s.angle+(sign<0?Math.PI:0)
      const a=point.x-sign*s.dx*1.1,b=point.z-sign*s.dz*1.1
      car.teleport({x:a,z:b,heading,roadIndex:id})
      car.speed=6
      for(let frame=0;frame<28;frame++){
        const y=car.y
        car.update({turn:0,forward:0},1/60,heading)
        assert.ok(Math.abs(car.y-y)<.04,id+' vertical step '+(car.y-y)+' at '+[car.x,car.z])
      }
      assert.ok(Math.hypot(car.x-a,car.z-b)>2.5)
    }
  }
})

test('both turns at narrow T junctions on the Beolgo-cheon approaches clear the guardrails',()=>{
  const p=new Driver(world,null)
  for(const [id,sign] of [[640,1],[1129,1],[1932,-1],[1933,-1]]){
    const parts=world.segments.filter(s=>s.index===id),s=sign>0?parts.at(-1):parts[0],n=sign>0?s.b:s.a
    const exits=n.edges.filter(e=>e.s!==s)
    assert.equal(exits.length,2)
    for(const e of exits){
      const ax=sign*s.dx,az=sign*s.dz,bx=Math.sin(e.dir),bz=-Math.cos(e.dir)
      let lift=-1
      for(let i=0;i<=40;i++){
        const t=i/40,u=1-t
        const x=n.x+3.5*(t*t*bx-u*u*ax),z=n.z+3.5*(t*t*bz-u*u*az)
        const heading=Math.atan2(u*ax+t*bx,-u*az-t*bz)
        lift=world.viaducts.surface(x,z,lift,heading)
        if(id===1933)assert.equal(lift,0,'the west end of the Nonghyup parking aisle is level')
        else assert.ok(lift>1)
        assert.equal(p.hitAt(x,z,heading,lift),'',id+' turn to '+e.s.index)
      }
    }
  }
})
test('the two mapped passages under the Hwabo-ro ramps stay clear in both directions',()=>{
  for(const id of [372,1859]){
    const s=world.segments.find(s=>s.index===id)
    for(const sign of [-1,1]){
      const start=sign>0?s.a:s.b
      const p=new Driver(world,null)
      p.teleport({...start,heading:s.angle+(sign<0?Math.PI:0),roadIndex:id})
      let covered=0
      for(let i=0;i<210&&Math.hypot(p.x-start.x,p.z-start.z)<s.d-1;i++){
        p.update({turn:0,forward:1,sprint:false,brake:false},dt,0)
        const hit=world.viaducts.nearestDeck(p.x,p.z,0,null,-1)
        if(hit){assert.ok(hit.lift>4.6,id+' headroom');covered++}
        assert.equal(p.lift,0)
        assert.equal(p.damage.length,0)
      }
      assert.ok(covered>15&&Math.hypot(p.x-start.x,p.z-start.z)>=s.d-1,id+' blocked')
    }
  }
})
test('lane changes in width leave space for a K5 nose and tail across the seam',()=>{
  const p=new Driver(world,null)
  for(const [id,atStart] of [[46,true],[105,false],[114,false],[117,true],[426,true],[1864,true],[1866,false]]){
    const parts=world.segments.filter(s=>s.index===id)
    const s=atStart?parts[0]:parts.at(-1)
    for(const sign of [-1,1])for(let i=0;i<3;i+=.15){
      const offset=sign*s.width*(.5-.5/s.lanes),d=atStart?i:s.d-i
      const x=s.ax+d*s.dx-offset*s.dz,z=s.az+d*s.dz+offset*s.dx
      const lift=world.viaducts.surface(x,z,-1,s.angle)
      assert.ok(lift>1.5,id+' has no deck')
      const placed=world.viaducts.surface(x,z,-1,s.angle,id)
      assert.ok(Math.abs(placed-lift)<.12,id+' map placement dropped below the joint')
      assert.equal(p.hitAt(x,z,s.angle,lift),'',id+' lane '+sign+' at '+i)
    }
  }
})
function ramp(roads){
  const w=world
  // Isolate these directed edges. addCar still constructs its normal lane offsets and turn curves.
  const segments=roads.flatMap(id=>w.segments.filter(s=>s.index===id))
  const nodes=[segments[0].a,...segments.map(s=>s.b)].map(n=>({x:n.x,z:n.z,edges:[]}))
  segments.forEach((s,i)=>{
    assert.equal(s.one,true)
    assert.equal(nodes[i].x,s.ax)
    assert.equal(nodes[i].z,s.az)
    nodes[i].edges.push({s,from:nodes[i],to:nodes[i+1],dir:s.angle,sign:1})
  })
  const traffic=new Traffic(w)
  traffic.pool=nodes[0].edges;traffic.buses=[];traffic.rnd=()=>.75
  const observer={x:nodes[0].x+66,z:nodes[0].z,type:'sedan',heading:0}
  traffic.addCar(observer,true)
  const car=traffic.cars[0]
  assert.ok(car)
  const path=car.path,at=2
  Object.assign(car,path.sample(at),{at,type:'sport',speed:13.5,cruise:13.5,others:[]})
  car.lift=w.viaducts.surface(car.x,car.z,-1,car.heading,roads[0])
  return {w,traffic,observer,car,path}
}
const location=v=>'('+v.x.toFixed(2)+', '+v.z.toFixed(2)+'), lift '+v.lift.toFixed(2)
for(const [name,roads] of [
  ['entry',[588,129]],['exit',[131,1086]],['through',[429,129]],['through',[131,109]],
  ['entry',[105,1615,46]],['entry',[105,1616,118]],['exit',[118,117]]
]){
  for(const ai of [true,false])test(name+' '+roads.join('→')+' with '+(ai?'NPC traffic':'K5 steering'),()=>{
    const {w,traffic,observer,car,path}=ramp(roads)
    const v=ai?car:new Driver(w,null)
    if(!ai)v.teleport({...path.sample(car.at),lift:car.lift})
    assert.ok(name==='entry'?v.lift<.4:v.lift>7,'start '+location(v))
    let at=car.at,between=false,lastMovingAt=0,anchor=at
    for(let frame=0;frame<3300&&at<path.length-3;frame++){
      const last=v.lift
      if(ai){traffic.move(car,dt,frame*dt,observer,false);at=car.at}
      else{
        const target=path.sample(at+7),angle=wrap(Math.atan2(target.x-v.x,v.z-target.z)-v.heading)
        v.update({turn:clamp(angle*2.9,-1,1),forward:v.speed<13.5?.65:0,sprint:false,brake:false},dt,0)
        const position=path.project(v.x,v.z)
        assert.ok(position.d<1.5,'outside target lane '+location(v))
        at=position.pos
      }
      assert.ok(Math.abs(v.lift-last)<.28,'abrupt height change from '+last.toFixed(2)+' at '+location(v))
      between ||= v.lift>2&&v.lift<6
      if(at-anchor>.5){lastMovingAt=frame;anchor=at}
      assert.ok(frame-lastMovingAt<60,'blocked at '+location(v))
    }
    assert.ok(at>=path.length-3,'did not finish '+location(v))
    assert.equal(between,name!=='through','unexpected profile')
    assert.ok(name==='exit'?v.lift<.4:v.lift>7,'wrong road level at finish '+location(v))
    if(!ai)assert.equal(v.damage.length,0)
  })
}
