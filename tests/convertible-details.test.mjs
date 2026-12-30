import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {convertibles} from '../public/src/convertibles.js'
import {convertibleMirror} from '../public/src/convertible-details.js'
import {designFor} from '../public/src/cabin-design.js'

const paint=0x8b7268
const cars=[
  ['m4c',.884,-1.02,-.22,0x738791,52,0x45494b],
  ['dawn',.96,-.87,-.02,0x7e8c92,6,0xb5babc],
  ['cabrio',.825,-.96,-.26,0x788b94,1,paint]
]

function vertices(mesh){
  const result=[]
  for(let i=0;i<mesh.count*6;i+=6)result.push([mesh.f[i],mesh.f[i+1],mesh.f[i+2],mesh.u[i+4],mesh.u[i+3]>>>24])
  return result
}
const key=([x,y,z,col,m])=>[x.toFixed(6),y.toFixed(6),z.toFixed(6),col,m].join('/')
const range=(a,k)=>Math.max(...a.map(p=>p[k]))-Math.min(...a.map(p=>p[k]))
for(const [id,belt,cowl,header,glass,shell,frame] of cars){
  test(id+' fixed mirrors contact the convertible belt rails and face the driver',()=>{
    const m=new Mesh(),body=new Mesh(),width=convertibles[id].spec.width
    convertibles[id].build(body,paint)
    const all=new Set(vertices(body).map(key)),both=[]
    for(const side of [-1,1]){
      const part=new Mesh();convertibleMirror(part,id,{width,belt,cowl},side,paint)
      const points=vertices(part),lens=points.filter(p=>p[3]===glass&&p[4]===2)
      assert.ok(points.every(p=>all.has(key(p))))
      assert.ok(lens.length>=100)
      assert.ok(range(lens,0)>.16&&range(lens,1)>.078&&range(lens,2)>.025)
      const half=width/2,foot=points.filter(([x,y,z])=>Math.abs(x)>half*.835&&Math.abs(x)<half*.938&&z>cowl&&z<cowl+.55&&y<belt+.034)
      const gap=foot.map(([x,y])=>y-(belt+.018-(Math.abs(x)/half-.835)/(.938-.835)*.009))
      assert.ok(Math.min(...gap)<-.003&&Math.max(...gap)>.008)
      assert.ok(points.some(p=>Math.abs(p[0])>half+.12&&p[4]===shell))
      assert.ok(points.some(p=>p[3]===0xc7cbbe))
      for(let i=0;i<part.count*6;i+=18){
        if(part.u[i+4]===glass)assert.ok((part.u[i+3]<<8>>24)>.62*127)
      }
      both.push(new Set(points.map(([x,...rest])=>key([Math.abs(x),...rest]))))
      for(const p of [0,1,2])assert.ok(range(points,p)>.10)
      assert.ok(part.count/3<350)
    }
    assert.deepEqual(both[0],both[1])
  })
  test(id+' has a load-bearing header, rear-view glass, seat trim and dashboard',()=>{
    const m=new Mesh(),{height}=convertibles[id].spec;convertibles[id].build(m,paint)
    const points=vertices(m)
    const top=points.filter(([x,y,z,col])=>col===frame&&Math.abs(z-header)<.18&&y>height-.095)
    assert.ok(top.length>=40&&range(top,0)>1.2&&range(top,1)>.024&&range(top,2)>.044)
    const rearView=points.filter(p=>p[3]===0x8b9a9c)
    assert.ok(range(rearView,0)>.17&&range(rearView,1)>.03)
    const leather=parseInt(designFor(id).seat.slice(1),16)
    const rests=points.filter(([x,y,z,col,mat])=>mat===51&&col===leather&&Math.abs(x)>.20&&y>belt-.03&&z>header+.20)
    assert.ok(rests.length>200)
    assert.ok(points.some(p=>p[3]===0x18272e&&p[4]===19))
    assert.ok(points.some(p=>p[3]===0x929899&&p[4]===6))
    assert.ok(m.count/3<14000)
  })
}
