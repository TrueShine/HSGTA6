import assert from 'node:assert/strict'
import test from 'node:test'
import {convertibles,drawCanopy} from '../public/src/convertibles.js'
import {buildCockpit,cabinProfile} from '../public/src/cockpit.js'
import {ID} from '../public/src/math.js'
import {Mesh} from '../public/src/mesh.js'

const bounds=mesh=>{
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  for(let i=0;i<mesh.count;i++)for(let k=0;k<3;k++){
    const n=mesh.f[i*6+k];assert.ok(Number.isFinite(n));min[k]=Math.min(min[k],n);max[k]=Math.max(max[k],n)
  }
  return {min,max}
}
for(const [type,car] of Object.entries(convertibles)){
  test(type+' builds a four-wheel, open-top body with a clear centre over the front seats',()=>{
    const m=new Mesh();car.build(m,'#436784')
    const {min,max}=bounds(m),s=car.spec
    assert.ok(m.count/3>3500&&m.count/3<14000)
    assert.ok(Math.abs((max[2]-min[2])-s.length)<.13)
    assert.ok(Math.abs(max[1]-s.height)<.14)
    for(const x of [0,1])assert.equal(Math.sign(car.plates[x*2+1]),x?1:-1)
    let leather=0
    for(let i=0;i<m.count;i+=3){
      const v=i*6,x=m.f[v],y=m.f[v+1],z=m.f[v+2]
      if(Math.abs(x)<s.width*.44&&z>.1&&z<.72&&y>s.height-.13)assert.fail('fixed roof over the driver')
      if(Math.abs(x)<s.width*.43&&z>.1&&z<.72&&y>.49&&y<s.height-.19)leather++
    }
    assert.ok(leather>40)
    const open=buildCockpit(cabinProfile(type,s.height),'#234657',s,true)
    assert.ok(open.cabin.count<buildCockpit(cabinProfile(type,s.height),'#234657',s,false).cabin.count)
  })
  test(type+' animates cached roof bows from their joined hinges and leaves the rear glass clear inside',()=>{
    const cache=new Map(),draws=[]
    const actors={r:{push(mesh,model,shadow){draws.push({mesh,model,shadow})}},geometry(id,fn){
      if(!cache.has(id)){const m=new Mesh();fn(m);cache.set(id,m)}return cache.get(id)}}
    assert.equal(drawCanopy(actors,{type,canopy:0},ID,0),undefined)
    assert.equal(cache.size,0);assert.equal(draws.length,0)
    let last=null
    for(let k=1;k<=100;k++){
      draws.length=0;drawCanopy(actors,{type,canopy:k/100},ID,0)
      assert.equal(draws.length,3);assert.equal(cache.size,3)
      for(let i=0;i<3;i++){
        const {mesh,model}=draws[i]
        assert.ok(model.every(Number.isFinite));assert.ok(mesh.count>0)
        if(last)assert.ok(Math.hypot(model[13]-last[i][13],model[14]-last[i][14])<.12,'continuous bow pivot')
      }
      last=draws.map(o=>o.model)
    }
    const closed=last.map(m=>[m[13],m[14]])
    assert.ok(closed[2][0]>closed[0][0]+.30&&closed[2][1]<closed[0][1]-.6)
    draws.length=0;drawCanopy(actors,{type,canopy:1},ID,0,true)
    assert.equal(cache.size,6);assert.equal(draws.filter(o=>o.shadow).length,0)
    let glass=0
    for(let i=0;i<cache.get('fabric-roof-'+type+'-0').count;i++)
      if((cache.get('fabric-roof-'+type+'-0').u[i*6+3]>>>24)===2)glass++
    assert.ok(glass>0)
    for(const {mesh} of draws)for(let i=0;i<mesh.count;i++)assert.notEqual(mesh.u[i*6+3]>>>24,2)
  })
}
