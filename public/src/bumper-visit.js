import {bumperNumber,bumperRide,court,radius,newBumper,steerBumper,stepBumpers} from './bumper.js'
import {clamp,wrap} from './math.js'

export function arenaFloor(w){
  let y=-Infinity
  for(let x=court.x-16;x<=court.x+16;x+=2)for(let z=court.z-11;z<=court.z+11;z+=2)y=Math.max(y,w.height(x,z))
  return {...court,y:y+.09}
}
function practice(cars,t){
  for(const c of cars.slice(1)){
    // Change rivals after each pass so the player isn't pinned by a pack.
    const rival=cars[(Math.floor(t/4.6)+c.slot)%2?0:1+c.slot%3]
    const x=rival.x+rival.vx*.23,z=rival.z+rival.vz*.23
    const steer=wrap(Math.atan2(x-c.x,c.z-z)-c.heading)
    steerBumper(c,Math.abs(steer)>1.3?.15:.71+.12*Math.sin(c.slot+t),steer*1.4,false)
  }
}
const valid=c=>typeof c?.id==='string'&&Number.isInteger(c.slot)&&c.slot>=0&&c.slot<bumperRide.slots&&
  [c.x,c.z,c.vx,c.vz,c.heading,c.drive,c.turn,c.spin,c.delay,c.hit,c.bounce,c.hits].every(Number.isFinite)&&
  Math.abs(c.x-court.x)<=court.halfWidth-radius+.01&&Math.abs(c.z-court.z)<=court.halfDepth-radius+.01

// The server advances the same motors as the local predictor. Only confirmed
// contacts play a sound and increase the HUD count in shared play.
export class BumperGame{
  constructor(g,slot,arena){
    this.g=g;this.arena=arena;this.slot=slot;this.t=0
    this.connect()
  }
  connect(){
    const {online,player}=this.g
    this.id=online.id||''
    this.started=false
    this.car={...newBumper(this.id?this.slot:0),outfit:player.outfit,id:this.id,life:player.life}
    this.cars=[this.car]
    if(!this.id)for(let i=1;i<=3;i++)this.cars.push({...newBumper(i,this.cars),outfit:i})
    this.seen=this.hits=this.flash=0;this.rival=''
    this.sync()
    online.lastChecked=-Infinity
  }
  receive(cars){
    const {online,player}=this.g
    if(!online.id||!Array.isArray(cars)||cars.length>bumperRide.slots||!cars.every(valid))return
    const me=cars.find(c=>c.id===online.id)
    if(!me||me.life!==player.life)return
    if(this.id!==online.id)this.connect()
    this.contacts(me,cars)
    for(const c of cars){
      const old=this.cars.find(o=>o.id===c.id&&o.life===c.life&&o.slot===c.slot)
      if(!old||Math.hypot(old.x-c.x,old.z-c.z)>2.5)continue
      // Correct small differences over a few frames. Keep the simulation
      // itself exact, with render-only offsets outside the rigid bodies.
      c.dx=old.x+(old.dx||0)-c.x;c.dz=old.z+(old.dz||0)-c.z
      c.dh=wrap(old.heading+(old.dh||0)-c.heading)
    }
    this.car=me;this.cars=cars
    this.sync()
  }
  contacts(c,cars){
    this.hits=c.hits
    if(c.bounce===this.seen)return
    this.seen=c.bounce
    const other=cars.find(k=>k.slot===c.last)
    if(other){
      this.rival=this.id?this.g.online.peers.get(other.id)?.name||'친구':'AI '+other.slot
      this.flash=.93
    }
    if(!this.g.paused&&!this.g.photo)this.g.sound.play(other?'bumper':'bump')
  }
  drive(dt,input){
    const g=this.g,p=g.player
    if(this.id!==(g.online.id||''))this.connect()
    const stopped=g.paused||g.photo
    const brake=stopped||input.footBrake||input.brake
    p.pedal=brake?0:input.forward;p.steer=stopped?0:input.turn;p.braking=!!brake
    if(stopped)return
    this.t+=dt;this.flash=Math.max(0,this.flash-dt)
    steerBumper(this.car,p.pedal,p.steer,brake)
    if(p.pedal||p.steer)this.started=true
    if(!this.id&&this.started)practice(this.cars,this.t)
    stepBumpers(this.cars,dt)
    if(!this.id)this.contacts(this.car,this.cars)
    const weight=Math.exp(-dt*16)
    for(const c of this.cars)if(c.dx!==undefined){c.dx*=weight;c.dz*=weight;c.dh*=weight}
    this.sync()
  }
  pose(c){
    return {x:c.x+(c.dx||0),z:c.z+(c.dz||0),heading:c.heading+(c.dh||0)}
  }
  sync(){
    const {player,world}=this.g,c=this.car
    const {x,z,heading}=this.pose(c),y=this.arena.y
    Object.assign(player,{x,y,z,heading,lift:y-world.height(x,z),fairSlot:c.slot,speed:Math.hypot(c.vx,c.vz)})
  }
  positionGuests(){
    for(const c of this.cars){
      const peer=this.g.online.peers.get(c.id)
      if(peer?.ready&&peer.life===c.life&&peer.fair===bumperNumber)Object.assign(peer,this.pose(c),{y:this.arena.y,fairSlot:c.slot})
    }
  }
  models(firstPerson){
    return this.cars.map(c=>({...this.pose(c),slot:c.slot,hit:c.hit,outfit:c.outfit,firstPerson:c===this.car&&firstPerson}))
  }
  camera(first,aspect,pan=0,tilt=0){
    const p=this.g.player,fx=Math.sin(p.heading+pan),fz=-Math.cos(p.heading+pan)
    const tight=clamp(1.18-aspect,0,.8)
    // Keep the camera inside the rim. Near the wall, raise the view and
    // shorten the look-ahead so even a backwards hit keeps the kart visible.
    const gap=(offset,axis,half)=>(half-.28+offset*Math.sign(axis))/Math.max(.0001,Math.abs(axis))
    const arm=4.02+1.40*tight
    const d=first?.21:Math.min(arm,gap(p.x-court.x,fx,court.halfWidth),gap(p.z-court.z,fz,court.halfDepth))
    const wall=1-d/arm
    const high=first?1.285:Math.max(1.5,2.88+.86*tight+wall*1.42-tilt*d*.67)
    const ahead=first?8:2.25*d/arm,focus=first?-.42+Math.tan(tilt)*8:.50+tilt*.48
    const jolt=this.car.hit*.066*Math.sin(this.t*49)
    const x=first?Math.sin(p.heading):fx,z=first?-Math.cos(p.heading):fz
    return {eye:[p.x-x*d,p.y+high+jolt,p.z-z*d],target:[p.x+fx*ahead,p.y+focus,p.z+fz*ahead],
      fx,fz,fov:(first?1.21:1.03+wall*.25)+tight*.29+Math.min(.075,p.speed*.008)}
  }
  caption(touch=false){
    if(this.flash>0)return '쾅! · '+this.rival
    if(this.id)return this.cars.length===1?'온라인 · 친구를 초대하세요':'온라인 · '+this.cars.length+'대 주행 중'
    return this.started?'연습 · AI 3대':touch?'조이스틱으로 출발 · AI 3대':'WASD 주행 · Space 제동 · AI 3대'
  }
}
