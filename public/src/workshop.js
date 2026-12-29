import {garageId} from './actors.js'
import {electricCar} from './fleet.js'
import {canTune,tunePart,tuneParts,glowColors} from './tuning.js'
import {setupFor} from './powertrain.js'

const el=id=>document.getElementById(id)
const exterior=[
  ['rim','휠',['순정','실버 Y','터빈','골드 메시']],
  ['aero','에어로 킷',['순정','스트리트','트랙']],
  ['wrap','데칼',['없음','화이트','블랙','라임']],
  ['glow','하부 조명',['끔','시안','퍼플','오렌지','라임']]
]
const upgrades=[['engine','엔진'],['brake','브레이크'],['tires','타이어'],['boost','부스트']]
const presets={
  clean:[0,0,0,0],street:[1,1,2,1],track:[2,2,1,3],night:[3,2,3,2]
}
export const workshopButton='<button id="openTuning" aria-controls="workshop" hidden>'+
  '<svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><path d="M2 7h4m6 0h10M2 17h10m6 0h4"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>튜닝</button>'
export const workshopView='<section id="workshop" aria-label="차량 튜닝" hidden>'+
  '<header><div><div class="kicker">TUNING</div><h2>차량 튜닝</h2></div><button data-stock>전체 순정</button></header>'+
  '<div class="workTabs" role="group" aria-label="튜닝 종류"><button data-page="exterior">외관</button><button data-page="power">성능</button><button data-stock>전체 순정</button></div>'+
  '<div id="workParts"></div></section>'

function wheel(i){
  const n=[0,5,9,10][i],tint=['','#e6e9f3','#8596a7','#f0bd61'][i]
  const shape=['','M0 0V-5L-4 -9M0 -5L4 -9','M0 0Q7 -3 3 -10','M0 0L-5 -9M0 0L5 -9'][i]
  const spokes=Array.from({length:n},(_,j)=>'<path transform="rotate('+360*j/n+')" d="'+shape+'"/>')
  return '<svg aria-hidden="true" width="26" height="26" viewBox="-12 -12 24 24" stroke="'+tint+'" stroke-width="'+[0,1.55,2,1][i]+'" fill="none">'+
    '<circle r="10.7" fill="#11181f" stroke-width="1.5"/>'+spokes.join('')+'<circle r="2" fill="'+tint+'"/></svg>'
}
function swatch(key,i){
  if(i===0)return ''
  if(key==='rim')return wheel(i)
  if(key==='glow')return '<i class="led" style="--tone:'+glowColors[i]+'"></i>'
  if(key==='wrap')return '<i class="vinyl v'+i+'"></i>'
  return ''
}
function group(id,label,options){
  return '<div class="workRow"><div><strong>'+label+'</strong><output id="value-'+id+'"></output></div>'+
    '<div class="workChoices" role="group" aria-label="'+label+'">'+options.map((name,i)=>
      '<button data-part="'+id+'" data-option="'+i+'" aria-label="'+label+' '+name+'">'+swatch(id,i)+name+'</button>').join('')+'</div></div>'
}

function page(ui,tab){
  const power=tab==='power'
  for(const b of el('workshop').querySelectorAll('button[data-page]'))b.setAttribute('aria-pressed',String(b.getAttribute('data-page')===tab))
  const parts=el('workParts')
  parts.dataset.page=tab
  parts.innerHTML=power?upgrades.map(([id,label])=>
    group(id,id==='engine'&&electricCar(ui.vehicle)?'모터':label,['순정','1단계','2단계','3단계'])).join('')+
    '<div id="workPower" aria-live="polite"><span>최고 속도</span><strong id="topSpeed"></strong><span>가속력</span><strong id="powerDelta"></strong></div>':
    '<div class="workStyles" role="group" aria-label="외관 프리셋">'+
      ['순정','시티','레이스','네온'].map((name,i)=>'<button data-style="'+Object.keys(presets)[i]+'">'+name+'</button>').join('')+'</div>'+
    exterior.map(([id,label,names])=>group(id,label,names)).join('')
  parts.scrollTop=0
  updateWorkshop(ui)
}

// Only the preview changes while parts are being fitted. The actual car and
// its saved configuration are updated together by the explicit drive action.
export function setWorkshop(ui,open){
  if(open===ui.customizing||!canTune(ui.vehicle)||!ui.g.finds.available(ui.vehicle))return
  const box=el('workshop')
  ui.customizing=open
  box.hidden=!open
  el('pane').querySelector('.inventory').toggleAttribute('hidden',open)
  el('pane').querySelector('.garage').classList.toggle('fitting',open)
  el('pane').querySelector('details').open=false
  if(!open){
    ui.garageTunes.set(ui.vehicle,ui.beforeTune.tune)
    ui.numbers.set(ui.vehicle,ui.beforeTune.number)
    ui.selectCar(ui.vehicle,ui.beforeTune.color)
    el('openTuning').focus({preventScroll:true})
    return
  }
  ui.beforeTune={tune:ui.tune,color:ui.color,number:ui.number,plateAction:''}
  box.onclick=event=>{
    if(!(event.target instanceof Element))return
    const d=event.target.closest('button')?.dataset
    if(!d)return
    if(d.page){page(ui,d.page);return}
    if(d.part)ui.tune=tunePart(ui.tune,d.part,Number(d.option))
    if(d.stock!==undefined)ui.tune=0
    if(d.style)exterior.forEach(([key],i)=>ui.tune=tunePart(ui.tune,key,presets[d.style][i]))
    ui.garageTunes.set(ui.vehicle,ui.tune)
    updateWorkshop(ui)
    ui.g.preview=true
  }
  page(ui,'exterior')
  ui.g.preview=true
}
const percent=(a,b=1)=>'+'+Math.round((a/b-1)*1000)/10+'%'
export function updateWorkshop(ui){
  const open=ui.customizing,parts=el('workParts'),pane=el('pane')
  el('openTuning').hidden=open||!canTune(ui.vehicle)||!ui.g.finds.available(ui.vehicle)
  el('cancelTuning').hidden=!open
  pane.querySelector('[data-action="park"]').toggleAttribute('hidden',!open)
  if(!open)return
  for(const b of pane.querySelectorAll('[data-action="repair"],[data-action="show"],[data-action="loop"]'))b.setAttribute('hidden','')
  pane.querySelector('[data-action="choose"]').textContent=garageId(ui.p)===ui.vehicle?'저장 · 장착':'저장 · 탑승'
  el('garageNote').textContent='차를 좌우로 돌려 보세요. 튜닝은 이 브라우저에 차종별로 저장됩니다.'
  const mods=tuneParts(ui.tune)
  for(const b of parts.querySelectorAll('button')){
    const {style,part,option}=b.dataset
    const active=style?exterior.every(([key],i)=>mods[key]===presets[style][i]):mods[part]===Number(option)
    b.setAttribute('aria-pressed',String(active))
  }
  if(parts.dataset.page==='power'){
    const stock=setupFor(ui.vehicle),now=setupFor(ui.vehicle,ui.tune)
    el('value-engine').textContent='가속 '+percent(now.accel,stock.accel)
    el('value-brake').textContent='제동력 '+percent(now.brake)
    el('value-tires').textContent='접지력 '+percent(now.grip,stock.grip)
    el('value-boost').textContent='지속 '+(1/now.burn).toFixed(1)+'초'
    const speed=Math.round(stock.limit*3.6)
    el('topSpeed').textContent=(mods.engine?speed+' → ':'')+Math.round(now.limit*3.6)+' km/h'
    el('powerDelta').textContent=percent(now.accel,stock.accel)
  }
}
