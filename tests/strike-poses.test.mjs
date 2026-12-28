import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildStrikePose} from '../public/src/people.js'

function pose(kind,t,firstPerson=false) {
  const mesh=new Mesh()
  const soles=buildStrikePose(mesh,kind,t,firstPerson)
  const points=[]
  for(let i=0;i<mesh.count;i++){
    const j=i*6
    points.push({x:mesh.f[j],y:mesh.f[j+1],z:mesh.f[j+2],color:mesh.u[j+4]})
  }
  return {points,soles,mesh}
}

for(const kind of ['punch','kick']){
  test(kind+' recovers to the original pose and keeps its supporting foot on the ground',()=>{
    for(const firstPerson of [false,true]){
      const start=pose(kind,0,firstPerson),end=pose(kind,1,firstPerson)
      assert.deepEqual(end.mesh.data,start.mesh.data)
      for(let frame=0;frame<=16;frame++){
        const {points,soles}=pose(kind,frame/16,firstPerson)
        assert.ok(points.every(({x,y,z})=>[x,y,z].every(Number.isFinite)&&y>=-.001&&y<1.85))
        assert.ok(soles.filter(([x,y])=>x<0&&Math.abs(y)<.00001).length>=4)
      }
    }
  })

  test(kind+' extends the visible hand or shoe in the first-person driving-game camera',()=>{
    const color=kind==='punch'?0xc89375:0xe5dfcc
    const rest=pose(kind,0,true),contact=pose(kind,.46,true),exterior=pose(kind,.46)
    const limb=contact.points.filter(p=>p.color===color)
    const reach=kind==='punch'?-.75:-.85
    const visible=limb.filter(p=>p.z<reach&&Math.abs(p.x/p.z)<.29&&Math.abs((p.y-1.63)/p.z)<.55)
    assert.ok(visible.length>=10,'the extended limb fits a narrow portrait viewport')
    assert.ok(rest.points.every(p=>p.z>-.30))
    assert.ok(!contact.points.some(p=>p.color===0x28242a),'first-person head stays outside the camera')
    assert.ok(exterior.points.some(p=>p.color===0x28242a),'the chase view retains the avatar')
    assert.ok(contact.points.every(p=>Math.hypot(p.x,p.y-1.63,p.z)>.11))
    const raisedShoe=exterior.soles.some(([x,y,z])=>x>0&&z<-.7&&y>.98)
    assert.equal(raisedShoe,kind==='kick')
  })
}
