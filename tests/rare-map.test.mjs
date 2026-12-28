import test from 'node:test'
import assert from 'node:assert/strict'
import {rareCarMarkers} from '../public/src/map.js'
const view={w:180,h:108,cx:90,cy:63,x:0,z:0,s:1,sin:0,cos:1}
const rare=(x,z)=>({x,z,type:'taycan'})
test('rare markers merge traffic lists and exclude ordinary, removed and personal vehicles',()=>{
  const parked=rare(-40,0),moving=rare(34,5),active=rare(40,-17),mine=rare(-18,6)
  const traffic={parked:[parked,mine],near:[parked,moving,active],cars:[moving,{...rare(10,2),done:true},{x:2,z:3,type:'m4'}],finds:{active}}
  const markers=rareCarMarkers(view,{x:0,z:0,traffic,car:mine},true)
  assert.deepEqual(markers.map(m=>[m.x,m.y,m.active]),[[50,63,false],[124,68,false],[130,46,true]])
})
test('the active edge pointer retains its bearing as the minimap rotates and other distant cars stay hidden',()=>{
  const active=rare(400,-150),traffic={near:[rare(500,0)],finds:{active}}
  for(const angle of [0,.7,Math.PI/2,Math.PI]){
    const sin=Math.sin(angle),cos=Math.cos(angle)
    const v={...view,sin,cos}
    const p={x:0,z:0,traffic}
    const [m]=rareCarMarkers(v,p,true)
    assert.ok(m.edge&&m.active)
    assert.equal(m.range,427)
    assert.ok(Math.abs((m.x-v.cx)*(-sin*400-cos*150)-(m.y-v.cy)*(cos*400-sin*150))<1e-7)
    assert.ok(m.x>=12.99&&m.x<=v.w-12.99&&m.y>=12.99&&m.y<=v.h-12.99)
    assert.equal(rareCarMarkers(v,p,false).length,0)
  }
})
