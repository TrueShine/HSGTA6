import {Maps} from './map.js'
import {bindInspection} from './vehicle-inspection.js'
import {eventCards,eventHelp,finishPanel} from './event-panels.js'
import {onFair,fairPlace} from './fair.js'
import {mountTypes} from './mounts.js'
import {openWardrobe} from './wardrobe.js'
import {reloadTime} from './cannon.js'
import {clockText,formatDistance} from './journey.js'
import {distance,screenPoint,clamp} from './math.js'
import {vehicleNames,paintOptions,randomPaint,garageId,garageCar} from './actors.js'
import {registrationFor,normalizePlate,platePreferences} from './registration.js'
import {SPAWN} from './driver.js'
import {skies} from './renderer.js'
import {starts} from './showcase.js'
import {fleet,specialFleet,isSpecial,isAircraft,isConvertible,canLoop,electricCar,isExotic} from './fleet.js'
import {collectionSize,fullName} from './discoveries.js'
import {onSkidpad} from './practice-nav.js'
import {jetPlace,onJetfield} from './jetfield.js'
import {onField} from './airfield.js'
import {onPark,parkPlace} from './stunt-park.js'
import {buyeong505,nearBuyeong505} from './apartments.js'
import {parkHUD,parkLane} from './stunt-panel.js'
import {onRocketPad,nearRocketPad,loopLine} from './rocket-pad.js'
import {showNames,shows} from './rocket-show.js'
import {garagePreferences,canTune} from './tuning.js'
import {setWorkshop,workshopButton,workshopView,updateWorkshop} from './workshop.js'

const garageModels={
  sport:{make:'기아',year:'2021 · DL3'},police:{make:'기타',year:'112 · 순찰차'},...fleet,...specialFleet,
  sportage:{make:'기아',year:'4세대 · QL'},morning:{make:'기아',year:'2세대 · TA'},
  x5:{make:'기타',year:'2024 · G05'},rexton:{make:'기타',year:'2022 · Q250'},countryman:{make:'기타',year:'2022 · F60'},
  sedan:{make:'기타',year:'SEDAN'},compact:{make:'기타',year:'COMPACT'},suv:{make:'기타',year:'SUV'},
  truck:{make:'기타',year:'TRUCK'},bus:{make:'기타',year:'농어촌버스 · 220'}
}

export const el=id=>document.getElementById(id)
const svg={
  movie:'M2 6h13v12H2zM15 10l7-4v12l-7-4',
  lens:'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  grid:'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18',
  fold:'M6 9l6 6 6-6',
  play:'M7 4l13 8L7 20z',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  wheel:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M3 9h18M10 21l-1-6-6-3m11 9 1-6 6-3M13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  bumper:'M2 15h20v4H2zM4 15v-3q0-4 5-4h2l2 3h4q3 0 3 4M7 8V2m0 0h5l-2 1.5L12 5H7m1 14v2m8-2v2M15 11l2-4m-1.6 0 3 1',
  horse:'M4 21c0-6 5-5 6-10l-4 3-3-3 5-6 1-3 3 2c6 0 9 6 9 17H4ZM12 4c5 4 2 8 4 12M9 8h.1M4.5 9l3 3',
  coaster:'M2 18h9c4 0 7-4 7-8a6 6 0 0 0-12 0c0 5 5 8 11 8h5M5 18v3m14-3v3M15 2l5 4-2 3-5-4z',
  fighter:'M12 2l2 7 7 5v2l-7-2 2 7-4-2-4 2 2-7-7 2v-2l7-5z',
  stunt:'M2 20h20M2 17l8-6v6zM5 9l3-3m3-2 3-1m3 1 3 3m0-4v4h-4m-1 10 7-3v3z',
  sunset:'M2 16h20M6 20h12M6 14a6 6 0 0 1 12 0M12 6V3M3 6l2 2m14 0 2-2',
  chat:'M3 4h18v13H9l-6 4ZM7 9h10M7 13h6',
  group:'M14.5 21v-2.2A4.8 4.8 0 0 0 9.7 14H6a4.8 4.8 0 0 0-4.8 4.8V21M11.8 7.4a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 3.7a3.9 3.9 0 0 1 0 7.4M17.6 14.2c3 .3 5 2.1 5 5V21',
  mic:'M9 5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0ZM5 10v1a7 7 0 1 0 14 0v-1M12 18v4M9 22h6',
  siren:'M5 19v-5a7 7 0 1 1 14 0v5M2 20h20M12 2v2M4 4l1.6 1.6M20 4l-1.6 1.6M9 14a3 3 0 0 1 3-3',
  go:'M3 12h17M13 5l7 7-7 7',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  rain:'M5 14a4 4 0 0 1 0-8 6 6 0 0 1 11-1 5 5 0 0 1 2 9M9 13l-1 3m5-3-1 3m5-3-1 3M6 19l-.5 1m6-1-.5 1m6-1-.5 1',
  flag:'M5 21V4c6-5 9 5 15 0v10c-6 5-9-5-15 0',
  pause:'M8 5v14M16 5v14',
  mute:'M3 9v6h4l5 4V5L7 9H3Zm13 1 5 5m0-5-5 5',
  sound:'M2 9v6h4l5 4V5L6 9H2Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  expand:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
  previous:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
  close:'M5 5l14 14M5 19 19 5',bolt:'M14 2 4 14h7l-1 8 10-12h-7Z',
  locate:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M12 11v2',
  left:'M15 5 8 12l7 7',right:'M9 5l7 7-7 7',up:'M5 15l7-7 7 7'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+svg[k]+'" '+(k==='pause'?'style="stroke-width:4"':'')+'/></svg>'
const pad=n=>String(n).padStart(2,'0')
const write=(id,value)=>{const e=el(id);if(e.textContent!==value)e.textContent=value}
const btn=(text,action,primary=false)=>'<button class="btn '+(primary?'primary':'')+'" data-action="'+action+'">'+text+'</button>'
const escapeText=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const bindings=[['W A S D','주행 · 걷기'],['Shift','부스트 · 달리기'],['Space','핸드브레이크 · 점프'],['조향 + Space','주행 중 드리프트'],['F','승하차 · 동승'],['Q','도보 공격 · 탱크 주포'],['K','옷장'],['R / T','도로 복귀 · 차체 수리'],['드래그','시점 회전'],['C / V','1인칭 등 시점 변경 · 뒤 보기'],['H / N','경적 또는 순찰차 사이렌 · 음향'],['B / P','날씨 · 사진 모드'],['L','최근 12초 리플레이'],['M / J / G','지도 · 미션 · 차고']]
bindings.push(['O','정차 후 오픈카 지붕 열기 · 닫기'],['X','360° 루프 출발선 이동 · 정차 후 방향 전환'],['E / Q','이착륙 · 로드스터 킥플립'],['Q','탱크 주포 발사'],['Shift / Space','비행 중 상승 · 하강'],['1 / 2 / 3 / 4','시연 코스 변경'])
function missionRow(number,title,description,details,action){
  return '<div class="row"><span class="num">'+number+'</span><h3>'+title+'</h3><p>'+description+'</p>'+
    '<small>'+details.map(text=>'<span>'+text+'</span>').join('')+'</small>'+action+'</div>'
}
function makeDial(){
  const pt=(f,r)=>{const a=(148+244*f)*Math.PI/180;return [125+r*Math.cos(a),122+r*Math.sin(a)].join(' ')}
  let html=''
  for(let i=0;i<=48;i++){
    const a=i/48,long=i%6===0
    const c=i>=41?'#ff7052':long?'#fff':'#c4cdd2'
    html+='<path stroke="'+c+'" stroke-width="'+(long?2.5:1.4)+'" d="M'+pt(a,long?91:97)+' L'+pt(a,102)+'"/>'
    if(long){
      const [x,y]=pt(a,80).split(' ')
      html+='<text x="'+x+'" y="'+(+y+4)+'" text-anchor="middle" fill="'+c+'" style="font:italic 800 14px Barlow,sans-serif">'+(i/6)+'</text>'
    }
  }
  const path='M'+pt(0,110)+' A110 110 0 1 1 '+pt(1,110)
  html+='<path d="'+path+'" fill="none" stroke="#f1f5fa45" stroke-width="6"/><path id="rpm" d="'+path+'" fill="none" stroke="#d6fb55" stroke-width="6" pathLength="100" stroke-dasharray="12 100"/>'
  el('dial').innerHTML=html
}
export class UI {
  constructor(game){
    this.g=game;this.j=game.journey;this.p=game.player;this.tab=null
    this.pick=this.j.places[0]
    this.maps=new Maps(game.world,this.j,el('minimap'),el('bigmap'),p=>this.select(p),()=>{
      if(this.tab==='start')write('pickHint','화순읍 안에서 도로와 가까운 곳을 골라 주세요')
      else this.toast('화순읍 안에서 도로와 가까운 곳을 골라 주세요')
    })
    document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.getAttribute('data-icon')))
    el('startModes').innerHTML=starts.map(s=>'<button data-tour="'+s.id+'">'+icon(s.icon)+'<span>'+s.name+'</span></button>').join('')
    makeDial()
    document.addEventListener('click',event=>{
      if(!(event.target instanceof Element))return
      const target=event.target.closest('button')
      if(!target)return
      const d=target.dataset
      if(d.action){
        game.action(d.action)
        // A mouse click on a HUD control should return Enter to room chat.
        // Retain keyboard focus for Tab/Enter users and for open dialogs.
        if(event.detail&&target.closest('#hud')&&document.activeElement===target&&!game.paused)
          game.canvas.focus({preventScroll:true})
      }
      if(d.tab)this.open(d.tab)
      if(d.tour&&this.tab==='start'){
        const mode=starts.find(s=>s.id===d.tour)
        const point=this.j.places.find(p=>p.id===mode.place)
        if(this.select(point,mode))this.maps.center(point)
      }
      if(d.place&&this.select(this.j.places.find(p=>p.id===d.place)))this.maps.center(this.pick)
      if(d.start&&!game.games?.mode&&!this.p.fair&&!this.p.riding&&!game.rides?.pending){this.close();this.j.start(d.start)}
      if(d.vehicle)this.selectCar(d.vehicle)
      if(d.mount)this.selectAnimal(d.mount)
      if(d.paint)this.selectCar(this.vehicle,d.paint)
      if(d.make)this.filterMake(d.make)
      if(d.rotate)this.rotateCar(Number(d.rotate)*Math.PI/4)
      if(d.sky){game.weather=+d.sky;this.settings();this.weather()}
    })
    window.addEventListener('resize',()=>{
      if(this.tab==='map'||this.tab==='start')this.maps.draw()
      if(['start','garage','wardrobe'].includes(this.tab))this.g.preview=true
    })
    this.weather()
  }
  toast(text){
    if(!text)return
    clearTimeout(this.timer);write('toast',text);el('toast').classList.add('visible')
    this.timer=setTimeout(()=>el('toast').classList.remove('visible'),2200)
  }
  weather(){
    el('weather').firstElementChild.innerHTML=icon(skies[this.g.weather].icon)
    const sky=skies[this.g.weather]
    el('weatherPick').innerHTML=icon(sky.icon)+'<span>'+sky.name+'</span>'
    el('sound').firstElementChild.innerHTML=icon(this.g.sound.enabled?'sound':'mute')
    const label=this.g.sound.enabled?'소리 끄기':'소리 켜기'
    el('sound').setAttribute('aria-label',label);el('sound').title=label+' (N)'
  }
  open(tab) {
    if(this.p.fair&&tab!=='pause')return
    if(this.p.riding&&['missions','garage'].includes(tab))return
    if(tab==='garage'&&this.g.games?.mode)tab='missions'
    this.dismissInspection()
    this.g.input?.clear()
    this.tab=tab;this.g.paused=true
    el('overlay').hidden=false
    const launch=tab==='start'
    el('overlay').classList.toggle('starting',launch)
    el('menu').setAttribute('aria-label',launch?'화순읍 출발 위치 선택':'화순 드라이브 메뉴')
    el('recenter').setAttribute('aria-label',launch?'출발 위치로 이동':'내 위치')
    el('hud').inert=true
    document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.getAttribute('data-tab')===tab))
    el('pane').hidden=tab==='map'||launch;el('mapPane').hidden=!el('pane').hidden
    el('pane').classList.toggle('showroom',tab==='garage')
    el('pane').classList.toggle('dressing',tab==='wardrobe')
    el('pane').scrollTop=0
    if(launch){
      el('startScene').prepend(this.g.canvas)
      this.largeMap=false
      this.select(this.j.places[0])
      this.maps.open(this.p,true)
    }
    if(tab==='map'){
      this.select(this.j.target||this.j.places.reduce((a,b)=>distance(a,this.p)<distance(b,this.p)?a:b))
      this.maps.open(this.p)
    }
    if(tab==='missions')this.missions()
    if(tab==='wardrobe')openWardrobe(this)
    if(tab==='garage'){
      this.vehicle=garageId(this.p);this.color=this.p.color;this.numbers=new Map()
      if(this.p.registration)this.numbers.set(this.vehicle,this.p.registration)
      this.garage()
    }
    if(tab==='pause')this.settings()
    if(tab==='result')this.result()
    if(tab==='eventResult')el('pane').innerHTML=finishPanel(this.g.games.events.result,btn,escapeText)
  }
  dismissInspection(){
    this.inspect=null
    if(!this.inspection)return
    this.inspection=''
    const dialog=/** @type {HTMLDialogElement} */(el('carInspection'))
    if(dialog?.open)dialog.close()
  }
  close(){
    this.dismissInspection()
    if(this.tab==='start'){
      document.body.prepend(this.g.canvas)
      el('mapPane').classList.remove('wide')
    }
    this.tab=null;el('overlay').hidden=true;el('overlay').classList.remove('starting')
    el('hud').inert=false;this.g.paused=false;this.g.preview=false;this.g.input.clear()
    el('game').focus({preventScroll:true})
  }
  expandMap(){
    this.largeMap=!this.largeMap
    el('mapPane').classList.toggle('wide',this.largeMap)
    el('wideMap').setAttribute('aria-expanded',String(this.largeMap))
    el('wideMap').setAttribute('aria-label',this.largeMap?'미리보기로 돌아가기':'지도 크게 보기')
    el('wideMap').innerHTML=icon(this.largeMap?'close':'expand')
    this.maps.draw()
    this.g.preview=true
  }
  select(p,mode=starts[0]){
    if(this.tab==='start'){
      const spawn=p.id==='gwang'?SPAWN:this.p.roadSpot(p,p.heading,true)
      if(!spawn){write('pickHint','차량을 놓을 수 있는 다른 도로를 골라 주세요');return false}
      if(p.id==='fighter')mode=starts.find(s=>s.id==='fighter')
      this.pick=p;this.spawn=spawn
      this.mode=mode
      this.g.previewAngle=0;this.g.previewTime=0
      this.maps.selected={...p,...spawn}
      write('startVehicle',mode.title||(!p.vehicle&&this.p.type==='sport'?'2021 K5':vehicleNames[p.vehicle||this.p.type]))
      write('startDetail',mode.detail||'화순읍 · '+p.name)
      el('featureTitle').classList.toggle('model',!mode.title&&!p.vehicle&&this.p.type==='sport')
      for(const b of el('startModes').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.tour===mode.id))
      const ri=p.id==='bu505'?buyeong505.building:p.id==='bu5'?'만연리':this.g.world.village(spawn.x,spawn.z)
      const desc=p.road&&p.road!==p.name?' · '+escapeText(p.road):''
      const driftHint=matchMedia('(pointer:coarse)').matches?'조향하며 드리프트 버튼을 길게 누르세요':'조향하며 Space를 길게 누르세요'
      write('pickHint',mode.hint?mode.hint:p.vehicle==='fighter'?'활주 이륙 버튼을 누르거나 시속 130km까지 가속하세요':
        p.vehicle==='plane'?'경비행기로 출발 · 시속 76km까지 가속한 뒤 공중 링 4개를 통과하세요':
        p.vehicle==='helicopter'?'헬기로 출발 · 수직으로 이륙한 뒤 앞쪽의 링을 따라가세요':
        p.vehicle==='tank'?'탱크로 출발 · 좌우로 조준해 표적 5개를 맞히세요':
        p.id==='fair'?'주차장에서 기구를 선택하세요. 1인칭으로도 탈 수 있습니다':
        p.id==='stunt'?'가속해 링을 통과하고 과녁 안에 착지하세요. 출발선에서 세 코스를 바꿀 수 있습니다.':
        p.id==='bu505'?'505동 집 모양 표지가 보이는 곳에서 출발합니다':
        p.id==='practice'?'고가를 건너면 한양립스 앞 연습 코스로 이어집니다':
        p.id==='drift'?'시속 25km 이상에서 '+driftHint:
        p.id==='loop'?'직접 조향하며 가속하세요. 속도가 부족하면 트랙에서 떨어집니다':
        p.offset>5?'가까운 도로로 '+formatDistance(p.offset)+' 이동했습니다':'지도에서 원하는 출발 지점을 눌러 보세요')
      el('selected').innerHTML='<div><div class="kicker">출발 위치</div><h2>'+escapeText(p.name)+'</h2><p>화순읍 · '+escapeText(ri)+desc+'</p></div>'
      write('placeCount',this.j.places.length+'곳')
      if(!el('placeList').querySelector('.departure')){
        const area=q=>q.id==='bu505'?'505동':q.id==='bu5'?'503동':this.g.world.village(q.x,q.z)
        el('placeList').innerHTML='<button data-action="show" class="rocketStart"><i>↗</i><span>로드스터 시연장</span><small>한양립스 서킷 옆</small></button>'+
          this.j.places.map((q,i)=>'<button class="departure" data-place="'+q.id+'"><i>'+pad(i+1)+'</i><span>'+escapeText(q.name)+'</span><small>'+escapeText(area(q))+'</small></button>').join('')
      }
      for(const b of el('placeList').querySelectorAll('[data-place]')){
        const chosen=b.getAttribute('data-place')===p.id
        b.classList.toggle('active',chosen);b.setAttribute('aria-pressed',String(chosen))
      }
      this.g.preview=true
      return true
    }
    this.pick=p;this.maps.selected=p
    const launch=p.vehicle?vehicleNames[p.vehicle]+' 탑승':'바로 이동'
    const area=p.id==='bu505'?buyeong505.building:'HWASUN-EUP'
    el('selected').innerHTML='<div><div class="kicker">'+escapeText(area)+'</div><h2>'+escapeText(p.name)+'</h2><p>'+formatDistance(distance(this.p,p))+' · '+this.j.visited.size+'/'+this.j.places.length+'곳 방문</p></div><div class="buttons">'+btn('길 안내','navigate',!p.vehicle)+btn(launch,'travel',!!p.vehicle)+'</div>'
    const scroll=el('placeList').scrollTop
    el('placeList').innerHTML=(this.j.target?btn('경로 해제','cancel'):'')+this.j.places.map(q=>'<button data-place="'+q.id+'" class="'+(q===p?'active':'')+'"><span>'+(this.j.visited.has(q.id)?'✓ ':'')+escapeText(q.name)+'</span><small>'+formatDistance(distance(this.p,q))+'</small></button>').join('')
    el('placeList').scrollTop=scroll
    return true
  }
  missions(){
    const j=this.j,play=this.g.games
    if(play?.events?.active){el('pane').innerHTML=eventHelp(play,btn);return}
    if(play?.mode){
      const help=play.cab?'노란 표시에서 승객을 태우고 초록 표시에서 내려 주세요. 두 곳 모두 1초간 정차해야 합니다.':'순찰차가 다른 참가 차에 부딪치면 술래가 바뀝니다. 바뀐 후 3초간은 태그할 수 없습니다.'
      el('pane').innerHTML='<div class="kicker">HWASUN DRIVE</div><h2>'+play.title+'</h2><p>'+help+'</p>'+
        '<p>'+(play.mode==='solo'?'연습 시간은 메뉴에서도 흐릅니다.':'참가자와 순위는 온라인 메뉴에서 볼 수 있습니다. 경기 시간은 계속 흐릅니다.')+'</p>'+
        '<div class="buttons">'+btn('계속 주행','resume',true)+(play.mode==='solo'?btn('다시 연습','soloTaxi'):btn('참가 현황','room'))+btn('대결 종료','quitMatch')+'</div>'
      return
    }
    el('pane').innerHTML='<div class="kicker">CHALLENGES</div><h2>화순읍 미션</h2><p>선택한 코스의 출발 지점으로 이동합니다. 최고 기록은 이 기기에 저장됩니다.</p>'+
      (j.active?'<div class="buttons">'+btn('미션 계속','resume',true)+btn('미션 종료','cancel')+'</div>':'')+
      eventCards(j.records,btn)+
      '<div class="matchChoices"><section><small>온라인 · 2–10명</small><h3>순찰차 술래잡기</h3><p>한양립스 서킷에서 출발합니다. 순찰차와 부딪치면 다음 술래! 3초간 다시 잡히지 않습니다.</p><div>'+btn('술래잡기 참가','joinTag',true)+'</div></section>'+
      '<section><small>3분 · 운행 수입 순위</small><h3>화순 택시 대결</h3><p>광덕로에서 출발해 승객을 목적지까지 데려다주세요. 탈 때와 내릴 때 1초씩 정차하세요.</p><div>'+btn('온라인 대결','joinTaxi',true)+btn('혼자 연습','soloTaxi')+'</div></section></div>'+
      missionRow('↗','로드스터 시연장','한양립스 서킷 옆에서 차량 5대를 뛰어넘고 수직 램프에 도전하세요.',
        ['킥플립','수직 램프','0–60 mph'],btn('시연','show'))+
      j.missions.map((m,i)=>{
        const details=[m.kind,m.targets.length+'개 지점','목표 '+clockText(m.goal)]
        if(m.id==='practice')details.push(j.ghost.best?'고스트 '+clockText(j.ghost.best):'완주 시 고스트 저장')
        if(j.records[m.id])details.push('최고 '+clockText(j.records[m.id]))
        const action='<button class="btn '+(i===0?'primary':'')+'" data-start="'+m.id+'">'+(m===j.active?'다시 시작':'시작')+'</button>'
        return missionRow(pad(i+1),m.title,m.desc,details,action)
      }).join('')
  }
  result(){
    const r=this.j.result
    if(!r)return
    el('pane').innerHTML='<div class="kicker">FINISH</div><h2>'+r.mission.title+' 완주</h2><p>'+(r.best?'새로운 최고 기록입니다.':'최고 기록 '+clockText(r.record))+'</p><div class="wordmark" style="font-size:72px;margin:36px 0">'+clockText(r.time)+'</div><div class="buttons">'+btn('자유 주행','resume',true)+'<button class="btn" data-start="'+r.mission.id+'">다시 도전</button><button class="btn" data-tab="missions">다른 미션</button></div>'
  }
  garage(){
    // Keep the carousel and scroll positions alive when the paint or car changes.
    this.inspection='';this.garageLift=0
    this.garageAngle=0;this.garageInside=false;this.garageLook=0;this.garagePitch=.16
    this.customizing=false;this.beforeTune=null
    this.garageTunes=new Map([[this.vehicle,canTune(this.vehicle)?this.p.tune||0:0]])
    this.garagePaints=new Map([[this.vehicle,this.color]])
    const entries=Object.entries(garageModels)
    const groups=['전체','동물','현대','기아','기타','전기','희귀','오픈카','특수']
    const animals=Object.entries(mountTypes).map(([kind,s])=>'<button class="choice" data-mount="'+kind+'" aria-pressed="false" hidden><small>'+
      Math.round(s.sprint*3.6)+' km/h</small>'+s.name+'</button>').join('')
    const count=this.g.finds.found.size
    const carButtons=entries.map(([id,car])=>{
      const rare=isExotic(id),locked=!this.g.finds.available(id)
      const label=isConvertible(id)?car.make:rare?car.make+(locked?' · 미등록':' · 보유'):car.year
      return '<button class="choice'+(rare?' exotic':'')+'" data-vehicle="'+id+'" aria-pressed="false"><small>'+label+'</small>'+vehicleNames[id]+'</button>'
    }).join('')
    const makes=groups.map((name,i)=>{
      const progress=name==='희귀'?'<small>'+count+'/'+collectionSize+'</small>':''
      return '<button data-make="'+name+'" aria-pressed="'+(i===0)+'">'+name+progress+'</button>'
    }).join('')
    el('pane').innerHTML='<div class="garage">'+
      '<section class="inventory"><div class="kicker">GARAGE</div><h2>차고 <span>'+entries.length+'대</span><small>희귀 '+count+' / '+collectionSize+'</small></h2>'+
      '<div class="makes" role="group" aria-label="차량 분류">'+makes+'</div>'+
      '<div class="choices" id="vehicleList" role="group" aria-label="탈것 선택">'+animals+carButtons+'</div></section>'+
      workshopView+'<section class="vehiclePreview"><div class="turntable"><canvas id="garageScene" tabindex="0" aria-label="차량 미리보기. 좌우로 밀거나 방향키로 회전"></canvas>'+workshopButton+
      '<div id="garageView" role="group" aria-label="미리보기 시점"><button id="garageOuter" aria-pressed="true">외관</button><button id="garageInner" aria-pressed="false">'+icon('wheel')+'운전석</button></div>'+
      '<button id="inspectCar" title="자세히 보기" aria-label="차량 자세히 보기">'+icon('expand')+'</button>'+
      '<button data-rotate="-1" aria-label="왼쪽으로 회전">‹</button><button data-rotate="1" aria-label="오른쪽으로 회전">›</button></div>'+
      '<div class="modelName" aria-live="polite"><div><small id="modelYear"></small><h3 id="modelTitle"></h3></div><details class="plateEditor"><summary aria-label="번호판 편집"><b id="modelPlate"></b> ✎</summary><div class="plateFields"><label for="plateText">차량번호</label><input id="plateText" autocomplete="off" maxlength="20" aria-describedby="plateHint"><small id="plateHint" role="status"></small><div><button type="button" id="randomPlate">무작위</button><button type="button" id="resetPlate">자동 복원</button><button type="button" id="plateDone">완료</button></div></div></details></div>'+
      '<div class="swatches" id="vehiclePaint" role="group" aria-label="차체 색상"></div>'+
      '<p class="garageNote" id="garageNote"></p>'+
      '<div class="buttons"><button class="btn primary" data-action="saddle" hidden></button>'+btn('이 차량으로 출발','choose',true)+btn('현재 차량 수리','repair')+btn('시연장으로','show')+btn('360° 루프','loop')+
      '<button class="btn" data-action="park" title="저장하고 스턴트 파크로 이동" hidden>스턴트 파크</button><button class="btn" id="cancelTuning" hidden>취소</button></div></section></div>'
    el('garageOuter').onclick=()=>this.garageView(false)
    el('garageInner').onclick=()=>this.garageView(true)
    el('openTuning').onclick=()=>{
      if(this.garageInside)this.garageView(false)
      this.workshop(true)
    }
    el('cancelTuning').onclick=()=>this.workshop(false)
    const input=/** @type {HTMLInputElement} */(el('plateText'))
    const applyNumber=value=>{
      this.number=value
      this.numbers.set(this.vehicle,value)
      if(!this.customizing&&garageId(this.p)===this.vehicle){
        this.p.registration=value
        if(this.p.walking&&this.p.car)this.p.car.registration=value
      }
      write('modelPlate',value)
      this.g.preview=true
    }
    const edit=()=>{
      const number=normalizePlate(this.vehicle,input.value)
      input.setAttribute('aria-invalid',String(!number))
      el('plateDone').toggleAttribute('disabled',!number)
      if(number){
        if(this.customizing)this.beforeTune.plateAction='set'
        else platePreferences.set(this.vehicle,number)
        applyNumber(number)
      }
      write('plateHint',number?(this.customizing?'튜닝 저장 시 적용됩니다':'앞뒤 번호판에 적용됨'):this.vehicle==='bus'?'예시 · 전남 72바 1234 또는 광주 72바 1234':'예시 · 12가 3456 또는 123가 4567')
      el('pane').querySelector('[data-action="choose"]').toggleAttribute('disabled',!number||!this.g.finds.available(this.vehicle))
      el('pane').querySelector('[data-action="park"]').toggleAttribute('disabled',!number||!this.g.finds.available(this.vehicle))
      el('pane').querySelector('[data-action="loop"]').toggleAttribute('disabled',!number||!this.g.finds.available(this.vehicle))
    }
    input.oninput=e=>{if(!('isComposing' in e&&e.isComposing))edit()}
    input.addEventListener('compositionend',edit)
    input.onkeydown=e=>{
      e.stopPropagation()
      if(e.key==='Enter'&&!e.isComposing&&normalizePlate(this.vehicle,input.value))input.closest('details').open=false
    }
    input.onkeyup=e=>e.stopPropagation()
    el('plateDone').onclick=()=>{input.closest('details').open=false}
    el('randomPlate').onclick=()=>{input.value=registrationFor(this.vehicle,'220');edit()}
    el('resetPlate').onclick=()=>{
      if(this.customizing)this.beforeTune.plateAction='reset'
      else platePreferences.reset(this.vehicle)
      applyNumber(registrationFor(this.vehicle,'220'))
      this.selectCar(this.vehicle,this.color)
    }
    const scene=el('garageScene')
    this.inspect=bindInspection(this,scene,icon)
    let pointer,last,lastY
    scene.onpointerdown=e=>{
      if(!e.isPrimary)return
      pointer=e.pointerId;last=e.clientX;lastY=e.clientY;scene.setPointerCapture(pointer)
    }
    scene.onpointermove=e=>{
      if(pointer!==e.pointerId)return
      const dx=(e.clientX-last)/scene.clientWidth,dy=(e.clientY-lastY)/scene.clientHeight
      this.rotateCar(this.garageInside?-dx*2.6:dx*Math.PI*2,-dy*1.1)
      last=e.clientX;lastY=e.clientY
    }
    scene.onlostpointercapture=()=>{pointer=undefined}
    scene.onkeydown=e=>{
      if(e.code==='ArrowLeft'||e.code==='ArrowRight')this.rotateCar(e.code==='ArrowRight'?Math.PI/8:-Math.PI/8)
      else if((this.inspection||this.garageInside)&&(e.code==='ArrowUp'||e.code==='ArrowDown')){
        const up=this.garageInside?-.10:.10
        this.rotateCar(0,e.code==='ArrowUp'?up:-up)
      }
      else return
      e.preventDefault()
    }
    this.selectCar(this.vehicle)
    if(this.p.mount)this.filterMake('동물')
    el('vehicleList').querySelector('.active')?.scrollIntoView({block:'nearest'})
  }
  workshop(open){
    setWorkshop(this,open)
  }
  filterMake(make){
    const matches=id=>make==='전체'||(make==='희귀'?isExotic(id):make==='전기'?electricCar(id):
      make==='오픈카'?isConvertible(id):make==='기타'?!isExotic(id)&&!isConvertible(id)&&!isSpecial(id)&&!['현대','기아'].includes(garageModels[id].make):garageModels[id].make===make)
    document.querySelectorAll('[data-make]').forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-make')===make)))
    const ranch=make==='동물'
    el('vehicleList').querySelectorAll('button').forEach(b=>b.hidden=b.dataset.mount?!ranch:ranch||!matches(b.dataset.vehicle))
    if(ranch)this.selectAnimal(this.animal||this.p.mount||'horse')
    else if(this.animal||!matches(this.vehicle))this.selectCar(matches(this.vehicle)?this.vehicle:Object.keys(garageModels).find(matches))
    el('vehicleList').scrollTop=0
    el('vehicleList').querySelector('.active')?.scrollIntoView({block:'nearest'})
  }
  garageView(inside){
    const scene=el('garageScene'),available=!this.animal&&!isSpecial(this.vehicle)
    this.garageInside=available&&inside
    this.garageLook=0;this.garagePitch=.16
    el('garageView').hidden=!available
    el('inspectCar').hidden=!available
    el('garageInner').setAttribute('aria-pressed',String(this.garageInside))
    el('garageOuter').setAttribute('aria-pressed',String(!this.garageInside))
    scene.setAttribute('aria-label',this.garageInside?'운전석 미리보기. 화면을 밀거나 방향키로 둘러보기':'외관 미리보기. 좌우로 밀거나 방향키로 회전')
    this.g.preview=true
  }
  rotateCar(turn,pitch=0){
    if(this.garageInside){
      this.garageLook=this.inspection?this.garageLook+turn:clamp(this.garageLook+turn,-1.63,1.63)
      this.garagePitch=clamp(this.garagePitch+pitch,-.29,.81)
    }else{
      this.garageAngle+=turn
      if(this.inspection)this.garageLift=clamp(this.garageLift+pitch,-.58,1.18)
    }
    this.g.preview=true
  }
  selectAnimal(kind){
    if(!Object.hasOwn(mountTypes,kind)||this.customizing)return
    const info=mountTypes[kind],pane=el('pane')
    this.animal=kind;this.garageView(false)
    for(const b of pane.querySelectorAll('[data-vehicle],[data-mount]')){
      const active=b.getAttribute('data-mount')===kind
      b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))
    }
    for(const b of pane.querySelectorAll('.vehiclePreview [data-action]'))b.toggleAttribute('hidden',b.getAttribute('data-action')!=='saddle')
    el('modelPlate').closest('details').hidden=true;el('vehiclePaint').hidden=true;el('openTuning').hidden=true
    write('modelYear','별빛 목장 · 최고 '+Math.round(info.sprint*3.6)+' km/h')
    write('modelTitle',info.name)
    write('garageNote','현재 위치에서 타고 달리거나 점프할 수 있어요. 내린 뒤 '+(document.documentElement.classList.contains('touchControls')?'일시정지 메뉴의 도로 복귀 버튼을':'R 키를')+' 누르면 주차한 차로 돌아갑니다.')
    pane.querySelector('[data-action="saddle"]').textContent=info.name+' 타기'
  }
  selectCar(id,paint=undefined){
    this.animal=''
    el('pane').querySelector('[data-action="saddle"]').setAttribute('hidden','')
    el('pane').querySelector('[data-action="choose"]').removeAttribute('hidden')
    const info=garageModels[id]
    const rare=isExotic(id),locked=!this.g.finds.available(id)
    const resetView=this.vehicle!==id||el('garageView').hidden||isSpecial(id)
    this.vehicle=id
    if(resetView)this.garageView(this.garageInside)
    const rocket=id==='roadster'
    const saved=garagePreferences.get(id)
    this.tune=this.garageTunes.get(id)??saved?.tune??0
    this.color=id==='police'?garageCar(id,paint).color:paint??this.garagePaints.get(id)??saved?.color??this.g.finds.found.get(id)??randomPaint(id,rare||id==='m4'||rocket||isSpecial(id)||isConvertible(id)?0:Math.random())
    this.garagePaints.set(id,this.color)
    if(!this.numbers.has(id))this.numbers.set(id,platePreferences.get(id)??registrationFor(id,'220'))
    this.number=this.numbers.get(id)
    el('modelPlate').closest('details').hidden=isSpecial(id)
    const plateInput=/** @type {HTMLInputElement} */(el('plateText'))
    plateInput.value=this.number
    plateInput.setAttribute('aria-invalid','false')
    el('plateDone').removeAttribute('disabled')
    write('plateHint',id==='bus'?'전남·광주 영업용 번호':'숫자 2~3자리 · 한글 한 글자 · 숫자 4자리')
    el('modelPlate').classList.toggle('commercial',id==='bus')
    write('modelYear',(info.make==='기타'?'':info.make+' · ')+info.year)
    write('modelTitle',vehicleNames[id]);write('modelPlate',this.number)
    el('modelPlate').classList.toggle('electric',electricCar(id))
    const box=el('vehiclePaint')
    box.hidden=id==='bus'||id==='police'
    const range=id==='fighter'?'fighter':id==='tank'||id==='apc'?'military':rare?'rare':id==='m4'||rocket?id:'normal'
    if(box.dataset.range!==range){
      const [colors,names]=paintOptions(id)
      box.dataset.range=range
      box.innerHTML=colors.map((c,i)=>'<button aria-label="'+names[i]+'" title="'+names[i]+
        '" data-paint="'+c+'" style="background-color:'+c+'"></button>').join('')
    }
    const drive=/** @type {HTMLButtonElement} */(el('pane').querySelector('[data-action="choose"]'))
    drive.disabled=locked
    el('pane').querySelector('[data-action="park"]').toggleAttribute('disabled',locked)
    drive.textContent=locked?'◇ 거리에서 타면 등록':'이 차량으로 출발'
    el('pane').querySelector('button[data-action="repair"]').toggleAttribute('hidden',rocket)
    el('pane').querySelector('button[data-action="show"]').toggleAttribute('hidden',!rocket)
    const loop=el('pane').querySelector('[data-action="loop"]')
    loop.toggleAttribute('hidden',locked||!canLoop(id));loop.toggleAttribute('disabled',locked||!canLoop(id))
    write('garageNote',id==='fighter'?'북서 전투기 기지에서 출발합니다. E 또는 활주 이륙 버튼을 누르고, 비행 중 다시 누르면 착륙합니다.':
      id==='plane'?'활주로에서 가속을 유지하면 76 km/h에 이륙합니다. E 또는 착륙 버튼으로 내려오세요.':
      id==='helicopter'?'E 또는 이륙 버튼으로 출발하세요. 비행 중에는 부스트로 상승, 드리프트로 하강합니다.':
      id==='tank'?'좌우로 차체를 돌려 조준하고 Q 또는 주포 발사 버튼을 누르세요.':
      isConvertible(id)?'정차 후 O 키나 지붕 버튼으로 지붕을 열고 닫을 수 있습니다.':id==='police'?'H 키나 모바일 사이렌 버튼으로 사이렌을 켜고 끌 수 있습니다.':rocket?'자유 주행 중 이륙과 킥플립이 가능합니다. 시연장은 한양립스 서킷 옆에 있습니다.':
      locked?'지도에서 금색 자동차를 찾으세요. 85m 안에서 H를 누르거나 차량 알림을 누르면 멈춥니다.':'차량을 바꾸면 미션이 끝나고 가까운 도로로 이동합니다.')
    for(const b of el('pane').querySelectorAll('button[data-vehicle],button[data-paint]')){
      const active=b.getAttribute('data-vehicle')===id||b.getAttribute('data-paint')===this.color
      b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))
    }
    updateWorkshop(this)
    this.g.preview=true
  }
  settings(){
    if(this.p.fair){
      const guide=this.g.fair.bumper?'WASD, 방향키 또는 조이스틱으로 운전하고 Space나 브레이크로 멈추세요. 온라인에서는 같은 방의 친구와 함께 탑니다.':'시점을 바꾸거나 드래그해서 주변을 둘러보세요.'
      el('pane').innerHTML='<div class="kicker">화순 별빛랜드</div><h2>'+escapeText(this.g.fair.active.ride.name)+'</h2><p>'+guide+'</p><div class="buttons">'+btn('계속 타기','resume',true)+(this.g.fair.bumper?btn('리플레이','replay'):'')+btn('내리기','leaveFair')+'</div>'
      return
    }
    const touch=matchMedia('(pointer:coarse)').matches||document.documentElement.classList.contains('touchControls')
    const controls=touch?[
      ['조이스틱','위로 가속 · 아래로 제동 및 후진'],['오른쪽 페달','가속 · 브레이크로 정차'],
      ['드리프트','차량 조향 중 길게 누르기'],['화면 드래그','시점 회전'],['하차 · 탑승','정차 후 차량에서 내리거나 타기'],
      ['달리기 · 점프','도보 및 동물 탑승 중 사용'],['공격','도보 중 펀치 또는 발차기'],['옷장','캐릭터 의상 선택'],
      ['지붕 버튼','정차 후 오픈카 지붕 개폐'],['360° 루프','직접 가속 · 조향 · 제동 / 다시 버튼으로 재도전']
    ]:bindings
    const available=!this.g.games.mode&&!this.p.riding&&!this.p.passenger
    const resume=this.p.mount?'계속 타기':this.p.walking?'계속 걷기':'계속 주행'
    const quick=btn(resume,'resume',true)+(available?btn('리플레이','replay')+btn('사진 모드','photo'):'')
    const weather=skies.map((s,i)=>'<button data-sky="'+i+'" aria-pressed="'+(i===this.g.weather)+'" class="btn '+(this.g.weather===i?'selected':'')+'">'+icon(s.icon)+s.name+'</button>').join('')
    const options=btn(this.g.sound.enabled?'소리 끄기':'소리 켜기','sound')+btn('화질 '+(this.g.ren.quality?'높음':'절전'),'quality')+
      btn('순찰차 추격 '+(this.g.patrol.enabled?'켜짐':'꺼짐'),'patrol')+btn('전체 화면','fullscreen')+
      (!this.p.riding?btn('도로 복귀','reset'):'')+(this.j.target?btn('경로 종료','cancel'):'')
    const guide=controls.map(([k,v])=>'<div class="binding"><kbd>'+k+'</kbd><b>'+v+'</b></div>').join('')
    el('pane').innerHTML='<div class="pauseHeader"><div><div class="kicker">PAUSED</div><h2>일시정지</h2></div><div class="buttons">'+quick+
      '</div></div><div class="settings"><div><h3>조작 방법</h3>'+guide+'</div><div class="preferences"><h3>시간과 날씨</h3><div class="choices weatherChoices">'+weather+
      '</div><h3>게임 설정</h3><div class="choices">'+options+'</div><p>전남광주통합특별시 화순군 화순읍<br>69.46 km² · 실제 도로 기반의 게임용 재구성</p>'+
      '<a href="/credits.html" target="_blank" rel="noopener">지도·지형 자료와 저작권 안내 ↗</a></div></div>'
  }
  rareCar(matrix){
    const finds=this.g.finds,p=this.p,car=finds.active
    const badge=/** @type {HTMLButtonElement} */(el('rareCar')),pin=el('rarePin')
    if(!badge||!pin)return
    const d=car?distance(p,car):Infinity
    const visible=!this.g.games?.mode&&!p.fair&&!onFair(p.x,p.z)&&car&&!p.demo&&!p.flight&&!car.done&&!car.impact&&d<(car.path?115:140)&&Math.abs((car.lift||0)-(p.lift||0))<2.4
    badge.hidden=!visible
    if(!visible){pin.hidden=true;return}
    const enter=p.walking&&p.nearCar()===car
    const stop=car.pullOver>0||!car.path||p.walking&&d<13
    const request=finds.canHail(p)
    const touch=matchMedia('(pointer:coarse)').matches
    badge.disabled=!enter&&!request
    write('rareName',fullName(car.type))
    write('rareDistance',Math.round(d)+' m')
    write('rareAction',enter?(touch?'탑승':'F 탑승'):stop?
      (car.speed>1.35?'감속 중':p.walking?'문 옆으로 이동':car.pullOver>0?'정차 '+Math.ceil(car.pullOver)+'초':'주차 중'):
      request?(touch?'눌러서 정차 요청':'H 정차 요청'):'희귀 차량')
    const spot=screenPoint(matrix,car.x,car.y+fleet[car.type].spec.height+.48,car.z)
    pin.hidden=spot.w<=0||Math.abs(spot.x)>.96||Math.abs(spot.y)>.89||d<2
    if(!pin.hidden){
      pin.style.left=(spot.x+1)*50+'%'
      pin.style.top=(1-spot.y)*50+'%'
    }
  }
  updateControls(){
    const p=this.p
    const foot=p.walking&&!p.mount&&!p.riding&&!p.fair
    const available=foot?p.nearCar():null
    const animal=foot&&!available&&this.g.fair?.nearAnimal?.()
    const shared=foot?this.g.rides?.near(available):null
    const label=p.mount?'내리기':!p.walking||p.riding?'하차':animal?'타기':shared?.seat==='passenger'?'동승':shared?'운전':available?'탑승':'내 차'
    const hud=el('hud')
    hud.classList.toggle('riding',!!p.riding)
    hud.classList.toggle('mounted',!!p.mount)
    el('boarding').hidden=!p.mount&&!animal&&!p.riding&&!shared&&(!available||available===p.car)
    if(p.mount)write('boarding',mountTypes[p.mount].name+' · '+Math.round(Math.abs(p.speed)*3.6)+' km/h')
    else if(animal)write('boarding',mountTypes[animal.mount].name+' · 탑승 가능')
    else if(p.riding)write('boarding',(this.g.rides.host?.name||'운전자')+'님과 동승 중')
    else if(shared)write('boarding',shared.name+'님 · '+(shared.full?'동승석 만석':shared.seat==='drive'?'차량 바꿔 타기':'조수석 동승'))
    else if(available&&available!==p.car)write('boarding',(available.patrol?'순찰차':vehicleNames[available.type])+' · 탑승 가능')
    write('enterLabel',label);write('getIn',label)
    const steer=p.mount||this.g.fair?.bumper
    if(this.touchWalking===p.walking&&this.steering===!!steer)return
    this.steering=!!steer
    // The stick stays under the same thumb. Jump and sprint change roles
    // when boarding, so release only the old buttons before the next frame.
    if(this.touchWalking!==undefined)this.g.input.clearButtons()
    el('speed').hidden=p.walking
    write('handbrake',p.walking?'점프':'제동')
    write('moveLabel',p.walking?'이동':'주행');write('sprintLabel',p.walking?'달리기':'부스트')
    write('slideLabel',p.walking?'점프':'드리프트')
    this.touchWalking=p.walking
    el('hud').classList.toggle('walking',p.walking)
    el('joystick').setAttribute('aria-label',p.walking&&!steer?'이동 조이스틱':'주행 조이스틱')
    write('stickHelp',p.walking&&!steer?'이동할 방향으로 미세요. 멀리 밀수록 빨리 걷습니다. 방향키로도 이동할 수 있습니다.':
      '좌우로 밀어 조향하고, 위로 밀어 가속하거나 아래로 밀어 제동·후진하세요. 방향키로도 조작할 수 있습니다.')
    el('boostButton').setAttribute('aria-label',p.walking?'달리기':'부스트')
    el('handbrake').setAttribute('aria-label',p.walking?'점프':'핸드브레이크')
  }
  rocketHUD(){
    const p=this.p,d=p.demo,f=p.flight
    const looping=f?.mode==='loop'
    const air=isAircraft(p.type)
    const free=(air||p.type==='roadster')&&!looping&&f?.mode!=='park'&&!parkLane(this.g)&&!p.walking&&!d&&!p.fall&&!p.wreck
    const flying=free&&!!f
    const invite=!this.g?.games?.mode&&canLoop(p.type)&&!d&&!p.fall&&!p.wreck&&!this.j.target&&nearRocketPad(p)&&el('rareCar').hidden
    if(this.invite!==invite){this.invite=invite;el('stageInvites').hidden=!invite}
    if(invite)write('loopInviteLabel',loopLine(p)?'반대편 출발':'360° 루프')
    const canopy=isConvertible(p.type)&&!p.walking&&!p.wreck&&!p.fall&&!f
    el('roofToggle').hidden=!canopy
    if(canopy)write('roofLabel',p.canopyTarget?'지붕 열기':'지붕 닫기')
    const runway=free&&!f&&p.type==='fighter'
    const mode=looping||p.fall?.loop?'loop':d?d.id:flying?'fly':runway?'runway':free?'car':''
    if(mode!==this.rocketMode){
      this.rocketMode=mode
      el('hud').classList.toggle('showing',!!d)
      el('hud').classList.toggle('flying',flying)
      el('hud').classList.toggle('runway',runway)
      el('hud').classList.toggle('looping',mode==='loop')
      el('showPanel').hidden=el('showActions').hidden=!d
      el('flightPanel').hidden=!free
      el('altitude').hidden=!flying
      if(d)for(const b of el('showLanes').querySelectorAll('button'))
        b.setAttribute('aria-pressed',String(b.dataset.action===d.id))
      if(!p.walking){
        write('sprintLabel',flying?'상승':runway?'추력 증가':'부스트')
        write('slideLabel',flying?'하강':runway?'제동':'드리프트')
        write('moveLabel',flying?'비행':runway?'활주':'주행')
        el('boostButton').setAttribute('aria-label',flying?'상승':runway?'추력 증가':'부스트')
      }
      write('driftButton',flying?'하강':'드리프트')
      el('driftButton').setAttribute('aria-label',flying?'하강':'드리프트 유지')
    }
    if(free){
      const landing=f?.mode==='landing',busy=f?.mode==='stunt'||f?.flip>0
      el('freeFlip').hidden=air
      write('flightLabel',landing?'착륙 취소':f?'착륙':p.takeoffRoll?'가속 취소':air&&p.type!=='helicopter'?'활주 이륙':'이륙')
      el('takeOff').toggleAttribute('disabled',busy)
      el('freeFlip').toggleAttribute('disabled',busy||landing)
      if(f)write('altitude','고도 '+Math.max(0,f.height).toFixed(1)+' m')
    }
    if(!d)return
    const wall=d.id==='ramp',launch=d.id==='launch'
    const ready=d.phase==='ready',done=d.phase==='done',hold=d.phase==='hold'
    const touch=matchMedia('(pointer:coarse)').matches
    const name=showNames[shows.indexOf(d.id)]
    const trigger=touch?'분사 버튼':'Q'
    let tip='',readout=''
    if(ready){
      tip=touch?'가속 페달로 출발하거나 자동 시연을 누르세요':'W로 직접 출발하거나 Q로 자동 시연'
      readout=wall?'180° 램프':launch?'0–60 mph':'차량 5대'
    }else if(launch){
      tip=done?'가속 시험 완료':d.phase==='brake'?'자동 제동 중':d.mph?'목표 속도 도달':'0–60 mph'
      readout=d.mph?'0–60 mph　'+d.mph.toFixed(2)+'초':Math.round(p.speed/.44704)+' mph'
    }else if(done||d.phase==='brake'){
      tip=wall?'수직 램프 착륙 성공':'차량 5대 통과 · 착륙 성공'
      readout='최고 '+d.peak.toFixed(1)+' m'
    }else if(d.phase==='air'){
      tip=wall?'자세 복원 중':'360° 킥플립'
      readout='높이 '+f.height.toFixed(1)+' m'
    }else if(hold){
      tip=(wall?'거꾸로 고정 · ':'점프선 도착 · ')+(d.armed?'분사 대기':trigger+'로 분사')
      readout=wall?'180°':'READY'
    }else{
      tip=d.entry?'직접 진입 · 자동 등반 중':d.armed?name+' · 자동 시연 중':(wall?'램프 끝에서 ':'점프선에서 ')+trigger+'로 분사'
      readout=wall&&p.pitch>0?Math.round(p.pitch*180/Math.PI)+'°':Math.round(p.speed*3.6)+' km/h'
    }
    write('showTip',tip);write('showValue',readout)
    write('fireLabel',done?'한 번 더':ready?'자동 시연':d.armed||d.phase==='brake'?'시연 중':hold?'분사':launch?'자동 가속':'분사 예약')
    el('showFire').toggleAttribute('disabled',!!d.armed||d.phase==='brake'||d.phase==='air')
  }
  cannonHUD(matrix){
    const {cannon,cam,games}=this.g
    const button=el('tankFire'),sight=el('tankSight')
    button.hidden=!cannon.enabled(this.p)||!!games.mode
    if(button.hidden){sight.hidden=true;return}
    const {reload,sight:aim}=cannon
    button.toggleAttribute('disabled',reload>0)
    write('tankLabel',reload>0?'장전 '+reload.toFixed(1):'주포 발사')
    button.style.setProperty('--loaded',Math.round(100*(1-reload/reloadTime))+'%')
    const pos=aim&&screenPoint(matrix,aim.point[0],aim.point[1],aim.point[2])
    sight.hidden=!pos||cam.rear||pos.w<.1||Math.abs(pos.x)>.97||Math.abs(pos.y)>.95
    if(!sight.hidden){
      sight.style.left=(50+50*pos.x)+'%';sight.style.top=(50-50*pos.y)+'%'
      sight.classList.toggle('target',aim.vehicle||aim.target)
      sight.classList.toggle('loading',reload>0)
    }
  }
  trainingHUD(){
    const {school,cannon,games}=this.g,p=this.p,range=cannon?.range
    const tank=p.type==='tank'&&range?.near(p)
    const panel=el('training')
    panel.hidden=!!(p.walking||p.fall||p.wreck||games.mode||this.j.active||this.j.target||!tank&&!school?.active)
    if(panel.hidden)return
    if(tank){
      write('trainingCount','명중 '+range.hits+'/'+range.total+' · '+range.score+'점')
      write('trainingInfo',range.shots?range.shots+'발 · '+range.elapsed.toFixed(1)+'초':document.documentElement.classList.contains('touchControls')?'좌우 조준 · 주포 발사':'A/D 조준 · Q 발사')
    }else{
      const next=school.gates[school.hits]
      write('trainingCount',school.complete?'통과 완료':'공중 링 '+school.hits+'/'+school.gates.length)
      write('trainingInfo',school.complete?school.elapsed.toFixed(1)+'초':!p.flight?(p.type==='fighter'?'130 km/h 이륙':p.type==='plane'?'76 km/h 이륙':'수직 이륙'):
        next.up?'18 m 상승':Math.round(distance(p,next))+' m · '+school.elapsed.toFixed(1)+'초')
    }
  }
  update(matrix,time){
    const p=this.p,j=this.j,g=this.g
    const instruments=!!g.cam?.seat&&!p.walking&&p.type!=='sport'&&!isSpecial(p.type)
    if(this.instruments!==instruments){
      this.instruments=instruments
      el('hud').classList.toggle('instruments',instruments)
    }
    if(g.cannon)this.cannonHUD(matrix)
    const siren=el('siren')
    siren.hidden=!p.patrol||p.walking||!!(p.fall||p.wreck)
    if(!siren.hidden)siren.setAttribute('aria-pressed',String(!!p.siren))
    this.rareCar(matrix)
    this.rocketHUD()
    parkHUD(g)
    if(this.frame===undefined)this.frame=0
    if(this.frame++%3===0){
      this.trainingHUD()
      g.fair.panel()
      const r=g.world.streetAt(p,25,true)
      const nearHome=nearBuyeong505(g.world,p)
      write('village',nearHome?buyeong505.building:'화순읍 · '+g.world.village(p.x,p.z))
      const church=Math.hypot(p.x+159,p.z-633)<37
      const office=Math.hypot(p.x-585,p.z+493)<37
      write('road',p.fair||onFair(p.x,p.z)?fairPlace.name:p.flight?.mode==='park'||!p.flight&&onPark(p.x,p.z)?parkPlace.name:
        p.flight?.mode==='loop'||p.fall?.loop?'360° 루프':p.demo?'로드스터 시연장':p.flight?.mode==='ramp'?'수직 램프':p.flight?'자유 비행':onRocketPad(p.x,p.z)?'로드스터 시연장':
        church?'나눔의교회':office?'화순군청':nearHome?buyeong505.name:
        onJetfield(p.x,p.z)?jetPlace.name:
        onField(p.x,p.z)?p.type==='tank'&&g.cannon.range.near(p)?'탱크 표적장':'산악 비행장':
        onSkidpad(p.x,p.z)?'드리프트 연습장':r?r.s.name:(p.walking?'도보 탐색':'자유 주행'))
      const now=skies[g.weather].minutes+Math.floor(time/12)%30
      write('clock',pad(Math.floor(now/60))+':'+pad(now%60))
      write('missionTitle',j.active?j.active.title:'미션 선택')
      this.updateControls()
      const patrol=g.patrol
      el('alert').hidden=!patrol.level
      if(patrol.level){
        write('alertLevel','★'.repeat(patrol.level)+'☆'.repeat(3-patrol.level))
        write('alertStatus',patrol.message)
        el('alertBar').style.width=(100*patrol.progress)+'%'
      }
      if(!p.demo)this.maps.mini(p,g.cam,g.school)
      el('hud').classList.toggle('moving',Math.abs(p.speed)>3.5||!!g.cam.seat)
    }
    const speed=Math.round(Math.abs(p.speed)*3.6)
    const ride=p.flight?.mode==='loop'?p.flight.ride:null
    if(ride){
      this.lastLoop=ride;this.loopLife=p.life;this.loopFinish=0
    }else if(this.lastLoop){
      if(!this.lastLoop.interrupted&&this.lastLoop.progress>=1&&this.loopLife===p.life)this.loopFinish=time+1
      this.lastLoop=null
    }
    const finished=this.loopLife===p.life&&time<this.loopFinish&&!p.flight&&!p.fall&&!p.walking
    const slide=!p.walking&&p.driftAge<1.7&&p.driftDistance>=1
    el('driftReadout').hidden=!ride&&!p.fall?.loop&&!finished&&!slide
    if(p.fall?.loop){
      write('driftLabel','루프 낙하')
      write('driftMetres',Math.round(p.lift)+' m')
    }else if(ride||finished){
      const name=ride?.interrupted?'루프 재착지':ride?.fromWest?'역방향 루프':'루프'
      write('driftLabel',finished?'루프 완주':name+' · '+Math.round(Math.max(0,p.flight.height??p.lift))+' m')
      write('driftMetres',(finished?360:Math.round(clamp(ride.progress,0,1)*360))+'°')
    }else if(slide){
      write('driftLabel',p.driftAge<.3?'드리프트':'활주 거리')
      write('driftMetres',Math.floor(p.driftDistance)+' m')
    }
    const electric=electricCar(p.type)||p.type==='bus'
    const m4=p.type==='m4'||p.type==='m4c'
    const liveRev=(m4||!!g.cam?.seat)&&!electric&&g.sound.vehicle===p.type
    const gear=liveRev?g.sound.gear+1:Math.min(6,Math.floor(speed/33)+1)
    write('digits',String(speed));write('gear',isAircraft(p.type)?(p.flight?'AIR':'GND'):p.speed<-.05?'R':electric||speed<2?'D':String(gear))
    const rpm=p.type==='fighter'?13+clamp(Math.abs(p.speed)/specialFleet.fighter.tuning[0]*.48+p.throttle*.37,0,.86)*100:liveRev?g.sound.rpm/(m4?8000:g.sound.redline||7000)*100:electric?clamp(speed*.43+p.throttle*15,0,98):speed===0?11:19+((speed%33)/33)*68
    el('rpm').setAttribute('stroke-dasharray',rpm+' 100')
    el('power').style.width=(p.boost*100)+'%'
    el('charge').style.visibility=p.type==='bus'?'hidden':'visible'
    el('nav').hidden=!j.target
    const dest=j.target||(!p.fair&&!p.mount&&p.walking&&!p.riding&&!p.nearCar()?p.car:null)
    el('flag').hidden=!dest
    const lap=j.active?.id==='practice',split=el('lapSplit')
    split.hidden=!lap
    if(lap){
      const {best,delta}=j.ghost
      const time=delta==null?'':(delta>0?'+':delta<0?'−':'±')+Math.abs(delta).toFixed(2)+'초'
      split.classList.toggle('behind',delta>0)
      split.classList.toggle('ahead',delta<0)
      write('lapSplit',j.grid?'가속하면 기록 시작':!j.ghost.run?'이번 주행은 고스트 저장 제외':
        !best?'첫 고스트 기록 도전':delta==null?'고스트  '+clockText(best):'고스트 대비  '+time)
    }
    if(j.target){
      write('navName',j.target.name)
      write('navInfo',j.target.taxi||j.target.event?(g.games.instruction||'1초 정차'):j.active?j.instruction+'  ·  '+clockText(j.elapsed):'목적지 안내')
      write('navDistance',formatDistance(j.remaining))
      write('turn',j.turnDistance<80?(j.turn>0?'↱':'↰'):'↑')
    }
    if(dest){
      const screen=screenPoint(matrix,dest.x,g.world.height(dest.x,dest.z)+(dest.lift||0)+1.6,dest.z)
      el('flag').hidden=j.target?.event&&distance(p,dest)<19||screen.w<=0||Math.abs(screen.x)>.99||Math.abs(screen.y)>.99
      el('flag').style.left=clamp((screen.x+1)*50,8,92)+'%'
      el('flag').style.top=clamp((1-screen.y)*50,26,78)+'%'
      el('flag').querySelector('span').textContent=(j.target?'':'내 차 ')+formatDistance(distance(p,dest))
    }
  }
}

export function bootError(error){
  console.error(error);el('loading').hidden=false
  el('message').textContent=error.message||'게임을 시작하지 못했습니다.'
  el('loading').classList.add('failed')
}
