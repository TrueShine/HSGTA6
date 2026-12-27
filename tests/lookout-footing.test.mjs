import assert from 'node:assert/strict'
import test from 'node:test'
import {world} from './fixture.mjs'
import {buildLandmark} from '../public/src/landmarks.js'
import {Driver} from '../public/src/driver.js'
import {Journey} from '../public/src/journey.js'
import {busPath} from '../public/src/traffic.js'

test('the lookout retaining wall stops pedestrians and vehicles on its exposed downhill side',()=>{
  const b=world.buildings.find(b=>b.name==='개미산전망대')
  const x=-1348.75,z=1642.70,y=world.height(x,z)
  assert.ok(b.y-y>4)
  assert.equal(world.blocked(x,z,.28),'building')
  assert.equal(world.blocked(x,z,.95),'building')
  assert.equal(world.hitBuilding(x,z,0,b.y+1),null)

  const walls=[]
  const mesh={tri(){},beam(){},obox(){},quad(a,b,c,d,color){
    if(color==='#a3a79c')walls.push([c,d])
  }}
  buildLandmark(mesh,()=>{},b.name,b.x,b.y,b.z)
  assert.ok(walls.length>4)
  for(const [c,d] of walls){
    const mid=c.map((n,i)=>(n+d[i])*.5)
    assert.ok(world.hitBuilding(mid[0],mid[2],.02,mid[1]-.05))
  }
})

test('the lookout map start and walking finish remain on its approach road',()=>{
  const player=new Driver(world,null)
  const journey=new Journey(world,player,{paths:world.data.lines.map(line=>busPath(world,line))})
  const tour=journey.missions.find(m=>m.id==='night')
  const goal=tour.targets.at(-1)
  assert.equal(goal.id,'lookout')
  player.type='bus'
  journey.travel(goal)
  assert.ok(Math.hypot(player.x-goal.x,player.z-goal.z)<3)
  assert.equal(player.hitAt(player.x,player.z,player.heading,player.lift),'')
  assert.equal(world.blocked(goal.x,goal.z,.28,goal.lift),'')
  journey.start('night')
  for(const waypoint of tour.targets){
    player.teleport(player.roadSpot(waypoint,waypoint.heading,true))
    journey.update(.1)
  }
  assert.equal(journey.target,goal)
  player.interact()
  assert.ok(player.walking)
  journey.update(.1)
  assert.equal(journey.result.mission,tour)
})
