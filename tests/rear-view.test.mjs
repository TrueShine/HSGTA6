import test from 'node:test'
import assert from 'node:assert/strict'
import {pose,screenPoint} from '../public/src/math.js'
import {CabinDisplays,inMirror,mirrorView} from '../public/src/rear-view.js'

test('mirror faces backwards and preserves the driver’s left across turns and gradients',()=>{
  for(const yaw of [0,.6,Math.PI/2,-Math.PI]){
    const seat=pose(135,28,722,yaw,.15,.04)
    const {matrix,eye}=mirrorView(seat)
    const project=(side,depth,above=0)=>screenPoint(matrix,...eye.map((v,i)=>v+
      side*seat[i]+depth*seat[8+i]+above*seat[4+i]))
    const left=project(-3,18),right=project(3,18)
    assert.ok(left.w>0&&left.x<0&&right.x>0&&right.x<1)
    assert.ok(project(0,18,1).y>left.y)
    assert.ok(project(0,-18).w<0)
  }
})

test('rear pass culls forward and distant cars but keeps overlapping terrain tiles',()=>{
  const seat=pose(83,4,-46,Math.PI/2)
  const at=(depth,side=0)=>({model:pose(83-depth,4,-46+side),mesh:{}})
  assert.equal(inMirror(at(32),seat,true),true)
  assert.equal(inMirror(at(-15),seat,true),false)
  assert.equal(inMirror(at(30,50),seat,true),false)
  assert.equal(inMirror(at(96),seat,false),false)
  assert.equal(inMirror(at(96),seat,true),true)
  assert.equal(inMirror({mesh:{district:{x:105,z:-46,radius:62}}},seat,true),true)
})

test('cabin displays limit mirror redraws and upload navigation only on a changed frame',()=>{
  const prev=pose(0,1,0),uploads=[]
  const screens=Object.assign(Object.create(CabinDisplays.prototype),{
    ready:true,last:4,prev,gl:{bindTexture(){},texImage2D(){uploads.push('full')},texSubImage2D(){uploads.push('update')}}
  })
  assert.equal(screens.due(prev,4.02,1),false)
  assert.equal(screens.due(prev,4.05,1),true)
  assert.equal(screens.due(prev,4.05,0),false)
  assert.equal(screens.due(prev,4.11,0),true)
  assert.equal(screens.due(pose(0,1,0,.2),4.01,0),true)
  assert.equal(screens.due(pose(5,1,0),4,0),true)
  assert.equal(screens.due(prev,2,0),true)
  screens.ready=false
  assert.equal(screens.due(prev,8,1),false)
  const canvas={width:180,height:180}
  screens.mapFrame(canvas,1);screens.mapFrame(canvas,1);screens.mapFrame(canvas,2)
  screens.mapFrame({...canvas,width:220},3)
  assert.deepEqual(uploads,['full','update','full'])
})
