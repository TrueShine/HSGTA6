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
