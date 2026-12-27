import test from 'node:test'
import assert from 'node:assert/strict'
import {Ground} from '../public/src/ground.js'

globalThis.Path2D=class {moveTo(){} lineTo(){} closePath(){}}

const identity=[1,0,0,1,0,0]
function recordingCanvas(){
  const rects=[],stack=[]
  const ctx={
    matrix:identity,fillStyle:'',save(){stack.push([this.matrix,this.fillStyle])},
    restore(){[this.matrix,this.fillStyle]=stack.pop()},
    setTransform(){this.matrix=identity},clearRect(){},clip(){},beginPath(){},moveTo(){},lineTo(){},
    closePath(){},rect(){},arc(){},quadraticCurveTo(){},stroke(){},fill(){},setLineDash(){},fillText(){},
    transform(a,b,c,d,e,f){
      const [A,B,C,D,E,F]=this.matrix
      this.matrix=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]
    },
    translate(x,z){this.transform(1,0,0,1,x,z)},scale(x,z){this.transform(x,0,0,z,0,0)},
    rotate(t){this.transform(Math.cos(t),Math.sin(t),-Math.sin(t),Math.cos(t),0,0)},
    fillRect(x,y,w,h){
      const [a,b,c,d,e,f]=this.matrix
      rects.push({x:a*x+c*y+e,z:b*x+d*y+f,w,h,color:this.fillStyle})
    },strokeRect(){}
  }
  return {rects,ctx,getContext:()=>ctx}
}
const grid={near:()=>[]}
const world={height:()=>70,plots:grid,roads:grid,tracks:grid,props:grid,homes:grid,water:grid}
function render(x,z,overlay){
  const c=recordingCanvas(),r={quality:1,inkTile:new Float32Array(4),texture(){}}
  if(overlay)Ground.prototype.closeRoad.call({world,r,ink:c,bounds:{}},x,z)
  else Ground.prototype.paintTile.call({world,r,canvas:c,bounds:{}},{},x-64,z-64,128,192,2)
  return c.rects
}
const white='#e5e4d9'
test('both ground-detail paths draw the same four-lane crossing and direction-specific stop bars',()=>{
  const get=r=>r.filter(v=>v.color===white&&(v.w===.51&&v.h===4.25||v.h===.35&&v.w>6))
  const coarse=get(render(1130.62,332,false)),near=get(render(1130.62,332,true))
  assert.deepEqual(coarse,near)
  const zebra=near.filter(s=>s.w===.51)
  assert.equal(zebra.length,15)
  assert.ok(zebra.every(s=>Math.abs((s.z+s.h/2)-332)<.001))
  assert.ok(zebra[14].x+zebra[14].w-zebra[0].x>13)
  const stops=near.filter(s=>s.h===.35)
  assert.ok(stops.some(s=>s.z>343.5&&s.z<344.5&&s.x>1130.5))
  assert.ok(stops.some(s=>s.z>327&&s.z<329&&s.x<1124))
})
test('the gate apron crosses all ten zebra bars, with a single main-road centre line and dashed edges',()=>{
  const get=r=>r.filter(v=>v.color===white&&v.w===.87&&v.h===2.94)
  const near=render(-43,769,true),base=render(-43,769,false)
  const zebra=get(near)
  assert.deepEqual(zebra,get(base))
  assert.equal(zebra.length,10)
  assert.equal(zebra[0].x,-49)
  assert.ok(Math.abs(zebra[9].x+zebra[9].w+36.34)<.002)
  assert.ok(zebra.every(v=>v.z>=769&&v.z+v.h<=772))
  assert.equal(near.filter(v=>v.color==='#e6b751'&&v.w===68&&v.h===.13).length,1)
  assert.ok(near.filter(v=>v.color===white&&v.h===.105&&v.w<2.101).length>=20)
})
