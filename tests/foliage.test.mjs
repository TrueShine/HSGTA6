import assert from 'node:assert/strict'
import test from 'node:test'
import {Mesh} from '../public/src/mesh.js'
import {plantTree,vergePatch} from '../public/src/foliage.js'
import {plantVerge,plantWoodland} from '../public/src/scenery.js'
import {inRing,polyBounds} from '../public/src/math.js'

const box={x0:-1100,z0:-2900,x1:-988,z1:-2788}
const ring=(a,b,c,d)=>[a,b,c,b,c,d,a,d]
const polygon=(type,r)=>({type,ring:r,...polyBounds(r)})
const grid=(items=[])=>({size:64,at:()=>items})
const line=(x,z,w,extent=130)=>({x0:x,z0:z,x1:x+extent,z1:z,
  ax:x,az:z,bx:x+extent,bz:z,dx:1,dz:0,start:0,d:extent,width:w,kind:2,index:17})
function site(type='forest'){
  return {height:()=>118,inside:()=>true,roads:grid(),water:grid(),tracks:grid(),
    homes:grid(),barriers:grid(),practiceRoads:grid(),props:grid(),viaducts:{has:()=>false},
    plots:grid([polygon(type,ring(-1150,-2950,-900,-2700))])}
}
function each(mesh,fn){
  for(let i=0;i<mesh.count;i++){
    const stride=i*6
    fn(mesh.f[stride],mesh.f[stride+1],mesh.f[stride+2],mesh.u[stride+3]>>>24,mesh.u[stride+4])
  }
}
function peak(m){
  let y=-Infinity,point
  each(m,(x,yy,z)=>{if(yy>y){y=yy;point=[x,y,z]}})
  return point
}
test('pine, oak, zelkova and ginkgo keep their skyline and stem in both levels of detail',()=>{
  const data=new Set()
  for(const species of ['pine','oak','zelkova','ginkgo']){
    const high=new Mesh(),low=new Mesh()
    plantTree(high,0,0,0,12,47131,true,species)
    plantTree(low,0,0,0,12,47131,false,species)
    assert.deepEqual(peak(high),peak(low))
    assert.ok(peak(high)[1]>11&&peak(high)[1]<13)
    let root=false,height=0
    const colours=new Set()
    each(high,(x,y,z,mat,col)=>{
      assert.ok([x,y,z].every(Number.isFinite))
      if(y<0&&Math.hypot(x,z)<.5)root=true
      if(mat===15){height=Math.max(height,Math.hypot(x,z));colours.add(col)}
    })
    assert.ok(root&&colours.size>20&&height<(species==='pine'?.63:.55)*12)
    assert.ok(low.count<high.count*.37)
    data.add(high.u[4]+':'+[...colours][0])
  }
  assert.equal(data.size,4)
})
test('a 112 metre woodland tile regenerates exactly from its seed with bounded near and far geometry',()=>{
  const w=site(),far=new Mesh(),close=new Mesh(),again=new Mesh()
  plantWoodland(far,w,box,88251,false)
  plantWoodland(close,w,box,88251,true)
  plantWoodland(again,w,box,88251,true)
  assert.deepEqual(close.data,again.data)
  assert.ok(close.count>12000&&close.count/3<18000)
  assert.ok(far.count/3<3000)
  assert.deepEqual(peak(close),peak(far))
})
test('no branches or groundcover cross a mapped road, river, rail, building or water parcel',()=>{
  const w=site()
  w.roads=grid([line(-1115,-2878,5.4)])
  w.water=grid([line(-1115,-2844,6.6)])
  w.tracks=grid([line(-1115,-2808,3)])
  const home=polygon('building',ring(-1055,-2837,-1034,-2815))
  const pond=polygon('lake',ring(-1022,-2872,-1002,-2857))
  w.homes=grid([home]);w.plots=grid([...w.plots.at(),pond])
  for(const detail of [true,false]){
    const m=new Mesh();plantWoodland(m,w,box,871,detail)
    assert.ok(m.count>0)
    each(m,(x,_y,z)=>{
      for(const s of [...w.roads.at(),...w.water.at(),...w.tracks.at()])assert.ok(Math.abs(z-s.az)>s.width/2)
      assert.ok(!inRing(home.ring,x,z)&&!inRing(pond.ring,x,z))
    })
  }
})
test('verges grow low varied grasses and flowers along farm roads and exclude crossings and asphalt',()=>{
  const w=site('farm'),s=line(-1100,-2850,4.5),m=new Mesh()
  w.roads=grid([s]);w.props=grid([{type:'stop',x:-1050,z:-2850}])
  plantVerge(m,w,s,box)
  assert.ok(m.count>1000&&m.count/3<2600)
  let flowers=0,plumes=0
  each(m,(x,y,z,mat,col)=>{
    assert.equal(mat,15)
    assert.ok(Math.abs(z-s.az)>s.width/2)
    assert.ok(Math.hypot(x+1050,z+2850)>5)
    assert.ok(y<119.2)
    if(col===0xe9e4c3)flowers++
    if(col===0xc7b77d||col===0xd8c58c||col===0xbbae75)plumes++
  })
  assert.ok(flowers&&plumes)
  const capped=new Mesh()
  assert.equal(plantVerge(capped,w,s,box,1),1)
  assert.ok(capped.count>100&&capped.count<300)
  for(const style of ['grass','plume','flower']){
    const patch=new Mesh()
    vergePatch(patch,w,0,0,312349,style)
    assert.ok(patch.count>100&&patch.count<300)
  }
  const field=new Mesh();plantWoodland(field,w,box,3334,true)
  assert.equal(field.count,0)
})
test('the fair plaza and its track approach remain clear even with a forest parcel underneath',()=>{
  const w=site(),m=new Mesh(),park={x0:1005,z0:1413,x1:1070,z1:1478}
  w.plots=grid([polygon('forest',ring(650,1180,1180,1540))])
  plantWoodland(m,w,park,21,true)
  plantVerge(m,w,line(1004,1442,4),park)
  assert.equal(m.count,0)
})
