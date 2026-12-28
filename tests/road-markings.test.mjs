import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {roadMarkings,paintRuns,paintCrossing} from '../public/src/road-markings.js'

const plan=roadMarkings(world)
const junction=(x,z)=>world.junctions.find(n=>n.x===x&&n.z===z)
const painted=(s,side,at,p=plan)=>paintRuns(p,s,side).some(([a,b])=>a<=at&&at<=b)
const fromNode=(s,n,d)=>s.a===n?d:s.d-d

test('the driveway on Gwangdeok-ro interrupts the near kerb and retains the median and opposite edge',()=>{
  const n=junction(1131.2,166.9),gate=n.all.find(s=>s.kind===1)
  for(const s of n.all.filter(s=>s.name==='광덕로')){
    const sign=gate.a===n?1:-1,side=Math.sign((s.dx*gate.dz-s.dz*gate.dx)*sign)
    assert.equal(painted(s,side,fromNode(s,n,.8)),false)
    assert.equal(painted(s,side,fromNode(s,n,6)),true)
    assert.equal(painted(s,-side,fromNode(s,n,.8)),true)
    assert.equal(painted(s,0,fromNode(s,n,.8)),true)
  }
})

function bars(c){
  const rects=[]
  paintCrossing({save(){},restore(){},translate(){},rotate(){},fillRect(x,y,w,h){rects.push({x,y,w,h})}},c)
  return rects.filter(r=>r.w===.28)
}
test('each arm of Jungang-ro and Gwangdeok-ro gets one inbound stop bar, ahead of the lane dividers',()=>{
  const n=junction(1132.1,-46.1),crossings=plan.crossings.get(n)
  assert.equal(crossings.length,4)
  for(const c of crossings){
    const s=c.s,at=(c.x-s.ax)*s.dx+(c.z-s.az)*s.dz
    assert.equal(c.approach,s.b===n?1:-1)
    const stop=bars(c)
    assert.equal(stop.length,1)
    assert.equal(Math.sign(stop[0].x),-c.approach)
    for(let d=-4;d<=4;d+=.5)assert.equal(painted(s,0,at+d),false)
    assert.equal(painted(s,0,fromNode(s,n,19)),true)
  }
})
test('the one-way stop line spans all lanes on an arriving arm',()=>{
  const s={width:7.5,one:true},c={s,x:0,z:0,angle:0}
  assert.equal(bars({...c,approach:1})[0].h,s.width-.4)
  assert.equal(bars({...c,approach:-1}).length,0)
  assert.equal(bars({...c,approach:0}).length,1)
})

test('adjacent arms of the Jachisaem-ro roundabout have an open mouth where their asphalt overlaps',()=>{
  const j=junction(735.9,-61),s=j.all.find(a=>a.name==='자치샘로')
  const j2=junction(733.7,-53.7),near=j2.all.find(a=>a.name==='중앙로')
  // The two streets meet the ring at distinct points only 7.6 metres apart.
  assert.notEqual(s.b,near.a)
  assert.equal(painted(s,1,s.d-9),false)
  assert.equal(painted(near,1,9),false)
  assert.equal(painted(s,-1,s.d-9),true)
  assert.equal(painted(near,-1,9),true)
})

function survey(){
  const nodes=new Map(),segments=[]
  const point=(x,z)=>{
    const key=x+','+z
    if(!nodes.has(key))nodes.set(key,{x,z,all:[]})
    return nodes.get(key)
  }
  const add=(i,x,z,u,v,width=7)=>{
    const a=point(x,z),b=point(u,v),d=Math.hypot(u-x,v-z)
    const s={index:i,name:'',kind:3,flags:0,lanes:2,one:false,width,d,
      a,b,ax:x,az:z,bx:u,bz:v,dx:(u-x)/d,dz:(v-z)/d,circle:false}
    a.all.push(s);b.all.push(s);segments.push(s);return s
  }
  const w={segments,crossings:[],junctions:[],props:{near:()=>[]},viaducts:{surface:()=>0,groundSections:new Map()}}
  return {w,add,point}
}
test('a kerb-side crossing snaps to the asphalt and cuts all short segments behind the zebra',()=>{
  const {w,add}=survey()
  const left=add(1,-20,0,-2,0),first=add(1,-2,0,0,0),next=add(2,1.3,0,0,0),right=add(2,1.3,0,20,0)
  const lower=add(4,0,-12,0,12)
  w.crossings.push({s:first,x:0,z:2.9},{s:next,x:0,z:-2.6})
  const p=roadMarkings(w)
  assert.equal(p.allCrossings.length,1)
  assert.equal(p.allCrossings[0].z,0)
  assert.deepEqual(paintRuns(p,first,0),[])
  assert.deepEqual(paintRuns(p,next,0),[])
  assert.equal(painted(left,0,left.d-.8,p),false)
  assert.equal(painted(right,0,1.6,p),false)
  assert.equal(painted(right,0,4,p),true)
  assert.equal(painted(lower,0,12,p),true,'unconnected road on another level')
  const clipped={...right,ax:5,d:15}
  assert.deepEqual(paintRuns(p,clipped,0),[[0,15]])
})
test('both kerbs meet continuously at a surveyed bend and across reversed way direction',()=>{
  const {w,add}=survey()
  const a=add(1,0,0,10,0),b=add(2,18,6,10,0),p=roadMarkings(w)
  const end=(s,side)=>{
    const at=paintRuns(p,s,side)[0][1],off=side*(s.width/2-.17)
    return [s.ax+s.dx*at-s.dz*off,s.az+s.dz*at+s.dx*off]
  }
  for(const side of [-1,1]){
    const [x,z]=end(a,side),[u,v]=end(b,-side)
    assert.ok(Math.hypot(x-u,z-v)<.0001)
  }
})
test('district-wide paint ranges are finite, ordered and leave the majority of road length marked',()=>{
  let total=0,visible=0
  for(const s of world.segments){
    if(s.kind<2||s.circle||s.kind<3&&s.width<=6)continue
    for(const side of [-1,0,1]){
      total+=s.d
      let last=-Infinity
      for(const [a,b] of paintRuns(plan,s,side)){
        assert.ok(Number.isFinite(a+b)&&a>=last&&b-a>.0199)
        assert.ok(a>=-s.width*.6&&b<=s.d+s.width*.6)
        visible+=b-a;last=b
      }
    }
  }
  assert.ok(visible/total>.86&&visible/total<1)
  assert.equal(roadMarkings(world),plan)
})
