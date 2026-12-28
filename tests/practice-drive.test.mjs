import assert from 'node:assert/strict'
import test from 'node:test'
import {world} from './fixture.mjs'
import {Driver} from '../public/src/driver.js'
import {Journey} from '../public/src/journey.js'
import {busPath} from '../public/src/traffic.js'
import {practiceLanes,practiceStart,circuit,circuitLength,skidpad,driftStart} from '../public/src/practice.js'
import {clamp,wrap} from '../public/src/math.js'

const dt=1/30

// Aim a few metres ahead of the car and brake before turns. Each update
// changes only normal driving controls. The simulation supplies the next pose.
function follow(driver,points,speed,onFrame){
  const path=[points[0]]
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[a,b]=points[i],n=Math.ceil(Math.hypot(a-x,b-z)/1.5)
    for(let j=1;j<=n;j++)path.push([x+(a-x)*j/n,z+(b-z)*j/n])
  }
  const dist=p=>Math.hypot(p[0]-driver.x,p[1]-driver.z)
  let index=0,peak=0,brakes=0
  for(let i=0;i<6000;i++){
    while(index+1<path.length&&dist(path[index+1])<=dist(path[index]))index++
    if(index>=path.length-2)return {peak,brakes}
    const target=path[Math.min(index+4,path.length-1)],future=path[Math.min(index+12,path.length-1)]
    const heading=p=>Math.atan2(p[0]-driver.x,driver.z-p[1])
    const angle=wrap(heading(target)-driver.heading),curve=Math.abs(wrap(heading(future)-heading(target)))
    const targetSpeed=clamp(speed/(1+curve*2),4,speed)
    const turn=clamp(Math.atan(5.6*Math.sin(angle)/Math.max(2,dist(target)))*(1+driver.speed*.058)/.58,-1,1)
    const footBrake=driver.speed>targetSpeed+.7
    if(footBrake)brakes++
    driver.update({forward:driver.speed<targetSpeed?1:0,turn,footBrake},dt,driver.heading)
    peak=Math.max(peak,driver.lift)
    onFrame(driver)
    assert.ok(dist(path[index])<4.6,'left the course at '+[driver.x,driver.z])
  }
  assert.fail('stalled at '+[driver.x,driver.z]+' near '+path[index])
}

test('a car can drive an entire timed lap through the mission checkpoints in order',()=>{
  const driver=new Driver(world,null),passed=[]
  const paths=world.data.lines.map(line=>busPath(world,line))
  const j=new Journey(world,driver,{paths},event=>{if(event==='waypoint')passed.push(j.step)})
  j.start('practice')
  const start=circuit.findIndex(([x,z])=>x===practiceStart.x&&z===practiceStart.z)
  const lap=[...circuit.slice(start),...circuit.slice(1,start+1),[practiceStart.x+16,practiceStart.z]]
  const {brakes}=follow(driver,lap,16,car=>{
    assert.ok(world.isPracticePavement(car.x,car.z,car.lift))
    j.update(dt)
  })
  assert.ok(j.result,'the final checkpoint must complete the mission')
  assert.deepEqual(passed,Array.from({length:j.result.mission.targets.length-1},(_,i)=>i+1))
  assert.equal(j.result.mission.id,'practice')
  assert.ok(j.result.time<=j.result.mission.goal)
  assert.ok(driver.odometer>circuitLength*.98&&brakes>0)
  assert.equal(driver.damage.length,0)
})

test('a car can turn off Ssangchung-ro, take the farm entrance and cross to the circuit',()=>{
  const driver=new Driver(world,null),lane=id=>practiceLanes.find(v=>v.id===id).points
  const path=[[-18,775.64],[-6,775.77],[-3.2,776.7],[-1.4,778.6],[-.6,781.5],
    ...lane('access').slice(1),...lane('bridge').slice(1),...lane('entry').slice(1),[practiceStart.x,practiceStart.z]]
  driver.teleport({x:path[0][0],z:path[0][1],heading:Math.PI/2})
  const {peak}=follow(driver,path,8,car=>{
    if(car.z>=782)assert.ok(world.isPracticePavement(car.x,car.z,car.lift))
  })
  assert.ok(peak>7.4&&peak<7.8)
  assert.ok(driver.lift<.05)
  assert.equal(driver.damage.length,0)
})

test('a standing start on the marked skidpad supports a full donut and a controlled stop',()=>{
  const driver=new Driver(world,null)
  driver.teleport({x:skidpad.x-18,z:skidpad.z-10,heading:Math.PI/2})
  for(let i=0;i<3/dt&&driver.speed<9;i++)driver.update({turn:0,forward:1},dt,driver.heading)
  assert.ok(driver.speed>=9)
  const heading=driver.heading
  for(let i=0;i<6/dt;i++){
    driver.update({turn:1,forward:1,brake:true},dt,driver.heading)
    assert.ok(Math.hypot(driver.x-skidpad.x,driver.z-skidpad.z)<skidpad.radius-1)
    assert.ok(world.isPracticePavement(driver.x,driver.z))
  }
  assert.ok(driver.drifting&&driver.heading-heading>Math.PI*2)
  for(let i=0;i<3/dt;i++)driver.update({turn:0,forward:0,footBrake:true},dt,driver.heading)
  assert.equal(driver.drifting,false)
  assert.equal(driver.speed,0)
  assert.equal(driver.damage.length,0)
})

test('a bike starting at the drift map marker can slide around the real pad in both directions',()=>{
  for(const turn of [-1,1]){
    const p=new Driver(world,null)
    p.type='bike';p.teleport(driftStart)
    for(let i=0;i<90&&p.speed<9;i++)p.update({turn:0,forward:1},dt,0)
    for(let i=0;i<140;i++){
      p.update({turn,forward:1,brake:true},dt,p.heading)
      assert.ok(world.isPracticePavement(p.x,p.z,p.lift))
      assert.ok(Math.hypot(p.x-skidpad.x,p.z-skidpad.z)<skidpad.radius)
    }
    assert.ok(p.drifting&&p.driftDistance>40&&turn*p.heading>Math.PI*2)
    for(let i=0;i<90;i++)p.update({turn:0,forward:0,footBrake:true},dt,p.heading)
    assert.equal(p.speed,0)
    assert.equal(p.damage.length,0)
  }
})
