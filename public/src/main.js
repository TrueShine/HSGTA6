import {loadWorld} from './world.js'
import {Renderer,skies} from './renderer.js'
import {Atlas} from './atlas.js'
import {Scenery} from './scenery.js'
import {Ground} from './ground.js'
import {Actors} from './actors.js'
import {Traffic} from './traffic.js'
import {Driver,Camera} from './driver.js'
import {Journey} from './journey.js'
import {Sound} from './sound.js'
import {Input} from './input.js'
import {UI,el,bootError} from './ui.js'
import {clamp,distance} from './math.js'

class Game {
  constructor(world) {
    this.world=world;this.canvas=/** @type {HTMLCanvasElement} */(el('game'));this.atlas=new Atlas()
    this.ren=new Renderer(this.canvas,this.atlas)
    this.weather=0;this.time=0;this.paused=false;this.photo=false;this.warp=true
    this.sound=new Sound()
    const emit=(event,text)=>this.event(event,text)
    this.traffic=new Traffic(world)
    this.player=new Driver(world,this.traffic,emit)
    this.traffic.opening(this.player)
    this.cam=new Camera(world,this.player)
    this.journey=new Journey(world,this.player,this.traffic,emit)
    this.actors=new Actors(this.ren,world,this.atlas)
    this.ground=new Ground(world,this.ren)
    this.scenery=new Scenery(world,this.ren,this.atlas)
    this.ui=new UI(this)
    this.input=new Input(this.canvas,a=>this.action(a),
      (dx,dy)=>{if(!this.paused)this.cam.drag(dx,dy,this.player.walking)},
      dy=>{this.cam.zoom=clamp(this.cam.zoom+dy*.0012,.73,1.82)})
    this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.paused=true;bootError(new Error('그래픽 연결이 끊겼습니다. 다시 열어 주세요.'))})
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){this.input.clear();this.sound.update({paused:true})}
      this.last=performance.now()
    })
    this.last=performance.now();this.frame=this.frame.bind(this)
    this.draw(1/60)
    el('loading').hidden=true
    requestAnimationFrame(this.frame)
  }
  event(event,text){
    if(!this.ui)return
    const p=this.player
    if(['reset','travel','start','change','door'].includes(event)){
      this.cam.snap(p);this.warp=true
    }
    if(event==='start'&&this.journey.active?.weather!==undefined){
      this.weather=this.journey.active.weather;this.ui.weather()
    }
    if(event==='finish'){
      this.sound.play('finish')
      this.ui.open('result')
    }else if(['waypoint','visit','arrive','nav'].includes(event))this.sound.play('waypoint')
    else this.sound.play(event)
    if(text)this.ui.toast(text)
  }
  action(a){
    const u=this.ui,p=this.player,j=this.journey
    if(this.photo){
      if(a==='capture'){this.capture=true;return}
      if(a==='photo'||a==='pause'){this.photo=false;el('photo').hidden=true;el('hud').hidden=false;return}
      if(a!=='weather'&&a!=='camera')return
    }
    if(a==='pause'||a==='resume'){if(this.paused)u.close();else u.open('pause');return}
    if(['map','garage','missions'].includes(a)){
      if(u.tab===a)u.close()
      else u.open(a)
      return
    }
    if(a==='sound'){
      this.sound.setEnabled(!this.sound.enabled).then(()=>{
        u.weather();if(u.tab==='pause')u.settings()
        u.toast(this.sound.enabled?'소리 켜짐':'소리 꺼짐')
      })
      return
    }
    if(a==='weather'){this.weather=(this.weather+1)%skies.length;u.weather();u.toast(skies[this.weather].name);return}
    if(a==='photo'){
      u.close();this.photo=true;el('hud').hidden=true;el('photo').hidden=false;return
    }
    if(a==='fullscreen'){
      if(document.fullscreenElement)document.exitFullscreen()
      else document.documentElement.requestFullscreen?.().catch(()=>u.toast('전체 화면을 사용할 수 없습니다'))
      return
    }
    if(a==='quality'){this.ren.quality=1-this.ren.quality;this.ren.scale=this.ren.quality?1:.76;u.settings();return}
    if(a==='navigate'){j.goTo(u.pick);u.close();return}
    if(a==='travel'){j.travel(u.pick);u.close();return}
    if(a==='cancel'){j.clear();u.close();u.toast('자유 주행');return}
    if(a==='center'){u.maps.center(p);return}
    if(a==='zoomin'||a==='zoomout'){u.maps.zoom(a==='zoomin'?1.5:1/1.5);return}
    if(a==='choose'){
      j.clear();p.route='220';p.destination='주도리';p.change(u.vehicle,u.color);u.close();return
    }
    if(a==='reset'){u.close();p.reset();return}
    if(this.paused)return
    if(a==='camera'){
      this.cam.mode=(this.cam.mode+1)%(p.walking?2:3);this.cam.snap(p)
      u.toast(['추적 시점','높은 시점','전방 시점'][this.cam.mode])
    }
    if(a==='interact'){
      if(p.walking&&!p.nearCar()){j.goTo({...p.car,name:'내 차'});return}
      p.interact()
    }
    if(a==='jump')p.leap()
    if(a==='horn'){
      if(!this.sound.enabled)this.sound.setEnabled(true).then(()=>{u.weather();this.sound.play('horn')})
      else this.sound.play('horn')
    }
  }
  draw(dt) {
    const p=this.player,r=this.ren,c=this.cam
    c.update(p,dt,innerWidth/innerHeight)
    this.ground.update(p,this.warp)
    this.ground.draw(c)
    this.scenery.update(c,p,this.warp)
    this.scenery.waterShow(p,this.time)
    this.traffic.draw(this.actors,c,p)
    if(p.walking){
      if(distance(p,p.car)<300)this.actors.vehicle(p.car,true)
      this.actors.person(p)
    }else if(c.mode!==2)this.actors.vehicle(p,true)
    const matrix=r.render(c,p,this.time,this.weather,dt)
    this.warp=false
    if(!this.photo)this.ui.update(matrix,this.time)
    if(this.capture){
      this.capture=false
      this.canvas.toBlob(blob=>{
        if(!blob)return
        const a=document.createElement('a')
        a.href=URL.createObjectURL(blob);a.download='hwasun-drive-'+Date.now()+'.png'
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
      })
    }
  }
  frame(now){
    const dt=clamp((now-this.last)*.001,.001,.09)
    this.last=now
    const p=this.player,input=this.input.read()
    if(!this.paused&&!this.photo){
      this.time+=dt;this.cam.rear=input.rear
      this.traffic.update(p,dt,this.time)
      let left=dt
      while(left>0){
        const h=Math.min(1/60,left)
        p.update(input,h,this.cam.yaw,this.weather===3?1:0);left-=h
      }
      this.journey.update(dt)
    }
    this.sound.update({speed:p.speed,throttle:p.throttle,skid:p.skid,walking:p.walking,rain:this.weather===3?1:0,
      type:p.type,paused:this.paused||this.photo,nearBus:this.traffic.nearBus},dt)
    if(!this.paused)this.draw(dt)
    requestAnimationFrame(this.frame)
  }
}

async function init(){
  const [world]=await Promise.all([loadWorld(),document.fonts.load('800 16px Pretendard').catch(()=>{})])
  new Game(world)
}
init().catch(bootError)
