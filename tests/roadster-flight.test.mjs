import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {Driver,Camera} from '../public/src/driver.js'
import {specs} from '../public/src/actors.js'
import {Traffic} from '../public/src/traffic.js'
import {practiceStart,skidpad} from '../public/src/practice.js'
import {rocketBay,lineup,pad,ramp,nearRocketPad} from '../public/src/rocket-pad.js'
import {shows,enterShow,fireShow} from '../public/src/rocket-show.js'
import {toggleFlight} from '../public/src/flight.js'
import {distance,look,projection,multiply,screenPoint} from '../public/src/math.js'

const idle={forward:0,turn:0},gas={forward:1,turn:0}
function run(p,time,input=idle,hz=60){
  for(let n=0;n<Math.round(time*hz);n++)p.update(input,1/hz,p.heading)
}
function ready(at=rocketBay,events=[]){
  const p=new Driver(w,null,(name,text)=>events.push([name,text]))
  p.type='roadster';p.teleport(at)
  return p
}

test('white loaner beside the start can be boarded without a theft report or a duplicate',()=>{
  const t=new Traffic(w),p=new Driver(w,t)
  p.teleport(practiceStart)
  assert.ok(nearRocketPad(p)&&distance(p,rocketBay)<15)
  assert.equal(t.parked.filter(v=>v.type==='roadster').length,1)
  assert.ok(!p.hitAt(p.x,p.z,p.heading))
  assert.ok(w.isPracticePavement(rocketBay.x,rocketBay.z,0))
  assert.ok(distance(skidpad,{x:pad.x0,z:skidpad.z})>skidpad.radius)
  p.interact()
  assert.equal(p.walking,true)
  p.x=rocketBay.x;p.z=rocketBay.z-1.75;p.setHeight()
  p.pursuit={report(){assert.fail('loaner reported stolen')}}
  assert.equal(p.nearCar(),t.display)
  p.interact()
  assert.equal(p.walking,false)
  assert.equal(p.type,'roadster');assert.equal(p.color,rocketBay.color)
  assert.equal(t.userParked[0].type,'sport')
  t.parking(p)
  assert.ok(!t.parked.some(v=>v.type==='roadster'))
  assert.equal(p.hitAt(p.x,p.z,p.heading),'')
})

test('all three assisted runs finish in their own lane across frame rates',()=>{
  for(const hz of [30,60,120,144])for(const id of shows){
    const events=[],p=ready(rocketBay,events)
    enterShow(p,id);run(p,.2)
    assert.equal(p.demo.phase,'ready');assert.equal(p.x,pad.start)
    fireShow(p)
    let peakSpeed=0,peakRoll=0,over=new Set()
    for(let n=0;n<17*hz&&p.demo.phase!=='done';n++){
      p.update(idle,1/hz,0)
      peakSpeed=Math.max(peakSpeed,p.speed)
      peakRoll=Math.max(peakRoll,p.roll)
      assert.ok(Number.isFinite(p.x+p.y+p.roll+p.pitch+p.lift))
      assert.ok(p.x>=pad.x0&&p.x<=pad.x1&&p.y>=w.height(p.x,p.z)-.01)
      if(id==='kickflip')for(const car of lineup)if(Math.abs(p.x-car.x)<car.width/2+2.35){
        assert.ok(p.y-w.height(car.x,car.z)>car.height+1,car.type)
        over.add(car.type)
      }
    }
    assert.equal(p.demo.phase,'done',id+' '+hz)
    assert.equal(p.speed,0);assert.equal(p.flight,null);assert.equal(p.lift,0)
    assert.equal(p.hitAt(p.x,p.z,p.heading),'')
    if(id==='launch'){
      assert.ok(Math.abs(p.demo.mph-.81)<.0001)
      assert.equal(peakRoll,0);assert.ok(peakSpeed>45)
    }else{
      assert.ok(peakRoll>6.25)
      assert.equal(events.filter(([e])=>e==='touchdown').length,1)
      assert.equal(events.filter(([e])=>e==='liftoff').length,1)
      if(id==='kickflip'){
        assert.equal(over.size,5)
        assert.ok(Math.abs(p.demo.peak-10.2)<.01)
      }else assert.ok(p.demo.peak>18.7)
    }
  }
})

test('manual approach waits at the jump line or stays inverted until the driver fires',()=>{
  for(const id of ['kickflip','ramp']){
    const p=ready()
    enterShow(p,id);run(p,14,gas)
    assert.equal(p.demo.phase,'hold')
    assert.equal(p.speed,0)
    const before=[p.x,p.y,p.z,p.pitch]
    run(p,2);p.interact()
    assert.deepEqual([p.x,p.y,p.z,p.pitch],before)
    assert.equal(p.walking,false)
    if(id==='ramp'){
      assert.equal(p.pitch,Math.PI)
      assert.ok(p.x+specs.roadster.axleFront<ramp.x+ramp.lip)
      assert.ok(p.x-specs.roadster.axleRear>ramp.x)
      assert.ok(Math.abs(p.y+1.165-w.height(ramp.x,ramp.z)-20)<.04)
    }
    fireShow(p);run(p,5)
    assert.equal(p.demo.phase,'done')
    assert.equal(p.pitch,0);assert.equal(p.roll,0)
    assert.equal(p.flight,null)
  }
})

test('a borrowed car left in the lane is hidden for the show and restored on exit',()=>{
  const t=new Traffic(w),p=new Driver(w,t)
  const car={type:'sport',heading:0,x:-82,z:pad.flip,lift:0,speed:0}
  t.userParked.push(car)
  enterShow(p,'kickflip')
  assert.equal(t.parked.includes(car),false)
  assert.equal(t.userParked.includes(car),true)
  p.teleport(rocketBay)
  assert.equal(t.parked.includes(car),true)
})

test('both chase views frame the car and the on-board basis stays orthogonal through inversion',()=>{
  for(const id of shows){
    const p=ready()
    enterShow(p,id);fireShow(p)
    const cams=[0,1,2].map(mode=>Object.assign(new Camera(w,p),{mode}))
    for(let i=0;i<800&&p.demo.phase!=='done';i++){
      p.update(idle,1/50,p.heading)
      for(const c of cams)for(const aspect of [390/844,16/9]){
        c.update(p,1/50,aspect)
        const view=look(c.eye,c.target,c.viewUp)
        for(let j=0;j<3;j++)assert.ok(Math.abs(Math.hypot(view[j],view[j+4],view[j+8])-1)<.0001)
        if(c.mode===2)continue
        const m=multiply(projection(c.fov,aspect,.11,900),view)
        const point=screenPoint(m,p.x,p.y+.6,p.z)
        assert.ok(point.w>0&&Math.abs(point.x)<.86&&Math.abs(point.y)<.82)
        if(id==='kickflip'&&p.lift>10.17&&aspect>1&&c.mode===0){
          for(const v of lineup){
            const q=screenPoint(m,v.x,w.height(v.x,v.z)+v.height*.5,v.z)
            assert.ok(q.w>0&&Math.abs(q.x)<1&&Math.abs(q.y)<1)
          }
        }
      }
    }
  }
})

test('takeoff, height inputs, braking, airborne roll and soft landing return control on the ground',()=>{
  for(const hz of [30,60,120,144]){
    const events=[],p=ready(rocketBay,events)
    toggleFlight(p);run(p,3,idle,hz)
    assert.ok(Math.abs(p.flight.height-32)<.1)
    p.interact();assert.equal(p.walking,false)
    run(p,1,{...gas,sprint:true},hz)
    assert.ok(p.flight.height>47&&p.speed>19)
    const high=p.flight.height
    run(p,1,{...idle,footBrake:true,brake:true},hz)
    assert.equal(p.speed,0);assert.ok(p.flight.height<high&&p.flight.vy<0)
    toggleFlight(p,true);run(p,.75,idle,hz)
    assert.ok(Math.abs(p.roll-Math.PI)<.12)
    run(p,1,idle,hz);assert.ok(Math.abs(p.roll)<.01)
    toggleFlight(p);run(p,.25,idle,hz);toggleFlight(p)
    assert.equal(p.flight.mode,'cruise')
    toggleFlight(p);run(p,5,idle,hz)
    assert.equal(p.flight,null,'still hovering at '+hz+' fps')
    assert.equal(p.lift,0);assert.equal(p.y,w.height(p.x,p.z))
    assert.ok(events.some(([e])=>e==='touchdown'))
    p.interact();assert.equal(p.walking,true)
  }
})

test('a free kickflip lands once without changing vehicle or opening the scripted course',()=>{
  const events=[],p=ready(rocketBay,events)
  toggleFlight(p,true);run(p,1.18)
  assert.equal(p.demo,null)
  assert.ok(p.flight.height>10&&Math.abs(p.roll-Math.PI)<.1)
  run(p,1.5)
  assert.equal(p.flight,null);assert.equal(p.type,'roadster')
  assert.equal(events.filter(([e])=>e==='touchdown').length,1)
  toggleFlight(p);run(p,1);p.teleport(practiceStart)
  assert.equal(p.flight,null);assert.equal(p.lift,0)
  p.type='sport';toggleFlight(p);assert.equal(p.flight,null)
})

test('a bridge blocks liftoff from underneath but supports a takeoff and landing on its deck',()=>{
  const p=ready({x:-693,z:759,lift:0,heading:1.698})
  toggleFlight(p);assert.equal(p.flight,null)
  p.teleport({x:-693,z:759,lift:8.2,heading:-2.885})
  toggleFlight(p);run(p,4);assert.ok(p.flight.height>20)
  toggleFlight(p);run(p,6)
  assert.equal(p.flight,null);assert.ok(Math.abs(p.lift-8.2)<.01)
  assert.equal(p.hitAt(p.x,p.z,p.heading),'')
})

test('water, a roof, a parked vehicle and a pedestrian each abort a landing',()=>{
  for(const obstacle of ['water','roof','car','person']){
    const events=[],p=ready(rocketBay,events)
    toggleFlight(p);run(p,4)
    if(obstacle==='water'){
      p.x=-15;p.z=1098
      assert.ok(w.wet(p.x,p.z))
    }else if(obstacle==='roof'){
      p.x=ramp.x-4;p.z=ramp.z
      assert.ok(w.hitBuilding(p.x,p.z,1))
    }else{
      const v={x:p.x,z:p.z,lift:0,heading:0,type:'sport'}
      p.traffic={near:[],parked:obstacle==='car'?[v]:[],people:obstacle==='person'?[v]:[]}
    }
    p.y=w.height(p.x,p.z)+32
    toggleFlight(p);run(p,6)
    assert.equal(p.flight?.mode,'cruise',obstacle)
    assert.ok(p.flight.height>4.5)
    assert.ok(events.some(([e])=>e==='hint'))
  }
})
