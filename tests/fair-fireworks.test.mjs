import test from 'node:test'
import assert from 'node:assert/strict'
import {drawFireworks,fireworkAt} from '../public/src/fair-fireworks.js'
import {world} from './fixture.mjs'
import {BumperGame,arenaFloor} from '../public/src/bumper-visit.js'
import {newBumper} from '../public/src/bumper.js'
import {look,multiply,projection,screenPoint} from '../public/src/math.js'

const night={night:1,amber:.03,rain:0},dusk={night:.105,amber:1,rain:0}
const bumper={x:1054,y:54,z:1496},station={x:954,y:57,z:1444},ranch={x:1015,y:54,z:1496}
test('bursts reach a nearby listener first, soften at distance and do not catch up after a clock jump',()=>{
  const near={x:975,z:1306},far={x:975,z:1650}
  const close=fireworkAt(1.8,1.9,near,night)
  const distant=fireworkAt(2.65,2.72,far,dusk)
  assert.ok(close>distant&&distant>.15)
  assert.equal(fireworkAt(1.8,1.9,far,night),0)
  assert.equal(fireworkAt(1.8+36,1.9+36,near,night),close)
  assert.equal(fireworkAt(1,6,near,night),0)
  assert.equal(fireworkAt(1.9,1.8,near,night),0)
  assert.equal(fireworkAt(1.8,1.9,near,{night:0,amber:.064}),0)
  assert.equal(fireworkAt(1.8,1.9,{x:0,z:0},night),0)
})
function scene(){
  const stats={allocate:0,upload:0,push:0,bytes:null,capacity:0}
  const gl={ARRAY_BUFFER:34962,DYNAMIC_DRAW:35048,bindBuffer(){},
    bufferData(target,bytes,usage){assert.equal(usage,this.DYNAMIC_DRAW);stats.allocate++;stats.capacity=bytes},
    bufferSubData(target,offset,bytes,first,length){
      assert.equal(offset,0);assert.ok(length<=stats.capacity&&length>0)
      stats.bytes=bytes.slice(first,first+length);stats.upload++
    }}
  return {w:world,stats,r:{gl,upload(m){assert.equal(m.count,0);return {count:0,vbo:{}}},push(m,model,shadow){
    assert.equal(shadow,false);assert.equal(m.count*24,stats.bytes.length);stats.push++
  }}}
}
function frame(actor,time,p=bumper,light=night,quality=1){
  const n=drawFireworks(actor,p,time,light,quality)
  if(!n)return null
  const bytes=actor.stats.bytes
  assert.equal(n*72,bytes.length)
  return {xyz:new Float32Array(bytes.buffer),packed:new Uint32Array(bytes.buffer),bytes,n}
}
function bounds(f){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  for(let i=0;i<f.xyz.length;i+=6){
    assert.equal(f.packed[i+3]>>>24,3)
    for(let k=0;k<3;k++){
      lo[k]=Math.min(lo[k],f.xyz[i+k]);hi[k]=Math.max(hi[k],f.xyz[i+k])
    }
  }
  return {lo,hi}
}
// Midpoint of the two opposing vertices at the base of the first ribbon.
const mid=(f,i=0)=>[0,1,2].map(k=>(f.xyz[i*6+k]+f.xyz[(i+1)*6+k])/2)

test('bright day, distant map and show intervals incur zero rendering or allocation',()=>{
  const a=scene()
  for(const time of [32,35.9,-1,NaN])assert.equal(frame(a,time),null)
  assert.equal(frame(a,3,bumper,{night:0,amber:.064,rain:0}),null)
  assert.equal(frame(a,3,bumper,{night:.31,amber:0,rain:1}),null)
  assert.equal(frame(a,3,{x:0,z:0}),null)
  assert.deepEqual(a.stats,{allocate:0,upload:0,push:0,bytes:null,capacity:0})
})

test('show geometry agrees across servers, clocks, backwards seeks and quality levels',()=>{
  const a=scene(),b=scene()
  for(const t of [1,1.65,2.75,8.5,15.75,25.75]){
    const main=frame(a,t),other=frame(b,36*46892211+t),low=frame(b,t,bumper,night,0)
    assert.deepEqual(main.bytes,other.bytes)
    assert.deepEqual(frame(a,t-36).bytes,main.bytes)
    assert.ok(low.n<=main.n)
    assert.ok(Math.hypot(...mid(main).map((v,i)=>v-mid(low)[i]))<.0002)
    if(t>2){
      const b0=bounds(main),b1=bounds(low)
      for(let k=0;k<3;k++)assert.ok(Math.abs(b0.hi[k]-b1.hi[k])<8&&Math.abs(b0.lo[k]-b1.lo[k])<8,`t=${t}, axis=${k}, normal=${b0.lo[k]}..${b0.hi[k]}, low=${b1.lo[k]}..${b1.hi[k]}`)
    }
  }
  assert.equal(a.stats.allocate,1);assert.equal(b.stats.allocate,1)
})

test('each location sees a rising comet, gold bloom, two-tone peony, broad drooping willow and finale',()=>{
  const a=scene()
  for(const who of [bumper,station,ranch]){
    const low=bounds(frame(a,.28,who)),high=bounds(frame(a,1.52,who))
    assert.ok(high.hi[1]>low.hi[1]+25&&high.hi[1]<120)
    const gold=frame(a,3.2,who,dusk),peony=frame(a,8.7,who),young=bounds(frame(a,14.5,who)),old=bounds(frame(a,16.7,who))
    const one=bounds(gold),two=bounds(peony),finale=bounds(frame(a,25.75,who))
    assert.ok(one.hi[0]-one.lo[0]>38&&one.hi[1]-one.lo[1]>38)
    assert.ok(two.hi[0]-two.lo[0]>30&&one.hi[0]<two.hi[0]-18)
    assert.ok(old.lo[1]<young.lo[1]-8&&old.hi[0]-old.lo[0]>35)
    assert.ok(finale.lo[0]<960&&finale.hi[0]>1030)
    assert.ok(one.hi[1]>world.height(who.x,who.z)+65)
    let rose=false,blue=false,goldBlue=false
    for(let i=4;i<peony.packed.length;i+=6){
      const c=peony.packed[i],r=c>>16,g=(c>>8)&255,b=c&255
      rose||=r>g*1.38&&r>b*1.11;blue||=b>r*1.2&&g>r*1.05
    }
    for(let i=4;i<gold.packed.length;i+=6)goldBlue||=(gold.packed[i]&255)>(gold.packed[i]>>16)*1.2
    assert.ok(rose&&blue&&!goldBlue)
  }
})

test('viewer-dependent ribbon width preserves synchronized centre lines and rain dims the sparks',()=>{
  const a=scene(),t=3.3
  const fair=frame(a,t,bumper),train=frame(a,t,station),wet=frame(a,t,bumper,{...night,rain:1})
  const p=mid(fair),q=mid(train)
  assert.ok(Math.hypot(...p.map((v,i)=>v-q[i]))<.0001)
  let dry=0,rain=0
  for(let i=4;i<fair.packed.length;i+=6){dry+=fair.packed[i]>>16;rain+=wet.packed[i]>>16}
  assert.ok(rain/dry>.45&&rain/dry<.60)
})

test('every active frame shares a bounded GPU buffer and a single draw including the three-shell finale',()=>{
  const a=scene();let peak=0,quiet=0
  for(let i=0;i<360;i++){
    const before=a.stats.push
    const n=drawFireworks(a,bumper,i/10,night,1)
    peak=Math.max(peak,n);if(!n)quiet++
    assert.equal(a.stats.push-before,n?1:0)
  }
  assert.ok(peak>1500&&peak<5700)
  assert.ok(quiet>55)
  assert.equal(a.stats.allocate,1)
  assert.equal(a.stats.upload,a.stats.push)
})

test('the north peony enters the unmodified starting bumper camera and the western shell frames the coaster entrance',()=>{
  const a=scene(),p={...newBumper(0),y:arenaFloor(world).y,speed:0},aspect=16/9
  const bumperCam=BumperGame.prototype.camera.call({g:{player:p},arena:{y:p.y},car:{hit:0},t:0},false,aspect)
  for(const [pose,time,cam] of [[p,8.95,bumperCam],[station,20.15,{eye:[969,59,1453.5],target:[669,96,1441],fov:1}]]){
    const f=frame(a,time,pose),matrix=multiply(projection(cam.fov,aspect,.1,1200),look(cam.eye,cam.target))
    let visible=0
    for(let i=0;i<f.xyz.length;i+=6){
      const q=screenPoint(matrix,f.xyz[i],f.xyz[i+1],f.xyz[i+2])
      if(q.w>0&&Math.abs(q.x)<.97&&Math.abs(q.y)<.98)visible++
    }
    assert.ok(visible>f.n*3*.15,`time=${time} visible=${visible}/${f.n*3}`)
  }
})
