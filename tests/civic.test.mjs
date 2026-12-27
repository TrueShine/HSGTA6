import test from 'node:test'
import assert from 'node:assert/strict'
import {civic} from '../public/src/civic.js'
import {Mesh} from '../public/src/mesh.js'
import {closestSegment} from '../public/src/math.js'
import {world} from './fixture.mjs'

const expected=new Map([
  ['나눔의교회',1],['화순군청',1],['화순우체국',1],['화순역',1],['화순 고인돌시장',2],
  ['화순시외버스공용정류장',1],['화순전남대학교병원',1]
])
const sites=world.buildings.filter(b=>expected.has(b.name))
function generate(b,detail=true){
  const mesh=new Mesh(),signs=[]
  const built=civic(mesh,(a,b,c,d,text)=>{
    signs.push({a,b,c,d,text})
    mesh.quad(a,b,c,d,0,7)
  },world,b,detail)
  return {mesh,signs,built}
}

test('each civic model uses its named footprint, emits a readable sign, and supports both detail levels',()=>{
  for(const [name,count] of expected)assert.equal(sites.filter(b=>b.name===name).length,count,name)
  for(const b of sites){
    const coarse=generate(b,false),full=generate(b)
    assert.ok(coarse.built&&full.built,b.name)
    assert.ok(coarse.mesh.count>=300&&full.mesh.count>coarse.mesh.count,b.name)
    for(const {mesh,signs} of [coarse,full]){
      assert.equal(mesh.count%3,0,b.name)
      for(let i=0;i<mesh.count;i++)for(let j=0;j<3;j++)assert.ok(Number.isFinite(mesh.f[i*6+j]),b.name)
      assert.ok(signs.some(s=>s.text===b.name||(b.name==='화순 고인돌시장'&&s.text==='고인돌전통시장')),b.name)
      for(const {a,b,c,d,text} of signs){
        assert.ok(Math.hypot(b[0]-a[0],b[2]-a[2])>.8,text)
        assert.ok(c[1]-b[1]>.3&&d[1]-a[1]>.3,text)
      }
    }
  }
  for(const b of world.buildings.filter(b=>!expected.has(b.name))){
    const g=new Mesh(1)
    assert.equal(civic(g,()=>assert.fail('unexpected sign'),world,b),false,b.name)
    assert.equal(g.count,0)
  }
})

test('civic roofs, street furniture, signs and landmark geometry clear mapped carriageways',()=>{
  for(const b of sites){
    const {mesh}=generate(b),seen=new Set()
    function check(x,z){
      const key=Math.round(x*1000)+','+Math.round(z*1000)
      if(seen.has(key))return
      seen.add(key)
      for(const s of world.roads.at(x,z)){
        if(s.kind<1||x<s.x0-13||x>s.x1+13||z<s.z0-13||z>s.z1+13)continue
        const d=closestSegment(x,z,s.ax,s.az,s.bx,s.bz).d
        assert.ok(d>=s.width/2-.01,`${b.name} / ${s.name} at ${x.toFixed(2)}, ${z.toFixed(2)}`)
      }
    }
    for(let i=0;i<mesh.count;i+=3){
      const a=i*6,v=mesh.f
      const p=[[v[a],v[a+2]],[v[a+6],v[a+8]],[v[a+12],v[a+14]]]
      for(let j=0;j<3;j++){
        const [x,z]=p[j],[x1,z1]=p[(j+1)%3]
        const steps=Math.max(1,Math.ceil(Math.hypot(x1-x,z1-z)/1.75))
        for(let k=0;k<steps;k++)check(x+(x1-x)*k/steps,z+(z1-z)*k/steps)
      }
      check((p[0][0]+p[1][0]+p[2][0])/3,(p[0][1]+p[1][1]+p[2][1])/3)
    }
  }
})

test('principal signs face each documented approach',()=>{
  const directions={'나눔의교회':[1,0],'화순군청':[-.29,.96],'화순우체국':[0,1],'화순역':[0,-1],
    '화순 고인돌시장':[-1,0],'화순시외버스공용정류장':[1,0],'화순전남대학교병원':[-1,0]}
  for(const b of sites){
    const {signs}=generate(b)
    const [dx,dz]=directions[b.name]
    if(b.name==='화순 고인돌시장'&&b.z1-b.z0<60)continue // Annex faces the shared alley.
    assert.ok(signs.some(({a,b})=>{
      const rx=b[0]-a[0],rz=b[2]-a[2]
      return (-rz*dx+rx*dz)/Math.hypot(rx,rz)>.80
    }),b.name)
  }
})
