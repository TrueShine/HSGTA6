import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Driver} from '../public/src/driver.js'
import {specs} from '../public/src/actors.js'
import {bays} from '../public/src/parking.js'
import {clamp,wrap} from '../public/src/math.js'

const entry=[
  [-214.5,831.4],[-220,830.3],[-229.8,828.55],[-232.8,827.73],[-235,826.24],
  [-236.45,824.18],[-236.96,821.6],[-236.6,818.8],[-236.2,815.55],[-236.45,812.7],
  [-237.55,810.25],[-239.45,808.4],[-242.15,806.8],[-245.25,805.9],[-247.6,805.9],
  [-250.8,806.8],[-252.36,808.8],[-253.26,811.4],[-253.75,813.5],[-253.75,816]
]
const reverse=[
  [-253.75,816],[-253.75,813.1],[-254.25,811],[-255.3,809.2],[-257.1,807.9],[-259.45,807.1],[-265,807]
]
const exit=[
  [-265,807],[-253,807.1],[-237,807.9],[-223,807.9],[-220.4,808.6],[-218,810.25],[-216.7,812.5],
  [-216,815.4],[-216,823.55],[-216.55,826.1],[-217.95,828.2],[-220.15,829.55],[-222.85,829.9],[-234,828]
]

// Follow the marked driveway using the standard steering, accelerator and brake.
function drive(car,path,direction=1){
  const dt=1/30,lookahead=3.3
  const {axleFront,axleRear}=specs[car.type]
  const [endX,endZ]=path.at(-1),[prevX,prevZ]=path.at(-2)
  const segment=Math.hypot(endX-prevX,endZ-prevZ),dx=(endX-prevX)/segment,dz=(endZ-prevZ)/segment
  const distanceTo=([x,z])=>Math.hypot(x-car.x,z-car.z)
  let index=0
  for(let frame=0;frame<1200;frame++){
    while(index<path.length-1&&distanceTo(path[index])<lookahead)index++
    let [x,z]=path[index]
    const remaining=distanceTo(path.at(-1))
    if(index===path.length-1&&remaining<lookahead){
      x+=(lookahead-remaining)*dx
      z+=(lookahead-remaining)*dz
    }
    const angle=wrap(Math.atan2(x-car.x,car.z-z)-car.heading+(direction<0?Math.PI:0))
    const steering=Math.atan(2*(axleFront+axleRear)*Math.sin(angle)/Math.max(.7,Math.hypot(x-car.x,z-car.z)))
    const turn=clamp(direction*steering*(1+Math.abs(car.speed)*.058)/.58,-1,1)
    const speed=clamp((remaining-.095)*1.05,.23,3.1)
    const forward=direction*Math.min(1,Math.max(0,speed-Math.abs(car.speed))+.08)
    const y=car.y
    car.update({forward,turn,footBrake:Math.abs(car.speed)>speed+.22},dt,car.heading)
    assert.ok(!car.offroad&&!car.fall&&!car.damage.length&&car.shock<.1,'clear paved route at '+[car.x,car.z])
    assert.ok(Math.abs(car.y-y)<.05,'height step of '+(car.y-y).toFixed(3)+' m at '+[car.x,car.z])
    if(index===path.length-1&&(endX-car.x)*dx+(endZ-car.z)*dz<.1){
      for(let i=0;i<20;i++)car.update({forward:0,turn:0,footBrake:true},dt,car.heading)
      assert.ok(Math.abs(car.speed)<.05&&distanceTo(path.at(-1))<.6)
      return
    }
  }
  assert.fail('could not reach waypoint '+index+' near '+[car.x,car.z])
}

for(const type of ['sport','x5'])test(type+' parks at Nonghyup from Seoyang-ro and rejoins it through the east driveway',()=>{
  const car=new Driver(world,null),spec=specs[type]
  car.type=type
  car.teleport({x:entry[0][0],z:entry[0][1],heading:-1.39,lift:0})
  const spaces=bays.filter(b=>b.z===816)
  car.traffic={near:[],parked:spaces.filter(b=>b.type).map(b=>({...b,speed:0,damage:[]}))}
  assert.equal(car.traffic.parked.length,2)
  const bay=spaces.find(b=>b.x===-253.75)
  assert.ok(bay&&!bay.type)
  drive(car,entry)
  const sin=Math.sin(car.heading),cos=Math.cos(car.heading)
  for(const side of [-1,1])for(const end of [-1,1]){
    const x=car.x+side*cos*spec.width/2+end*sin*spec.length/2
    const z=car.z+side*sin*spec.width/2-end*cos*spec.length/2
    assert.ok(Math.abs(x-bay.x)<1.35&&Math.abs(z-bay.z)<bay.length/2,'four corners inside the painted bay')
  }
  drive(car,reverse,-1)
  drive(car,exit)
  const road=world.nearest(car.x,car.z,10,s=>s.index===754)
  assert.ok(road&&road.d<road.s.width/2&&Math.sin(car.heading)<-.9,'back in the westbound lane')
})
