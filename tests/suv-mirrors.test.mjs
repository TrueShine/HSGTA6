import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildSideMirror} from '../public/src/suv-mirror.js'
import {buildSportage} from '../public/src/sportage.js'
import {buildRexton} from '../public/src/rexton.js'
import {buildMorning} from '../public/src/morning.js'
import {buildX5} from '../public/src/x5.js'

const difference=(a,b)=>a.map((n,i)=>n-b[i])
const dot=(a,b)=>a.reduce((d,n,i)=>d+n*b[i],0)
function distanceSquared(p,a,b,c){
  const u=difference(b,a),v=difference(c,a),w=difference(p,a)
  const uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),wu=dot(w,u),wv=dot(w,v),d=uu*vv-uv*uv
  const h=(wu*vv-wv*uv)/d,k=(wv*uu-wu*uv)/d
  if(h>=0&&k>=0&&h+k<=1)return Math.max(0,dot(w,w)-wu*h-wv*k)
  return Math.min(...[[a,b],[b,c],[c,a]].map(([x,y])=>{
    const line=difference(y,x),q=difference(p,x),s=Math.max(0,Math.min(1,dot(q,line)/dot(line,line)))
    return dot(q,q)-2*s*dot(q,line)+s*s*dot(line,line)
  }))
}

for(const [type,build,coat,center,foot,span,budget] of [
  ['x5',buildX5,0x72848c,1.008,.864,.205,4000],
  ['sportage',buildSportage,0x7b9297,.959,.819,.200,4000],
  ['rexton',buildRexton,0x71848d,.977,.847,.211,4250],
  ['morning',buildMorning,0x566976,.799,.701,.175,3200]
]){
  test(type+' has two convex mirrors with painted caps, inset glass and wraparound lamps',()=>{
    const body=new Mesh(),right=new Mesh(),left=new Mesh(),repaint=new Mesh()
    build(body,'#eae9e4')
    buildSideMirror(right,type,1,'#eae9e4')
    buildSideMirror(left,type,-1,'#eae9e4')
    buildSideMirror(repaint,type,1,'#254b40')
    const key=(x,y,z,c,mat)=>[x.toFixed(5),y.toFixed(5),z.toFixed(5),c,mat].join('/')
    const bodyKeys=new Set(),leftKeys=new Set(),glass=[],normals=new Set(),nose=new Set()
    function each(mesh,fn){
      for(let i=0;i<mesh.count*6;i+=6)
        fn(mesh.f[i],mesh.f[i+1],mesh.f[i+2],mesh.u[i+4],mesh.u[i+3]>>>24,mesh.u[i+3],i)
    }
    each(body,(x,y,z,c,mat)=>bodyKeys.add(key(x,y,z,c,mat)))
    each(left,(x,y,z,c,mat)=>leftKeys.add(key(-x,y,z,c,mat)))
    let minX=Infinity,maxX=-Infinity,seals=0,lamps=0,whites=0
    each(right,(x,y,z,c,mat,n,i)=>{
      const p=key(x,y,z,c,mat)
      assert.ok(bodyKeys.has(p)&&leftKeys.has(p),'both body meshes contain reflected assembly')
      minX=Math.min(minX,x);maxX=Math.max(maxX,x)
      assert.ok(repaint.f[i]===x&&repaint.f[i+1]===y&&repaint.f[i+2]===z)
      if(mat===2){
        assert.equal(c,coat)
        assert.ok((n<<8>>24)>110,'glass faces rearward')
        glass.push({x,y,z});normals.add(n)
      }
      if(mat===1){
        whites++;nose.add(z.toFixed(5))
        assert.equal(repaint.u[i+4],0x254b40)
      }else assert.equal(repaint.u[i+4],c)
      if(mat===19)seals++
      if(c===0xe1d8c3&&mat===6)lamps++
    })
    assert.ok(minX<foot&&maxX>center+span*.46)
    assert.ok(whites>200&&nose.size>=36,'paint follows a rounded leading surface')
    const edge=glass.slice().sort((a,b)=>a.x-b.x)
    const middle=glass.filter(p=>Math.abs(p.x-center)<.00001).sort((a,b)=>a.y-b.y)
    const crown=middle[Math.floor(middle.length/2)].z-(edge[0].z+edge.at(-1).z)/2
    assert.ok(crown>.002&&crown<.007&&normals.size>12,'coated glass protrudes 2–7 mm past its edge plane')
    const housing=[],lens=[]
    for(let i=0;i<right.count*6;i+=18){
      const color=right.u[i+4],mat=right.u[i+3]>>>24
      const triangle=[0,6,12].map(v=>Array.from(right.f.subarray(i+v,i+v+3)))
      if(mat===1||mat===19)housing.push(triangle)
      if(color===0xb6b8ae)lens.push(...triangle)
    }
    for(const p of lens){
      const gap=Math.sqrt(Math.min(...housing.map(([a,b,c])=>distanceSquared(p,a,b,c))))
      assert.ok(gap<.0033,'repeater follows the housing within 3.3 mm: '+gap)
    }
    assert.ok(seals>100&&lamps>0)
    assert.ok(right.count/3<430)
    assert.ok(body.count/3<budget)
  })
}
