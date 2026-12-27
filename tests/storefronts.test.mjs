import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {storefront} from '../public/src/storefronts.js'
import {rng,closestSegment} from '../public/src/math.js'
import {world} from './fixture.mjs'

// A sample of tenant records at the starting street tests the floors and categories
// consumed by storefront(), independently of the geography importer's nearest match.
const startStreet=[
  ['135',[['윤태원공인중개사사무소','부동산 중개/대리업','1'],['화성숯불구이','돼지고기 구이/찜','1'],['온누리공인중개사사무소','부동산 중개/대리업','1']]],
  ['136',[['행복브라인드프라자','침구류/커튼 소매업',''],['샴푸보이','미용실','1'],['교촌치킨','치킨',''],['예인옷수선','의류/이불 수선업','1']]],
  ['138',[['광덕포차','요리 주점',''],['한솥도시락','백반/한정식','1']]],
  ['140',[['친구야놀자','요리 주점','1'],['요넥스','운동용품 소매업','1'],['벨루스톤힐링CAFE화순','건강보조식품 소매업','2']]],
  ['140-1',[['미소공인중개사사무소','부동산 중개/대리업',''],['네일드날','네일숍','1']]],
  ['142',[['비스켓','여성 의류 소매업','1'],['페리카나치킨','치킨','1'],['화순종합열쇠','철물/공구 소매업','1']]]
]
const base={y:87,height:7,floors:2,clearance:1.18,i:1183}
function facade(w,angle=.67){
  const rx=Math.cos(angle),rz=Math.sin(angle)
  return {w,x:25,z:-43,rx,rz,nx:-rz,nz:rx}
}
function build(building,face=facade(13)){
  const mesh=new Mesh(),signs=[]
  storefront(mesh,(a,b,c,d,text,bg,fg)=>{
    signs.push({a,b,c,d,text,bg,fg})
    mesh.quad(a,b,c,d,0xffffff,7)
  },building,face,rng(building.i||1),'#b5a995')
  return {mesh,signs}
}
function checkLimits(mesh,b,f){
  for(let i=0;i<mesh.count;i++){
    const x=mesh.f[i*6]-f.x,h=mesh.f[i*6+1]-b.y,z=mesh.f[i*6+2]-f.z
    const u=x*f.rx+z*f.rz,v=x*f.nx+z*f.nz
    assert.ok(Math.abs(u)<=f.w/2+.001,'past corner')
    assert.ok(v>=-.001&&v<=b.clearance+.001,'street-side projection')
    assert.ok(h>=-.001&&h<=b.height+.001,'outside wall height')
  }
}

test('all named starting-street tenants and civic numbers are legible on their assigned floor',()=>{
  for(const [number,shops] of startStreet){
    const b={...base,address:'광덕로 '+number,shops},f=facade(13),{mesh,signs}=build(b,f)
    assert.ok(signs.some(s=>s.text===number),'address plate')
    for(const [name,,floor] of shops){
      const s=signs.find(s=>s.text===name)
      assert.ok(s,name)
      if(floor==='2')assert.ok(s.a[1]-b.y>=3.51)
      else assert.ok(s.c[1]-b.y<3.5)
      const ux=(s.b[0]-s.a[0])*f.rx+(s.b[2]-s.a[2])*f.rz
      assert.ok(ux>0&&s.c[1]>s.b[1],name)
    }
    const blade=signs.filter(s=>Math.abs((s.b[0]-s.a[0])*f.rx+(s.b[2]-s.a[2])*f.rz)<.001)
    assert.equal(blade.length,2)
    const component=s=>(s.b[0]-s.a[0])*f.nx+(s.b[2]-s.a[2])*f.nz
    assert.ok(component(blade[0])>0&&component(blade[1])<0,'both sides read outward')
    assert.ok(mesh.count/3>=145&&mesh.count/3<=400,number+' triangle budget: '+mesh.count/3)
    checkLimits(mesh,b,f)
  }
})

test('short facades, tight setbacks, floor directories and empty source records remain usable',()=>{
  const f=facade(3.3,-2.77)
  for(const h of [1.6,3.65,4.75,7,10.1])for(const clearance of [.08,.32,1.12,4.2]){
    const shops=[['정원','카페','지하2층'],['한솔 의원','내과/소아과 의원','2'],['정원','카페','지하2층']]
    const b={...base,height:h,clearance,shops}, {mesh,signs}=build(b,f)
    assert.ok(mesh.count>0&&signs.filter(s=>s.text==='B2 정원').length===1)
    checkLimits(mesh,b,f)
  }
  const unknown={...base,shops:null}
  assert.deepEqual(build(unknown).signs,build(unknown).signs)
  assert.ok(build({...unknown,name:'동네 상점'}).signs.some(s=>s.text==='동네 상점'))
  assert.equal(build({...unknown,clearance:.02}).mesh.count,0)
})

test('storefront decorations stay clear of real carriageways at each start-street building',()=>{
  for(const [id,number] of [[1172,'135'],[1173,'136'],[1183,'138'],[1185,'140'],[1223,'142']]){
    const b={...world.buildings[id],shops:startStreet.find(s=>s[0]===number)[1]}
    const ring=b.ring
    for(let i=0;i<ring.length;i+=2){
      const j=(i+2)%ring.length,w=Math.hypot(ring[i]-ring[j],ring[i+1]-ring[j+1])
      if(w<3.8)continue
      const rx=(ring[i]-ring[j])/w,rz=(ring[i+1]-ring[j+1])/w
      const f={x:(ring[i]+ring[j])/2,z:(ring[i+1]+ring[j+1])/2,w,rx,rz,nx:-rz,nz:rx}
      const {mesh}=build(b,f)
      checkLimits(mesh,b,f)
      for(let k=0;k<mesh.count;k++){
        const x=mesh.f[k*6],z=mesh.f[k*6+2]
        for(const s of world.roads.at(x,z)){
          if(!s.kind)continue
          assert.ok(closestSegment(x,z,s.ax,s.az,s.bx,s.bz).d>=s.width/2-.01,'광덕로 '+number)
        }
      }
    }
  }
})
