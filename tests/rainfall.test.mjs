import test from 'node:test'
import assert from 'node:assert/strict'
import {Rainfall} from '../public/src/rainfall.js'
import {specs} from '../public/src/actors.js'
import {ID} from '../public/src/math.js'

const car=(speed=20,type='sport')=>({x:0,y:2,z:0,speed,type,lift:0,heading:0,w:null})
const wet={rain:1,night:.2,amber:0},eye=[0,4,0]
const plane={height:(x,z)=>2+x*.04+z*.08,nearest:()=>({s:{kind:2,width:8},d:1})}
const near=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<e,`${a} / ${b}`)
function harness(){
  const draws=[],uploads=[],state=[],shaders=[]
  const gl={TRIANGLES:4,useProgram(){},bindVertexArray(){},uniformMatrix4fv(){},uniform3f(){},
    uniform1i(){},uniform1f(){},uniform2f(){},uniform4f(){},
    uniform4fv(key,data,offset,length){uploads.push({key,data,offset,length});assert.ok(offset+length<=data.length)},
    drawArrays(...args){draws.push(args)}}
  for(const method of ['enable','disable','depthMask','blendFunc','activeTexture','bindTexture','bindFramebuffer','viewport'])
    gl[method]=()=>state.push(method)
  const u=new Proxy({},{get:(_,name)=>name})
  const rain=new Rainfall(gl,(g,v,f)=>{shaders.push([v,f]);return {p:1,u}})
  return {rain,draws,uploads,state,shaders}
}
test('fair weather skips all GPU work and storm quality levels batch into one draw each',()=>{
  const {rain,draws,uploads,state,shaders}=harness(),p=car(0)
  assert.equal(rain.draw(ID,ID,eye,p,1,{rain:0},2,plane),0)
  assert.equal(shaders.length,0)
  let previous=0
  for(const quality of [0,1,2]){
    const tris=rain.draw(ID,ID,eye,p,1,wet,quality,plane)
    assert.equal(tris*3,draws.at(-1)[2])
    assert.ok(tris>previous&&tris<=9400);previous=tris
  }
  assert.equal(draws.length,3);assert.equal(shaders.length,1)
  assert.deepEqual(uploads.map(v=>v.length),[49*4,81*4,121*4])
  assert.ok(state.length===0)
  rain.draw(ID,ID,[.05,4.5,.02],p,2,wet,2,plane)
  assert.equal(uploads.length,3)
})
test('surface samples stay world-locked as a camera crosses cells and follow road slope, decks and roofs',()=>{
  let calls=0
  const w={...plane,height(x,z){calls++;return plane.height(x,z)},
    hitBuilding:(x,z)=>x>8?{y:15,height:8}:null,
    viaducts:{nearestDeck:(x,z)=>z>8?{lift:5}:null}}
  const {rain}=harness()
  rain.updateSites(w,eye,7)
  const before=new Map()
  const visit=fn=>{
    for(let i=0;i<rain.side*rain.side;i++){
      const [x,y,z,code]=rain.sites.subarray(4*i,4*i+4)
      fn(x,y,z,code)
    }
  }
  visit((x,y,z,code)=>{
    before.set(x+','+z,y)
    const floor=plane.height(x,z)+(z>8?5:0)
    near(y,x>8?Math.max(23,floor):floor)
    assert.ok(code>=65536)
    assert.equal(code>=131072,x>8||z>8)
    if(x<7.5&&z<7.5){
      near(((code%256)-128)/90,.04,.006)
      near(((Math.floor(code/256)%256)-128)/90,.08,.006)
    }
  })
  calls=0
  assert.equal(rain.updateSites(w,[3,30,4],7),false)
  assert.equal(calls,0)
  assert.equal(rain.updateSites(w,[5.01,30,4],7),true)
  let same=0
  visit((x,y,z)=>{if(before.has(x+','+z)){same++;near(y,before.get(x+','+z))}})
  assert.equal(same,42);assert.ok(calls<=7*5)
})
test('grass and open air do not draw puddle rings and changing worlds refreshes the same view',()=>{
  const {rain}=harness()
  rain.updateSites({},eye,7);assert.equal(rain.sites[1],-12000)
  rain.updateSites({height:()=>1.1},eye,7)
  assert.ok(rain.sites[1]>1&&rain.sites[3]<65536)
  rain.updateSites({height:()=>1.2,wet:()=>true},eye,7)
  assert.ok(rain.sites[1]>1.1&&rain.sites[3]>=65536)
})
function drive(rain,p,hz,duration=1,w=plane){
  for(let n=0;n<=Math.round(hz*duration);n++){
    const time=n/hz
    p.z=-p.speed*time;p.y=w.height(p.x,p.z)+(p.lift||0)
    rain.tyreSpray(w,p,time)
  }
}
test('both wet tyre wakes originate on the actual axle, trail in world space and reverse with the car',()=>{
  for(const type of ['sport','m4','bus','bike'])for(const direction of [-1,1]){
    const {rain}=harness(),p=car(direction*20,type),spec=specs[type]
    drive(rain,p,50,.04)
    assert.equal(rain.count,2)
    for(let i=0;i<2;i++){
      const [x,y,z,time]=rain.source.subarray(i*4,i*4+4)
      near(x,(i?1:-1)*(spec.rearTrack||spec.track)*.5)
      near(z,spec.axleRear-direction*20*time)
      near(y,plane.height(x,z)+.045)
      assert.ok(Math.sign(rain.flow[i*4+2])===direction)
    }
    const previous=rain.source.slice(0,8)
    p.heading=Math.PI*.25;p.z-=.1
    rain.tyreSpray(plane,p,.05)
    assert.deepEqual(previous,rain.source.slice(0,8))
  }
})
test('wheel spray is bounded and frame-rate independent, expires after parking and clears on a warp',()=>{
  for(const hz of [15,30,60,120]){
    const {rain}=harness(),p=car(42)
    drive(rain,p,hz,2)
    assert.equal(rain.count,32)
    const times=[]
    for(let i=0;i<rain.count;i+=2)times.push(rain.source[i*4+3])
    times.sort((a,b)=>a-b)
    for(let i=1;i<times.length;i++)near(times[i]-times[i-1],.025)
    p.speed=0
    rain.tyreSpray(plane,p,2.04);assert.ok(rain.count>0)
    rain.tyreSpray(plane,p,2.65);assert.equal(rain.count,0)
  }
  const {rain}=harness(),p=car()
  drive(rain,p,50,.32)
  assert.ok(rain.count>0)
  p.x+=100;rain.tyreSpray(plane,p,.34);assert.equal(rain.count,0)
  for(const other of [{...car(),walking:true},{...car(),flight:{}},{...car(),fall:{}},car(1),car(30,'helicopter')]){
    drive(rain,other,50,.5);assert.equal(rain.count,0)
  }
})
