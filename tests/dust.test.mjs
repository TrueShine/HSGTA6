import test from 'node:test'
import assert from 'node:assert/strict'
import {TyreDust} from '../public/src/dust.js'
import {Driver} from '../public/src/driver.js'
import {specs} from '../public/src/actors.js'
import {coursePoint,circuitLength,driftStart} from '../public/src/practice.js'
import {world} from './fixture.mjs'

const field={height:(x,z)=>17+x*.05+z*.13,streetAt:()=>null,blocked:()=>''}
const car=(speed=20,type='m4')=>({speed,type,heading:0,x:0,z:0,lift:0,skid:0,lateral:0})
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' vs '+b)
const drive=(dust,p,w=field,hz=60,duration=1)=>{
  for(let i=0;i<=hz*duration;i++){
    p.z=-p.speed*i/hz
    dust.update(w,p,i/hz)
  }
}

test('all cars, trucks and buses emit from their own rear contact patches on a slope',()=>{
  for(const [type,s] of Object.entries(specs)){
    const dust=new TyreDust(),p=car(20,type)
    drive(dust,p,field,50,.02)
    assert.equal(dust.count,2,type)
    for(const i of [0,4]){
      const [x,y,z]=dust.origin.subarray(i,i+3)
      close(x,(i?1:-1)*(s.rearTrack||s.track)*.5)
      close(z,s.axleRear-.4)
      close(y,field.height(x,z)+.045)
      assert.ok(dust.flow[i+1]>0)
      assert.ok(i?dust.flow[i]>0:dust.flow[i]<0)
    }
  }
})

test('only the wheel on the dirt shoulder throws dust and reversing flips the spray',()=>{
  const w={...field,streetAt:({x})=>({s:{width:6},d:Math.abs(x)})}
  const dust=new TyreDust(),p=car(-10)
  p.x=3.4
  drive(dust,p,w,50,.2)
  assert.equal(dust.count,5)
  for(let i=0;i<dust.count;i++){
    assert.ok(dust.origin[4*i]>4)
    assert.ok(dust.flow[4*i+1]<0)
  }
})

test('slow, parked and on-foot movement, pavement, bridges and the drift pad have no dust',()=>{
  for(const p of [car(0),car(1.5),{...car(),walking:true},{...car(),lift:7.6}]){
    const dust=new TyreDust()
    drive(dust,p)
    assert.equal(dust.count,0)
  }
  const p=car(),dust=new TyreDust()
  drive(dust,p,{...field,streetAt:()=>({d:1,s:{width:6}})})
  drive(dust,p,{...field,isPracticePavement:()=>true})
  assert.equal(dust.count,0)
  for(let i=0;i<2*circuitLength;i++){
    Object.assign(p,coursePoint(i*.5))
    dust.update(world,p,2+i/40)
    assert.equal(dust.count,0)
  }
})

test('on leaving the real skidpad, dust starts behind the car and settles on stopping',()=>{
  const p=new Driver(world,null),dust=new TyreDust()
  p.type='m4';p.teleport(driftStart)
  for(let i=0;i<280;i++){
    p.update({forward:1,turn:0},1/60,0)
    dust.update(world,p,i/60)
    if(i<240)assert.equal(dust.count,0)
  }
  assert.ok(p.offroad&&dust.count>0)
  for(let i=0;i<dust.count;i++)
    assert.ok(!world.isPracticePavement(dust.origin[4*i],dust.origin[4*i+2]))
  p.speed=0;dust.update(world,p,4.7)
  assert.ok(dust.count>0)
  dust.update(world,p,6)
  assert.equal(dust.count,0)
})

test('velocity and slip add dust, frame rate does not change spacing and warping clears it',()=>{
  const amount=(speed,skid=0)=>{
    const dust=new TyreDust()
    drive(dust,{...car(speed),skid})
    return dust.flow[2]
  }
  assert.ok(amount(30)>amount(10))
  assert.ok(amount(12,1)>amount(12))
  for(const hz of [15,30,60,120]){
    const p=car(48.6),dust=new TyreDust()
    drive(dust,p,field,hz,3)
    assert.equal(dust.count,96)
    const positions=[]
    for(let i=0;i<dust.count;i+=2)positions.push(dust.origin[i*4+2])
    positions.sort((a,b)=>a-b)
    for(let i=1;i<positions.length;i++)close(positions[i]-positions[i-1],48.6*.0095)
    p.x+=230
    dust.update(field,p,3.01,true)
    assert.equal(dust.count,0)
    assert.equal(dust.draw([],[],3.01,{},1),0)
  }
})

test('both quality settings batch the airborne trail in one draw, with no idle uploads',()=>{
  const draws=[],uploads=[]
  const gl={useProgram(){},uniformMatrix4fv(){},uniform3f(){},uniform1i(){},uniform1f(){},bindVertexArray(){},
    uniform4fv(key,buffer,start,len){uploads.push(len);assert.ok(len<=buffer.length)},
    drawArrays(mode,start,n){draws.push(n)}}
  const dust=new TyreDust(gl,()=>({p:{},u:{}}))
  assert.equal(dust.draw([],[],0,{},1),0)
  drive(dust,car(35))
  const n=dust.count
  assert.equal(dust.draw([],[],1,{},1),n*8)
  assert.equal(dust.draw([],[],1,{},0),n*2)
  assert.equal(dust.draw([],[],3,{},1),0)
  assert.deepEqual(draws,[n*24,n*6])
  assert.deepEqual(uploads,[n*4,n*4,n*4,n*4])
})
