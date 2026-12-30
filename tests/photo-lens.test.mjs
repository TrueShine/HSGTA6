import test from 'node:test'
import assert from 'node:assert/strict'
import {lensFocus,zoomLens} from '../public/src/photo-lens.js'
import {PhotoStudio} from '../public/src/photo-studio.js'

test('a telephoto lens narrows the same vertical field of view and bounds extreme zoom',()=>{
  for(const fov of [.55,1.11,1.52]){
    assert.ok(Math.abs(zoomLens(fov,1)-fov)<1e-10)
    assert.ok(Math.abs(Math.tan(zoomLens(fov,2)*.5)*2-Math.tan(fov*.5))<1e-10)
    assert.equal(zoomLens(fov,0),zoomLens(fov,.75))
    assert.equal(zoomLens(fov,20),zoomLens(fov,2.5))
  }
})

test('the focal plane follows the subject in view depth or uses the tapped pixel',()=>{
  const camera={eye:[10,.72,2],target:[8,.72,2]}
  const car={x:2,y:0,z:7}
  assert.equal(lensFocus(camera,car,false),8)
  assert.equal(lensFocus(camera,car,true),-1)
  assert.equal(lensFocus(camera,{...car,x:9.6},false),-1)
  assert.equal(lensFocus({...camera,eye:camera.target},car,false),-1)
})

test('a photo edit never changes the live replay camera, its player or display zoom',()=>{
  const camera=Object.freeze({eye:[2,1,5],target:[0,1,1],fov:1,seat:null})
  const p=Object.freeze({x:0,y:0,z:0})
  const session={effects:true,blur:{value:'65'},ev:{value:'-4'},zoom:{value:'125'},point:{x:.46,y:.27},style:2}
  const view=PhotoStudio.prototype.compose.call(session,camera,p)
  assert.notEqual(view,camera)
  assert.equal(view.fov,zoomLens(1,1.25))
  assert.deepEqual(view.lens,{blur:.65,ev:-.4,point:session.point,distance:-1,grade:2})
  session.effects=false
  assert.equal(PhotoStudio.prototype.compose.call(session,camera,p).lens,null)
})
