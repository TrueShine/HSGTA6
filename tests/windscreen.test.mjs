import test from 'node:test'
import assert from 'node:assert/strict'
import {specs} from '../public/src/actors.js'
import {buildCockpit,cabinProfile} from '../public/src/cockpit.js'
import {designFor} from '../public/src/cabin-design.js'
import {buildDashboard} from '../public/src/dashboards.js'
import {Camera} from '../public/src/driver.js'
import {ID} from '../public/src/math.js'
import {bindWindscreen} from '../public/src/windscreen.js'

const u={uGlassEdges:'edges',uGlassShape:'shape',uGlassSeat:'basis',uGlassOriginTime:'originTime'}
function uniforms(){
  const values={}
  const gl={uniform4f(key,...data){values[key]=data},uniform3f(key,...data){values[key]=data},
    uniformMatrix3fv(key,transpose,mat){assert.equal(transpose,false);values[key]=Array.from(mat)}}
  return {gl,values}
}
test('walking, exterior and special cockpits drop the glass without allocating or uploading a seat',()=>{
  const {gl,values}=uniforms()
  for(const [seat,type] of [[null,'sport'],[undefined,'bus'],[ID,'tank'],[ID,'bike'],
    [ID,'helicopter'],[ID,'plane'],[ID,'apc'],[ID,'unregistered']]){
    bindWindscreen(gl,u,seat,type,50)
    assert.deepEqual(values,{shape:[0,0,0,0]})
  }
  bindWindscreen(gl,u,ID,'sport',50)
  assert.ok(values.shape[0]>0)
  bindWindscreen(gl,u,null,'sport',51)
  assert.equal(values.shape[0],0)
})

test('the four corners of each glass profile meet the rendered A-pillars across the fleet',()=>{
  const {gl,values}=uniforms()
  for(const type of ['sport','roadster','m4','morning','x5','truck','bus','semi','dawn']){
    const spec=specs[type]
    bindWindscreen(gl,u,ID,type,13.25)
    const [width,low,high,nose]=values.shape
    assert.equal(width,spec.width)
    const kind=cabinProfile(type,spec.height)
    const {cabin}=type==='sport'?buildCockpit(kind,'#242832',spec):buildDashboard(kind,'#242832',spec,type==='dawn',designFor(type))
    const [edge,span,film]=values.edges
    assert.equal(film,type==='sport'?0:1)
    assert.equal(edge,width*(type==='semi'?.465:.266))
    for(const side of [-edge,span-edge])for(const top of [false,true]){
      const point=[side*(top?.92:1),top?high:low,top?-.40:nose]
      let nearest=Infinity
      for(let i=0;i<cabin.count*6;i+=6)
        nearest=Math.min(nearest,Math.hypot(...point.map((n,k)=>n-cabin.f[i+k])))
      assert.ok(nearest<.055,type+' corner misses A-pillar by '+nearest)
    }
  }
})

test('seat axes recover forward, side and rear camera directions independently on a banked road',()=>{
  const world={height:(x,z)=>.19*x-.13*z},p={type:'sport',x:230,z:315,y:3,heading:1.13}
  const c=new Camera(world,p),{gl,values}=uniforms()
  let first
  for(const [turn,rear] of [[0,false],[Math.PI*.5,false],[0,true]]){
    Object.assign(c,{mode:3,headTurn:turn,rear,up:0,dragTime:1})
    c.firstPerson(p,0,1.7)
    bindWindscreen(gl,u,c.seat,p.type,43.75)
    assert.deepEqual(values.originTime,[...c.eye,43.75])
    if(!first)first=values.basis
    assert.deepEqual(values.basis,first)
    const ray=c.target.map((n,i)=>(n-c.eye[i])/14)
    const local=[0,1,2].map(i=>ray.reduce((sum,q,k)=>sum+q*first[3*i+k],0))
    if(rear)assert.ok(local[2]>.98)
    else if(turn)assert.ok(local[0]>.98&&Math.abs(local[2])<.001)
    else assert.ok(local[2]<-.98)
  }
})
