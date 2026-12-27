import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {buildDaeri,paintDaeri} from '../public/src/daeri.js'
import {world} from './fixture.mjs'

const m=new Mesh(),labels=[]
buildDaeri(m,world,(a,b,c,d,text,bg,fg)=>{
  labels.push({a,b,c,d,text,bg,fg})
  m.quad(a,b,c,d,0xffffff,7)
})

test('Hwabo-ro route numbers and destination blades read from the west on Oseong-ro',()=>{
  const main=labels.find(s=>s.text==='화보로')
  assert.ok(main.a[0]<-759&&main.a[0]>-762)
  assert.equal(main.bg,'#155696')
  assert.ok(labels.find(s=>s.text==='Hwabo-ro').c[1]<main.a[1])
  assert.ok(labels.find(s=>s.text==='22').b[2]<main.a[2])
  assert.ok(labels.find(s=>s.text==='29').a[2]>main.b[2])
  const top=labels.filter(s=>s.bg==='#146a50').sort((a,b)=>a.a[2]-b.a[2])
  assert.deepEqual(top.map(s=>s.text),['← 담양·광주','↑ 화순군청','보성·동복 →'])
  for(const {a,b,c} of labels){
    assert.ok(b[2]>a[2]&&c[1]>b[1])
    assert.ok(a[1]-world.height(a[0],a[2])>5.5)
  }
})

test('all low objects clear four driving lanes, both ramps and the nearby stop',()=>{
  const signalMaterials=new Set(),posts=new Set()
  let overhead=0,hedge=0
  function check(x,y,z){
    const p=world.nearest(x,z,15,s=>s.name==='오성로'&&s.lanes===4)
    const h=y-world.height(x,z)
    assert.ok(p&&p.s.width===14.2)
    assert.ok(h>-.3&&h<10)
    if(h>5.5){
      if(p.d<p.s.width/2)overhead++
      return
    }
    if(p.d<.18){
      assert.ok(h<.87)
      posts.add(Math.round(x))
    }else assert.ok(p.d>p.s.width/2+.17,'obstruction at '+x+','+z)
    const other=world.nearest(x,z,9,s=>s.kind>0&&s.index!==p.s.index)
    if(other)assert.ok(other.d>other.s.width/2+.2,'ramp obstruction')
    assert.ok(!world.hitBuilding(x,z,.12))
    assert.ok(Math.hypot(x+792.0573,z-741.8251)>3.5)
  }
  for(let i=0;i<m.count;i+=3){
    const mat=m.u[6*i+3]>>>24
    if(mat>=30&&mat<=35)signalMaterials.add(mat)
    const tri=[0,1,2].map(k=>m.f.subarray((i+k)*6,(i+k)*6+3))
    if(mat===15){
      hedge++
      for(const [x,y,z] of tri){
        assert.ok(y-world.height(x,z)<1)
        assert.ok(z<world.nearest(x,z,15,s=>s.name==='오성로'&&s.lanes===4).z)
      }
    }
    for(let j=0;j<3;j++){
      const a=tri[j],b=tri[(j+1)%3]
      check(a[0],a[1],a[2])
      check((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
    }
  }
  assert.deepEqual([...signalMaterials].sort(),[33,34,35])
  assert.ok(posts.size>=12&&overhead>60&&hedge>100)
  assert.ok(m.count<10000)
})

function record(x,z,detail){
  const rects=[],names=[],frames=[]
  const ctx={
    t:[1,0,0,1,0,0],
    save(){frames.push(this.t)},restore(){this.t=frames.pop()},
    transform(a,b,c,d,e,f){
      const [p,q,r,s,x0,z0]=this.t
      this.t=[p*a+r*b,q*a+s*b,p*c+r*d,q*c+s*d,p*e+r*f+x0,q*e+s*f+z0]
    },
    translate(x,z){this.transform(1,0,0,1,x,z)},
    rotate(t){this.transform(Math.cos(t),Math.sin(t),-Math.sin(t),Math.cos(t),0,0)},
    scale(a,b){this.transform(a,0,0,b,0,0)},
    point(u,v){const [a,b,c,d,x,z]=this.t;return {x:a*u+c*v+x,z:b*u+d*v+z}},
    fillRect(x,z,w,h){rects.push({...this.point(x+w/2,z+h/2),w,h,color:this.fillStyle})},
    fillText(txt,x,z){names.push({...this.point(x,z),txt,downX:this.t[2]})},
    beginPath(){},moveTo(){},lineTo(){},fill(){},stroke(){}
  }
  paintDaeri(ctx,x,z,62,detail)
  assert.equal(frames.length,0)
  return {rects,names}
}

test('zebra, paired yellow lines, red paving and destination markings survive both ground LODs',()=>{
  const coarse=record(-750,754,false),near=record(-750,754,true)
  const zebra=scene=>scene.rects.filter(q=>q.w===4.15&&q.h===.49)
  assert.deepEqual(zebra(coarse),zebra(near))
  const crossing=zebra(near)
  assert.equal(crossing.length,16)
  assert.ok(crossing.every(q=>Math.abs(q.x+719)<.01))
  assert.ok(crossing.at(-1).z-crossing[0].z>12.8)
  const yellow=near.rects.filter(q=>q.color==='#f9bd49'&&q.x<-755)
  assert.equal(yellow.length,2)
  assert.ok(near.rects.some(q=>q.color==='#b67b6c'&&q.z>759))
  assert.deepEqual(near.names,coarse.names)
  assert.deepEqual(near.names.map(t=>t.txt),['광주','담양'])
  assert.ok(near.names.every(t=>t.downX<0))
  assert.deepEqual(record(1132,349,true),{rects:[],names:[]})
})
