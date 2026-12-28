import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildHangar,buildTower,buildWindsock} from '../public/src/airfield-models.js'

function geometry(build){
  const mesh=new Mesh()
  build(mesh)
  return Array.from({length:mesh.count},(_,i)=>{
    const j=i*6,packed=mesh.u[j+3]
    return {x:mesh.f[j],y:mesh.f[j+1],z:mesh.f[j+2],material:packed>>>24,
      normal:packed&0xffffff,color:mesh.u[j+4]}
  })
}

for(const [name,build,min,max,budget] of [
  ['hangar',buildHangar,[24,7,16],[24.6,7.3,16.5],1500],
  ['tower',buildTower,[6.8,9.8,6.8],[7,10,7.1],1000],
  ['windsock',buildWindsock,[3.6,5.2,.9],[3.8,5.4,1],500]]){
  test('airfield '+name+' rests at ground level and stays within its scenery footprint',()=>{
    const points=geometry(build)
    for(const p of points)assert.ok(Number.isFinite(p.x+p.y+p.z)&&p.normal!==0)
    for(const [i,axis] of ['x','y','z'].entries()){
      const values=points.map(p=>p[axis]),lo=Math.min(...values),span=Math.max(...values)-lo
      if(axis==='y')assert.equal(lo,0)
      assert.ok(span>=min[i]&&span<=max[i],axis+' dimension '+span)
    }
    assert.ok(points.length/3<budget)
  })
}

test('the hangar has two closed door leaves, upper glazing and lamps facing the apron',()=>{
  const points=geometry(buildHangar)
  const fronts=points.filter(p=>p.z>7.9)
  assert.ok(fronts.some(p=>p.x<-.04&&p.x>-.1&&p.y<.4))
  assert.ok(fronts.some(p=>p.x>.04&&p.x<.1&&p.y<.4))
  assert.ok(fronts.some(p=>p.material===5&&p.x>9))
  assert.ok(fronts.some(p=>p.material===2&&p.x<-8))
  assert.ok(fronts.some(p=>p.material===2&&p.x>8))
})

test('the fabric windsock has five hollow, tapered bands with a free downwind opening',()=>{
  const cloth=geometry(buildWindsock).filter(p=>p.x>=.45-.0001&&p.y<5&&
    [0xf06d30,0xe8e7d9].includes(p.color))
  assert.equal(cloth.length,5*12*6)
  for(const [center,radii] of [[.45,[.41,.43]],[3.12,[.12,.14]]]){
    const ys=cloth.filter(p=>Math.abs(p.x-center)<.001).map(p=>p.y)
    const radius=(Math.max(...ys)-Math.min(...ys))/2
    assert.ok(radius>radii[0]&&radius<radii[1])
  }
})
