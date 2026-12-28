import {buildPerson,outfits} from './people.js'
import {pose} from './math.js'
import {skies} from './renderer.js'

// An independent lit stage keeps the clothes legible at night or in a tunnel.
function stage(m){
  m.box(0,-.15,0,30,.2,20,'#65727a')
  m.box(0,2,-2.4,30,5,.1,'#6d818b')
  for(let i=-16;i<=16;i++)m.box(i*.46,2,-2.34,.008,5,.012,'#62747d')
  for(let i=0;i<64;i++){
    const pt=(step,r,y)=>[Math.sin(step*Math.PI/32)*r,y,Math.cos(step*Math.PI/32)*r]
    m.tri([0,0,0],pt(i,.72,0),pt(i+1,.72,0),'#414f59')
    for(const [top,bottom,color] of [[0,-.016,'#cfed77'],[-.016,-.052,'#243138']]){
      m.quad(pt(i,.72,bottom),pt(i+1,.72,bottom),pt(i+1,.72,top),pt(i,.72,top),color)
    }
  }
}
const mannequin=(actors,id)=>actors.geometry('outfit-'+id,m=>buildPerson(m,0,0,0,false,id))

// Photograph the actual jackets together in one pass. Reuse that strip on
// subsequent visits, so turning the large preview never redraws the cards.
function outfitCards(game,p){
  const {actors,ren,ui}=game
  const cards=document.querySelectorAll('.outfitThumb')
  const size=144
  if(!ui.outfitStrip){
    const strip=document.createElement('canvas')
    strip.width=size*outfits.length;strip.height=size
    const span=.81,center=(outfits.length-1)/2
    ren.push(actors.geometry('wardrobe-stage',stage),undefined,false)
    for(let id=0;id<outfits.length;id++){
      ren.push(mannequin(actors,id),pose((id-center)*span,0,0,Math.PI),false)
    }
    ren.render({eye:[0,1.175,12],target:[0,1.175,0],fov:2*Math.atan(span/24)},p,0,0,1/60,strip)
    strip.getContext('2d').drawImage(game.canvas,0,0)
    ui.outfitStrip=strip
  }
  cards.forEach((card,id)=>{
    if(!(card instanceof HTMLCanvasElement))return
    card.width=card.height=size
    card.getContext('2d').drawImage(ui.outfitStrip,id*size,0,size,size,0,0,size,size)
  })
  ui.outfitCardsReady=true
}
export function previewOutfit(game){
  const canvas=/** @type {HTMLCanvasElement} */(document.getElementById('outfitScene'))
  if(!canvas?.clientWidth||!canvas.clientHeight)return
  const {ui,actors,ren}=game,aspect=canvas.clientWidth/canvas.clientHeight
  const scale=Math.min(2,1240/Math.max(canvas.clientWidth,canvas.clientHeight))
  canvas.width=Math.round(canvas.clientWidth*scale);canvas.height=Math.round(canvas.clientHeight*scale)
  const p={x:0,y:0,z:0,heading:Math.PI+ui.outfitAngle,walking:true,type:'sport',speed:0}
  const c={eye:[0,1.19,3.28],target:[0,.93,0],fov:2*Math.atan(Math.max(1.1,.54/aspect)/3.28)}
  const outside=ren.light
  ren.light={...skies[0]}
  try{
    if(!ui.outfitCardsReady)outfitCards(game,p)
    ren.push(actors.geometry('wardrobe-stage',stage),undefined,false)
    ren.push(mannequin(actors,ui.outfit),pose(0,.012,0,p.heading))
    actors.shadow(pose(0,0,0),.86,.92)
    ren.render(c,p,0,0,1/60,canvas)
    canvas.getContext('2d').drawImage(game.canvas,0,0)
  }finally{ren.light=outside}
}

export function openWardrobe(ui){
  const pane=document.getElementById('pane')
  const equipped=Number.isInteger(ui.p.outfit)&&outfits[ui.p.outfit]?ui.p.outfit:0
  ui.outfit=equipped
  ui.outfitAngle=0
  ui.outfitCardsReady=false
  const choices=outfits.map(({name,colors},id)=>
    '<button type="button" class="outfitChoice" data-outfit="'+id+'" aria-pressed="false">'+
    '<canvas class="outfitThumb" aria-hidden="true"></canvas>'+
    '<span class="outfitChoiceText"><b>'+name+'</b>'+
    '<span class="outfitSwatch" aria-hidden="true">'+colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'</span>'+
    (id===equipped?'<small>착용 중</small>':'')+'</span></button>'
  ).join('')
  pane.innerHTML='<section class="wardrobe" aria-labelledby="wardrobeTitle">'+
    '<div class="outfitHeading"><h2 id="wardrobeTitle">옷장</h2><span>'+outfits.length+'벌</span></div>'+
    '<div class="outfitStage"><canvas id="outfitScene" tabindex="0" aria-label="착장 미리보기. 좌우로 밀거나 방향키로 회전"></canvas>'+
    '<button type="button" data-outfit-turn="-1" aria-label="왼쪽으로 회전">‹</button>'+
    '<button type="button" data-outfit-turn="1" aria-label="오른쪽으로 회전">›</button></div>'+
    '<div class="outfitChoices" role="group" aria-label="착장 선택">'+choices+'</div>'+
    '<div class="outfitApply"><strong id="outfitName" aria-live="polite"></strong>'+
    '<button type="button" id="applyOutfit" class="btn primary">갈아입기</button></div></section>'

  const wardrobe=pane.querySelector('.wardrobe')
  const buttons=wardrobe.querySelectorAll('button[data-outfit]')
  const apply=/** @type {HTMLButtonElement} */(wardrobe.querySelector('#applyOutfit'))
  const select=id=>{
    ui.outfit=id
    for(const button of buttons)button.setAttribute('aria-pressed',String(Number(button.getAttribute('data-outfit'))===id))
    wardrobe.querySelector('#outfitName').textContent=outfits[id].name
    apply.disabled=id===equipped
    ui.g.preview=true
  }
  const rotate=delta=>{
    ui.outfitAngle=(ui.outfitAngle+delta)%(2*Math.PI)
    ui.g.preview=true
  }
  for(const button of buttons)button.addEventListener('click',()=>select(Number(button.getAttribute('data-outfit'))))
  for(const turn of wardrobe.querySelectorAll('[data-outfit-turn]')){
    turn.addEventListener('click',()=>rotate(Number(turn.getAttribute('data-outfit-turn'))*Math.PI/6))
  }
  apply.addEventListener('click',()=>{
    ui.p.outfit=ui.outfit
    try{localStorage.setItem('hs-drive-outfit',String(ui.outfit))}catch{}
    ui.close()
    ui.toast(outfits[ui.outfit].name+' 착용')
  })
  const canvas=/** @type {HTMLCanvasElement} */(wardrobe.querySelector('#outfitScene'))
  let pointer=null,lastX=0
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    pointer=e.pointerId;lastX=e.clientX
    canvas.setPointerCapture(pointer)
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==pointer)return
    rotate((e.clientX-lastX)*2*Math.PI/canvas.clientWidth)
    lastX=e.clientX
  }
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{pointer=null}
  canvas.onkeydown=e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
    e.preventDefault();e.stopPropagation()
    rotate((e.key==='ArrowLeft'?-1:1)*Math.PI/12)
  }
  // The game captures Space for jumping. Let focused menu buttons handle it.
  for(const event of ['keydown','keyup'])wardrobe.addEventListener(event,e=>{
    if(e instanceof KeyboardEvent&&e.code==='Space'&&e.target instanceof HTMLButtonElement)e.stopPropagation()
  })
  select(equipped)
}
