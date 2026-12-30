import {clamp} from './math.js'
import {DriveHistory,highlightMoments,replayAvailable} from './replay.js'
import {replayCamera} from './replay-camera.js'

const node=id=>document.getElementById(id)
const label=(id,value)=>{
  const el=node(id)
  if(el.textContent!==value)el.textContent=value
}
const views=['추적','로우 앵글','드론'],rates=[.5,1,.25]
const seconds=x=>x.toFixed(1)+'초'

// The live player and its camera are never used as scratch space for playback.
// An online room keeps running while this client watches its own local clip.
export class Playback{
  constructor(g){
    this.g=g
    this.history=new DriveHistory()
    this.active=false
    this.range=/** @type {HTMLInputElement} */(node('replayTime'))
    this.range.oninput=()=>{
      this.cursor=+this.range.value
      this.playing=false
    }
    this.range.onkeydown=e=>{
      if(['Escape','Space','KeyL','KeyC','KeyP'].includes(e.code)){
        e.preventDefault()
        if(!e.repeat)this.action(({Escape:'pause',Space:'jump',KeyL:'replay',KeyC:'camera',KeyP:'capture'})[e.code])
      }
    }
    g.canvas.addEventListener('wheel',e=>{
      if(this.active&&!e.ctrlKey&&!e.metaKey)this.zoom=clamp(this.zoom+Math.sign(e.deltaY)*.07,.65,1.6)
    },{passive:true})
  }
  open(){
    const g=this.g
    if(g.photo||g.ui.tab&&g.ui.tab!=='pause'||g.lobby.dialog.open||g.chat.dialog.open)return
    if(!replayAvailable(g)||this.history.duration<.25){
      if(g.ui.tab)g.ui.close()
      g.ui.toast(replayAvailable(g)?'잠시 달린 뒤 다시 시도해 주세요':'대결·동승·놀이기구 탑승을 마친 후 이용하세요')
      return
    }
    g.ui.close()
    g.photo=this.active=true
    g.online.lastChecked=-Infinity
    this.resetCamera()
    this.mode=this.rate=0
    this.playing=true;this.rewind=true
    this.light=g.ren.light
    g.ren.light={...this.light}
    this.duration=this.history.duration
    this.range.max=String(this.duration)
    this.events=highlightMoments(this.history.frames)
    this.cursor=Math.max(0,this.duration-6)
    label('clipLength',seconds(this.duration))
    const marks=node('replayMarks')
    marks.replaceChildren()
    for(const e of this.events){
      const marker=document.createElement('i')
      marker.style.left=(e.at/this.duration*100)+'%'
      marks.append(marker)
    }
    node('clipMoment').hidden=!this.events.length
    node('hud').hidden=true
    node('replay').hidden=false
  }
  resetCamera(){
    this.yaw=this.tilt=0;this.zoom=1
  }
  close(){
    const g=this.g
    if(g.studio?.active)g.studio.close()
    this.active=g.photo=false
    g.ren.light=this.light
    g.input.clear();g.online.lastChecked=-Infinity
    node('replay').hidden=true;node('hud').hidden=false
    g.canvas.focus({preventScroll:true})
  }
  drag(dx,dy){
    this.yaw+=dx*.006
    this.tilt=clamp(this.tilt+dy*.005,-1.25,1.35)
  }
  action(a){
    if(a==='pause'||a==='replay'){this.close();return}
    if(a==='photo'||a==='capture'){this.g.capture=true;return}
    if(a==='jump'){
      if(this.cursor>=this.duration)this.cursor=0
      this.playing=!this.playing
    }
    if(a==='clipRate')this.rate=(this.rate+1)%rates.length
    if(a==='clipMoment'&&this.events.length){
      const e=this.events.find(e=>e.at>this.cursor+.15)||this.events[0]
      this.cursor=e.at;this.playing=false
    }
    if(a==='camera'){this.mode=(this.mode+1)%views.length;this.resetCamera()}
    if(a==='clipCloser'||a==='clipWider')this.zoom=clamp(this.zoom+(a==='clipCloser'?-.12:.12),.65,1.6)
  }
  update(dt){
    if(this.playing)this.cursor=Math.min(this.duration,this.cursor+dt*rates[this.rate])
    if(this.cursor>=this.duration)this.playing=false
    const scene=this.history.read(this.cursor)
    const {g}=this
    const phase=g.reduced.matches?0:this.cursor
    scene.camera=replayCamera(g.world,scene.player,innerWidth/innerHeight,phase,this.mode,this.yaw,this.tilt,this.zoom)
    scene.rewind=this.rewind
    scene.history=this.history.frames
    this.rewind=false
    this.range.value=String(this.cursor)
    const ratio=this.cursor/this.duration
    this.range.style.setProperty('--elapsed',(ratio*100).toFixed(2)+'%')
    const mark=this.events.find(e=>Math.abs(e.at-this.cursor)<.29)
    label('clipMoment',mark?mark.label:'하이라이트')
    label('clipElapsed',seconds(this.cursor))
    label('clipCamera',views[this.mode])
    label('clipRate',rates[this.rate]+'×')
    label('clipSpeed',Math.round(Math.abs(scene.player.speed||0)*3.6).toString())
    const play=node('clipPlay')
    if(play.classList.contains('playing')!==this.playing){
      play.classList.toggle('playing',this.playing)
      play.setAttribute('aria-label',this.playing?'일시정지':'재생')
    }
    return scene
  }
}
