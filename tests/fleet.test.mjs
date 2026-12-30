import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {fleet,electricCar,flatbed,regularFleet,isExotic} from '../public/src/fleet.js'
import {Actors,paints,paintOptions,randomPaint,rollWheels,specs,vehicleNames} from '../public/src/actors.js'
import {Driver,SPAWN} from '../public/src/driver.js'
import {Traffic} from '../public/src/traffic.js'
import {registrationFor} from '../public/src/registration.js'
import {Mesh} from '../public/src/mesh.js'
import {finishNormals} from '../public/src/finish.js'
import {buildWheel} from '../public/src/vehicles.js'
import {convertibles} from '../public/src/convertibles.js'
import {cubeFaces} from '../public/src/reflections.js'

test('regular additions are drivable, boardable and available in normal traffic',()=>{
  const traffic=new Traffic(world),seen=new Set()
  for(let i=0;i<40;i++){
    traffic.reset({...SPAWN,type:'sport'})
    traffic.cars.forEach(v=>seen.add(v.type))
  }
  const p=new Driver(world,null)
  for(const [id,car] of Object.entries(regularFleet)){
    assert.equal(vehicleNames[id],car.name)
    assert.equal(specs[id],car.spec)
    assert.ok(seen.has(id),id)
    assert.ok(car.mass>900&&car.mass<3000,id)
    assert.ok(car.hood>1&&car.hood<2.2,id)
    const color=randomPaint(id,.4)
    assert.ok(paintOptions(id)[0].includes(color))
    p.teleport(SPAWN);p.change(id,color)
    p.registration=registrationFor(id)
    const plate=p.registration
    assert.match(plate,flatbed(id)?/^[89]\d{2}[가-힣] \d{4}$/:/^[1-6]\d{2}[가-힣] \d{4}$/)
    for(let frame=0;frame<16;frame++)p.update({forward:1,turn:.24},1/60,0)
    assert.ok(p.speed>.55&&p.wheel>0&&Number.isFinite(p.x+p.y+p.z+p.heading),id)
    p.speed=0
    const rotation=p.rearWheel
    p.interact()
    assert.ok(p.walking,id+' has an exit')
    p.interact()
    assert.ok(!p.walking,id+' can be boarded again')
    assert.deepEqual([p.type,p.registration,p.color,p.rearWheel],[id,plate,color,rotation])
  }
})

test('front and rear plate faces match, and both axles meet the same plane',()=>{
  const draws=[],plates=[]
  const gpu={contacts:[],upload:m=>m,push:(mesh,model)=>draws.push({mesh,model})}
  const atlas={plate:(m,number,point,ev)=>plates.push({number,ev,point:point(.5,.5)})}
  const actors=new Actors(gpu,{height:()=>0},atlas)
  for(const [type,car] of Object.entries(fleet)){
    draws.length=plates.length=0;gpu.contacts.length=0
    const spec=car.spec,v={type,x:0,z:0,heading:0,color:paints[2]}
    rollWheels(v,.78)
    actors.vehicle(v,true,0,false)
    const dual=flatbed(type),display=['cybercab','cybertruck','semi'].includes(type)
    // Empty fixed roofs still contain seat and column meshes. The display
    // trucks use hub covers, all other stock vehicles have separate calipers.
    const interior=Object.hasOwn(convertibles,type)?0:2
    const tyres=dual||type==='semi'?6:4
    assert.equal(draws.length,2+interior+tyres+(display?0:4),type)
    assert.equal(plates.length,2)
    assert.equal(gpu.contacts.length,2) // shadow and glazed shell
    for(const [k,plate] of plates.entries()){
      assert.equal(plate.number,v.registration)
      assert.equal(plate.ev,electricCar(type))
      assert.equal(Math.abs(plate.point[0]),0)
      assert.deepEqual(plate.point.slice(1),[car.plates[k*2],car.plates[k*2+1]+(k?.005:-.005)])
    }
    const rims=display?[-1,1].map(s=>actors.cache.get(type+'-wheel-'+s)):
      [actors.cache.get('wheel-'+type),actors.cache.get('wheel-'+type+'-rear')]
    const wheels=draws.slice(2).filter(o=>rims.includes(o.mesh)).map(o=>o.model)
    assert.equal(wheels.length,dual||type==='semi'?6:4)
    for(const model of wheels){
      const rear=model[14]>0
      const r=rear?(spec.rearRadius||spec.radius):spec.radius
      assert.ok(Math.abs(model[13]-r-.045)<1.e-6)
      assert.ok(Math.abs(Math.hypot(model[5],model[6])*(display?r:.34)-r)<1.e-6)
    }
    if(dual){
      assert.ok(v.rearWheel>v.wheel)
      const rear=wheels.filter(t=>t[14]>0)
      assert.equal(rear.length,4)
      assert.ok(Math.abs(Math.abs(rear[1][12]-rear[0][12])-.158)<1.e-6)
    }
  }
})

test('curved paint uses a shared normal while a hard edge and glass remain sharp',()=>{
  const p=[0,0,0],q=[0,0,1],m=new Mesh()
  m.tri(p,q,[1,0,0],0x334455,1)
  m.tri(p,[-1,-.34,0],q,0x334455,1)
  m.tri(p,[0,1,0],q,0x334455,1)
  m.tri(p,q,[1,0,0],0x23272e,2)
  const before=m.u.slice(),normal=finishNormals(m)
  assert.equal(normal[0],normal[3])
  assert.notEqual(normal[0],before[3])
  assert.equal(normal[6],before[39])
  assert.equal(normal[9],before[57])
  for(let i=0;i<m.count*6;i++)if(i%6!==3)assert.equal(m.u[i],before[i])
  m.u.set(before);assert.equal(finishNormals(m,normal),normal)
  assert.equal(m.u[3],normal[0])
})

test('body finish data is reusable across paint changes for the whole fleet',()=>{
  for(const [id,car] of Object.entries(fleet)){
    const a=new Mesh(),b=new Mesh()
    car.build(a,paints[0]);car.build(b,paints[1])
    assert.equal(a.count,b.count,id)
    const normals=finishNormals(a)
    assert.deepEqual(finishNormals(b),normals,id)
  }
})

test('alloy styles differ at close range and traffic keeps a smaller wheel',()=>{
  const counts=new Set()
  for(const type of ['sport','grandeur','ray','ioniq5','porter']){
    const near=new Mesh(),far=new Mesh()
    buildWheel(near,true,type);buildWheel(far,false,type)
    counts.add(near.count)
    assert.ok(far.count*3<near.count)
    for(let i=0;i<near.count;i++){
      const k=i*6
      assert.ok(Math.hypot(near.f[k+1],near.f[k+2])<=.340001)
      assert.ok((near.u[k+3]&0xffffff)!==0)
    }
  }
  assert.ok(counts.size>=4)
})

test('scenery capture projects the six cardinal directions to their own face centres',()=>{
  const axes=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
  for(const [i,mat] of cubeFaces.entries()){
    const project=v=>[0,1,2].map(k=>mat[k]*v[0]+mat[k+3]*v[1]+mat[k+6]*v[2])
    assert.deepEqual(project(axes[i]).map(n=>n||0),[0,0,1])
    assert.equal(new Set(axes.map(v=>project(v).join())).size,6)
  }
})
