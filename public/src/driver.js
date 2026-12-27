import {specs,paints,vehicleNames} from './actors.js'
import {clamp,damp,distance,lerpAngle,len,mix,wrap} from './math.js'

export const SPAWN={x:1132.43,z:349.2,heading:.005}
const tuning={
  sport:[53,7.6,1.03],sedan:[47,5.8,1],compact:[39,5.1,1.08],
  suv:[44,5.5,.94],truck:[35,4.1,.9],bus:[27.8,3.25,.77]
}
const approach=(v,to,step)=>v+clamp(to-v,-step,step)
const coord=(v,d,offset=0)=>({
  x:v.x+Math.sin(v.heading)*d+Math.cos(v.heading)*offset,
  z:v.z-Math.cos(v.heading)*d+Math.sin(v.heading)*offset
})

export function collisions(a,b,margin=0) {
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
    this.boost=1;this.odometer=0;this.steer=0;this.wheel=0
    this.phase=0;this.type='sport';this.color=paints[0]
    this.route='220';this.destination='주도리';this.speed=0
    this.teleport(SPAWN)
  }
  teleport(p){
    this.walking=false;this.car=null
    this.x=p.x;this.z=p.z;this.heading=p.heading??0
    this.speed=0;this.lateral=0;this.steer=0;this.jump=0;this.boosting=false
    this.roll=0;this.pitch=0;this.skid=0;this.throttle=0;this.braking=false
    this.y=this.w.height(this.x,this.z)
    this.lastSafe={x:this.x,z:this.z,heading:this.heading}
    this.traffic?.reset(this)
  }
  /** @param {{x:number,z:number}} [target] */
  relocate(target=this,heading=this.heading,travel=false){
    // A small access road can be the only approach to a rural destination.
    // For recovery we prefer a wider road where a bus can turn around.
    const bus=this.type==='bus'
    for(const kind of bus?(travel?[1,2]:[2,1]):[1]){
      const q=this.w.navPoint(target.x,target.z,1200,kind)
      if(!q)continue
      const {s}=q
      const angle=s.angle+(!s.one&&Math.cos(s.angle-heading)<0?Math.PI:0)
      const lane=s.one?0:Math.min(2.05,s.width*.25,Math.max(0,s.width*.5-specs[this.type].width*.5-.15))
      for(const d of [lane,0,-lane]){
        const p=coord({x:q.x,z:q.z,heading:angle},0,d)
        if(!this.hitAt(p.x,p.z,angle)){
          this.teleport({...p,heading:angle})
          return true
        }
      }
    }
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
    this.color=color;this.type=type
    this.relocate(source,source.heading)
    this.emit('change',vehicleNames[type]+' 탑승')
  }
  nearCar(){
    if(!this.walking)return null
    const list=[this.car,...(this.traffic?.parked||[])]
    return list.filter(v=>v&&distance(this,v)<specs[v.type].length/2+2.25)
      .sort((a,b)=>distance(this,a)-distance(this,b))[0]||null
  }
  interact(){
    if(this.walking){
      const target=this.nearCar()
      if(!target){
        this.emit('hint','차량 가까이에서 탑승할 수 있습니다')
        return
      }
      const swapped=target!==this.car
      if(swapped){
        const i=this.traffic.parked.indexOf(target)
        if(i>=0)this.traffic.parked[i]=this.car
      }
      this.type=target.type;this.color=target.color
      this.heading=target.heading;this.x=target.x;this.z=target.z
      this.walking=false;this.jump=0;this.speed=0;this.lateral=0
      this.y=this.w.height(this.x,this.z)
      this.car=null;this.emit('door',vehicleNames[this.type]+' 탑승')
      return
    }
    if(Math.abs(this.speed)>3){this.emit('hint','속도를 10 km/h 이하로 줄여 주세요');return}
    const sign=this.type==='bus'?1:-1
    for(const side of [sign,-sign]){
      for(const d of [0,1,-1]){
        const p=coord(this,d,(specs[this.type].width/2+.88)*side)
        if(this.w.blocked(p.x,p.z,.4))continue
        this.car={x:this.x,z:this.z,type:this.type,color:this.color,heading:this.heading,route:this.route,
          destination:this.destination,wheel:this.wheel,speed:0}
        this.x=p.x;this.z=p.z;this.speed=0;this.lateral=0;this.walking=true
        this.jump=0;this.vy=0;this.boosting=false;this.skid=0;this.throttle=0
        this.y=this.w.height(this.x,this.z)
        this.emit('door','도보 탐색')
        return
      }
    }
    this.emit('hint','하차할 공간이 부족합니다')
  }
  leap(){
    if(this.walking&&!this.jump&&!this.vy){this.vy=5.2;this.emit('jump')}
  }
  update(input,dt,yaw,wet=0) {
    this.cooldown-=dt
    const oldX=this.x,oldZ=this.z
    if(this.walking)this.walk(input,dt,yaw)
    else this.drive(input,dt,wet)
    this.odometer+=len(this.x-oldX,this.z-oldZ)
    this.y=this.w.height(this.x,this.z)
  }
  walk(input,dt,yaw) {
    const x=input.turn,z=input.forward,len2=Math.min(1,Math.hypot(x,z))
    this.speed=damp(this.speed,len2*(input.sprint?6.1:2.25),14,dt)
    if(len2>.01)this.heading=lerpAngle(this.heading,yaw+Math.atan2(x,z),1-Math.exp(-19*dt))
    const p=coord(this,this.speed*dt),car=this.car
    const can=(x,z)=>{
      if(this.w.blocked(x,z,.28))return false
      const dx=x-car.x,dz=z-car.z,c=Math.cos(car.heading),s=Math.sin(car.heading)
      return Math.abs(dx*c+dz*s)>specs[car.type].width/2+.2||Math.abs(dx*s-dz*c)>specs[car.type].length/2+.2
    }
    if(can(p.x,this.z))this.x=p.x
    if(can(this.x,p.z))this.z=p.z
    this.stride=clamp(this.speed/5,0,1)
    this.phase=(this.phase+this.speed*dt*(this.speed>3.5?2.63:4.12))%(Math.PI*2)
    this.jump+=this.vy*dt
    this.vy-=13.8*dt
    if(this.jump<=0){this.jump=0;this.vy=0}
  }
  hitAt(x,z,angle){
    const spec=specs[this.type]
    const r=spec.width*.44,step=(spec.length*.5-r)/(this.type==='bus'?3:1)
    const fx=Math.sin(angle)*step,fz=-Math.cos(angle)*step,k=this.type==='bus'?3:1
    for(let i=-k;i<=k;i++){
      const block=this.w.blocked(x+i*fx,z+i*fz,r)
      if(block)return block
    }
    return ''
  }
  drive(input,dt,wet){
    const [limit,accel,grip]=tuning[this.type]
    const v=Math.abs(this.speed)
    const near=this.w.nearest(this.x,this.z,15,s=>s.kind>0)
    const offroad=!near||near.d>near.s.width/2+.68
    const cap=offroad?Math.min(12,limit*.37):limit
    const target=input.forward
    this.throttle=Math.abs(target)
    this.braking=input.brake||this.speed*target<-.08
    this.steer=damp(this.steer,input.turn,Math.abs(input.turn)>.04?8.1:11.5,dt)
    this.boosting=input.sprint&&target>.2&&this.speed>2&&this.boost>.018&&!offroad&&this.type!=='bus'
    this.boost=clamp(this.boost+dt*(this.boosting?-.235:input.sprint?0:.078),0,1)
    if(input.brake)this.speed=approach(this.speed,0,dt*(this.type==='bus'?8.7:12.6))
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
    this.heading+=yaw*dt
    const slip=Math.abs(yaw)*v
    this.skid=clamp((slip-13+wet*4)/20+(input.brake?v/18:0),0,1)
    this.lateral=damp(this.lateral,-yaw*this.speed*(.065+this.skid*.16+wet*.045),input.brake?3.6:7.9,dt)
    this.roll=damp(this.roll,clamp(yaw*this.speed*.0024,-.072,.072),6,dt)
    this.pitch=damp(this.pitch,this.braking?-.027:(target>0?.009:0),7,dt)
    this.wheel=(this.wheel+this.speed*dt/specs[this.type].radius)%(Math.PI*2)
    const p=coord(this,this.speed*dt,this.lateral*dt)
    let block=this.hitAt(p.x,p.z,this.heading)
    let other=null
    if(!block&&this.traffic) {
      const next={...p,type:this.type,heading:this.heading}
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
      const impact=Math.abs(this.speed)
      this.heading=old;this.lateral=0
      this.speed=impact>4?-Math.sign(this.speed)*Math.min(3.1,impact*.23):0
      if(other&&other.path){other.speed=0;other.hold=.85;other.braking=true}
      if(this.cooldown<=0){
        this.cooldown=1.2
        if(block==='boundary')this.emit('blocked','화순읍 경계입니다')
        else if(block==='water')this.emit('blocked','물가입니다. 다리를 이용하세요')
        else if(impact>2)this.emit('impact')
      }
    } else {
      this.x=p.x;this.z=p.z
      if(!offroad&&near.d<near.s.width/2&&this.speed>2)
        this.lastSafe={x:this.x,z:this.z,heading:this.heading}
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
    this.dragTime-=dt
    const speed=Math.abs(player.speed),bus=player.type==='bus'&&!player.walking
    if(this.dragTime<=0&&!player.walking){
      this.yaw=lerpAngle(this.yaw,player.heading,1-Math.exp(-dt*(speed>3?4.5:3.7)))
      this.up=damp(this.up,0,4,dt)
    }
    const mode=this.mode,hood=mode===2&&!player.walking
    const yaw=this.yaw+(this.rear?Math.PI:0)
    const fx=this.fx=Math.sin(yaw),fz=this.fz=-Math.cos(yaw),x=player.x,z=player.z
    this.followY=damp(this.followY,player.y,16,dt)
    const portrait=Math.max(0,1.19-aspect)
    if(hood){
      const d=specs[player.type].length*.5-.61
      const xx=x+fx*d,zz=z+fz*d,yy=this.w.height(xx,zz)+(bus?3.43:player.type==='truck'?2.16:1.55)
      this.eye=[xx,yy,zz]
      this.target=[xx+fx*14,this.w.height(xx+fx*14,zz+fz*14)+1.08-this.up*8,zz+fz*14]
      this.fov=1.13+portrait*.27+speed*.002
      return
    }
    const walk=player.walking
    let d=walk?(mode===1?5.5:3.85):bus?14.2:mode===1?10.5:6.9
    d*=this.zoom*(1+portrait*.39)
    const lookDist=walk?3.34:bus?7.6:5.8
    const high=walk?(mode===1?3.8:2.22):bus?(mode===1?8.16:5.38):mode===1?5.75:2.96
    const focus=walk?1.22+(player.jump||0)*.66:bus?1.93:1.05
    const height=high+d*Math.sin(this.up)
    d*=Math.cos(this.up)
    let available=d
    for(let i=.65;i<d;i+=.56){
      const h=this.followY+mix(focus,height,i/d)
      if(this.w.hitBuilding(x-fx*i,z-fz*i,.27,h)){available=Math.max(.7,i-.55);break}
    }
    this.camDist=available<this.camDist?available:damp(this.camDist,available,7.5,dt)
    const dx=x-fx*this.camDist,dz=z-fz*this.camDist
    const y=Math.max(this.followY+height,this.w.height(dx,dz)+.62)
    const faceSlope=clamp(this.w.height(x+fx*lookDist,z+fz*lookDist)-player.y,-2.85,2.85)
    const look=Math.min(lookDist,this.camDist*1.27)
    this.eye=[dx,y,dz]
    this.target=[x+fx*look,this.followY+focus+faceSlope*.78-this.up*1.27,z+fz*look]
    this.fov=(walk?.93:1.0)+portrait*.25+Math.min(.115,speed*.00245)+(player.boosting?.05:0)
  }
}
