import assert from 'node:assert/strict'
import test from 'node:test'
import {world} from './fixture.mjs'
import {apartment} from '../public/src/apartments.js'
import {HANYANG} from '../public/src/hanyang.js'
import {clamp,ringsDistance} from '../public/src/math.js'
import {Mesh} from '../public/src/mesh.js'

function draw(number){
  const tower=world.buildings.find(b=>b.number===number&&b.complex===HANYANG)
  const mesh=new Mesh(),labels=[]
  apartment(mesh,(a,b,c,d,text)=>labels.push({a,b,text}),world,tower)
  return {tower,mesh,labels}
}

test('living-room glazing projects beyond bedroom glazing within the road clearance',()=>{
  const {tower,mesh}=draw(101)
  const scale=clamp(((tower.clearance??.6)-.08)/1.34,.04,1)
  const depths=new Set()
  for(let i=0;i<mesh.count;i+=3){
    const j=i*6
    if(mesh.u[j+3]>>>24!==11)continue
    const x=(mesh.f[j]+mesh.f[j+6]+mesh.f[j+12])/3
    const z=(mesh.f[j+2]+mesh.f[j+8]+mesh.f[j+14])/3
    const offset=ringsDistance(tower.ring,x,z)/scale
    if(Math.abs(offset-.48)<.002)depths.add('living')
    if(Math.abs(offset-.093)<.002)depths.add('bedroom')
  }
  assert.deepEqual(depths,new Set(['living','bedroom']))
})

test('tower 105 has lines 4·5 on the north-facing entrance and 1·2·3 on the west-facing entrance',()=>{
  const {labels}=draw(105)
  const entries=labels.filter(l=>l.text.includes('라인'))
  assert.equal(entries.length,2)
  const north=entries.find(({a,b})=>Math.abs(a[2]-b[2])<.2)
  const west=entries.find(({a,b})=>Math.abs(a[0]-b[0])<.2)
  assert.equal(north?.text,'105동  4·5라인')
  assert.equal(west?.text,'105동  1·2·3라인')
  assert.ok(north.a[0]<west.a[0]-10)
})

test('west gatehouse and parking portal are beside the mapped street and preserve its clear width',async()=>{
  const {building}=await import('../public/src/architecture.js')
  const b=world.buildings.find(b=>b.complex===HANYANG&&b.number===105)
  const m=new Mesh(),signs=[]
  building(m,{writer:()=> (a,b,c,d,text)=>signs.push({a,b,text})},world,b,true)
  const parking=signs.filter(l=>l.text==='PARKING')
  assert.equal(parking.length,1)
  assert.ok(parking[0].a[0]<-148&&parking[0].a[2]>709)
  assert.ok(world.hitBuilding(-165,726,0))
  assert.ok(world.hitBuilding(-163,716.9,0))
  for(let x=-178;x<=-140;x+=.4){
    assert.equal(world.hitBuilding(x,720.44,1.8),null)
  }
  assert.equal(world.hitBuilding(-145,711.75,1.25),null)
})
