import {Maps} from './map.js'
import {clockText,formatDistance} from './journey.js'
import {distance,screenPoint,clamp} from './math.js'
import {vehicleNames,paints,paintNames,randomPaint} from './actors.js'
import {registrationFor} from './registration.js'
import {SPAWN} from './driver.js'
import {skies} from './renderer.js'

export const el=id=>document.getElementById(id)
const svg={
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
  close:'M5 5l14 14M5 19 19 5',bolt:'M14 2 4 14h7l-1 8 10-12h-7Z',
  locate:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M12 11v2',
  left:'M15 5 8 12l7 7',right:'M9 5l7 7-7 7',up:'M5 15l7-7 7 7'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+svg[k]+'" '+(k==='pause'?'style="stroke-width:4"':'')+'/></svg>'
const pad=n=>String(n).padStart(2,'0')
const write=(id,value)=>{const e=el(id);if(e.textContent!==value)e.textContent=value}
const btn=(text,action,primary=false)=>'<button class="btn '+(primary?'primary':'')+'" data-action="'+action+'">'+text+'</button>'
const escapeText=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const bindings=[['W A S D','주행 · 걷기'],['Shift','부스트 · 달리기'],['Space','핸드브레이크 · 점프'],['F','승하차'],['R / T','도로 복귀 · 차체 수리'],['드래그 / 휠','시점 회전 · 확대'],['C / V','시점 변경 · 뒤 보기'],['H / N','경적 · 음향'],['B / P','날씨 · 사진 모드'],['M / J / G','지도 · 미션 · 차고']]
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
    makeDial()
    document.addEventListener('click',event=>{
      if(!(event.target instanceof Element))return
      const target=event.target.closest('button')
      if(!target)return
      const d=target.dataset
      if(d.action)game.action(d.action)
      if(d.tab)this.open(d.tab)
      if(d.place&&this.select(this.j.places.find(p=>p.id===d.place)))this.maps.center(this.pick)
      if(d.start){this.close();this.j.start(d.start)}
      if(d.vehicle&&d.vehicle!==this.vehicle){
        this.vehicle=d.vehicle
        this.color=this.vehicle===this.p.type?this.p.color:randomPaint(this.vehicle)
        this.garage()
      }
      if(d.paint){this.color=d.paint;this.garage()}
      if(d.sky){game.weather=+d.sky;this.settings();this.weather()}
    })
    window.addEventListener('resize',()=>{
      if(this.tab==='map'||this.tab==='start')this.maps.draw()
      if(this.tab==='start'||this.tab==='garage')this.g.preview=true
    })
    this.weather()
  }
  toast(text){
    if(!text)return
    clearTimeout(this.timer);write('toast',text);el('toast').classList.add('visible')
    this.timer=setTimeout(()=>el('toast').classList.remove('visible'),2200)
  }
  weather(){
    el('weather').firstElementChild.innerHTML=icon(['sun','sun','moon','rain'][this.g.weather])
    el('rain').style.display=this.g.weather===3?'block':'none'
    el('sound').firstElementChild.innerHTML=icon(this.g.sound.enabled?'sound':'mute')
    const label=this.g.sound.enabled?'소리 끄기':'소리 켜기'
    el('sound').setAttribute('aria-label',label);el('sound').title=label+' (N)'
  }
  open(tab) {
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
    el('pane').scrollTop=0
    if(launch){
      this.select(this.j.places[0])
      this.maps.open(this.p,true)
    }
    if(tab==='map'){
      this.select(this.j.target||this.j.places.reduce((a,b)=>distance(a,this.p)<distance(b,this.p)?a:b))
      this.maps.open(this.p)
    }
    if(tab==='missions')this.missions()
    if(tab==='garage'){
      this.vehicle=this.p.type;this.color=this.p.color;this.numbers=new Map()
      if(this.p.registration)this.numbers.set(this.vehicle,this.p.registration)
      this.garage()
    }
    if(tab==='pause')this.settings()
    if(tab==='result')this.result()
  }
  close(){
    this.tab=null;el('overlay').hidden=true;el('overlay').classList.remove('starting')
    el('hud').inert=false;this.g.paused=false;this.g.preview=false;this.g.input.clear()
    el('game').focus({preventScroll:true})
  }
  select(p){
    if(this.tab==='start'){
      const spawn=p.id==='gwang'?SPAWN:this.p.roadSpot(p,p.heading,true)
      if(!spawn){write('pickHint','차량을 놓을 수 있는 다른 도로를 골라 주세요');return false}
      this.pick=p;this.spawn=spawn
      this.maps.selected={...p,...spawn}
      const ri=this.g.world.village(spawn.x,spawn.z)
      const desc=p.road&&p.road!==p.name?' · '+escapeText(p.road):''
      write('pickHint',p.offset>5?'가까운 도로로 '+formatDistance(p.offset)+' 이동했습니다':'지도에서 원하는 출발 지점을 눌러 보세요')
      el('selected').innerHTML='<div><div class="kicker">출발 위치</div><h2>'+escapeText(p.name)+'</h2><p>화순읍 · '+escapeText(ri)+desc+'</p></div>'
      write('placeCount',this.j.places.length+'곳')
      if(!el('placeList').querySelector('.departure')){
        el('placeList').innerHTML=this.j.places.map((q,i)=>'<button class="departure" data-place="'+q.id+'"><i>'+pad(i+1)+'</i><span>'+escapeText(q.name)+'</span><small>'+escapeText(this.g.world.village(q.x,q.z))+'</small></button>').join('')
      }
      for(const b of el('placeList').querySelectorAll('button')){
        const chosen=b.getAttribute('data-place')===p.id
        b.classList.toggle('active',chosen);b.setAttribute('aria-pressed',String(chosen))
      }
      this.g.preview=true
      return true
    }
    this.pick=p;this.maps.selected=p
    el('selected').innerHTML='<div><div class="kicker">HWASUN-EUP</div><h2>'+escapeText(p.name)+'</h2><p>'+formatDistance(distance(this.p,p))+' · '+this.j.visited.size+'/'+this.j.places.length+'곳 방문</p></div><div class="buttons">'+btn('길 안내','navigate',true)+btn('바로 이동','travel')+'</div>'
    const scroll=el('placeList').scrollTop
    el('placeList').innerHTML=(this.j.target?btn('경로 해제','cancel'):'')+this.j.places.map(q=>'<button data-place="'+q.id+'" class="'+(q===p?'active':'')+'"><span>'+(this.j.visited.has(q.id)?'✓ ':'')+escapeText(q.name)+'</span><small>'+formatDistance(distance(this.p,q))+'</small></button>').join('')
    el('placeList').scrollTop=scroll
    return true
  }
  missions(){
    const j=this.j
    el('pane').innerHTML='<div class="kicker">CHALLENGES</div><h2>화순읍 미션</h2><p>선택한 코스의 출발 지점으로 이동합니다. 최고 기록은 이 기기에 저장됩니다.</p>'+
      (j.active?'<div class="buttons">'+btn('미션 계속','resume',true)+btn('미션 종료','cancel')+'</div>':'')+
      j.missions.map((m,i)=>'<div class="row"><span class="num">'+pad(i+1)+'</span><div><h3>'+m.title+'</h3><p>'+m.desc+'</p><small>'+m.kind+'　·　'+m.targets.length+'개 지점　·　목표 '+clockText(m.goal)+(j.records[m.id]?'　·　최고 '+clockText(j.records[m.id]):'')+'</small></div><button class="btn '+(i===0?'primary':'')+'" data-start="'+m.id+'">'+(m===j.active?'다시 시작':'시작')+'</button></div>').join('')
  }
  result(){
    const r=this.j.result
    if(!r)return
    el('pane').innerHTML='<div class="kicker">FINISH</div><h2>'+r.mission.title+' 완주</h2><p>'+(r.best?'새로운 최고 기록입니다.':'최고 기록 '+clockText(r.record))+'</p><div class="wordmark" style="font-size:72px;margin:36px 0">'+clockText(r.time)+'</div><div class="buttons">'+btn('자유 주행','resume',true)+'<button class="btn" data-start="'+r.mission.id+'">다시 도전</button><button class="btn" data-tab="missions">다른 미션</button></div>'
  }
  garage(){
    const models={sport:'2021 · DL3',x5:'2024 · G05',rexton:'2022 · Q250',countryman:'2022 · F60',sportage:'4세대 · QL',morning:'2세대 · TA',
      sedan:'SEDAN',compact:'COMPACT',suv:'SUV',truck:'TRUCK',bus:'220'}
    if(!this.numbers.has(this.vehicle))this.numbers.set(this.vehicle,registrationFor(this.vehicle,'220'))
    this.number=this.numbers.get(this.vehicle)
    const y=el('pane').scrollTop
    el('pane').innerHTML='<div class="garage"><div><div class="kicker">GARAGE</div><h2>차고</h2><p>차량을 바꾸면 미션을 종료하고 가까운 도로로 이동합니다.</p><div class="choices">'+
      Object.keys(models).map(type=>'<button class="choice '+(type===this.vehicle?'active':'')+'" data-vehicle="'+type+'" aria-pressed="'+(type===this.vehicle)+'"><small>'+models[type]+'</small>'+vehicleNames[type]+'</button>').join('')+'</div></div>'+
      '<div class="vehiclePreview"><canvas id="garageScene" aria-label="선택 차량 미리보기"></canvas><div class="modelName"><h3>'+vehicleNames[this.vehicle]+'</h3><b>'+this.number+'</b></div>'+
      (this.vehicle!=='bus'?'<div class="swatches">'+paints.map((c,i)=>'<button aria-label="'+paintNames[i]+'" title="'+paintNames[i]+'" data-paint="'+c+'" class="'+(this.color===c?'active':'')+'" style="background-color:'+c+'"></button>').join('')+'</div>':'<p>화순 농어촌버스 220번</p>')+'<div class="buttons">'+btn('이 차량으로 출발','choose',true)+btn('현재 차량 수리','repair')+'</div></div></div>'
    el('pane').scrollTop=y
    this.g.preview=true
  }
  settings(){
    el('pane').innerHTML='<div class="kicker">PAUSED</div><h2>잠시 정차 중</h2><div class="settings"><div><h3>조작 방법</h3>'+bindings.map(([k,v])=>'<div class="binding"><kbd>'+k+'</kbd><b>'+v+'</b></div>').join('')+'</div><div><h3>시간과 날씨</h3><div class="choices">'+skies.map((s,i)=>'<button data-sky="'+i+'" class="btn '+(this.g.weather===i?'selected':'')+'">'+s.name+'</button>').join('')+'</div><h3>게임 설정</h3><div class="choices">'+btn(this.g.sound.enabled?'소리 끄기':'소리 켜기','sound')+btn('화질 '+(this.g.ren.quality?'높음':'절전'),'quality')+btn('순찰차 추격 '+(this.g.patrol.enabled?'켜짐':'꺼짐'),'patrol')+btn('사진 모드','photo')+btn('도로 복귀','reset')+btn('전체 화면','fullscreen')+'</div><p>전남광주통합특별시 화순군 화순읍<br>69.46 km² · 실제 도로 기반의 게임용 재구성</p><a href="/credits.html" target="_blank" rel="noopener">지도·지형 자료와 저작권 안내 ↗</a></div></div><div class="buttons">'+btn('계속 주행','resume',true)+(this.j.target?btn('경로 종료','cancel'):'')+'</div>'
  }
  update(matrix,time){
    const p=this.p,j=this.j,g=this.g
    if(this.frame===undefined)this.frame=0
    if(this.frame++%3===0){
      const r=g.world.streetAt(p,25,true)
      const ri=g.world.village(p.x,p.z)
      write('village','화순읍 · '+ri)
      const church=Math.hypot(p.x+159,p.z-633)<37
      const office=Math.hypot(p.x-585,p.z+493)<37
      write('road',church?'나눔의교회':office?'화순군청':r?r.s.name:(p.walking?'도보 탐색':'자유 주행'))
      const now=[940,1125,1275,1015][g.weather]+Math.floor(time/12)%30
      write('clock',pad(Math.floor(now/60))+':'+pad(now%60))
      write('missionTitle',j.active?j.active.title:'미션 선택')
      const available=p.walking?p.nearCar():null
      const label=p.walking?(available?'탑승':'내 차'):'하차'
      el('boarding').hidden=!available||available===p.car
      if(available&&available!==p.car)write('boarding',vehicleNames[available.type]+' · 탑승 가능')
      write('enterLabel',label);write('getIn',label);write('handbrake',p.walking?'점프':'제동')
      write('moveLabel',p.walking?'이동':'주행');write('sprintLabel',p.walking?'달리기':'부스트')
      write('reverse',p.walking?'뒤로':'브레이크')
      const patrol=g.patrol
      el('alert').hidden=!patrol.level
      if(patrol.level){
        write('alertLevel','★'.repeat(patrol.level)+'☆'.repeat(3-patrol.level))
        write('alertStatus',patrol.message)
        el('alertBar').style.width=(100*patrol.progress)+'%'
      }
      this.maps.mini(p,g.cam)
      el('hud').classList.toggle('moving',Math.abs(p.speed)>3.5)
      el('speed').hidden=p.walking
    }
    const speed=Math.round(Math.abs(p.speed)*3.6)
    write('digits',String(speed));write('gear',p.speed<-.05?'R':speed<2?'D':String(Math.min(6,Math.floor(speed/33)+1)))
    const rpm=speed===0?11:19+((speed%33)/33)*68
    el('rpm').setAttribute('stroke-dasharray',rpm+' 100')
    el('power').style.width=(p.boost*100)+'%'
    el('charge').style.visibility=p.type==='bus'?'hidden':'visible'
    el('nav').hidden=!j.target
    const dest=j.target||(p.walking&&!p.nearCar()?p.car:null)
    el('flag').hidden=!dest
    if(j.target){
      write('navName',j.target.name)
      write('navInfo',j.active?j.instruction+'  ·  '+clockText(j.elapsed):'목적지 안내')
      write('navDistance',formatDistance(j.remaining))
      write('turn',j.turnDistance<80?(j.turn>0?'↱':'↰'):'↑')
    }
    if(dest){
      const screen=screenPoint(matrix,dest.x,g.world.height(dest.x,dest.z)+(dest.lift||0)+1.6,dest.z)
      el('flag').hidden=screen.w<=0||Math.abs(screen.x)>.99||Math.abs(screen.y)>.99
      el('flag').style.left=clamp((screen.x+1)*50,8,92)+'%'
      el('flag').style.top=clamp((1-screen.y)*50,26,78)+'%'
      el('flag').querySelector('span').textContent=(j.target?'':'내 차 ')+formatDistance(distance(p,dest))
    }
  }
}

export function bootError(error){
  console.error(error);el('loading').hidden=false
  el('message').textContent=error.message||'게임을 시작하지 못했습니다.'
  const b=el('loading').querySelector('button')
  b.hidden=false;b.onclick=()=>location.reload()
}
