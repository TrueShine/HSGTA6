import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {regularFleet} from '../public/src/fleet.js'
import {buildSportage} from '../public/src/sportage.js'
import {buildMorning} from '../public/src/morning.js'
import {addKoreanBadges} from '../public/src/korean-badges.js'

const types='avante sonata grandeur santafe sorento carnival casper ray ev6 ev9 ioniq5 ioniq6 sportage morning porter bongo'.split(' ')
const builders={sportage:buildSportage,morning:buildMorning}
const coat=0xfedcba

// Compare each badge to the actual foremost triangle under it. This catches
// both buried lettering and badges accidentally mounted on glass, lamps or plates.
function nearestSkin(body,count,x,y,z,cabover){
  const front=z<0,hood=front&&!cabover,dir=front&&!hood?-1:1
  const t=hood?z:y,plane=hood?2:1,axis=hood?1:2,f=body.f
  let surface=-Infinity,color,mat
  for(let i=0;i<count*6;i+=18){
    const ax=f[i],ay=f[i+plane],dx=f[i+6]-ax,dy=f[i+6+plane]-ay
    const ex=f[i+12]-ax,ey=f[i+12+plane]-ay,det=dx*ey-dy*ex
    if(Math.abs(det)<1e-10)continue
    const u=((x-ax)*ey-(t-ay)*ex)/det,v=(dx*(t-ay)-dy*(x-ax))/det
    if(u<-.0001||v<-.0001||u+v>1.0001)continue
    const depth=dir*(f[i+axis]+u*(f[i+6+axis]-f[i+axis])+v*(f[i+12+axis]-f[i+axis]))
    if(depth>surface){
      surface=depth
      color=body.u[i+4]
      mat=body.u[i+3]>>>24
    }
  }
  return {gap:dir*(hood?y:z)-surface,color,mat}
}

for(const type of types)test(type+' badges and lettering sit on painted sheet metal',()=>{
  const mesh=new Mesh(),cabover=type==='bongo'||type==='porter'
  const build=builders[type]||regularFleet[type].build
  build(mesh,'#fedcba')
  const start=mesh.count
  addKoreanBadges(mesh,type,coat)
  const triangles=(mesh.count-start)/3
  assert.ok(triangles>180&&triangles<=1000)
  const points=new Map(),front=[],rear=[]
  const observe=p=>points.set(p.join('/'),p)
  for(let i=start*6;i<mesh.count*6;i+=18){
    const [a,b,c]=[0,6,12].map(k=>Array.from(mesh.f.subarray(i+k,i+k+3)))
    observe(a);observe(b);observe(c)
    const center=a.map((n,j)=>(n+b[j]+c[j])/3)
    observe(center)
    const end=center[2]<0?front:rear
    end.push(center)
  }
  for(const [x,y,z] of points.values()){
    const {gap,color,mat}=nearestSkin(mesh,start,x,y,z,cabover)
    assert.ok(gap>.0001&&gap<.006,`surface gap ${gap} m at ${[x,y,z]}`)
    assert.deepEqual([color,mat],[coat,1])
  }
  const span=(p,axis)=>Math.max(...p.map(q=>q[axis]))-Math.min(...p.map(q=>q[axis]))
  assert.ok(span(front,0)>.12&&span(front,0)<.19)
  assert.ok(span(rear,0)>span(front,0)+.035)
})

test('factory emblems retain their geometry and adjust satin contrast across paint colours',()=>{
  for(const type of ['avante','sorento','morning']){
    const light=new Mesh(),dark=new Mesh()
    addKoreanBadges(light,type,'#fbf7ef');addKoreanBadges(dark,type,'#13191c')
    assert.equal(light.count,dark.count)
    let metal=0,backing=0
    for(let i=0;i<light.count*6;i+=6){
      assert.deepEqual(light.u.subarray(i,i+4),dark.u.subarray(i,i+4))
      if(light.u[i+3]>>>24===6){metal++;assert.notEqual(light.u[i+4],dark.u[i+4])}
      else backing++
    }
    assert.ok(metal>600)
    assert.equal(backing>0,type==='morning')
  }
  const other=new Mesh()
  for(const id of ['k5','police','x5','toString'])addKoreanBadges(other,id,'#ffffff')
  assert.equal(other.count,0)
})
