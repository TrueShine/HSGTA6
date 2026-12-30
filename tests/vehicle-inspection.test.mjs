import test from 'node:test'
import assert from 'node:assert/strict'
import {specs,garageCar} from '../public/src/actors.js'
import {modelIds} from '../public/src/cabin-design.js'
import {multiply,look,pose,projection,screenPoint} from '../public/src/math.js'
import {inspectionCamera,inspectionLink,previewHeight} from '../public/src/vehicle-inspection.js'

const sizes=[390/844,1,1440/840,844/390,2560/1080]
const both=[-1,1]
const cars=['sport',...modelIds].map(id=>[id,specs[garageCar(id,'#abcdef').type]])
function camera(id,spec,aspect,inspection,garageAngle=0,garageLift=0,yaw=.943){
  const p={x:124.43,y:11.4,z:-481.325,heading:.57}
  const height=previewHeight(id,spec)
  const c=inspectionCamera(p,spec,height,yaw,aspect,{inspection,garageAngle,garageLift})
  const mat=multiply(projection(c.fov,aspect,.04,500),look(c.eye,c.target))
  const vp=multiply(mat,pose(p.x,p.y,p.z,p.heading))
  return {height,at:(x,y,z)=>screenPoint(vp,x,y,z)}
}

test('garage framing preserves both bumpers, tyres and roof at every preset and during a tilted orbit',()=>{
  for(const [id,s] of cars)for(const aspect of sizes){
    for(const [view,angle,lift] of [['front',0,0],['side',0,0],['rear',0,0],['front',.689,1.18],['rear',-1.42,-.58],['side',2.83,.6]]){
      const {at,height}=camera(id,s,aspect,view,angle,lift)
      let span=0
      for(const a of both)for(const b of both)for(const y of [0,height]){
        const q=at(a*s.width/2,y,b*s.length/2)
        assert.ok(q.w>0&&Math.abs(q.x)<.88&&q.y>-.73&&q.y<.81,id+' '+view+' '+aspect)
        span=Math.max(span,Math.abs(q.x),Math.abs(q.y))
      }
      assert.ok(span>.76,id+' uses the available screen')
      const nose=at(0,height*.5,-s.length/2),tail=at(0,height*.5,s.length/2)
      if(!angle&&view==='side')assert.ok(nose.x<-.45&&tail.x>.45,id)
      if(!angle&&view==='front')assert.ok(nose.w<tail.w,id)
      if(!angle&&view==='rear')assert.ok(tail.w<nose.w,id)
    }
  }
})

test('front wheel inspection pivots at the driver-side hub regardless of vehicle length or camera heading',()=>{
  for(const [id,s] of cars)for(const aspect of sizes){
    for(const [turn,yaw] of [[0,0],[.8,2.95],[-.8,-1.72]]){
      const {at}=camera(id,s,aspect,'wheel',turn,0,yaw)
      const hub=at(-s.track/2,s.radius,-s.axleFront)
      assert.ok(Math.abs(hub.x)<.001&&Math.abs(hub.y)<.12,id)
      for(let j=0;j<24;j++){
        const a=Math.PI*j/12
        const q=at(-s.width*.5,s.radius*(1+Math.sin(a)),-s.axleFront+s.radius*Math.cos(a))
        assert.ok(q.w>0&&Math.abs(q.x)<.96&&Math.abs(q.y)<.88,id)
      }
    }
  }
})

test('model links open only known road cars and one of the six preview cameras',()=>{
  for(const [vehicle] of cars)for(const angle of ['front','side','rear','wheel','driver','cabin']){
    assert.deepEqual(inspectionLink(new URLSearchParams({car:vehicle,inspect:angle})),{angle,vehicle})
  }
  for(const query of ['car=plane&inspect=front','car=__proto__&inspect=driver','car=m4&inspect=0','car=m4','inspect=side','car=horse&inspect=cabin',
    'car=m4&inspect=rear&place=fair','car=m4&inspect=side&online=1','car=bus&inspect=driver&play=taxi']){
    assert.equal(inspectionLink(new URLSearchParams(query)),null)
  }
})
