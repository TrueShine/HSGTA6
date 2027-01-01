import {nearestVehicle,boardVehicle} from './boarding.js'
import {dismountAnimal,mountTypes,moveMount,saddleHeight} from './mounts.js'
import {offPavement,placePedestrian,longitudinalGrade} from './terrain.js'
import {restoreBody,strikeVehicle,strikeWall,strikePedestrian,tickImpacts,explodeVehicle} from './impact.js'
import {stoneStart,touchesStone} from './hanyang-path.js'
import {linedUp} from './jetfield.js'
import {trainingBaseAt,targetPad} from './airfield.js'
import {specs,paints,vehicleNames,garageCar,garageId,rollWheels,vehicleFrame} from './actors.js'
import {driverEye} from './seat-fit.js'
import {designFor} from './cabin-design.js'
import {vehicleField,flatbed,isSpecial,isConvertible,isAircraft,canLoop,specialFleet} from './fleet.js'
import {clamp,damp,distance,lerpAngle,len,mix,smooth,wrap,pose,multiply} from './math.js'
import {fly,flyingCamera,toggleFlight,airStart,takeoffSpeed,takeoffHint,fighterWingHit} from './flight.js'
import {driveShow,enterRamp,coastRamp,showCamera} from './rocket-show.js'
import {roofSupport} from './rooftops.js'
import {tryFall,updateFall} from './fall.js'
import {walkImpact} from './walker-bump.js'
import {drivePower,setupFor} from './powertrain.js'
import {garagePreferences} from './tuning.js'
import {besideRamp,enterParkRamp,ridePark} from './stunt-drive.js'
import {enterLoop,rideLoop,loopCamera,blockLoopGround} from './loop.js'

export const SPAWN={x:1132.43,z:349.2,heading:.005}
const hoodHeight={bus:3.43,truck:2.16,rexton:1.94,x5:1.84,suv:1.8,sportage:1.75,countryman:1.66,...vehicleField('hood')}
const coord=(v,d,offset=0)=>({
  x:v.x+Math.sin(v.heading)*d+Math.cos(v.heading)*offset,
  z:v.z-Math.cos(v.heading)*d+Math.sin(v.heading)*offset
})

export function collisions(a,b,margin=0) {
  if(Math.abs((a.lift||0)-(b.lift||0))>2.6)return false
  const sa=specs[a.type],sb=specs[b.type]
  const dx=b.x-a.x,dz=b.z-a.z
  if(Math.abs(dx)>17||Math.abs(dz)>17)return false
  const ax=Math.sin(a.heading),az=-Math.cos(a.heading),bx=Math.sin(b.heading),bz=-Math.cos(b.heading)
  const along=Math.abs(ax*bx+az*bz),across=Math.abs(ax*bz-az*bx)
  return Math.abs(dx*ax+dz*az)<(sa.length+sb.length*along+sb.width*across)/2+margin&&
    Math.abs(-dx*az+dz*ax)<(sa.width+sb.width*along+sb.length*across)/2+margin&&
    Math.abs(dx*bx+dz*bz)<(sb.length+sa.length*along+sa.width*across)/2+margin&&
    Math.abs(-dx*bz+dz*bx)<(sb.width+sa.width*along+sa.length*across)/2+margin
}

export class Driver {
  /** @param {(event:string, message?:string)=>void} [emit] */
  constructor(world,traffic,emit=()=>{}) {
    this.w=world;this.traffic=traffic;this.emit=emit
    this.cooldown=0;this.walking=false;this.car=null;this.jump=0
    this.outfit=0;this.strike=0;this.riding='';this.passenger=''
    this.fair=0;this.fairSlot=0;this.fairStart=0;this.racing=false;this.delivery=false
    this.boost=1;this.odometer=0;this.steer=0;this.wheel=0;this.rearWheel=0
    this.canopy=0;this.canopyTarget=0;this.taxi=false;this.departed=false
    this.pursuit=null;this.damage=[];this.smoking=false;this.crush=0;this.ignition=0;this.wreck=null
    this.shock=0;this.spin=0;this.shower=null
    this.phase=0;this.type='sport';this.color=paints[0];this.tune=0;this.registration=undefined
    Object.assign(this,garagePreferences.get(this.type))
    this.route='220';this.destination='주도리';this.speed=0
    this.teleport(SPAWN)
  }
  teleport(p,demo=null){
    if(demo||this.wreck||!this.damage.length)restoreBody(this)
    this.life=((this.life||0)+1)%65536;this.impact=null;this.vy=0
    this.flight=null;this.fall=null;this.roof=p.roof??null;this.demo=demo;this.wing=0;this.departed=false;this.takeoffRoll=false;this.parkResult=null
    if(!isConvertible(this.type))this.canopy=this.canopyTarget=0
    this.patrol=this.type==='sedan'&&!!(p.patrol??this.patrol)
    this.showSlot=p.showSlot??(this.showSlot===garageId(this)?this.showSlot:null)
    this.siren=false
    this.walking=false;this.mount='';this.car=null;this.spin=0;this.shock=0;this.shower=null;this.strike=0
    this.x=p.x;this.z=p.z;this.heading=p.heading??0
    this.trainingBase=trainingBaseAt(p,this.type)
    this.speed=0;this.lateral=0;this.steer=0;this.jump=0;this.boosting=false;this.offroad=false
    this.driftDistance=0;this.driftAge=2
    this.drifting=false;this.driftLoad=0;this.driftDirection=0
    this.roll=0;this.pitch=0;this.skid=0;this.throttle=0;this.braking=false
    this.lift=p.lift??this.w.viaducts?.surface(this.x,this.z,-1,this.heading,p.roadIndex)??0
    this.y=this.w.height(this.x,this.z)+this.lift
    this.lastSafe={x:this.x,z:this.z,heading:this.heading,lift:this.lift}
    this.traffic?.reset(this)
  }
  roadSpot(target,heading=this.heading,travel=false){
    // A small access road can be the only approach to a rural destination.
    // For recovery we prefer a wider road where a bus can turn around.
    const bus=this.type==='bus',jet=this.type==='fighter'
    const occupied=[...(this.traffic?.buses||[]),...(this.traffic?.userParked||[]),...(this.traffic?.forecourt||[])]
    if(travel&&target.driveway){
      const spot={x:target.x,z:target.z,heading,lift:0}
      if(!this.hitAt(spot.x,spot.z,heading,0)&&!occupied.some(v=>collisions({...spot,type:this.type},v,.55)))return spot
    }
    for(const kind of bus?(travel?[1,2]:[2,1]):[1]){
      const q=this.w.roadFor(target,1200,kind)
      if(!q)continue
      const {s}=q
      const angle=s.angle+(!s.one&&Math.cos(s.angle-heading)<0?Math.PI:0)
      const lane=s.one?(s.lanes%2?0:s.width/(2*s.lanes)):Math.min(2.05,s.width*.25,Math.max(0,s.width*.5-specs[this.type].width*.5-.15))
      const direction=Math.cos(s.angle-angle)>0?1:-1
      // A bus can clear the wall at a short dead end by moving slightly into its lane.
      for(const offset of [0,1.5,-1.5,6,-6,12,-12,18,-18,27,-27]){
        if(q.t*s.d+offset*direction<-.01||q.t*s.d+offset*direction>s.d+.01)continue
        // The 15 m fuselage may need the opposite shoulder at a tight hill bend.
        for(const d of jet?[lane,0,1.5,-1.5]:[lane,0]){
          const p=coord({x:q.x,z:q.z,heading:angle},offset,d)
          const lift=this.w.viaducts?.surface(p.x,p.z,-1,angle,s.index)||0
          let facing=angle
          if(this.hitAt(p.x,p.z,angle,lift)){
            if(!jet||s.one||this.hitAt(p.x,p.z,angle+Math.PI,lift))continue
            facing+=Math.PI
          }
          const car={...p,heading:facing,type:this.type,lift}
          if(occupied.some(v=>collisions(car,v,.55)))continue
          return {...p,heading:facing,lift}
        }
      }
    }
    return null
  }
  /** @param {{x:number,z:number}} [target] */
  relocate(target=this,heading=this.heading,travel=false){
    const p=this.roadSpot(target,heading,travel)
    if(p){this.teleport(p);return true}
    this.teleport(this.lastSafe||SPAWN)
    return false
  }
  reset(){
    if(this.walking&&this.car&&!this.roof)this.teleport(this.car)
    else if(isAircraft(this.type)){this.teleport(this.trainingBase||airStart(this.type));this.emit('reset',takeoffSpeed(this.type)?'활주로로 복귀했습니다':'헬기 이륙장으로 복귀했습니다');return}
    else this.relocate(this.lastSafe||this)
    this.emit('reset','도로로 복귀했습니다')
  }
  change(type,color=this.color,tune=garagePreferences.get(type)?.tune||0){
    const choice=garageCar(type,color)
    if(!Object.hasOwn(specs,choice.type))return
    const source=this.walking&&this.car?this.car:this
    if(garageId(source)!==type){this.registration=undefined;this.canopy=this.canopyTarget=0}
    this.taxi=false;this.tune=tune
    Object.assign(this,choice)
    this.damage=[];this.showSlot=null
    const base=trainingBaseAt(source,this.type)
    if(base)this.teleport(base)
    else if(isAircraft(type))this.teleport(airStart(type))
    else this.relocate(source,source.heading)
    this.emit('change',takeoffSpeed(type)?takeoffHint(type):type==='helicopter'?'E 또는 이륙 버튼으로 수직 이륙':vehicleNames[type]+' 탑승')
  }
  toggleCanopy(){
    if(!isConvertible(this.type)||this.walking||this.wreck)return
    if(this.flight||this.fall||Math.abs(this.speed)>1){
      this.emit('hint','지붕은 정차 후 조작하세요');return
    }
    this.canopyTarget=1-this.canopyTarget
    this.emit('hint',this.canopyTarget?'지붕 닫는 중':'지붕 여는 중')
  }
  repair(){
    if(this.wreck||this.car?.wreck)return
    restoreBody(this)
    if(this.car)restoreBody(this.car)
    this.emit('repair','차체 수리 완료')
  }
  nearCar(){return nearestVehicle(this)}
  canStand(x,z,peers=null,radius=.28){
    if(this.jump<.65&&touchesStone(x,z,0,this.lift,.4,.4))return false
    if(!this.roof&&besideRamp(x,z,.2))return false
    if(this.roof){
      if(roofSupport(this.w,this.roof,x,z,this.heading,null)!=='clear')return false
    }else if(this.w.viaducts?.collision(x,z,radius,this.lift)||this.w.blocked(x,z,radius,this.lift))return false
    const inside=car=>{
      if(Math.abs((car.lift||0)-this.lift)>2.6)return false
      const dx=x-car.x,dz=z-car.z
      if(Math.abs(dx)>9||Math.abs(dz)>9)return false
      const c=Math.cos(car.heading),s=Math.sin(car.heading),spec=specs[car.type]
      const clearance=radius-.08
      return Math.abs(dx*c+dz*s)<spec.width/2+clearance&&Math.abs(dx*s-dz*c)<spec.length/2+clearance
    }
    if(peers)for(const peer of peers.values()){
      if(!peer.ready)continue
      if(!peer.walking){if(inside(peer))return false;continue}
      if(peer.car&&inside(peer.car))return false
      if(!peer.riding&&Math.abs(peer.lift-this.lift)<1.6&&Math.hypot(x-peer.x,z-peer.z)<.68)return false
    }
    return !(this.car&&inside(this.car)||this.traffic?.near?.some(inside)||this.traffic?.parked?.some(inside))
  }
  interact(){
    if(this.wreck||this.impact)return
    if(this.mount){dismountAnimal(this);return}
    if(this.flight||this.demo||this.fall){this.emit('hint','주행 모드에서 정차한 뒤 내릴 수 있습니다');return}
    if(this.walking){
      const target=this.nearCar()
      const other=target&&!target.display&&target!==this.car&&!this.traffic?.userParked?.includes(target)
      if(!target||!boardVehicle(this,target)){
        this.emit('hint','정차한 차량의 문 가까이 다가가세요')
        return
      }
      this.spin=0;this.shock=0;this.life=(this.life+1)%65536
      this.trainingBase=trainingBaseAt(this,this.type)
      if(other)this.pursuit?.report('take')
      const added=other&&this.traffic?.finds?.collect(target)
      this.emit('door',this.patrol?'순찰차 탑승 · 경적으로 사이렌 전환':vehicleNames[this.type]+(added?' · 희귀 차량으로 차고에 등록했습니다':' 탑승'))
      return
    }
    if(Math.abs(this.speed)>3){this.emit('hint','속도를 10 km/h 이하로 줄여 주세요');return}
    const sign=this.type==='bus'?1:-1
    const exit=this.type==='fighter'?3.23:flatbed(this.type)?specs[this.type].axleFront:0
    for(const side of [sign,-sign]){
      for(const d of [0,1,-1]){
        const p=coord(this,exit+d,(specs[this.type].width/2+.88)*side)
        if(!this.canStand(p.x,p.z,this.traffic?.peers))continue
        this.car={x:this.x,z:this.z,lift:this.lift,roof:this.roof,type:this.type,color:this.color,heading:this.heading,route:this.route,registration:this.registration,
          patrol:this.patrol,showSlot:this.showSlot,canopy:this.canopy,canopyTarget:this.canopyTarget,taxi:this.taxi,tune:this.tune,
          crush:this.crush,ignition:this.ignition,smoking:this.smoking,
          destination:this.destination,wheel:this.wheel,rearWheel:this.rearWheel,steer:this.steer,boost:this.boost,damage:this.damage.slice(),speed:0}
        this.takeoffRoll=false
        this.x=p.x;this.z=p.z;this.speed=0;this.lateral=0;this.walking=true;this.siren=false
        this.driftDistance=0;this.driftAge=2
        this.drifting=false;this.driftLoad=0;this.driftDirection=0
        this.jump=0;this.vy=0;this.boosting=false;this.skid=0;this.throttle=0
        this.life=(this.life+1)%65536
        this.setHeight()
        this.emit('door','도보 탐색')
        return
      }
    }
    this.emit('hint','하차할 공간이 부족합니다')
  }
  leap(){
    if(this.walking&&!this.strike&&!this.riding&&!this.impact&&!this.jump&&!this.vy){
      this.vy=this.mount?mountTypes[this.mount].jump:5.2;this.emit('jump')
    }
  }
  attack(yaw=this.heading){
    if(!this.walking||this.mount||this.riding||this.strike||this.impact||this.jump||this.vy||this.fall||this.wreck)return
    // The sign chooses a move. Its magnitude is the phase sent to nearby players.
    this.strike=Math.random()<.5?.01:-.01
    this.heading=yaw;this.speed=this.stride=0
    this.emit(this.strike>0?'punch':'kick')
  }
  swing(dt){
    const kick=this.strike<0,phase=Math.abs(this.strike),next=phase+dt/(kick?.68:.48)
    if(phase<.46&&next>=.46)strikePedestrian(this,kick)
    this.strike=next>=1?0:kick?-next:next
  }
  setHeight(){
    if(this.roof){
      this.y=this.roof.y+this.roof.height
      this.lift=this.y-this.w.height(this.x,this.z)
      return
    }
    if(this.walking){placePedestrian(this.w,this);return}
    this.lift=this.w.viaducts?.surface(this.x,this.z,this.lift,this.heading)||0
    this.y=this.w.height(this.x,this.z)+this.lift
  }
  update(input,dt,yaw,wet=0) {
    this.cooldown-=dt
    if(this.parkResult)this.parkResult.age+=dt
    tickImpacts(this,dt,collisions)
    if(!this.walking||this.impact)this.strike=0
    if(this.takeoffRoll){
      if(this.wreck||this.walking||this.flight||this.fall||this.impact||this.type!=='fighter'||
        input.footBrake||input.brake||input.forward<0||!linedUp(this))this.takeoffRoll=false
      else input={...input,forward:1}
    }
    if(this.wreck)return
    const oldX=this.x,oldZ=this.z,oldWheel=this.wheel
    if(this.canopy!==this.canopyTarget){
      this.canopy+=clamp(this.canopyTarget-this.canopy,-dt/2.25,dt/2.25)
      if(this.walking&&this.car)this.car.canopy=this.canopy
    }
    if(this.fall)updateFall(this,dt)
    else if(this.demo)driveShow(this,input,dt)
    else if(this.flight?.mode==='ramp')coastRamp(this,input,dt)
    else if(this.flight?.mode==='loop')rollWheels(this,rideLoop(this,input,dt,specs[this.type]))
    else if(this.flight?.mode==='park')rollWheels(this,ridePark(this,input,dt,specs[this.type]))
    else if(this.flight)fly(this,input,dt,collisions)
    else if(this.walking){
      if(this.strike)this.swing(dt)
      else if(!walkImpact(this,dt)){
        if(this.mount)moveMount(this,input,dt)
        else this.walk(input,dt,yaw)
      }
    }
    else this.drive(input,dt,wet)
    if(!this.walking&&isAircraft(this.type)){
      const rpm=this.type==='helicopter'?(this.flight?34:6):13+this.throttle*41
      this.wheel=(oldWheel+rpm*dt)%(Math.PI*2)
      if(!input.forward)this.departed=false
      const run=takeoffSpeed(this.type)
      if(run&&!this.flight&&!this.fall&&!this.departed&&this.speed>=run&&input.forward>0&&!this.braking)toggleFlight(this)
    }
    if(this.type==='roadster'){
      const deploy=!this.walking&&(this.boosting||Math.abs(this.speed)>30||this.braking&&this.speed>15)
      this.wing=damp(this.wing,deploy?1:0,6,dt)
    }
    const travelled=len(this.x-oldX,this.z-oldZ)
    this.odometer+=travelled
    if(this.drifting){
      // Allow a short neutral interval as the wheel crosses centre.
      this.driftDistance=(this.driftAge<.3?this.driftDistance:0)+travelled
      this.driftAge=0
    }else this.driftAge+=dt
    if(!this.demo&&!this.flight&&!this.fall)this.setHeight()
  }
  walk(input,dt,yaw) {
    const x=input.turn,z=input.forward,len2=Math.min(1,Math.hypot(x,z))
    this.speed=damp(this.speed,len2*(input.sprint?6.1:2.25),14,dt)
    if(len2>.01)this.heading=lerpAngle(this.heading,yaw+Math.atan2(x,z),1-Math.exp(-19*dt))
    const x0=this.x,z0=this.z,flight=this.jump>0||this.vy>0
    const p=coord(this,this.speed*dt)
    if(this.canStand(p.x,this.z))this.x=p.x
    if(this.canStand(this.x,p.z))this.z=p.z
    const moved=len(this.x-x0,this.z-z0)
    this.stride=clamp(moved/(dt*5),0,1)
    // The two feet contact the pavement a half-cycle apart. Suspend the gait
    // in the air and when pressing against a wall, regardless of held keys.
    if(!flight&&moved>dt*.36){
      const next=this.phase+moved*(this.speed>3.5?2.63:4.12)
      if(Math.floor(next/Math.PI)!==Math.floor(this.phase/Math.PI))this.emit('step')
      this.phase=next%(Math.PI*2)
    }
    this.jump+=this.vy*dt
    this.vy-=13.8*dt
    if(this.jump<=0){
      this.jump=0;this.vy=0
      if(flight){this.phase=0;this.emit('land')}
    }
  }
  hitAt(x,z,angle,lift=this.lift){
    const spec=specs[this.type]
    if(touchesStone(x,z,angle,lift,spec.width,spec.length))return 'stone'
    const k=this.type==='bus'||this.type==='fighter'?3:1
    const r=spec.width*.44,step=(spec.length*.5-r)/k
    const fx=Math.sin(angle)*step,fz=-Math.cos(angle)*step
    for(let i=-k;i<=k;i++){
      if(lift<.25&&besideRamp(x+i*fx,z+i*fz,r))return 'building'
      if(this.w.viaducts?.collision(x+i*fx,z+i*fz,r,lift))return 'building'
      const block=this.w.blocked(x+i*fx,z+i*fz,r,lift)
      if(block)return block
    }
    if(this.type==='fighter'&&fighterWingHit(this.w,{x,z,lift,heading:angle,type:this.type}))return 'building'
    return ''
  }
  trafficAt(x,z){
    if(!this.traffic)return null
    const next={x,z,type:this.type,heading:this.heading,lift:this.lift}
    for(const group of [this.traffic.near,this.traffic.parked]){
      for(const v of group){
        if(!collisions(next,v,-.13))continue
        if(distance(next,v)>distance(this,v)&&collisions(this,v,-.13))continue
        return v
      }
    }
    return null
  }
  // Undo only the part of a network step that crossed the other player's
  // surface. Keep tangential motion, and never rewind through a local obstacle.
  separate(nx,nz,gap){
    while(gap>.001){
      const step=Math.min(gap,.21),x=this.x+nx*step,z=this.z+nz*step
      if(this.walking){
        if(!this.canStand(x,z))break
      }else{
        const block=this.roof?roofSupport(this.w,this.roof,x,z,this.heading,specs[this.type],true)!=='clear':
          this.hitAt(x,z,this.heading)
        if(block==='stone')this.hitStone()
        if(block)break
        if(this.trafficAt(x,z))break
      }
      this.x=x;this.z=z;gap-=step
      this.setHeight()
    }
  }
  hitStone(){
    // Keep the recovery point out of the contact zone even at walking speed.
    this.lastSafe={...stoneStart}
    explodeVehicle(this,this)
  }
  drive(input,dt,wet){
    const {grip}=setupFor(this.type,this.tune)
    const v=Math.abs(this.speed)
    const near=this.w.streetAt(this,15)
    this.offroad=!this.roof&&offPavement(this.w,this,near)
    const target=input.footBrake?0:input.forward
    if(this.type==='helicopter'&&input.forward>0&&!this.departed&&v<.5){
      toggleFlight(this)
      if(this.flight){fly(this,input,dt,collisions);return}
    }
    const bike=this.type==='bike'
    const sliding=(bike||!isSpecial(this.type))&&input.brake&&!input.footBrake&&target>=0&&Math.abs(input.turn)>.15&&
      this.speed>(this.driftDirection?3.8:6)
    if(sliding&&!this.driftDirection)this.driftDirection=Math.sign(input.turn)
    if(!input.brake||input.footBrake||target<0||this.speed<=3.8||(!sliding&&this.driftLoad<.2))this.driftDirection=0
    this.driftLoad=damp(this.driftLoad,sliding?1:0,sliding?3.5:5.5,dt)
    const cap=drivePower(this,input,dt,sliding)
    // Integrate the component of gravity along the current road. The gearbox
    // holds still at zero and gravity must never reverse a braking vehicle.
    if(!this.roof&&!this.braking&&Math.abs(this.speed)>.05&&Math.abs(this.speed)<=cap){
      const grade=clamp(longitudinalGrade(this.w,this.x,this.z,this.heading,this.lift),-.25,.25)
      const next=this.speed-9.81*grade/Math.hypot(1,grade)*dt
      this.speed=this.speed>0?clamp(next,0,cap):clamp(next,-10,0)
    }
    const old=this.heading
    const steerAngle=this.steer*(.58/(1+v*.058))
    const wheelbase=specs[this.type].axleRear+specs[this.type].axleFront
    const roadYaw=clamp(this.speed/wheelbase*Math.tan(steerAngle),-1.57,1.57)*grip
    // Locked rear tyres rotate the body ahead of its path. Opposite lock
    // reduces this rotation while the rear still carries its sideways speed.
    const slideYaw=(this.driftDirection*.78+this.steer*1.05)*grip*Math.min(1,3/wheelbase)
    let yaw=mix(roadYaw,slideYaw,this.driftLoad)
    if(this.type==='tank'){
      // On the firing pad a short tap should nudge the sight and stop on release.
      const aiming=v<.2&&distance(this,targetPad)<17
      const pivot=aiming?(input.turn||0)*(.10+.43*Math.abs(this.steer)):this.steer*1.18
      yaw=mix(pivot,roadYaw,clamp(v/6,0,1))
    }
    this.heading+=(yaw+this.spin)*dt
    this.spin*=Math.exp(-dt*2.95)
    const slip=Math.abs(yaw)*v
    const tyreSlip=clamp((slip-13+wet*4)/20,0,1)
    const slideSide=(bike?.36:.58)+wet*.08
    const sideRatio=clamp(-yaw*mix(.065+tyreSlip*.16+wet*.045,slideSide,this.driftLoad),-1,1)
    this.lateral=damp(this.lateral,this.speed*sideRatio,this.shock>.09?2.9:mix(7.9,2.5,this.driftLoad),dt)
    this.drifting=!!sliding&&Math.abs(this.lateral)>1.25&&this.driftLoad>.15
    this.skid=clamp(Math.max(tyreSlip,this.driftLoad*Math.min(v/8,1)*.45+Math.abs(this.lateral)/Math.max(v,4)*.8),0,1)
    const bankLimit=.62-.16*this.driftLoad
    this.roll=damp(this.roll,bike?clamp(-Math.atan(yaw*this.speed/12),-bankLimit,bankLimit):clamp(yaw*this.speed*.0024+this.spin*.065,-.17,.17),8,dt)
    this.pitch=damp(this.pitch,this.braking?-.027:(target>0?.009:0),7,dt)
    rollWheels(this,this.speed*dt)
    const p=coord(this,this.speed*dt,this.lateral*dt)
    const roof=this.roof&&roofSupport(this.w,this.roof,p.x,p.z,this.heading,specs[this.type],true)
    let block=roof?(roof==='clear'?'':'building'):this.hitAt(p.x,p.z,this.heading)
    if(block==='stone'){this.hitStone();return}
    const other=!block&&this.trafficAt(p.x,p.z)
    if(other)block='traffic'
    if((!roof||roof==='edge')&&tryFall(this,p,dt,block,roof==='edge')){
      this.roof=null
      return
    }
    if(block) {
      this.drifting=false;this.driftLoad=0;this.driftDirection=0;this.skid=0
      const next={...p,heading:this.heading}
      this.heading=old
      if(other)strikeVehicle(this,other,next)
      else if(block==='building')strikeWall(this,next)
      else {
        this.lateral=0;this.spin=0
        this.speed=Math.abs(this.speed)>4?-Math.sign(this.speed)*2.6:0
        if(this.cooldown<=0){
          this.cooldown=1.2
          this.emit('blocked',block==='water'?'물가입니다. 다리를 이용하세요':'화순읍 경계입니다')
        }
      }
    } else {
      const spec=specs[this.type]
      if(enterParkRamp(this,p,spec))return
      if(canLoop(this.type)&&enterLoop(this,spec,p))return
      if(!this.roof&&blockLoopGround(this,spec,p))return
      this.x=p.x;this.z=p.z
      if(canLoop(this.type)&&enterRamp(this))return
      if(!this.roof&&near&&near.d<near.s.width/2&&this.speed>2)
        this.lastSafe={x:this.x,z:this.z,heading:this.heading,lift:this.lift}
    }
  }
}

export class Camera {
  constructor(w,player){
    this.w=w;this.mode=0;this.rear=false;this.dragTime=0
    this.snap(player)
  }
  snap(player){
    if(player.walking&&this.mode===2)this.mode=3
    this.seat=null;this.headTurn=0
    this.yaw=player.demo?-Math.PI/2:player.heading;this.angle=0;this.up=0;this.dragTime=0
    this.followY=player.y;this.camDist=player.type==='fighter'&&!player.walking?21:6.6
    this.roadMotion=null
    this.eye=[0,0,0];this.target=[0,0,0]
  }
  cycle(player){
    this.mode=(this.mode+1)%4
    this.snap(player)
    if(isAircraft(player.type)&&!player.walking)return ['추적 시점','높은 시점','기수 시점','조종석 1인칭'][this.mode]
    return ['추적 시점','높은 시점','보닛 시점',player.mount?'안장 1인칭':player.walking?'도보 1인칭':'운전석 1인칭'][this.mode]
  }
  drag(dx,dy,walking){
    if(this.mode===3){
      if(walking)this.yaw+=dx*.0053
      else this.headTurn=clamp(this.headTurn+dx*.0053,-1.63,1.63)
      this.up=clamp(this.up+dy*.004,-1.28,1.14)
      this.dragTime=1.75
      return
    }
    this.yaw+=dx*.0053
    this.up=clamp(this.up+dy*.004,-.19,1.1)
    this.dragTime=walking?1e6:1.75
  }
  update(player,dt,aspect){
    this.follow(player,dt,aspect)
    const jolt=player.shock
    if(jolt>.008){
      const t=performance.now()*.07
      this.eye[0]+=jolt*.13*Math.sin(t)
      this.eye[1]+=jolt*.22*Math.cos(t*1.34)
      this.eye[2]+=jolt*.13*Math.sin(t*.78)
      this.fov+=jolt*.055
    }
  }
  roadResponse(p,dt){
    // Derive weight transfer from measured acceleration. The brake key alone
    // must not move the view of a car waiting at a light.
    const speed=Math.abs(p.speed||0)
    let m=this.roadMotion
    if(!m||m.actor!==p||m.life!==p.life||m.type!==p.type||Math.hypot(p.x-m.x,p.z-m.z)>26){
      if(m){this.yaw=p.heading;this.followY=p.y;this.camDist=6.6;this.dragTime=0}
      m=this.roadMotion={actor:p,life:p.life,type:p.type,x:p.x,z:p.z,heading:p.heading,speed,
        cruise:smooth(3,47,speed),load:0,slip:0,bend:0,aim:0}
    }
    const interval=Math.max(dt,.001)
    const load=clamp((speed-m.speed)/interval/12,-1,1)
    const turn=wrap(p.heading-m.heading)/interval
    const moving=smooth(2,12,p.speed||0)
    // Follow part of the actual velocity vector in a slide. Keep a view of
    // the outside flank and look into the corner without tilting the horizon.
    const slip=clamp(Math.atan2(p.lateral||0,Math.max(3,speed)),-.60,.60)*moving
    m.slip=damp(m.slip,slip,5,dt)
    m.bend=damp(m.bend,clamp(turn*.72,-1,1)*moving,3.5,dt)
    m.aim=damp(m.aim,this.dragTime>0||this.rear?0:m.bend,6,dt)
    m.load=damp(m.load,load,3.8,dt)
    m.cruise=damp(m.cruise,smooth(3,47,speed),2.6,dt)
    m.x=p.x;m.z=p.z;m.heading=p.heading;m.speed=speed
    return m
  }
  follow(player,dt,aspect){
    this.viewUp=null;this.seat=null
    const onRoad=this.mode<2&&!player.walking&&!player.demo&&!player.fall&&!player.wreck&&
      !player.flight&&(!isSpecial(player.type)||player.type==='bike')
    const motion=onRoad?this.roadResponse(player,dt):null
    if(!onRoad)this.roadMotion=null
    if(this.mode===3&&!player.fall&&!player.wreck)return this.firstPerson(player,dt,aspect)
    if(player.flight?.mode==='loop'||player.fall?.loop)return loopCamera(this,player,dt,aspect,specs[player.type])
    if(player.demo||player.flight?.mode==='ramp'){
      this.fromRamp=!!player.demo?.entry
      return showCamera(this,player,dt,aspect)
    }
    if(this.fromRamp){this.fromRamp=false;this.snap(player)}
    if(this.dragTime===Infinity&&Math.abs(player.speed)>.4)this.dragTime=0
    this.dragTime-=dt
    const speed=Math.abs(player.speed),bus=(player.type==='bus'||isAircraft(player.type))&&!player.walking
    if(this.dragTime<=0&&(!player.walking||player.mount)){
      const heading=player.heading+(motion?motion.slip*.72+motion.bend*.065:0)
      const followRate=(speed>3?4.5:3.7)-(motion?Math.abs(motion.slip)*1.4:0)
      this.yaw=lerpAngle(this.yaw,heading,1-Math.exp(-dt*followRate))
      this.up=damp(this.up,0,4,dt)
    }
    if(player.flight){
      this.followY=player.y
      return flyingCamera(this,player,dt,aspect)
    }
    const mode=this.mode,hood=mode===2&&!player.walking&&!player.fall&&!player.wreck
    const yaw=this.yaw+(this.rear?Math.PI:0)
    const fx=this.fx=Math.sin(yaw),fz=this.fz=-Math.cos(yaw),x=player.x,z=player.z
    const heightAt=(a,b)=>player.roof||player.fall?player.y:this.w.height(a,b)+(this.w.viaducts?.surface(a,b,player.lift,yaw)||0)
    this.followY=damp(this.followY,player.y,16,dt)
    const portrait=Math.max(0,1.19-aspect)
    if(hood){
      const d=specs[player.type].length*.5-.61
      const xx=x+fx*d,zz=z+fz*d,yy=heightAt(xx,zz)+(hoodHeight[player.type]||1.55)
      this.eye=[xx,yy,zz]
      this.target=[xx+fx*14,heightAt(xx+fx*14,zz+fz*14)+1.08-this.up*8,zz+fz*14]
      this.fov=1.13+portrait*.27
      return
    }
    const walk=player.walking,tank=!walk&&player.type==='tank',jet=!walk&&player.type==='fighter'
    const saddle=saddleHeight(player.mount)
    // Frame the occupied cockpit at low speed. Ease back to the usual road
    // view as speed builds, keeping the steering axis centred throughout.
    const close=!walk&&mode===0&&isConvertible(player.type)&&!player.fall&&!player.wreck
      ?1-smooth(2,20,speed):0
    const closed=close*(player.canopy||0)
    let d=walk?(mode===1?5.5:3.85):jet?(mode===1?29:21):bus?14.2:mode===1?10.5:6.9
    if(saddle)d+=1.15
    if(close)d=mix(d,6.2+(specs[player.type].length-4.8)*.62,close)
    if(!walk&&(tank||player.type==='apc'))d+=tank?3.6:2.8
    if(motion)d+=motion.cruise*1.24+motion.load*.38
    d*=1+portrait*.39
    // Clear the turret in the default view so the muzzle and impact stay visible.
    const lookDist=(walk?3.34:bus||tank?7.6:5.8-4.15*close+1.55*closed)+(motion?motion.cruise*1.65:0)
    const high=walk?(mode===1?3.8:2.22):jet?(mode===1?14:8):bus||tank?(mode===1?8.16:5.38):mode===1?5.75:2.96-.44*close-.61*closed
    const focus=walk?(saddle?saddle+.57:1.22)+(player.jump||0)*.66:bus||tank?1.93:1.05
    let height=high+d*Math.sin(this.up)+(saddle?saddle*.68+.25+(player.jump||0)*.47:0)
    if(motion)height+=motion.cruise*.22-motion.load*.12
    d*=Math.cos(this.up)
    // A high chase camera (especially the bus camera) must pass under the girders.
    if(height>4.7&&player.lift<1){
      for(let i=0;i<=Math.ceil(d);i+=1){
        const a=x-fx*Math.min(i,d),b=z-fz*Math.min(i,d)
        const deck=this.w.viaducts?.nearestDeck(a,b,.7,null,-1)
        if(deck?.s.bridge)height=Math.min(height,this.w.height(a,b)+deck.lift-this.followY-2.45)
      }
    }
    let available=d
    for(let i=.65;i<d+.56;i+=.56){
      const t=Math.min(i,d),a=x-fx*t,b=z-fz*t,h=this.followY+mix(focus,height,t/d)
      // A ramp beside the player has a solid retaining wall. Pull the camera
      // forward before it enters that wall, leaving open underpasses alone.
      const deck=this.w.viaducts?.nearestDeck(a,b,.55,null,-1)
      if((deck&&!deck.s.bridge&&this.w.height(a,b)+deck.lift+.42>h)||this.w.hitBuilding(a,b,.27,h)){
        available=Math.max(.7,t-.56);break
      }
    }
    this.camDist=available<this.camDist?available:damp(this.camDist,available,7.5,dt)
    const dx=x-fx*this.camDist,dz=z-fz*this.camDist
    const y=Math.max(this.followY+height,this.w.height(dx,dz)+.62)
    const faceSlope=clamp(heightAt(x+fx*lookDist,z+fz*lookDist)-player.y,-2.85,2.85)
    const look=Math.min(lookDist,this.camDist*1.27)
    const side=motion?motion.aim*Math.min(1.1,this.camDist*.18):0
    this.eye=[dx,y,dz]
    this.target=[x+fx*look-fz*side,this.followY+focus+faceSlope*.78-this.up*1.27,z+fz*look+fx*side]
    this.fov=(walk?.93:1.04-.105*close)+portrait*.25+(motion?motion.cruise*.12:0)
  }
  firstPerson(p,dt,aspect){
    const portrait=clamp(1.2-aspect,0,1)
    const rear=this.rear?Math.PI:0,bike=!p.walking&&p.type==='bike'
    let frame
    if(p.mount){
      this.dragTime-=dt
      if(this.dragTime<=0){
        this.headTurn=damp(this.headTurn,0,5.4,dt)
        this.up=damp(this.up,0,5.4,dt)
      }
      this.yaw=p.heading+this.headTurn
      const bob=p.jump||p.vy?0:Math.cos(p.phase*2)*p.stride*.025
      frame=pose(p.x,p.y+saddleHeight(p.mount)+.76+p.jump+bob,p.z,this.yaw+rear,-this.up-.12)
    }else if(p.walking){
      const bob=p.jump||p.vy?0:Math.sin(p.phase*2)*(p.stride||0)*.024
      frame=pose(p.x,p.y+1.63+p.jump+bob,p.z,this.yaw+rear,-this.up)
    }else{
      this.dragTime-=dt
      if(this.dragTime<=0){
        this.headTurn=damp(this.headTurn,0,5.4,dt)
        this.up=damp(this.up,0,5.4,dt)
      }
      this.yaw=p.heading+this.headTurn
      const [sx,sy,sz]=specialFleet[p.type]?.eye||driverEye(p.patrol?'police':p.type,specs[p.type])
      let base=vehicleFrame(this.w,p)
      if(p.type==='bike'&&!p.flight)base=multiply(base,pose(0,0,0,0,p.pitch,p.roll))
      const seat=this.seat=multiply(base,pose(sx,sy,sz))
      // Keep the centre-mounted speed display inside a narrow phone frame.
      const tablet=designFor(p.type)?.gauges==='tesla'
      const bias=tablet&&!rear?.156*clamp((.70-aspect)/.26,0,1)*(1-clamp(Math.abs(this.headTurn),0,1)):0
      frame=multiply(seat,pose(0,0,0,this.headTurn+rear+bias,-this.up-(bike&&!rear?.266:.122)))
    }
    this.eye=[frame[12],frame[13],frame[14]]
    this.target=this.eye.map((x,i)=>x-frame[8+i]*14)
    this.viewUp=[frame[4],frame[5],frame[6]]
    this.fx=-frame[8];this.fz=-frame[10]
    this.fov=(p.walking?1.08:bike?1.32:1.14)+portrait*.3
    this.followY=p.y
  }
}
