import test from 'node:test'
import assert from 'node:assert/strict'
import {Actors,paintOptions,randomPaint,rollWheels} from '../public/src/actors.js'
import {regularFleet,electricCar,flatbed,isExotic} from '../public/src/fleet.js'
import {Driver} from '../public/src/driver.js'
import {registrationFor,buildPlates} from '../public/src/registration.js'
import {Mesh} from '../public/src/mesh.js'

const {m4}=regularFleet
const near=(a,b,tolerance=.00001)=>assert.ok(Math.abs(a-b)<tolerance,`${a} differs from ${b}`)

test('the painted G82 body clears the tyres, both plates and all four tailpipes',()=>{
  const mesh=new Mesh()
  m4.build(mesh,'#00836b')
  const points=Array.from({length:mesh.count},(_,i)=>{
    const j=i*6,x=mesh.f[j],y=mesh.f[j+1],z=mesh.f[j+2],normal=mesh.u[j+3]
    assert.ok(Number.isFinite(x+y+z)&&(normal&0xffffff)!==0)
    return {x,y,z,material:normal>>>24,color:mesh.u[j+4]}
  })
  for(const sign of [-1,1]){
    const side=points.filter(p=>sign*p.x>.35)
    assert.ok(side.some(p=>p.material===3&&p.z<-2))
    assert.ok(side.some(p=>p.material===4&&p.z>2))
    for(const axle of [-m4.spec.axleFront,m4.spec.axleRear]){
      const lip=side.filter(p=>p.material===1&&Math.abs(p.x)>.82&&Math.abs(p.z-axle)<.004)
      assert.ok(lip.length&&lip.every(p=>p.y>.69))
    }
    for(const x of [.301,.426])assert.ok(points.some(p=>Math.abs(p.x-sign*x)<.002&&p.z>2.35&&p.material===6&&p.y<.31))
  }
  for(const [i,dir] of [-1,1].entries()){
    const [y,z]=m4.plates.slice(2*i,2*i+2)
    const region=points.filter(p=>Math.abs(p.y-y)<.057&&Math.abs(p.x)<.262)
    assert.ok(region.every(p=>dir*(p.z-z)<.00001))
    assert.equal(region.filter(p=>p.color===0xf0efea&&Math.abs(p.z-z)<.00001).length,6)
  }
})

test('G82 Competition is a regular coupe with passenger registrations and its own paint options',()=>{
  assert.equal(Object.keys(regularFleet)[0],'m4')
  assert.equal(m4.make,'BMW')
  assert.equal(m4.name,'M4 컴페티션')
  assert.ok(!electricCar('m4')&&!flatbed('m4')&&!isExotic('m4'))
  const [colors,names]=paintOptions('m4')
  assert.equal(colors.length,names.length)
  assert.deepEqual(colors.slice(0,2),['#00836b','#dce92d'])
  const samples=Array.from({length:128},(_,i)=>randomPaint('m4',i/128))
  assert.deepEqual(new Set(samples),new Set(colors))
  const {length,width,height,axleFront,axleRear,track,rearTrack,radius,rearRadius}=m4.spec
  assert.deepEqual([length,width,height,track,rearTrack,radius,rearRadius],[4.795,1.885,1.400,1.617,1.605,.33755,.3395])
  near(axleFront+axleRear,2.855)
  assert.equal(m4.mass,1920)
  const number=registrationFor('m4'),faces=[]
  assert.match(number,/^[1-6]\d{2}[가-힣] \d{4}$/)
  buildPlates(null,{plate:(_,n,point,ev)=>faces.push([n,point(.5,.5),ev])},'m4',number)
  assert.deepEqual(faces,[[number,[-0,.425,-2.393-.005],false],[number,[0,.687,2.312+.005],false]])
})

test('staggered M4 wheels rotate independently around four fixed blue calipers',()=>{
  const draws=[],gpu={contacts:[],upload:m=>m,push:(mesh,model)=>draws.push({mesh,model})}
  const actors=new Actors(gpu,{height:()=>0},{plate(){}})
  const v={type:'m4',x:0,z:0,heading:0,steer:.4,color:randomPaint('m4',0)}
  actors.vehicle(v,true)
  const initial=draws.splice(0)
  rollWheels(v,.6)
  actors.vehicle(v,true)
  // The near shell also renders the cabin, steering column, driver and arms.
  assert.equal(draws.length,14)
  for(const id of ['road-cabin-m4','seated-driver-0'])assert.ok(draws.some(d=>d.mesh===actors.cache.get(id)))
  assert.ok(v.rearWheel<v.wheel)
  const rims=[actors.cache.get('wheel-m4'),actors.cache.get('wheel-m4-rear')]
  const brakes=[actors.cache.get('caliper-m4'),actors.cache.get('caliper-m4-rear')]
  assert.notDeepEqual(rims[0].data,rims[1].data)
  assert.ok(brakes[0].count>brakes[1].count)
  for(const axle of [0,1]){
    const wheelDraws=draws.filter(({mesh})=>mesh===rims[axle])
    assert.equal(wheelDraws.length,2)
    assert.equal(draws.filter(({mesh})=>mesh===brakes[axle]).length,2)
    assert.equal(brakes[axle].u[4],0x1857aa)
    const spec=m4.spec
    for(const item of wheelDraws){
      const {model}=item
      near(Math.abs(model[12]),(axle?spec.rearTrack:spec.track)/2)
      near(model[13],(axle?spec.rearRadius:spec.radius)+.045)
      near(model[14],axle?spec.axleRear:-spec.axleFront)
      assert.notDeepEqual(model,initial[draws.indexOf(item)].model)
    }
    for(const [i,{mesh,model}] of draws.entries())if(mesh===brakes[axle])assert.deepEqual(model,initial[i].model)
  }
})

test('M4 accelerates to 100 km/h in about 3.5 seconds and reaches its 250 km/h limiter',()=>{
  const pavement={height:()=>0,streetAt:()=>({d:0,s:{width:8}}),blocked:()=>false}
  const player=new Driver(pavement,null)
  player.type='m4'
  const input={turn:0,forward:1}
  let frames=0
  while(frames<600&&player.speed*3.6<100){
    player.update(input,1/60,0)
    frames++
  }
  near(frames/60,3.5,.15)
  for(let i=0;i<1800;i++)player.update(input,1/60,0)
  near(player.speed*3.6,250,.1)
})
