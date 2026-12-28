import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver,Camera} from '../public/src/driver.js'
import {specs,vehicleFrame} from '../public/src/actors.js'
import {loop,loopPoint,enterLoop} from '../public/src/loop.js'
import {sweepLoopTrack} from '../public/src/loop-track.js'
import {world} from './fixture.mjs'

const length=2*Math.PI*loop.radius,coast={forward:0,turn:0,brake:false,footBrake:false}
const car=(x,z,heading,speed,type='sport')=>{
  const p=new Driver(world,null)
  p.type=type;p.teleport({x,z,heading,lift:0});p.speed=speed
  return p
}
const lane=dir=>dir>0?loop.z:loop.exitZ
const onApproach=(dir,speed,gap=7,type='sport')=>car(loop.x+dir*gap,lane(dir),dir*-Math.PI/2,speed,type)
const approx=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<e,`${a} vs ${b}`)

test('both approaches support a 360 under power, aligned tyre contacts and a continuous exit heading',()=>{
  for(const dir of [1,-1])for(const type of ['sport','roadster','bike','rexton'])for(const hz of [15,60]){
    const p=onApproach(dir,31,17,type),spec=specs[type],dt=1/hz
    let entered=false,crest=false,last=0,gap=0,cleared=false
    for(let i=0;i<hz*9;i++){
      p.update({...coast,forward:1},dt,p.heading)
      assert.equal(p.fall,null)
      if(!p.flight){if(entered){cleared=true;break}continue}
      const ride=p.flight.ride
      assert.equal(ride.reverse,dir<0);assert.equal(ride.fromWest,dir<0)
      assert.equal(ride.backing,false)
      assert.ok(ride.progress>=last);last=ride.progress;entered=true
      const frame=vehicleFrame(world,p)
      if(ride.distance>7&&ride.distance<length-7){
        for(const z of [-spec.axleFront,spec.axleRear])for(const x of [-spec.track/2,spec.track/2]){
          const dx=frame[12]+frame[0]*x+frame[8]*z-loop.x
          const dy=frame[13]+frame[1]*x+frame[9]*z-(world.height(loop.x,loop.z)+.035+loop.radius)
          gap=Math.max(gap,Math.abs(Math.hypot(dx,dy)-loop.radius))
        }
      }
      if(frame[5]<-.93){
        crest=true
        const camera=new Camera(world,p);camera.mode=2;camera.update(p,dt,1.5)
        assert.ok(camera.viewUp[1]<-.92)
      }
    }
    assert.ok(cleared&&crest&&gap<.12,`${type} direction ${dir}: ${gap}`)
    approx(last,1);approx(p.z,lane(-dir));approx(Math.sin(p.heading),-dir,.001)
    const before=p.x;p.update({...coast,forward:1},dt,p.heading)
    assert.ok((before-p.x)*dir>0&&p.flight===null)
  }
})

test('backing into either bank preserves chassis facing and permits braking and driving back out',()=>{
  for(const dir of [1,-1]){
    const p=onApproach(dir,-7,1.4)
    p.heading+=Math.PI
    assert.ok(enterLoop(p,specs.sport))
    assert.equal(p.flight.ride.backing,true);assert.equal(p.flight.ride.reverse,dir===1)
    assert.equal(p.flight.ride.fromWest,dir<0)
    const start=p.x
    for(let i=0;i<35;i++)p.update({...coast,forward:-1},1/60,p.heading)
    assert.ok((start-p.x)*dir>2.5);assert.ok(p.flight.ride.progress>.015)
    for(let i=0;i<120;i++)p.update({...coast,footBrake:true},1/60,p.heading)
    approx(p.speed,0)
    for(let i=0;i<450&&p.flight;i++)p.update({...coast,forward:1},1/60,p.heading)
    assert.equal(p.flight,null);assert.equal(p.fall,null)
    approx(p.z,lane(dir));approx(Math.sin(p.heading),dir,.001)
    assert.ok(p.speed>0&&(p.x-loop.x)*dir>loop.apron)
    for(let i=0;i<12;i++){
      p.update({...coast,forward:1},1/60,p.heading);assert.equal(p.flight,null)
    }
  }
})

test('a car losing grip in either direction reaches the lower road bed, then remains drivable',()=>{
  for(const dir of [1,-1])for(const hz of [15,30,60,120]){
    const p=onApproach(dir,25,6)
    const camera=new Camera(world,p)
    let lost=false,landed=false,airFrames=0,peak=0
    for(let i=0;i<hz*12;i++){
      p.update(coast,1/hz,p.heading)
      if(p.fall){
        lost=true;airFrames++
        assert.equal(p.fall.fromWest,dir<0)
        camera.update(p,1/hz,1.6)
        assert.ok(camera.eye[2]>loop.exitZ+20,'a fall stays in the same side view as the loop')
        assert.ok([...camera.eye,...camera.target].every(Number.isFinite))
      }
      peak=Math.max(peak,p.y-world.height(p.x,p.z))
      if(lost&&!p.fall){
        assert.equal(p.flight?.ride?.interrupted,true,'the ring intercepted the fall before the ground')
        assert.equal(p.flight.ride.fromWest,dir<0)
        assert.ok(p.flight.height>0&&p.flight.height<loop.radius)
        assert.ok(Math.abs(p.flight.ride.across)<loop.width/2)
        landed=true;break
      }
    }
    assert.ok(lost&&landed&&airFrames>hz*.25&&peak>19)
    const start=p.x
    for(let i=0;i<hz*2;i++)p.update({...coast,forward:1},1/hz,p.heading)
    assert.ok(Math.abs(start-p.x)>1&&p.speed>0,'controls resume after landing')
  }
})

test('kerb and beam contacts near the lane change settle without trapping a car in a fall',()=>{
  for(const dir of [1,-1])for(const hz of [15,60])for(const [speed,offset] of [[25.5,0],[28,-1.25],[28.5,-1.25],[25.25,1.25]]){
    const p=onApproach(dir,speed)
    p.z+=offset*dir
    let dropped=false,settled=false
    for(let i=0;i<hz*10;i++){
      p.update(coast,1/hz,p.heading)
      if(p.fall)dropped=true
      else if(dropped){
        if(p.flight)assert.ok(p.flight.ride.interrupted)
        else approx(p.y,world.height(p.x,p.z))
        settled=true;break
      }
    }
    assert.ok(dropped&&settled,'regains control after striking an edge')
  }
})

test('falls from above either lower bank or apron contact that lane at different frame rates',()=>{
  for(const hz of [15,120])for(const d of [-4,length+4,length*.11,length*.89]){
    const [x,y,z]=loopPoint(world,d)
    const p=car(x,z,-Math.PI/2,0)
    p.y=y+7;p.lift=p.y-world.height(x,z)
    p.fall={mode:'air',loop:true,time:0,waterY:0,vx:0,vy:-30,vz:0}
    for(let i=0;i<hz*2&&p.fall;i++)p.update(coast,1/hz,p.heading)
    assert.equal(p.flight?.ride?.interrupted,true)
    assert.ok(Math.abs(p.z-z)<.2)
    if(d>0&&d<length)assert.ok(p.flight.height>2,'lands on the curved bank')
  }
})

test('ground vehicles stop at the descending underside and can back away from it',()=>{
  for(const dir of [1,-1])for(const hz of [15,60]){
    const p=car(loop.x-dir*27,lane(dir),dir*Math.PI/2,36)
    for(let i=0;i<hz*3;i++){
      p.update({...coast,forward:1},1/hz,p.heading)
      assert.ok((loop.x-p.x)*dir>5.5,'never penetrates the underside')
      assert.equal(p.flight,null)
    }
    const at=p.x
    for(let i=0;i<hz*1.25;i++)p.update({...coast,forward:-1},1/hz,p.heading)
    assert.ok((at-p.x)*dir>1.5,'can reverse away from the physical underside')
  }
})

test('lateral approaches meet the lane edge while space under the higher arch remains clear',()=>{
  const spec=specs.sport
  for(const dir of [1,-1]){
    const z=lane(dir)
    for(const [distance,shouldHit] of [[5,true],[9,true],[12,false]]){
      const x=loop.x-dir*distance,p=car(x,z-12,Math.PI,18)
      const y=world.height(x,z)
      const hit=sweepLoopTrack(p,spec,{x,y,z:z-10},{x,y,z:z+10})
      assert.equal(!!hit,shouldHit)
      if(distance===9)assert.equal(hit.panel.road,false,'physical steel flange lies below the asphalt')
      for(let i=0;i<65;i++)p.update({...coast,forward:1},1/60,p.heading)
      assert.equal(p.flight,null)
      assert.equal(p.z<z-3,shouldHit)
    }
  }
})

test('swept contact catches the ceiling from below and above while adjacent falls clear the ribbon',()=>{
  const top=loopPoint(world,length/2),p=car(top[0],top[2],-Math.PI/2,0)
  const from={x:top[0],y:top[1]-5,z:top[2]},to={...from,y:top[1]+6}
  assert.ok(sweepLoopTrack(p,specs.sport,from,to).normal[1]<-.85,'inner ceiling')
  assert.ok(sweepLoopTrack(p,specs.sport,to,from).normal[1]>.85,'upper exterior')
  const clearZ=loop.exitZ+loop.width+specs.sport.width
  assert.equal(sweepLoopTrack(p,specs.sport,{...from,z:clearZ},{...to,z:clearZ}),null)
  const beside=car(loop.x,loop.z-13,0,0);beside.y+=12;beside.lift=12
  beside.fall={mode:'air',loop:true,time:0,waterY:0,vx:0,vz:0,vy:-10}
  for(let i=0;i<100&&beside.fall;i++)beside.update(coast,1/60,0)
  assert.equal(beside.fall,null);assert.equal(beside.flight,null);approx(beside.y,world.height(beside.x,beside.z))
})
