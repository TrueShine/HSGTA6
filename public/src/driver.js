import {nearestVehicle,boardVehicle} from './boarding.js'
import {placePedestrian} from './terrain.js'
import {strikeVehicle,strikeWall,tickImpacts} from './impact.js'
import {specs,paints,vehicleNames,rollWheels} from './actors.js'
import {vehicleField,flatbed} from './fleet.js'
import {clamp,damp,distance,lerpAngle,len,mix,wrap} from './math.js'

export const SPAWN={x:1132.43,z:349.2,heading:.005}
const tuning={
  ...vehicleField('tuning'),
  sport:[53,7.6,1.03],sedan:[47,5.8,1],compact:[39,5.1,1.08],
  x5:[58,7.9,.99],rexton:[42,4.75,.86],sportage:[47,5.7,.96],
  countryman:[59,8.5,1.1],morning:[39,5.3,1.08],
  suv:[44,5.5,.94],truck:[35,4.1,.9],bus:[27.8,3.25,.77]
}
const hoodHeight={bus:3.43,truck:2.16,rexton:1.94,x5:1.84,suv:1.8,sportage:1.75,countryman:1.66,...vehicleField('hood')}
const approach=(v,to,step)=>v+clamp(to-v,-step,step)
const coord=(v,d,offset=0)=>({
  x:v.x+Math.sin(v.heading)*d+Math.cos(v.heading)*offset,
  z:v.z-Math.cos(v.heading)*d+Math.sin(v.heading)*offset
})

export function collisions(a,b,margin=0) {
  if(Math.abs((a.lift||0)-(b.lift||0))>2.6)return false
  const sa=specs[a.type],sb=specs[b.type]
  const dx=b.x-a.x,dz=b.z-a.z
  if(Math.abs(dx)>12||Math.abs(dz)>12)return false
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
    this.boost=1;this.odometer=0;this.steer=0;this.wheel=0;this.rearWheel=0
    this.pursuit=null;this.damage=[];this.shock=0;this.spin=0;this.shower=null
    this.phase=0;this.type='sport';this.color=paints[0];this.registration=undefined
    this.route='220';this.destination='주도리';this.speed=0
    this.teleport(SPAWN)
  }
  teleport(p){
    this.walking=false;this.car=null;this.spin=0;this.shock=0;this.shower=null
    this.x=p.x;this.z=p.z;this.heading=p.heading??0
    this.speed=0;this.lateral=0;this.steer=0;this.jump=0;this.boosting=false
    this.roll=0;this.pitch=0;this.skid=0;this.throttle=0;this.braking=false
    this.lift=p.lift??this.w.viaducts?.surface(this.x,this.z,-1,this.heading,p.roadIndex)??0
    this.y=this.w.height(this.x,this.z)+this.lift
    this.lastSafe={x:this.x,z:this.z,heading:this.heading,lift:this.lift}
    this.traffic?.reset(this)
  }
  roadSpot(target,heading=this.heading,travel=false){
    // A small access road can be the only approach to a rural destination.
    // For recovery we prefer a wider road where a bus can turn around.
    const bus=this.type==='bus'
    for(const kind of bus?(travel?[1,2]:[2,1]):[1]){
      const q=this.w.roadFor(target,1200,kind)
      if(!q)continue
      const {s}=q
      const angle=s.angle+(!s.one&&Math.cos(s.angle-heading)<0?Math.PI:0)
      const lane=s.one?(s.lanes%2?0:s.width/(2*s.lanes)):Math.min(2.05,s.width*.25,Math.max(0,s.width*.5-specs[this.type].width*.5-.15))
      const occupied=[...(this.traffic?.buses||[]),...(this.traffic?.userParked||[]),...(this.traffic?.forecourt||[])]
      const direction=Math.cos(s.angle-angle)>0?1:-1
      // A bus can clear the wall at a short dead end by moving slightly into its lane.
      for(const offset of [0,1.5,-1.5,6,-6,12,-12,18,-18,27,-27]){
        if(q.t*s.d+offset*direction<-.01||q.t*s.d+offset*direction>s.d+.01)continue
        for(const d of [lane,0]){
          const p=coord({x:q.x,z:q.z,heading:angle},offset,d)
          const lift=this.w.viaducts?.surface(p.x,p.z,-1,angle,s.index)||0
          if(this.hitAt(p.x,p.z,angle,lift))continue
          const car={...p,heading:angle,type:this.type,lift}
          if(occupied.some(v=>collisions(car,v,.55)))continue
          return {...p,heading:angle,lift}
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
    if(this.walking&&this.car)this.teleport(this.car)
    else this.relocate(this.lastSafe||this)
    this.emit('reset','도로로 복귀했습니다')
  }
  change(type,color=this.color){
    if(!specs[type])return
    const source=this.walking?this.car:this
    if(this.type!==type)this.registration=undefined
    this.color=color;this.type=type;this.damage=[]
    this.relocate(source,source.heading)
    this.emit('change',vehicleNames[type]+' 탑승')
  }
  repair(){
    this.damage=[]
    if(this.car)this.car.damage=[]
    this.emit('repair','차체 수리 완료')
  }
  nearCar(){return nearestVehicle(this)}
  canStand(x,z){
    if(this.w.viaducts?.collision(x,z,.28,this.lift)||this.w.blocked(x,z,.28,this.lift))return false
    const inside=car=>{
      if(Math.abs((car.lift||0)-this.lift)>2.6)return false
      const dx=x-car.x,dz=z-car.z
      if(Math.abs(dx)>7||Math.abs(dz)>7)return false
      const c=Math.cos(car.heading),s=Math.sin(car.heading),spec=specs[car.type]
      return Math.abs(dx*c+dz*s)<spec.width/2+.2&&Math.abs(dx*s-dz*c)<spec.length/2+.2
    }
    return !(this.car&&inside(this.car)||this.traffic?.near?.some(inside)||this.traffic?.parked?.some(inside))
  }
  interact(){
    if(this.walking){
      const target=this.nearCar()
      const other=target&&target!==this.car&&!this.traffic?.userParked?.includes(target)
      if(!target||!boardVehicle(this,target)){
        this.emit('hint','정차한 차량의 문 가까이 다가가세요')
        return
      }
      this.spin=0;this.shock=0
      if(other)this.pursuit?.report('take')
      const added=other&&this.traffic?.finds?.collect(target)
      this.emit('door',vehicleNames[this.type]+(added?' · 희귀 차량으로 차고에 등록했습니다':' 탑승'))
      return
    }
    if(Math.abs(this.speed)>3){this.emit('hint','속도를 10 km/h 이하로 줄여 주세요');return}
    const sign=this.type==='bus'?1:-1
    const exit=flatbed(this.type)?specs[this.type].axleFront:0
    for(const side of [sign,-sign]){
      for(const d of [0,1,-1]){
        const p=coord(this,exit+d,(specs[this.type].width/2+.88)*side)
        if(!this.canStand(p.x,p.z))continue
        this.car={x:this.x,z:this.z,lift:this.lift,type:this.type,color:this.color,heading:this.heading,route:this.route,registration:this.registration,
          destination:this.destination,wheel:this.wheel,rearWheel:this.rearWheel,steer:this.steer,boost:this.boost,damage:this.damage.slice(),speed:0}
        this.x=p.x;this.z=p.z;this.speed=0;this.lateral=0;this.walking=true
        this.jump=0;this.vy=0;this.boosting=false;this.skid=0;this.throttle=0
        this.setHeight()
        this.emit('door','도보 탐색')
        return
      }
    }
    this.emit('hint','하차할 공간이 부족합니다')
  }
  leap(){
    if(this.walking&&!this.jump&&!this.vy){this.vy=5.2;this.emit('jump')}
  }
  setHeight(){
    if(this.walking){placePedestrian(this.w,this);return}
    this.lift=this.w.viaducts?.surface(this.x,this.z,this.lift,this.heading)||0
    this.y=this.w.height(this.x,this.z)+this.lift
  }
  update(input,dt,yaw,wet=0) {
    this.cooldown-=dt
    tickImpacts(this,dt,collisions)
    const oldX=this.x,oldZ=this.z
    if(this.walking)this.walk(input,dt,yaw)
    else this.drive(input,dt,wet)
    this.odometer+=len(this.x-oldX,this.z-oldZ)
    this.setHeight()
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
    const r=spec.width*.44,step=(spec.length*.5-r)/(this.type==='bus'?3:1)
    const fx=Math.sin(angle)*step,fz=-Math.cos(angle)*step,k=this.type==='bus'?3:1
    for(let i=-k;i<=k;i++){
      if(this.w.viaducts?.collision(x+i*fx,z+i*fz,r,lift))return 'building'
      const block=this.w.blocked(x+i*fx,z+i*fz,r,lift)
      if(block)return block
    }
    return ''
  }
  drive(input,dt,wet){
    const [limit,accel,grip]=tuning[this.type]
    const v=Math.abs(this.speed)
    const near=this.w.streetAt(this,15)
    const offroad=!near||near.d>near.s.width/2+.68
    const cap=offroad?Math.min(12,limit*.37):limit
    const target=input.footBrake?0:input.forward
    this.throttle=Math.abs(target)
    this.braking=input.footBrake||input.brake||this.speed*target<-.08
    this.steer=damp(this.steer,input.turn,Math.abs(input.turn)>.04?8.1:11.5,dt)
    this.boosting=input.sprint&&target>.2&&this.speed>2&&this.boost>.018&&!offroad&&this.type!=='bus'
    this.boost=clamp(this.boost+dt*(this.boosting?-.235:input.sprint?0:.078),0,1)
    if(input.footBrake)this.speed=approach(this.speed,0,dt*13.3)
    else if(input.brake)this.speed=approach(this.speed,0,dt*(this.type==='bus'?8.7:12.6))
    else if(target){
      const drag=1-Math.min(.92,v/limit)*.76
      const rate=this.braking?13.3:(target<0?4.5:accel*drag)*(this.boosting?1.85:1)
      this.speed=approach(this.speed,target>0?Math.max(cap,v>cap?v-.3:0): -Math.min(10,cap),rate*Math.abs(target)*dt)
    }else this.speed=approach(this.speed,0,(1.15+v*.024+v*v*.0015)*dt)
    if(v>cap)this.speed=approach(this.speed,Math.sign(this.speed)*cap,dt*12)
    if(offroad)this.speed*=1-dt*.35
    const old=this.heading
    const steerAngle=this.steer*(.58/(1+v*.058))*(input.brake?1.52:1)
    const wheelbase=specs[this.type].axleRear+specs[this.type].axleFront
    const yaw=clamp(this.speed/wheelbase*Math.tan(steerAngle),-1.57,1.57)*grip
    this.heading+=(yaw+this.spin)*dt
    this.spin*=Math.exp(-dt*2.95)
    const slip=Math.abs(yaw)*v
    this.skid=clamp((slip-13+wet*4)/20+(input.brake?v/18:0),0,1)
    this.lateral=damp(this.lateral,-yaw*this.speed*(.065+this.skid*.16+wet*.045),this.shock>.09?2.9:input.brake?3.6:7.9,dt)
    this.roll=damp(this.roll,clamp(yaw*this.speed*.0024+this.spin*.065,-.17,.17),8,dt)
    this.pitch=damp(this.pitch,this.braking?-.027:(target>0?.009:0),7,dt)
    rollWheels(this,this.speed*dt)
    const p=coord(this,this.speed*dt,this.lateral*dt)
    let block=this.hitAt(p.x,p.z,this.heading)
    let other=null
    if(!block&&this.traffic) {
      const next={...p,type:this.type,heading:this.heading,lift:this.lift}
      for(const group of [this.traffic.near,this.traffic.parked]){
        for(const v of group) {
          if(!collisions(next,v,-.13))continue
          if(distance(next,v)>distance(this,v)&&collisions(this,v,-.13))continue
          block='traffic';other=v;break
        }
        if(other)break
      }
    }
    if(block) {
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
      this.x=p.x;this.z=p.z
      if(!offroad&&near.d<near.s.width/2&&this.speed>2)
        this.lastSafe={x:this.x,z:this.z,heading:this.heading,lift:this.lift}
    }
  }
}

export class Camera {
  constructor(w,player){
    this.w=w;this.mode=0;this.rear=false;this.zoom=1;this.dragTime=0
    this.snap(player)
  }
  snap(player){
    this.yaw=player.heading;this.angle=0;this.up=0;this.dragTime=0
    this.followY=player.y;this.camDist=6.6
    this.eye=[0,0,0];this.target=[0,0,0]
  }
  drag(dx,dy,walking){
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
  follow(player,dt,aspect){
    if(this.dragTime===Infinity&&Math.abs(player.speed)>.4)this.dragTime=0
    this.dragTime-=dt
    const speed=Math.abs(player.speed),bus=player.type==='bus'&&!player.walking
    if(this.dragTime<=0&&!player.walking){
      this.yaw=lerpAngle(this.yaw,player.heading,1-Math.exp(-dt*(speed>3?4.5:3.7)))
      this.up=damp(this.up,0,4,dt)
    }
    const mode=this.mode,hood=mode===2&&!player.walking
    const yaw=this.yaw+(this.rear?Math.PI:0)
    const fx=this.fx=Math.sin(yaw),fz=this.fz=-Math.cos(yaw),x=player.x,z=player.z
    const heightAt=(a,b)=>this.w.height(a,b)+(this.w.viaducts?.surface(a,b,player.lift,yaw)||0)
    this.followY=damp(this.followY,player.y,16,dt)
    const portrait=Math.max(0,1.19-aspect)
    if(hood){
      const d=specs[player.type].length*.5-.61
      const xx=x+fx*d,zz=z+fz*d,yy=heightAt(xx,zz)+(hoodHeight[player.type]||1.55)
      this.eye=[xx,yy,zz]
      this.target=[xx+fx*14,heightAt(xx+fx*14,zz+fz*14)+1.08-this.up*8,zz+fz*14]
      this.fov=1.13+portrait*.27+speed*.002
      return
    }
    const walk=player.walking
    let d=walk?(mode===1?5.5:3.85):bus?14.2:mode===1?10.5:6.9
    d*=this.zoom*(1+portrait*.39)
    const lookDist=walk?3.34:bus?7.6:5.8
    const high=walk?(mode===1?3.8:2.22):bus?(mode===1?8.16:5.38):mode===1?5.75:2.96
    const focus=walk?1.22+(player.jump||0)*.66:bus?1.93:1.05
    let height=high+d*Math.sin(this.up)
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
    for(let i=.65;i<d;i+=.56){
      const h=this.followY+mix(focus,height,i/d)
      if(this.w.hitBuilding(x-fx*i,z-fz*i,.27,h)){available=Math.max(.7,i-.55);break}
    }
    this.camDist=available<this.camDist?available:damp(this.camDist,available,7.5,dt)
    const dx=x-fx*this.camDist,dz=z-fz*this.camDist
    const y=Math.max(this.followY+height,this.w.height(dx,dz)+.62)
    const faceSlope=clamp(heightAt(x+fx*lookDist,z+fz*lookDist)-player.y,-2.85,2.85)
    const look=Math.min(lookDist,this.camDist*1.27)
    this.eye=[dx,y,dz]
    this.target=[x+fx*look,this.followY+focus+faceSlope*.78-this.up*1.27,z+fz*look]
    this.fov=(walk?.93:1.0)+portrait*.25+Math.min(.115,speed*.00245)+(player.boosting?.05:0)
  }
}
