import test from 'node:test'
import assert from 'node:assert/strict'
import {drawDragonCar} from '../public/src/dragon-train.js'
import {Mesh} from '../public/src/mesh.js'
import {multiply,pose} from '../public/src/math.js'

function fixture(){
  const geometry=new Map(),draws=[]
  const actors={geometry(key,build){
    if(!geometry.has(key)){const mesh=new Mesh();build(mesh);geometry.set(key,mesh)}
    return key
  },r:{push(key,frame,shadow){draws.push({key,frame,shadow})}}}
  return {actors,geometry,draws}
}
function coords(m){
  return Array.from({length:m.count},(_,i)=>[...m.f.slice(i*6,i*6+3)])
}
test('six articulated cars share three distinct bodies and touch both rails at both axles',()=>{
  const {actors,geometry,draws}=fixture()
  const frames=Array.from({length:6},(_,i)=>pose(Math.sin(i)*2,12+i,.3+i*3.1,.25*i,.15,-.11))
  frames.forEach((frame,i)=>drawDragonCar(actors,frame,i))
  assert.deepEqual(draws.map(d=>d.frame),frames)
  assert.equal(geometry.size,3)
  assert.equal(draws[0].key,'dragon-train-head');assert.equal(draws[5].key,'dragon-train-tail')
  assert.ok(draws.slice(1,5).every(d=>d.key==='dragon-train-car'))
  for(const [key,mesh] of geometry){
    assert.ok(mesh.count%3===0&&mesh.count<27000,key+' mobile budget')
    const vertices=coords(mesh)
    assert.ok(vertices.every(v=>v.every(Number.isFinite)))
    const width=Math.max(...vertices.map(([x])=>Math.abs(x)))
    assert.ok(width>=1&&width<1.13)
    assert.ok(Math.min(...vertices.map(v=>v[1]))>-.001)
    for(const z of [-.91,.90])for(const s of [-1,1]){
      assert.ok(vertices.some(([x,y,v])=>Math.abs(y)<.001&&Math.abs(v-z)<.001&&Math.abs(x-s*.78)<.084))
    }
    // A seated eye is 1.81 m. Even the forked horns stay below the horizon.
    const forward=vertices.filter(([,y,z])=>z<-.60)
    assert.ok(Math.max(...forward.map(v=>v[1]))<1.70)
    if(key==='dragon-train-head')assert.ok(Math.min(...forward.map(v=>v[2]))< -1.9)
    if(key==='dragon-train-tail')assert.ok(vertices.some(([,y,z])=>z>1.8&&y>1.4))
  }
})
test('each side uses its exact hip frame in a bank and hides only the first-person rider',()=>{
  const {actors,draws}=fixture()
  const car=pose(214,58.4,-37,1.56,.49,-.63)
  const riders=[{slot:0,outfit:5},{slot:2,outfit:1,firstPerson:true},{slot:3,outfit:4},{slot:11,outfit:0}]
  drawDragonCar(actors,car,1,riders)
  assert.deepEqual(draws.map(d=>d.key),['dragon-train-car','dragon-rider-4','dragon-arm--1-4','dragon-arm-1-4'])
  assert.deepEqual(draws[1].frame,multiply(car,pose(.45,1.07,.11)))
  draws.length=0;riders[1].firstPerson=false
  drawDragonCar(actors,car,1,riders)
  assert.deepEqual(draws[1].frame,multiply(car,pose(-.45,1.07,.11)))
  assert.deepEqual(draws[4].frame,multiply(car,pose(.45,1.07,.11)))
})
test('hand raising rotates cached arms smoothly above the safety bar, preserving their shoulder attachment',()=>{
  const {actors,geometry,draws}=fixture(),base=pose(0,0,0)
  const rider={slot:0,outfit:3,raise:0}
  const top=(mesh,frame)=>{
    let y=-Infinity
    for(let i=0;i<mesh.count;i++){
      const offset=i*6
      y=Math.max(y,frame[13]+frame[1]*mesh.f[offset]+frame[5]*mesh.f[offset+1]+frame[9]*mesh.f[offset+2])
    }
    return y
  }
  drawDragonCar(actors,base,0,[rider])
  const lowered=draws[2],size=geometry.size
  const sample=r=>{rider.raise=r;draws.length=0;drawDragonCar(actors,base,0,[rider]);return draws[2]}
  const half=sample(.5),raised=sample(1)
  assert.equal(geometry.size,size);assert.equal(raised.key,lowered.key)
  assert.deepEqual(raised.frame.slice(12,15),lowered.frame.slice(12,15))
  const mesh=geometry.get(lowered.key),a=top(mesh,lowered.frame),b=top(mesh,half.frame),c=top(mesh,raised.frame)
  assert.ok(a<b&&b<c&&c>1.89)
})
test('invalid car indices and foreign slots create no extra meshes',()=>{
  const {actors,geometry,draws}=fixture(),base=pose(0,0,0)
  for(const i of [-1,6,.5,NaN])drawDragonCar(actors,base,i,[{slot:0,outfit:0}])
  assert.equal(geometry.size,0);assert.equal(draws.length,0)
  drawDragonCar(actors,base,5,[{slot:12},{slot:-1},{slot:10.5},{slot:10,outfit:-20}])
  assert.ok(geometry.has('dragon-rider-0'));assert.equal(draws.length,4)
})
