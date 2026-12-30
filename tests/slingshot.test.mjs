import assert from 'node:assert/strict'
import test from 'node:test'
import {slingshotRide as ride} from '../public/src/slingshot.js'
import {Mesh} from '../public/src/mesh.js'
import {inRing} from '../public/src/math.js'
import {world} from './fixture.mjs'

const near=(a,b,epsilon=.002)=>assert.ok(Math.abs(a-b)<epsilon,`${a} / ${b}`)
const xyz=p=>[p.x,p.y,p.z]
const difference=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const at=(frame,x,y,z)=>[0,1,2].map(i=>frame[i+12]+frame[i]*x+frame[i+4]*y+frame[i+8]*z)

test('six boarding positions occupy the dry northern fairground and keep the station approach clear',()=>{
  assert.equal(ride.slots,6)
  const {board}=ride
  assert.deepEqual(board,{x:1026,z:1392,heading:Math.PI,lift:0})
  for(const solid of ride.solids){
    assert.ok(solid.height>0)
    assert.equal(inRing(solid.ring,board.x,board.z),false)
    for(let i=0;i<solid.ring.length;i+=2){
      const x=solid.ring[i],z=solid.ring[i+1]
      assert.ok(x>=1004&&x<=1048&&z>=1365&&z<=1395)
      assert.ok(world.inside(x,z)&&!world.wet(x,z))
      assert.equal(world.nearest(x,z,2),null)
      assert.ok(world.buildings.every(b=>!inRing(b.ring,x,z)))
    }
  }
  assert.equal(world.blocked(board.x,board.z,.7),'')
  const idle=Array.from({length:ride.slots},(_,i)=>ride.seat(world,0,i))
  for(const [i,s] of idle.entries()){
    for(const other of idle.slice(i+1))assert.ok(difference(xyz(s),xyz(other))>.89)
    const dx=s.x-ride.x,dz=s.z-ride.z
    assert.ok(dx*Math.sin(s.heading)-dz*Math.cos(s.heading)>.89,'seat faces out')
    assert.deepEqual(s,ride.seat(world,ride.duration,i))
    assert.deepEqual(s,ride.seat(world,-1,i))
    assert.deepEqual(s,ride.seat(world,ride.duration+1,i))
  }
})

test('a fast release reaches a tilted apex and progressively smaller rebounds settle at the boarding pose',()=>{
  const dt=1/50,base=world.height(ride.x,ride.z),highs=[],lows=[]
  const heights=[]
  let peakSpeed=0,previous
  for(let i=0;i<=ride.duration/dt;i++){
    const t=i*dt,p=ride.seat(world,t,0),s=ride.status(t,0)
    near(s.height,p.y-base)
    assert.ok(s.speed>=0&&s.height>1.8)
    if(previous){
      const measured=difference(xyz(p),xyz(previous))/dt
      near(s.speed,measured,.44)
      assert.ok(measured<28)
    }
    peakSpeed=Math.max(peakSpeed,s.speed)
    heights.push(s.height)
    previous=p
  }
  for(let i=1;i<heights.length-1;i++){
    if(heights[i-1]<heights[i]&&heights[i]>heights[i+1])highs.push(heights[i])
    if(heights[i-1]>heights[i]&&heights[i]<heights[i+1])lows.push(heights[i])
  }
  assert.ok(highs.length>=4&&highs[0]>45&&peakSpeed>20)
  assert.ok(highs.every((h,i)=>i===0||h<highs[i-1]))
  assert.ok(lows.length>=3&&lows.every((h,i)=>i===0||h<lows[i-1]))
  assert.ok(Math.abs(ride.seat(world,5.45,0).y-ride.seat(world,5.45,3).y)>.9)
  assert.equal(ride.status(0).speed,0)
  assert.equal(ride.status(ride.duration).speed,0)
  assert.equal(ride.status(ride.duration).label,'도착')
})

test('both views follow the assigned rider while first-person aims up through the release',()=>{
  for(const aspect of [.48,1.78])for(let slot=0;slot<ride.slots;slot++)for(let t=0;t<=ride.duration;t+=.25){
    const seat=ride.seat(world,t,slot)
    for(const fp of [true,false]){
      const {eye,target,viewUp,fx,fz,fov}=ride.camera(world,t,slot,fp,aspect)
      assert.ok([...eye,...target,...viewUp,fx,fz,fov].every(Number.isFinite))
      near(Math.hypot(fx,fz),1)
      near(Math.hypot(...viewUp),1)
      const dir=target.map((v,i)=>(v-eye[i])/difference(target,eye))
      assert.ok(Math.abs(dir.reduce((n,v,i)=>n+v*viewUp[i],0))<.72)
      assert.ok(eye[1]>world.height(eye[0],eye[2])+.7)
      assert.ok(fov>.8&&fov<1.5)
      if(fp)near(difference(eye,[seat.x,seat.hipsY,seat.z]),Math.hypot(.74,.10))
      else{
        assert.ok(Math.abs(eye[2]-ride.z)>5,'keep the rider in front of the cables')
        assert.ok(difference(eye,xyz(seat))>7)
        assert.ok(difference(target,xyz(seat))<2)
      }
    }
  }
  const t=3,slot=1,c=ride.camera(world,t,slot,true)
  assert.ok(c.target[1]>c.eye[1]+2)
  assert.ok(c.fov>ride.camera(world,0,slot,true).fov)
})

test('rendered seats, passengers and four continuous elastic bands follow their attachment frames',()=>{
  const meshes=new Map(),draws=[],signs=[]
  const actors={geometry(key,build){
    if(!meshes.has(key)){const m=new Mesh();build(m);meshes.set(key,m)}
    return key
  },r:{push(key,frame){draws.push({key,frame})}},
  atlas:{writer:()=>((a,b,c,d,name)=>signs.push(name))}}
  const guests=[{slot:2,outfit:1,firstPerson:true},{slot:4,outfit:2}]
  ride.draw(actors,world,{x:3000,z:3000},3,guests)
  assert.equal(draws.length,0)
  for(const t of [0,.5,1.2,2.4,3.7,5.45,11.1,18.55,ride.duration]){
    draws.length=0
    ride.draw(actors,world,ride,t,guests)
    const seats=draws.filter(d=>d.key==='slingshot-seat'),capsule=draws.find(d=>d.key==='slingshot-capsule').frame
    assert.equal(seats.length,ride.slots)
    seats.forEach(({frame},i)=>{
      const p=ride.seat(world,t,i)
      near(difference(at(frame,0,0,0),[p.x,p.hipsY,p.z]),0)
    })
    const figures=draws.filter(d=>d.key.startsWith('fair-passenger-'))
    assert.equal(figures.length,1)
    assert.deepEqual(figures[0].frame,seats[4].frame)
    const bands=draws.filter(d=>d.key==='slingshot-band')
    assert.equal(bands.length,16)
    let i=0
    for(const side of [-1,1])for(const fore of [-1,1]){
      let end=[ride.x+side*17.65,world.height(ride.x,ride.z)+32.1,ride.z+fore*.63]
      for(let k=0;k<4;k++){
        const {frame}=bands[i++]
        near(difference(end,at(frame,0,0,0)),0)
        end=at(frame,0,1,0)
      }
      near(difference(end,at(capsule,side*2.04,.04,fore*.30)),0)
    }
  }
  assert.deepEqual(signs,['로켓 슬링샷','로켓 슬링샷'])
  assert.ok(meshes.size<=9)
  for(const m of meshes.values()){
    assert.ok(m.count>0&&m.count<26000)
    for(let i=0;i<m.count;i++)assert.ok(m.f.subarray(i*6,i*6+3).every(Number.isFinite))
  }
})
