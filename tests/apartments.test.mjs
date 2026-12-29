import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {apartment,nearBuyeong505,towerProfile} from '../public/src/apartments.js'
import {Mesh} from '../public/src/mesh.js'
import {closestSegment} from '../public/src/math.js'

const apartments=world.buildings.filter(b=>b.type==='apt')
const towers=apartments.filter(b=>b.x>960&&b.x<1340&&b.z>-225&&b.z<350)
  .map(b=>[b,towerProfile(b)]).filter(([,p])=>p)
const at=(x,z)=>apartments.find(b=>Math.hypot(b.x-x,b.z-z)<1)

function draw(b,detail=true){
  const mesh=new Mesh(),labels=[]
  const sign=(a,c,d,e,text,bg,fg,paint)=>{
    assert.match(bg,/^#[a-f\d]{6}$/i)
    assert.match(fg,/^#[a-f\d]{6}$/i)
    assert.equal(paint,true,'painted lettering must not glow like a shop sign')
    labels.push({text,x:(a[0]+c[0])/2,z:(a[2]+c[2])/2})
    mesh.quad(a,c,d,e,0xffffff,9)
  }
  assert.equal(apartment(mesh,sign,world,b,detail),true)
  return {mesh,labels}
}

test('Gwangdeok-ro has 30 distinct tower profiles and the registered floor counts',()=>{
  const complexes=new Map()
  for(const [b,p] of towers){
    assert.equal(towerProfile({...b,i:-1}).number,p.number)
    assert.ok(Math.abs(p.height-(p.floors*2.96+.9))<=.051)
    if(!complexes.has(p.complex))complexes.set(p.complex,{})
    const levels=complexes.get(p.complex)
    assert.ok(!(p.number in levels),'two footprints matched '+p.name)
    levels[p.number]=p.floors
  }
  assert.equal(towers.length,30)
  assert.equal(complexes.size,7)
  assert.deepEqual(complexes.get('미륭타운'),{101:12,102:11,103:11})
  assert.deepEqual(complexes.get('유창허니문3차'),{201:12,202:12})
  assert.deepEqual(complexes.get('유창허니문2차'),{101:12,102:12})
  assert.deepEqual(complexes.get('화순부영2차'),{201:12,202:12,203:12,204:12,205:12})
  assert.deepEqual(complexes.get('화순청전아파트'),{101:15,102:14,103:15,104:14,105:13,106:13})
  assert.deepEqual(complexes.get('화순부영1차'),{101:15,102:15,103:14,104:14,105:13,106:13})
  assert.deepEqual(complexes.get('화순부영3차'),{301:15,302:15,303:15,304:15,305:15,306:15})
})

test('Buyeong 5 has six numbered fourteen-storey towers on the east side of Gwangdeok-ro',()=>{
  const towers=apartments.filter(b=>b.complex==='화순부영5차').sort((a,b)=>a.number-b.number)
  assert.deepEqual(towers.map(b=>b.number),[501,502,503,504,505,506])
  for(const [i,b] of towers.entries()){
    assert.equal(b.name,'화순부영5차 '+b.number+'동')
    assert.equal(b.floors,14)
    const labels=draw(b).labels
    assert.ok(labels.some(l=>l.text==='부영 5차'),b.name)
    assert.ok(labels.some(l=>l.text===String(b.number)),b.name)
    if(i%2===0){
      assert.ok(b.x<towers[i+1].x,'west and east rows')
      assert.ok(labels.some(l=>l.text==='부영 5차'&&l.x<b.x0+1.5),'street-facing name')
    }
    if(i>=2)assert.ok(b.z>towers[i-2].z,'501/502 stand north of 503/504')
  }
  for(const [complex,base,count] of [['화순금호타운',101,6],['화순부영6차',601,8]]){
    const group=apartments.filter(b=>b.complex===complex).sort((a,b)=>a.number-b.number)
    assert.deepEqual(group.map(b=>b.number),Array.from({length:count},(_,i)=>base+i))
    assert.ok(group.every(b=>b.x<towers[0].x&&b.floors===15))
  }
  assert.equal(at(960,-439.5).number,undefined,'the adjoining footprint does not duplicate 607')
})

test('only Buyeong 5 tower 505 carries the 하얀이집 plaque, with both end walls still numbered',()=>{
  const group=apartments.filter(b=>b.complex==='화순부영5차')
  for(const b of group){
    assert.equal(nearBuyeong505(world,b),b.number===505)
    const {labels}=draw(b)
    const plaques=labels.filter(l=>l.text==='하얀이집')
    if(b.number!==505){assert.equal(plaques.length,0);continue}
    assert.equal(plaques.length,2)
    assert.ok(nearBuyeong505(world,{x:b.x1+2,z:b.z}))
    assert.ok(nearBuyeong505(world,{x:b.x,z:b.z1+2}))
    for(const x of [b.x0,b.x1])for(const text of ['하얀이집','505','부영 5차']){
      assert.ok(labels.some(l=>l.text===text&&Math.abs(l.x-x)<.5),text+' at '+x)
    }
  }
})

test('new named estates show a readable gable on rotated and stepped footprints',()=>{
  for(const [complex,count] of [['힐스테이트 화순',6],['화순광신프로그레스',7],['한국아델리움 더숲',3],['화순센텀모아엘가 트레뷰',3]]){
    const group=apartments.filter(b=>b.complex===complex)
    assert.equal(group.length,count)
    for(const b of group){
      const {labels}=draw(b)
      assert.ok(labels.some(l=>l.text===complex),b.name)
      assert.ok(labels.some(l=>l.text===String(b.number)),b.name)
    }
  }
  assert.equal(at(1404.9,-296.7).floors,15)
  assert.equal(at(-88.3,125.7).floors,14)
  const pending=apartments.filter(b=>b.complex==='힐스테이트 화순 2차')
  assert.equal(pending.length,3)
  for(const b of pending){
    assert.equal(b.name,b.complex)
    assert.ok(draw(b).labels.every(l=>l.text===b.complex))
  }
})

test('only apartment footprints receive tower labels within 1.5 metres',()=>{
  const a=at(1103,198.5)
  assert.equal(towerProfile(a).number,205)
  assert.equal(towerProfile({...a,x:a.x+2}),null)
  const shop={...a,type:'shop'}
  assert.equal(towerProfile(shop),null)
  assert.equal(apartment(new Mesh(),null,world,shop),false)
  assert.equal(towerProfile(at(1194.9,112.5)).floors,15)
  assert.equal(towerProfile(at(1207.4,195.6)).floors,13)
  assert.equal(towerProfile(at(1272.7,-94.7)).number,306)
})

test('the opening street has distinct lettering on the exposed end walls',()=>{
  const east=at(1103,198.5),front=draw(east).labels.filter(l=>l.x>east.x1-.1)
  assert.deepEqual(front.map(l=>l.text),['사랑으로','205','205'])
  const transverse=at(1110.7,262)
  const sides=draw(transverse).labels.filter(l=>l.text==='202')
  assert.ok(sides.some(l=>l.z<transverse.z0+.3)&&sides.some(l=>l.z>transverse.z1-.3))
  assert.ok(draw(at(1084.9,323)).labels.some(l=>l.text==='미 륭 타 운'))
  const right=at(1196.7,154.3)
  assert.ok(draw(right).labels.some(l=>l.text==='청 전'&&l.x<right.x0+.4))
})

test('south-facing balconies and north-facing access corridors use different window patterns',()=>{
  // The packed normal's Z component is positive on a south-facing wall.
  const faces=b=>{
    const {mesh}=draw(b,false)
    const materials={}
    for(let i=0;i<mesh.count;i+=3){
      const normal=mesh.u[i*6+3],z=(normal<<8)>>24,mat=normal>>>24
      if(Math.abs(z)>122&&mat>=10)materials[Math.sign(z)]=mat
    }
    return [materials[1],materials[-1]]
  }
  assert.deepEqual(faces(at(1084.9,323)),[11,10])
  assert.deepEqual(faces(at(1190.7,28.4)),[11,12])
  assert.deepEqual(faces(at(1036,197.1)),[12,10])
})

test('Miryung 103 and Yuchang 202 have their own street-facing paint scheme',()=>{
  const miryung=at(1084.9,323),yuchang=at(1110.7,262)
  const {mesh,labels}=draw(miryung)
  assert.deepEqual(labels.filter(l=>l.x>miryung.x1-.1).map(l=>l.text),['미 륭 타 운','103'])
  const heights=(m,b,color)=>{
    const levels=new Set()
    for(let i=0;i<m.count;i++){
      const j=i*6
      if(m.u[j+4]===color&&m.f[j]>b.x1-.2)
        levels.add(Math.round((m.f[j+1]-b.y)*10))
    }
    return levels
  }
  assert.ok(heights(mesh,miryung,0x9fb2bd).size>12)
  const accents=heights(draw(yuchang).mesh,yuchang,0xdfb774)
  assert.ok(Math.min(...accents)<=1&&Math.max(...accents)>350)
})

test('apartment geometry is finite, keeps low detail cheap and leaves road surfaces clear',()=>{
  let detailed=0,distant=0
  for(const b of apartments){
    const {mesh}=draw(b)
    const low=draw(b,false)
    assert.equal(low.labels.length,0)
    assert.ok(low.mesh.count<=mesh.count)
    assert.ok(mesh.count<4800,'excessive vertices at '+b.i)
    assert.equal(mesh.count%3,0)
    detailed+=mesh.count
    distant+=low.mesh.count
    const seen=new Set()
    for(let i=0;i<mesh.count;i++){
      const x=mesh.f[i*6],y=mesh.f[i*6+1],z=mesh.f[i*6+2]
      assert.ok(Number.isFinite(x+y+z))
      if(y>world.height(x,z)+4.1)continue
      const key=x+','+z
      if(seen.has(key))continue
      seen.add(key)
      for(const s of world.roads.at(x,z)){
        if(!s.kind)continue
        assert.ok(closestSegment(x,z,s.ax,s.az,s.bx,s.bz).d>=s.width/2-.01,'road overlap at '+b.i)
      }
    }
  }
  assert.ok(distant*5<detailed)
  assert.ok(detailed<apartments.length*2300)
})
