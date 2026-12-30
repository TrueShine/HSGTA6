import {vehicleNames,randomPaint,specs} from './actors.js'
import {registrationFor} from './registration.js'
import {restoreBody} from './impact.js'
import {clamp} from './math.js'
import {setupFor} from './powertrain.js'
import {shuffleCars,shuffleGates,shuffleGrid,shuffleRespawn,SHUFFLE_MS,atShuffleGate} from './shuffle-course.js'
import {drawRaceGate} from './shuffle-art.js'
import {chickenGrid,chickenStops,chickenVehicle,CHICKEN_MS,createDelivery,tickDelivery,impactDelivery,deliveryHeat,deliveryTip} from './chicken.js'
import {drawChicken} from './chicken-art.js'

const el=id=>document.getElementById(id)
const text=(id,value)=>{const e=el(id);if(e.textContent!==value)e.textContent=value}
const total=shuffleGates.length
export const localGame=mode=>mode==='race'||mode==='chicken'||mode==='solo'
export const roadEvent=mode=>mode==='chicken'||mode==='race'||mode==='shuffle'
export const roundClock=ms=>{
  const seconds=Math.ceil(Math.max(0,ms)/1000)
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
export const finishTime=ms=>{
  const t=Math.max(0,Math.floor(ms/10))
  return Math.floor(t/6000)+':'+String(Math.floor(t/100)%60).padStart(2,'0')+'.'+String(t%100).padStart(2,'0')
}
export const won=n=>n.toLocaleString('ko-KR')+'원'
export const emptyRace=()=>({phase:'waiting',players:[],remainingMs:0,seed:0})

export function raceOrder(players){
  return [...players].sort((a,b)=>a.rank-b.rank||(a.elapsedMs??Infinity)-(b.elapsedMs??Infinity)||b.step-a.step||a.slot-b.slot)
}

// A gate changes the chassis in motion, so a bus may gain several metres of
// overhang. Preserve velocity and steering where the new footprint fits.
export function swapRacer(p,type,sample=Math.random()){
  const previous=p.type
  p.type=type;p.tune=0;p.color=randomPaint(type,sample);p.registration=registrationFor(type)
  p.canopy=p.canopyTarget=0;p.siren=p.taxi=p.patrol=p.tagIt=false;p.showSlot=null
  p.route='220';p.destination='삼천리'
  const limit=setupFor(type).limit
  p.speed=clamp(p.speed,-10,limit)
  p.boost=1;p.drifting=false;p.driftLoad=0;p.driftDirection=0;p.spin=0
  p.lateral=clamp(p.lateral,-3,3);p.skid=0;p.impact=null
  restoreBody(p)
  if(previous===type||!p.hitAt(p.x,p.z,p.heading,p.lift))return true
  const dx=Math.cos(p.heading),dz=Math.sin(p.heading)
  const extra=1+Math.max(specs[type].length,specs[type].width)/2
  for(let d=.25;d<=extra;d+=.25)for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=p.x+(u*dx+v*dz)*d,z=p.z+(u*dz-v*dx)*d
    if(p.hitAt(x,z,p.heading,p.lift)||p.w.wet(x,z,p.lift))continue
    p.x=x;p.z=z;p.setHeight()
    return true
  }
  return false
}

export class RoadEvents{
  constructor(owner){this.owner=owner;this.g=owner.game;this.result=null;this.delivery=null}
  get active(){return roadEvent(this.owner.mode)}
  get online(){return this.owner.mode==='shuffle'}
  get held(){return this.active&&!this.delivery&&(this.phase!=='race'||this.step===total)}
  begin(now){
    const {player:p,cam,online}=this.g,{mode,slot,shuffle}=this.owner
    this.step=0;this.previous=null;this.result=null;this.finish=null;this.lastCount=null;this.recovering=false
    this.phase='race';this.started=now;this.run=null;this.showUntil=0;this.leaders=null;this.seed=shuffle.seed
    if(mode==='chicken'){
      const order=online.id?Math.max(0,online.names.indexOf(online.name)):0
      const start=chickenGrid(order)
      swapRacer(p,chickenVehicle)
      p.color='#b6322a';p.teleport(start)
      this.ends=now+CHICKEN_MS
      this.delivery=createDelivery(now)
      this.navigate(chickenStops[0])
      this.g.ui.toast('시장 앞 노란 원 안에 1초 정차하세요')
    }else{
      p.racing=true
      this.cars=shuffleCars(this.online?shuffle.seed:Math.floor(Math.random()*4294967296))
      this.phase=this.online?shuffle.phase:'countdown'
      this.started=now+(this.online?shuffle.remainingMs:3000)
      this.ends=this.started+SHUFFLE_MS
      this.place(shuffleGrid(slot))
      this.navigate(shuffleGates[0])
      if(this.phase==='waiting')this.g.ui.toast('참가자 한 명이 더 오면 출발합니다')
    }
    this.life=p.life
    cam.mode=0;cam.snap(p);this.g.warp=true
    this.g.ui.updateControls();this.g.ui.rocketHUD()
    el('eventMeter').hidden=false
    this.tick(now)
  }
  clear(){
    this.delivery=null;this.previous=null;this.finish=null;this.phase=''
    this.g.player.racing=false;this.g.player.delivery=false
    el('eventCount').hidden=true;el('eventMeter').hidden=true
  }
  navigate(target){
    const j=this.g.journey
    j.target={...target,event:true};j.refresh()
  }
  place(spot){
    const g=this.g,p=g.player
    swapRacer(p,this.cars[this.step])
    p.teleport(spot)
    this.life=p.life;this.previous=null
    g.cam.snap(p);g.warp=true
  }
  recover(){
    if(!this.active||this.held||this.delivery)return
    this.place(shuffleRespawn(this.step,this.owner.slot))
    this.g.journey.refresh()
    this.g.ui.toast(this.step?'마지막 게이트로 복귀했습니다':'출발선으로 복귀했습니다')
  }
  advance(step){
    if(step===this.step||step>=total)return
    this.step=step
    const {player:p,ui,sound}=this.g
    if(!swapRacer(p,this.cars[step]))this.recover()
    this.navigate(shuffleGates[step]);this.previous=null
    ui.updateControls();ui.rocketHUD()
    sound.play('waypoint');ui.toast(step+' / '+total+'  ·  '+vehicleNames[p.type]+' 변신!')
  }
  receive(board,run,now){
    const old=this.phase
    this.phase=board.phase
    this.run=run
    if(board.phase==='waiting'||board.phase==='countdown'){
      if(old!==this.phase||this.seed!==board.seed){
        this.seed=board.seed;this.cars=shuffleCars(this.seed)
        this.place(shuffleGrid(this.owner.slot))
        this.navigate(shuffleGates[0])
      }
      this.started=now+board.remainingMs;this.ends=this.started+SHUFFLE_MS
      return
    }
    if(board.phase==='race'){
      this.ends=now+board.remainingMs;this.started=this.ends-SHUFFLE_MS
      if(old!=='race')this.go(now)
      if(run.elapsedMs==null){
        this.advance(run.step)
        if(run.recovering&&!this.recovering)this.recover()
        this.recovering=!!run.recovering
      }
    }
    if(run.elapsedMs!=null&&!this.finish){
      this.step=total;this.finish=run
      this.g.journey.clear();this.g.sound.play('finish')
      this.g.ui.toast('결승선 통과 · '+finishTime(run.elapsedMs))
    }
    if(board.phase==='finish'){
      this.finish=run
      this.leaders=raceOrder(board.players)
    }
  }
  go(now){
    this.phase='race';this.showUntil=now+780
    this.g.sound.play('waypoint')
  }
  spill(amount){
    if(amount>0)this.g.ui.toast('치킨 '+amount+'조각을 흘렸어요 · '+this.delivery.pieces+'조각 남음')
  }
  impact(now){
    if(this.delivery){
      const p=this.g.player
      this.spill(impactDelivery(this.delivery,p,now,(p.shock||0)*18))
    }
  }
  deliver(now){
    const g=this.g,p=g.player,r=this.delivery,before=r.pieces
    const change=tickDelivery(r,p,now,g.paused||g.photo)
    if(change==='finish'||change==='failed'){
      this.complete({mode:'chicken',success:change==='finish',score:r.score,tip:deliveryTip(r,now),pieces:r.pieces,
        total:r.total,heat:deliveryHeat(r,now),elapsed:now-r.started,reason:r.reason})
      return
    }
    if(change==='pickup'){
      this.navigate(chickenStops[1]);p.delivery=true
      g.sound.play('door');g.ui.toast('치킨 '+r.total+'조각 실었어요 · 하얀이집으로 출발!')
    }
    this.spill(before-r.pieces)
    const loaded=r.phase==='delivery'
    const msg=loaded?'배달':'픽업'
    this.owner.instruction=r.hold?msg+' 중 '+Math.floor(100*r.hold)+'%':msg+' · 원 안에 1초 정차'
    this.owner.hud('치킨 배달  '+roundClock(this.ends-now),loaded?r.pieces+'조각 · '+deliveryHeat(r,now)+'°C':'시장으로 이동')
    this.meter(loaded?r.pieces/r.total:r.hold)
  }
  meter(fraction){
    el('eventFill').style.transform='scaleX('+clamp(fraction,0,1)+')'
  }
  tick(now){
    const g=this.g,p=g.player
    if(this.delivery){this.deliver(now);return}
    if(!this.online){
      if(this.phase==='countdown'&&now>=this.started)this.go(now)
      if(now>=this.ends){this.complete({mode:'race',success:false,step:this.step,reason:'제한 시간이 끝났어요'});return}
      if(this.phase==='race'&&!g.paused&&!g.photo){
        if(p.life!==this.life)this.recover()
        if(atShuffleGate(p,this.step,this.previous)){
          if(this.step+1===total){this.complete({mode:'race',success:true,step:total,elapsed:now-this.started});return}
          this.advance(this.step+1)
        }
        this.previous={x:p.x,y:p.y,z:p.z,lift:p.lift,life:p.life,fall:p.fall,flight:p.flight,wreck:p.wreck,roof:p.roof}
      }
    }
    const count=this.phase==='countdown'?Math.max(1,Math.ceil((this.started-now)/1000)):0
    const cue=count?String(count):this.phase==='race'&&now<this.showUntil?'GO':''
    if(cue!==this.lastCount){
      this.lastCount=cue
      el('eventCount').hidden=!cue;text('eventCount',cue)
      if(count)g.sound.play('door')
    }
    const waiting=this.phase==='waiting'
    const rank=this.online?(this.run?.rank??1):0
    const title=waiting?'온라인 레이스':count?'출발 준비':this.finish?
      (this.finish.elapsedMs==null?'시간 종료':(this.finish.rank||rank)+'위 · 완주'):((rank?rank+'위  ·  ':'')+roundClock(this.ends-now))
    this.owner.hud(title,waiting?'다른 참가자 대기 중':this.finish?
      (this.finish.elapsedMs==null?this.step+'개 통과':finishTime(this.finish.elapsedMs)):vehicleNames[p.type])
    this.meter(this.step/total)
    this.owner.instruction=this.step===total-1?'마지막 게이트 · 결승선':'게이트 '+(this.step+1)+' / '+total+' · 통과 시 변신'
  }
  complete(result){
    const {journey:j,sound,ui}=this.g
    const key=result.mode==='chicken'?'chicken':'race'
    const record=j.records[key]
    result.best=!!(result.success&&(!record||(key==='race'?result.elapsed<record:result.score>record)))
    if(result.best){j.records[key]=key==='race'?result.elapsed:result.score;j.save()}
    result.record=j.records[key]
    this.result=result
    this.owner.restore()
    if(result.success)sound.play('finish')
    ui.open('eventResult')
  }
  draw(){
    const g=this.g
    drawChicken(g.actors,g.world,g.player,g.time,this.delivery)
    if(this.active&&!this.delivery&&this.step<total)drawRaceGate(g.actors,g.player,this.step)
  }
}
