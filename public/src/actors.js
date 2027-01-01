import {pose,multiply,clamp,smooth} from './math.js'
import {Mesh} from './mesh.js'
import {buildCar,buildWheel,carSpec} from './vehicles.js'
import {drawRoadCabin,cabinFit} from './panoramic-cabin.js'
import {openWindows} from './fleet-glass.js'
import {addKoreanBadges} from './korean-badges.js'
import {addImportBadges} from './import-badges.js'
import {wheelMarks} from './steering-art.js'
import {buildRoadWheel,buildRoadBrake,buildArchLiners} from './roadwheel.js'
import {buildOpenK5,drawK5Cabin} from './k5-interior.js'
import {buildBus,buildBusWheel,busSpec} from './buses.js'
import {buildPerson,buildStrikePose,buildSeatedDriver,outfits} from './people.js'
import {buildX5,x5Spec} from './x5.js'
import {buildCountryman,countrymanSpec} from './countryman.js'
import {buildRexton,rextonSpec} from './rexton.js'
import {buildMorning,morningSpec} from './morning.js'
import {buildSportage,sportageSpec} from './sportage.js'
import {registrationFor,buildPlates} from './registration.js'
import {drawCockpitHands} from './driver-hands.js'
import {vehicleField,flatbed,isExotic,isAircraft,isSpecial,electricCar} from './fleet.js'
import {drawAircraftParts} from './aircraft-models.js'
import {drawGroundParts} from './special-ground.js'
import {drawSpecialCockpit} from './special-cockpit.js'
import {buildTaxiTrim} from './taxi-trim.js'
import {finishNormals} from './finish.js'
import {buildRoadsterWing} from './roadster.js'
import {buildPoliceCar} from './police-car.js'
import {showCars,buildShowWheel} from './show-cars.js'
import {buildDashboard} from './dashboards.js'
import {driverBonnet} from './driver-bonnet.js'
import {designFor} from './cabin-design.js'
import {drawDigits} from './cockpit-trim.js'
import {buildCockpit,cabinProfile} from './cockpit.js'
import {convertibles,drawCanopy,drawConvertible} from './convertibles.js'
import {canTune,glowColors,tuneParts} from './tuning.js'
import {drawCustomBody,applyCabinWrap,buildCustomWheel,buildCustomCaliper,buildUnderbody} from './custom-parts.js'

export const specs={...carSpec,x5:x5Spec,countryman:countrymanSpec,rexton:rextonSpec,
  morning:morningSpec,sportage:sportageSpec,bus:busSpec,...vehicleField('spec')}
const bodies={x5:buildX5,countryman:buildCountryman,rexton:buildRexton,morning:buildMorning,sportage:buildSportage,
  ...vehicleField('build')}
function shell(type,m,paint,detail=true){
  if(bodies[type])bodies[type](m,paint)
  else buildCar(m,paint,type,false,detail)
}

export const vehicleNames={
  sport:'K5',police:'경찰차',x5:'X5',rexton:'렉스턴 스포츠',countryman:'컨트리맨 JCW',sportage:'스포티지',morning:'모닝',
  sedan:'세단',compact:'경차',suv:'SUV',truck:'1톤 트럭',bus:'화순 버스',...vehicleField('name')
}
// Garage choices may share one physical chassis on the road and online.
export const garageId=car=>car.patrol&&car.type==='sedan'?'police':car.type
export const garageCar=(id,color)=>id==='police'
  ?{type:'sedan',patrol:true,color:'#f1f3ef'}:{type:id,patrol:false,color}

export const paints=['#12161d','#f2f0eb','#b8bfc4','#505861','#1a324b','#637e91','#254b40','#902e39','#d1c5b2','#89bfcd','#edc840','#2e6eac']
export const paintNames=['블랙','펄 화이트','실버','그래파이트','딥 네이비','스틸 블루','레이싱 그린','와인 레드','샌드 베이지','아쿠아 블루','레몬 옐로','코발트 블루']

const rarePaints=['#12161d','#f2f0eb','#abb7bf','#484c56','#e41828','#ff7914','#ffd426','#9ed733','#24bfd0','#1766d4','#0e493d','#553475']
const rareNames=['블랙','펄 화이트','실버','그라파이트','레이싱 레드','파파야 오렌지','스피드 옐로','라임 그린','터쿼이즈','코발트 블루','레이싱 그린','미드나이트 퍼플']
const m4Paints=['#00836b','#dce92d','#eae9e4','#17191d','#a7abad','#2253a1','#aa352c','#22304f']
const m4Names=['아일 오브 맨 그린','상파울루 옐로','알파인 화이트','블랙 사파이어','브루클린 그레이','포르티마오 블루','토론토 레드','탄자나이트 블루']
const rocketPaints=['#eeefeb','#b61528','#24292e','#98a5ac','#172e60','#54585c','#bd9044','#12695c']
const rocketNames=['아노 화이트','울트라 레드','제트 블랙','티타늄 실버','딥 블루','스텔스 그레이','샴페인 골드','레이싱 그린']
const fighterPaints=['#748995','#353f50','#9ca8ac','#e5e8e4','#213754','#204e87','#b33027','#272d32']
const fighterNames=['항공 회색','다크 슬레이트','미스트 실버','폴라 화이트','미드나이트 블루','코발트 블루','시범기 레드','카본 블랙']
const militaryPaints=['#667154','#897c60','#424d3b','#46505a','#9c9d80','#b59e75']
const militaryNames=['올리브 그린','모래빛 카키','딥 포레스트','철회색','세이지','사막색']
export const paintOptions=type=>type==='fighter'?[fighterPaints,fighterNames]:type==='tank'||type==='apc'?[militaryPaints,militaryNames]:type==='roadster'?[rocketPaints,rocketNames]:type==='m4'?[m4Paints,m4Names]:isExotic(type)?[rarePaints,rareNames]:[paints,paintNames]
const signature={
  tank:[0,0,1,2,3,4,5],apc:[0,0,1,2,3,4,5],bike:[7,11,0,1,10],
  fighter:[0,0,0,1,2,3,4],plane:[1,1,1,9,11,10],helicopter:[10,1,11,7,3],dawn:[0,4,1,6],m4c:[6,1,7,11],cabrio:[7,1,10,4],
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

// Share the same wheel contact frame with the interior camera. Vertical stunts
// rotate around the body centre, with all axles following the shell.
export function vehicleFrame(w,v){
  const {x,z,heading,type,lift}=v,spec=specs[type]
  if(v.roof)return pose(x,v.roof.y+v.roof.height+.045,z,heading)
  if(!v.flight&&!v.fall)return groundPose(w,x,z,heading,lift||0,spec)
  const model=pose(x,v.y+.045,z,heading,v.pitch,v.roll)
  const pivot=(spec.height??(type==='bus'?3.4:1.5))*.5
  model[12]-=model[4]*pivot;model[13]+=(1-model[5])*pivot;model[14]-=model[6]*pivot
  return model
}

export class Actors {
  constructor(r,world,atlas){
    this.r=r;this.w=world;this.atlas=atlas
    this.wheelMarks=atlas?.medallions?wheelMarks(atlas):null
    this.cache=new Map();this.people=new Map();this.avatars=new Map();this.plates=new Map();this.normals=new Map();this.paintCache=new Set()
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
  cockpit(v,seat,showHands=true){
    if(isSpecial(v.type))return drawSpecialCockpit(this,v,seat)
    const type=garageId(v)
    const wrap=v.tune&&!v.taxi&&type!=='sport'&&canTune(type)?tuneParts(v.tune).wrap:0
    const key=type+v.color+'-'+wrap
    if(this.interior?.key!==key){
      if(this.interior)for(const part of this.interior.parts)this.r.dispose(part)
      const spec=specs[v.type],kind=cabinProfile(v.type,spec.height)
      const design=designFor(type)
      if(design){
        const {cabin,wheel,wheelPivot,passenger}=buildDashboard(kind,v.color,spec,Object.hasOwn(convertibles,type),design)
        const parts=[this.r.upload(cabin),this.r.upload(wheel)]
        let bonnet
        if(design.bonnet){
          const source=new Mesh()
          shell(v.type,source,v.color)
          if(wrap)applyCabinWrap(this,source,v.type,spec,wrap,(m,paint)=>shell(v.type,m,paint))
          addKoreanBadges(source,type,v.color)
          addImportBadges(source,type,v.color)
          const {deck,offset}=driverBonnet(type,spec,source)
          const mesh=this.r.upload(deck)
          mesh.coat=mesh.vehicle=true
          parts.push(mesh)
          bonnet=offset
        }
        this.interior={key,wheelPivot,passenger,parts,bonnet}
      }else{
        const {cabin,wheel,needle,wheelPivot,needlePivot,digitPivot,digitPitch,digits}=buildCockpit(kind,v.color,spec)
        this.interior={key,wheelPivot,needlePivot,digitPivot,digitPitch,parts:[cabin,wheel,needle,...digits].map(m=>this.r.upload(m))}
      }
    }
    if(v.canopy>0&&Object.hasOwn(convertibles,v.type)){
      const spec=specs[v.type],eye=spec.height-.285
      const body=multiply(seat,pose(spec.width*.21,-eye,spec.length*.043))
      drawCanopy(this,v,body,0,true)
    }
    const {parts,wheelPivot,needlePivot,digitPivot,digitPitch}=this.interior
    const rotate=(p,a)=>multiply(seat,pose(p[0],p[1],p[2],0,0,a))
    this.r.push(parts[0],seat,false)
    const turn=-(v.steer||0)*2.38
    // Rotate about the tilted column so the rim stays between both hands.
    const hub=rotate(wheelPivot,0),rake=Math.atan(.26)
    const spin=multiply(pose(0,0,0,0,-rake,turn),pose(0,0,0,0,rake))
    this.r.push(parts[1],multiply(hub,spin),false)
    if(this.interior.bonnet)this.r.push(parts[2],multiply(seat,this.interior.bonnet),false,0,v.damage)
    if(needlePivot){
      const speed=Math.min(999,Math.round(Math.abs(v.speed)*3.6))
      this.r.push(parts[2],rotate(needlePivot,2.27-4.54*clamp(speed/260,0,1)),false)
      drawDigits(this.r,seat,parts,3,digitPivot,digitPitch,speed)
    }
    if(v.passenger&&this.interior.passenger){
      const id=Number.isInteger(v.passengerOutfit)&&outfits[v.passengerOutfit]?v.passengerOutfit:0
      const rider=this.geometry('passenger-'+id,m=>buildSeatedDriver(m,id,true))
      this.r.push(rider,multiply(seat,this.interior.passenger),false)
    }
    if(showHands)drawCockpitHands(this,v,hub)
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
  ghost(v,viewer,camera,opacity=1){
    if(!v||!Object.hasOwn(specs,v.type))return
    const d=Math.hypot(v.x-viewer.x,v.z-viewer.z)
    const eye=Math.hypot(v.x-camera.eye[0],v.z-camera.eye[2])
    const alpha=smooth(1.55,5.3,d)*smooth(2.5,5,eye)*(1-smooth(105,146,d))*opacity
    if(alpha<.01)return
    // Reuse the recorded model and its wheel transforms. This detached
    // draw list never enters traffic, reflections, lights or collision.
    const r=this.r,start=r.objects.length,glass=r.contacts.length
    this.vehicle({...v,color:'#45e7e6',visualGhost:true},false,d,false)
    r.ghosts.push(...r.objects.splice(start),...r.contacts.splice(glass))
    r.ghostAlpha=alpha
  }
  vehicle(v,hero=false,dist=0,occupied=hero){
    const {x,z,heading,type,color}=v,spec=specs[type]
    const isBus=type==='bus',police=v.patrol===true
    if(dist<95&&!v.visualGhost)this.r.lights?.track(v,spec)
    const mods=(v.tune&511)&&!police&&!v.taxi&&canTune(type)?tuneParts(v.tune):null
    const openK5=type==='sport'&&!police&&!v.visualGhost&&dist<25
    const variant=police?'police':type
    const cab=!v.visualGhost&&dist<22&&cabinFit(variant)
    const finish=(openK5?'sport-cabin':variant)+(cab?'-open':'')
    const key=police?finish:isBus?finish+v.route+v.destination:finish+color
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
      if(police)buildPoliceCar(m,this.atlas.writer(m))
      else if(isBus)buildBus(m,v.route||'220',v.destination||'주도리',this.atlas.writer(m,true))
      else if(openK5)buildOpenK5(m,color)
      else shell(type,m,color,!!cab)
      if(cab){
        const glass=openWindows(m,variant,spec)
        addKoreanBadges(m,variant,color)
        const id='windows-'+variant
        if(!this.cache.has(id)){
          finishNormals(glass)
          this.cache.set(id,this.r.upload(glass))
        }
      }
      if(cab||Object.hasOwn(convertibles,type)){
        buildArchLiners(m,variant,spec)
        addImportBadges(m,variant,color)
      }
    },finish)
    if((cab||Object.hasOwn(convertibles,type))&&!v.visualGhost)mesh.coat=true
    const flying=!!(v.flight||v.fall)
    const model=vehicleFrame(this.w,v)
    const body=!flying&&(hero||v.impact||type==='bike'&&occupied)?multiply(model,pose(0,0,0,0,v.pitch||0,v.roll||0)):model
    this.r.push(mesh,body,dist<100,v.braking?1:0,v.damage)
    if(v.flight?.mode==='park'&&v.flight.air&&dist<58&&canTune(type)){
      const chassis=this.geometry('underbody-'+type,m=>buildUnderbody(m,spec,electricCar(type)))
      this.r.push(chassis,body,false)
    }
    if(mods)drawCustomBody(this,v,body,spec,dist,mods,(m,paint)=>shell(type,m,paint))
    if(type==='roadster'&&v.wing>.02){
      const wing=this.geometry('wing-'+color,m=>buildRoadsterWing(m,color),'roadster-wing')
      this.r.push(wing,multiply(body,pose(0,.83+.30*v.wing,2.05+.045*v.wing,0,-.12*v.wing)),true)
    }
    if(Object.hasOwn(convertibles,type))drawConvertible(this,body,v,dist,occupied)
    if(openK5)drawK5Cabin(this,body,v,dist,occupied)
    if(cab){
      drawRoadCabin(this,body,v,dist,occupied)
      this.r.contacts.push({model:body,mesh:this.cache.get('windows-'+variant),damage:v.damage,glazing:true})
    }
    if(type==='sport'&&v.taxi){
      const trim=this.geometry('taxi-trim',m=>buildTaxiTrim(m,this.atlas.writer(m)))
      this.r.push(trim,body,dist<80,0,v.damage)
    }
    if(!v.visualGhost&&!isSpecial(type)&&(hero||dist<40)){
      const number=v.registration??=registrationFor(type,v.route,police)
      const plateId=type+'|'+number
      let plate=this.plates.get(plateId)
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
      }else this.plates.delete(plateId)
      this.plates.set(plateId,plate)
      this.r.push(plate,body,false,0,v.damage)
    }
    const supported=!flying||v.flight?.mode==='park'&&v.flight.air===false
    if(!v.visualGhost&&dist<100&&supported)this.shadow(model,spec.width,spec.length,spec)
    if(mods?.glow&&supported&&dist<60){
      const light=this.geometry('neon-'+type+mods.glow,m=>{
        const a=spec.width*1.04,b=spec.length*.78
        m.quad([-a,.054,b],[a,.054,b],[a,.054,-b],[-a,.054,-b],glowColors[mods.glow],24)
      })
      this.r.contacts.push({model,mesh:light})
    }
    if(v.flight&&!supported&&v.flight.height<5&&v.flight.mode!=='ramp'&&v.flight.mode!=='loop'){
      const under=groundPose(this.w,x,z,heading,Math.max(0,v.lift-v.flight.height),spec)
      this.shadow(under,spec.width,spec.length)
    }
    if(isSpecial(type)){
      if(isAircraft(type))drawAircraftParts(this,v,body,dist,occupied)
      else drawGroundParts(this,v,body,dist,occupied)
      return body
    }
    const custom=dist<50?mods?.rim:0
    const detail=hero||dist<16
    if(!custom&&Object.hasOwn(showCars,type)){
      for(const side of [-1,1]){
        const id=type+'-wheel-'+side+(detail?'':'-far')
        const wheel=this.geometry(id,m=>buildShowWheel(m,type,side,detail),id)
        for(const z of [-spec.axleFront,spec.axleRear,...(spec.extraRearAxles||[])]){
          const turn=z<0?(v.steer||0)*.37:0
          this.r.push(wheel,multiply(model,pose(side*spec.track*.5,spec.radius,z,turn,-(v.wheel||0))),dist<65)
        }
      }
      return body
    }
    const rim=custom?'rim-'+type+'-'+custom:isBus?(detail?'buswheel':'buswheel-far'):detail?'wheel-'+variant:'trafficwheel'
    const factory=detail&&!isBus&&type!=='sport'&&!custom
    const build=(m,rear)=>custom?buildCustomWheel(m,spec,rear,custom):isBus?buildBusWheel(m,detail):
      factory?buildRoadWheel(m,type,spec,rear,this.wheelMarks?.get(variant)):buildWheel(m,detail,type,rear)
    const wheel=this.geometry(rim,m=>build(m,false),rim)
    const staggered=!!spec.rearRadius&&(factory||custom)
    const rearRim=rim+'-rear'
    const rearWheel=staggered?this.geometry(rearRim,m=>build(m,true),rearRim):wheel
    const brake=rear=>custom?this.geometry((rear?'brake-rear-':'brake-')+type,m=>buildCustomCaliper(m,spec,rear)):
      factory?this.geometry('caliper-'+type+(rear?'-rear':''),m=>buildRoadBrake(m,type,spec,rear)):null
    const brakes=brake(false),rearBrakes=staggered?brake(true):brakes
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
        if(flatbed(type))for(let i=0;i<3;i++)hub[i]*=twin?.715:.785
        this.r.push(front?brakes:rearBrakes,multiply(model,hub),false)
      }
      if(twin){
        transform[12]-=side*.158
        this.r.push(rearWheel,multiply(model,transform),dist<65)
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
  person(v,variant=0,dist=0,firstPerson=false){
    const hero=variant===0
    const stride=(v.stride||0)>.09?(v.stride>.68?1:.51):0
    const air=(v.jump||0)>.03||v.impact?.air>.18,frames=hero?32:12
    const action=hero&&!air&&!v.impact&&v.strike?(v.strike<0?'kick':'punch'):''
    if(firstPerson&&!action)return
    const rainy=!hero&&!air&&!v.impact&&(this.r.light?.rain||0)>.22+variant*.048
    const gear=rainy?(dist<36?2:1):!hero&&v.impact?-1:0
    const outfit=hero?v.outfit||0:0,poses=hero?this.avatars:this.people
    let frame=action?Math.round(Math.abs(v.strike)*24):stride||air?Math.round((v.phase||0)/(2*Math.PI)*frames)%frames:0
    if(gear===1)frame-=frame%2
    const key=action?[action,outfit,frame,firstPerson].join('/'):[variant,outfit,frame,stride,air,gear].join('/')
    let cached=poses.get(key)
    if(!cached){
      const m=new Mesh()
      const soles=action?buildStrikePose(m,action,frame/24,firstPerson,outfit):buildPerson(m,frame*2*Math.PI/frames,stride,variant,air,outfit,gear)
      cached={mesh:this.r.upload(m),soles}
      // Bound wet/dry pedestrian poses and online wardrobe buffers independently.
      if(poses.size>=(hero?160:128)){
        const oldest=poses.keys().next().value
        this.r.dispose(poses.get(oldest).mesh);poses.delete(oldest)
      }
    }else poses.delete(key)
    poses.set(key,cached)
    const {mesh,soles}=cached,lift=v.lift||0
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
    this.r.push(mesh,model,!firstPerson&&dist<90)
    if(!firstPerson&&dist<60)this.shadow(pose(v.x,y+.035,v.z),.86,.92)
  }
}
