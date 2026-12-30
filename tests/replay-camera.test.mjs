import test from 'node:test'
import assert from 'node:assert/strict'
import {replayCamera} from '../public/src/replay-camera.js'
import {court,bumperNumber} from '../public/src/bumper.js'
import {look,projection,multiply,screenPoint} from '../public/src/math.js'
import {world} from './fixture.mjs'

const flat={height:()=>0}
const car={type:'sport',x:0,y:0,z:0,heading:0,speed:16}
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
function sight(cam,check){
  for(let i=0;i<=80;i++)check(...cam.target.map((v,k)=>v+(cam.eye[k]-v)*i/80))
}
function matrix(cam,aspect){
  return multiply(projection(cam.fov,aspect,.1,1000),look(cam.eye,cam.target))
}

test('three continuous replay rails repeat exactly after a backwards seek',()=>{
  const at=(t,m)=>replayCamera(flat,car,16/9,t,m)
  for(const mode of [0,1,2]){
    const start=at(0,mode)
    let last=start
    for(let i=1;i<=720;i++){
      const current=at(i/60,mode)
      assert.ok(dist(last.eye,current.eye)<.025)
      assert.equal(current.mode,0)
      assert.ok(Math.abs(Math.hypot(current.fx,current.fz)-1)<1e-9)
      last=current
    }
    assert.ok(dist(start.eye,last.eye)>.3)
    assert.deepEqual(at(0,mode),start)
  }
  assert.ok(at(3,0).eye[2]>0&&at(3,1).eye[2]<0)
  assert.ok(at(3,1).eye[1]<at(3,0).eye[1]&&at(3,0).eye[1]<at(3,2).eye[1])
})

test('the frame contains the rider, bus silhouette, plane wingtips and helicopter rotor on phones and wide screens',()=>{
  for(const aspect of [.46,16/9])for(const mode of [0,1,2]){
    for(const [data,length,width,height] of [
      [car,4.8,1.84,1.45],[{type:'bus'},10.72,2.44,3.16],[{type:'plane'},8.2,10.7,2.75],
      [{type:'helicopter'},9.6,10.12,3.12],[{walking:true},.60,.60,1.8],
      [{walking:true,mount:'horse',jump:1.2},2.55,.75,2.65]
    ]){
      const p={...car,...data,y:24}
      const cam=replayCamera(flat,p,aspect,5,mode),m=matrix(cam,aspect)
      for(const x of [-width/2,width/2])for(const z of [-length/2,length/2])for(const y of [0,height]){
        const projected=screenPoint(m,x,p.y+(p.jump??0)+y,z)
        assert.ok(projected.w>0&&Math.abs(projected.x)<1&&Math.abs(projected.y)<1,p.type+' '+aspect+' '+mode)
      }
    }
  }
})

test('photo rotation, elevation and zoom preserve a stable focus on airborne vehicles',()=>{
  const p={...car,y:84,lift:68,pitch:.31,roll:-.63,flight:{mode:'air'}}
  for(const mode of [0,1,2]){
    const main=replayCamera(flat,p,1.3,5,mode)
    const drag=replayCamera(flat,p,1.3,5,mode,Math.PI,.1,.65)
    const far=replayCamera(flat,p,1.3,5,mode,0,.1,1.6)
    assert.deepEqual(drag.target,main.target)
    assert.ok(drag.fx*main.fx+drag.fz*main.fz<-.99)
    assert.ok(dist(drag.eye,drag.target)<dist(far.eye,far.target))
    assert.ok(main.target[1]>84&&main.target[1]<87)
  }
})

test('a wall, uneven hill and an underpass leave an unobstructed sightline',()=>{
  const street={height:(x,z)=>Math.max(0,.9*z-.9),hitBuilding:(x,z,r,y)=>x+r>=3&&x-r<=3.25&&y<15}
  const bridge={height:()=>1,viaducts:{nearestDeck:()=>({s:{bridge:true},lift:6})}}
  for(const mode of [0,1,2])for(const azimuth of [0,1.2,3,4.8]){
    const cam=replayCamera(street,car,.49,2,mode,azimuth,-.2)
    sight(cam,(x,y,z)=>assert.ok(y>=street.height(x,z)+.23&&!(x>=3&&x<=3.25&&y<15)))
    const under=replayCamera(bridge,{...car,y:1},1.6,2,mode,azimuth,.72)
    sight(under,(x,y,z)=>assert.ok(y<4.56&&y>1.2))
    const top=replayCamera(bridge,{...car,y:7,lift:6},1.6,2,mode,azimuth,-.4)
    sight(top,(x,y,z)=>assert.ok(y>=7.25))
  }
})

test('real Hwabo-ro underpasses, ramp service lane and Nanum rooftop remain clear in all modes',()=>{
  const poses=[[-693,759,1.698,0],[-693,759,-2.885,world.viaducts.nearestDeck(-693,759,0,null,-1).lift],[-711,1071.5,0,0]]
  const roof=world.nanum
  poses.push([roof.x,roof.z,0,roof.y+roof.height-world.height(roof.x,roof.z)])
  for(const [x,z,heading,lift] of poses)for(const mode of [0,1,2]){
    const p={...car,type:'bus',x,z,y:world.height(x,z)+lift,heading,lift}
    const cam=replayCamera(world,p,.52,5,mode,0,.23)
    assert.ok(dist(cam.eye,cam.target)>.7)
    sight(cam,(a,y,b)=>{
      const g=world.height(a,b),deck=world.viaducts.nearestDeck(a,b,.02,null,-1)
      assert.ok(y>g+.16&&!world.hitBuilding(a,b,.02,y-.02))
      if(deck)assert.ok(y>g+deck.lift+.12||deck.s.bridge&&y<g+deck.lift-2.28)
    })
  }
})

test('bumper camera stays inside each corner on impact, including portrait drones and operator drags',()=>{
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const p={...car,fair:bumperNumber,x:court.x+sx*(court.halfWidth-1.06),y:36,z:court.z+sz*(court.halfDepth-1.06)}
    for(const aspect of [.46,16/9])for(const mode of [0,1,2])for(let a=0;a<6.25;a+=.3){
      const cam=replayCamera(flat,p,aspect,9,mode,a,.15,1.6)
      const [x,y,z]=cam.eye
      assert.ok(Math.abs(x-court.x)<=court.halfWidth-.299&&Math.abs(z-court.z)<=court.halfDepth-.299)
      assert.ok(y>p.y+1.4&&dist(cam.eye,cam.target)>2)
      const center=screenPoint(matrix(cam,aspect),p.x,p.y+.9,p.z)
      assert.ok(center.w>0&&Math.abs(center.x)<.05&&Math.abs(center.y)<.1)
    }
  }
})

test('portrait bus camera passes under and exits the real Hwabo-ro bridge smoothly',()=>{
  for(const mode of [0,1,2]){
    let last
    for(let x=-714;x<-653;x+=.1){
      const road=world.nearest(x,759,20,s=>s.index===560||s.index===367)
      const p={type:'bus',x:road.x,z:road.z,heading:1.698,y:world.height(road.x,road.z)}
      const cam=replayCamera(world,p,.48,4,mode)
      if(last)assert.ok(dist(cam.eye,last)<.55)
      last=cam.eye
    }
  }
})

test('low fairground seats inside a platform collision box keep an external working camera',()=>{
  const block={y:0,height:4.2},venue={height:()=>0,hitBuilding:(x,z,r,y)=>Math.abs(x)<5+r&&Math.abs(z)<5+r&&y<=block.height?block:null}
  const p={...car,fair:2,walking:true,y:1.5}
  const cam=replayCamera(venue,p,1.6,3,1)
  assert.ok(cam.eye[1]>block.height&&cam.target[1]<block.height)
  const point=screenPoint(matrix(cam,1.6),...cam.target)
  assert.ok(point.w>1&&Math.abs(point.x)+Math.abs(point.y)<.001)
})
