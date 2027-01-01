import test from 'node:test'
import assert from 'node:assert/strict'
import {cabinFit,buildRoadCabin,drawRoadCabin} from '../public/src/panoramic-cabin.js'
import {specs} from '../public/src/actors.js'
import {buildSeatedDriver,steeringHub} from '../public/src/people.js'
import {fleet,specialFleet} from '../public/src/fleet.js'
import {buildCar} from '../public/src/vehicles.js'
import {buildX5} from '../public/src/x5.js'
import {buildBus} from '../public/src/buses.js'
import {buildCountryman} from '../public/src/countryman.js'
import {buildRexton} from '../public/src/rexton.js'
import {buildMorning} from '../public/src/morning.js'
import {buildSportage} from '../public/src/sportage.js'
import {buildPoliceCar} from '../public/src/police-car.js'
import {Mesh} from '../public/src/mesh.js'
import {openWindows} from '../public/src/fleet-glass.js'
import {ID,pose,multiply} from '../public/src/math.js'

const otherCabins=['sport','dawn','m4c','cabrio',...Object.keys(specialFleet)]
const types=[...Object.keys(specs).filter(type=>!otherCabins.includes(type)),'police']
const legacy={x5:buildX5,countryman:buildCountryman,rexton:buildRexton,sportage:buildSportage,
  morning:buildMorning,bus:m=>buildBus(m,'220',''),police:m=>buildPoliceCar(m,()=>{})}
function make(build){const mesh=new Mesh();build(mesh);return mesh}
function skin(type){
  const build=legacy[type]||fleet[type]?.build||((m,color)=>buildCar(m,color,type))
  return make(m=>build(m,'#918c93'))
}
function point(model,p){
  return [0,1,2].map(k=>model[k]*p[0]+model[4+k]*p[1]+model[8+k]*p[2]+model[12+k])
}
// Actual surface crossings along an axis. Only a triangle that contains
// the eye's transverse coordinates can count as a visible window or roof.
function through(mesh,axis,p){
  const a=(axis+1)%3,b=(axis+2)%3,hits=[],{f,u}=mesh
  for(let j=0;j<mesh.count*6;j+=18){
    const ax=f[j+a+6]-f[j+a],ay=f[j+b+6]-f[j+b],bx=f[j+a+12]-f[j+a],by=f[j+b+12]-f[j+b]
    const dx=p[a]-f[j+a],dy=p[b]-f[j+b],d=ax*by-ay*bx
    if(Math.abs(d)<1e-9)continue
    const first=(dx*by-dy*bx)/d,second=(ax*dy-ay*dx)/d
    if(first<0||second<0||first+second>1)continue
    const at=f[j+axis]+first*(f[j+axis+6]-f[j+axis])+second*(f[j+axis+12]-f[j+axis])
    hits.push([at,u[j+3]>>>24])
  }
  return hits
}
function seat(fit,side){
  const driver=side===-1
  return pose(driver?-fit.x:fit.passengerX,fit.y,driver?fit.z:fit.passengerZ,0,fit.rake,0,fit.scale)
}
const isGlass=mat=>mat===2||mat===43

// Bin the actual exterior triangles in plan view. A point in a head restraint,
// for instance, must fit under the sloping roof at its own lateral position.
function roofAt(mesh){
  const cells=new Map(),cell=v=>Math.floor(v*5),{f}=mesh
  for(let j=0;j<mesh.count*6;j+=18){
    const x=f[j],y=f[j+1],z=f[j+2],dx=f[j+6]-x,dz=f[j+8]-z,ex=f[j+12]-x,ez=f[j+14]-z
    const det=dx*ez-dz*ex
    if(Math.abs(det)<1e-9)continue
    const tri=[x,z,dx,dz,ex,ez,det,y,f[j+7]-y,f[j+13]-y]
    for(let a=cell(Math.min(x,x+dx,x+ex));a<=cell(Math.max(x,x+dx,x+ex));a++){
      for(let b=cell(Math.min(z,z+dz,z+ez));b<=cell(Math.max(z,z+dz,z+ez));b++){
        const key=a*128+b
        if(!cells.has(key))cells.set(key,[])
        cells.get(key).push(tri)
      }
    }
  }
  return (x,z)=>{
    let top=-Infinity
    for(const [ox,oz,dx,dz,ex,ez,det,y,dh,eh] of cells.get(cell(x)*128+cell(z))||[]){
      const a=((x-ox)*ez-(z-oz)*ex)/det,b=((z-oz)*dx-(x-ox)*dz)/det
      if(a>=-.00001&&b>=-.00001&&a+b<=1.00001)top=Math.max(top,y+a*dh+b*eh)
    }
    return top
  }
}

test('every fixed-roof road model has a bounded, coloured cabin and the existing open cars keep their own seats',()=>{
  const meshes=new Set()
  for(const type of types){
    const fit=cabinFit(type),m=make(m=>buildRoadCabin(m,type))
    assert.ok(fit,type);assert.equal(fit,cabinFit(type));assert.equal(fit.type,type)
    assert(m.count/3>1100&&m.count/3<=2500,type+' triangle budget')
    const materials=new Set()
    for(let i=0;i<m.count*6;i+=6){
      const [x,y,z]=m.f.subarray(i,i+3)
      assert(Number.isFinite(x+y+z)&&Math.abs(x)<=fit.halfWidth+.035&&y>0,type+' interior bounds')
      assert(z>=Math.min(fit.front-.065,fit.mirror.z-.09)&&z<=fit.back+.07,type+' longitudinal bounds')
      materials.add(m.u[i+3]>>>24)
    }
    assert(materials.has(51)&&materials.has(6),type+' leather and brightwork')
    if(fit.style==='bucket'||fit.style==='bolster')assert(materials.has(52),type+' bucket shell')
    if(fit.style==='lounge')assert(materials.has(53),type+' door inlay')
    meshes.add(Buffer.from(m.data).toString('base64'))
  }
  assert.equal(meshes.size,types.length,'each shell has its own fitted interior')
  for(const id of [...otherCabins,'unregistered']){
    assert.equal(cabinFit(id),null)
    assert.equal(make(m=>buildRoadCabin(m,id)).count,0)
    drawRoadCabin(null,null,{type:id},0,true)
  }
})

test('driver eyes line up with both the windscreen and side glass and stay ahead of the seat back',()=>{
  const driver=make(m=>buildSeatedDriver(m,0))
  for(const type of types){
    const fit=cabinFit(type),shell=skin(type),trim=make(m=>buildRoadCabin(m,type))
    const hips=seat(fit,-1),eye=point(hips,[0,.737,-.030])
    const front=through(shell,2,eye).filter(([z,mat])=>z<eye[2]&&isGlass(mat))
    const flank=through(shell,0,eye).filter(([x,mat])=>x<eye[0]&&isGlass(mat))
    assert(front.length,type+' looks through the windscreen')
    assert(flank.length,type+' looks through driver side glass')
    assert(!through(trim,2,eye).some(([z])=>z<eye[2]),type+' dash stays below the eyes')
    assert(!through(trim,0,eye).some(([x])=>x<eye[0]),type+' inner door stays below the eyes')
    const roof=through(shell,1,eye).filter(([y])=>y>eye[1]).sort((a,b)=>a[0]-b[0])[0]?.[0]
    let skull=-Infinity
    for(let i=0;i<driver.count*6;i+=6)skull=Math.max(skull,point(hips,driver.f.subarray(i,i+3))[1])
    assert(roof>skull+.004,type+' has headroom')
  }
})

test('close-up glazing opens the backing sheet along the real driver sightlines on every closed vehicle',()=>{
  const failed=[]
  for(const type of types){
    const fit=cabinFit(type),shell=skin(type),initial=shell.count
    const eye=point(seat(fit,-1),[0,.737,-.030])
    const glass=openWindows(shell,type,specs[type==='police'?'sedan':type])
    assert.ok(glass.count>0&&glass.count%3===0,type+' glazing')
    assert.ok(shell.count>initial*.47&&shell.count<initial*2.9,type+' shell stays bounded')
    for(let j=0;j<glass.count*6;j+=6){
      assert.ok([54,55].includes(glass.u[j+3]>>>24))
      const pack=glass.u[j+5],h=pack>>>16,t=pack&65535
      assert.ok(h<=1024&&(t<=1024||t>=2048&&t<=3072),type+' film projection')
    }
    for(const axis of [0,2]){
      const panes=through(glass,axis,eye).filter(([v])=>v<eye[axis])
      if(!panes.length){failed.push(type+' missing '+axis);continue}
      const limit=Math.min(...panes.map(([v])=>v))-.012
      const blocked=through(shell,axis,eye).filter(([v])=>v<eye[axis]&&v>=limit)
      if(blocked.length)failed.push(type+' blocked '+axis+' '+JSON.stringify(blocked))
    }
  }
  assert.deepEqual(failed,[])
})

test('side windows keep paint, small lamps, mirrors and the opposite door intact',()=>{
  const m=new Mesh()
  m.quad([-.8,.7,.5],[-.8,1.4,.5],[-.8,1.4,-.5],[-.8,.7,-.5],'#23323e',2)
  for(const x of [-.79,.8])m.quad([x,.41,-1],[x,1.5,-1],[x,1.5,1],[x,.41,1],'#646d73',1)
  m.box(1.07,1.18,-.17,.16,.08,.15,'#77aaaa',2)
  m.box(-.71,.71,-.1,.02,.04,.11,'#e44a33',4)
  const glass=openWindows(m,'sedan',specs.sedan)
  assert.equal(glass.count,6)
  const visible=(y,z)=>through(m,0,[0,y,z])
  assert.ok(!visible(1,.15).some(([x])=>x<0))
  assert.ok(visible(1,.15).some(([x])=>x>.7))
  assert.ok(visible(1,.72).some(([x])=>x<0))
  assert.ok(visible(.71,-.09).some(([,mat])=>mat===4))
  assert.ok(visible(1.18,-.18).some(([,mat])=>mat===2))
})

test('interior trim and both riders fit under the exterior across the whole glasshouse',()=>{
  const driver=make(m=>buildSeatedDriver(m,0)),rider=make(m=>buildSeatedDriver(m,2,true)),errors=[]
  for(const type of types){
    const fit=cabinFit(type),shell=skin(type),heights=roofAt(shell),trim=make(m=>buildRoadCabin(m,type))
    for(const [label,mesh,frame] of [['trim',trim,ID],['driver',driver,seat(fit,-1)],['passenger',rider,seat(fit,1)]]){
      const points=new Set();let excess=0,at
      for(let j=0;j<mesh.count*6;j+=6){
        const key=mesh.f.subarray(j,j+3).join(',')
        if(points.has(key))continue
        points.add(key)
        const p=point(frame,mesh.f.subarray(j,j+3)),d=p[1]-heights(p[0],p[2])
        if(type==='bus'&&d===Infinity){
          // The original bus has an open seam between the top of the
          // front glass and the roof. Verify these points in both horizontal sections.
          const across=through(shell,0,p),along=through(shell,2,p)
          const enclosed=(hits,value)=>hits.some(([v])=>v<value)&&hits.some(([v])=>v>value)
          if(enclosed(across,p[0])&&enclosed(along,p[2]))continue
        }
        if(d>excess){excess=d;at=p}
      }
      if(excess>.011)errors.push([type,label,excess.toFixed(3),at.map(k=>+k.toFixed(3))])
    }
  }
  assert.equal(errors.length,0,errors.map(e=>e.join(" ")).join("\n"))
})

test('rear-view mounts follow the actual windscreen slope, with reflective glass and stowed visors',()=>{
  for(const type of types){
    const fit=cabinFit(type),shell=skin(type),m=make(m=>buildRoadCabin(m,type))
    const {x,y,z,lean,visorY,visorZ}=fit.mirror
    for(const dh of [-.013,0,.013]){
      const sample=[x,y+dh,z],padDepth=z+lean*dh+.010
      const front=through(shell,2,sample).filter(([d,mat])=>d<fit.z&&isGlass(mat)).sort((a,b)=>a[0]-b[0])[0][0]
      // The back of the adhesive pad sits just inside the glass. Upper
      // and lower edges follow the windshield slope in each model.
      assert(padDepth-front>-.002&&padDepth-front<.030,type+' mirror mount gap')
      assert(through(m,2,sample).some(([d])=>Math.abs(d-padDepth)<.011),type+' glued shoe')
    }
    const glass=[]
    for(let i=0;i<m.count*6;i+=6)if(m.u[i+4]===0x9cacb1&&m.u[i+3]>>>24===6)
      glass.push(Array.from(m.f.subarray(i,i+3)))
    assert(glass.length>=24,type+' mirror face')
    const w=Math.max(...glass.map(p=>p[0]))-Math.min(...glass.map(p=>p[0]))
    const h=Math.max(...glass.map(p=>p[1]))-Math.min(...glass.map(p=>p[1]))
    assert(w>.18&&w<.35&&h>.04&&h<.105,type+' interior mirror face size')
    assert(through(m,1,[type==='bus'?-.71:-fit.x,visorY,visorZ]).some(([at])=>at>visorY-.05&&at<visorY),type+' visor')
  }
})

test('rendered furniture, outfits, passenger locations and turning controls share the vehicle frame',()=>{
  const parts=new Map(),queue=[]
  const actors={r:{push:(part,m,s,brake,damage)=>queue.push({part,m,s,brake,damage})},
    geometry(key,build){if(!parts.has(key))parts.set(key,{key,m:make(build)});return parts.get(key)}}
  const body=pose(23,15,-4,.34,.19,.12)
  function draw(type,occupied,extra={}){
    queue.length=0
    const v={type,passenger:true,outfit:2,passengerOutfit:3,steer:0,damage:{dents:[]},...extra}
    drawRoadCabin(actors,body,v,6,occupied)
    return queue.slice()
  }
  for(const type of ['x5','fordgt','bus','semi','countryman','roadster','police']){
    const fit=cabinFit(type)
    const parked=draw(type,false),seated=draw(type,true),turning=draw(type,true,{steer:.72})
    assert.deepEqual(parked.map(r=>r.part.key),[seated[0].part.key,seated[1].part.key],type)
    assert.equal(parked[0].m,body);assert(parked[0].damage)
    assert.equal(parked[0].part,turning[0].part)
    assert.equal(parked[1].part,turning[1].part)
    assert.notDeepEqual(parked[1].m,turning[1].m)
    const rim=parked[1].part.m
    assert(through(rim,2,[.13,0,0]).length,type+' right hand meets a grip')
    if(type==='roadster')assert.equal(through(rim,2,[0,.085,0]).length,0,'open top of yoke')
    else assert(through(rim,2,[0,.131,0]).length,type+' closed rim')
    const driver=seated.find(r=>r.part.key==='seated-driver-2')
    const rider=seated.find(r=>r.part.key==='passenger-3')
    assert.deepEqual(driver.m,multiply(body,seat(fit,-1)))
    assert.deepEqual(rider.m,multiply(body,seat(fit,1)))
    assert.notDeepEqual(rider.m,driver.m)
    const arms=seated.find(r=>r.part.key.startsWith('driver-arms-'))
    assert.deepEqual(arms.m,multiply(driver.m,pose(...steeringHub)))
    const count=parts.size
    draw(type,true,{steer:.72});assert.equal(count,parts.size,'reuse '+type)
  }
  const patrol=draw('sedan',true,{patrol:true,passengerOutfit:999,outfit:-1})
  assert.equal(patrol[0].part.key,'road-cabin-police')
  assert(patrol.some(r=>r.part.key==='seated-driver-0'))
  assert(patrol.some(r=>r.part.key==='passenger-0'))
  assert(!draw('x5',true,{passenger:false}).some(r=>r.part.key.startsWith('passenger-')))
})

test('the passenger seat and exterior furniture use the selected driving-view leather and fascia inlay',async()=>{
  const {designFor}=await import('../public/src/cabin-design.js')
  const {cabinPassenger}=await import('../public/src/panoramic-cabin.js')
  const {cabinInlays}=await import('../public/src/road-cabin-instruments.js')
  function amount(mesh,hex,mat){
    const col=parseInt(hex.slice(1),16)
    let n=0
    for(let i=0;i<mesh.count*6;i+=6)if(mesh.u[i+4]===col&&mesh.u[i+3]>>>24===mat)n++
    return n
  }
  for(const type of types){
    const design=designFor(type),[inlay,material]=cabinInlays[design.inlay]
    const parked=make(m=>buildRoadCabin(m,type)),passenger=make(m=>cabinPassenger(m,design,1.58))
    assert(amount(parked,design.seat,51)>100,type+' external seat finish')
    assert(amount(passenger,design.seat,51)>100,type+' passenger seat finish')
    assert(amount(parked,inlay,material)>=36,type+' external fascia inlay')
  }
})

test('through-glass dashboard profiles follow the multi-screen, portrait and round console installations',async()=>{
  const {designFor}=await import('../public/src/cabin-design.js')
  const {roadInstruments}=await import('../public/src/road-cabin-instruments.js')
  function points(type){
    const m=make(m=>roadInstruments(m,cabinFit(type),designFor(type),1,0)),out=[]
    for(let i=0;i<m.count*6;i+=6)if(m.u[i+4]===0x1f2d36&&m.u[i+3]>>>24===2)out.push([...m.f.subarray(i,i+3)])
    assert.ok(out.length)
    return out
  }
  function extent(pts,k){const vals=pts.map(p=>p[k]);return Math.max(...vals)-Math.min(...vals)}
  const wide=points('model3'),vertical=points('roadster'),semi=points('semi'),twin=points('x5')
  assert(extent(wide,0)>2*extent(wide,1))
  assert(extent(vertical,1)>extent(vertical,0))
  assert(semi.every(p=>Math.abs(p[0])>.17)&&extent(semi,0)>.9)
  assert(extent(twin,0)>.65&&extent(twin,2)>.015)
  const oxford=points('countryman'),chiron=points('chiron')
  assert(extent(oxford.filter(p=>p[0]>-.14),0)>extent(chiron.filter(p=>p[0]>-.14),0))
})
