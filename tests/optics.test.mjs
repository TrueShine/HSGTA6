import test from 'node:test'
import assert from 'node:assert/strict'
import {Optics,sharedSamples,shutter} from '../public/src/optics.js'
import {pose} from '../public/src/math.js'

test('peripheral motion follows the view and is suppressed at low speed and in reduced motion',()=>{
  const p={speed:48,heading:0},view=pose(0,0,0)
  for(const extra of [{speed:0},{speed:19.99},{walking:true},{fall:true},{wreck:true}]){
    assert.deepEqual(shutter({...p,...extra},view,true),[0,0,0])
  }
  assert.deepEqual(shutter(p,view,false),[0,0,0])
  const straight=shutter(p,view,true)
  assert.ok(straight[2]>.4&&Math.abs(straight[0])<.001)
  assert.ok(shutter({...p,lateral:7},view,true)[0]>.05)
  assert.ok(shutter({...p,speed:-48},view,true)[2]<0)
  assert.ok(Math.abs(shutter(p,pose(0,0,0,Math.PI/2),true)[0])>.4)
})

function device(complete=()=>true){
  const live=new Set(),textures=[],samples=[]
  let frame,boundTexture,boundBuffer
  const gl={
    FRAMEBUFFER_COMPLETE:1,RGBA8:2,DEPTH_COMPONENT24:3,
    getInternalformatParameter(){return Int32Array.of(4,2)},
    bindFramebuffer(_,value){frame=value},
    bindRenderbuffer(_,value){boundBuffer=value},
    bindTexture(_,value){boundTexture=value},
    texStorage2D(_,levels,format,w,h){Object.assign(boundTexture,{format,w,h});textures.push([format,w,h])},
    renderbufferStorageMultisample(_,n,format,w,h){Object.assign(boundBuffer,{format,w,h});samples.push(n)},
    framebufferTexture2D(_,point,type,texture){frame.attachments.push(texture)},
    framebufferRenderbuffer(_,point,type,buffer){frame.attachments.push(buffer)},
    texParameteri(){},
    checkFramebufferStatus(){return complete(frame.attachments)?gl.FRAMEBUFFER_COMPLETE:0},
  }
  for(const kind of ['Texture','Framebuffer','Renderbuffer']){
    gl['create'+kind]=()=>{const value={kind,attachments:[]};live.add(value);return value}
    gl['delete'+kind]=value=>assert.ok(live.delete(value),'resource freed exactly once')
  }
  const optics=new Optics(gl,()=>({}))
  return {optics,live,textures,samples,get frame(){return frame}}
}

test('multisampling uses a supported color/depth intersection and caps large frames',()=>{
  const color=Int32Array.of(8,2,4),depth=Int32Array.of(4,2)
  assert.equal(sharedSamples(color,depth,1800000),4)
  assert.equal(sharedSamples(color,depth,1800001),2)
  assert.equal(sharedSamples(color,Int32Array.of(2),100),2)
  assert.equal(sharedSamples(color,Int32Array.of(16),100),0)
})

test('full-resolution color and depth and quarter-size bloom are reused and released when bypassed',()=>{
  const d=device(),o=d.optics
  assert.equal(o.begin(641,359,false),false)
  assert.equal(d.live.size,0)
  assert.equal(o.begin(641,359,true),true)
  assert.deepEqual(d.textures,[[2,641,359],[3,641,359],[2,161,90],[2,161,90]])
  assert.deepEqual(d.samples,[4,4])
  const first=[...d.live],frame=d.frame
  assert.equal(o.begin(641,359,true),true)
  assert.equal(d.frame,frame)
  assert.deepEqual([...d.live],first)
  assert.equal(o.begin(720,405,true),true)
  assert.ok(first.every(item=>!d.live.has(item)))
  assert.equal(o.begin(720,405,false),false)
  assert.equal(d.frame,null)
  assert.equal(d.live.size,0)
  assert.equal(o.begin(720,405,false),false)
  assert.equal(o.begin(720,405,true),true)
})

test('incomplete multisample target releases partial resources and falls back to textures',()=>{
  const d=device(attachments=>attachments.every(a=>a.kind==='Texture'))
  assert.equal(d.optics.begin(640,480,true),true)
  assert.ok(d.samples.length>0)
  assert.equal([...d.live].filter(a=>a.kind==='Renderbuffer').length,0)
  assert.equal(d.frame,d.optics.scene.frame)
  assert.equal(d.optics.begin(640,480,false),false)
  assert.equal(d.live.size,0)
})

test('an unsupported framebuffer falls back to the screen and retries after a smaller resize',()=>{
  const d=device(attachments=>attachments.every(a=>a.w<=1024))
  assert.equal(d.optics.begin(2048,1200,true),false)
  assert.equal(d.frame,null)
  assert.equal(d.live.size,0)
  const allocations=d.textures.length
  assert.equal(d.optics.begin(2048,1200,true),false)
  assert.equal(d.textures.length,allocations)
  assert.equal(d.optics.begin(640,360,true),true)
  assert.ok(d.live.size>0)
})
