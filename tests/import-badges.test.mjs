import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {fleet} from '../public/src/fleet.js'
import {addImportBadges} from '../public/src/import-badges.js'

const types=['model3','modely','gt3rs','cabrio','taycan','continental','phantom','dawn','amggt','r8','dbs']
const paint=0xfedcba
const point=(m,i)=>[m.f[i],m.f[i+1],m.f[i+2]]

// Project the unadorned mesh along a mounting axis, retaining only triangles
// near the test points. The star floats across the open spaces between grille blades.
function skinAt(body,side,points){
  const orient=([x,y,z])=>side==='hood'?[x,z,y]:[x,y,side==='front'?-z:z]
  const samples=points.map(orient),xs=samples.map(p=>p[0]),ys=samples.map(p=>p[1])
  const left=Math.min(...xs),right=Math.max(...xs),low=Math.min(...ys),high=Math.max(...ys)
  const faces=[]
  for(let i=0;i<body.count*6;i+=18){
    const [a,b,c]=[0,6,12].map(k=>orient(point(body,i+k)))
    if([a,b,c].every(p=>p[0]<left)||[a,b,c].every(p=>p[0]>right)||
      [a,b,c].every(p=>p[1]<low)||[a,b,c].every(p=>p[1]>high))continue
    const d=b.map((p,j)=>p-a[j]),e=c.map((p,j)=>p-a[j]),det=d[0]*e[1]-e[0]*d[1]
    if(Math.abs(det)>1e-10)faces.push({a,d,e,det,col:body.u[i+4],mat:body.u[i+3]>>>24})
  }
  return samples.map(([x,y,z])=>{
    let nearest=-Infinity,surface
    for(const f of faces){
      const {a,d,e,det}=f,px=x-a[0],py=y-a[1]
      const u=(px*e[1]-py*e[0])/det,v=(py*d[0]-px*d[1])/det
      if(u<-.0001||v<-.0001||u+v>1.0001)continue
      const depth=a[2]+u*d[2]+v*e[2]
      if(depth>nearest){nearest=depth;surface=f}
    }
    return {gap:z-nearest,col:surface?.col,mat:surface?.mat}
  })
}

for(const type of types)test(type+' has fitted dimensional factory badging',()=>{
  const body=new Mesh(),trim=new Mesh(),dark=new Mesh()
  fleet[type].build(body,'#fedcba')
  addImportBadges(trim,type,paint)
  addImportBadges(dark,type,'#11161c')
  assert.ok(trim.count>110&&trim.count/3<=1000)
  assert.equal(trim.count,dark.count)
  const mounts=new Map(),colours=new Set()
  for(let i=0;i<trim.count*6;i+=18){
    const triangle=[0,6,12].map(k=>point(trim,i+k))
    for(const k of [0,6,12]){
      assert.deepEqual(point(trim,i+k),point(dark,i+k))
      colours.add(trim.u[i+k+4])
    }
    const center=triangle[0].map((n,j)=>(n+triangle[1][j]+triangle[2][j])/3)
    const side=center[2]>0?'rear':type==='amggt'&&center[1]<.673?'front':'hood'
    if(!mounts.has(side))mounts.set(side,new Map())
    const group=mounts.get(side)
    for(const p of [...triangle,center])group.set(p.join('/'),p)
  }
  assert.ok(colours.size>=3)
  assert.equal(mounts.has('hood'),type!=='dawn'&&type!=='phantom')
  assert.ok(mounts.has('rear'))
  for(const [side,group] of mounts){
    const surfaces=skinAt(body,side,[...group.values()])
    if(side==='front'){
      assert.equal(type,'amggt')
      assert.ok(surfaces.some(p=>p.mat===6&&p.gap<.007))
      const missed=surfaces.filter(p=>!(p.gap>.0002&&p.gap<.064&&[0x15191c,0xbfc9ca,paint].includes(p.col)))
      assert.equal(missed.length,0,JSON.stringify(missed.slice(0,3)))
    }else{
      assert.ok(surfaces.every(p=>p.mat===1&&p.col===paint))
      assert.ok(surfaces.every(p=>p.gap>.0002&&p.gap<.008))
    }
  }
})

test('vehicles without these factory emblems retain their own body',()=>{
  for(const id of ['cybertruck','roadster','k5','m4','toString']){
    const mesh=new Mesh()
    addImportBadges(mesh,id,'#f1f2f3')
    assert.equal(mesh.count,0)
  }
})
