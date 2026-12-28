import test from 'node:test'
import assert from 'node:assert/strict'
import {field,fieldLocal,trainingLanes} from '../public/src/airfield.js'
import {paintField,paintFieldMap} from '../public/src/field-paint.js'

// Record world coordinates after applying the same transform as Canvas2D.
function capture(detail=true,map=false){
  const rects=[],lines=[],arcs=[],stack=[]
  let angle=0,x=0,z=0,path=[]
  const project=(a,b)=>[x+a*Math.cos(angle)-b*Math.sin(angle),z+a*Math.sin(angle)+b*Math.cos(angle)]
  const ctx={
    save(){stack.push([x,z,angle])},restore(){[x,z,angle]=stack.pop()},
    translate(a,b){[x,z]=project(a,b)},rotate(t){angle+=t},
    beginPath(){path=[]},moveTo(a,b){path.push(project(a,b))},lineTo(a,b){path.push(project(a,b))},
    quadraticCurveTo(){},bezierCurveTo(){},setLineDash(){},strokeRect(){},fill(){},
    stroke(){if(path.length)lines.push({points:path,color:this.strokeStyle})},
    arc(a,b,r){arcs.push({center:project(a,b),r})},
    fillRect(a,b,w,h){rects.push({center:project(a+w/2,b+h/2),w,h})}
  }
  if(map)paintFieldMap(ctx,field.x-230,field.z-230,460,.5)
  else paintField(ctx,field.x,field.z,230,detail)
  assert.equal(stack.length,0)
  return {rects,arcs,lines}
}
const round=n=>Math.round(n*1000)/1000
function atLocal(pair){
  const {t,e}=fieldLocal(...pair)
  return [round(t),round(e)]
}
test('both terrain resolutions preserve runway direction, paired threshold markings, and helipad centre',()=>{
  for(const detail of [false,true]){
    const {rects,arcs,lines}=capture(detail)
    const shape=(w,h)=>rects.filter(r=>r.w===w&&r.h===h).map(r=>atLocal(r.center))
    assert.deepEqual(shape(30,290),[[0,0]])
    assert.deepEqual(shape(61,108),[[-39,45.5]])
    assert.deepEqual(shape(50,66),[[92,49]])
    const bars=shape(1.38,9.4)
    assert.equal(bars.length,16)
    for(const sign of [-1,1]){
      const end=bars.filter(([t])=>sign*t>0)
      assert.equal(end.length,8)
      assert.ok(end.every(([t,e])=>Math.abs(t)===134.2&&Math.abs(e)<15))
    }
    assert.deepEqual(atLocal(arcs.find(a=>a.r===11.65).center),[-50,55])
    // The first digit of '14' reads from the negative end in the take-off direction.
    const first=lines.find(l=>l.points.length===3&&l.color==='#eeeae0')
    assert.deepEqual(atLocal(first.points[0]),[-112.4,-4.35])
  }
})
test('world and map use only the service and entry routes, and agree on the H position',()=>{
  const lanes=trainingLanes.filter(l=>l.id==='entry'||l.id==='service')
  for(const [map,color] of [[false,'#6a6e6b'],[true,'#8e9991']]){
    const scene=capture(true,map)
    assert.deepEqual(scene.lines.filter(l=>l.color===color).map(l=>l.points),lanes.map(l=>l.points))
    assert.deepEqual(atLocal(scene.arcs.find(a=>a.r===12.15).center),[-50,55])
  }
})
test('far-off tiles return before allocating paths or changing canvas state',()=>{
  paintField(null,-160,650,96,true)
  paintFieldMap(null,-160,600,256,1)
  paintFieldMap(null,field.x-350,field.z-350,700,.02)
})
