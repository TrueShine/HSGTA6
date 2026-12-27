import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {countrymanSpec as spec,buildCountryman} from '../public/src/countryman.js'

function model(color){
  const m=new Mesh()
  buildCountryman(m,color)
  return Array.from({length:m.count},(_,i)=>{
    const j=6*i
    return {x:m.f[j],y:m.f[j+1],z:m.f[j+2],normal:m.u[j+3]&0xffffff,
      material:m.u[j+3]>>>24,color:m.u[j+4]}
  })
}
const body=model()
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0001,`${a} should be close to ${b}`)

test('2022 JCW F60 dimensions include the shorter rear overhang and 18-inch tyres',()=>{
  close(spec.length,4.297)
  close(spec.width,1.822)
  close(spec.height,1.557)
  close(spec.length/2-spec.axleFront,.834)
  close(spec.length/2-spec.axleRear,.793)
  close(spec.axleFront+spec.axleRear,2.670)
  close(spec.track,(1.565+1.567)/2)
  close(spec.radius,.225*.50+18*.0254/2)
  for(const s of [-1,1]){
    close(Math.max(...body.map(p=>s*p.z)),spec.length/2)
    close(Math.max(...body.map(p=>s*p.x)),2.001/2)
    close(Math.max(...body.filter(p=>p.y<1).map(p=>s*p.x)),spec.width/2)
  }
  close(Math.max(...body.map(p=>p.y)),spec.height)
  close(Math.min(...body.map(p=>p.y)),.165)
})

test('the Countryman shell is finite, non-degenerate and leaves all four wheels clear',()=>{
  assert.ok(body.length>0&&body.length<22000)
  assert.equal(body.length%3,0)
  for(let i=0;i<body.length;i+=3){
    const a=body[i],b=body[i+1],c=body[i+2]
    const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,u=c.x-a.x,v=c.y-a.y,w=c.z-a.z
    const twiceArea=Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)
    assert.ok(a.normal&&Number.isFinite(twiceArea)&&twiceArea>1e-10)
  }
  for(const axle of [-spec.axleFront,spec.axleRear])for(const s of [-1,1]){
    const distances=body.filter(p=>p.x*s>.68).map(p=>Math.hypot(p.y-spec.radius,p.z-axle))
    const gap=Math.min(...distances)-spec.radius
    assert.ok(gap>.03&&gap<.04)
  }
})

test('headlights, DRLs and brake lights have separate materials and point outwards',()=>{
  for(const s of [-1,1])for(const [mat,dir] of [[5,-1],[3,-1],[4,1]]){
    const lamps=body.filter(p=>p.material===mat&&p.x*s>.48&&p.y>.55&&p.z*dir>1.9)
    assert.ok(lamps.length>=12)
    assert.ok(lamps.some(p=>(p.normal<<8>>24)*dir>85))
  }
})

test('the two registration fields remain blank and level for shared lettering',()=>{
  for(const [dir,y] of [[-1,.491],[1,.735]]){
    const plate=body.filter(p=>p.color===0xe5e7dc&&Math.abs(p.z-dir*2.1485)<.0001
      &&(p.normal<<8>>24)*dir===127)
    assert.equal(plate.length,6)
    for(const p of plate){
      close(Math.abs(p.x),.26)
      close(Math.abs(p.y-y),.055)
    }
  }
})

test('body paint can change while the red roof, mirror caps and bonnet stripes remain',()=>{
  const repaint=model('#eab48f')
  assert.equal(body.length,repaint.length)
  assert.ok(body.some((p,i)=>p.color===0x254b40&&repaint[i].color===0xeab48f))
  for(const region of [p=>p.y>1.45,p=>Math.abs(p.x)>.96,p=>p.z<-1.3&&p.y>.84]){
    assert.ok(body.some((p,i)=>region(p)&&p.color===0xd71926&&repaint[i].color===p.color))
  }
})
