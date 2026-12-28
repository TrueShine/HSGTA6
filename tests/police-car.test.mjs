import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildPoliceCar} from '../public/src/police-car.js'

test('patrol sedan has outward legible door lettering and both flashing circuits at roof and rear',()=>{
  const m=new Mesh(),labels=[]
  buildPoliceCar(m,(a,b,c,d,text)=>{
    labels.push({a,b,text})
    m.quad(a,b,c,d,0xffffff,9)
  })
  for(const txt of ['경찰','POLICE']){
    const sides=labels.filter(l=>l.text===txt)
    assert.equal(sides.length,2)
    for(const {a,b} of sides)assert.ok((a[2]-b[2])*a[0]>0)
  }
  assert.equal(labels.filter(l=>l.text==='112').length,1)
  const hood=labels.find(l=>l.text==='경 찰')
  assert.ok(hood.a[0]>hood.b[0]&&hood.a[2]<-1.9)
  const lights=new Set()
  for(let i=0;i<m.count*6;i+=6){
    const [x,y,z]=m.f.slice(i,i+3)
    assert.ok(Number.isFinite(x+y+z))
    const mat=m.u[i+3]>>>24
    if(mat===36||mat===37){
      assert.ok(mat===36?x<0:x>0)
      lights.add((z>1?'rear':z< -1?'front':'roof')+mat)
    }
  }
  assert.deepEqual(lights,new Set(['rear36','roof36','front36','rear37','roof37','front37']))
})

test('garage police variant shares the sedan chassis, survives reboarding and switches back to a civilian sedan',async()=>{
  const {garageCar,garageId,specs}=await import('../public/src/actors.js')
  const {world}=await import('./fixture.mjs')
  const {Driver}=await import('../public/src/driver.js')
  const p=new Driver(world,null)
  p.change('police','#dd0000')
  assert.deepEqual(garageCar('police','#dd0000'),{type:'sedan',patrol:true,color:'#f1f3ef'})
  assert.equal(p.color,'#f1f3ef')
  assert.equal(p.type,'sedan')
  assert.equal(p.showSlot,null)
  assert.equal(garageId(p),'police')
  assert.equal(Object.keys(specs).length,57)
  p.registration='998가 1234'
  p.siren=true
  p.interact()
  assert.equal(p.walking,true)
  assert.equal(garageId(p.car),'police')
  assert.equal(p.siren,false)
  p.interact()
  assert.equal(p.walking,false)
  assert.equal(garageId(p),'police')
  assert.equal(p.registration,'998가 1234')
  p.change('sedan','#223344')
  assert.equal(garageId(p),'sedan')
  assert.equal(p.registration,undefined)
  assert.equal(p.patrol,false)
  assert.equal(p.color,'#223344')
})

test('police uses its own random and saved registration family',async()=>{
  const {registrationFor,PlatePreferences}=await import('../public/src/registration.js')
  const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}
  const plates=new PlatePreferences(storage)
  for(let i=0;i<24;i++)assert.match(registrationFor('police'),/^99[89][가-힣] [1-9][0-9]{3}$/)
  plates.set('sedan','123가 6789')
  plates.set('police','998나 1000')
  const reloaded=new PlatePreferences(storage)
  assert.equal(reloaded.get('police'),'998나 1000')
  reloaded.reset('police')
  assert.equal(reloaded.get('sedan'),'123가 6789')
})
