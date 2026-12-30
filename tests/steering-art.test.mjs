import assert from 'node:assert/strict'
import test from 'node:test'
import {buildSteering} from '../public/src/steering-art.js'
import {specs} from '../public/src/actors.js'
import {cabinProfile,trimFor} from '../public/src/cockpit-trim.js'
import {isSpecial} from '../public/src/fleet.js'

const wheels=new Map()
for(const [id,spec] of Object.entries({...specs,police:specs.sedan})){
  if(isSpecial(id)||id==='sport')continue
  const kind=cabinProfile(id,spec.height),r=kind==='bus'?.144:['track','m4','roadster'].includes(kind)?.126:.132
  wheels.set(id,{m:buildSteering(id,kind,r),r,kind})
}
test('road vehicle steering meshes fit the shared cockpit and retain finite outward rim normals',()=>{
  for(const [id,{m,r}] of wheels){
    assert.ok(m.count%3===0&&m.count/3<=4500,id+' wheel cost')
    for(let i=0;i<m.count;i++){
      const n=m.u[i*6+3],x=m.f[i*6],y=m.f[i*6+1],z=m.f[i*6+2]
      assert.ok(Math.abs(x)<r*1.15&&Math.abs(y)<r*1.14&&Math.abs(z)<r*.43,id+' rim bounds')
      assert.ok(Math.hypot(n<<24>>24,n<<16>>24,n<<8>>24)>124,id+' surface normal')
    }
  }
})
// Sample the same hand centres used by the IK in driver-hands. Each point
// must land over a triangle on the driver's side of the tilted leather rim.
function rimCovers({m,r},u,v){
  const x=u*r,y=v*r
  for(let i=0;i<m.count*6;i+=18){
    const mat=m.u[i+3]>>>24
    if(![51,52,53].includes(mat))continue
    const dx=m.f[i+6]-m.f[i],dy=m.f[i+7]-m.f[i+1],ex=m.f[i+12]-m.f[i],ey=m.f[i+13]-m.f[i+1]
    const det=dx*ey-dy*ex
    if(Math.abs(det)<1e-11)continue
    const px=x-m.f[i],py=y-m.f[i+1],s=(px*ey-py*ex)/det,t=(dx*py-dy*px)/det
    if(s<-.001||t<-.001||s+t>1.001)continue
    const z=m.f[i+2]+s*(m.f[i+8]-m.f[i+2])+t*(m.f[i+14]-m.f[i+2])
    if(Math.abs(z+.26*y)<r*.20)return true
  }
  return false
}
test('hands on round, sports, work and open-yoke rims stay in contact at steering lock',()=>{
  for(const [id,wheel] of wheels){
    const style=id==='cybercab'?'yoke':trimFor(wheel.kind)[0]
    for(const side of [-1,1])for(let step=-4;step<=4;step++){
      const turn=step/4*2.38,angle=(side>0?.23:Math.PI-.23)+Math.tanh(turn/1.02)*1.02-turn
      let x=Math.cos(angle),y=Math.sin(angle)
      if(style==='yoke'){
        y=Math.min(.51,Math.max(-.65,y))
        x=side*(y>-.16?.96+.04*Math.min(1,Math.max(0,(y+.16)/.63)):.96+.23*(y+.16)/.51)
      }else y=Math.max(style==='track'?-.78:style==='m'?-.88:-.99,y)
      assert.ok(rimCovers(wheel,x,y),id+' / '+side+' / '+step)
    }
  }
  for(const id of ['roadster','cybercab'])assert.equal(rimCovers(wheels.get(id),0,.85),false)
  assert.equal(rimCovers(wheels.get('m4'),0,1),true)
})
test('period-specific buttons, badges, materials and proportions distinguish sports, luxury and commuter wheels',()=>{
  const controls=['m4','x5','countryman','morning','sportage','ev6','ev9','ioniq5','ioniq6','grandeur','santafe','roadster','f40','sf90',
    'gt3rs','urus','aventador','chiron','mclaren','continental','phantom','cabrio','fordgt','r8','amggt','nevera','jesko']
  const forms=new Set(controls.map(id=>Buffer.from(wheels.get(id).m.data).toString('base64')))
  assert.equal(forms.size,controls.length)
  const mat=(id,kind)=>wheels.get(id).m.u.some((n,i)=>i%6===3&&(n>>>24)===kind)
  assert.ok(mat('continental',53)&&mat('sf90',52)&&mat('roadster',51))
  assert.equal(mat('f40',52),false)
})

test('BMW enamel is crowned, Ferrari blades are pierced through and current switchpacks have separate backlights',()=>{
  const {m:bmw,r}=wheels.get('m4'),blue=0x4a8ab9,alpine=0xdedfd9
  const shades=new Set(),shape=new Set()
  for(let i=0;i<bmw.count*6;i+=6){
    if(![blue,alpine].includes(bmw.u[i+4]))continue
    assert.equal(bmw.u[i+3]>>>24,1,'glossy baked enamel')
    const x=bmw.f[i],y=bmw.f[i+1]+.016*1.07*r,z=bmw.f[i+2]+.26*bmw.f[i+1]
    if(Math.abs(x)>r*.035&&Math.abs(y)>r*.035)shades.add([Math.sign(x),Math.sign(y),bmw.u[i+4]].join('/'))
    shape.add((z/r).toFixed(4))
  }
  assert.equal(shades.size,4)
  assert.ok(shape.size>=2)
  const frontFace=(wheel,u,v)=>{
    const {m,r}=wheel,p=[u*r,v*r],found=[]
    for(let i=0;i<m.count*6;i+=18){
      const x=m.f[i],y=m.f[i+1],ax=m.f[i+6]-x,ay=m.f[i+7]-y,bx=m.f[i+12]-x,by=m.f[i+13]-y
      const d=ax*by-ay*bx
      if(Math.abs(d)<1e-11)continue
      const h=((p[0]-x)*by-(p[1]-y)*bx)/d,k=(ax*(p[1]-y)-ay*(p[0]-x))/d
      if(h>=-.0001&&k>=-.0001&&h+k<=1.0001)found.push(m.u[i+3]>>>24)
    }
    return found
  }
  for(const [dx,dy,reach] of [[.982,.185,1],[-.982,.185,1],[0,-1,.83]]){
    for(const [fraction,radius] of [[.44,.046],[.63,.042],[.81,.036]]){
      const t=fraction*reach,x=dx*t,y=-.027+dy*t
      assert.deepEqual(frontFace(wheels.get('f40'),x,y),[])
      assert.ok(frontFace(wheels.get('f40'),x-dy*(radius+.014),y+dx*(radius+.014)).includes(1))
    }
  }
  for(const id of ['m4','x5','sf90','gt3rs','countryman','model3']){
    const {m,r}=wheels.get(id),sides=new Set()
    for(let i=0;i<m.count*6;i+=6)if(m.u[i+3]>>>24===50&&Math.abs(m.f[i])>.34*r)sides.add(Math.sign(m.f[i]))
    assert.equal(sides.size,2,id+' illuminated physical switch legends')
  }
  assert.equal(wheels.get('f40').m.u.some((n,i)=>i%6===3&&(n>>>24)===50),false)
})
