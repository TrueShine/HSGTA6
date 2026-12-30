import {clamp} from './math.js'
import {lensFocus,zoomLens} from './photo-lens.js'

const node=id=>document.getElementById(id)
const range=id=>/** @type {HTMLInputElement} */(node(id))
const pressed=(button,value)=>button.setAttribute('aria-pressed',String(value))

export class PhotoStudio{
  constructor(game){
    this.g=game
    this.active=false
    this.zoom=range('photoZoom')
    this.blur=range('photoBlur')
    this.ev=range('photoEV')
    this.grades=Array.from(node('lensGrades').querySelectorAll('button'))
    this.short=matchMedia('(max-height:435px)')
    this.short.addEventListener('change',()=>{if(this.active)this.fold(this.short.matches)})
    for(const button of this.grades)button.onclick=()=>this.grade(+button.dataset.grade)
    for(const input of [this.zoom,this.blur,this.ev]){
      input.oninput=()=>this.labels()
      input.onkeydown=e=>{
        const action={Escape:'pause',KeyP:'photo',KeyC:'camera',KeyB:'weather'}[e.code]
        if(action){e.preventDefault();if(!e.repeat)game.action(action)}
      }
    }
    node('photoGrid').onclick=()=>this.grid(node('composition').hidden)
    node('lensReset').onclick=()=>this.reset()
    node('lensFold').onclick=()=>this.fold(!node('lensTools').hidden)
    let tap=null
    game.canvas.addEventListener('pointerdown',e=>{
      if(this.active&&e.isPrimary)tap={x:e.clientX,y:e.clientY,id:e.pointerId}
    })
    game.canvas.addEventListener('pointermove',e=>{
      if(tap?.id===e.pointerId&&Math.hypot(tap.x-e.clientX,tap.y-e.clientY)>6)tap=null
    })
    game.canvas.addEventListener('pointercancel',()=>{tap=null})
    game.canvas.addEventListener('pointerup',e=>{
      if(!this.active||!this.effects||tap?.id!==e.pointerId)return
      tap=null
      const b=game.canvas.getBoundingClientRect()
      const x=clamp((e.clientX-b.left)/b.width,0,1),y=clamp((e.clientY-b.top)/b.height,0,1)
      this.point={x,y:1-y}
      if(!+this.blur.value)this.blur.value='68'
      this.labels()
      const box=node('focusBox')
      box.style.left=x*100+'%';box.style.top=y*100+'%';box.hidden=false
      clearTimeout(this.timer)
      this.timer=setTimeout(()=>{box.hidden=true},940)
    })
  }
  grid(show){
    node('composition').hidden=!show
    pressed(node('photoGrid'),show)
  }
  fold(hide){
    const button=node('lensFold')
    button.setAttribute('aria-expanded',String(!hide))
    button.setAttribute('aria-label',hide?'렌즈 설정 펼치기':'렌즈 설정 접기')
    node('lensTools').hidden=hide
  }
  labels(){
    node('zoomNumber').textContent=(+this.zoom.value/100).toFixed(2)+'×'
    node('blurNumber').textContent=this.blur.value+'%'
    node('evNumber').textContent=(+this.ev.value>0?'+':'')+(+this.ev.value/10).toFixed(1)
    node('focusHelp').textContent=!this.effects?'기본 카메라':this.point?'선택한 곳에 초점':'화면을 눌러 초점 선택'
  }
  grade(value){
    this.style=value
    this.grades.forEach(b=>pressed(b,+b.dataset.grade===value))
  }
  reset(){
    this.zoom.value='100';this.blur.value=this.ev.value='0'
    this.point=null
    node('focusBox').hidden=true
    this.grid(false);this.grade(0);this.labels()
  }
  open(){
    const g=this.g
    this.replay=g.playback.active
    if(this.replay){
      g.playback.playing=false
      node('replay').hidden=true
    }else g.ui.close()
    this.active=g.photo=true
    this.effects=!!g.ren.optics&&!g.ren.optics.failed
    node('hud').hidden=true;node('photo').hidden=false
    node('photoSky').hidden=this.replay
    this.blur.parentElement.hidden=this.ev.parentElement.hidden=node('lensGrades').hidden=!this.effects
    this.reset();this.fold(this.short.matches)
    g.canvas.focus({preventScroll:true})
  }
  close(){
    const g=this.g
    this.active=false
    clearTimeout(this.timer)
    node('photo').hidden=true
    if(this.replay)node('replay').hidden=false
    else{
      g.photo=false
      node('hud').hidden=false
      g.input.clear()
    }
    g.canvas.focus({preventScroll:true})
  }
  compose(camera,p){
    const lens=this.effects?{blur:+this.blur.value/100,ev:+this.ev.value/10,grade:this.style,
      distance:lensFocus(camera,p,this.point),point:this.point}:null
    return {...camera,lens,fov:zoomLens(camera.fov,+this.zoom.value/100)}
  }
}
