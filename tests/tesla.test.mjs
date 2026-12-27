import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {teslaCars} from '../public/src/tesla.js'

function build(car,color){const m=new Mesh();car.build(m,color);return m}
function eachVertex(mesh,fn){
  for(let k=0;k<mesh.count;k++){
    const j=k*6
    fn(mesh.f[j],mesh.f[j+1],mesh.f[j+2],mesh.u[j+3]>>>24,mesh.u[j+4],mesh.u[j+3]&0xffffff)
  }
}
const near=(a,b,t=.0001)=>Math.abs(a-b)<t
const data={model3:[4.720,1.850,1.440,2.875,1.584,.868,.977],modely:[4.790,1.920,1.624,2.890,1.636,.889,1.011]}
for(const [id,car] of Object.entries(teslaCars)){
  const mesh=build(car,'#192737'),spec=car.spec
  test(id+' follows the owner manual dimensions, including both overhangs',()=>{
    assert.deepEqual([spec.length,spec.width,spec.height],data[id].slice(0,3))
    const [wb,track,front,rear]=data[id].slice(3)
    assert.ok(near(spec.axleFront+spec.axleRear,wb))
    assert.equal(spec.track,track)
    assert.ok(near(spec.length*.5-spec.axleFront,front))
    assert.ok(near(spec.length*.5-spec.axleRear,rear))
    const archHeights=[],cap=[]
    eachVertex(mesh,(x,y,z,mat)=>{
      if(mat===2&&Math.abs(x)<.01&&Math.abs(z)<.74)cap.push(y)
      if(mat===1&&Math.abs(x)>track*.5&&[spec.axleRear,-spec.axleFront].some(a=>near(z,a,.002)))archHeights.push(y)
    })
    assert.ok(cap.some(y=>near(y,spec.height)),'panoramic glass follows roof apex')
    assert.ok(archHeights.length>=4)
    assert.ok(Math.min(...archHeights)>2*spec.radius+.032)
  })
  test(id+' retains plate faces, front headlamp projectors and intended DRL pattern across body colours',()=>{
    let centerFront=false,centerRear=false,noseProjectors=false,thinLamp=false
    let frontPlate=0,rearPlate=0
    eachVertex(mesh,(x,y,z,mat,color,normal)=>{
      assert.ok(Number.isFinite(x+y+z)&&normal!==0)
      if(z<-spec.length*.45&&mat===5)noseProjectors=true
      if(z<-spec.length*.45&&mat===3&&Math.abs(x)<.025)centerFront=true
      if(z>spec.length*.45&&mat===4&&Math.abs(x)<.025)centerRear=true
      if(z<0&&mat===3&&x>.55)thinLamp=true
      if(color===0xeeede6&&near(z,car.plates[1]))frontPlate++
      if(color===0xeeede6&&near(z,car.plates[3]))rearPlate++
    })
    assert.deepEqual([centerFront,centerRear],[id==='modely',id==='modely'])
    assert.ok(noseProjectors&&thinLamp)
    assert.equal(frontPlate,6);assert.equal(rearPlate,6)
    const alt=build(car,'#f0eeee')
    assert.equal(alt.count,mesh.count)
    for(let j=0;j<mesh.count*6;j++)if(j%6!==4)assert.equal(alt.u[j],mesh.u[j])
    assert.ok(mesh.count/3<7400)
  })
}

test('Tesla bumper trim meets the painted shell at a continuous shared edge on both ends',()=>{
  for(const [id,car] of Object.entries(teslaCars)){
    const mesh=build(car,'#eeeedd'),trim=id==='model3'?0x292f33:0x353c40
    for(const dir of [-1,1]){
      const seam=new Map()
      eachVertex(mesh,(x,y,z,mat,color)=>{
        if(dir*z<car.spec.length*.39||y>.50||mat!==1&&color!==trim)return
        const key=[x,y,z].map(v=>v.toFixed(5)).join(',')
        seam.set(key,(seam.get(key)||0)|(mat===1?1:2))
      })
      const shared=[...seam].filter(([,mask])=>mask===3).map(([xyz])=>xyz.split(',').map(Number))
      assert.ok(shared.length>=13,id+' has a material seam along the full width')
      for(const sign of [-1,1])assert.ok(shared.some(([x])=>sign*x>.70),id+' continues around both corners')
      assert.ok(shared.some(([x])=>near(x,0)),id+' has no central split')
    }
  }
})
