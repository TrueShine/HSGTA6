import {loadWorld} from './world.js'
import {Renderer,skies} from './renderer.js'
import {Atlas} from './atlas.js'
import {Scenery} from './scenery.js'
import {Ground} from './ground.js'
import {Actors,specs,randomPaint,garageCar,garageId,paints,vehicleNames} from './actors.js'
import {canTune,garagePreferences} from './tuning.js'
import {registrationFor,platePreferences} from './registration.js'
import {Lobby} from './lobby.js'
import {Challenges} from './challenges.js'
import {RoomChat} from './chat.js'
import {attractions,FairVisit} from './fair-visit.js'
import {courtLampHeads,drawBumpers} from './bumper-art.js'
import {previewAttraction,orbitView} from './showcase.js'
import {inspectionCamera,inspectionLink,previewHeight} from './vehicle-inspection.js'
import {Playback} from './playback.js'
import {PhotoStudio} from './photo-studio.js'
import {replayAvailable} from './replay.js'
import {fairPlace} from './fair.js'
import {drawFair} from './fair-art.js'
import {drawFireworks} from './fair-fireworks.js'
import {drawDragon} from './dragon-art.js'
import {drawThrills} from './thrill.js'
import {drawChicken} from './chicken-art.js'
import {Patrol} from './patrol.js'
import {Traffic} from './traffic.js'
import {Discoveries} from './discoveries.js'
import {Driver,Camera} from './driver.js'
import {Journey,landmarkViews} from './journey.js'
import {Sound} from './sound.js'
import {Input} from './input.js'
import {UI,el,bootError} from './ui.js'
import {clamp,distance} from './math.js'
import {drawRocketStage} from './rocket-display.js'
import {enterShow,fireShow,shows} from './rocket-show.js'
import {rocketBay,nearRocketPad,loopLine,westStart} from './rocket-pad.js'
import {toggleFlight,airStart} from './flight.js'
import {isAircraft,isConvertible,isSpecial,canLoop,specialFleet} from './fleet.js'
import {restoreBody} from './impact.js'
import {drawSplash} from './splash.js'
import {drawWreck} from './wreck-effects.js'
import {Cannon} from './cannon.js'
import {outfits} from './people.js'
import {previewOutfit} from './wardrobe.js'
import {stoneStart} from './hanyang-path.js'
import {jetPlace} from './jetfield.js'
import {drawJetfield} from './jetfield-art.js'
import {fieldPlaces,targetPad} from './airfield.js'
import {drawField,FlightPractice} from './flight-practice.js'
import {TargetRange} from './target-range.js'
import {SharedRides} from './rides.js'
import {mountTypes,mountAnimal,dismountAnimal} from './mounts.js'
import {drawMount} from './mount-art.js'
import {drawPaddock,paddockAnimals,paddockLampHeads} from './paddock.js'
import {drawStuntPark,stuntLampHeads} from './stunt-art.js'
import {parkPlace,parkStart,stuntLanes} from './stunt-park.js'
import {canStunt,startTrick} from './stunt-drive.js'
import {parkLane,parkRecords} from './stunt-panel.js'

class Game {
  constructor(world) {
    this.world=world;this.canvas=/** @type {HTMLCanvasElement} */(el('game'));this.atlas=new Atlas(el('countySymbol'))
    this.ren=new Renderer(this.canvas,this.atlas,world)
    const params=new URLSearchParams(location.search)
    const preset=params.get('weather')||(!location.search?'sunset':'day')
    this.weather=Math.max(0,skies.findIndex(s=>s.id===preset))
    this.ren.light={...skies[this.weather]}
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)')
    this.previewTime=this.previewAngle=this.previewLast=0
    this.time=0;this.paused=false;this.photo=false;this.warp=true
    this.sound=new Sound()
    const emit=(event,text)=>this.event(event,text)
    this.finds=new Discoveries()
    this.traffic=new Traffic(world,this.finds)
    this.player=new Driver(world,this.traffic,emit)
    try{
      const saved=Number(localStorage.getItem('hs-drive-outfit'))
      if(Number.isInteger(saved)&&outfits[saved])this.player.outfit=saved
    }catch{}
    this.player.registration=platePreferences.get('sport')??registrationFor('sport')
    this.patrol=new Patrol(world,this.traffic,emit)
    this.player.pursuit=this.patrol
    try{this.patrol.enabled=localStorage.getItem('hs-drive-patrol')!=='off'}catch{}
    this.traffic.opening(this.player)
    this.cam=new Camera(world,this.player)
    this.journey=new Journey(world,this.player,this.traffic,emit)
    this.actors=new Actors(this.ren,world,this.atlas)
    this.ground=new Ground(world,this.ren)
    this.scenery=new Scenery(world,this.ren,this.atlas)
    this.ui=new UI(this)
    this.lobby=new Lobby(this)
    this.online=this.lobby.online
    this.rides=new SharedRides(this)
    this.cannon=new Cannon(new TargetRange(world,targetPad))
    this.school=new FlightPractice(world)
    this.online.onCannon=(origin,direction)=>{
      if(this.paused||this.photo)return
      this.cannon.launch(origin,direction)
      if(Math.hypot(origin[0]-this.player.x,origin[2]-this.player.z)<115)this.sound.play('cannon')
    }
    this.ui.maps.online=this.online
    this.games=new Challenges(this)
    this.chat=new RoomChat(this)
    this.fair=new FairVisit(this)
    this.playback=new Playback(this)
    this.studio=new PhotoStudio(this)
    this.ren.lights.rink=[...courtLampHeads(this.fair.arena),...paddockLampHeads(world),...stuntLampHeads(world)]
    this.input=new Input(this.canvas,a=>this.action(a),
      (dx,dy)=>{
        if(this.playback.active){this.playback.drag(dx,dy);return}
        if(this.ui.tab==='start'){
          this.previewAngle+=dx*.005
          this.preview=true
          return
        }
        if(this.paused)return
        if(this.fair.active)this.fair.drag(dx,dy)
        else this.cam.drag(dx,dy,this.player.walking&&!this.player.mount&&!this.player.riding)
      })
    this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.paused=true;bootError(new Error('그래픽 연결이 끊겼습니다. 다시 열어 주세요.'))})
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){this.input.clear();this.sound.update({paused:true})}
      this.last=performance.now()
    })
    const show=params.get('show')
    const mount=params.get('mount')
    // A gallery link selects a preview only. Even an owned car still
    // requires the normal garage confirmation to replace the live vehicle.
    const inspect=inspectionLink(params)
    const car=inspect?null:params.get('car')||(show==='loop'?'roadster':null)
    const lap=params.get('play')==='lap'
    const point=inspect?'gwang':lap?'practice':show==='loop'?'loop':params.get('place')||(car==='fighter'?'fighter':isAircraft(car)?'practice':Object.hasOwn(mountTypes,mount)?'fair':null)
    const entry=this.journey.places.find(p=>p.id===point)
    if(entry&&car==='police'){
      Object.assign(this.player,garageCar(car,null),{tune:0,registration:platePreferences.get(car)??registrationFor(car)})
    }else if(car&&(entry||isConvertible(car))&&car!=='sport'&&Object.hasOwn(specs,car)&&this.finds.available(car)){
      this.player.type=car
      this.player.color=randomPaint(car,0)
      this.player.tune=0
      Object.assign(this.player,garagePreferences.get(car))
      this.player.registration=platePreferences.get(car)??registrationFor(car,this.player.route)
    }
    if(lap)this.journey.start('practice')
    else if(entry?.id==='fair'){
      this.visit(entry)
      const ride=attractions.find(r=>r.id===params.get('ride'))
      if(ride)this.fair.board(ride,params.get('online')==='1'?null:params.get('section'))
      else if(params.get('ride')==='ranch'||Object.hasOwn(mountTypes,mount))this.fair.ranch()
    }else if(entry?.id==='stunt')this.startPark(stuntLanes.find(l=>l.key===params.get('lane')))
    else if(entry&&'vehicle' in entry){
      const base=entry.id==='airfield'&&car==='fighter'?jetPlace:entry.id==='airfield'&&car==='helicopter'?fieldPlaces.find(p=>p.vehicle===car):entry
      this.visit(base)
    }else if(entry?.id==='lips105'&&params.get('view')==='stones'){
      this.player.teleport(stoneStart);this.cam.snap(this.player)
      this.cam.yaw=.24;this.cam.dragTime=Infinity
    }else if(shows.includes(show))this.startShow(show)
    else if(isAircraft(this.player.type)){this.player.teleport(airStart(car));this.cam.snap(this.player)}
    else if(entry?.id==='loop'&&canLoop(this.player.type))this.startLoop(params.get('reverse')==='1')
    else if(entry&&entry.id!=='gwang')this.journey.travel(entry)
    if(entry&&!this.player.fair&&Object.hasOwn(mountTypes,mount))this.saddle(mount,entry.id==='fair')
    if(!inspect&&entry&&params.get('view')==='driver'&&!this.player.walking&&!this.player.fair&&(!isSpecial(this.player.type)||isAircraft(this.player.type))){
      this.cam.mode=3;this.cam.snap(this.player)
    }
    this.last=performance.now();this.frame=this.frame.bind(this)
    if(entry||this.player.demo)this.draw(1/60)
    else {this.ui.open('start');this.previewScene();this.lobby.check()}
    el('loading').hidden=true
    const play=params.get('play')
    if(['tag','taxi','solo','race','shuffle','chicken'].includes(play))this.games.choose(play)
    else if(params.get('online')==='1')this.lobby.open()
    else if(inspect){
      this.ui.open('garage')
      const id=inspect.vehicle
      this.ui.selectCar(id,garagePreferences.get(id)?.color??this.finds.found.get(id)??randomPaint(id,0))
      this.ui.inspect(inspect.angle)
    }else if(params.get('menu')==='wardrobe')this.ui.open('wardrobe')
    else if(params.get('menu')==='tuning'){this.ui.open('garage');this.ui.workshop(true)}
    requestAnimationFrame(this.frame)
  }
  saddle(kind,atRanch=false){
    const p=this.player,u=this.ui,spec=mountTypes[kind]
    if(!spec||this.games.mode||this.rides.pending||p.riding||p.passenger||p.fair||p.jump||p.impact)return
    if(u.tab)u.close()
    const target=atRanch&&paddockAnimals.find(a=>a.mount===kind)
    const before={x:p.x,z:p.z,heading:p.heading}
    if(target&&p.walking){
      const spot=[0,1.4,-1.4,2.8,-2.8].find(dx=>p.canStand(target.x+dx,target.z,this.online.peers))
      if(spot===undefined){u.toast('근처에 빈 공간이 없어요');return}
      p.x=target.x+spot;p.z=target.z;p.heading=target.heading;p.setHeight()
    }
    if(!mountAnimal(p,kind)){
      if(target){Object.assign(p,before);p.setHeight()}
      u.toast('넓고 평평한 곳에서 멈춘 뒤 타세요');return
    }
    if(this.journey.active)this.journey.clear()
    this.input.clear();this.cam.mode=0;this.cam.snap(p);this.warp=true
    this.online.lastChecked=-Infinity
    u.updateControls();this.sound.play('hoof')
    u.toast(spec.name+' 탑승 · '+(document.documentElement.classList.contains('touchControls')?'달리기 버튼을 길게 누르세요':'Shift 달리기 · Space 점프 · F 내리기'))
  }
  event(event,text){
    if(!this.ui)return
    const p=this.player
    if(event==='impact')this.games?.events.impact(performance.now())
    if((event==='change'||event==='reset')&&p.type==='fighter'&&p.trainingBase)this.lobby.arrive(p)
    if(['reset','travel','start','change','door','recovered'].includes(event)){
      this.cam.snap(p);this.warp=true
      if(event==='door')this.ui.updateControls()
    }
    if(event==='travel'&&this.journey.lookAt){
      const view=this.journey.lookAt
      this.cam.mode=0
      this.cam.yaw=Math.atan2(view.x-p.x,p.z-view.z)
      this.cam.up=view===landmarkViews.fair?-.1:view===landmarkViews.bu5||view===landmarkViews.bu505?-.253:-.165
      this.cam.dragTime=Infinity
    }
    if(event==='start'&&this.journey.active?.weather!==undefined){
      this.weather=this.journey.active.weather;this.ui.weather()
    }
    if(event==='start'||event==='travel')this.patrol.reset()
    if(event==='patrol'&&!this.patrol.level){this.cam.snap(p);this.warp=true}
    if(event==='finish'){
      this.sound.play('finish')
      this.ui.open('result')
    }else if(event==='stuntDone'||event==='stuntMiss'){
      const result=p.parkResult
      result.record=parkRecords.submit(result.lane,result.score)
      if(result.score)this.sound.play('finish')
      if(parkLane(this))return
    }else if(event==='finishFlight')this.sound.play('finish')
    else if(['waypoint','visit','arrive','nav','targetHit'].includes(event))this.sound.play('waypoint')
    else this.sound.play(event,p.speed)
    if(text&&!(event==='waypoint'&&this.journey?.active?.id==='practice'))this.ui.toast(text)
  }
  visit(place,spot=null){
    const p=this.player
    if(place.id==='stunt'){this.startPark();return}
    if(place.vehicle){
      const color=p.type==='fighter'&&place.vehicle===p.type?p.color:place.color
      Object.assign(p,garageCar(place.vehicle,color),{taxi:false,tune:0,registration:undefined,showSlot:null})
      restoreBody(p)
      this.cam.mode=0
      if(place.vehicle==='tank'){
        this.cannon.range.reset()
        this.cannon.reload=0;this.cannon.sight=null
      }
    }
    this.journey.travel(place,spot)
    if(place.vehicle){
      this.lobby.arrive(p)
      this.cam.snap(p)
      this.ui.updateControls();this.ui.rocketHUD()
    }
  }
  startPark(lane=stuntLanes[0]){
    const p=this.player,u=this.ui,spot=parkStart(lane)
    if(!canStunt(p.type)){
      Object.assign(p,garageCar('sport',paints[0]),{tune:0,showSlot:null,
        registration:platePreferences.get('sport')??registrationFor('sport')},garagePreferences.get('sport'))
      restoreBody(p)
    }
    p.taxi=false;p.boost=1
    u.close()
    this.journey.travel({...parkPlace,...spot},spot)
    this.lobby.arrive(p)
    this.cam.mode=0;this.cam.snap(p);this.warp=true
    u.updateControls();u.rocketHUD()
    el('toast').classList.remove('visible')
  }
  saveSetup(){
    const u=this.ui
    if(u.customizing){
      if(u.beforeTune.plateAction==='set')platePreferences.set(u.vehicle,u.number)
      if(u.beforeTune.plateAction==='reset')platePreferences.reset(u.vehicle)
    }
    return !canTune(u.vehicle)||garagePreferences.save(u.vehicle,u.color,u.tune)
  }
  startLoop(fromWest=false){
    const p=this.player,u=this.ui
    if(!canLoop(u.tab==='garage'?u.vehicle:p.type)){u.toast('승용차나 오토바이로 도전하세요');return}
    if(u.tab==='garage'){
      if(!this.finds.available(u.vehicle)||el('pane').querySelector('[data-action="choose"]:disabled'))return
      if(u.vehicle!==p.type)p.canopy=p.canopyTarget=0
      this.saveSetup()
      Object.assign(p,garageCar(u.vehicle,u.color),{registration:u.number,tune:u.tune,showSlot:null,route:'220',destination:'주도리'})
      restoreBody(p)
    }
    const entry=this.journey.places.find(place=>place.id==='loop')
    u.close()
    this.journey.travel(fromWest?{...entry,...westStart,name:'360° 역방향 루프'}:entry)
    this.lobby.arrive(p)
    this.cam.mode=0;this.cam.snap(p)
    u.updateControls();u.rocketHUD()
    u.toast(document.documentElement.classList.contains('touchControls')?'가속 유지 · 조이스틱으로 조향 · 브레이크로 감속':'W 가속 유지 · A/D 조향 · Space 제동 · R 재도전')
  }
  startShow(id){
    const p=this.player,u=this.ui
    if(u.tab==='garage'&&u.vehicle==='roadster'){
      this.saveSetup()
      p.type=u.vehicle;p.color=u.color;p.registration=u.number;p.tune=u.tune
    }
    this.journey.clear();this.patrol.reset();u.close()
    enterShow(p,id)
    p.registration=platePreferences.get('roadster')??p.registration
    this.cam.mode=0;this.cam.snap(p);this.warp=true
    u.updateControls();u.rocketHUD()
    el('toast').classList.remove('visible')
  }
  leaveShow(){
    const p=this.player
    this.input.clear()
    // A car left behind during an earlier swap can still occupy the bay.
    const spot=[0,6,-6,12,-12,18,-18,24,-24].map(dx=>({...rocketBay,x:rocketBay.x+dx}))
      .find(b=>!this.traffic.userParked.some(v=>distance(v,b)<5.5))
    p.teleport(spot||rocketBay)
    this.cam.mode=0;this.cam.snap(p);this.warp=true
    this.ui.rocketHUD()
  }
  action(a){
    const u=this.ui,p=this.player,j=this.journey
    if(this.studio.active){
      if(a==='capture'){this.capture=true;return}
      if(a==='pause'||a==='photo'||a==='replay'){this.studio.close();return}
      if(a!=='camera'&&(a!=='weather'||this.playback.active))return
    }
    if(this.playback.active&&a==='studio'){this.studio.open();return}
    if(this.playback.active){this.playback.action(a);return}
    if(a==='replay'){this.playback.open();return}
    if(a==='chat'){this.chat.open();return}
    if(this.chat.dialog.open)return
    if(a==='room'){this.lobby.open();return}
    if(a==='mic'){this.lobby.quick();return}
    if(this.lobby.dialog.open||this.fair.action(a))return
    if(this.rides.pending&&!['pause','resume','map','wardrobe','sound','quality','weather','fullscreen'].includes(a))return
    if(a==='saddle'&&u.tab==='garage'&&u.animal){this.saddle(u.animal);return}
    if(a.startsWith('animal-')&&!this.paused&&this.fair.atRanch()){
      this.saddle(a.slice(7),true);return
    }
    if(p.mount){
      if(a==='interact'&&!this.paused&&!this.photo){
        if(!dismountAnimal(p)){u.toast('땅에 닿은 뒤 내려 주세요');return}
        this.input.clear();this.cam.mode=0;this.cam.snap(p);u.updateControls()
        this.online.lastChecked=-Infinity
        u.toast(document.documentElement.classList.contains('touchControls')?'내 차 복귀 · 일시정지에서 도로 복귀를 누르세요':'도보 탐색 · R 키로 내 차 복귀');return
      }
      if(['flip','attack','cannon','flight','canopy','hail','horn'].includes(a))return
    }
    if(p.riding){
      if(a==='interact'&&!this.paused){this.rides.interact(null);return}
      if(a==='camera'&&!this.paused){
        this.cam.mode=1-this.cam.mode;this.cam.snap(this.rides.host||p)
        u.toast(this.cam.mode?'높은 시점':'추적 시점');return
      }
      if(!['map','wardrobe','pause','resume','sound','quality','fullscreen','weather','center','fit','zoomin','zoomout','patrol'].includes(a)){
        if(['choose','reset','travel','show','loop','garage','missions','joinTag','joinTaxi','soloTaxi'].includes(a)){
          if(u.tab)u.close()
          u.toast('동승 중입니다 · 먼저 내려 주세요')
        }
        return
      }
    }
    if(a==='visitFair'&&!this.games.mode){
      this.visit(fairPlace);u.close();return
    }
    if(a==='race'||a==='chicken'||a==='shuffle'){
      this.games.choose(a);return
    }
    if(a==='joinTag'||a==='joinTaxi'||a==='soloTaxi'){
      this.games.choose(a==='joinTag'?'tag':a==='joinTaxi'?'taxi':'solo');return
    }
    if(a==='quitMatch'||a==='cancel'&&this.games.mode){this.games.leave();return}
    if(this.games.mode&&['navigate','travel','show','loop','interact','choose','photo','hail','garage','repair'].includes(a)){
      if(u.tab)u.close()
      u.toast('참가 중입니다 · 미션에서 대결을 종료할 수 있어요');return
    }
    if(this.games.events.active&&a==='reset'){
      u.close()
      if(this.games.mode==='chicken')this.games.choose('chicken')
      else this.games.events.recover()
      return
    }
    if(this.games.mode&&a==='reset'&&(this.games.held||!this.games.cab))return
    if(u.tab==='garage'&&u.customizing&&['loop','show','repair','reset','photo'].includes(a))return
    const lane=parkLane(this)
    if(lane&&!this.photo&&(!u.tab||u.tab==='pause'&&a==='reset')){
      if(a==='reset'){this.startPark(lane);return}
      if(shows.includes(a)){this.startPark(stuntLanes[shows.indexOf(a)]);return}
    }
    if(a==='loop'&&!this.photo&&(u.tab==='garage'||u.tab==='start'||
      !u.tab&&(p.demo||nearRocketPad(p)&&!j.target&&!p.fall&&!p.wreck))){
      this.startLoop(!u.tab&&!p.demo&&loopLine(p)===1);return
    }
    if(a==='show'&&!this.photo&&(u.tab==='start'||u.tab==='garage'||u.tab==='missions'||!u.tab&&nearRocketPad(p)&&!j.active)){
      this.startShow('kickflip');return
    }
    if(u.tab==='start'){
      if(a==='wideMap'||a==='pause'&&u.largeMap){u.expandMap();return}
      if(a==='skyBack'||a==='skyNext'||a==='weather'){
        this.weather=(this.weather+(a==='skyBack'?-1:1)+skies.length)%skies.length
        if(this.reduced.matches)this.ren.light={...skies[this.weather]}
        u.weather();this.preview=true;return
      }
      if(a==='depart'){
        if(u.mode.id==='lap'){u.close();j.start('practice');return}
        if(u.pick.id!=='gwang')this.visit(u.pick,u.spawn)
        u.close()
        if(u.mode.id==='ranch')this.fair.ranch()
        else if(['bumper','dragon'].includes(u.mode.id))this.fair.board(attractions.find(r=>r.id===u.mode.id))
        this.warp=true;this.draw(1/60)
        return
      }
      if(!['center','zoomin','zoomout','fit'].includes(a))return
    }
    if(a==='pause'&&u.tab==='garage'&&u.customizing){u.workshop(false);return}
    if(a==='pause'||a==='resume'){if(this.paused)u.close();else u.open('pause');return}
    if(['map','garage','missions','wardrobe'].includes(a)){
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
      this.studio.open();return
    }
    if(a==='fullscreen'){
      if(document.fullscreenElement)document.exitFullscreen()
      else document.documentElement.requestFullscreen?.().catch(()=>u.toast('전체 화면을 사용할 수 없습니다'))
      return
    }
    if(a==='patrol'){
      this.patrol.enabled=!this.patrol.enabled
      try{localStorage.setItem('hs-drive-patrol',this.patrol.enabled?'on':'off')}catch{}
      u.settings();return
    }
    if(a==='quality'){this.ren.quality=1-this.ren.quality;this.ren.budget.tier=0;this.ren.budget.reset();u.settings();return}
    if(a==='navigate'){
      if(p.demo)this.leaveShow()
      j.goTo(u.pick);u.close();return
    }
    if(a==='travel'){this.visit(u.pick);u.close();return}
    if(a==='cancel'){j.clear();u.close();u.toast('자유 주행');return}
    if(a==='fit'){u.maps.overview();return}
    if(a==='center'){u.maps.center(u.tab==='start'?u.spawn:p);return}
    if(a==='zoomin'||a==='zoomout'){u.maps.zoom(a==='zoomin'?1.5:1/1.5);return}
    if(a==='choose'||a==='park'){
      if(u.tab!=='garage'||this.games.mode||!this.finds.available(u.vehicle)||el('pane').querySelector('[data-action="choose"]:disabled'))return
      const persisted=this.saveSetup()
      if(a==='park'||lane&&(!u.customizing||garageId(p)!==u.vehicle)&&canStunt(garageCar(u.vehicle,u.color).type)){
        if(garageId(p)!==u.vehicle){p.canopy=p.canopyTarget=0;restoreBody(p);p.showSlot=null}
        Object.assign(p,garageCar(u.vehicle,u.color),{tune:u.tune,registration:u.number})
        this.startPark(lane||stuntLanes[0])
        if(!persisted)u.toast('이 탭에서만 튜닝이 유지됩니다')
        return
      }
      if(u.customizing&&garageId(p)===u.vehicle){
        const changes={color:u.color,tune:u.tune,registration:u.number}
        Object.assign(p,changes)
        if(p.walking&&p.car)Object.assign(p.car,changes)
        u.close()
        u.toast(vehicleNames[u.vehicle]+(persisted?' · 튜닝 장착 완료':' · 이 탭에서만 튜닝이 유지됩니다'))
        return
      }
      if(u.garageInside)this.cam.mode=3
      if(!p.walking&&p.patrol&&u.vehicle==='police'){
        p.registration=u.number;u.close();return
      }
      j.clear();p.route='220';p.destination='주도리';p.change(u.vehicle,u.color,u.tune);p.registration=u.number;u.close()
      if(!persisted)u.toast('이 탭에서만 튜닝이 유지됩니다')
      return
    }
    if(a==='reset'&&!this.games.mode&&!p.walking&&!p.wreck&&
      (this.school.active&&isAircraft(p.type)&&p.trainingBase||p.type==='tank'&&this.cannon.range.near(p))){
      u.close();this.visit(p.trainingBase||fieldPlaces.find(v=>v.vehicle===p.type));return
    }
    if(a==='reset'&&(p.flight?.mode==='loop'||p.fall?.loop)){
      this.startLoop((p.flight?.ride||p.fall).fromWest);return
    }
    if(a==='reset'&&p.demo){this.startShow(p.demo.id);return}
    if(a==='reset'){u.close();p.reset();return}
    if(a==='repair'){u.close();p.repair();return}
    if(this.paused)return
    if((lane||p.flight?.mode==='park')&&(a==='flight'||a==='flip')){
      if(a==='flip')startTrick(p)
      return
    }
    if(p.walking&&(a==='attack'||a==='flip')){
      p.attack(this.cam.mode===3?this.cam.yaw:p.heading)
      return
    }
    if(a==='cannon'||a==='flip'&&p.type==='tank'){
      if(this.games.mode)return
      const shot=this.cannon.fire(p)
      if(shot&&this.online.id){
        this.online.broadcast(p,true,performance.now())
        this.online.sendCannon(shot.origin,shot.direction)
      }
      return
    }
    if(a==='canopy'){p.toggleCanopy();return}
    if(p.demo){
      if(shows.includes(a)){this.startShow(a);return}
      if(a==='flip'){
        if(p.demo.phase==='done')this.startShow(p.demo.id)
        fireShow(p)
        return
      }
      if(a==='leaveShow'||a==='flight'){
        this.leaveShow();u.toast('자유 주행 · 로드스터 탑승');return
      }
    }else if(a==='flight'||a==='flip'){
      if(p.flight?.mode!=='loop')toggleFlight(p,a==='flip')
      return
    }
    if(a==='camera'){
      u.toast(this.cam.cycle(p))
    }
    if(a==='interact'){
      const local=p.walking?p.nearCar():null
      const animal=this.fair.nearAnimal()
      if(animal&&!local){this.saddle(animal.mount,true);return}
      if(p.walking&&this.rides.interact(local))return
      if(p.walking&&!local){
        if(j.target||distance(p,p.car)<22)u.toast('내 차까지 '+Math.round(distance(p,p.car))+' m · 문 옆에서 탑승')
        else j.goTo({...p.car,name:'내 차'})
        return
      }
      p.interact()
    }
    if(a==='jump')p.leap()
    if(a==='horn'&&p.patrol&&!p.walking){
      p.siren=!p.siren
      if(p.siren&&!this.sound.enabled)this.sound.setEnabled(true).then(()=>u.weather())
      u.toast(p.siren?'순찰차 사이렌 켜짐':'순찰차 사이렌 꺼짐')
      return
    }
    if(a==='hail'&&p.walking&&this.finds.active&&p.nearCar()===this.finds.active){p.interact();return}
    if(a==='hail'||a==='horn'){
      const requested=this.finds.hail(p)
      if(a==='hail'&&!requested)return
      if(requested)u.toast('정차 요청 · 멈추면 문 옆에서 탑승하세요')
      if(a==='hail'&&!this.sound.enabled)return
      if(!this.sound.enabled)this.sound.setEnabled(true).then(()=>{u.weather();this.sound.play('horn')})
      else this.sound.play('horn')
    }
  }
  // The start screen and garage reuse the real scene, lighting, plates and vehicle
  // meshes. This pass never teleports the player or advances traffic/mission time.
  previewScene(now=performance.now()){
    this.ren.fullFrame=true
    const force=this.preview
    this.preview=false
    if(this.ui.tab==='wardrobe')return previewOutfit(this)
    const u=this.ui,start=u.tab==='start',base=this.player
    const canvas=start?this.canvas:/** @type {HTMLCanvasElement} */(el('garageScene'))
    if(!canvas?.clientWidth||!canvas.clientHeight)return
    const dt=start?clamp((now-this.previewLast)*.001,0,.08):1/60
    this.previewLast=now
    if(start&&!this.reduced.matches)this.previewTime+=dt
    const t=start?this.previewTime:this.time
    const p=start?{...u.spawn,type:base.type,patrol:base.patrol,color:base.color,registration:base.registration}:
      {...(base.walking?base.car:base),...garageCar(u.vehicle,u.color),registration:u.number,route:'220',destination:'주도리',damage:[],smoking:false,roof:null,fall:null,wreck:null,taxi:false,canopy:u.vehicle===base.type?base.canopy:0}
    p.outfit=base.outfit
    p.tune=start?base.tune:u.tune
    if(start&&u.pick.vehicle)Object.assign(p,garageCar(u.pick.vehicle,u.pick.color),{tune:0})
    if(p.type!==base.type)p.passenger=''
    if(!start&&(base.flight||base.demo||base.fall))Object.assign(p,base.demo?rocketBay:base.lastSafe,
      {...garageCar(u.vehicle,u.color),flight:null,demo:null,wing:0})
    p.y=this.world.height(p.x,p.z)+(p.lift||0)
    const aspect=canvas.clientWidth/canvas.clientHeight
    const animal=!start&&u.animal
    const inside=!start&&u.garageInside&&!animal&&!isSpecial(p.type)
    if(animal)Object.assign(p,{walking:true,mount:animal,speed:0,phase:0,steer:0})
    if(start)this.ren.resize()
    else{
      canvas.width=u.inspection?
        Math.min(2560,Math.round(Math.min(canvas.clientWidth*1.5,Math.sqrt(2450000*aspect)))):
        clamp(Math.round(canvas.clientWidth*2),560,1152)
      canvas.height=Math.round(canvas.width/aspect)
    }
    const special=start?u.pick.id:''
    const convertible=isConvertible(p.type)
    const target=landmarkViews[special]
    const baseView=start&&!!u.pick.vehicle
    const road=baseView||['flyover','underpass','ramp','exit','seoyang','gyori','practice','loop','stunt'].includes(special)
    let yaw=target?Math.atan2(target.x-p.x,p.z-target.z):road?p.heading:p.heading+Math.PI+(convertible?-.92:.75)
    const length=animal?animal==='pig'?2.04:3.21:p.type==='fighter'?specialFleet.fighter.spec.length:specialFleet[p.type]?.span??(p.type==='tank'?9.8:specs[p.type].length)
    const height=animal?mountTypes[animal].saddle+.93:previewHeight(p.type,specs[p.type])
    const distanceToCar=baseView?1.42*length:target?8.4:road?8.7:Math.max(5.4,1.47*length)
    if(baseView)yaw+=p.type==='fighter'?2.32:p.type==='helicopter'?.47:.18
    if(start)yaw+=this.previewAngle+Math.sin(t*.197)*(road||target?.062:.37)
    for(const offset of [0,-1.5,-.75,Math.PI]){
      const x=p.x-Math.sin(yaw+offset)*distanceToCar,z=p.z+Math.cos(yaw+offset)*distanceToCar
      if(!this.world.hitBuilding(x,z,.4,p.y+2)){yaw+=offset;break}
    }
    // Orbit the model in place so a wall next to a parked car cannot cut
    // through the camera. p is a copy. The driver's pose is untouched.
    if(!start){
      // Face the driver's door towards the viewer, retaining any manual rotation.
      if(inside)Object.assign(p,{walking:false,mount:'',speed:0,throttle:0,braking:false,boosting:false,flight:null})
      else p.heading=yaw-Math.PI-(animal?1.19:convertible?-.98:.82)-u.garageAngle
      p.steer=p.roll=p.pitch=0
    }
    const d=distanceToCar
    const aim=!start?height*.43+.045:special==='bu5'||special==='bu505'?3.6:target?2.9:road?1.8:p.type==='bus'?1.54:.93
    const high=!start?aim+length*(convertible?.285:.152):baseView?6.2:target?1.98:road?3.15:p.type==='bus'?3.25:2.08
    const garageFov=2*Math.atan(Math.max(height*.82,length*.206,length*.655/aspect)/d)
    const feature=start&&previewAttraction(u.mode.id,p,this.world,this.fair.arena,t,aspect,this.previewAngle)
    const hero=start&&!road&&!target
    const fov=!start?garageFov:target?1.06:special==='fighter'?Math.max(.8,2*Math.atan(length*.64/(d*aspect))):road?.89:2*Math.atan(Math.max(height*.98,length*.698/aspect)/d)
    const framing=hero?height*.55-clamp((315-canvas.clientHeight)/240,0,.31):aim
    // Keep the inspection pose separate from the live camera and driver.
    let c
    if(inside){
      c=new Camera(this.world,p)
      c.mode=3;c.headTurn=u.garageLook;c.up=u.garagePitch
      c.firstPerson(p,0,aspect)
    }else if(!start&&u.inspection)c=inspectionCamera(p,specs[p.type],height,yaw,aspect,u)
    else c=feature?.view||orbitView(p,yaw,d,hero?1.38+.28*Math.sin(t*.247):high,framing,fov)
    this.ground.update(p,force)
    this.ground.draw(c)
    this.scenery.update(c,p,force)
    drawRocketStage(this.actors,p)
    drawJetfield(this.actors,p)
    drawField(this.actors,p)
    drawStuntPark(this.actors,p,t)
    drawFair(this.actors,this.world,p,t)
    if(start)drawFireworks(this.actors,p,t+(u.mode.id==='bumper'?8.32:2.46),this.ren.light,this.ren.quality)
    if(feature?.cars)drawBumpers(this.actors,this.world,p,this.fair.arena,feature.cars)
    else this.fair.drawCourt(this.actors,p,true)
    drawPaddock(this.actors,this.world,p)
    drawThrills(this.actors,this.world,p,t)
    drawDragon(this.actors,this.world,p,feature?.time??t,feature?.active,[],c)
    drawChicken(this.actors,this.world,p,t)
    if(baseView&&p.type==='tank')this.cannon.range.draw(this.actors,p)
    if(animal)drawMount(this.actors,this.world,p)
    else if(inside){
      this.ren.dashboard={end:this.ren.objects.length,canvas:u.maps.small,stamp:u.maps.lastMini,sound:null}
      this.actors.cockpit(p,c.seat,u.inspection!=='cabin')
    }else if(feature?.ghost){
      this.actors.vehicle(p,true)
      this.actors.ghost(feature.ghost,p,c)
    }
    else if(!feature)this.actors.vehicle(p,true,0,!isSpecial(p.type))
    this.ren.render(c,p,t,this.weather,dt,canvas)
    if(!start)canvas.getContext('2d').drawImage(this.canvas,0,0)
  }
  draw(dt,clip=null) {
    const me=clip?.player||this.player,p=clip?.player||this.rides.host||me,r=this.ren,c=clip?.camera||this.cam
    const time=clip?.time??this.time,traffic=clip||this.traffic
    const fairTime=clip?.fairTime??this.fair.time,guests=clip?.guests||this.fair.guests
    const ride=clip?null:this.fair.active
    if(ride){
      const view=this.fair.camera(innerWidth/innerHeight)
      Object.assign(c,{seat:null,viewUp:null,yaw:Math.atan2(view.fx,-view.fz)},view)
    }else if(!clip&&this.studio.active){
      // Hold the framing without the live chase camera's shake or recenter.
      const previous=c.dragTime
      c.dragTime=1;c.follow(p,dt,innerWidth/innerHeight);c.dragTime=previous
    }else if(!clip)c.update(p,dt,innerWidth/innerHeight)
    this.ground.update(p,this.warp)
    this.ground.draw(c)
    this.scenery.update(c,p,this.warp)
    this.scenery.waterShow(p,time)
    drawRocketStage(this.actors,p)
    drawJetfield(this.actors,p)
    drawField(this.actors,p)
    drawStuntPark(this.actors,p,time)
    drawFair(this.actors,this.world,p,fairTime,ride,guests)
    drawFireworks(this.actors,p,fairTime,r.light,r.quality)
    if(clip)drawBumpers(this.actors,this.world,p,this.fair.arena,clip.cars)
    else this.fair.drawCourt(this.actors,p)
    drawPaddock(this.actors,this.world,p)
    drawThrills(this.actors,this.world,p,fairTime,ride,guests)
    drawDragon(this.actors,this.world,p,fairTime,ride,guests,c)
    this.traffic.draw(this.actors,c,p,traffic)
    this.online.draw(this.actors,c,me,clip)
    if(!clip&&this.journey.active?.id==='practice')this.actors.ghost(this.journey.ghost.pose,p,c)
    if(clip)drawChicken(this.actors,this.world,p,time)
    else{
      this.school.draw(this.actors)
      this.games.draw()
      this.cannon.draw(this.actors)
    }
    if(p.shower)this.actors.sparks(p.shower)
    drawSplash(this.actors,p)
    if(!p.walking||p.car)drawWreck(this.actors,p.walking?p.car:p,time)
    for(const list of [traffic.near,traffic.parked])for(const v of list){
      if(v.smoking&&distance(p,v)<140)drawWreck(this.actors,v,time)
    }
    let model=null
    if(me.walking&&me.car&&distance(me,me.car)<300)this.actors.vehicle(me.car,true,0,false)
    if(p.walking){
      if(p.mount)drawMount(this.actors,this.world,p,c.mode===3)
      else if(!p.fair&&(c.mode!==3||p.strike))this.actors.person(p,0,0,c.mode===3)
    }else if(c.seat){
      if(!isSpecial(p.type))r.dashboard={end:r.objects.length,canvas:this.ui.maps.small,stamp:this.ui.maps.lastMini,sound:clip?null:this.sound}
      this.actors.cockpit(p,c.seat)
    }else if(c.mode!==2||p.fall||p.wreck)model=this.actors.vehicle(p,true)
    r.still=this.photo||this.reduced.matches
    r.fullFrame=this.photo||this.capture
    const effects=r.updateTrails(p,model,time,this.warp,clip)
    const camera=this.studio.active?this.studio.compose(c,p):c
    const matrix=r.render(camera,p,time,clip?.weather??this.weather,dt,null,effects)
    this.warp=false
    if(!this.photo){this.ui.update(matrix,this.time);this.lobby.draw(matrix)}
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
    const frameTime=(now-this.last)*.001
    if(this.warp||this.paused||this.photo||document.hidden)this.ren.budget.reset()
    else this.ren.budget.tick(frameTime)
    const dt=clamp(frameTime,.001,.09)
    this.last=now
    this.fair.update(Date.now()/1000)
    this.games.tick(now)
    const p=this.player,input=this.games.held?{forward:0,turn:0,footBrake:true}:this.input.read()
    this.fair.bumper?.drive(dt,input)
    if(!this.paused&&!this.photo){
      this.time+=dt;this.cam.rear=input.rear
      this.traffic.update(this.rides.host||p,dt,this.time)
      if(!p.riding&&!p.fair&&!(this.games.events.active&&this.games.held)){
        this.patrol.update(p,dt)
        let left=dt
        while(left>0){
          const h=Math.min(1/60,left)
          p.update(input,h,this.cam.yaw,skies[this.weather].rain||0);left-=h
        }
        this.journey.update(dt)
      }
      this.cannon.update(p,dt)
      this.school.update(p,dt)
    }
    this.lobby.update(p,dt)
    this.fair.positionGuests()
    this.rides.follow()
    const vehicle=this.rides.host||p
    this.sound.update({speed:vehicle.speed,throttle:vehicle.throttle||0,skid:vehicle.skid||0,walking:vehicle.walking,rain:skies[this.weather].rain||0,
      traffic:this.traffic.near,trafficPeers:this.online.peers,listener:vehicle,listenerYaw:Number.isFinite(this.cam.fx)?Math.atan2(this.cam.fx,-this.cam.fz):this.cam.yaw,
      bumper:!!this.fair.bumper,cockpit:this.cam.mode===3&&!vehicle.walking,
      glassTime:this.cam.seat&&!isSpecial(vehicle.type)&&this.ren.optics?.render?this.time:null,
      fairTime:this.fair.time,light:this.ren.light,
      type:vehicle.type,train:this.fair.train,thrill:this.fair.thrill,flight:['loop','park'].includes(vehicle.flight?.mode)?null:vehicle.flight,paused:this.paused||this.photo,nearBus:this.traffic.nearBus,
      siren:p.siren?1:this.patrol.cars.reduce((a,v)=>Math.max(a,1-distance(p,v)/132),this.online.siren||0)},dt)
    if(this.playback.active&&!replayAvailable(this))this.playback.close()
    if(this.playback.active)this.draw(dt,this.playback.update(dt))
    else if(!this.paused){
      this.draw(dt)
      if(!this.photo)this.playback.history.record(this)
    }
    else if(this.preview||this.ui.tab==='start'&&!this.ui.largeMap&&!this.reduced.matches&&
      !this.lobby.dialog.open&&now-this.previewLast>=1000/30-1)this.previewScene(now)
    requestAnimationFrame(this.frame)
  }
}

async function init(){
  const symbol=/** @type {HTMLImageElement} */(el('countySymbol'))
  const [world]=await Promise.all([loadWorld(),document.fonts.load('800 16px Pretendard').catch(()=>{}),symbol.decode().catch(()=>{})])
  new Game(world)
}
init().catch(bootError)
