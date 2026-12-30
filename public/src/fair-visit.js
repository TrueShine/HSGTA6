import {fairRides,fairBoardSlot,fairCamera,fairSeat,onFair} from './fair.js'
import {dragonHighlight,dragonRide} from './dragon.js'
import {thrillRides,rideStart} from './thrill.js'
import {bumperNumber,bumperRide} from './bumper.js'
import {BumperGame,arenaFloor} from './bumper-visit.js'
import {drawBumpers} from './bumper-art.js'
import {paddockAnimals} from './paddock.js'
import {distance,clamp,look} from './math.js'

const el=id=>document.getElementById(id)
const text=(id,value)=>{const e=el(id);if(e.textContent!==value)e.textContent=value}
// Order is shared with numeric shortcuts and the online room's seat limits.
export const attractions=[...fairRides,dragonRide,...thrillRides,bumperRide]
const shortcuts=['kickflip','ramp','launch','loop']
const visitArea=(p,pad=0)=>onFair(p.x,p.z,pad)
const boardSlot=(w,ride,time,used)=>ride.seat||ride===bumperRide?
  Array.from({length:ride.slots},(_,i)=>i).find(i=>!used.includes(i))??-1:fairBoardSlot(w,ride,time,used)
const permitted=['room','mic','weather','sound','quality','photo','capture','fullscreen','pause','resume','camera']

// All clients animate the same wheel, even when a visitor arrives mid-cycle.
// A fair ticket temporarily replaces the pedestrian pose, never their parked car.
export class FairVisit{
  constructor(game){
    this.g=game
    this.active=null
    this.bumper=null
    this.arena=arenaFloor(game.world)
    game.online.onRink=cars=>this.bumper?.receive(cars)
    this.offset=(game.online.clockOffset||0)/1000
    this.time=Date.now()/1000+this.offset
    this.guests=[]
    this.pan=0;this.tilt=0
  }
  available(){
    const {player:p,journey:j,games,rides}=this.g
    return !p.mount&&!p.fair&&!p.riding&&!p.passenger&&!rides.pending&&!p.flight&&!p.demo&&!p.fall&&!p.wreck&&!p.roof&&
      !games.mode&&!j.active&&!j.target&&Math.abs(p.lift)<1.5&&visitArea(p)&&Math.abs(p.speed)<3
  }
  action(key){
    const g=this.g
    if(this.active){
      if(this.bumper&&key==='inviteBumper'){
        if(!g.online.id)g.lobby.open()
        else {
          const url=new URL('?place=fair&ride=bumper&online=1',location.href).href
          if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url).then(()=>g.ui.toast('범퍼카 초대 링크를 복사했어요'),()=>window.prompt('친구에게 보낼 주소',url))
          else window.prompt('친구에게 보낼 주소',url)
        }
        return true
      }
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
      if(key==='ride-ranch'){this.ranch();return true}
      if(key==='fairCar'){this.returnToCar();return true}
    }
    return false
  }
  atRanch(){
    const p=this.g.player
    return p.walking&&!p.mount&&!p.fair&&!p.riding&&Math.abs(p.x-1015)<19&&Math.abs(p.z-1496)<12&&Math.abs(p.lift)<1.5
  }
  nearAnimal(){
    if(!this.atRanch())return null
    return paddockAnimals.find(a=>distance(a,this.g.player)<3.3)
  }
  ranch(){
    const g=this.g,p=g.player
    if(!this.available()||p.jump||p.impact||p.car?.wreck)return
    if(!p.walking)p.interact()
    if(!p.walking)return
    const x=[1015,1013,1017,1011,1019,1009,1021,1007,1023,1005].find(x=>p.canStand(x,1486,g.online.peers))
    if(x===undefined){g.ui.toast('목장 입구가 붐비고 있어요');return}
    Object.assign(p,{x,z:1486,heading:Math.PI,speed:0,stride:0,strike:0,life:(p.life+1)%65536})
    p.setHeight()
    g.patrol.reset();g.input.clear();g.cam.mode=0;g.cam.snap(p);g.warp=true
    el('toast').classList.remove('visible')
    g.ui.updateControls();this.panel()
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
  board(ride,section=null){
    if(!this.available())return
    const g=this.g,p=g.player
    if(p.jump||p.impact||p.car?.wreck)return
    const number=attractions.indexOf(ride)+1
    if(!number)return
    const occupied=this.guests.filter(v=>v.id===ride.id).map(v=>v.slot)
    const slot=boardSlot(g.world,ride,this.time,occupied)
    if(slot<0){g.ui.toast('좌석이 모두 찼어요');return}
    if(!p.walking)p.interact()
    if(!p.walking||!p.car)return
    g.input.clear();g.patrol.reset()
    const firstPerson=!!ride.seat
    const offset=ride===dragonRide&&!g.online.id?dragonHighlight(section):0
    const start=ride.seat?rideStart(ride,this.time,this.active,this.guests)-offset:this.time
    this.active={id:ride.id,ride,slot,outfit:p.outfit,firstPerson,time:this.time,start}
    p.fair=number;p.fairSlot=slot;p.fairStart=ride.seat?Math.round(start*1000):0
    this.pan=this.tilt=0
    p.life=(p.life+1)%65536
    p.stride=p.strike=p.speed=p.lateral=p.throttle=p.vy=p.jump=0
    g.cam.mode=firstPerson?3:0;g.warp=true
    if(ride===bumperRide){
      this.bumper=new BumperGame(g,slot,this.arena)
      p.pedal=p.steer=0;p.braking=false
    }else this.seat(p,ride,slot,start)
    g.sound.play('waypoint')
    text('fairName',ride.name);text('fairView',firstPerson?'바깥 시점':'1인칭')
    el('toast').classList.remove('visible')
    this.panel()
  }
  seat(p,ride,slot,start){
    const w=this.g.world,t=this.time-start
    const seat=ride.seat?ride.seat(w,t,slot):fairSeat(w,ride,this.time,slot)
    const {x,y,z,heading}=seat
    Object.assign(p,{x,y,z,heading,lift:y-w.height(x,z),fairUp:seat.up})
    if(p===this.g.player&&ride.status)this.active.status=ride.status(t,slot,w)
  }
  update(localTime){
    const g=this.g,p=g.player,a=this.active
    // Joining the room may correct a fast or slow device clock. Keep the
    // passenger at the same elapsed time when adopting that clock.
    const offset=(g.online.clockOffset||0)/1000,time=localTime+offset
    if(a)a.start+=offset-this.offset
    this.offset=offset
    this.time=time
    this.guests.length=0
    if(g.online.id)for(const other of g.online.peers.values()){
      const ride=attractions[other.fair-1]
      if(!other.ready||!ride||!other.walking||!(other.fairSlot>=0&&other.fairSlot<ride.slots))continue
      const start=other.fairStart/1000
      if('seat' in ride&&!(start>time-ride.duration&&start<=time+.5))continue
      this.guests.push({id:ride.id,slot:other.fairSlot,outfit:other.outfit,time,playerId:other.id,start})
    }
    if(!a||this.bumper)return
    if(a.ride.seat){
      a.start=rideStart(a.ride,time,a,this.guests)
      p.fairStart=Math.round(a.start*1000)
    }
    // Resolve two simultaneous boardings consistently, without another room round trip.
    if(this.guests.some(v=>v.id===a.id&&v.slot===a.slot&&v.playerId<g.online.id)){
      const taken=this.guests.filter(v=>v.id===a.id).map(v=>v.slot)
      const slot=boardSlot(g.world,a.ride,time,taken)
      if(slot<0){this.exit();g.ui.toast('좌석이 모두 찼어요');return}
      p.fairSlot=a.slot=slot
    }
    a.time=time
    this.seat(p,a.ride,a.slot,a.start)
    if(!g.paused&&!g.photo&&time-a.start>=a.ride.duration)this.exit()
  }
  positionGuests(){
    this.bumper?.positionGuests()
    for(const guest of this.guests){
      const other=this.g.online.peers.get(guest.playerId)
      const ride=attractions[other?.fair-1]
      if(ride!==bumperRide&&ride?.id===guest.id)this.seat(other,ride,guest.slot,rideStart(ride,this.time,this.active,this.guests))
    }
  }
  drawCourt(actors,p,preview=false){
    const cars=[]
    if(!preview&&!this.bumper)for(const guest of this.g.online.peers.values()){
      if(guest.ready&&guest.fair===bumperNumber)cars.push({...guest,slot:guest.fairSlot,hit:0})
    }
    drawBumpers(actors,this.g.world,p,this.arena,this.bumper?.models(this.active.firstPerson)||cars)
  }
  exit(){
    if(!this.active)return
    const g=this.g,p=g.player,{ride}=this.active
    this.active=null
    if(this.bumper){
      this.bumper=null
      p.speed=p.pedal=p.steer=0;p.braking=false
      g.online.lastChecked=-Infinity
    }
    p.fair=0;p.fairSlot=0;p.fairStart=0;p.fairUp=null;p.lift=0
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
    return this.active?.ride===dragonRide?this.active.status:null
  }
  get thrill(){
    return this.active?.ride!==dragonRide?this.active?.status:null
  }
  camera(aspect){
    const a=this.active
    if(this.bumper)return this.bumper.camera(a.firstPerson,aspect,this.pan,this.tilt)
    const c=a.ride.camera?a.ride.camera(this.g.world,this.time-a.start,a.slot,a.firstPerson,aspect):
      fairCamera(this.g.world,a.ride,this.time,a.slot,a.firstPerson,aspect)
    if(!this.pan&&!this.tilt)return c
    // Drag in the seat's own basis, including at the two verticals. A world
    // yaw/pitch clamp would flip the view halfway round the loop.
    const m=look(c.eye,c.target,c.viewUp)
    const d=Math.hypot(...c.target.map((v,i)=>v-c.eye[i]))
    const cp=Math.cos(this.pan),sp=Math.sin(this.pan),ct=Math.cos(this.tilt),st=Math.sin(this.tilt)
    const horizontal=[0,4,8].map(i=>m[i]*sp-m[i+2]*cp)
    const offset=horizontal.map((v,i)=>d*(ct*v+st*m[4*i+1]))
    c.viewUp=horizontal.map((v,i)=>ct*m[4*i+1]-st*v)
    if(a.firstPerson)c.target=c.eye.map((v,i)=>v+offset[i])
    else{
      c.eye=c.target.map((v,i)=>v-offset[i])
      c.eye[1]=Math.max(c.eye[1],this.g.world.height(c.eye[0],c.eye[2])+.6)
    }
    const span=Math.hypot(offset[0],offset[2])||1
    c.fx=offset[0]/span;c.fz=offset[2]/span
    return c
  }
  panel(){
    const a=this.active,p=this.g.player
    const near=!a&&this.available()
    const ranch=near&&this.atRanch()
    el('fairTickets').hidden=!near
    el('fairTickets').classList.toggle('atRanch',ranch)
    el('fairRide').hidden=!a
    el('hud').classList.toggle('fairRider',!!a)
    el('hud').classList.toggle('bumperRider',!!this.bumper)
    el('bumperInvite').hidden=!this.bumper
    if(near)el('fairCar').hidden=!p.walking||!p.car||!visitArea(p.car,8)||distance(p,p.car)<4
    if(this.bumper){
      const b=this.bumper
      text('bumperInvite',b.id?'초대 링크 복사':'온라인 입장')
      text('fairLeft',Math.round(p.speed*3.6)+' km/h · 충돌 '+b.hits+'회')
      el('fairPhase').hidden=false
      text('fairPhase',b.caption(document.documentElement?.classList.contains('touchControls')))
      el('fairTime').style.transform='scaleX('+Math.min(p.speed/9.4,1)+')'
      el('fairRide').classList.toggle('bumped',b.flash>.56)
      return
    }
    el('fairRide').classList.remove('bumped')
    if(a){
      const left=Math.max(0,a.ride.duration-(a.time-a.start))
      const speed=a.status?Math.round(a.status.speed*3.6)+' km/h · ':''
      const height=a.status?' · '+Math.round(a.status.height??p.lift)+' m':''
      el('fairPhase').hidden=!a.status
      const phase=a.status?.countdown?'낙하 '+a.status.countdown+'초 전':a.status?.label
      text('fairPhase',a.status?phase+height:'')
      text('fairLeft',speed+Math.ceil(left)+'초')
      el('fairTime').style.transform='scaleX('+(left/a.ride.duration)+')'
    }
  }
}
