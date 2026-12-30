import assert from 'node:assert/strict'
import test from 'node:test'
import {convertibles,drawCanopy} from '../public/src/convertibles.js'
import {buildCockpit,cabinProfile} from '../public/src/cockpit.js'
import {Actors} from '../public/src/actors.js'
import {ID} from '../public/src/math.js'
import {Mesh} from '../public/src/mesh.js'

const bounds=mesh=>{
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  for(let i=0;i<mesh.count;i++)for(let k=0;k<3;k++){
    const n=mesh.f[i*6+k];assert.ok(Number.isFinite(n));min[k]=Math.min(min[k],n);max[k]=Math.max(max[k],n)
  }
  return {min,max}
}
for(const [type,car] of Object.entries(convertibles)){
  test(type+' builds a four-wheel, open-top body with a clear centre over the front seats',()=>{
    const m=new Mesh();car.build(m,'#436784')
    const {min,max}=bounds(m),s=car.spec
    assert.ok(m.count/3>3500&&m.count/3<14000)
    assert.ok(Math.abs((max[2]-min[2])-s.length)<.13)
    assert.ok(Math.abs(max[1]-s.height)<.14)
    for(const x of [0,1])assert.equal(Math.sign(car.plates[x*2+1]),x?1:-1)
    let leather=0
    for(let i=0;i<m.count;i+=3){
      const v=i*6,x=m.f[v],y=m.f[v+1],z=m.f[v+2]
      if(Math.abs(x)<s.width*.44&&z>.1&&z<.72&&y>s.height-.13)assert.fail('fixed roof over the driver')
      if(Math.abs(x)<s.width*.43&&z>.1&&z<.72&&y>.49&&y<s.height-.19)leather++
    }
    assert.ok(leather>40)
    const open=buildCockpit(cabinProfile(type,s.height),'#234657',s,true)
    assert.ok(open.cabin.count<buildCockpit(cabinProfile(type,s.height),'#234657',s,false).cabin.count)
  })
  test(type+' renders a seated driver for local and online occupants throughout the roof cycle',()=>{
    let uploads=0
    const draws=[]
    const renderer={contacts:[],upload(mesh){return {id:++uploads,count:mesh.count}},
      push(mesh){if(mesh.count)draws.push(mesh.id)}}
    const actors=new Actors(renderer,{height:()=>0},{plate(){}})
    const car={type,x:3,z:5,heading:.2,color:'#436784',registration:'123가 4567'}
    for(const [hero,distance] of [[true,0],[false,8]]){
      const draw=occupied=>{
        draws.length=0;renderer.contacts.length=0
        actors.vehicle(car,hero,distance,occupied)
        return new Set(draws)
      }
      let driver
      for(const position of [0,.45,1,0]){
        car.canopy=position
        const empty=draw(false)
        // The main camera relies on the hero default. Online peers pass occupancy explicitly.
        const seated=draw(hero?undefined:true)
        const added=new Set([...seated].filter(id=>!empty.has(id)))
        assert.ok(added.size>0,'boarding adds driver geometry')
        for(const id of empty)assert.ok(seated.has(id),'boarding preserves the vehicle')
        if(driver)assert.deepEqual(added,driver,'the driver stays seated while the roof moves')
        driver=added
        const count=uploads
        assert.deepEqual(draw(false),empty,'stepping out leaves the seats empty')
        assert.deepEqual(draw(true),seated,'getting back in shows the driver again')
        assert.equal(uploads,count,'subsequent frames reuse the uploaded meshes')
      }
    }
  })
  test(type+' keeps the driver below the roof and both hands on the tilted wheel in first person',()=>{
    const draws=new Map()
    const gpu={contacts:[],upload:m=>m,push:(mesh,model)=>draws.set(mesh,model)}
    const actors=new Actors(gpu,{height:()=>0},{plate(){}})
    const v={type,x:0,z:0,heading:0,color:'#436784',registration:'123가 4567',steer:0,speed:0}
    actors.vehicle(v,true)
    const driver=actors.cache.get('seated-driver-0'),hips=draws.get(driver)
    const {min,max}=bounds(driver),crown=hips[13]+max[1]-.045
    assert.ok(crown>car.spec.height-.13&&crown<car.spec.height-.04)
    assert.ok(hips[12]+max[0]<0&&hips[12]+min[0]>-car.spec.width/2)
    assert.ok(hips[13]+min[1]>.1&&min[2]<-.7,'feet reach into the footwell')
    for(const steer of [-1,0,1]){
      draws.clear();v.steer=steer
      actors.cockpit(v,ID)
      assert.ok(!draws.has(driver),'the head stays outside the cockpit camera')
      const wheel=draws.get(actors.interior.parts[1])
      assert.ok(wheel.every(Number.isFinite))
      assert.deepEqual(Array.from(wheel.slice(12,15)),actors.interior.wheelPivot.map(Math.fround))
      // The wheel's normal vector is invariant under steering.
      for(const i of [0,1,2])assert.ok(Math.abs(wheel[4+i]*.26+wheel[8+i]-[0,.26,1][i])<1e-5)
      // Test the actual hand frames against the tilted, rotated rim. The
      // high-detail view uses a separate moving palm for each wrist.
      for(const side of [-1,1]){
        const hand=actors.cache.get('cockpit-grip-'+side),palm=draws.get(hand)
        assert.ok(palm.every(Number.isFinite)&&hand.count>1000)
        let touches=0
        for(let i=0;i<hand.count*6;i+=6){
          const [x,y,z]=[0,1,2].map(k=>palm[12+k]-wheel[12+k]+hand.f[i]*palm[k]+hand.f[i+1]*palm[k+4]+hand.f[i+2]*palm[k+8])
          if(Math.abs(Math.hypot(x,y)-.132)<.021&&Math.abs(z+.26*y)<.02)touches++
        }
        assert.ok(touches>40,'fingers close around tilted rim')
      }
    }
  })
  test(type+' keeps transparent rear glass hinged to the fabric without obscuring the driver',()=>{
    const cache=new Map(),draws=[],contacts=[]
    const actors={r:{contacts,push(mesh,model,shadow){draws.push({mesh,model,shadow})}},geometry(id,fn){
      if(!cache.has(id)){const m=new Mesh();fn(m);cache.set(id,m)}return cache.get(id)}}
    assert.equal(drawCanopy(actors,{type,canopy:0},ID,0),undefined)
    assert.equal(cache.size,0);assert.equal(draws.length,0);assert.equal(contacts.length,0)
    let last=null
    for(let k=1;k<=100;k++){
      draws.length=contacts.length=0;drawCanopy(actors,{type,canopy:k/100},ID,0)
      assert.equal(draws.length,3);assert.equal(cache.size,4)
      assert.equal(contacts.length,1)
      assert.equal(contacts[0].model,draws[0].model,'glass moves with the rear roof bow')
      for(let i=0;i<3;i++){
        const {mesh,model}=draws[i]
        assert.ok(model.every(Number.isFinite));assert.ok(mesh.count>0)
        if(last)assert.ok(Math.hypot(model[13]-last[i][13],model[14]-last[i][14])<.12,'continuous bow pivot')
      }
      last=draws.map(o=>o.model)
    }
    const closed=last.map(m=>[m[13],m[14]])
    assert.ok(closed[2][0]>closed[0][0]+.30&&closed[2][1]<closed[0][1]-.6)
    const glass=contacts[0].mesh
    assert.ok(glass.count>0)
    for(let i=0;i<glass.count;i++)assert.equal(glass.u[i*6+3]>>>24,44,'clear laminated glass')
    for(const {mesh} of draws)for(let i=0;i<mesh.count;i++)assert.equal(mesh.u[i*6+3]>>>24,0,'only fabric and seams are opaque')
    draws.length=contacts.length=0;drawCanopy(actors,{type,canopy:1},ID,0,true)
    assert.equal(cache.size,4);assert.equal(draws.filter(o=>o.shadow).length,0)
    assert.equal(contacts[0].mesh,glass,'cockpit and exterior share the same window')
  })
}
