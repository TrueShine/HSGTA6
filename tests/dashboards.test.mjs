import test from 'node:test'
import assert from 'node:assert/strict'
import {Actors,specs,garageCar} from '../public/src/actors.js'
import {cabinSeating} from '../public/src/panoramic-cabin.js'
import {rearLength} from '../public/src/rear-cabin.js'
import {driverEye} from '../public/src/seat-fit.js'
import {modelIds,designFor} from '../public/src/cabin-design.js'
import {monitor} from '../public/src/dash-art.js'
import {isSpecial} from '../public/src/fleet.js'
import {ID,inRing} from '../public/src/math.js'
import {Mesh} from '../public/src/mesh.js'

const vehicle=id=>({...garageCar(id,'#b16533'),speed:17,steer:0})
function renderer(){
  const parts=[],dropped=[]
  const render={upload:m=>m,dispose(m){dropped.push(m)},push(m,pose,shadow,brake,damage){parts.push({m,pose,damage})}}
  return {a:new Actors(render,{},{}),parts,dropped}
}
const uv=word=>[(word<<16>>16)/1024,(word>>16)/1024]

test('production cockpit includes a clear road, rear glass, live cluster, two side views and a fitted bonnet where appropriate',()=>{
  const keys=Object.keys(specs).filter(t=>t!=='sport'&&!isSpecial(t))
  assert.deepEqual([...modelIds].sort(),[...keys,'police'].sort())
  assert.equal(modelIds.length,52)
  const {a,parts}=renderer()
  for(const type of modelIds){
    parts.length=0
    const d=designFor(type),car=vehicle(type),spec=specs[car.type]
    a.cockpit(car,ID)
    const [{m:c},{m:w}]=parts
    assert.ok(c.count%3===0&&w.count%3===0)
    assert.ok(a.interior.parts.reduce((n,m)=>n+m.count,0)/3<17500,type+' cockpit triangles')
    const mats=new Set(),sides=new Set(),gaugeUV=new Set(),mirrors={left:[],right:[]}
    let cowl=0
    assert.equal(!!a.interior.bonnet,d.bonnet)
    if(d.bonnet){
      const {m,pose}=parts[2]
      const eye=driverEye(type,spec)
      assert.ok(eye.every((v,i)=>Math.abs(v+pose[i+12])<1e-6))
      assert.ok(m.vehicle&&m.coat&&m.count>15)
      for(let i=0;i<m.count*6;i+=6){
        const y=m.f[i+1]-eye[1],z=m.f[i+2]-eye[2]
        assert.ok(z<-.91&&y/z>.155,type+' hood visibility')
      }
    }
    for(let i=0;i<c.count*6;i+=6){
      const m=c.u[i+3]>>>24,x=c.f[i],y=c.f[i+1],z=c.f[i+2]
      assert.ok(Number.isFinite(x+y+z),type)
      mats.add(m)
      if(m===49){
        sides.add(Math.sign(x))
        mirrors[x<0?'left':'right'].push([Math.abs(x),z])
        const [u,v]=uv(c.u[i+5])
        assert.ok(u>0&&u<1&&v>.001&&v<1)
        assert.equal(Math.sign(u-.50),Math.sign(x),type+' side mirror')
      }
      if(m===48)gaugeUV.add(uv(c.u[i+5]).join(','))
      // No part of the dash, nose or mirrors should obscure the vanishing
      // point or a lane marker 7 m in front of a 1.1 m high driver's eye.
      if(z<-.11&&Math.abs(x/z)<.18&&y/z>=0){
        assert.ok(y/z>.155,type+' windshield')
        if(y/z<.42)cowl++
      }
    }
    assert.ok(cowl>0,type+' dashboard')
    for(const uv of ['0,0','1,0','0,1','1,1'])assert.ok(gaugeUV.has(uv),type+' display corner '+uv)
    assert.equal(sides.size,2)
    for(const points of Object.values(mirrors)){
      points.sort((a,b)=>a[0]-b[0])
      const [x,z]=points[0],[xx,zz]=points.at(-1)
      assert.ok((zz-z)/(xx-x)>.2,type+' side glass faces the driver')
    }
    for(const m of [46,48,51])assert.ok(mats.has(m),type+' material '+m)
    assert.equal(mats.has(47),type!=='f40',type+' navigation')
    assert.ok(driverEye(type,spec).every(Number.isFinite))
  }
})

test('low driving positions cannot see the road through either front wheel well',()=>{
  const {a}=renderer()
  for(const type of ['revuelto','aventador','sf90','roadster','mclaren','nevera']){
    const spec=specs[type],[x,y,z]=driverEye(type,spec)
    a.cockpit(vehicle(type),ID)
    const {f,count}=a.interior.parts[2],faces=[]
    // Project the actual clipped bonnet from the eye, before any dashboard
    // or hands can hide a missing section of the inner wing.
    for(let i=0;i<count*6;i+=18){
      const triangle=[]
      for(let j=i;j<i+18;j+=6){
        const depth=z-f[j+2]
        triangle.push((f[j]-x)/depth,(y-f[j+1])/depth)
      }
      faces.push(triangle)
    }
    for(const side of [-1,1])for(const down of [.255,.27,.285]){
      const ray=(side*spec.width*.42-x)/1.22
      assert.ok(faces.some(tri=>inRing(tri,ray,down)),type+' arch '+side+' at '+down)
    }
  }
})

test('the luxury fascia carries one working clock, clear of the navigator and the air vents',()=>{
  const {a,parts}=renderer()
  for(const type of ['phantom','dawn','continental']){
    parts.length=0
    a.cockpit(vehicle(type),ID)
    const [{m}]=parts,centres=new Set()
    for(let i=0;i<m.count*6;i+=6){
      if(m.u[i+3]>>>24!==58||m.u[i+5]!==0)continue
      centres.add(m.f[i].toFixed(3))
    }
    assert.deepEqual([...centres],[type==='continental'?'0.358':'0.615'],type)
  }
})

test('wide, curved and portrait map surfaces preserve the source aspect ratio without clamping',()=>{
  for(const [w,h] of [[.195,.187],[.204,.168],[.232,.117],[.248,.078],[.164,.173],[.264,.102]]){
    const m=new Mesh()
    monitor(m,0,0,-1,w,h,47,.75)
    const u=[],v=[]
    for(let i=0;i<m.count*6;i+=6)if(m.u[i+3]>>>24===47){
      const [a,b]=uv(m.u[i+5])
      u.push(a);v.push(b)
      assert.ok(a>0&&a<1&&b>.04&&b<.96)
    }
    const ratio=(Math.max(...u)-Math.min(...u))*1.3/(Math.max(...v)-Math.min(...v))
    assert.ok(Math.abs(ratio/(w/h)-1)<.005)
  }
})

test('changing seat, colour and driver state reuses the steering mesh and never keeps the previous dashboard',()=>{
  const {a,parts,dropped}=renderer()
  const p=vehicle('m4')
  a.cockpit(p,ID)
  const stationary=parts.splice(0)
  const before=a.interior
  Object.assign(p,{passenger:'친구',steer:.9,speed:30,passengerOutfit:1})
  a.cockpit(p,ID)
  assert.equal(a.interior,before)
  assert.equal(parts.length,stationary.length+1)
  assert.equal(parts[1].m,stationary[1].m)
  assert.notDeepEqual(parts[1].pose,stationary[1].pose)
  assert.ok(parts[3].pose.every((value,i)=>value===before.passenger[i]))
  parts.length=0
  p.damage=[-.23,-2.3,.06,.3];a.cockpit(p,ID)
  assert.equal(a.interior,before)
  assert.equal(parts[2].damage,p.damage)
  assert.ok(parts.filter(({damage})=>damage).length===1,'only the bonnet is dented')
  const live=parts.splice(0)
  a.cockpit(p,ID,false)
  assert.equal(parts.length,4,'a clear inspection view keeps the passenger')
  assert.deepEqual(parts,live.slice(0,4))
  assert.ok(live.length>parts.length,'driver hands return in first person')
  const prev=before.parts[2]
  p.color='#1563ae';a.cockpit(p,ID)
  assert.deepEqual(dropped,before.parts)
  assert.notEqual(a.interior.parts[2],prev)
  const colors=m=>new Set(Array.from({length:m.count},(_,j)=>m.u[6*j+4]))
  assert.ok(colors(prev).has(0xb16533))
  assert.ok(colors(a.interior.parts[2]).has(0x1563ae))
  a.cockpit(vehicle('sedan'),ID)
  const sedan=a.interior
  a.cockpit(vehicle('police'),ID)
  assert.notEqual(a.interior.key,sedan.key)
  assert.equal(dropped.length,9)
})

test('rear-view geometry covers the sport bulkhead, rear benches, three-row SUVs and the full bus aisle',()=>{
  const {a,parts}=renderer()
  for(const [type,rows] of [['x5',2],['sf90',1],['truck',1],['ev9',3],['carnival',3],['bus',7]]){
    const fit=cabinSeating(type)
    assert.equal(fit.rows,rows)
    const rear=rearLength(fit)
    assert.ok(rear>(rows===7?8:rows===3?2:rows===2?1.3:.82))
    parts.length=0;a.cockpit(vehicle(type),ID)
    const c=parts[0].m
    let pads=0,tall=0
    for(let i=0;i<c.count*6;i+=6){
      const z=c.f[i+2],y=c.f[i+1]
      if(z>.57&&y>-.56&&y<-.03&&c.u[i+3]>>>24===51)pads++
      if(z>7&&y>.255)tall++
    }
    if(rows>1)assert.ok(pads>80,type)
    if(type==='bus')assert.ok(tall>100)
  }
})

test('the fitted stripe follows the exterior into the driving camera without rebuilding on unrelated tuning',()=>{
  for(const type of ['m4','x5','countryman','m4c','ev6']){
    const {a}=renderer(),car=vehicle(type)
    const inks=[0xf4f2e5,0x272d33,0xc5ee43]
    const bonnets=[]
    for(const wrap of [0,1,2,3]){
      car.tune=wrap<<4;a.cockpit(car,ID)
      const m=a.interior.parts[2]
      const ink=new Set()
      for(let i=0;i<m.count*6;i+=6)if(m.f[i+2]<-1&&m.u[i+3]>>>24===1)ink.add(m.u[i+4])
      bonnets.push(m)
      if(wrap)assert.ok(ink.has(inks[wrap-1]),type+' stripe '+wrap)
      car.tune|=1<<9;a.cockpit(car,ID)
      assert.equal(a.interior.parts[2],m)
    }
    assert.equal(new Set(bonnets).size,4)
  }
})

test('the 911 Cabriolet has two rear seats even though its GT3 RS donor uses a bulkhead',()=>{
  const {a,parts}=renderer()
  assert.equal(cabinSeating('gt3rs').rows,1)
  for(const type of ['cabrio','dawn','m4c']){
    assert.equal(cabinSeating(type).rows,2)
    parts.length=0;a.cockpit(vehicle(type),ID)
    const c=parts[0].m,bays=new Set()
    const paint=parseInt(designFor(type).seat.slice(1),16)
    for(let i=0;i<c.count*6;i+=6){
      if(c.f[i+2]>.97&&c.f[i+1]>-.19&&c.u[i+4]===paint)
        bays.add(Math.sign(c.f[i]-.38))
    }
    assert.equal(bays.size,2,type)
  }
})
