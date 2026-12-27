import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {trackSpecials} from '../public/src/track-specials.js'
import {hypercars} from '../public/src/hypercars.js'

function build(car,color='#f4efdf'){
  const mesh=new Mesh()
  car.build(mesh,color)
  return mesh
}
function vertices(mesh){
  return Array.from({length:mesh.count},(_,i)=>({
    x:mesh.f[i*6],y:mesh.f[i*6+1],z:mesh.f[i*6+2],
    normal:mesh.u[i*6+3]&0xffffff,material:mesh.u[i*6+3]>>>24,color:mesh.u[i*6+4]
  }))
}
const measured={gt3rs:[4.572,1.900,1.322,2.457],mclaren:[4.543,1.930,1.196,2.670],
  chiron:[4.544,2.038,1.212,2.711],jesko:[4.626,2.030,1.210,2.700],taycan:[4.968,1.998,1.378,2.900],
  r8:[4.429,1.940,1.236,2.650],fordgt:[4.779,2.003,1.109,2.710],nevera:[4.745,2.052,1.240,2.745]}
const near=(a,b)=>Math.abs(a-b)<.00001

// Determine which physical surface backs the painted registration characters.
// A bounding box check alone would miss a grille bar crossing the plate.
function firstHit(triangles,x,y,dir){
  let best=-Infinity,closest
  for(let i=0;i<triangles.length;i+=3){
    const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
    if(Math.max(a.z*dir,b.z*dir,c.z*dir)<best)continue
    const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y,det=bx*cy-by*cx
    if(Math.abs(det)<1e-10)continue
    const s=((x-a.x)*cy-(y-a.y)*cx)/det,t=((y-a.y)*bx-(x-a.x)*by)/det
    if(s<-.00001||t<-.00001||s+t>1.00001)continue
    const depth=dir*(a.z+s*(b.z-a.z)+t*(c.z-a.z))
    if(depth>best){best=depth;closest=a}
  }
  return closest
}
for(const [id,car] of Object.entries({...trackSpecials,...hypercars})){
  const mesh=build(car),points=vertices(mesh),{spec}=car
  test(id+' has a finite recolourable shell and the correct four wheel openings',()=>{
    const [length,width,height,base]=measured[id]
    assert.deepEqual([spec.length,spec.width,spec.height],[length,width,height])
    assert.ok(near(spec.axleFront+spec.axleRear,base))
    assert.ok(mesh.count/3<8400,id+' should fit the near-traffic geometry budget')
    assert.ok(points.every(p=>Number.isFinite(p.x+p.y+p.z)&&p.normal!==0))
    for(const sign of [-1,1])for(const axle of [-spec.axleFront,spec.axleRear]){
      const lip=points.filter(p=>p.material===1&&p.x*sign>spec.track/2&&Math.abs(p.z-axle)<.006)
      assert.ok(lip.length>0,id+' outer fender')
      assert.ok(Math.min(...lip.map(p=>p.y))>=2*spec.radius+.025,id+' tire clearance')
      assert.ok(points.some(p=>p.color===0x16191c&&p.x*sign>0&&Math.abs(p.z-axle)<.002&&p.y<spec.radius),id+' inner wheel tub')
    }
    const second=build(car,'#172754')
    assert.equal(second.count,mesh.count)
    for(let i=0;i<mesh.count;i++){
      const j=i*6
      for(const k of [0,1,2,3])assert.equal(mesh.u[j+k],second.u[j+k])
    }
  })
  test(id+' exposes both full-width registration faces and left and right lights',()=>{
    for(const [i,dir] of [-1,1].entries()){
      const [y,z]=car.plates.slice(i*2,i*2+2)
      for(const x of [-.24,-.15,0,.15,.24])for(const h of [-.04,0,.04]){
        const p=firstHit(points,x,y+h,dir)
        assert.ok(p&&p.color===0xeeede6&&near(p.z,z),id+' plate at '+[dir,x,h])
      }
      for(const side of [-1,1]){
        const end=points.filter(p=>p.z*dir>spec.length*.30&&p.x*side>.35)
        assert.ok(end.some(p=>p.material===(dir<0?3:4)),id+' running light')
        if(dir<0)assert.ok(end.some(p=>p.material===5),id+' headlamp projector')
      }
    }
    assert.ok(points.some(p=>p.material===2&&p.y>1.02))
  })
}
test('911 wing clears the roof, the GT has elevated buttresses, and the Nevera omits exhaust tips',()=>{
  const rs=vertices(build(trackSpecials.gt3rs))
  for(const s of [-1,1]){
    assert.ok(rs.some(p=>p.x*s>.85&&p.z>1.72&&p.y>1.35),'RS outboard wing')
    assert.ok(rs.some(p=>Math.abs(p.x-s*.43)<.04&&p.z>1.75&&p.y>1.35),'swan-neck pedestal')
  }
  const gt=vertices(build(trackSpecials.fordgt))
  for(const s of [-1,1])assert.ok(gt.some(p=>p.material===1&&p.x*s>.58&&p.z>.78&&p.z<.86&&p.y>1.01),'GT flying buttress')
  const electric=vertices(build(trackSpecials.nevera))
  assert.ok(!electric.some(p=>p.color===0x9ba0a1&&p.material===6&&p.z>1.80))
  for(const id of ['gt3rs','mclaren','r8','fordgt']){
    const points=vertices(build(trackSpecials[id]))
    assert.ok(points.some(p=>p.color===0x9ba0a1&&p.material===6&&p.z>1.80))
  }
})
test('the Chiron has two-tone paint, the Jesko a full-span wing and the Taycan no exhaust',()=>{
  const chiron=vertices(build(hypercars.chiron)),jesko=vertices(build(hypercars.jesko))
  const taycan=vertices(build(hypercars.taycan))
  assert.ok(chiron.some(p=>p.material===1&&p.color===0x101c34&&p.z>1.2))
  assert.ok(chiron.some(p=>p.material===1&&p.color===0xf4efdf&&p.z<-.8))
  for(const s of [-1,1]){
    assert.ok(jesko.some(p=>p.x*s>.99&&p.z>1.88&&p.y>1.12))
    assert.ok(taycan.some(p=>p.x*s>.81&&p.z>2.09&&p.y>1.06))
  }
  assert.ok(!taycan.some(p=>p.color===0x9ba0a1&&p.material===6&&p.z>1.8))
})
