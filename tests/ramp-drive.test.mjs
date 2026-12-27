import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Traffic} from '../public/src/traffic.js'
import {Driver} from '../public/src/driver.js'
import {clamp,wrap} from '../public/src/math.js'

const dt=1/30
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
for(const [name,roads] of [['entry',[588,129]],['exit',[131,1086]],['through',[429,129]],['through',[131,109]]]){
  for(const ai of [true,false])test('Hwabo-ro '+name+' '+roads.join('→')+' with '+(ai?'NPC traffic':'K5 steering'),()=>{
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
