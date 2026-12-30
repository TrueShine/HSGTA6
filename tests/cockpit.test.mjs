import assert from 'node:assert/strict'
import test from 'node:test'
import {buildCockpit,cabinProfile} from '../public/src/cockpit.js'
import {Actors,specs} from '../public/src/actors.js'
import {ID} from '../public/src/math.js'

function rayHits(mesh,ray){
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const diff=(a,b)=>a.map((v,k)=>v-b[k])
  for(let i=0;i<mesh.count*6;i+=18){
    const a=Array.from(mesh.f.subarray(i,i+3)),b=mesh.f.subarray(i+6,i+9),c=mesh.f.subarray(i+12,i+15)
    const ab=diff(b,a),ac=diff(c,a),p=cross(ray,ac),det=dot(ab,p)
    if(Math.abs(det)<1e-8)continue
    const t=a.map(n=>-n),u=dot(t,p)/det,q=cross(t,ab),v=dot(ray,q)/det
    if(u>=0&&v>=0&&u+v<=1&&dot(ac,q)/det>.11)return true
  }
  return false
}
const families=['car','k5','roadster','m4','city','truck','bus','electric','executive','mini','track','suv']
for(const kind of families){
  test(kind+' keeps the centre windscreen clear, encloses the footwell and fits the cabin budget',()=>{
    const {cabin,wheel,needle,wheelPivot,needlePivot}=buildCockpit(kind,'#334455')
    for(const [mesh,origin] of [[cabin,[0,0,0]],[wheel,wheelPivot],[needle,needlePivot]]){
      assert.ok(mesh.count>0&&mesh.count%3===0)
      for(let i=0;i<mesh.count*6;i+=6){
        const x=mesh.f[i]+origin[0],y=mesh.f[i+1]+origin[1],z=mesh.f[i+2]+origin[2]
        assert.ok(Number.isFinite(x+y+z))
        // Behind the eye are doors, headrests and the back window. Overhead is the headliner.
        if(z<0&&Math.abs(x/-z)<.18&&y/-z<.65)assert.ok(y/-z<(z<-1.15?-.165:-.22))
      }
    }
    assert.ok((cabin.count+wheel.count+needle.count)/3<4800)
    assert.ok(needlePivot[2]<wheelPivot[2]&&needlePivot[1]>wheelPivot[1])
    for(const ray of [[0,-1,0],[.24,-1,.31],[-.83,-.85,0],[.68,-.94,.51],[.07,-.73,-1],
      [-1,-.85,-.32],[.75,-.92,-1],[0,-.8,1],[-.40,-.58,1]])assert.ok(rayHits(cabin,ray),'closed floor / door '+ray)
    for(const ray of [[0,0,-1],[-.1,-.16,-1],[.10,.20,-1],[0,.07,1]])assert.equal(rayHits(cabin,ray),false,'window '+ray)
  })
}
test('K5 bonnet is visible above the dashboard without obscuring the road ahead',()=>{
  const {cabin}=buildCockpit('k5','#12161d',specs.sport)
  for(const x of [-.09,0,.12]){
    assert.equal(rayHits(cabin,[x,-.155,-1]),false)
    assert.equal(rayHits(cabin,[x,-.204,-1]),true)
  }
})
test('the selected vehicle supplies its cabin, steering wheel and live instrument readout',()=>{
  assert.deepEqual(['sport','m4','roadster','morning','countryman','bus'].map(id=>cabinProfile(id,specs[id].height)),
    ['k5','m4','roadster','city','mini','bus'])
  const meshes=new Set()
  for(const kind of families){const g=buildCockpit(kind);meshes.add(Buffer.from(g.cabin.data).toString('base64')+Buffer.from(g.wheel.data).toString('base64'))}
  assert.equal(meshes.size,families.length)
  let pushes=[],uploads=0,disposed=0
  const render={upload:m=>({id:uploads++,m}),push:(m,pose)=>pushes.push([m.id,pose]),dispose(){disposed++}}
  const actors=new Actors(render,{},{}),car={type:'sport',color:'#131619',steer:0,speed:0}
  actors.cockpit(car,ID)
  const straight=pushes[1][1],stopped=pushes[2][1]
  const initialUploads=uploads
  assert.equal(initialUploads,17);assert.deepEqual(pushes.slice(3,-6).map(v=>v[0]),[3])
  const grips=pushes.slice(-6)
  assert.equal(new Set(grips.map(v=>v[0])).size,4)
  assert.deepEqual(grips.slice(0,2).map(v=>v[0]),grips.slice(3,5).map(v=>v[0]))
  assert.notEqual(grips[2][0],grips[5][0])
  Object.assign(car,{steer:.5,speed:123/3.6});pushes=[];actors.cockpit(car,ID)
  assert.equal(uploads,initialUploads);assert.deepEqual(pushes.slice(3,-6).map(v=>v[0]),[4,5,6])
  assert.notDeepEqual(grips[2][1],pushes.at(-4)[1])
  assert.notDeepEqual(pushes[1][1],straight);assert.notDeepEqual(pushes[2][1],stopped)
  car.type='roadster';actors.cockpit(car,ID);assert.equal(disposed,13);assert.equal(uploads,initialUploads+3) // dash, steering mesh and independently deformable bonnet
})
