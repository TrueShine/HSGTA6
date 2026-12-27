import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {koreanSuvs} from '../public/src/korean-suvs.js'

const dimensions={
  santafe:[4.830,1.900,1.770,2.815,.3696],
  sorento:[4.815,1.900,1.700,2.815,.36875],
  carnival:[5.155,1.995,1.775,3.090,.37055]
}
function close(a,b,tolerance=1e-5){
  assert.ok(Math.abs(a-b)<tolerance,`${a} should be within ${tolerance} of ${b}`)
}
const meshes=Object.fromEntries(Object.entries(koreanSuvs).map(([id,model])=>{
  const mesh=new Mesh()
  model.build(mesh,'#a18f75')
  const vertices=[]
  for(let i=0;i<mesh.count*6;i+=6){
    vertices.push({x:mesh.f[i],y:mesh.f[i+1],z:mesh.f[i+2],normal:mesh.u[i+3]&0xffffff,material:mesh.u[i+3]>>>24,color:mesh.u[i+4]})
  }
  return [id,vertices]
}))

for(const [id,model] of Object.entries(koreanSuvs)){
  const vertices=meshes[id]
  test(`${id} has full-scale bodywork, the specified axle spacing and open wheel wells`,()=>{
    const {length,width,height,axleFront,axleRear,radius,track}=model.spec
    const expected=dimensions[id]
    ;[length,width,height,axleFront+axleRear,radius].forEach((value,i)=>close(value,expected[i]))
    close(Math.max(...vertices.map(v=>v.y)),height,.003)
    close(Math.max(...vertices.map(v=>v.z))-Math.min(...vertices.map(v=>v.z)),length,.006)
    for(const {x,y,z,normal} of vertices){
      assert.ok(normal!==0)
      assert.ok(Number.isFinite(x+y+z))
      if(Math.abs(x)<track*.5+.012)continue
      const dz=Math.min(Math.abs(z+axleFront),Math.abs(z-axleRear))
      assert.ok(Math.hypot(y-radius,dz)>radius-.009,`body intersects tyre at ${x},${y},${z}`)
    }
    assert.ok(vertices.length/3<3600,`body uses ${vertices.length/3} triangles`)
  })

  test(`${id} has two unobstructed 520 by 110 mm registration surfaces and paintable panels`,()=>{
    for(const i of [0,2]){
      const [y,z]=model.plates.slice(i,i+2)
      const face=vertices.filter(v=>Math.abs(v.z-z)<1e-5)
      assert.equal(face.filter(v=>Math.abs(v.x)<.261&&Math.abs(v.y-y)<.056&&v.color!==0xe1e3df).length,0)
      const white=face.filter(v=>v.color===0xe1e3df)
      const xs=white.map(v=>v.x),ys=white.map(v=>v.y)
      close(Math.max(...xs)-Math.min(...xs),.520)
      close(Math.max(...ys)-Math.min(...ys),.110)
      close((Math.max(...ys)+Math.min(...ys))/2,y)
    }
    assert.ok(vertices.some(v=>v.material===1&&v.color===0xa18f75))
    for(const side of [-1,1])assert.ok(vertices.some(v=>v.material===2&&v.x*side>.7&&v.y>1.2))
    for(const mat of [3,5])assert.ok(vertices.some(v=>v.material===mat&&v.z< -model.spec.length*.42))
    assert.ok(vertices.some(v=>v.material===6))
  })
}

test('rear LED geometry distinguishes low H lamps, paired verticals and the horizontal Carnival lamp',()=>{
  const tails=id=>meshes[id].filter(v=>v.material===4&&v.z>2&&v.y<1.2)
  const santa=tails('santafe'),sorento=tails('sorento'),van=tails('carnival')
  assert.ok(santa.every(v=>v.y<.80&&Math.abs(v.x)>.42))
  assert.ok(sorento.every(v=>v.y>.79&&Math.abs(v.x)>.44))
  assert.ok(van.some(v=>Math.abs(v.x)<.11&&Math.abs(v.y-1.016)<.025))
  assert.ok(van.some(v=>Math.abs(v.x)>.80&&v.y<.77))
})
