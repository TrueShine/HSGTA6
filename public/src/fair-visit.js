import {fairRides,fairBoardSlot,fairCamera,fairSeat,onFair} from './fair.js'
import {dragonCamera,dragonDistance,dragonRide,dragonSeat,trackAt} from './dragon.js'
import {distance,clamp} from './math.js'

const el=id=>document.getElementById(id)
const text=(id,value)=>{const e=el(id);if(e.textContent!==value)e.textContent=value}
export const attractions=[...fairRides,dragonRide]
const shortcuts=['kickflip','ramp','launch','loop']
const visitArea=(p,pad=0)=>onFair(p.x,p.z,pad)
const boardSlot=(w,ride,time,used)=>ride===dragonRide?
  Array.from({length:ride.slots},(_,i)=>i).find(i=>!used.includes(i))??-1:fairBoardSlot(w,ride,time,used)
const permitted=['room','mic','weather','sound','quality','photo','capture','fullscreen','pause','resume','camera']

// All clients animate the same wheel, even when a visitor arrives mid-cycle.
// A fair ticket temporarily replaces the pedestrian pose, never their parked car.
export class FairVisit{
  constructor(game){
    this.g=game
    this.active=null
    this.time=Date.now()/1000
    this.guests=[]
    this.pan=0;this.tilt=0
  }
  available(){
    const {player:p,journey:j,games,rides}=this.g
    return !p.riding&&!p.passenger&&!rides.pending&&!p.flight&&!p.demo&&!p.fall&&!p.wreck&&!p.roof&&
      !games.mode&&!j.active&&!j.target&&Math.abs(p.lift)<1.5&&visitArea(p)&&Math.abs(p.speed)<3
  }
  action(key){
    const g=this.g
    if(this.active){
      if(g.photo&&key!=='camera')return !['photo','pause','weather','capture'].includes(key)
      if(!g.paused&&key==='camera'){
        this.active.firstPerson=!this.active.firstPerson
        this.pan=this.tilt=0
        g.cam.mode=this.active.firstPerson?3:0
        text('fairView',this.active.firstPerson?'바깥 시점':'1인칭')
        return true
      }
      if(key==='leaveFair'||!g.paused&&key==='interact'){
        if(g.ui.tab)g.ui.close()
        this.exit()
        return true
      }
      if(!permitted.includes(key))return true
    }
    if(!g.paused&&!g.photo&&this.available()){
      const index=shortcuts.indexOf(key)
      const ride=index>=0?attractions[index]:attractions.find(r=>key==='ride-'+r.id)
      if(ride){this.board(ride);return true}
      if(key==='fairCar'){this.returnToCar();return true}
    }
    return false
  }
  returnToCar(){
    const g=this.g,p=g.player
    if(!p.walking||!p.car||!visitArea(p.car,8))return
    const parked=p.car
    p.teleport(parked)
    Object.assign(p,parked)
    p.setHeight()
    g.input.clear();g.cam.mode=0;g.cam.snap(p);g.warp=true
    g.ui.updateControls();g.sound.play('door')
  }
  board(ride){
    if(!this.available())return
    const g=this.g,p=g.player
    if(p.jump||p.impact||p.car?.wreck)return
    const number=attractions.indexOf(ride)+1
    if(!number)return
    const occupied=[...g.online.peers.values()].filter(v=>v.fair===number).map(v=>v.fairSlot)
    const slot=boardSlot(g.world,ride,this.time,occupied)
    if(slot<0){g.ui.toast('좌석이 모두 찼어요');return}
    if(!p.walking)p.interact()
    if(!p.walking||!p.car)return
    g.input.clear();g.patrol.reset()
    const firstPerson=ride===dragonRide
    const start=firstPerson?this.departure(this.time):this.time
    if(firstPerson)this.start=start
    this.active={id:ride.id,ride,slot,outfit:p.outfit,firstPerson,time:this.time,start}
    p.fair=number;p.fairSlot=slot;p.fairStart=firstPerson?Math.round(start*1000):0
    this.pan=this.tilt=0
    p.life=(p.life+1)%65536
    p.stride=p.strike=p.speed=p.lateral=p.throttle=p.vy=p.jump=0
    g.cam.mode=firstPerson?3:0;g.warp=true
    this.seat(p,ride,slot)
    g.sound.play('waypoint')
    text('fairName',ride.name);text('fairView',firstPerson?'바깥 시점':'1인칭')
    el('toast').classList.remove('visible')
    this.panel()
  }
  departure(time){
    let start=this.active?.ride===dragonRide?this.active.start:time
    // Board the train already on the circuit. Simultaneous arrivals agree on
    // the earliest valid departure and the lowest id keeps the shared seat.
    for(const guest of this.guests)if(guest.id==='dragon'&&guest.start>time-dragonRide.duration&&guest.start<start)start=guest.start
    return start
  }
  seat(p,ride,slot){
    const {x,y,z,heading}=ride===dragonRide?dragonSeat(dragonDistance(this.time-this.start),slot):fairSeat(this.g.world,ride,this.time,slot)
    Object.assign(p,{x,y,z,heading,lift:y-this.g.world.height(x,z)})
  }
  update(time){
    const g=this.g,p=g.player,a=this.active
    this.time=time
    this.guests.length=0
    if(g.online.id)for(const other of g.online.peers.values()){
      const ride=attractions[other.fair-1]
      if(!other.ready||!ride||!other.walking||!(other.fairSlot<ride.slots))continue
      this.guests.push({id:ride.id,slot:other.fairSlot,outfit:other.outfit,time,playerId:other.id,start:other.fairStart/1000})
    }
    this.start=this.departure(time)
    if(a?.ride===dragonRide){a.start=this.start;p.fairStart=Math.round(a.start*1000)}
    if(!a)return
    // Resolve two simultaneous boardings consistently, without another room round trip.
    if(this.guests.some(v=>v.id===a.id&&v.slot===a.slot&&v.playerId<g.online.id)){
      const taken=this.guests.filter(v=>v.id===a.id).map(v=>v.slot)
      const slot=boardSlot(g.world,a.ride,time,taken)
      if(slot>=0)p.fairSlot=a.slot=slot
    }
    a.time=time
    this.seat(p,a.ride,a.slot)
    if(!g.paused&&!g.photo&&time-a.start>=a.ride.duration)this.exit()
  }
  positionGuests(){
    for(const guest of this.guests){
      const other=this.g.online.peers.get(guest.playerId)
      const ride=attractions[other?.fair-1]
      if(ride?.id===guest.id)this.seat(other,ride,guest.slot)
    }
  }
  exit(){
    if(!this.active)return
    const g=this.g,p=g.player,{ride}=this.active
    this.active=null
    p.fair=0;p.fairSlot=0;p.fairStart=0;p.lift=0
    p.life=(p.life+1)%65536
    const b=ride.board
    let landing=b
    for(const dx of [0,1,-1,2,-2,3,-3]){
      const x=b.x+dx*Math.cos(b.heading),z=b.z+dx*Math.sin(b.heading)
      if(p.canStand(x,z,g.online.peers)){landing={x,z};break}
    }
    p.x=landing.x;p.z=landing.z;p.heading=b.heading+Math.PI
    p.setHeight()
    g.input.clear();g.cam.mode=0;g.cam.snap(p);g.warp=true
    g.ui.updateControls();g.sound.play('door')
    this.panel()
  }
  drag(dx,dy){
    this.pan-=dx*.005
    this.tilt=clamp(this.tilt+dy*.004,-.94,.85)
  }
  get train(){
    if(this.active?.ride!==dragonRide)return null
    const s=dragonDistance(this.time-this.active.start)
    return {s,speed:trackAt(s).speed}
  }
  camera(aspect){
    const a=this.active
    const c=a.ride===dragonRide?dragonCamera(this.time-a.start,a.slot,a.firstPerson,aspect):
      fairCamera(this.g.world,a.ride,this.time,a.slot,a.firstPerson,aspect)
    if(!this.pan&&!this.tilt)return c
    const [x,y,z]=c.eye,[tx,ty,tz]=c.target
    const yaw=Math.atan2(tx-x,z-tz)+this.pan
    const pitch=clamp(Math.atan2(ty-y,Math.hypot(tx-x,tz-z))+this.tilt,-1.28,1.28)
    const d=Math.hypot(tx-x,ty-y,tz-z)
    c.fx=Math.sin(yaw);c.fz=-Math.cos(yaw)
    if(a.firstPerson)c.target=[x+c.fx*d*Math.cos(pitch),y+d*Math.sin(pitch),z+c.fz*d*Math.cos(pitch)]
    else{
      c.eye=[tx-c.fx*d*Math.cos(pitch),ty-d*Math.sin(pitch),tz-c.fz*d*Math.cos(pitch)]
      c.eye[1]=Math.max(c.eye[1],this.g.world.height(c.eye[0],c.eye[2])+.6)
    }
    return c
  }
  panel(){
    const a=this.active,p=this.g.player
    const near=!a&&this.available()
    el('fairTickets').hidden=!near
    el('fairRide').hidden=!a
    el('hud').classList.toggle('fairRider',!!a)
    if(near)el('fairCar').hidden=!p.walking||!p.car||!visitArea(p.car,8)||distance(p,p.car)<4
    if(a){
      const left=Math.max(0,a.ride.duration-(a.time-a.start))
      const speed=a.ride===dragonRide?Math.round(this.train.speed*3.6)+' km/h · ':''
      text('fairLeft',speed+Math.ceil(left)+'초')
      el('fairTime').style.transform='scaleX('+(left/a.ride.duration)+')'
    }
  }
}
