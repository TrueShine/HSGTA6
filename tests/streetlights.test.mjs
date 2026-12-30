import test from 'node:test'
import assert from 'node:assert/strict'
import {StreetLights} from '../public/src/streetlights.js'

const camera={fx:1,fz:0},player={x:0,y:0,z:0,speed:3,heading:0}
const spec={length:4,width:2}
const car=(x,extra)=>({x,y:2,z:0,speed:8,heading:0,...extra})
const lamp=(x,z=0)=>({x,y:6,z})
const tile=(lights,x=0)=>({mesh:{district:{x,z:0,lights}}})
const packedX=(array,count)=>Array.from({length:count},(_,i)=>array[i*4])

test('road and arena fixtures share the nearest-first budget ahead of the player',()=>{
  const lighting=new StreetLights()
  lighting.rink=[lamp(13),lamp(115)]
  const objects=[tile([77,35,28,26,22,20,17,144].map(x=>lamp(x))),tile([lamp(13)],650),{mesh:{}}]
  lighting.prepare(objects,camera,player,false)
  assert.deepEqual(packedX(lighting.lamps,lighting.lampCount),[13,17,20,22,26])
  lighting.prepare(objects,camera,player,true)
  assert.deepEqual(packedX(lighting.lamps,lighting.lampCount),[13,17,20,22,26,28,35,77])
})

test('only eligible nearby vehicles contribute correctly oriented headlights and brake lights',()=>{
  const lighting=new StreetLights()
  for(const extra of [{wreck:true},{fall:true},{flight:true},{walking:true},{speed:0},{y:NaN}]){
    lighting.track(car(13,extra),spec)
  }
  for(const v of [player,car(120),car(16),car(12,{braking:true,speed:0,heading:Math.PI/2}),car(28)]){
    lighting.track(v,spec)
  }
  lighting.prepare([],camera,player,false)
  assert.deepEqual(packedX(lighting.cars,lighting.carCount),[12,16])
  assert.ok(lighting.cars[3]<0&&lighting.cars[7]>0)
  const axis=lighting.directions
  assert.ok(Math.abs(axis[0]-1)<1e-6&&Math.abs(axis[1])<1e-6)
  assert.equal(axis[2],2)
  assert.ok(Math.abs(axis[3]-.72)<1e-6)
  lighting.prepare([],camera,player,true)
  assert.equal(lighting.carCount,0)
})

test('equidistant close sources keep visible light when the quality budget is full',()=>{
  const lighting=new StreetLights(),ring=[[5,0],[-5,0],[0,5],[0,-5],[3,4],[-3,4]]
  const fixtures=ring.map(([x,z])=>lamp(13+x,z))
  for(const v of fixtures)lighting.track(car(v.x,{z:v.z}),spec)
  lighting.prepare([tile(fixtures)],camera,player,false)
  assert.equal(lighting.lampCount,5)
  assert.equal(lighting.carCount,2)
  for(let i=0;i<lighting.lampCount;i++)assert.ok(lighting.lamps[i*4+3]>0)
  for(let i=0;i<lighting.carCount;i++)assert.ok(lighting.cars[i*4+3]>0)
})

test('daylight bypass drains tracked vehicles and only active light prefixes upload at night',()=>{
  const lighting=new StreetLights(),uploads=[],counts=[]
  const gl={uniform2i:(_,a,b)=>counts.push([a,b]),uniform4fv:(key,data,offset,length)=>{
    assert.equal(offset,0);assert.ok(length<=data.length);uploads.push([key,length])
  }}
  const u=new Proxy({},{get:(_,key)=>key}),objects=[tile([lamp(13)])]
  lighting.track(car(13),spec)
  lighting.bind(gl,u,objects,camera,player,{night:0,amber:0,rain:0},true)
  assert.deepEqual(uploads,[])
  lighting.bind(gl,u,objects,camera,player,{night:1},true)
  lighting.track(car(14),spec)
  lighting.bind(gl,u,objects,camera,player,{night:0,rain:.5},true)
  assert.deepEqual(counts,[[0,0],[1,0],[1,1]])
  assert.deepEqual(uploads,[['uLamp[0]',4],['uLamp[0]',4],['uLightCar[0]',4],['uLightAxis[0]',4]])
})
