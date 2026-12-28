import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildRocketStage} from '../public/src/rocket-scenery.js'
import {pad,ramp} from '../public/src/rocket-pad.js'
import {world} from './fixture.mjs'

function inspect(){
  const mesh=new Mesh(),signs=[]
  buildRocketStage(mesh,world,(a,b,c,d,label,bg)=>{signs.push({a,b,c,d,label});mesh.quad(a,b,c,d,bg,7)})
  const vertices=[]
  for(let i=0;i<mesh.count;i++){
    const pos=i*6
    vertices.push({x:mesh.f[pos],y:mesh.f[pos+1],z:mesh.f[pos+2],
      material:mesh.u[pos+3]>>>24,color:mesh.u[pos+4]})
  }
  return {vertices,signs,triangles:mesh.count/3}
}
const stage=inspect(),base=world.height(ramp.x,ramp.z)+.03
const close=(a,b)=>Math.abs(a-b)<.00015

test('the running face and inverted lip follow the same curve as the vehicle',()=>{
  const {x,z,radius:r,width,lip}=ramp
  const left=z-width/2+.46,right=z+width/2-.46
  const road=stage.vertices.filter(v=>v.material===0&&[0x444d52,0x41494e].includes(v.color))
  for(let i=0;i<=96+12;i++){
    const angle=Math.min(i,96)*Math.PI/96
    const px=x-r*Math.sin(angle)+Math.max(0,i-96)*lip/12,py=base+r-r*Math.cos(angle)
    for(const pz of [left,right])assert.ok(road.some(v=>close(v.x,px)&&close(v.y,py)&&close(v.z,pz)),'missing deck edge at panel '+i)
  }
  const flightVolume=stage.vertices.filter(v=>Math.abs(v.z-z)<width/2-.35&&v.x<=x)
  for(const v of flightVolume)assert.ok(Math.hypot(v.y-base-r,v.x-x)>r-.02,'obstruction inside curve')
})

test('the stage and lighting fit the designated footprint and leave adjacent runs clear',()=>{
  const mastX=[-180,-139,-87,-50]
  for(const {x,y,z} of stage.vertices){
    assert.ok(Number.isFinite(y)&&x>=pad.x0&&x<=pad.x1&&z>=pad.z0&&z<=pad.z1)
    const onRamp=x>=-132&&x<=-107.8&&z>=990&&z<=1002
    if(onRamp)continue
    const cx=mastX.find(at=>Math.abs(x-at)<.9)
    const cz=[965,1022].find(at=>Math.abs(z-at)<.81)
    assert.ok(cx!=null&&cz!=null,'unexpected stage prop at '+[x,z])
    if(y<world.height(cx,cz)+1.05)assert.ok(Math.hypot(x-cx,z-cz)<.375,'wide pole base')
  }
  for(const cx of mastX)for(const cz of [965,1022])
    assert.ok(stage.vertices.some(v=>Math.abs(v.x-cx)<.85&&Math.abs(v.z-cz)<.8&&v.material===3&&v.y>world.height(cx,cz)+8))
  assert.ok(stage.triangles<12000,'single-mesh triangle budget')
})

test('running edges, exterior flanges and end signs mark the ramp after dark',()=>{
  const markers=stage.vertices.filter(v=>v.material===5)
  for(const side of [-1,1]){
    for(const i of [16,32,48,64,80,96]){
      const angle=i*Math.PI/96
      const edge=markers.filter(v=>close(v.x,ramp.x-ramp.radius*Math.sin(angle))&&
        close(v.y,base+ramp.radius*(1-Math.cos(angle))))
      assert.ok(edge.some(v=>Math.sign(v.z-ramp.z)===side))
    }
    assert.ok(markers.some(v=>close(v.z,ramp.z+side*(ramp.width/2+.737))&&v.y>base+20))
  }
  assert.deepEqual(stage.signs.map(s=>s.label),['ROADSTER','화순 · ROCKET','화순 · ROCKET'])
})
