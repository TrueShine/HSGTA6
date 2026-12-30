import test from 'node:test'
import assert from 'node:assert/strict'
import {drawCockpitHands} from '../public/src/driver-hands.js'
import {buildCockpit,cabinProfile} from '../public/src/cockpit.js'
import {specs} from '../public/src/actors.js'
import {ID,multiply,pose} from '../public/src/math.js'
import {Mesh} from '../public/src/mesh.js'
import {outfits,ridingClothes} from '../public/src/people.js'

const point=(m,p)=>[0,1,2].map(i=>m[12+i]+m[i]*p[0]+m[i+4]*p[1]+m[i+8]*p[2])
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
function edgeDistance(p,a,b){
  const delta=b.map((n,i)=>n-a[i]),offset=p.map((n,i)=>n-a[i])
  const t=Math.max(0,Math.min(1,delta.reduce((s,n,i)=>s+n*offset[i],0)/Math.max(1e-16,delta.reduce((s,n)=>s+n*n,0))))
  return distance(p,a.map((n,i)=>n+t*delta[i]))
}
function scene(){
  const meshes=new Map(),draws=[]
  const actors={geometry(key,build){
    if(!meshes.has(key)){const mesh=new Mesh();build(mesh);meshes.set(key,{key,mesh})}
    return meshes.get(key)
  },r:{push:(resource,model,casts)=>draws.push({...resource,model,casts})}}
  return {draws,meshes,draw(type,steer,outfit=0,hub=ID){
    draws.length=0
    drawCockpitHands(actors,{type,steer,outfit},hub)
    return draws
  }}
}
test('both palms hold the actual rotating rim across car, truck, yoke and bus profiles',()=>{
  const vis=scene(),rake=Math.atan(.26)
  for(const type of ['sport','m4','roadster','truck','bus']){
    const spec=specs[type],{wheel}=buildCockpit(cabinProfile(type,spec.height),'#353b42',spec)
    for(const steer of [-1,-.49,0,.41,1]){
      const turn=-steer*2.38,spin=multiply(pose(0,0,0,0,-rake,turn),pose(0,0,0,0,rake))
      const parts=vis.draw(type,steer)
      for(const i of [2,5]){
        const grip=point(parts[i].model,[0,0,0])
        let nearest=Infinity
        for(let j=0;j<wheel.count;j+=3){
          if(wheel.u[j*6+3]>>>24!==19)continue
          const tri=[0,1,2].map(k=>point(spin,wheel.f.subarray((j+k)*6,(j+k)*6+3)))
          for(let k=0;k<3;k++)nearest=Math.min(nearest,edgeDistance(grip,tri[k],tri[(k+1)%3]))
        }
        assert.ok(nearest<.023,type+' hand misses rotating rim by '+nearest)
      }
    }
  }
})
test('wrists and both elbows stay joined on continuous steering and use fixed mesh storage',()=>{
  const vis=scene(),hub=pose(143,8,-20,.82,.12,-.07)
  let previous
  for(let k=-50;k<=50;k++){
    const parts=vis.draw('sport',k/50,0,hub)
    assert.equal(parts.length,6)
    assert.ok(parts.every(p=>p.casts===false))
    const grips=[]
    for(const [i,side] of [[0,-1],[3,1]]){
      const upper=parts[i].model,fore=parts[i+1].model,palm=parts[i+2].model
      const shoulder=point(upper,[0,.294,0]),elbow=point(upper,[0,0,0])
      assert.ok(distance(elbow,point(fore,[0,.264,0]))<.0001)
      assert.ok(distance(point(fore,[0,0,0]),point(palm,[side*.031,-.034,.071]))<.0001)
      assert.ok(distance(shoulder,point(hub,[side*.209,.470*.976-.319,.470*.218+.419]))<.0001)
      grips.push(point(palm,[0,0,0]))
    }
    if(previous)assert.ok(grips.every((p,i)=>distance(p,previous[i])<.012))
    previous=grips
  }
  assert.equal(vis.meshes.size,4)
})
test('wardrobe changes sleeve and forearm material, keeps ten fingers and reuses bare hands',()=>{
  const vis=scene(),rgb=c=>parseInt(c.slice(1),16)
  for(const [outfit] of outfits.entries()){
    const parts=vis.draw('sport',.2,outfit),palette=ridingClothes(outfit)
    const colors=mesh=>new Set(Array.from({length:mesh.count},(_,i)=>mesh.u[i*6+4]))
    assert.ok(colors(parts[0].mesh).has(rgb(palette.sleeve)))
    assert.ok(colors(parts[1].mesh).has(rgb(palette.forearm)))
    for(const j of [2,5]){
      const hand=parts[j].mesh
      assert.ok(hand.count<2600&&colors(hand).has(rgb(ridingClothes(1).forearm)))
      const y=new Set()
      for(let i=0;i<hand.count;i++){
        const [x,h,z]=hand.f.subarray(6*i,6*i+3)
        if(z<-.016&&Math.abs(x)<.015)y.add(Math.round(h/.018))
      }
      assert.ok(y.size>=4)
    }
  }
  assert.equal(vis.meshes.size,2+outfits.length*2)
})
