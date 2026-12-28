import {pose,multiply,clamp} from './math.js'
import {Mesh} from './mesh.js'
import {buildCar,buildWheel,carSpec} from './vehicles.js'
import {buildBus,buildBusWheel,busSpec} from './buses.js'
import {buildPerson} from './people.js'
import {buildX5,x5Spec} from './x5.js'
import {buildCountryman,countrymanSpec} from './countryman.js'
import {buildRexton,rextonSpec} from './rexton.js'
import {buildMorning,morningSpec} from './morning.js'
import {buildSportage,sportageSpec} from './sportage.js'
import {registrationFor,buildPlates} from './registration.js'
import {vehicleField,flatbed,isExotic} from './fleet.js'
import {finishNormals} from './finish.js'
import {buildRoadsterWing} from './roadster.js'

export const specs={...carSpec,x5:x5Spec,countryman:countrymanSpec,rexton:rextonSpec,
  morning:morningSpec,sportage:sportageSpec,bus:busSpec,...vehicleField('spec')}
const bodies={x5:buildX5,countryman:buildCountryman,rexton:buildRexton,morning:buildMorning,sportage:buildSportage,
  ...vehicleField('build')}
export const vehicleNames={
  sport:'K5',x5:'X5',rexton:'렉스턴 스포츠',countryman:'컨트리맨 JCW',sportage:'스포티지',morning:'모닝',
  sedan:'세단',compact:'경차',suv:'SUV',truck:'1톤 트럭',bus:'화순 버스',...vehicleField('name')
}
export const paints=['#12161d','#f2f0eb','#b8bfc4','#505861','#1a324b','#637e91','#254b40','#902e39','#d1c5b2','#89bfcd','#edc840','#2e6eac']
export const paintNames=['블랙','펄 화이트','실버','그래파이트','딥 네이비','스틸 블루','레이싱 그린','와인 레드','샌드 베이지','아쿠아 블루','레몬 옐로','코발트 블루']

const rarePaints=['#12161d','#f2f0eb','#abb7bf','#484c56','#e41828','#ff7914','#ffd426','#9ed733','#24bfd0','#1766d4','#0e493d','#553475']
const rareNames=['블랙','펄 화이트','실버','그라파이트','레이싱 레드','파파야 오렌지','스피드 옐로','라임 그린','터쿼이즈','코발트 블루','레이싱 그린','미드나이트 퍼플']
const m4Paints=['#00836b','#dce92d','#eae9e4','#17191d','#a7abad','#2253a1','#aa352c','#22304f']
const m4Names=['아일 오브 맨 그린','상파울루 옐로','알파인 화이트','블랙 사파이어','브루클린 그레이','포르티마오 블루','토론토 레드','탄자나이트 블루']
const rocketPaints=['#eeefeb','#b61528','#24292e','#98a5ac','#172e60','#54585c','#bd9044','#12695c']
const rocketNames=['아노 화이트','울트라 레드','제트 블랙','티타늄 실버','딥 블루','스텔스 그레이','샴페인 골드','레이싱 그린']
export const paintOptions=type=>type==='roadster'?[rocketPaints,rocketNames]:type==='m4'?[m4Paints,m4Names]:isExotic(type)?[rarePaints,rareNames]:[paints,paintNames]
const signature={
  revuelto:[5,5,7,6,1,11],sf90:[4,4,4,6,2,0],aventador:[7,5,11,6,1,8],f40:[4,4,4,4,6,0],urus:[6,6,5,1,0,3,7],
  phantom:[0,0,1,1,2,3,11],continental:[10,10,4,3,1,9],dbs:[2,10,3,0,4],amggt:[3,2,5,7,1],
  gt3rs:[1,1,2,9,4,6],mclaren:[5,5,9,8,1],fordgt:[9,9,8,4,2],r8:[2,9,3,4,6],
  chiron:[9,9,8,2,0],jesko:[1,1,2,3,7],nevera:[8,9,9,3,11],taycan:[11,3,1,9,2]
}

// Neutral finishes appear more often. A finite palette also lets NPCs share body meshes.
const common=[1,1,1,1,0,0,0,2,2,3,3,4]
const finishes={
  roadster:[0,0,0,0,1,1,2,3,4,5,6,7],
  m4:[0,0,0,1,2,2,3,3,4,4,5,5,6,7],
  ioniq6:[1,1,2,2,0,3,5,6,9],ev9:[...common,5,5,6],model3:[1,1,1,1,3,3,0,7,4],modely:[1,1,1,0,3,3,2,4,7],
  sport:[...common,3,5,7],x5:[...common,0,4,6],sportage:[...common,5,7,8],
  rexton:[...common,2,3,5,6],truck:[11,11,11,1,1,1,2,5],
  countryman:[6,6,6,7,7,1,1,3,4,0,11],morning:[1,1,1,1,2,2,3,7,8,8,9,9,10],
  compact:[1,1,1,2,3,4,7,8,9,10],
  avante:[...common,1,2,3,5,7,11],sonata:[...common,2,3,5,7],grandeur:[...common,0,0,0,4,6],
  santafe:[...common,1,3,6,8,8],sorento:[...common,1,2,3,5,6],carnival:[...common,1,1,0,2,5],
  ray:[1,1,1,2,3,5,8,8,9,9,10],ev6:[...common,3,5,6,7,11],ioniq5:[...common,1,2,5,8,8,9],
  casper:[1,1,1,0,2,3,5,6,6,7,8,8,9,10],porter:[11,11,11,1,1,2],bongo:[1,1,1,11,11,2]
}
export function randomPaint(type,sample=Math.random()){
  const pool=signature[type]||finishes[type]||common
  return paintOptions(type)[0][pool[Math.floor(sample*pool.length)]]
}

export function rollWheels(vehicle,metres){
  const spec=specs[vehicle.type]
  vehicle.wheel=((vehicle.wheel||0)+metres/spec.radius)%(2*Math.PI)
  if(spec.rearRadius)vehicle.rearWheel=((vehicle.rearWheel||0)+metres/spec.rearRadius)%(2*Math.PI)
}

// Calipers steer with the knuckle and remain still as the drilled rotor spins.
const caliperColors={m4:'#1857aa',revuelto:'#f59214',sf90:'#f8ca1a',urus:'#ffcc17',phantom:'#34383e',mclaren:'#ff7815',
  gt3rs:'#e8ba25',chiron:'#338ad9',nevera:'#68d4da',jesko:'#b0e732',taycan:'#ffc328'}
function brakeHardware(m,color,short=false){
  const segments=short?2:3
  for(const s of [-1,1]){
    const pt=(v,r)=>[s*.099,Math.sin(v)*r,Math.cos(v)*r]
    for(let j=-segments;j<segments;j++){
      const a=j*.164,b=a+.164
      const outer=j=>(Math.abs(j)===segments?.184:.202)-(short?.006:0)
      m.quad(pt(a,.128),pt(b,.128),pt(b,outer(j+1)),pt(a,outer(j)),color,1)
    }
    m.box(s*.1,0,.165,.003,.068,.008,'#f3eee4')
  }
}

// Probes near the lip of a bridge must not tilt a vehicle towards the road below.
function contact(w,x,z,lift,heading,center,walking=false){
  const rise=w.viaducts?.surface(x,z,lift,heading)??lift
  if(!rise&&lift>1.65)return center
  return walking&&w.walkHeight?w.walkHeight(x,z,rise):w.height(x,z)+rise
}

function groundPose(w,x,z,heading,lift,spec){
  const c=Math.cos(heading),s=Math.sin(heading),y=w.height(x,z)+lift
  const f=-spec.axleFront,r=spec.axleRear,a=spec.track*.5,b=(spec.rearTrack||spec.track)*.5
  const at=(u,v)=>contact(w,x+c*u-s*v,z+s*u+c*v,lift,heading,y)
  const fl=at(-a,f),fr=at(a,f),rl=at(-b,r),rr=at(b,r)
  const pitch=Math.atan((fl+fr-rl-rr)/(2*(r-f)))
  const roll=Math.atan(((fr-fl)/a+(rr-rl)/b)*.25*Math.cos(pitch))
  const model=pose(x,y+.045,z,heading,pitch,roll)
  // Reproject the actual tyre contacts after banking. A rigid axle can straddle
  // a crest or two non-coplanar faces, so the highest support sets ride height.
  const support=(u,v)=>contact(w,x+model[0]*u+model[8]*v,z+model[2]*u+model[10]*v,
    lift,heading,y)-model[1]*u-model[9]*v
  model[13]=Math.max(y+.045,Math.max(support(-a,f),support(a,f),support(-b,r),support(b,r))+(lift?.045:.012))
  return model
}

export class Actors {
  constructor(r,world,atlas){
    this.r=r;this.w=world;this.atlas=atlas
    this.cache=new Map();this.people=new Map();this.plates=new Map();this.normals=new Map();this.paintCache=new Set()
  }
  geometry(key,build,finish='') {
    if(!this.cache.has(key)){
      const mesh=new Mesh()
      build(mesh)
      if(finish)this.normals.set(finish,finishNormals(mesh,this.normals.get(finish)))
      const result=this.r.upload(mesh)
      if(finish)result.vehicle=true
      this.cache.set(key,result)
    }
    return this.cache.get(key)
  }
  shadow(model,w,l,spec=undefined) {
    const m=this.geometry('shade'+w+'x'+l+'@'+(spec?.axleFront||0),m=>{
      const pad=(x,z,a,b,mat)=>m.quad([x-a,.034,z+b],[x+a,.034,z+b],[x+a,.034,z-b],[x-a,.034,z-b],0,mat)
      pad(0,0,w*.68,l*.625,spec?22:16)
      if(spec)for(const side of [-1,1]){
        pad(side*spec.track*.5,-spec.axleFront,spec.radius*.80,spec.radius*1.16,23)
        pad(side*(spec.rearTrack||spec.track)*.5,spec.axleRear,spec.radius*.80,(spec.rearRadius||spec.radius)*1.16,23)
      }
    })
    this.r.contacts.push({model,mesh:m})
  }
  vehicle(v,hero=false,dist=0){
    const {x,z,heading,type,color}=v,spec=specs[type]
    const isBus=type==='bus',police=v.patrol===true
    const key=police?'patrol':isBus?'bus'+v.route+v.destination:type+color
    if(!police&&!isBus){
      // Keep more painted bodies than can appear in one frame. The showroom
      // can preview hundreds of combinations without retaining each buffer.
      this.paintCache.delete(key);this.paintCache.add(key)
      if(this.paintCache.size>64){
        const first=this.paintCache.values().next().value
        this.r.dispose(this.cache.get(first));this.cache.delete(first);this.paintCache.delete(first)
      }
    }
    const mesh=this.geometry(key,m=>{
      if(isBus)buildBus(m,v.route||'220',v.destination||'주도리',this.atlas.writer(m,true))
      else if(bodies[type])bodies[type](m,color)
      else buildCar(m,color,type)
      if(police){
        const sign=this.atlas.writer(m)
        m.box(0,1.524,-.05,1.14,.073,.34,'#232c34')
        for(const s of [-1,1]){
          const a=s*.922
          m.box(s*.39,1.603,-.05,.43,.105,.29,s>0?'#2661cf':'#ed4339',s>0?37:36)
          m.box(a,.716,.03,.026,.30,1.99,'#1a5392')
          m.box(a,.893,.03,.027,.045,1.99,'#f3c246')
          const p=(z,h)=>[a+s*.016,h,-s*z]
          sign(p(-.60,.58),p(.60,.58),p(.60,.855),p(-.60,.855),'경 찰','#1a5392','#ffffff')
        }
        m.box(0,1.6,-.05,.36,.097,.287,'#d3e5ed')
      }
    },police?'patrol':type)
    // Rotate the complete car about its centre, including axles, number plates
    // and nozzles. Tyres must not stay glued to the road during a barrel roll.
    const flying=!!v.flight
    const model=flying?pose(x,v.y+.045,z,heading,v.pitch,v.roll):groundPose(this.w,x,z,heading,v.lift||0,spec)
    if(flying){
      const pivot=(spec.height??(isBus?3.4:1.5))*.5
      model[12]-=model[4]*pivot;model[13]+=(1-model[5])*pivot;model[14]-=model[6]*pivot
    }
    const body=!flying&&(hero||v.impact)?multiply(model,pose(0,0,0,0,v.pitch||0,v.roll||0)):model
    this.r.push(mesh,body,dist<100,v.braking?1:0,v.damage)
    if(type==='roadster'&&v.wing>.02){
      const wing=this.geometry('wing-'+color,m=>buildRoadsterWing(m,color),'roadster-wing')
      this.r.push(wing,multiply(body,pose(0,.83+.30*v.wing,2.05+.045*v.wing,0,-.12*v.wing)),true)
    }
    if(hero||dist<40){
      const number=v.registration??=registrationFor(type,v.route,police)
      let plate=this.plates.get(number)
      if(!plate){
        const m=new Mesh()
        buildPlates(m,this.atlas,type,number)
        plate=this.r.upload(m)
        plate.vehicle=true
        // World traffic respawns continuously. Never keep an entire trip's GPU buffers.
        if(this.plates.size>=128){
          const oldest=this.plates.keys().next().value
          this.r.dispose(this.plates.get(oldest))
          this.plates.delete(oldest)
        }
      }else this.plates.delete(number)
      this.plates.set(number,plate)
      this.r.push(plate,body,false,0,v.damage)
    }
    if(dist<100&&!flying)this.shadow(model,spec.width,spec.length,spec)
    if(flying&&v.flight.height<5&&v.flight.mode!=='ramp'){
      const under=groundPose(this.w,x,z,heading,Math.max(0,v.lift-v.flight.height),spec)
      this.shadow(under,spec.width,spec.length)
    }
    const detail=hero||dist<16
    const rim=isBus?'buswheel':detail?'wheel-'+type:'trafficwheel'
    const wheel=this.geometry(rim,m=>isBus?buildBusWheel(m):buildWheel(m,detail,type),rim)
    const staggered=detail&&(type==='m4'||type==='roadster')
    const rearRim=rim+'-rear'
    const rearWheel=staggered?this.geometry(rearRim,m=>buildWheel(m,true,type,true),rearRim):wheel
    const brakes=detail&&(type==='m4'||isExotic(type))?this.geometry('caliper-'+type,m=>brakeHardware(m,caliperColors[type]||'#d52a27')):null
    const rearBrakes=staggered&&brakes?this.geometry('caliper-m4-rear',m=>brakeHardware(m,caliperColors.m4,true)):brakes
    for(const side of [-1,1])for(const front of [true,false]){
      const steer=front?(v.steer||0)*.37:0
      const twin=!front&&flatbed(type)
      const radius=front?spec.radius:(spec.rearRadius||spec.radius)
      const track=front?spec.track:(spec.rearTrack||spec.track)
      const rotation=!front&&spec.rearRadius?v.rearWheel:v.wheel
      const transform=pose(side*track*.5,radius,front?-spec.axleFront:spec.axleRear,steer,-(rotation||0),0,radius/.34)
      if(flatbed(type)){
        // The smaller dual tyres share the rear axle, inset under the load bed.
        const scale=twin?.715:.785
        for(let i=0;i<3;i++)transform[i]*=scale
      }
      this.r.push(front?wheel:rearWheel,multiply(model,transform),dist<65)
      if(brakes){
        const hub=pose(transform[12],radius,transform[14],steer,0,0,radius/.34)
        this.r.push(front?brakes:rearBrakes,multiply(model,hub),false)
      }
      if(twin){
        transform[12]-=side*.158
        this.r.push(wheel,multiply(model,transform),dist<65)
      }
    }
    return body
  }
  sparks(hit){
    const particle=this.geometry('impact-sparks',m=>m.box(0,0,0,.034,.032,.135,'#ffb646',17))
    const t=hit.age
    for(let i=0;i<14;i++){
      const dir=i*2.39996,velocity=2+(i*7%11)*hit.size*.66
      const dy=2+(i*11%7)*.49
      const x=hit.x+Math.sin(dir)*t*velocity,z=hit.z-Math.cos(dir)*t*velocity
      const y=hit.y+dy*t-9.3*t*t
      if(y<this.w.height(x,z)+.04)continue
      const a=Math.atan2(dy-18.6*t,velocity)
      this.r.push(particle,pose(x,y,z,dir,a,0,clamp((.72-t)*1.6,.08,1.12)),false)
    }
  }
  person(v,variant=0,dist=0){
    const hero=variant===0
    const stride=(v.stride||0)>.09?(v.stride>.68?1:.51):0
    const air=(v.jump||0)>.03||v.impact?.air>.18,frames=hero?32:12
    const frame=stride||air?Math.round((v.phase||0)/(2*Math.PI)*frames)%frames:0
    const key=[variant,frame,stride,air].join('/')
    if(!this.people.has(key)){
      const m=new Mesh()
      const soles=buildPerson(m,frame*2*Math.PI/frames,stride,variant,air)
      this.people.set(key,{mesh:this.r.upload(m),soles})
    }
    const {mesh,soles}=this.people.get(key),lift=v.lift||0
    const y=this.w.walkHeight?.(v.x,v.z,lift)??this.w.height(v.x,v.z)+lift
    const tilt=v.impact?.tilt||0
    const clearance=lift?.05:.012
    const height=y+(v.jump||0)+clearance
    const model=tilt?multiply(pose(v.x,height+.90*Math.cos(tilt)+.23*Math.abs(Math.sin(tilt)),v.z,
      v.heading,tilt,v.impact.side*.33*Math.sin(tilt)),pose(0,-.90,0)):pose(v.x,height,v.z,v.heading)
    const support=(u,h,b,radius=0)=>{
      const x=v.x+model[0]*u+model[4]*h+model[8]*b,z=v.z+model[2]*u+model[6]*h+model[10]*b
      const floor=contact(this.w,x,z,lift,v.heading,y,true)
      model[13]=Math.max(model[13],floor+clearance+radius-model[1]*u-model[5]*h-model[9]*b)
    }
    if(!air||tilt)for(const [x,h,z] of soles)support(x,h,z)
    if(tilt){
      support(0,1.66,0,.15)
      support(0,1.24,0,.21)
    }
    this.r.push(mesh,model,dist<90)
    if(dist<60)this.shadow(pose(v.x,y+.035,v.z),.86,.92)
  }
}
