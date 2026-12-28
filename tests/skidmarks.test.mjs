import test from 'node:test'
import assert from 'node:assert/strict'
import {Skidmarks} from '../public/src/skidmarks.js'
import {specs} from '../public/src/actors.js'
import {world} from './fixture.mjs'
import {practiceBridge as bridge} from '../public/src/practice-bridge.js'

function harness(quality=()=>true){
  const gl={allocations:[],uploads:[],draws:[],
    createVertexArray:()=>({}),createBuffer:()=>({}),enableVertexAttribArray(){},bindVertexArray(){},
    vertexAttribPointer(){},bindBuffer(){},useProgram(){},uniformMatrix4fv(){},uniform1f(){},uniform3f(){},uniform4fv(){},
    drawArrays(mode,first,count){this.draws.push(count)},
    bufferData(target,bytes){this.allocations.push(bytes)},
    bufferSubData(target,offset,data){this.uploads.push({offset,data:data.slice()})}}
  return {gl,marks:new Skidmarks(gl,()=>({p:{},u:{}}),quality)}
}
const pavement={height:(x,z)=>15+x*.08+z*.05}
const driver=()=>({type:'sport',x:0,z:0,heading:0,lift:0,drifting:true,skid:.8})

test('a motorcycle paints one rear tyre and emits smoke at its centre as it turns',()=>{
  const {marks,gl}=harness(),p={...driver(),type:'bike',speed:14,x:13,z:8,heading:Math.PI/2}
  marks.update(pavement,p,0)
  p.x++;marks.update(pavement,p,.08)
  const {data}=gl.uploads[0]
  assert.equal(data.length,6*6)
  assert.ok(Math.abs(data[0]-(13-specs.bike.axleRear))<1e-5)
  assert.ok(Math.abs(data[2]+.093-8)<1e-5&&Math.abs(data[8]-.093-8)<1e-5)
  assert.equal(marks.puffSlots,1)
  assert.ok(Math.abs(marks.puffs[0]-(14-specs.bike.axleRear))<1e-5)
  assert.equal(marks.puffs[2],8)
  assert.equal(marks.draw([],1),2)
  assert.equal(marks.drawSmoke([],[],.2,0),2)
})

test('paired tread ribbons follow the rear axle and sample sloping ground at each edge',()=>{
  const {gl,marks}=harness(),p=driver(),spec=specs.sport
  marks.update(pavement,p,0)
  assert.equal(gl.allocations.length,0)
  p.z=-1
  marks.update(pavement,p,.06)
  const {data}=gl.uploads[0]
  const mid=(i,j)=>(data[i*6]+data[j*6])/2
  assert.ok(Math.abs(mid(0,1)+spec.track/2)<.0001)
  assert.ok(Math.abs(mid(6,7)-spec.track/2)<.0001)
  assert.ok(Math.abs(data[2]-spec.axleRear)<.0001)
  assert.ok(Math.abs(data[14]-(spec.axleRear-1))<.0001)
  for(let i=0;i<data.length;i+=6)
    assert.ok(Math.abs(data[i+1]-pavement.height(data[i],data[i+2])-.065)<.00001)
  assert.ok(data[11]>.5&&data[11]<.66)
  assert.equal(marks.draw([],1),4)
  assert.deepEqual(gl.draws,[12])
  assert.equal(marks.draw([],25),0)
})

test('the same practice crossing retains separate trails on the deck and the public road below',()=>{
  for(const lift of [0,7.6]){
    const {marks,gl}=harness(),p={...driver(),x:bridge.x,z:860,lift}
    marks.update(world,p,0);p.z--;marks.update(world,p,.06)
    const {data}=gl.uploads[0]
    for(let i=0;i<data.length;i+=6){
      const y=data[i+1]-world.height(data[i],data[i+2])
      assert.ok(lift?y>7.3&&y<7.95:Math.abs(y-.065)<.001)
    }
  }
})

test('no segment bridges a release, teleport, long frame gap or vehicle change',()=>{
  const {gl,marks}=harness(),p=driver()
  marks.update(pavement,p,0);p.z--;marks.update(pavement,p,.05,true)
  p.z-=18;marks.update(pavement,p,.1)
  p.z--;marks.update(pavement,p,.5)
  p.z--;p.type='bus';marks.update(pavement,p,.55)
  p.drifting=false;marks.update(pavement,p,.60)
  p.z--;p.drifting=true;marks.update(pavement,p,.65)
  assert.equal(gl.uploads.length,0)
  p.z--;marks.update(pavement,p,.70)
  assert.equal(gl.uploads.length,1)
})

test('an extended drift reuses one bounded GPU buffer and draws both trails in one batch',()=>{
  const {gl,marks}=harness(),p=driver()
  for(let i=0;i<900;i++){p.z--;marks.update(pavement,p,i*.04)}
  assert.equal(gl.allocations.length,1)
  assert.ok(gl.uploads.length>800)
  for(const {offset,data} of gl.uploads)assert.ok(offset+data.byteLength<=gl.allocations[0])
  assert.ok(gl.uploads.filter(u=>u.offset===0).length>1)
  marks.draw([],36)
  assert.equal(gl.draws.length,1)
})

test('a paired car trail wraps safely after a single motorcycle ribbon',()=>{
  const {gl,marks}=harness(),p={...driver(),type:'bike'}
  const step=i=>{p.z-=.6;marks.update(pavement,p,i*.04)}
  step(0);step(1)
  p.type='sport';step(2)
  const ribbonBytes=gl.uploads[0].data.byteLength,bytes=gl.allocations[0]
  for(let i=0;i<bytes/ribbonBytes/2;i++)step(i+3)
  const last=gl.uploads.slice(-2)
  assert.equal(last[0].offset,bytes-ribbonBytes)
  assert.equal(last[1].offset,0)
  assert.ok(last.every(u=>u.data.byteLength===ribbonBytes))
  assert.ok(last[0].data[0]<p.x&&last[1].data[0]>p.x)
  assert.equal(gl.allocations.length,1)
})

test('fast, high-slip driving emits pale smoke from both tyre contacts in one bounded draw',()=>{
  let high=true
  const {marks,gl}=harness(()=>high),p={...driver(),speed:19,x:bridge.x,z:860,lift:7.6}
  marks.update(world,p,0);p.z--;marks.update(world,p,.1)
  assert.equal(marks.puffSlots,2)
  assert.ok(marks.puffs[0]<bridge.x&&marks.puffs[4]>bridge.x)
  for(const i of [0,4])assert.ok(marks.puffs[i+1]-world.height(marks.puffs[i],marks.puffs[i+2])>7)
  const view=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
  assert.equal(marks.drawSmoke(view,view,.3,0),4)
  assert.deepEqual(gl.draws,[12])
  assert.equal(marks.drawSmoke(view,view,1.3,0),0)
  for(let i=1;i<=40;i++){p.z-=.5;marks.update(pavement,p,.1+i*.1)}
  assert.ok(marks.puffSlots<=32)
  high=false;marks.update(pavement,p,4.2)
  assert.equal(marks.puffSlots,0)
  assert.equal(marks.drawSmoke(view,view,4.2,0),0)
})

test('smoke skips low speed or low slip, and relocation clears every airborne puff',()=>{
  const {marks}=harness(),p={...driver(),speed:6}
  for(let i=0;i<30;i++){
    p.z--;p.speed=i<15?6:18;p.skid=i<15?.9:.3
    marks.update(pavement,p,i*.04)
  }
  assert.equal(marks.puffSlots,0)
  p.skid=.9;p.z--;marks.update(pavement,p,1.21)
  assert.equal(marks.puffSlots,2)
  p.z=100;marks.update(pavement,p,1.25,true)
  assert.equal(marks.puffSlots,0)
})

test('a dirt slide creates neither asphalt streaks nor white rubber smoke',()=>{
  const {marks,gl}=harness(),p={...driver(),speed:17,offroad:true}
  for(let i=0;i<30;i++){p.z--;marks.update(pavement,p,i*.04)}
  assert.equal(marks.puffSlots,0)
  assert.equal(gl.uploads.length,0)
  p.offroad=false
  marks.update(pavement,p,1.25)
  p.z--;marks.update(pavement,p,1.33)
  assert.equal(marks.puffSlots,2)
  assert.equal(gl.uploads.length,1)
})
