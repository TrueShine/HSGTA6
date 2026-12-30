import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {specs} from '../public/src/actors.js'
import {isSpecial} from '../public/src/fleet.js'
import {showCars,buildShowWheel} from '../public/src/show-cars.js'
import {buildBusWheel} from '../public/src/buses.js'
import {wheelMarks} from '../public/src/steering-art.js'
import {Atlas} from '../public/src/atlas.js'
import {buildRoadWheel,buildRoadBrake,buildArchLiners} from '../public/src/roadwheel.js'

const roadTypes=Object.keys(specs).filter(id=>id!=='sport'&&id!=='bus'&&!isSpecial(id)&&!Object.hasOwn(showCars,id))
function scan(mesh){
  const vertices=[]
  for(let i=0;i<mesh.count;i++){
    const p=i*6,x=mesh.f[p],y=mesh.f[p+1],z=mesh.f[p+2],n=mesh.u[p+3]
    vertices.push({x,y,z,r:Math.hypot(y,z),mat:n>>>24,normal:n&0xffffff,color:mesh.u[p+4]})
  }
  return vertices
}
test('factory rims fit each axle and present a machined rotor, barrel, valve and moulded sidewall from either side',()=>{
  for(const type of roadTypes){
    const spec=specs[type]
    for(const rear of spec.rearRadius?[false,true]:[false]){
      const wheel=new Mesh(),brake=new Mesh()
      buildRoadWheel(wheel,type,spec,rear)
      buildRoadBrake(brake,type,spec,rear)
      const v=scan(wheel),b=scan(brake),label=type+(rear?' rear':' front')
      assert.ok(v.every(p=>p.normal&&Number.isFinite(p.x+p.y+p.z)),label)
      assert.ok(b.every(p=>p.normal&&Number.isFinite(p.x+p.y+p.z)),label)
      assert.ok(Math.abs(Math.max(...v.map(p=>p.r))-.34)<1e-6,label)
      const radius=rear&&spec.rearRadius||spec.radius,track=rear&&spec.rearTrack||spec.track
      const shoulder=Math.max(...v.filter(p=>p.mat===57).map(p=>Math.abs(p.x)))*radius/.34
      assert.ok(track/2+shoulder<=spec.width/2+.001,label)
      assert.ok(wheel.count/3<(['m4','m4c'].includes(type)?4700:4150),label+' triangle budget')
      assert.ok(brake.count/3<350,label+' brake triangle budget')
      for(const side of [-1,1]){
        const face=v.filter(p=>p.x*side>0)
        const disc=face.filter(p=>p.mat===56),friction=Math.max(...disc.map(p=>p.r))
        assert.ok(disc.length>=72&&friction>.11&&friction<.246,label+' disc')
        const barrel=face.filter(p=>p.mat===6&&p.r>friction)
        assert.ok(barrel.length>80,label+' barrel')
        const caliper=b.filter(p=>p.x*side>0&&p.r>.05)
        assert.ok(caliper.some(p=>p.r>friction&&Math.abs(p.z)>.10),label+' caliper wrap')
        assert.ok(Math.max(...caliper.map(p=>p.r))<Math.max(...barrel.map(p=>p.r)),label+' caliper fits rim')
        const valve=face.filter(p=>p.color===0x4a4b4a)
        assert.ok(valve.length===21&&valve.every(p=>p.r>friction&&p.r<.26),label+' valve cap')
        const marks=face.filter(p=>p.color===0x424344)
        assert.ok(marks.some(p=>p.y>.22)&&marks.some(p=>p.y<-.22),label+' radial and rim markings')
      }
    }
  }
})
test('aero reliefs, steel centre holes, centre nuts and luxury caps differ in geometry and finish',()=>{
  const types=['x5','countryman','rexton','morning','sportage','avante','ioniq5','ev6','model3','ev9','porter','f40','gt3rs','m4','phantom','dawn']
  const signals=new Set()
  for(const type of types){
    const w=new Mesh(),b=new Mesh()
    buildRoadWheel(w,type,specs[type]);buildRoadBrake(b,type,specs[type])
    const face=scan(w).filter(p=>p.x>0)
    const firstLane=face.filter(p=>p.r>.06&&p.r<.26&&p.mat===6)
    signals.add([firstLane.length,...firstLane.filter((_,i)=>i%83===0).map(p=>Math.round(p.y*1000)+':'+Math.round(p.x*1000))].join('/'))
    const fixedCap=scan(b).filter(p=>p.r<.03)
    if(type==='phantom'||type==='dawn'){
      assert.ok(fixedCap.length>100&&fixedCap.every(p=>p.color===0xbfc5c6),type+' counterweighted centre')
    }else assert.equal(fixedCap.length,0)
    if(type==='f40')assert.ok(face.some(p=>p.color===0xa39281&&p.r<.045),'single large hub nut')
    if(['x5','m4'].includes(type))assert.ok(face.some(p=>p.color===0x468dc2||p.color===0x5b91ae),'quartered hub insert')
  }
  assert.equal(signals.size,types.length)
})
test('the rotating hub and fixed caliper remain independent on an M4 with a wider rear tyre',()=>{
  const [front,rear]=[false,true].map(back=>{
    const w=new Mesh(),b=new Mesh()
    buildRoadWheel(w,'m4',specs.m4,back)
    buildRoadBrake(b,'m4',specs.m4,back)
    return {w:scan(w),b:scan(b),size:b.count}
  })
  const width=wheel=>Math.max(...wheel.filter(p=>p.mat===57).map(p=>p.x))
  assert.ok(width(rear.w)>width(front.w))
  assert.ok(front.size>rear.size)
  for(const axle of [front,rear]){
    assert.equal(axle.b[0].color,0x1857aa)
    assert.ok(!axle.w.some(p=>p.color===0x1857aa))
    assert.ok(axle.w.some(p=>p.mat===56))
  }
})

// Cast a ray down the axle through the ventilation holes and the adjacent steel.
function faceDepth(mesh,side,y,z){
  let nearest=-Infinity
  for(let v=0;v<mesh.count;v+=3){
    const i=v*6,f=mesh.f,ay=f[i+1],az=f[i+2],by=f[i+7]-ay,bz=f[i+8]-az,cy=f[i+13]-ay,cz=f[i+14]-az
    const det=by*cz-bz*cy
    if(Math.abs(det)<1e-8)continue
    const u=((y-ay)*cz-(z-az)*cy)/det,w=(by*(z-az)-bz*(y-ay))/det
    if(u<-.00001||w<-.00001||u+w>1.00001)continue
    nearest=Math.max(nearest,side*((1-u-w)*f[i]+u*f[i+6]+w*f[i+12]))
  }
  return nearest
}
test('transit and demonstration wheel details retain their grounded low-detail silhouettes',()=>{
  for(const type of ['bus','cybercab','cybertruck','semi'])for(const side of [-1,1]){
    const [near,far]=[true,false].map(detail=>{
      const mesh=new Mesh()
      if(type==='bus')buildBusWheel(mesh,detail)
      else buildShowWheel(mesh,type,side,detail)
      return mesh
    })
    const radius=type==='bus'?.34:specs[type].radius
    const v=scan(near)
    for(const mesh of [near,far]){
      const points=scan(mesh)
      assert.ok(points.every(p=>p.normal&&Number.isFinite(p.x+p.y+p.z)),type)
      assert.ok(Math.abs(radius-Math.max(...points.map(p=>p.r)))<1e-6,type)
    }
    assert.ok(far.count/3<=400&&(near.count/3)<=(type==='bus'?3100:2300),type)
    assert.ok(v.filter(p=>p.x*side>0).some(p=>p.color===0x424344),type+' sidewall marks')
    if(type==='bus'||type==='semi'){
      const count=type==='bus'?8:10,distance=(type==='bus'?.208:.203*radius/.34)*.655
      const gap=faceDepth(near,side,distance,0)
      const steel=faceDepth(near,side,distance*Math.cos(Math.PI/count),side*distance*Math.sin(Math.PI/count))
      assert.ok(Number.isFinite(gap)&&steel-gap>.024,type+' through hole')
    }else if(type==='cybercab'){
      assert.ok(v.some(p=>p.color===0xccb07b&&p.mat===1))
      assert.ok(faceDepth(near,side,.012,0)>faceDepth(near,side,radius*.69,0)+.007,'crowned cover')
    }else{
      assert.ok(v.some(p=>p.mat===56),'rotor behind the blades')
      assert.ok(v.filter(p=>p.color===0x3d444b).every(p=>p.r>radius*.77),'blades extend beyond the wheel lip')
    }
  }
})

test('tyre coordinates remain continuous through both sidewalls and around the rolling seam, including staggered and display tyres',()=>{
  const families=new Set()
  const expected={sedan:0,gt3rs:1,m4:1,m4c:1,roadster:1,x5:2,porter:3,phantom:4,
    cybertruck:2,cybercab:0,semi:3,bus:3}
  for(const type of [...roadTypes,'bus','cybertruck','cybercab','semi']){
    const spec=specs[type]
    for(const rear of spec.rearRadius?[false,true]:[false]){
      const m=new Mesh()
      if(type==='bus')buildBusWheel(m,true)
      else if(Object.hasOwn(showCars,type))buildShowWheel(m,type,1,true)
      else buildRoadWheel(m,type,spec,rear)
      let family=null,min=Infinity,max=-Infinity,treadTriangles=0
      for(let i=0;i<m.count*6;i+=18){
        if((m.u[i+3]>>>24)!==57)continue
        treadTriangles++
        const turns=[]
        for(let k=i;k<i+18;k+=6){
          const uv=m.u[k+5],turn=(uv<<16>>16)/1024,v=(uv>>16)/1024
          const group=Math.floor(v/5),lane=v-5*group-2.5
          const angle=Math.atan2(m.f[k+2],m.f[k+1])/(2*Math.PI)
          assert.ok(Math.abs(turn-angle-Math.round(turn-angle))<.0006,type+' angle')
          assert.ok(Math.sign(lane)===Math.sign(m.f[k])||Math.abs(lane)<.001,type+' width')
          family??=group
          assert.equal(group,family,type)
          min=Math.min(min,lane);max=Math.max(max,lane);turns.push(turn)
        }
        assert.ok(Math.max(...turns)-Math.min(...turns)<.034,type+' seam')
      }
      assert.ok(min< -1.83&&max>1.83,type+' two sidewalls')
      assert.ok(treadTriangles>=1000&&treadTriangles<=1600,type+' stock tyre budget')
      if(type in expected)assert.equal(family,expected[type],type)
      families.add(family)
    }
  }
  assert.deepEqual([...families].sort(),[0,1,2,3,4])
})

test('inner wheel arches block sightlines through both fenders but keep the tread and open flatbeds clear',()=>{
  for(const [id,s] of Object.entries(specs)){
    if(id==='sport'||isSpecial(id))continue
    const liner=new Mesh()
    buildArchLiners(liner,id,s)
    assert.ok(liner.count/3<=220)
    assert.ok(scan(liner).every(p=>p.y>.11&&Math.abs(p.x)<s.width*.5&&p.normal),id)
    for(const rear of [true,false])for(const sign of [-1,1]){
      const z=rear?s.axleRear:-s.axleFront,radius=rear&&s.rearRadius||s.radius
      const track=rear&&s.rearTrack||s.track
      const open=rear&&['bongo','porter','semi','truck'].includes(id)
      for(const a of [.18,.48,1.2,1.57,2.2,2.98]){
        const r=radius+.019
        const depth=faceDepth(liner,sign,radius+r*Math.sin(a),z+r*Math.cos(a))
        if(open)assert.equal(depth,-Infinity,id)
        else assert.ok(depth>0&&depth<track/2-radius*.5,id+' behind tyre')
      }
    }
  }
})

test('each wheel cap uses the correct die on both sides and shares a bounded atlas with the fleet',()=>{
  const ctx={save(){},restore(){},translate(){},fillRect(){},fill(){},stroke(){},beginPath(){},closePath(){},
    lineTo(x,y){assert.ok(Number.isFinite(x+y)&&Math.abs(x)<18&&Math.abs(y)<18)}}
  const atlas=Object.assign(Object.create(Atlas.prototype),{keys:new Map(),version:0,ctx})
  const entries=wheelMarks(atlas),version=atlas.version
  assert.ok(version>0&&version<=6)
  assert.deepEqual(entries,wheelMarks(atlas))
  assert.equal(atlas.version,version)
  assert.equal(entries.get('sportage'),entries.get('morning'))
  assert.notEqual(entries.get('sportage'),entries.get('ev6'))
  assert.ok(!entries.has('dawn')&&!entries.has('m4'))
  for(const [type,mark] of entries){
    const m=new Mesh()
    buildRoadWheel(m,type,type==='police'?specs.sedan:specs[type],false,mark)
    let n=0
    for(let i=0;i<m.count*6;i+=6){
      const word=m.u[i+3]
      if(word>>>24!==62)continue
      const side=Math.sign(m.f[i]),u=(m.u[i+5]<<16>>16)/1024,v=(m.u[i+5]>>16)/1024
      const h=u-mark.u,k=v-mark.v
      assert.equal(word<<24>>24,side*127)
      assert.ok(Math.abs(h)<=mark.du+.0005&&Math.abs(k)<=mark.dv+.0005)
      assert.ok(side*m.f[i+2]*h<=.00001&&m.f[i+1]*k<.00001,type+' upright')
      n++
    }
    assert.equal(n,2*22*3,type)
  }
})
