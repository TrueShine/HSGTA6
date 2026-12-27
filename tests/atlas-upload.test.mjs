import test from 'node:test'
import assert from 'node:assert/strict'
import {Atlas} from '../public/src/atlas.js'
import {Renderer} from '../public/src/renderer.js'

function setup(t){
  const draws=[],uploads=[],calls=[]
  const canvas=()=>({width:0,height:0,getContext:()=>({
    fillRect(){},fillText(){},drawImage(source,...rect){draws.push(rect)}
  })})
  t.mock.method(globalThis,'document',()=>({createElement:canvas}),{getter:true})
  const atlas=new Atlas()
  const gl={activeTexture(){},bindTexture(){},generateMipmap(){calls.push('mips')},
    texSubImage2D(target,level,x,y,w,h,type,format,source){uploads.push([x,y,w,h]);assert.notEqual(source,atlas.canvas)}}
  const receiver={gl,atlas,version:-1,texture(){calls.push('initial')}}
  const sync=()=>Renderer.prototype.syncAtlas.call(receiver)
  const add=i=>atlas.slot('화순 '+i,'#113355','#ffffff')
  return {atlas,draws,uploads,calls,sync,add}
}

// Node has no document. A configurable getter lets the test runner restore the
// local stub independently for each test.
Object.defineProperty(globalThis,'document',{configurable:true,get:()=>undefined})
test('initial upload is reused when the same signs are requested',t=>{
  const {sync,add,calls,draws,uploads}=setup(t)
  add(0);sync();add(0);sync();sync()
  assert.deepEqual(calls,['initial'])
  assert.deepEqual(draws,[])
  assert.deepEqual(uploads,[])
})
test('new slots spanning a row boundary only upload their own texels and regenerate mips once',t=>{
  const {sync,add,calls,draws,uploads}=setup(t)
  for(let i=0;i<19;i++)add(i)
  sync()
  for(let i=19;i<23;i++)add(i)
  sync();sync()
  assert.deepEqual(uploads,[[3040,0,160,40],[0,40,480,40]])
  assert.deepEqual(draws,uploads.map(([x,y,w,h])=>[x,y,w,h,0,0,w,h]))
  assert.deepEqual(calls,['initial','mips'])
})
test('consecutive complete rows form one upload between two partial rows',t=>{
  const {sync,add,uploads}=setup(t)
  for(let i=0;i<18;i++)add(i)
  sync()
  for(let i=18;i<63;i++)add(i)
  sync()
  assert.deepEqual(uploads,[[2880,0,320,40],[0,40,3200,80],[0,120,480,40]])
})
