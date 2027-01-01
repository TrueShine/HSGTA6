import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {jetfield,jetPoint,jetStructures,jetLanes} from '../public/src/jetfield.js'
import {drawJetfield,paintJetfield,paintJetfieldMap} from '../public/src/jetfield-art.js'

function groundInk(map,detail=true){
  const state=[],rects=[],lines=[]
  let x=0,z=0,heading=0,path=[]
  const world=(a,b)=>[x+a*Math.cos(heading)-b*Math.sin(heading),z+a*Math.sin(heading)+b*Math.cos(heading)]
  const ctx={
    save(){state.push([x,z,heading])},restore(){[x,z,heading]=state.pop()},
    rotate(a){heading+=a},translate(a,b){[x,z]=world(a,b)},
    beginPath(){path=[]},moveTo(a,b){path.push(world(a,b))},lineTo(a,b){path.push(world(a,b))},
    stroke(){lines.push({path,color:this.strokeStyle})},
    fillRect(a,b,w,h){rects.push({w,h,center:world(a+w*.5,b+h*.5)})}
  }
  if(map)paintJetfieldMap(ctx,jetfield.x-260,jetfield.z-260,520,.3)
  else paintJetfield(ctx,jetfield.x,jetfield.z,260,detail)
  assert.equal(state.length,0)
  return {rects,lines}
}
function near(a,b){
  assert.ok(Math.hypot(a[0]-b.x,a[1]-b.z)<.001)
}
test('jet strip, apron, access and paired landing thresholds align with the jetfield coordinates',()=>{
  for(const [map,detail] of [[true,false],[false,false],[false,true]]){
    const {rects,lines}=groundInk(map,detail)
    near(rects.find(r=>r.w===32&&r.h===360).center,jetPoint(0,0))
    near(rects.find(r=>r.w===66&&r.h===118).center,jetPoint(-107,49))
    assert.deepEqual(lines.filter(l=>l.color===(map?'#838d87':'#757977')).map(l=>l.path),
      jetLanes.filter(l=>l.id==='entry').map(l=>l.points))
    if(!map){
      const edges=rects.filter(r=>r.w===.38).map(r=>{
        const dx=r.center[0]-jetfield.x,dz=r.center[1]-jetfield.z
        return {t:dx*Math.sin(jetfield.heading)-dz*Math.cos(jetfield.heading),
          e:dx*Math.cos(jetfield.heading)+dz*Math.sin(jetfield.heading),h:r.h}
      }).filter(r=>r.e<0)
      assert.equal(edges.length,2)
      for(const edge of edges)assert.ok(Math.abs(edge.t+110)>edge.h/2+4.4)
      const bars=rects.filter(r=>r.w===1.52&&r.h===9.8)
      assert.equal(bars.length,16)
      for(const s of [-1,1])for(const e of [-12.1,-9.1,-6.1,-3.1,3.1,6.1,9.1,12.1]){
        const p=jetPoint(s*168.9,e)
        assert.ok(bars.some(r=>Math.hypot(r.center[0]-p.x,r.center[1]-p.z)<.001))
      }
      const digits=lines.filter(l=>l.color==='#eeeade')
      const expected=[{end:-1,segments:['12','5612']},{end:1,segments:['01623','01643']}]
      const centers=[[1.5,0],[3,1.9],[3,5.7],[1.5,7.6],[0,5.7],[0,1.9],[1.5,3.8]]
      for(const {end,segments} of expected)for(let d=0;d<2;d++){
        for(const [i,[e,t]] of centers.entries()){
          const p=jetPoint(end*(148+t),-end*(d*5.4-4.2+e))
          const marked=digits.some(({path:[a,b]})=>Math.hypot((a[0]+b[0])*.5-p.x,(a[1]+b[1])*.5-p.z)<.001)
          assert.equal(marked,segments[d].includes(String(i)))
        }
      }
    }
  }
})
test('terrain, map and scenery return early when the ridge is outside the view',()=>{
  paintJetfield(null,jetfield.x+5000,jetfield.z,100,true)
  paintJetfieldMap(null,jetfield.x+4000,jetfield.z,256,1)
  paintJetfieldMap(null,jetfield.x-300,jetfield.z-300,600,.02)
  drawJetfield(null,{x:jetfield.x+1200,z:jetfield.z})
})
test('mountain structures and lights use cached finite meshes on the terrain, including at night',()=>{
  const built=new Map(),draws=[],signs=[]
  const height=(x,z)=>105+x*.04-z*.02
  const actors={w:{height},atlas:{writer:m=>(a,b,c,d,label,bg)=>{signs.push(label);m.quad(a,b,c,d,bg)}},
    geometry(id,build){
      if(!built.has(id)){const m=new Mesh();build(m);built.set(id,m)}
      return built.get(id)
    },r:{push:(mesh,pose,shadow)=>draws.push({mesh,pose,shadow})}}
  drawJetfield(actors,jetfield);drawJetfield(actors,jetfield)
  assert.deepEqual(signs,['HS-21'])
  assert.equal(draws.length,8);assert.equal(built.size,4)
  for(const {id,x,z} of jetStructures){
    const m=built.get('jetfield-'+id),draw=draws.find(d=>d.mesh===m)
    near([draw.pose[12],draw.pose[14]],{x,z})
    assert.ok(Math.abs(draw.pose[13]-height(x,z))<.05)
    for(let i=0;i<m.count;i++){
      assert.ok(m.f.subarray(i*6,i*6+3).every(Number.isFinite))
      assert.notEqual(m.u[i*6+3]&0xffffff,0)
    }
  }
  const lamps=built.get('jetfield-lights'),lampDraw=draws.find(d=>d.mesh===lamps)
  assert.equal(lampDraw.shadow,false)
  const colors=new Set()
  for(let i=0;i<lamps.count;i++){
    const [x,y,z]=lamps.f.subarray(i*6,i*6+3)
    assert.ok(y>height(x,z)&&y<height(x,z)+.2)
    if((lamps.u[i*6+3]>>>24)===3)colors.add(lamps.u[i*6+4])
  }
  assert.ok(colors.size>=5)
})
