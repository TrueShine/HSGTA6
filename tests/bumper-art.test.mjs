import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {drawBumpers,bumperColors,courtLampHeads} from '../public/src/bumper-art.js'
import {bumperFestival} from '../public/src/bumper-lights.js'
import {bumperSeat} from '../public/src/bumper-models.js'

const arena={x:1100,y:63,z:1470,halfWidth:15,halfDepth:10}
const car={x:1102,z:1467,heading:.4,slot:2,outfit:4,hit:0}
function capture(){
  const models=new Map(),drawn=[],labels=[]
  const actors={r:{push:(mesh,model)=>drawn.push({mesh,model})},
    atlas:{writer:m=>(a,b,c,d,title)=>{labels.push({a,b,c,d,title});m.quad(a,b,c,d,'#ffffff',8)}},
    geometry(key,build){
      if(!models.has(key)){
        const m=new Mesh()
        build(m);models.set(key,m)
      }
      return models.get(key)
    }}
  const draw=(cars,player=arena)=>{drawn.length=0;drawBumpers(actors,{},player,arena,cars)}
  const object=key=>drawn.find(o=>o.mesh===models.get(key))
  return {models,drawn,labels,draw,object}
}
test('the arena has a level floor, a low loading gate and two readable faces on its marquee',()=>{
  const s=capture();s.draw([])
  assert.equal(s.drawn.length,5)
  assert.ok(s.labels.every(l=>l.title==='별빛 범퍼카'))
  assert.equal(s.labels.length,2)
  assert.ok(s.labels[0].b[0]<s.labels[0].a[0]&&s.labels[1].b[0]>s.labels[1].a[0])
  const court=s.object('bumper-court-15x10')
  assert.deepEqual(Array.from(court.model).slice(12,15),[arena.x,arena.y,arena.z])
  const m=court.mesh,count=(pred)=>{
    let found=0
    for(let i=0;i<m.count;i++)if(pred(...m.f.subarray(i*6,i*6+3)))found++
    return found
  }
  assert.ok(count((x,y,z)=>Math.abs(x)<2.45&&z<=-10&&z>-10.3&&y>.20&&y<.7)>100)
  assert.equal(count((x,y,z)=>Math.abs(x)<2.25&&Math.abs(z+10)<.45&&y>.7),0)
  assert.equal(count((x,y,z)=>Math.abs(x)<14.99&&Math.abs(z)<9.99&&y>.035),0)
  assert.ok(m.count<12000)
  for(const {mesh,model} of s.drawn.slice(1)){
    assert.ok(Math.abs(model[12]-arena.x)+1.06<arena.halfWidth)
    assert.ok(Math.abs(model[14]-arena.z)+1.06<arena.halfDepth)
    assert.ok(mesh.count<8000)
  }
})
test('ten driver colours match the collision envelope and use a shared outfit with hands at the wheel',()=>{
  const s=capture(),entries=bumperColors.map((_,slot)=>({...car,slot,x:arena.x+slot-5}))
  s.draw(entries)
  assert.equal(new Set(bumperColors).size,10)
  assert.equal(s.drawn.length,31)
  assert.equal(s.models.size,13)
  const driver=s.object('seated-driver-4')
  assert.ok(Math.abs(driver.model[13]-arena.y-bumperSeat[1])<.0001)
  for(let slot=0;slot<10;slot++){
    const {mesh}=s.object('bumper-car-'+slot)
    let radius=0,paint=false
    for(let i=0;i<mesh.count;i++){
      const [x,y,z]=mesh.f.subarray(i*6,i*6+3)
      assert.ok([x,y,z].every(Number.isFinite))
      if(y<.37)radius=Math.max(radius,Math.hypot(x,z))
      if(mesh.u[i*6+4]===parseInt(bumperColors[slot].slice(1),16))paint=true
    }
    assert.ok(Math.abs(radius-1.06)<.001)
    assert.ok(paint)
  }
  s.draw([{...car,firstPerson:true}])
  assert.equal(s.drawn.length,2)
  assert.ok(!s.object('seated-driver-4')&&!s.object('driver-arms-0-4'))
})
test('an impact draws an expanding floor pulse from a single reused mesh and distant art is culled',()=>{
  const s=capture();s.draw([{...car,hit:1}])
  const full=s.object('bumper-pulse'),size=s.models.size
  s.draw([{...car,hit:.2}])
  const late=s.object('bumper-pulse')
  assert.equal(late.mesh,full.mesh)
  assert.ok(Math.hypot(late.model[0],late.model[2])>Math.hypot(full.model[0],full.model[2])+.5)
  assert.equal(s.models.size,size)
  s.draw([{...car,hit:0}]);assert.equal(s.object('bumper-pulse'),undefined)
  s.draw([car],{x:arena.x+200,z:arena.z});assert.equal(s.drawn.length,1)
  s.draw([car],{x:arena.x+400,z:arena.z});assert.equal(s.drawn.length,0)
})

test('festoon strings and both centre emblems frame the opening sightlines without crossing the driving surface',()=>{
  const m=new Mesh(),{halfWidth:w,halfDepth:d}=arena
  bumperFestival(m,w,d)
  const colours=new Set(),centres=[0,0],faces=[]
  for(let i=0;i<m.count;i++){
    const j=i*6,[x,y,z]=m.f.subarray(j,j+3),mat=m.u[j+3]>>>24
    assert.ok([x,y,z].every(Number.isFinite))
    assert.ok(Math.abs(x)>=w||Math.abs(z)>=d)
    // A walking visitor under the entrance pendant has headroom at the ticket gate.
    if(Math.abs(x)<2.4&&Math.abs(z+d)<1.2)assert.ok(y>2.70)
    if(mat===5){
      colours.add(m.u[j+4])
      if(Math.abs(x)<1.3&&y>2.2&&y<4.35)centres[z>0?1:0]++
      faces.push([x,y,z])
    }
  }
  assert.ok(m.count/3<2150&&colours.size>=4&&centres.every(n=>n>12))
  const heads=courtLampHeads(arena)
  assert.equal(heads.length,6)
  for(const p of heads){
    assert.ok(p.y>=arena.y+4&&p.y<=arena.y+7)
    assert.ok(faces.some(([x,y,z])=>Math.hypot(x+arena.x-p.x,y+arena.y-p.y,z+arena.z-p.z)<.35))
  }
  assert.equal(new Set(heads.map(p=>p.x+'/'+p.z)).size,6)
})
