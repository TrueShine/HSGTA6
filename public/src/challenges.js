import {TAXI_MS,TAXI_HOLD,TAXI_RADIUS,taxiStep,taxiTarget,atTaxiStop} from './taxi-course.js'
import {RoadEvents,roadEvent,localGame,emptyRace,raceOrder,finishTime} from './road-events.js'
import {registrationFor} from './registration.js'
import {restoreBody} from './impact.js'
import {distance,pose,TAU} from './math.js'

const el=id=>document.getElementById(id)
const write=(id,text)=>{const node=el(id);if(node.textContent!==text)node.textContent=text}
const money=value=>value.toLocaleString('ko-KR')+'원'
const clock=ms=>{
  const s=Math.max(0,Math.ceil(ms/1000))
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
const colours=['#1f476b','#b42c35','#ecbd32','#205c4c','#f1ede4','#2a70ad','#666477','#12161d','#c58458','#728e99']
const titles={tag:'순찰차 술래잡기',taxi:'화순 택시 대결',solo:'택시 연습',shuffle:'랜덤 차량 레이스',race:'랜덤 차량 레이스',chicken:'하얀이집 치킨 배달'}
export const gameName=mode=>titles[mode]||'미션 선택'
export function raceGrid(tag,slot){
  // Keep the two events apart. The police start at the back of the straight.
  return tag?{x:slot===0?-88:-51+(slot-1)*12,z:947,heading:Math.PI/2,lift:0}:
    {x:1132.65+(slot%2)*3.1,z:305+Math.floor(slot/2)*8,heading:.005,lift:0}
}
export const taxiRanking=players=>players.slice().sort((a,b)=>b.score-a.score||b.step-a.step)
export const taxiRank=(players,score)=>1+players.filter(p=>p.score>score).length

function rankingText(players){
  const ranked=taxiRanking(players),winners=ranked.filter(p=>p.score===ranked[0]?.score)
  if(!ranked[0]?.score)return '운행 종료 · 완주한 손님이 없습니다'
  return (winners.length>1?'공동 1위 ':'1위 ')+winners.map(p=>p.name).join(' · ')+'  '+money(ranked[0].score)
}

// The room decides roles, fares and time limits. The browser only predicts
// the short stop indicator. Solo practice shares the same course and rules.
export class Challenges{
  constructor(game){
    this.game=game;this.net=game.online;this.mode='';this.pending=''
    this.tag={players:[],it:'',immuneMs:0};this.taxi={players:[],phase:'waiting',remainingMs:0}
    this.shuffle=emptyRace()
    this.events=new RoadEvents(this)
    this.net.onGames=m=>this.receive(m)
    this.net.tag=this.tag
    el('playTag').onclick=()=>this.choose('tag')
    el('playShuffle').onclick=()=>this.choose('shuffle')
    el('playTaxi').onclick=()=>this.choose('taxi')
    el('stopMatch').onclick=()=>this.leave()
    this.panel()
  }
  get title(){return this.mode?gameName(this.mode):'미션 선택'}
  get cab(){return this.mode==='solo'||this.mode==='taxi'}
  get held(){return this.events.active?this.events.held:this.mode==='tag'?!this.tag.it:this.mode==='taxi'&&this.taxi.phase!=='race'}
  panel(){
    const tagged=this.mode==='tag',taxi=this.mode==='taxi'
    write('playTag',tagged?'술래잡기 계속':'순찰차 술래잡기')
    write('playTaxi',taxi?'택시 대결 계속':'화순 택시 대결')
    write('tagCount',this.tag.players.length+'명 · '+(this.tag.it?'진행 중':'2명부터'))
    const phase=this.taxi.phase
    write('taxiCount',this.taxi.players.length+'명 · '+(phase==='finish'?'결과 발표':phase==='waiting'?'3분 경기':phase==='countdown'?'출발 준비':'운행 중'))
    el('playTaxi').toggleAttribute('disabled',phase==='finish'&&!taxi)
    const race=this.shuffle,inRace=this.mode==='shuffle'
    write('playShuffle',inRace?'레이스 계속':'랜덤 차량 레이스')
    write('shuffleCount',race.players.length+'명 · '+({waiting:'2명부터',countdown:'출발 준비',race:'주행 중',finish:'결과 발표'})[race.phase])
    el('playShuffle').toggleAttribute('disabled',!inRace&&['race','finish'].includes(race.phase))
    const board=el('raceStandings')
    board.replaceChildren();board.hidden=!race.players.length
    for(const p of raceOrder(race.players)){
      const row=document.createElement('li'),name=document.createElement('span'),score=document.createElement('strong')
      name.textContent=p.rank+'위  '+p.name
      score.textContent=p.elapsedMs==null?p.step+'개 통과':finishTime(p.elapsedMs)
      row.append(name,score);board.append(row)
    }
    el('stopMatch').hidden=!this.mode
    const list=el('standings')
    const results=this.finalBoard||this.taxi.players
    list.hidden=!results.length
    list.replaceChildren()
    for(const p of taxiRanking(results)){
      const row=document.createElement('li'),name=document.createElement('span'),score=document.createElement('strong')
      name.textContent=(p.rank??taxiRank(results,p.score))+'위  '+p.name
      score.textContent=Math.floor(p.step/2)+'회 · '+money(p.score)
      row.append(name,score);list.append(row)
    }
  }
  connected(){
    if(this.pending){const mode=this.pending;this.pending='';this.choose(mode)}
  }
  disconnected(){
    this.leaving=false
    if(this.mode&&!localGame(this.mode))this.restore()
    this.shuffle=emptyRace()
    this.tag=this.net.tag={players:[],it:'',immuneMs:0}
    this.taxi={players:[],phase:'waiting',remainingMs:0};this.finalBoard=null
    this.panel()
  }
  closeMenus(){
    const g=this.game
    if(g.lobby.dialog.open)g.lobby.close()
    if(g.ui.tab)g.ui.close()
  }
  choose(mode){
    const g=this.game
    if(g.player.fair||g.player.passenger){this.closeMenus();g.ui.toast(g.player.fair?'놀이기구에서 내린 후 참가하세요':'동승자가 내린 후 참가하세요');return}
    if(g.player.riding||g.rides?.pending){this.closeMenus();g.ui.toast('동승을 끝내고 참가하세요');return}
    if(!localGame(mode)&&!this.net.id){
      this.pending=mode;g.lobby.open();return
    }
    this.closeMenus()
    if(mode==='taxi'&&this.taxi.phase==='finish'&&mode!==this.mode){
      g.ui.toast('택시 경기 결과 발표 중 · 잠시 후 다시 참가해 주세요');return
    }
    if(mode===this.mode&&!localGame(mode))return
    if(mode==='shuffle'&&['race','finish'].includes(this.shuffle.phase)){
      g.ui.toast('레이스 진행 중 · 다음 출발을 기다려 주세요');return
    }
    if(mode==='race'||mode==='chicken'){
      if(this.mode)this.leave()
      this.begin(mode,0)
      return
    }
    if(mode==='solo'){
      if(this.mode)this.leave()
      this.begin('solo',0)
      this.local={score:0,step:0,waiting:null}
      this.ends=performance.now()+TAXI_MS
      this.navigate(0)
      g.ui.toast('3분 연습 · 표시된 곳에 1초씩 정차하세요')
    }else if(!this.net.send(JSON.stringify({op:'play',mode})))g.ui.toast('방에 다시 연결한 뒤 시도하세요')
  }
  leave(){
    this.pending=''
    if(this.mode&&!localGame(this.mode)&&this.net.id){
      this.leaving=true
      if(!this.net.send(JSON.stringify({op:'play',mode:''}))){this.leaving=false;this.net.disconnect()}
    }
    this.closeMenus()
    this.restore()
  }
  begin(mode,slot){
    const g=this.game,p=g.player
    if(this.mode)this.restore()
    this.closeMenus()
    this.mode=mode;this.slot=slot;this.it=false;this.stopAt=null;this.step=-1
    this.runLife=0
    const original=p.walking?p.car:p
    this.parked=p.walking?p.car:null
    this.previousView={mode:g.cam.mode,yaw:g.cam.yaw}
    this.condition={damage:original.damage?.slice()||[],crush:original.crush||0,smoking:!!original.smoking,
      ignition:original.ignition||0,wreck:original.wreck||null,boost:original.boost??1,siren:!!p.siren}
    this.before={type:original.type,patrol:!!original.patrol,color:original.color,tune:original.tune||0,registration:original.registration,
      canopy:original.canopy||0,canopyTarget:original.canopyTarget||0,showSlot:original.showSlot,
      route:original.route,destination:original.destination}
    this.returnSpot=p.fall||p.flight||p.demo?p.lastSafe:{x:p.x,z:p.z,heading:p.heading,lift:p.lift,roof:p.roof}
    this.safeSpot=p.lastSafe
    g.lobby.staggerUntil=0;g.journey.clear();g.patrol.reset();p.pursuit=null
    this.civilian=this.cab?'전남 31바 '+(2601+slot):registrationFor('sport')
    this.police=registrationFor('police')
    if(roadEvent(mode))this.events.begin(performance.now())
    else{this.car(false);this.lineUp()}
    el('hud').classList.add('competing')
    el('matchHUD').hidden=false
  }
  car(isIt){
    const p=this.game.player
    this.it=isIt
    p.type=isIt?'sedan':'sport';p.patrol=isIt;p.tagIt=isIt;p.siren=isIt;p.tune=0
    p.taxi=this.cab;p.color=isIt||this.cab?'#f1f3ef':colours[this.slot%colours.length]
    p.registration=isIt?this.police:this.civilian
    p.canopy=p.canopyTarget=0;p.showSlot=null
    restoreBody(p)
    p.boost=1
  }
  lineUp(){
    const g=this.game,p=g.player
    const spot=raceGrid(this.mode==='tag',this.slot)
    p.teleport(spot);p.siren=this.it
    this.runLife=p.life
    g.cam.mode=0;g.cam.snap(p);g.warp=true
    g.ui.updateControls();g.ui.rocketHUD()
  }
  restore(){
    if(!this.mode)return
    const g=this.game,p=g.player
    if(roadEvent(this.mode))this.events.clear()
    this.mode='';this.it=false;this.step=-1;this.stopAt=null
    g.journey.clear();g.patrol.reset()
    Object.assign(p,this.before,{taxi:false,tagIt:false,pursuit:g.patrol})
    restoreBody(p)
    p.teleport(this.returnSpot)
    p.lastSafe=this.safeSpot
    if(this.parked){
      p.walking=true;p.car=this.parked;p.setHeight()
    }else Object.assign(p,this.condition)
    g.cam.mode=this.previousView.mode;g.cam.snap(p)
    if(p.walking)g.cam.yaw=this.previousView.yaw
    g.warp=true
    el('hud').classList.remove('competing')
    el('matchHUD').hidden=true
    g.ui.updateControls();g.ui.rocketHUD()
    if(g.ui.tab==='missions')g.ui.missions()
    this.before=null;this.parked=null;this.condition=null
    this.panel()
  }
  receive(m){
    if(!Array.isArray(m.tag?.players)||!Array.isArray(m.taxi?.players))return
    const now=performance.now(),id=this.net.id
    const wasTag=this.tag.it,oldPhase=this.taxi.phase
    this.tag=this.net.tag=m.tag;this.taxi=m.taxi
    this.shuffle=m.shuffle||emptyRace()
    if(m.taxi.phase!=='finish')this.finalBoard=null
    else this.finalBoard??=m.taxi.players
    const a=m.tag.players.findIndex(p=>p.id===id),b=m.taxi.players.findIndex(p=>p.id===id)
    const racer=this.shuffle.players.find(p=>p.id===id)
    const mode=a>=0?'tag':b>=0?'taxi':racer?'shuffle':''
    // The room may send a last standings packet before acknowledging a leave.
    // It must not replace a solo event selected in the meantime.
    if(this.leaving&&mode){this.panel();return}
    this.leaving=false
    if(!mode){
      if(this.mode==='shuffle'&&this.events.finish){
        const run=this.events.finish
        this.events.complete({mode:'shuffle',success:run.elapsedMs!=null,elapsed:run.elapsedMs,step:run.step,
          rank:run.rank,players:this.events.leaders,reason:'제한 시간이 끝났어요'})
      }else if(this.mode&&!localGame(this.mode))this.restore()
      this.panel();return
    }
    const fresh=this.mode!==mode
    if(racer){
      if(fresh)this.begin(mode,racer.slot)
      this.events.receive(this.shuffle,racer,now)
      this.panel();return
    }
    if(fresh)this.begin(mode,(a>=0?m.tag.players[a]:m.taxi.players[b]).slot??Math.max(a,b))
    const g=this.game
    if(mode==='tag'){
      this.immune=now+m.tag.immuneMs
      const it=m.tag.it===id
      if(this.it!==it)this.car(it)
      if(!fresh&&wasTag&&!m.tag.it)this.lineUp()
      if(fresh||wasTag!==m.tag.it){
        if(m.tag.it)g.ui.toast(it?'내가 술래! 다른 참가 차량과 부딪치세요':'순찰차를 피하세요 · 빨간 점이 술래입니다')
        else g.ui.toast('술래잡기 참가 · 다른 한 명을 기다립니다')
      }
    }else{
      this.ends=now+m.taxi.remainingMs
      const run=this.run=m.taxi.players[b]
      if(!fresh&&oldPhase!==m.taxi.phase&&m.taxi.phase==='countdown')this.lineUp()
      if(m.taxi.phase==='finish'){
        g.journey.clear()
        if(oldPhase!=='finish'){g.sound.play('finish');g.ui.toast(rankingText(this.finalBoard))}
      }else if(this.step!==run.step)this.navigate(run.step)
      if(fresh&&m.taxi.phase==='waiting')g.ui.toast('택시 대결 참가 · 다른 한 명을 기다립니다')
      if(m.taxi.phase==='race'&&oldPhase!=='race')g.ui.toast('출발! 승하차 지점에 1초씩 정차하세요')
    }
    this.panel()
  }
  navigate(step){
    const g=this.game,j=g.journey
    if(this.step>=0){
      if(step<this.step)g.ui.toast('운행 취소 · 승객을 다시 태우세요')
      else if(step%2)g.ui.toast('승차 완료 · '+taxiTarget(step).name+'까지 부탁해요!')
      else g.ui.toast('하차 완료 · +'+money(taxiTarget(step-1).fare))
      g.sound.play(step%2?'door':'waypoint')
    }
    this.step=step;this.stopAt=null
    const target=taxiTarget(step)
    j.target={...target,taxi:true};j.refresh()
    const s=g.world.streetAt(target,20)?.s
    const verge=(s?.width||7)/2+.62
    this.person=null
    for(const side of [1,-1]){
      const x=target.x+Math.cos(target.heading)*verge*side,z=target.z+Math.sin(target.heading)*verge*side
      if(!g.world.blocked(x,z,.32,0)){
        this.person={x,z,heading:target.heading-side*Math.PI/2,lift:0};break
      }
    }
  }
  tick(now){
    if(!this.mode)return
    if(this.events.active){this.events.tick(now);return}
    const g=this.game,p=g.player
    if(this.mode==='tag'){
      const tag=this.tag,it=tag.players.find(o=>o.id===tag.it)
      const rivals=tag.players.filter(o=>o.id!==this.net.id&&(this.it||o.id===tag.it))
      let nearest=Infinity
      for(const {id} of rivals){
        const q=this.net.peers.get(id)||this.net.dots.get(id)
        if(q)nearest=Math.min(nearest,distance(p,q))
      }
      const seconds=Math.max(0,(this.immune-now)/1000)
      this.hud(!it?'순찰차 술래잡기':this.it?'내가 술래':'도망 중 · '+it.name,
        !it?'한 명 더 필요해요':seconds>0?'태그 대기 '+seconds.toFixed(1)+'초':Number.isFinite(nearest)?(this.it?'가까운 차 ':'순찰차 ')+Math.round(nearest)+' m':'지도에서 위치 확인')
      return
    }
    const solo=this.mode==='solo',phase=solo?'race':this.taxi.phase
    const run=solo?this.local:this.run
    const left=this.ends-now
    if(solo&&left<=0){
      const score=run.score
      this.restore();g.ui.toast('택시 연습 종료 · '+money(score));g.sound.play('finish')
      return
    }
    const stopped=phase==='race'&&!g.paused&&!g.photo&&atTaxiStop(p,run.step)
    this.stopAt=stopped?this.stopAt??now:null
    if(solo){
      if(this.runLife!==p.life){
        this.runLife=p.life;run.waiting=null
        if(run.step%2)this.navigate(--run.step)
      }
      if(!stopped)run.waiting=null
      else if(taxiStep(run,p,now))this.navigate(run.step)
    }
    const rank=solo?'연습':(run.rank??taxiRank(this.taxi.players,run.score))+'위'
    const status=phase==='waiting'?'참가자 기다리는 중':phase==='countdown'?'출발까지 '+Math.max(0,Math.ceil(left/1000))+'초':
      phase==='finish'?'최종 '+rank:rank+'  ·  '+clock(left)
    this.hud(status,money(run.score))
    const service=run.step%2?'하차':'승차'
    this.instruction=this.stopAt!=null?service+' 중 '+Math.min(100,Math.floor((now-this.stopAt)/TAXI_HOLD*100))+'%':
      service+' · '+(run.step%2?money(taxiTarget(run.step).fare):'1초 정차')
  }
  hud(title,detail){
    write('matchTitle',title);write('matchDetail',detail)
    const badge=el('matchHUD')
    const role=this.events.active?(this.mode==='chicken'?'chicken':'race'):this.cab?'taxi':this.it?'it':'runner'
    if(badge.dataset.role!==role)badge.dataset.role=role
  }
  draw(){
    this.events.draw()
    const g=this.game,t=g.journey.target
    if(!this.cab||!t?.taxi||distance(g.player,t)>170)return
    const a=g.actors,pickup=this.step%2===0
    if(pickup&&this.person)a.person(this.person,1+Math.floor(this.step/2)%4)
    const ring=a.geometry('stop-'+pickup,m=>{
      const color=pickup?'#ffcb36':'#9df386'
      for(let i=0;i<48;i++){
        const at=(j,r)=>[Math.sin(j*TAU/48)*r,0,Math.cos(j*TAU/48)*r]
        m.quad(at(i,TAXI_RADIUS-.30),at(i,TAXI_RADIUS),at(i+.8,TAXI_RADIUS),at(i+.8,TAXI_RADIUS-.3),color,5)
      }
    })
    const grade=(x,z)=>g.world.height(t.x+x,t.z+z)
    const frame=pose(t.x,grade(0,0)+.14,t.z,0,Math.atan((grade(0,-9)-grade(0,9))/18),Math.atan((grade(9,0)-grade(-9,0))/18))
    a.r.push(ring,frame,false)
  }
}
