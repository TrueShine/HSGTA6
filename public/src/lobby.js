import {Online,onlineNames,onlineNickname} from './online.js'
import {Voice} from './voice.js'
import {jetSpawn,jetPoint} from './jetfield.js'
import {loopGates} from './rocket-pad.js'
import {onPark} from './stunt-park.js'
import {gameName} from './challenges.js'
import {onFair} from './fair.js'
import {saddleHeight} from './mounts.js'
import {bumperNumber} from './bumper.js'
import {specs} from './actors.js'
import {distance,screenPoint} from './math.js'

const el=id=>document.getElementById(id)
const write=(id,value)=>{const e=el(id);if(e.textContent!==value)e.textContent=value}
const issues={
  taken:'이미 사용 중인 닉네임입니다. 다른 이름을 골라 주세요.',
  full:'10명이 모두 입장했습니다. 자리가 나면 다시 연결합니다.',
  invalid:'한글, 영문, 숫자, _ 또는 - 로 1~10자를 입력해 주세요.',
  unavailable:'이 브라우저에서는 온라인 주행을 지원하지 않습니다.',
  connecting:'화순읍에 연결하고 있습니다.',
  reconnecting:'연결을 다시 시도하고 있습니다. 닫으면 혼자 달릴 수 있어요.'
}
const voiceLabels={off:'참여 안 함',requesting:'마이크 권한 확인 중',denied:'마이크 권한이 필요합니다',unsupported:'이 브라우저에서는 지원되지 않습니다',error:'마이크를 확인해 주세요'}
const stored='hs-drive-nickname'

// When two people select the same spot, only the newcomer yields. Never move
// a driver who is already running, in the air, or intentionally parked.
export function staggerSpawn(player,online,returning=false){
  const me=returning?online.names.length:online.names.indexOf(online.name)
  if(me<1||player.walking||player.flight||player.demo||player.roof||player.fall||player.wreck||Math.abs(player.speed)>.1)return false
  const near=[...online.peers.values()].filter(p=>p.ready&&Math.abs(p.y-player.y)<2.4)
  const gap=p=>((specs[p.type]?.length||5)+(specs[player.type]?.length||5))*.5+1.25
  if(!near.some(p=>online.names.indexOf(p.name)<me&&distance(p,player)<gap(p)))return false
  // Two abreast, with room for both 10.8 m wings and a full takeoff run.
  if(player.type==='fighter'&&distance(player,jetSpawn)<.5){
    for(let i=0;i<10;i++){
      const slot=(me-1+i)%10
      const target={...jetSpawn,...jetPoint(-128+20*Math.floor(slot/2),slot%2?8.5:-8.5),driveway:true}
      const site=player.roadSpot(target,player.heading,true)
      if(!site||distance(site,target)>.5||near.some(p=>distance(p,site)<gap(p)))continue
      player.teleport(site)
      return true
    }
    return false
  }
  // The loop's launch straight is inside the circuit, away from mapped streets.
  const gate=loopGates.some(g=>distance(player,g.start)<.3)||onPark(player.x,player.z)||onFair(player.x,player.z)
  const offsets=gate?[-7,7,14,21,28,35,42,49,56]:[-8,8,-16,16,-24,24,-32,32,-40,40,-50,50]
  for(let i=0;i<offsets.length;i++){
    const d=offsets[((returning?0:me-1)+i)%offsets.length]
    const target={x:player.x+Math.sin(player.heading)*d,z:player.z-Math.cos(player.heading)*d,lift:player.lift,driveway:gate||!!player.trainingBase}
    const site=player.roadSpot(target,player.heading,true)
    if(!site||distance(site,target)>4||Math.abs(site.lift-player.lift)>1.8||near.some(p=>distance(p,site)<gap(p)))continue
    player.teleport(site)
    return true
  }
  return false
}

export function tagPoint(p,matrix){
  const roof=p.fair===bumperNumber?1.79:p.fair?1.43:p.walking?(p.mount?saddleHeight(p.mount)+1.24:1.98)+(p.jump||0):(specs[p.type]?.height||1.5)+.34
  const up=p.fair&&p.fairUp
  const pos=up?screenPoint(matrix,p.x+roof*up[0],p.y+roof*up[1],p.z+roof*up[2]):screenPoint(matrix,p.x,p.y+roof,p.z)
  return pos.w>.35&&Math.abs(pos.x)<1&&Math.abs(pos.y)<1?pos:null
}

// Keep nearby name tags apart without forcing a DOM layout on every frame.
export function tagSlot(px,py,name,placed,width,height,speech=''){
  const half=Math.min(width/2,Math.max(20+7*[...name].length,speech?Math.min(119,22+9*[...speech].length):0))
  const size=speech?([...speech].length>21?111:93):31
  const sx=Math.min(width-half,Math.max(half,Math.round(px)))
  const sy=Math.min(height-4,Math.max(size+5,Math.round(py)))
  // Try above and below the avatar, then use the adjacent columns on short screens.
  const slot={x:sx,y:sy,half,size}
  for(let n=0;n<=placed.length*2;n++){
    const x=sx+Math.ceil(n/2)*(n%2?-1:1)*half*2
    if(x<half||x>width-half)continue
    const overlaps=y=>placed.find(t=>Math.abs(t.x-x)<t.half+half&&y>t.y-t.size&&y-size<t.y)
    let y=sy,other
    while((other=overlaps(y)))y=other.y-other.size
    if(y<size+5){
      y=size+5
      while((other=overlaps(y)))y=other.y+size
    }
    if(y<=height-4){slot.x=x;slot.y=y;break}
  }
  placed.push(slot)
  return slot
}

export class Lobby{
  constructor(game){
    this.game=game;this.tags=new Map();this.presets=[];this.busy=false
    this.online=new Online(()=>this.status())
    this.voice=new Voice(this.online,()=>this.voiceStatus())
    this.dialog=/** @type {HTMLDialogElement} */(el('room'))
    this.input=/** @type {HTMLInputElement} */(el('nickname'))
    this.count=null;this.names=[];this.pending=false;this.ticket=0
    for(const name of onlineNames){
      const b=document.createElement('button')
      b.type='button';b.textContent=name
      b.onclick=()=>{this.input.value=name;this.edit()}
      el('presets').append(b);this.presets.push(b)
    }
    this.input.oninput=()=>this.edit()
    el('joinRoom').onsubmit=e=>{
      e.preventDefault()
      if(this.busy)return
      const name=onlineNickname(this.input.value)
      if(!name){this.hint('invalid');this.input.focus();return}
      this.pending=true
      this.online.connect(name)
    }
    el('roomClose').onclick=()=>this.close()
    this.dialog.oncancel=e=>{e.preventDefault();this.close()}
    el('backToGame').onclick=()=>this.close()
    el('leaveRoom').onclick=()=>{
      this.online.disconnect();this.close();game.ui.toast('온라인 종료 · 혼자 주행')
    }
    el('voiceJoin').onclick=()=>this.voice.join()
    el('voiceMute').onclick=()=>this.voice.toggleMute()
    el('voiceLeave').onclick=()=>this.voice.leave()
    el('voiceResume').onclick=()=>this.voice.resume()
    window.addEventListener('pagehide',()=>this.online.disconnect())
  }
  async check(){
    const ticket=++this.ticket
    try{
      const response=await fetch('/online/status',{cache:'no-store',signal:AbortSignal.timeout(5500)})
      if(!response.ok)return
      const m=await response.json()
      if(ticket!==this.ticket||this.online.wanted||!m?.online||m.limit!==10||!Array.isArray(m.names))return
      this.population(m.count,m.names)
    }catch{/* Offline drives do not require the room service. */}
  }
  population(count,names){
    this.count=count;this.names=names
    const label=count+' / 10'
    write('launchCount',label);write('occupancy',label+'명')
    this.buttons()
  }
  buttons(){
    const typed=onlineNickname(this.input.value)
    write('nameLength',[...this.input.value].length+' / 10')
    for(const b of this.presets){
      const taken=this.names.includes(b.textContent)
      b.disabled=this.busy||taken;b.title=taken?'사용 중':''
      b.setAttribute('aria-pressed',String(!taken&&typed===b.textContent))
    }
    this.input.disabled=this.busy
    el('joinButton').toggleAttribute('disabled',this.busy)
  }
  edit(){
    if(this.online.wanted&&!this.online.id&&!this.busy){this.pending=false;this.online.disconnect()}
    this.hint();this.buttons()
  }
  hint(state=''){
    write('nameInfo',issues[state]||'닉네임이 공개되며 다른 플레이어와 부딪힐 수 있습니다.')
    el('nameInfo').classList.toggle('issue',!!issues[state]&&state!=='connecting')
  }
  open(){
    if(this.dialog.open)return
    this.game.input.clear()
    this.game.paused=true
    const o=this.online
    if(!o.id){
      try{this.input.value=onlineNickname(localStorage.getItem(stored))}catch{}
      if(o.nickname)this.input.value=o.nickname
      this.hint(o.state);this.buttons();this.check()
    }
    this.panel();this.dialog.showModal()
    if(o.id)this.voiceStatus()
    if(!o.id&&!matchMedia('(pointer:coarse)').matches)this.input.focus()
  }
  close(){
    this.pending=false
    if(!this.online.id&&this.game.games)this.game.games.pending=''
    if(!this.online.id&&this.online.wanted)this.online.disconnect()
    if(this.voice.state==='requesting')this.voice.leave()
    this.dialog.close()
    if(!this.game.ui.tab){this.game.input.clear();this.game.paused=false;this.game.canvas.focus({preventScroll:true})}
  }
  panel(){
    const live=!!this.online.id
    el('joinRoom').hidden=live;el('inRoom').hidden=!live
    write('roomTitle',live?'화순읍 함께 주행':'닉네임을 정해 주세요')
    if(live){this.voiceStatus();this.game.games?.panel()}
    else if(this.game.games?.pending)write('roomTitle',gameName(this.game.games.pending))
  }
  status(){
    const o=this.online,live=!!o.id
    this.busy=o.state==='connecting'
    if(live||['taken','full'].includes(o.state))this.population(o.count,o.names)
    if(o.state==='offline'){this.names=[];this.count=null}
    el('roomButton').classList.toggle('live',live)
    el('roomCount').hidden=!live&&!o.wanted
    write('roomCount',live?String(o.count):'…')
    el('micQuick').hidden=!live
    this.game.chat?.status()
    if(!live){el('selfName').hidden=true;this.clearTags();if(this.lastId)this.game.games?.disconnected()}
    if(this.dialog.open){
      this.panel();this.hint(o.state);this.buttons()
    }
    if(live&&o.id!==this.lastId){
      try{localStorage.setItem(stored,o.name)}catch{}
      const departing=this.pending&&this.game.ui.tab==='start'
      this.returningLife=null
      this.staggerUntil=this.pending?performance.now()+2300:0
      if(this.pending)this.close()
      if(departing)this.game.action('depart')
      this.game.ui.toast(o.name+' · 온라인 주행 '+o.count+'/10')
      this.game.games?.connected()
      this.voiceStatus()
    }else if(!this.dialog.open&&this.lastId&&!live&&o.state!=='offline'){
      this.game.ui.toast('온라인 연결 끊김 · 다시 연결 중')
    }else if(!this.dialog.open&&['taken','invalid','full'].includes(o.state))this.game.ui.toast(issues[o.state])
    this.lastId=o.id
  }
  quick(){
    if(this.voice.state==='on'){
      if([...this.voice.peers.values()].some(p=>p.blocked)){this.voice.resume();return}
      this.voice.toggleMute()
    }else this.open()
  }
  voiceStatus(){
    const v=this.voice,o=this.online,on=v.state==='on',waiting=v.state==='requesting'
    const peers=[...v.peers.values()],blocked=peers.some(p=>p.blocked)
    const mic=v.muted?'내 음소거 해제':'내 마이크 끄기'
    const label=blocked?'소리 재생':on?(v.muted?'음소거':'마이크 켜짐'):'음성 대화'
    const failed=peers.some(p=>p.pc?.connectionState==='failed')
    write('voiceHelp',failed?'일부 음성 연결을 맺지 못했습니다. 다른 네트워크를 사용하거나 음성을 나갔다 다시 참여해 주세요.':
      '마이크를 켜면 참여자끼리 직접 연결되며 서로의 IP 주소가 노출될 수 있습니다. 게임 서버는 음성을 녹음하지 않습니다.')
    write('micLabel',label)
    const button=el('micQuick')
    button.title=on&&!blocked?mic:label
    button.setAttribute('aria-label',button.title)
    button.classList.toggle('active',on&&!v.muted)
    button.classList.toggle('muted',on&&v.muted)
    if(!this.dialog.open)return
    write('voiceState',on?(v.muted?'내 마이크 음소거':(peers.length+1)+'명 참여 중'):voiceLabels[v.state])
    el('voiceJoin').hidden=on||waiting;el('voiceLeave').hidden=!on&&!waiting
    el('voiceMute').hidden=!on;el('voiceResume').hidden=!blocked
    write('voiceLeave',waiting?'요청 취소':'음성 나가기')
    write('voiceMute',mic)
    const list=el('driverList')
    // Keep the active mute button under the pointer while speaking changes.
    for(const row of [...list.children])if(!o.names.includes(row.firstElementChild.textContent))row.remove()
    for(const name of o.names){
      let row=[...list.children].find(e=>e.firstElementChild.textContent===name)
      if(!row){
        row=document.createElement('div')
        row.append(document.createElement('b'),document.createElement('small'),document.createElement('button'))
        row.firstElementChild.textContent=name;list.append(row)
      }
      const self=name===o.name,p=peers.find(p=>p.name===name),talking=p&&v.speaking.has(p.id)
      row.classList.toggle('myRow',self);row.classList.toggle('speaking',!!talking)
      row.children[1].textContent=self?'나':!p?'':p.muted?'소리 끔':p.blocked?'재생 대기':p.pc?.connectionState==='failed'?'연결 실패':!p.connected?'연결 중':talking?'말하는 중':'음성 참여'
      const b=/** @type {HTMLButtonElement} */(row.lastElementChild)
      b.hidden=!p
      if(p){
        b.textContent=p.muted?'소리 켜기':'소리 끄기';b.setAttribute('aria-label',name+' '+b.textContent)
        b.onclick=()=>v.mutePeer(p.id,!p.muted)
      }
    }
  }
  arrive(p){
    const o=this.online
    if(!o.id)return
    // Distant players arrive as map dots before their full poses. On a return
    // trip, give priority to pilots already waiting there, even for the host.
    const returning=o.id===this.lastId
    staggerSpawn(p,o,returning)
    this.returningLife=returning?p.life:null
    this.staggerUntil=performance.now()+2300
  }
  update(p,dt){
    const o=this.online
    if(!o.id)return
    if(!this.game.games?.mode&&this.staggerUntil>performance.now()){
      if(Math.abs(p.speed)>.1||p.walking)this.staggerUntil=0
      else if(staggerSpawn(p,o,this.returningLife===p.life)){
        this.game.cam.snap(p);this.game.warp=true;this.staggerUntil=0
      }
    }
    o.update(p,dt,!this.game.paused&&!this.game.photo)
    if(this.game.ui.tab==='map'&&!(this.nextMap>performance.now())){
      this.nextMap=performance.now()+230;this.game.ui.maps.draw()
    }
  }
  clearTags(){
    for(const tag of this.tags.values())tag.remove()
    this.tags.clear()
  }
  draw(matrix){
    const o=this.online
    if(!o.id)return
    const me=this.game.player,first=this.game.cam.mode>=2
    const visible=new Set(),placed=[]
    const paint=(id,p,name,self)=>{
      if(!self&&(!p.ready||distance(me,p)>205))return
      const pt=tagPoint(p,matrix)
      if(!pt)return
      let tag=this.tags.get(id)
      if(!tag){
        tag=document.createElement('span');tag.className=self?'self':'peer'
        tag.textContent=name;el('nameTags').append(tag);this.tags.set(id,tag)
      }
      const it=o.tag?.it===id
      const display=it?'술래 · '+name:name
      if(tag.firstChild.nodeValue!==display)tag.firstChild.nodeValue=display
      const speech=this.game.chat.bubble(id)
      let balloon=tag.querySelector('em')
      if(speech){
        if(!balloon){balloon=document.createElement('em');tag.append(balloon)}
        if(balloon.textContent!==speech)balloon.textContent=speech
      }else if(balloon)balloon.remove()
      tag.classList.toggle('it',it)
      tag.classList.toggle('speaking',this.voice.speaking.has(id))
      const {x,y}=tagSlot((pt.x+1)*innerWidth/2,(1-pt.y)*innerHeight/2,display,placed,innerWidth,innerHeight,speech)
      tag.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)'
      visible.add(id)
    }
    if(!first)paint(o.id,me,o.name,true)
    el('selfName').hidden=!first
    if(first)write('selfName',o.name)
    for(const p of o.peers.values())paint(p.id,p,p.name,false)
    for(const [id,tag] of this.tags)if(!visible.has(id)){tag.remove();this.tags.delete(id)}
  }
}
