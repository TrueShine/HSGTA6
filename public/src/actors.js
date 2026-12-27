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
import {vehicleField,flatbed} from './fleet.js'
import {finishNormals} from './finish.js'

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

// Neutral finishes appear more often. A finite palette also lets NPCs share body meshes.
const common=[1,1,1,1,0,0,0,2,2,3,3,4]
const finishes={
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
  const pool=finishes[type]||common
  return paints[pool[Math.floor(sample*pool.length)]]
}

export function rollWheels(vehicle,metres){
  const spec=specs[vehicle.type]
  vehicle.wheel=((vehicle.wheel||0)+metres/spec.radius)%(2*Math.PI)
  if(spec.rearRadius)vehicle.rearWheel=((vehicle.rearWheel||0)+metres/spec.rearRadius)%(2*Math.PI)
}

function groundPose(w,x,z,heading,lift=0){
  const dx=Math.sin(heading),dz=-Math.cos(heading)
  const sx=dx*1.42,sz=dz*1.42
  const at=(a,b)=>w.height(a,b)+(w.viaducts?.surface(a,b,lift,heading)??lift)
  const front=at(x+sx,z+sz),rear=at(x-sx,z-sz)
  const pitch=Math.atan((front-rear)/2.84)
  const roll=Math.atan(clamp(at(x-dz,z+dx)-at(x+dz,z-dx),-.24,.24)*.5)
  return pose(x,w.height(x,z)+lift+.045,z,heading,clamp(pitch,-.31,.31),roll)
}

export class Actors {
  constructor(r,world,atlas){
    this.r=r;this.w=world;this.atlas=atlas
    this.cache=new Map();this.plates=new Map();this.normals=new Map()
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
    const model=groundPose(this.w,x,z,heading,v.lift||0)
    const body=hero||v.impact?multiply(model,pose(0,0,0,0,v.pitch||0,v.roll||0)):model
    this.r.push(mesh,body,dist<100,v.braking?1:0,v.damage)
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
    if(dist<100)this.shadow(model,spec.width,spec.length,spec)
    const detail=hero||dist<16
    const rim=isBus?'buswheel':detail?'wheel-'+type:'trafficwheel'
    const wheel=this.geometry(rim,m=>isBus?buildBusWheel(m):buildWheel(m,detail,type),rim)
    for(const side of [-1,1])for(const front of [true,false]){
      const steer=front?(v.steer||0)*.37:0
      const twin=!front&&spec.rearRadius
      const radius=twin?spec.rearRadius:spec.radius
      const track=twin?spec.rearTrack:spec.track,rotation=twin?v.rearWheel:v.wheel
      const transform=pose(side*track*.5,radius,front?-spec.axleFront:spec.axleRear,steer,-(rotation||0),0,radius/.34)
      if(flatbed(type)){
        // The smaller dual tyres share the rear axle, inset under the load bed.
        const scale=twin?.715:.785
        for(let i=0;i<3;i++)transform[i]*=scale
      }
      this.r.push(wheel,multiply(model,transform),dist<65)
      if(twin){
        transform[12]-=side*.158
        this.r.push(wheel,multiply(model,transform),dist<65)
      }
    }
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
    const mesh=this.geometry('person'+[variant,frame,stride,air].join('/'),m=>buildPerson(m,frame*2*Math.PI/frames,stride,variant,air))
    const y=this.w.height(v.x,v.z)+(v.lift||0)
    const tilt=v.impact?.tilt||0
    const height=y+(v.jump||0)+.05
    const model=tilt?multiply(pose(v.x,height+.90*Math.cos(tilt)+.23*Math.abs(Math.sin(tilt)),v.z,
      v.heading,tilt,v.impact.side*.33*Math.sin(tilt)),pose(0,-.90,0)):pose(v.x,height,v.z,v.heading)
    this.r.push(mesh,model,dist<90)
    if(dist<60)this.shadow(pose(v.x,y+.035,v.z),.86,.92)
  }
}
