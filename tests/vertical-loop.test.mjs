import test from 'node:test'
import assert from 'node:assert/strict'
import {Camera,Driver} from '../public/src/driver.js'
import {specs,vehicleFrame} from '../public/src/actors.js'
import {enterLoop,loop,loopPoint,loopStart,rideLoop} from '../public/src/loop.js'
import {canLoop} from '../public/src/fleet.js'
import {world} from './fixture.mjs'

const length=2*Math.PI*loop.radius,coast={forward:0,turn:0,brake:false,footBrake:false}
const flat={height:()=>48,streetAt:()=>({s:{width:12},d:0}),blocked:()=>'',hitBuilding:()=>null}
const approx=(a,b,eps=.001)=>assert.ok(Math.abs(a-b)<eps,`${a} versus ${b}`)
function car(type='sport',w=flat){
  const p=new Driver(w,null)
  p.type=type;p.teleport(loopStart)
  return p
}

test('the track deck and both aprons join continuously above Hwasun terrain',()=>{
  for(const across of [-loop.width/2,0,loop.width/2]){
    for(const d of [-loop.apron,0,length,length+loop.apron]){
      const a=loopPoint(world,d-.001,across),b=loopPoint(world,d+.001,across)
      assert.ok(Math.hypot(...a.map((n,i)=>n-b[i]))<.0021)
      if(d===-loop.apron||d===length+loop.apron){
        const [x,y,z]=loopPoint(world,d,across)
        approx(y,world.height(x,z)+.035)
      }
    }
  }
  const top=loopPoint(world,length/2),bottom=loopPoint(world,0)
  approx(top[1]-bottom[1],2*loop.radius)
  approx(loopPoint(world,length/2,0,.45)[1]-top[1],.45)
  approx(bottom[1]-loopPoint(world,0,0,.45)[1],.45)
  assert.ok(loop.exitZ-loop.z>loop.width)
})

test('all eligible vehicle chassis traverse a vertical 360 and resume free driving in the exit lane',()=>{
  for(const [index,type] of Object.keys(specs).filter(canLoop).entries()){
    const p=car(type),spec=specs[type],hz=[15,60,120][index%3],dt=1/hz
    p.speed=22
    let entered=false,crest=false,maxTilt=0,last=0,exit=false,maxTyreGap=0
    for(let i=0;i<hz*12;i++){
      p.update({...coast,forward:1},dt,p.heading)
      if(!p.flight){if(entered){exit=true;break}continue}
      const d=p.flight.ride.distance
      entered=true
      assert.equal(p.flight.mode,'loop');assert.equal(p.type,type)
      assert.ok(p.flight.ride.progress>=last)
      last=p.flight.ride.progress
      const m=vehicleFrame(flat,p)
      if(m[5]<-.95&&p.y>flat.height()+25)crest=true
      maxTilt=Math.max(maxTilt,Math.abs(m[9]))
      if(d>6&&d<length-6)for(const u of [-spec.track/2,spec.track/2]){
        for(const v of [-spec.axleFront,spec.axleRear]){
          const x=m[12]+m[0]*u+m[8]*v,y=m[13]+m[1]*u+m[9]*v
          const radius=Math.hypot(x-loop.x,y-(flat.height()+.035+loop.radius))
          maxTyreGap=Math.max(maxTyreGap,Math.abs(loop.radius-radius))
        }
      }
    }
    assert.ok(entered&&crest&&maxTilt>.98&&exit,type)
    assert.ok(maxTyreGap<.12,type+' wheel gap '+maxTyreGap)
    assert.equal(last,1);assert.ok(p.speed>10);assert.equal(p.fall,null)
    approx(p.z,loop.exitZ);approx(p.y,flat.height())
    const previous=p.x
    p.update({...coast,forward:1},dt,p.heading)
    assert.ok(p.x<previous&&p.flight===null)
  }
})

test('slow, unpowered entries cannot complete a lap and can roll back through the mouth',()=>{
  for(const speed of [25/3.6,10]){
    const p=car('sedan',world),spec=specs.sedan
    p.teleport({...loopStart,x:loop.x+1,patrol:true})
    p.speed=speed;assert.ok(enterLoop(p,spec))
    let progress=0,rolledBack=false
    for(let i=0;i<60*12&&p.flight;i++){
      progress=Math.max(progress,p.flight.ride.progress)
      if(p.speed< -1&&p.flight.ride.distance<0)rolledBack=true
      p.update(rolledBack?{...coast,forward:-1}:coast,1/60,p.heading)
    }
    assert.ok(rolledBack&&!p.flight&&p.patrol)
    assert.ok(progress<.2&&p.speed<0);approx(p.z,loop.z)
  }
})
test('K5 needs throttle, can brake or boost, and can steer across the loop without auto-centering',()=>{
  function attempt(turn,command){
    const p=car('sport',world)
    for(let i=0;i<600&&!p.flight;i++)p.update({...coast,forward:1},1/60,p.heading)
    assert.ok(p.flight,'enter from rest')
    for(let i=0;i<420&&p.flight;i++)p.update({...coast,...command,turn:i<18?turn:0},1/60,p.heading)
    return p
  }
  const left=attempt(-.15,{forward:1}),right=attempt(.15,{forward:1})
  assert.ok(left.z>loop.exitZ+.5&&right.z<loop.exitZ-.5)
  assert.ok(!left.fall&&!right.fall)
  const brake=attempt(0,{footBrake:true}),released=attempt(0,{})
  assert.ok(brake.flight&&brake.speed===0&&brake.flight.ride.progress<.5)
  assert.ok(released.fall?.loop&&released.fall.vy>0)
  const boost=attempt(0,{forward:1,sprint:true})
  assert.ok(!boost.flight&&!boost.fall&&boost.boost<1&&boost.speed>left.speed)
})

test('adjacent, reverse, elevated and cross-track traffic stay out of the loop',()=>{
  const p=car('roadster'),spot={...loopStart,x:loop.x+3}
  for(const change of [{z:loop.z+loop.width/2},{z:loop.exitZ},{heading:0},{heading:Math.PI/2},{lift:6}]){
    p.teleport({...spot,...change});p.speed=19
    assert.equal(enterLoop(p,specs[p.type]),false)
  }
  p.teleport(spot);p.speed=-11;assert.equal(enterLoop(p,specs[p.type]),false)
  p.speed=10;assert.ok(enterLoop(p,specs[p.type]))
  p.teleport(loopStart);assert.equal(p.flight,null);assert.equal(p.pitch,0)
})

test('inverted cockpit and bonnet cameras stay attached and the side camera keeps the horizon level',()=>{
  const p=car('m4',world),spec=specs.m4
  p.teleport({...loopStart,x:loop.x+2});p.speed=36
  assert.ok(enterLoop(p,spec))
  for(let i=0;i<600&&p.flight?.ride.progress<.495;i++)rideLoop(p,coast,1/120,spec)
  assert.ok(p.flight?.ride.progress>=.495)
  for(const mode of [0,1,2,3]){
    const c=new Camera(world,p);c.mode=mode;c.update(p,1/60,.5)
    assert.ok([...c.eye,...c.target,c.fov].every(Number.isFinite))
    if(mode<2){assert.equal(c.viewUp,null);assert.ok(c.eye[2]>p.z+15)}
    else {assert.ok(c.viewUp[1]<-.98);assert.ok(Math.abs(c.eye[1]-p.y)<2)}
  }
})
