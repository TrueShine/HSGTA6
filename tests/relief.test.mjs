import test from 'node:test'
import assert from 'node:assert/strict'
import {Elevation} from '../public/src/world.js'
import * as terrain from '../public/src/terrain.js'
import {world} from './fixture.mjs'

test('rural highland crests and hollows retain relief at the original vertical scale',()=>{
  const width=25,mid=12
  for(const sign of [-1,1]){
    const samples=Int16Array.from({length:width*width},(_,i)=>200+sign*Math.max(0,20-6*Math.abs(i%width-mid)))
    for(const offset of [0,5000]){
      const grid=new Elevation({origin:[0,0],scale:[1,1]},
        {width,height:width,stepDegrees:30,west:offset-mid*30,north:mid*30},samples.buffer)
      const delta=sign*(grid.at(offset,0)-200)
      if(offset===0)assert.ok(Math.abs(delta-11.43866)<.001,'urban roof suppression')
      else assert.ok(delta>=16.99&&delta<20,'recover crest without overshooting the measured surface')
      assert.ok(Math.abs(grid.at(offset+300,0)-200)<.001,'preserve level ground')
    }
  }
})

test('Hanyang front gate, Nonghyup and the Roadster ramp retain their lowland elevations',()=>{
  for(const [x,z,y] of [[-45,764,52.626],[-220.6,788,52.287],[-113,996,48.980]])
    assert.ok(Math.abs(world.height(x,z)-y)<.005)
})

test('the playable surface retains a western forest ridge and its drainage hollow',()=>{
  // At these GLO-30 sample centres the source is 324 m and 210 m respectively.
  const ridge=world.height(-6841.65,-277.3525),hollow=world.height(-6486.89778,-1294.31167)
  assert.ok(ridge>315&&ridge<=324)
  assert.ok(hollow<218&&hollow>=210)
})

test('grade follows the facing direction along the selected road or deck',()=>{
  const {longitudinalGrade:grade}=terrain
  const road={height:(x,z)=>25+.16*x-.06*z}
  const east=Math.PI/2,close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
  close(grade(road,0,0,0),.06)
  close(grade(road,0,0,east),.16)
  close(grade(road,0,0,-east),-.16)
  close(grade({},0,0,0),0)
  const bridge={...road,viaducts:{surface:(x,z,lift)=>lift>2&&x<2?7-.16*x:0}}
  close(grade(bridge,-6,0,east,7),0)
  close(grade(bridge,0,0,east,7),0) // one probe over the edge
  close(grade(bridge,0,0,east,0),.16) // lower road
})

test('the sampled grade reflects actual Hwasun street climbs and descents',()=>{
  for(const [id,x,z,lo,hi] of [
    [1887,235.27,-777.201,-.18,-.10], // Seoyang-ro
    [867,1934.657,1635.877,.025,.075] // Chungui-ro
  ]){
    const {s}=world.nearest(x,z,12,s=>s.index===id)
    const grade=terrain.longitudinalGrade(world,x,z,s.angle)
    assert.ok(grade>lo&&grade<hi,s.name+' '+grade)
    assert.ok(Math.abs(grade+terrain.longitudinalGrade(world,x,z,s.angle+Math.PI))<1e-8)
  }
})
