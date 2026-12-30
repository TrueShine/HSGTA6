import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {pose,projection,ortho,multiply,look,rng,ID} from '../public/src/math.js'
import {meshBox,inView} from '../public/src/view-bounds.js'
import {mirrorView} from '../public/src/rear-view.js'

const box=(x,y,z,w,h,d)=>{
  const m=new Mesh()
  m.box(x,y,z,w,h,d,'#394320')
  return meshBox(m)
}

test('conservative mesh bounds retain an overpass beyond its owner and skip invisible city meshes',()=>{
  const m=projection(1,1.5,.11,625)
  const visible=(b,t=ID)=>inView({mesh:{box:b},model:t},m)
  assert.ok(visible(box(-161,2,-28,325,1,9)))
  assert.ok(!visible(box(-161,2,-28,38,70,28)))
  assert.ok(!visible(box(0,2,20,4,3,4)))
  assert.ok(!visible(box(0,0,-680,4,3,4)))
  assert.ok(visible(box(0,0,20,5,5,5),pose(0,0,0,Math.PI)))
  assert.ok(visible(null))
  assert.equal(meshBox(new Mesh()),null)
})

test('no visible corner is dropped in a rotated chase view, light map or inverted rear camera',()=>{
  const random=rng(1437),b=box(11,5,-7,12,8,20)
  const view=look([7,11,3],[0,3,-10])
  for(const m of [multiply(projection(1,.47,.11,300),view),multiply(ortho(40,1,85),view),mirrorView(pose(4,2,1,.5,.2)).matrix]){
    let visible=0
    for(let i=0;i<1300;i++){
      const t=pose(random()*140-70,random()*36-18,random()*140-70,random()*6,random(),random(),.13+random()*2)
      const mt=multiply(m,t),obj={mesh:{box:b},model:t}
      for(const x of [5,17])for(const y of [1,9])for(const z of [-17,3]){
        const v=[0,1,2,3].map(j=>mt[j]*x+mt[j+4]*y+mt[j+8]*z+mt[j+12])
        if(Math.max(...v.slice(0,3).map(Math.abs))>v[3])continue
        assert.ok(inView(obj,m))
        visible++
      }
    }
    assert.ok(visible>40)
  }
})
