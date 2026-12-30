import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Mesh} from '../public/src/mesh.js'
import {buildCar,carSpec} from '../public/src/vehicles.js'
import {openWindows} from '../public/src/fleet-glass.js'

const types=['sedan','compact','suv','truck'],color='#60839b'
function body(type,detail=true){
  const m=new Mesh()
  buildCar(m,color,type,false,detail)
  return m
}
function vertices(m){
  const result=[]
  for(let i=0;i<m.count*6;i+=6)result.push({
    x:m.f[i],y:m.f[i+1],z:m.f[i+2],mat:m.u[i+3]>>>24,
    normal:m.u[i+3]&0xffffff,color:m.u[i+4]
  })
  return result
}

test('four road shells retain driving dimensions, clear registration faces and use cheaper distant meshes',()=>{
  for(const type of types){
    const near=body(type),far=body(type,false),spec=carSpec[type]
    assert.ok(near.count<9500&&far.count<6000&&far.count<near.count*.70,type)
    for(const m of [near,far]){
      const points=vertices(m)
      for(const {x,y,z,normal} of points){
        assert.ok(Number.isFinite(x+y+z)&&normal!==0,type)
        assert.ok(Math.abs(x)<spec.width/2+.19&&Math.abs(z)<spec.length/2+.036,type)
        assert.ok(y>.13&&y<1.95,type)
      }
      const plates=points.filter(p=>p.color===0x22282d)
      for(const end of [-1,1]){
        const path=plates.filter(p=>p.z*end>1.7)
        assert.equal(path.length,6,type)
        assert.ok(path.every(p=>Math.abs(Math.abs(p.x)-.265)<.0001),type)
        const low=Math.min(...path.map(p=>p.y))+.008,high=Math.max(...path.map(p=>p.y))-.008
        const dz=Math.max(...path.map(p=>p.z*end))
        assert.equal(points.filter(p=>Math.abs(p.x)<.26&&p.y>low&&p.y<high&&p.z*end>dz+.003).length,0,type)
      }
    }
  }
})

test('lamp housings and convex door mirrors stay in the opaque shell after the cabin glazing is separated',()=>{
  for(const type of types){
    const m=body(type),glass=openWindows(m,type,carSpec[type]),points=vertices(m)
    assert.ok(glass.count>=30,type)
    assert.ok(vertices(glass).every(p=>p.mat===54),type)
    for(const side of [-1,1]){
      const onSide=points.filter(p=>p.x*side>0)
      const reflections=onSide.filter(p=>p.color===0x768b95)
      assert.ok(reflections.length>=24&&reflections.every(p=>p.mat===2),type)
      assert.ok(Math.max(...reflections.map(p=>p.z))-Math.min(...reflections.map(p=>p.z))>.02,type)
      const front=onSide.filter(p=>p.z< -1.5)
      assert.ok(front.some(p=>p.color===0x566a77&&p.mat===2),type)
      assert.ok(front.some(p=>p.color===0xeff3e9&&p.mat===5),type)
      assert.ok(front.some(p=>p.color===0xc4cacf&&p.mat===6),type)
      assert.ok(onSide.some(p=>p.z>1.5&&p.mat===4),type)
    }
  }
})

test('the SUV has painted doors above the sill and the truck has corrugated drop sides, hinges and bed guard',()=>{
  const suv=vertices(body('suv'))
  assert.ok(suv.some(p=>p.mat===1&&p.color===0x60839b&&Math.abs(p.x)>.86&&Math.abs(p.z)<.4&&p.y>.45&&p.y<.86))
  const truck=vertices(body('truck'))
  for(const side of [-1,1]){
    const wall=truck.filter(p=>p.x*side>.81&&p.y>.88&&p.y<1.2&&p.z>2.28)
    assert.ok(wall.some(p=>Math.abs(p.x*side-.829)<.0001))
    assert.ok(wall.some(p=>Math.abs(p.x*side-.847)<.0001))
    assert.ok(truck.some(p=>p.x*side>.85&&p.y<.84&&p.color===0xa6a7a1))
    assert.ok(truck.some(p=>p.x*side>.74&&p.y>1.8&&Math.abs(p.z+.419)<.035))
  }
})

test('K5 closed and cutaway bodies preserve their reference geometry and paint byte for byte',()=>{
  for(const [open,hash] of [[false,'aefc091acc72e9492cf2346a89e57cdad757880035bbf9628b4191e3ea876210'],
    [true,'f63f3089227b346163d5c36415e1d4ff0c87098f4e48bb31cb6a658cf5f349d3']]){
    const m=new Mesh()
    buildCar(m,color,'sport',open)
    assert.equal(createHash('sha256').update(m.data).digest('hex'),hash)
  }
})
