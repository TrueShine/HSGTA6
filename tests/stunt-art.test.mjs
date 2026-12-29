import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Mesh} from '../public/src/mesh.js'
import {park,parkPoint,parkLocal,parkEntry,stuntLanes,bridgeGates,rampHeight,rampWidth} from '../public/src/stunt-park.js'
import {drawStuntPark,parkArtSolids,paintStuntPark,paintStuntMap} from '../public/src/stunt-art.js'

function capture3D(){
  const meshes=new Map(),draws=[],signs=[]
  const actors={w:world,r:{push:(mesh,model,shadow)=>draws.push({mesh,model,shadow})},
    geometry(key,build){
      if(!meshes.has(key)){const m=new Mesh();build(m);meshes.set(key,m)}
      return meshes.get(key)
    },
    atlas:{writer:m=>(a,b,c,d,text)=>{signs.push(text);m.quad(a,b,c,d,0xeeeeee,7)}}
  }
  drawStuntPark(actors,park)
  return {actors,meshes,draws,signs}
}
function vertices(mesh){
  return Array.from({length:mesh.count},(_,i)=>[...mesh.f.subarray(i*6,i*6+3)])
}
function close(a,b,tolerance=.001){return Math.abs(a-b)<tolerance}

test('jump surfaces meet the terrain and reach the real launch height across each lane',()=>{
  const {meshes}=capture3D(),points=vertices(meshes.get('stunt-park-decks'))
  for(const l of stuntLanes){
    for(const t of [l.rampStart,l.lip]){
      for(const k of [-1,1]){
        const offset=k*rampWidth(l,t),e=l.e+offset,p=parkPoint(t,e)
        const y=world.height(p.x,p.z)+rampHeight(l,t,offset)+.026
        assert.ok(points.some(v=>close(v[0],e)&&close(v[1],y)&&close(v[2],-t)),l.name)
      }
    }
    if(l.id===2){
      for(const t of bridgeGates){
        const p=parkPoint(t,l.e),deck=world.height(p.x,p.z)+rampHeight(l,t)
        const guides=points.filter(v=>Math.abs(v[2]+t)<.28&&v[1]>deck+.4)
        assert.ok(guides.length>20)
        assert.ok(guides.every(([e,y])=>Math.abs(e-l.e)>=rampWidth(l,t)||y-deck>4.5))
      }
    }
  }
})
test('flight rings are hollow throughout the exact scoring aperture',()=>{
  const {draws,meshes}=capture3D()
  for(const l of stuntLanes.filter(l=>l.radius)){
    const mesh=meshes.get('stunt-hoop-'+l.key),model=draws.find(d=>d.mesh===mesh).model
    const p=parkPoint(l.ring,l.e),expectedY=world.height(p.x,p.z)+l.ringHeight
    assert.ok(close(model[12],p.x)&&close(model[13],expectedY)&&close(model[14],p.z))
    const radii=vertices(mesh).map(([x,y])=>Math.hypot(x,y))
    assert.ok(close(Math.min(...radii),l.radius)&&Math.max(...radii)>l.radius+.8)
  }
})
test('service structures clear the competition lanes and leave the driveway open',()=>{
  assert.ok(parkArtSolids.length>15)
  for(const {ring,height} of parkArtSolids){
    assert.equal(ring.length,8);assert.ok(height>0)
    for(let i=0;i<8;i+=2){
      const {e,t}=parkLocal(ring[i],ring[i+1])
      assert.ok(Math.abs(e)>52&&Math.abs(e)<park.halfWidth)
      assert.ok(Math.abs(t)<park.halfLength)
      assert.ok(e>0||Math.abs(t+77)>7)
    }
  }
})
test('the complete arena uses four shared meshes and skips distant traffic cameras',()=>{
  drawStuntPark(null,{x:park.x+600,z:park.z})
  const {actors,draws,meshes,signs}=capture3D(),count=meshes.size
  assert.equal(draws.length,4);assert.equal(count,4)
  drawStuntPark(actors,park,341)
  assert.equal(count,meshes.size);assert.equal(draws.length,8)
  assert.ok(signs.includes('STUNT'))
  const all=[...meshes.values()]
  assert.ok(all.reduce((total,m)=>total+m.count/3,0)<16000)
  assert.ok(all.every(m=>vertices(m).every(v=>v.every(Number.isFinite))))
})

function capture2D(map=false,detail=true){
  const stack=[],arcs=[],lines=[],labels=[]
  let angle=0,x=0,z=0,path=[]
  const project=(a,b)=>[x+a*Math.cos(angle)-b*Math.sin(angle),z+a*Math.sin(angle)+b*Math.cos(angle)]
  const ctx={
    save(){stack.push([angle,x,z])},restore(){[angle,x,z]=stack.pop()},
    translate(a,b){[x,z]=project(a,b)},rotate(a){angle+=a},
    beginPath(){path=[]},moveTo(a,b){path.push(project(a,b))},lineTo(a,b){path.push(project(a,b))},
    closePath(){},stroke(){if(path.length)lines.push(path)},fill(){},fillRect(){},
    fillText(label,a,b){labels.push([label,project(a,b)])},arc(a,b,r){arcs.push({p:project(a,b),r})}
  }
  if(map)paintStuntMap(ctx,park.x-256,park.z-256,512,.22)
  else paintStuntPark(ctx,park.x,park.z,256,detail)
  assert.equal(stack.length,0)
  return {arcs,lines,labels}
}
test('surface art and minimap share the landing targets, access road, and all three departure lanes',()=>{
  for(const [map,detail] of [[true,false],[false,false],[false,true]]){
    const {arcs,lines,labels}=capture2D(map,detail)
    assert.deepEqual(lines[0],parkEntry.map(({x,z})=>[x,z]))
    for(const l of stuntLanes){
      if(l.radius){
        const c=parkPoint(l.target,l.e)
        assert.ok(arcs.some(({p,r})=>Math.hypot(p[0]-c.x,p[1]-c.z)<.01&&r>10),l.name)
      }
      if(!map){
        const [label,p]=labels.find(([v])=>v==='0'+(l.id+1))
        const {t,e}=parkLocal(...p)
        assert.ok(label&&close(e,l.e)&&t>l.start&&t<l.rampStart)
      }
    }
  }
  paintStuntPark(null,park.x+600,park.z,64,true)
  paintStuntMap(null,park.x+600,park.z,128,.5)
  paintStuntMap(null,park.x,park.z,256,.02)
})
