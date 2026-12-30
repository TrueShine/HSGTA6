import test from 'node:test'
import assert from 'node:assert/strict'
import {world as w} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'
import {look,wrap,TAU} from '../public/src/math.js'
import {dragonRide as ride,dragonStats,dragonDistance,dragonCamera,dragonSeat,dragonLength,trackAt,trackFrame,carSpacing,dragonZones,dragonHighlight,localPoint} from '../public/src/dragon.js'
import {dragonStructure} from '../public/src/dragon-structure.js'
import {drawDragon} from '../public/src/dragon-art.js'

const {duration,board}=ride
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
test('the wooden coaster climbs, releases, banks and brakes back onto the same station rails',()=>{
  assert.ok(dragonLength>1330&&dragonLength<1370)
  assert.ok(dragonStats.height>57&&dragonStats.drop>67&&dragonStats.drop<71)
  assert.ok(dragonStats.maxSpeed>115&&dragonStats.maxSpeed<120)
  assert.equal(dragonDistance(-10),0);assert.equal(dragonDistance(1),0)
  assert.equal(dragonDistance(duration+5),dragonLength)
  assert.equal(trackAt(0).speed,0)
  assert.deepEqual(trackAt(0),trackAt(dragonLength))
  let previous=0,bank=0,max=0
  for(let t=0;t<=duration;t+=.04){
    const d=dragonDistance(t),a=trackAt(d),b=trackAt(previous)
    assert.ok(d>=previous&&d-previous<=1.31)
    assert.ok(gap(a,b)<=1.31)
    const m=trackFrame(d),n=trackFrame(previous)
    for(const j of [0,4,8])assert.ok(Math.hypot(...[0,1,2].map(i=>m[j+i]-n[j+i]))<.14)
    assert.ok(Math.abs(a.pitch-b.pitch)<.08)
    for(let i=1;i<6;i++){
      const p=trackAt(d-(i-1)*carSpacing),q=trackAt(d-i*carSpacing)
      assert.ok(Math.abs(gap(p,q)-carSpacing)<.03)
    }
    bank=Math.max(bank,Math.abs(a.roll));max=Math.max(max,a.speed*3.6)
    previous=d
  }
  assert.ok(bank>.9&&bank<1.1&&max>111)
  assert.ok(trackAt(dragonDistance(20)).pitch>.5)
  assert.ok(trackAt(dragonDistance(dragonStats.crest+2.4)).pitch< -1)
  assert.equal(trackAt(dragonDistance(duration-.5)).speed,0)
})
test('the rails, every car and both views invert in a vertical loop and a separate heartline roll',()=>{
  assert.deepEqual(dragonZones.map(t=>t.id),['loop','roll'])
  assert.equal(dragonHighlight('bad'),0)
  for(const {from,to,id} of dragonZones){
    const start=dragonHighlight(id)
    assert.ok(dragonDistance(start)<from-60&&Math.abs(dragonDistance(start+3.5)-from)<.01)
    let phase,turn=0,low=Infinity,high=-Infinity,down=0
    for(let s=from;s<=to;s+=.25){
      const m=trackFrame(s),p=trackAt(s)
      const angle=id==='loop'?Math.atan2(m[6],m[5]):Math.atan2(-m[1],m[5])
      if(phase!==undefined)turn+=wrap(angle-phase)
      phase=angle
      low=Math.min(low,p.y);high=Math.max(high,p.y)
      if(m[5]<-.85)down+=.25
      assert.ok(p.speed>14)
      const a=trackFrame(s-1),b=trackFrame(s+1)
      const load=[0,1,2].reduce((acc,i)=>acc+(a[8+i]-b[8+i])*p.speed**2/19.62*m[4+i],m[5])
      assert.ok(load>-.7&&load<4.9)
    }
    assert.ok(Math.abs(Math.abs(turn)-TAU)<.55&&down>10)
    if(id==='loop')assert.ok(high-low>40)
    for(let slot=0;slot<ride.slots;slot++){
      const inverted=[]
      for(let t=start+3;t<=start+12;t+=.025){
        const d=dragonDistance(t),s=d-carSpacing*Math.floor(slot/2)
        if(s<from||s>to||trackFrame(s)[5]>-.94)continue
        const seat=dragonSeat(d,slot)
        assert.ok(seat.y<trackAt(s).y-.6)
        for(const fp of [true,false])assert.ok(dragonCamera(t,slot,fp,.48).viewUp[1]<-.93)
        inverted.push(t)
      }
      assert.ok(inverted.length>=10)
    }
  }
})

test('steel support legs leave room for passengers under both inverted spines',()=>{
  const {sectors}=dragonStructure(w)
  const supports=sectors.flatMap(v=>v.supports)
  assert.ok(supports.length>=10)
  for(const {from,to} of dragonZones){
    for(let s=from-6;s<to+6;s+=.5){
      const center=localPoint(trackFrame(s),0,1.2,0)
      for(const {posts} of supports)for(const {base,top} of posts){
        const t=(center[1]-base[1])/(top[1]-base[1])
        if(t<0||t>1)continue
        const delta=i=>center[i]-base[i]-t*(top[i]-base[i])
        assert.ok(Math.hypot(delta(0),delta(2))>1.8)
      }
    }
  }
})
test('a whole lap clears the terrain, roads, homes and nonadjacent track segments',()=>{
  const rail=[]
  for(let s=0;s<dragonLength;s+=2){
    const p=trackAt(s)
    assert.ok(w.inside(p.x,p.z)&&!w.wet(p.x,p.z))
    assert.ok(p.y-w.height(p.x,p.z)>3.1)
    assert.ok(!w.nearest(p.x,p.z,15))
    // hitBuilding includes the supports themselves. Check surveyed footprints separately.
    assert.ok(w.homes.near(p.x,p.z,15).every(b=>b.x1<p.x-10||b.z1<p.z-10||b.x0>p.x+10||b.z0>p.z+10))
    for(let j=0;j<rail.length;j++){
      const ds=s-j*2
      if(ds>15&&dragonLength-ds>15)assert.ok(gap(p,rail[j])>12)
    }
    rail.push(p)
  }
  assert.equal(w.blocked(board.x,board.z,.7),'')
  assert.equal(w.isPracticePavement(board.x,board.z),true)
  const {sectors,solids}=dragonStructure(w)
  assert.ok(solids.length>400)
  for(const {ring,height} of solids){
    const x=(ring[0]+ring[4])/2,z=(ring[1]+ring[5])/2
    assert.ok(height>0&&w.blocked(x,z,.2))
    assert.ok(!w.nearest(x,z,10)&&!w.wet(x,z))
  }
  const trees=sectors.flatMap(s=>s.trees)
  assert.ok(trees.length>250)
  assert.ok(trees.every(t=>rail.every(p=>(p.x-t.x)**2+(p.z-t.z)**2>5.8**2)))
  for(let i=0;i<=30;i++){
    const t=i/30
    assert.equal(w.blocked(board.x+(988-board.x)*t,board.z+(1444-board.z)*t,.35),'')
  }
})
test('all twelve seats stay attached and both cameras look forward through the steep drop',()=>{
  for(let t=0;t<duration;t+=.29){
    const d=dragonDistance(t),seats=[]
    for(let i=0;i<12;i++){
      const p=dragonSeat(d,i)
      assert.ok(seats.every(q=>gap(p,q)>.8))
      seats.push(p)
      const m=trackFrame(d-carSpacing*Math.floor(i/2))
      for(const fp of [true,false]){
        const cam=dragonCamera(t,i,fp,i%2?.45:1.8)
        const {eye,target,viewUp}=cam
        assert.ok([...look(eye,target,viewUp),cam.fov,cam.fx,cam.fz].every(Number.isFinite))
        assert.ok(eye[1]-w.height(eye[0],eye[2])>1.6)
        if(fp){
          assert.ok(gap(p,{x:eye[0],y:eye[1],z:eye[2]})<1.1)
          const dot=eye.reduce((sum,v,k)=>sum+(v-target[k])*m[8+k],0)
          assert.ok(dot>13)
        }
      }
    }
  }
})
test('the station and train use cached meshes and scale down outside the ride and in low quality',()=>{
  const meshes=new Map(),signs=[],draws=[]
  const r={quality:1,push(mesh){draws.push(mesh.count)}}
  const actors={r,atlas:{writer:()=> (...args)=>signs.push(args[4])},geometry(key,build){
    if(!meshes.has(key)){
      const m=new Mesh();build(m)
      for(let i=0;i<m.count;i++)for(let j=0;j<3;j++)assert.ok(Number.isFinite(m.f[6*i+j]),key)
      meshes.set(key,m)
    }
    return meshes.get(key)
  }}
  const view=(p,t)=>{
    draws.length=0;drawDragon(actors,w,p,t,{id:'dragon',slot:0,start:0,firstPerson:true},[{id:'dragon',slot:1,outfit:2,start:0}])
    return draws.reduce((a,b)=>a+b,0)
  }
  assert.equal(view({x:-800,z:10},0),0)
  const high=view(ride,0),count=meshes.size
  assert.ok(high>25000&&high<520000)
  assert.equal(view(ride,0),high);assert.equal(count,meshes.size)
  assert.ok(signs.includes('청룡열차')&&signs.includes('화순 별빛랜드'))
  assert.ok(meshes.has('dragon-rider-2'))
  r.quality=0;assert.ok(view(ride,0)<high)
  for(let t=0;t<duration;t+=1.7){
    const n=view(trackAt(dragonDistance(t)),t)
    assert.ok(n>25000&&n<420000)
  }
})
