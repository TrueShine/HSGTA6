import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {building} from '../public/src/architecture.js'
import {frontageProfile} from '../public/src/shop-corners.js'
import {world} from './fixture.mjs'

const at=n=>world.buildings.find(b=>b.address==='광덕로 '+n)
function draw(b,detail=true){
  const mesh=new Mesh(),signs=[]
  building(mesh,{writer:()=> (a,c,d,e,text,bg,fg)=>{
    signs.push({a,c,d,e,text,bg,fg})
    mesh.quad(a,c,d,e,0xffffff,7)
  }},world,b,detail)
  const rows=Array.from({length:mesh.count},(_,i)=>{
    const j=i*6
    return {x:mesh.f[j],h:mesh.f[j+1]-b.y,z:mesh.f[j+2],color:mesh.u[j+4],
      mat:mesh.u[j+3]>>>24,u:(mesh.u[j+5]&65535)/1024,v:(mesh.u[j+5]>>>16)/1024}
  })
  return {rows,signs}
}

test('the corner storefront depends on the reported ground-floor tenant and address',()=>{
  const b=at(138)
  assert.ok(frontageProfile({...b,i:0,x:0,z:0}).corner)
  for(const change of [{type:'house'},{address:'광덕로 140'},{shops:[]},
    {shops:[['한솥도시락','백반/한정식',2]]},{shops:undefined}]){
    assert.equal(frontageProfile({...b,...change}),null)
  }
  const {signs}=draw({...b,shops:b.shops.filter(s=>s[0]!=='한솥도시락')})
  assert.ok(!signs.some(s=>s.text.includes('한솥')))
})

test('black and gold Hansot fascia spans the west and south faces of Gwangdeok-ro 138',()=>{
  const b=at(138)
  for(const shops of [b.shops,[...b.shops].reverse()]){
    const {signs,rows}=draw({...b,shops})
    const main=signs.filter(s=>s.text==='한솥')
    assert.equal(main.length,2)
    assert.ok(main.every(s=>s.bg==='#181a1b'&&s.fg==='#f4b943'))
    assert.ok(main.some(s=>s.a[0]<b.x0&&s.c[2]>s.a[2]+4))
    assert.ok(main.some(s=>s.a[2]>b.z1&&s.c[0]>s.a[0]+4))
    const door=signs.find(s=>s.text==='한솥도시락')
    const pub=signs.find(s=>s.text==='광덕포차')
    assert.ok(door.a[2]>pub.a[2]&&pub.a[0]<b.x0+.3)
    assert.ok(rows.some(p=>p.color===0xddc5a0&&p.h<2.5))
    assert.ok(rows.some(p=>p.color===0xd7dad7&&p.h>4&&p.mat===6))
  }
})

test('masonry uses metre UVs on the two observed facades, retaining the upper tenant',()=>{
  for(const [number,color] of [[138,0x7c4438],[140,0xd1a198]]){
    const b=at(number),{rows,signs}=draw(b)
    const brick=rows.filter(p=>p.mat===18)
    assert.equal(brick.length,12)
    assert.ok(brick.every(p=>p.color===color))
    assert.ok(brick.some(p=>p.u>10&&Math.abs(p.v-b.height)<.001))
    assert.ok(rows.length<2200)
    assert.equal(draw(b,false).signs.length,0)
    for(const [name,,floor] of b.shops){
      const text=signs.find(s=>s.text===name)
      assert.ok(text,name)
      assert.equal(text.a[1]-b.y>3.5,floor===2)
    }
  }
})

test('three small violet valances sit below the pale signs at Gwangdeok-ro 136',()=>{
  const b=at(136),{rows,signs}=draw(b)
  for(const [name,color] of [['교촌치킨',0x836091],['샴푸보이',0x79567e],['예인옷수선',0x82548c]]){
    const label=signs.find(s=>s.text===name)
    assert.ok(label.a[0]<b.x0+.4&&label.bg.startsWith('#ff'))
    assert.ok(rows.some(p=>p.x<b.x0&&p.h<2.4&&p.color===color))
  }
})
