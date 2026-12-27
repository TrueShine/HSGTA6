import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'
import {apartment,towerProfile} from '../public/src/apartments.js'
import {HANYANG} from '../public/src/hanyang.js'

const buildings=world.buildings.filter(b=>b.complex===HANYANG)
const at=number=>buildings.find(b=>b.number===number)

function draw(b,detail=true){
  const mesh=new Mesh(),labels=[]
  const sign=(a,b,c,d,text,bg,fg,paint)=>{
    assert.equal(paint,true)
    labels.push({text,x:(a[0]+b[0])/2,z:(a[2]+b[2])/2})
    mesh.quad(a,b,c,d,0xffffff,9)
  }
  assert.equal(apartment(mesh,sign,world,b,detail),true)
  return {mesh,labels}
}

test('Samcheon Hanyang has eleven distinct towers in the published site layout',()=>{
  assert.equal(buildings.length,11)
  const westToEast=row=>buildings.filter(row).sort((a,b)=>a.x-b.x).map(b=>b.number)
  assert.deepEqual(westToEast(b=>b.z>720),[104,103,102,101])
  assert.deepEqual(westToEast(b=>b.z>=675&&b.z<720),[105,106,107,108])
  assert.deepEqual(westToEast(b=>b.z<675),[111,110,109])
  for(const b of buildings){
    assert.equal(b.floors,b.number===102?14:15)
    assert.equal(b.height,b.number===102?42.3:45.3)
    assert.equal(b.name,HANYANG+' '+b.number+'동')
    assert.equal(towerProfile({...b,i:0}).number,b.number)
  }
})

test('each Hanyang high detail mesh has its own number and open roof frame',()=>{
  for(const b of buildings){
    const {mesh,labels}=draw(b)
    assert.ok(labels.some(l=>l.text===String(b.number)))
    assert.ok(mesh.count<4800)
    assert.equal(mesh.count%3,0)
    let overrun=false,frame=false
    for(let i=0;i<mesh.count;i++){
      const above=mesh.f[6*i+1]-b.y-b.height
      if(above>2.6)overrun=true
      if(above>1.7&&above<2)frame=true
    }
    assert.ok(overrun&&frame,b.name+' roof structure')
    const low=draw(b,false)
    assert.ok(low.mesh.count<mesh.count/5)
    assert.equal(low.labels.length,0)
  }
})

test('a single south-facing entrance spans the internal road without blocking its centre',()=>{
  const labels=buildings.flatMap(b=>draw(b).labels)
  const gates=labels.filter(l=>l.text.endsWith('LEEPS')&&l.z>763)
  assert.equal(gates.length,1)
  assert.equal(gates[0].text,'𝓗 LEEPS')
  assert.ok(gates[0].x>-40&&gates[0].x<-35)
  const booth=labels.filter(l=>l.text==='INFORMATION')
  assert.equal(booth.length,1)
  assert.ok(booth[0].x<-47&&booth[0].z>765)
  const {mesh}=draw(at(102))
  let underside=Infinity
  for(let i=0;i<mesh.count;i+=3){
    const triangle=[0,1,2].map(k=>mesh.f.subarray((i+k)*6,(i+k)*6+3))
    if(!triangle.every(p=>p[2]>762&&p[2]<766))continue
    if(!triangle.some(p=>p[0]<-45)||!triangle.some(p=>p[0]>-41))continue
    for(const [x,y,z] of triangle)underside=Math.min(underside,y-world.height(x,z))
  }
  assert.ok(underside>5&&underside<6)
})

test('the four-storey stone base meets warm ivory and the portal has two rows of downlights',()=>{
  const b=at(102),{mesh}=draw(b)
  const stone=[],ivory=[],lights=new Set()
  for(let i=0;i<mesh.count;i++){
    const j=6*i,col=mesh.u[j+4],material=mesh.u[j+3]>>>24
    const [x,y,z]=mesh.f.subarray(j,j+3)
    if(col===0xb29e98&&material===11)stone.push(y-b.y)
    if(col===0xf5f0e3&&material===11)ivory.push(y-b.y)
    if(col===0xffefd4&&material===3&&z>763&&z<765&&x<-37&&x>-51)
      lights.add(Math.round(z-764.2))
  }
  const join=b.height*4/b.floors
  assert.ok(Math.abs(Math.max(...stone)-join)<.001)
  assert.ok(Math.abs(Math.min(...ivory)-join)<.001)
  assert.ok(lights.has(-1)&&lights.has(1))
})
