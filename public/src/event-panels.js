import {gameName} from './challenges.js'
import {finishTime,roundClock,won} from './road-events.js'
import {shuffleGates,SHUFFLE_MS} from './shuffle-course.js'
import {CHICKEN_MS} from './chicken.js'

// Miniature posters for the mission shelf. Keep every label in the DOM.
const race='<path d="M6 49h38M20 35h28M13 58h18M85 10h34" stroke="#a7f4ee" stroke-width="3"/>'+
  '<path fill="#142e45" d="m55 17 26-3 15 16 13 3 7 17-77 11-4-18z"/>'+
  '<path fill="#20b1bc" d="m54 14 30-3 14 17 14 5-50 14-25-6z"/>'+
  '<path fill="#122e46" d="m58 18 24-3 11 13-39 5z"/>'+
  '<path fill="#76fff1" d="m31 35 72-9 7 9-53 10-29-1zM28 46l35 3 11-6 37-7-3 9-79 13z"/>'+
  '<g fill="#0b1d32" stroke="#94dbdd" stroke-width="2"><ellipse cx="48" cy="52" rx="8" ry="11"/><ellipse cx="96" cy="45" rx="7" ry="10"/></g>'+
  '<path stroke="#fff" stroke-width="3" d="m77 38 23-5"/>'
const chicken='<path d="M20 21Q15 13 23 8M31 19Q25 10 35 4M102 43Q111 37 105 30" stroke="#ffe5ab" stroke-width="3" fill="none"/>'+
  '<g transform="rotate(9 63 32)"><path d="M67 32 87 9q3-9 8-4 2 2 0 5 7 2 2 7-2 2-6 0L76 37" fill="#fff0cc"/>'+
  '<path fill="#ff9c2f" d="M39 31Q25 18 47 11Q60 11 61 24Q67 9 83 17Q98 27 75 42L47 44Z"/>'+
  '<path fill="#fff0d2" d="M34 30H92L85 61H40Z"/><path fill="#dd4d30" d="M41 31h11l2 29h-9zm31 0h12l-5 29h-9z"/>'+
  '<circle cx="62" cy="43" r="11" fill="#ffd561"/><path d="M56 43h12l-6 6z" fill="#c63a20"/><path d="M57 39h2m6 0h2" stroke="#331b1f" stroke-width="4"/></g>'
const fair='<circle cx="73" cy="30" r="25" stroke="#f9d8a4" stroke-width="2" fill="none"/>'+
  Array.from({length:8},(_,i)=>'<g transform="rotate('+i*45+' 73 30)"><path stroke="#adcdf5" d="M73 5v25"/><circle fill="'+(i%2?'#ff9a85':'#80efe2')+'" cx="73" cy="5" r="4.3"/></g>').join('')+
  '<path d="m58 64 15-34 14 34" stroke="#ffe9ba" stroke-width="4" fill="none"/><path d="M9 66Q22-14 41 36T85 46T120 24" fill="none" stroke="#65eadb" stroke-width="3"/><path d="M24 11h10m-5-5v10M101 12h7m-3-4v8" stroke="#fff0cb" stroke-width="2"/>'
const art=type=>'<svg class="eventArt" viewBox="0 0 120 68" aria-hidden="true">'+({race,chicken,fair})[type]+'</svg>'

export function eventCards(records,btn){
  const card=(type,small,title,desc,actions)=>'<section class="eventCard '+type+'">'+art(type)+
    '<small>'+small+'</small><h3>'+title+'</h3><p>'+desc+'</p><div>'+actions+'</div></section>'
  return '<div class="eventShelf">'+
    card('race',records.race?'최단 '+finishTime(records.race):'게이트 '+shuffleGates.length+'개 · '+roundClock(SHUFFLE_MS),gameName('race'),
      '게이트마다 새 차로 변신! 모두 같은 순서로 차를 바꿔 타며 결승까지 달립니다.',
      btn('혼자 달리기','race',true)+btn('온라인 대결','shuffle'))+
    card('chicken',records.chicken?'최고 '+won(records.chicken):'8조각 · '+roundClock(CHICKEN_MS),gameName('chicken'),
      '시장에서 부영5차 505동까지. 치킨을 흘리지 않고 따뜻하게 배달하면 팁을 받습니다.',
      btn('배달 시작','chicken',true))+
    card('fair','놀이기구 4종','화순 별빛랜드',
      '청룡열차로 급강하하거나 대관람차로 화순 야경을 감상하세요. 회전목마와 바이킹도 있어요.',
      btn('놀이공원 가기','visitFair',true))+'</div>'
}

export function eventHelp(game,btn){
  const {mode,title}=game,race=mode!=='chicken',online=mode==='shuffle'
  const hint=race?'게이트 '+shuffleGates.length+'개를 순서대로 통과하세요. 새 차로 바뀌어도 진행 방향은 그대로입니다.':
    '고인돌시장과 부영5차 505동 앞 원 안에 각각 1초 정차하세요. 충돌하면 치킨을 흘리고 식을수록 팁이 줄어듭니다.'
  return '<div class="kicker">CHALLENGE</div><h2>'+title+'</h2><p>'+hint+' 메뉴에서도 제한 시간은 흐릅니다.</p>'+
    '<div class="buttons">'+btn('계속 주행','resume',true)+(online?btn('참가 현황','room'):btn('다시 시작',mode))+
      (race&&!game.held?btn('직전 게이트로','reset'):'')+btn('미션 종료','quitMatch')+'</div>'
}

export function finishPanel(r,btn,escapeText){
  if(!r)return ''
  const delivery=r.mode==='chicken',online=r.mode==='shuffle',type=delivery?'chicken':'race'
  const title=r.success?delivery?'배달 완료':online?r.rank+'위로 완주!':'레이스 완주':r.reason
  const score=delivery?won(r.score):r.success?finishTime(r.elapsed):r.step+' / '+shuffleGates.length
  const info=delivery?'남은 치킨 '+r.pieces+' / '+r.total+'조각'+(r.success?' · '+r.heat+'°C · 팁 '+won(r.tip):''):
    r.success?'게이트 '+r.step+'개 통과':'통과한 게이트'
  const top=r.best?'새로운 최고 기록':r.record?'내 최고 기록 '+(delivery?won(r.record):finishTime(r.record)):''
  const table=r.players?'<ol class="eventRanks">'+r.players.map(p=>'<li><b>'+p.rank+'위 · '+escapeText(p.name)+'</b><span>'+
    (p.elapsedMs==null?p.step+'개 통과':finishTime(p.elapsedMs))+'</span></li>').join('')+'</ol>':''
  return '<div class="eventSummary '+type+'">'+art(type)+'<div class="kicker">'+gameName(r.mode)+'</div><h2>'+escapeText(title)+'</h2>'+
    '<strong>'+score+'</strong><p>'+info+'</p><b>'+top+'</b>'+table+
    '<div class="buttons">'+btn(online?'다음 레이스 참가':'다시 도전',r.mode,true)+btn('자유 주행','resume')+
    '<button class="btn" data-tab="missions">다른 미션</button></div></div>'
}
