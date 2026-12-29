import test from 'node:test'
import assert from 'node:assert/strict'
import {specs} from '../public/src/actors.js'
import {Mesh} from '../public/src/mesh.js'
import {fleet,electricCar} from '../public/src/fleet.js'
import {buildCar} from '../public/src/vehicles.js'
import {buildX5} from '../public/src/x5.js'
import {buildMorning} from '../public/src/morning.js'
import {buildCountryman} from '../public/src/countryman.js'
import {buildSportage} from '../public/src/sportage.js'
import {buildRexton} from '../public/src/rexton.js'
import {canTune,glowColors} from '../public/src/tuning.js'
import {fitPanels,paintPanels} from '../public/src/custom-panels.js'
import {buildCustomWheel,buildCustomCaliper,drawCustomBody,buildUnderbody} from '../public/src/custom-parts.js'

const direct={x5:buildX5,morning:buildMorning,countryman:buildCountryman,sportage:buildSportage,rexton:buildRexton}
const builder=type=>fleet[type]?.build||direct[type]||((m,color)=>buildCar(m,color,type))
const mods={rim:0,aero:0,wrap:0,glow:0}
const frame=new Float32Array(16)
test('stunt undersides fit the wheelbase of every tunable model and separate battery packs from exhausts',()=>{
  for(const id of Object.keys(specs).filter(canTune)){
    const spec=specs[id],m=new Mesh()
    buildUnderbody(m,spec,electricCar(id))
    const points=geometry(m)
    assert.equal(points.some(p=>p.color===0xd48b3f),electricCar(id))
    assert.equal(points.some(p=>p.color===0xb09e81),!electricCar(id))
    assert.ok(points.every(p=>p.y>.01&&p.y<spec.radius&&Math.abs(p.x)<spec.width/2&&Math.abs(p.z)<spec.length/2),id)
  }
})
function geometry(m){
  const points=[]
  for(let i=0;i<m.count*6;i+=6){
    const x=m.f[i],y=m.f[i+1],z=m.f[i+2],packed=m.u[i+3],color=m.u[i+4]
    assert.ok(Number.isFinite(x+y+z))
    points.push({x,y,z,color,material:packed>>>24})
  }
  return points
}
function renderer(){
  const cache=new Map(),draws=[],freed=[]
  return {cache,draws,freed,r:{dispose:gpu=>freed.push(gpu),push:(gpu,body,shadow,brake,damage)=>draws.push({gpu,body,shadow,damage})},
    geometry(key,build){
      if(!cache.has(key)){
        const m=new Mesh()
        build(m)
        cache.set(key,{m,key})
      }
      return cache.get(key)
    }}
}

test('forged, turbine and mesh rims have different faces, tread, lugs and drilled rotors on both sides',()=>{
  const colors=[null,0xdce2e5,0x424b56,0xeab962]
  for(const type of ['sport','m4','morning','x5','cabrio']){
    const spec=specs[type],counts=new Set()
    for(const rear of [false,true])for(const style of [1,2,3]){
      const m=new Mesh()
      buildCustomWheel(m,spec,rear,style)
      const points=geometry(m),r=rear?(spec.rearRadius||spec.radius):spec.radius
      const track=rear?(spec.rearTrack||spec.track):spec.track
      const extent=Math.max(...points.map(p=>Math.abs(p.x)))
      assert.ok(extent*r/.34+track*.5<spec.width*.5+.011,type+' clears fender')
      assert.ok(Math.abs(Math.max(...points.map(p=>Math.hypot(p.y,p.z)))-.34)<1e-6)
      assert.ok(points.some(p=>p.material===19&&Math.hypot(p.y,p.z)>.33),'rubber tread')
      for(const side of [-1,1]){
        const outer=points.filter(p=>p.x*side>0)
        assert.ok(outer.some(p=>p.color===colors[style]&&Math.hypot(p.y,p.z)>.17),'rim face')
        assert.ok(outer.some(p=>p.color===0x30363b),'rotor slots')
        assert.ok(outer.some(p=>p.color===0xabb2b3),'lug bolts')
      }
      assert.ok(m.count<12500)
      counts.add(m.count)
    }
    assert.equal(counts.size,3)
    const caliper=new Mesh()
    buildCustomCaliper(caliper,spec,false)
    const points=geometry(caliper)
    assert.ok(points.every(p=>Math.hypot(p.y,p.z)<.21&&p.z>.1))
    assert.ok(points.some(p=>p.x>0)&&points.some(p=>p.x<0))
  }
})

test('stripes conform to painted surfaces while avoiding glass, lamps, interior and plate material',()=>{
  const spec=specs.sport,hood=(m,y,z0,z1,c,mat)=>m.quad([-1,y,z0],[-1,y,z1],[1,y,z1],[1,y,z0],c,mat)
  const fit=fitPanels('fixture',spec,(m,c)=>{
    hood(m,.7,-2,-.8,c,1)
    hood(m,.9,1.1,2,c,6)
    hood(m,1.0,-.8,-.4,c,2)
    hood(m,.55,-.4,1.1,'#643420',1)
    m.box(0,.34,-2.07,.52,.13,.025,'#f2f0e7',9)
    m.box(0,.33,2.02,.42,.12,.03,c,4)
    m.quad([1,.16,-2],[1,.70,-2],[1,.70,2],[1,.16,2],c,1)
  })
  for(const style of [1,2,3]){
    const m=new Mesh()
    paintPanels(m,fit,spec,style)
    const points=geometry(m)
    assert.ok(points.some(p=>p.z<-.8&&p.y>.70&&p.y<.705),'bonnet')
    assert.ok(points.some(p=>p.z>1.1&&p.y>.9&&p.y<.905),'painted metal tail')
    assert.ok(points.some(p=>p.x>1&&p.y<.70),'door')
    assert.ok(points.every(p=>p.x>.98||p.z<-.799||p.z>1.099),'no graphic across windows or seating')
    assert.ok(points.every(p=>p.z>=-2.005&&p.z<=2.005),'plate and lamp')
  }
})

test('the same independent visual settings are reused for saved, parked, remote and preview cars',()=>{
  const a=renderer(),v={type:'sport',color:'#f02030',damage:[{x:.9}]}
  let builds=0
  const shell=(m,paint)=>{builds++;buildCar(m,paint,'sport')}
  const draw=(options,dist=0)=>drawCustomBody(a,v,frame,specs.sport,dist,options,shell)
  draw(mods);draw({...mods,rim:2});draw({...mods,wrap:1},180)
  assert.equal(builds,0)
  draw({...mods,wrap:1,aero:2,glow:1})
  assert.equal(builds,1)
  assert.equal(a.cache.size,3)
  assert.ok(a.draws.every(p=>p.gpu.vehicle&&p.body===frame&&p.damage===v.damage))
  const first=a.draws.map(p=>p.gpu)
  v.color='#313439'
  draw({...mods,wrap:1,aero:2,glow:1})
  assert.deepEqual(a.draws.slice(3).map(p=>p.gpu),first)
  draw({...mods,wrap:3,aero:2,glow:4})
  assert.equal(builds,1)
  assert.equal(a.cache.size,5)
  for(const choice of [1,2,3,4]){
    draw({...mods,glow:choice})
    const p=geometry(a.draws.at(-1).gpu.m)
    const lit=p.filter(q=>q.material===3)
    assert.ok(lit.length>40&&lit.every(q=>q.color===parseInt(glowColors[choice].slice(1),16)))
    assert.ok(lit.every(q=>q.y>.06&&q.y<.45),'underbody fixtures stay off the road')
  }
})

test('aero kits fit actual rocker contours, open-car boot lids and tall hatchbacks',()=>{
  for(const type of ['sport','m4','m4c','cabrio','dawn','x5','morning','roadster','gt3rs']){
    const spec=specs[type],fit=fitPanels(type,spec,builder(type)),a=renderer()
    if(type==='x5'||type==='morning')assert.ok(fit.mount.roof)
    if(['m4c','cabrio','dawn','sport'].includes(type)){
      assert.ok(!fit.mount.roof&&fit.mount.roots.every(p=>p[1]>spec.height*.48&&p[2]>spec.length*.28))
    }
    if(['gt3rs','roadster'].includes(type))assert.equal(fit.mount,null,'keep factory wing')
    for(const side of fit.sills)for(const [,y,z] of side){
      assert.ok(y>.08&&y<spec.radius*1.13)
      assert.ok(z>-spec.axleFront+spec.radius&&z<spec.axleRear-spec.radius)
    }
    for(const aero of [1,2]){
      drawCustomBody(a,{type},frame,spec,0,{...mods,aero},builder(type))
      const points=geometry(a.draws.at(-1).gpu.m)
      assert.ok(points.some(p=>p.z < -spec.length*.47)&&points.every(p=>p.y>.025))
      assert.ok(points.every(p=>Math.abs(p.x)<spec.width*.565&&Math.abs(p.z)<spec.length*.53+.095))
      if(aero===2)assert.ok(points.some(p=>p.z>spec.length*.48),'rear diffuser')
      if(aero===2&&fit.mount)assert.ok(points.some(p=>p.y>fit.mount.roots[0][1]+.075))
    }
  }
})

test('each tunable road model has front, rear and side wrap geometry of its own',()=>{
  for(const type of Object.keys(specs).filter(canTune)){
    const spec=specs[type],fit=fitPanels(type,spec,builder(type)),m=new Mesh()
    paintPanels(m,fit,spec,3)
    const p=geometry(m)
    assert.ok(p.length>=100,type)
    assert.ok(p.some(q=>q.z<-spec.length*.36),type+' nose')
    assert.ok(p.some(q=>q.z>spec.length*.34),type+' tail')
    assert.ok(p.some(q=>Math.abs(q.x)>spec.width*.35),type+' flank')
  }
})
