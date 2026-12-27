import assert from 'node:assert/strict'
import test from 'node:test'
import {world} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'
import {nanum,nanumFloor} from '../public/src/nanum.js'

const church=world.buildings.find(b=>b.name==='나눔의교회')
const point=(u,v)=>[church.x0+15.5+u,church.z0+v]

function renderedFloor(mesh,x,z){
  let top=-Infinity
  for(let i=0;i<mesh.count*6;i+=18){
    const f=mesh.f,ax=f[i],az=f[i+2],bx=f[i+6],bz=f[i+8],cx=f[i+12],cz=f[i+14]
    const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz)
    if(Math.abs(det)<1e-7)continue
    const a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det,b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det,c=1-a-b
    if(Math.min(a,b,c)<-1e-6)continue
    const y=a*f[i+1]+b*f[i+7]+c*f[i+13]
    if(y<church.y+.8)top=Math.max(top,y)
  }
  return top
}

test('the accessible church ramp, landing, treads and their nosings match the rendered surfaces',()=>{
  for(const detail of [false,true]){
    const mesh=new Mesh()
    nanum(mesh,()=>{},world,church,[],detail)
    const walk=[[1.94,4.75],[1.605,4.75],[1.274,4.75],[.78,4.75],
      [2.04,4.75],[1.71,4.75],[1.378,4.75],
      [.7,.82],[.7,1.47],[.7,2.23],[.7,3.06],[.7,3.08]]
    for(const [u,v] of walk){
      const [x,z]=point(u,v),y=nanumFloor(church,x,z)
      assert.equal(world.blocked(x,z,.28),'')
      assert.ok(Math.abs(y-renderedFloor(mesh,x,z))<.0001,'surface mismatch at '+[u,v])
    }
    for(const [u,v] of [[2.2,4.75],[1.5,2],[.1,1],[.7,.64],[.7,6.6],[8,5]]){
      assert.equal(nanumFloor(church,...point(u,v)),-Infinity)
    }
  }
  for(const u of [.18,1.12]){
    assert.ok(Math.abs(nanumFloor(church,...point(u,.80))-(church.y+.13-.063))<1e-8)
    assert.ok(Math.abs(nanumFloor(church,...point(u,3.07))-(church.y+.13-.063+2.27*.222))<1e-8)
  }
})
