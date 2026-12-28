import test from 'node:test'
import assert from 'node:assert/strict'
import {Thrusters} from '../public/src/thrusters.js'
import {ID,pose} from '../public/src/math.js'

const light={night:0,amber:0}
const player=()=>({type:'roadster',x:10,y:16,z:20,heading:0,pitch:0,roll:0,speed:18,
  throttle:1,boosting:false,flight:{time:.5,thrust:.8,height:6,vy:1,mode:'stunt'}})
const close=(actual,expected,tol=.00001)=>assert.ok(Math.abs(actual-expected)<tol,`${actual} vs ${expected}`)
const worldPoint=(m,x,y,z)=>[0,1,2].map(axis=>m[12+axis]+m[axis]*x+m[axis+4]*y+m[axis+8]*z)
function harness(){
  const draws=[],uploads=[],programs=[]
  const gl={useProgram(){},uniformMatrix4fv(){},uniform3f(){},uniform1i(){},uniform1f(){},bindVertexArray(){},
    uniform4fv(key,buffer,offset,length){
      assert.equal(offset,0)
      assert.ok(length<=buffer.length)
      uploads.push(length)
    },
    drawArrays(mode,first,vertices){assert.equal(first,0);draws.push(vertices)}}
  const effect=new Thrusters(gl,(_,vert,frag)=>{programs.push([vert,frag]);return {p:{},u:{}}})
  return {effect,draws,uploads,programs}
}

test('the four belly nozzles and twin aft banks emit from the rotating vehicle mesh',()=>{
  const {effect}=harness(),p=player()
  const m=pose(p.x,p.y,p.z,-.63,.19,Math.PI)
  effect.update(p,m,.5)
  assert.equal(effect.jets,8)
  const centres=[[-.68,.152,-1.96],[.68,.152,-1.96],[-.68,.152,1.99],[.68,.152,1.99],
    [-.73,.40,2.29],[-.515,.40,2.31],[.515,.40,2.31],[.73,.40,2.29]]
  for(const [j,local] of centres.entries()){
    const xyz=worldPoint(m,...local)
    xyz.forEach((value,k)=>close(effect.source[j*4+k],value))
    assert.ok(effect.flow[j*4+3]>0)
    if(j<4)assert.ok(effect.flow[j*4+1]>0,'inverted bellies discharge upwards')
    else assert.ok(effect.flow[j*4]*m[8]+effect.flow[j*4+1]*m[9]+effect.flow[j*4+2]*m[10]>1)
  }
})

test('launch wash spreads out along the deck and touchdown clouds fade after cutting thrust',()=>{
  const {effect}=harness(),p=player()
  p.y=8.12;p.flight.height=.12;p.throttle=0
  effect.update(p,pose(p.x,p.y,p.z),0)
  assert.equal(effect.jets,4)
  for(let j=0;j<4;j++)close(effect.source[j*4+1]+effect.flow[j*4+1],8)
  assert.equal(effect.count,1)
  close(effect.source[8*4+1],8.12)
  assert.ok(effect.flow[8*4]<0&&effect.flow[8*4+3]<0)
  p.flight=null;p.y=8
  effect.update(p,null,.02)
  assert.equal(effect.jets,0)
  assert.equal(effect.count,5)
  for(let i=9;i<13;i++)close(effect.source[i*4+1],8.12)
  effect.update(p,null,.71)
  assert.equal(effect.draw(ID,ID,.71,light,1),0)
})

test('road boost is confined to the aft bank, other cars and the sealed ramp remain quiet',()=>{
  const {effect,programs}=harness(),p=player()
  p.flight=null
  effect.update(p,null,0)
  assert.equal(effect.draw(ID,ID,0,light,1),0)
  assert.equal(programs.length,0)
  p.boosting=true
  effect.update(p,null,.1)
  assert.equal(effect.jets,4)
  for(let i=0;i<4;i++){
    close(effect.source[i*4+1],p.y+.4)
    assert.ok(effect.flow[i*4+2]>2)
  }
  p.flight={mode:'ramp'};effect.update(p,null,.12)
  assert.equal(effect.draw(ID,ID,.12,light,1),0)
  p.flight=null;p.boosting=false;effect.update(p,null,.2)
  assert.equal(effect.count,0,'no touchdown burst after exiting the wall sequence')
  p.type='sport';p.boosting=true
  effect.update(p,null,.25)
  assert.equal(effect.draw(ID,ID,.25,light,1),0)
})

test('hood view, warp and boarding honour the same World coordinates and puff lifetime',()=>{
  const {effect}=harness(),p=player()
  p.roll=.64;p.pitch=.42;p.heading=.73
  effect.update(p,null,.1)
  const m=pose(p.x,p.y+.56,p.z,p.heading,p.pitch,p.roll)
  for(let i=0;i<3;i++)m[12+i]-=m[4+i]*.56
  const contact=worldPoint(m,-.68,.152,-1.96)
  contact.forEach((n,i)=>close(effect.source[i],n))
  const original=effect.source.slice(32,36)
  p.x+=1.2
  effect.update(p,null,.12)
  assert.deepEqual(effect.source.slice(32,36),original)
  effect.update(p,null,.13,true)
  assert.equal(effect.draw(ID,ID,.13,light,1),0)
  effect.update(p,null,.14)
  assert.ok(effect.jets>0)
  p.walking=true;effect.update(p,null,.15)
  assert.equal(effect.draw(ID,ID,.15,light,1),0)
})

test('steady flight reuses bounded GPU uniforms and draws one batch at either quality level',()=>{
  const {effect,draws,uploads,programs}=harness(),p=player()
  for(let n=0;n<1200;n++){
    p.z-=p.speed/60
    effect.update(p,null,n/60)
  }
  assert.equal(effect.count,48)
  assert.equal(effect.draw(ID,ID,20,light,1),112)
  assert.equal(effect.draw(ID,ID,20,light,0),64)
  assert.deepEqual(draws,[56*6,32*6])
  assert.deepEqual(uploads,[56*4,56*4,56*4,56*4])
  assert.equal(programs.length,1)
})
