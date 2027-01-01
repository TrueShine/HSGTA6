import {SPAWN} from './driver.js'
import {LapGhost} from './lap-ghost.js'
import {distance,closestSegment,mix,wrap} from './math.js'
import {practiceStart,driftStart,courseMission} from './practice.js'
import {loopStart} from './loop.js'
import {jetPlace} from './jetfield.js'
import {fieldPlaces} from './airfield.js'
import {parkPlace} from './stunt-park.js'
import {fair,fairPlace} from './fair.js'
import {garagePreferences} from './tuning.js'
import {buyeong505} from './apartments.js'

const storeEntrance={x:-216,z:822,heading:0,lift:0}
const westGate={x:-182.76,z:731.2,heading:0,lift:0}
const PLACES=[
  ['gwang','광덕로',126.99239,35.05685,3],
  ['hanyang','화순 한양립스',126.979663,35.052943,1],
  ['nanum','나눔의교회',126.978423,35.054557,1],
  ['flyover','화보로 고가도로',126.9727101,35.0540689,5],
  ['underpass','오성로 고가 아래',126.97145,35.05322,4],
  ['ramp','화보로 진입로',126.9721685,35.0506523,5],
  ['exit','화보로 진출로 앞',126.9726149,35.0486953,5],
  ['seoyang','서양로 벌고천 방면',126.9777198,35.0524461,4],
  ['gyori','교리IC 진입로',126.9771484,35.0659040,4],
  ['bu5','화순부영5차',126.99239,35.06285,3],
  ['bu505',buyeong505.name,126.99244,35.06236,3],
  ['post','화순우체국',126.99075,35.06072,3],
  ['office','화순군청',126.9862989,35.0642545,1],
  ['market','화순 고인돌시장',126.98357,35.05951,2],
  ['terminal','화순시외버스터미널',126.98330,35.05632,2],
  ['station','화순역',126.9621871,35.0515494,1],
  ['hani','하니움문화스포츠센터',126.965287,35.048423,1],
  ['fountain','꽃강길 음악분수',126.9670964,35.046733,1],
  ['lookout','개미산전망대',126.965285,35.045027,1],
  ['hospital','화순전남대학교병원',127.002585,35.05937,2],
  ['temple','만연사',126.9846996,35.0829113,1],
  ['lake','세량지',126.91955,35.07905,1],
  ['east','수만리 양떼목장',127.012589,35.094433,1]
]

export const landmarkViews={fair:fair.lookAt,bu5:{x:1154,z:-296},bu505:buyeong505,nonghyup:{x:-215,z:797},lips105:{x:-156,z:705},hanyang:{x:-47,z:757},nanum:{x:-159,z:633},office:{x:585,z:-493}}
const sameLevel=(a,b)=>Math.abs((a.lift||0)-(b.lift||0))<2.6
export const formatDistance=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(1)+' km'
export function clockText(s){
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')+'.'+Math.floor(s%1*10)
}
function safeStorage(){
  try{return JSON.parse(localStorage.getItem('hs-drive-progress-v1')||'{}')||{}}catch{return {}}
}

function destinations(w){
  const places=PLACES.map(([id,name,lon,lat,k])=>{
    const real=w.coords(lon,lat),p=w.navPoint(real.x,real.z,1200,k)
    const lift=w.viaducts.surface(p.x,p.z,-1,p.s.angle,p.s.index)
    return {id,name,real,x:p.x,z:p.z,heading:p.s.angle,road:p.s.name,roadIndex:p.s.index,lift}
  })
  return [...places.slice(0,2),
    {...practiceStart,real:practiceStart,id:'practice',name:'한양립스 운전연습장',road:'강변 연습 서킷'},
    {...loopStart,real:loopStart,id:'loop',name:'360° 수직 루프',road:'로드스터 시연장 남쪽',driveway:true},
    {...driftStart,real:driftStart,id:'drift',name:'원형 드리프트장',road:'한양립스 운전연습장'},
    parkPlace,fairPlace,jetPlace,...fieldPlaces,
    {...westGate,real:westGate,id:'lips105',name:'한양립스 105동',road:'서쪽 출입구',roadIndex:635},
    {...storeEntrance,real:storeEntrance,id:'nonghyup',name:'화순농협 서부지점',road:'서양로 41',driveway:true},...places.slice(2)]
}
function roadPoint(w,x,z,name,road){
  const p=w.nearest(x,z,80,s=>s.name===road&&s.kind>=2)||w.navPoint(x,z)
  return {x:p.x,z:p.z,heading:p.s.angle,name}
}

export class Journey {
  /** @param {(event:string, message?:string)=>void} [emit] */
  constructor(w,player,traffic,emit=()=>{}){
    this.w=w;this.player=player;this.emit=emit
    this.places=destinations(w)
    const byId=id=>this.places.find(p=>p.id===id)
    const path=traffic.paths.find(p=>p.route==='220'&&p.destination==='삼천리'&&p.stops.length>20)
    const start=path.stops.findIndex(p=>p.name==='중앙병원')
    const stops=path.stops.slice(start,start+5)
    const save=safeStorage()
    this.records=save.records||{}
    this.visited=new Set(Array.isArray(save.visited)?save.visited:[])
    this.missions=[
      courseMission(),
      {id:'sprint',title:'광덕로 스프린트',kind:'타임어택',desc:'광덕로를 따라 북쪽으로 달리다가 중앙로에서 좌회전하세요. 우체국을 지나 시장까지 기록을 겨룹니다.',
        start:SPAWN,targets:[roadPoint(w,1131,137,'부영아파트 앞','광덕로'),roadPoint(w,1132,-42,'중앙로 교차로','광덕로'),byId('post'),roadPoint(w,735,-51,'화순교','중앙로'),roadPoint(w,319,-49,'고인돌시장 입구','중앙로')],goal:80},
      {id:'bus',title:'220번 운전석',kind:'버스 운행',desc:'농어촌버스 220번을 운전하세요. 중앙병원부터 교육청까지 각 정류장에서 2초간 정차하면 승객이 오릅니다.',
        start:path.sample(stops[0].at-83),targets:stops,vehicle:'bus',stop:2,goal:160},
      {id:'parcel',title:'장날 배달',kind:'화물 운송',desc:'파란 1톤 트럭에 시장 물품을 싣고, 터미널과 화순역으로 배송하세요. 각 지점에서 잠시 멈춰 주세요.',
        start:roadPoint(w,162,118,'칠충로','칠충로'),targets:[byId('market'),byId('terminal'),byId('station')],vehicle:'truck',stop:1.25,goal:165},
      {id:'night',title:'화순천의 밤',kind:'야간 투어',desc:'하니움에서 물줄기를 따라 꽃강길을 지나 개미산까지 이동하세요. 전망대 앞에서는 차에서 내려 도보로 도착하세요.',
        start:byId('station'),targets:[byId('hani'),byId('fountain'),byId('lookout')],weather:2,walkFinish:true,goal:220},
      {id:'hill',title:'수만리 힐클라임',kind:'산악 주행',desc:'군청에서 출발해 만연사 앞길과 수만리로 이어지는 산악 구간을 완주하세요. 굽은 길에서는 속도를 줄이세요.',
        start:byId('office'),targets:[byId('temple'),byId('east')],goal:310}
    ]
    this.ghost=new LapGhost(this.missions.find(m=>m.id==='practice').targets)
    this.active=null;this.target=null;this.route=[]
    this.elapsed=0;this.step=0;this.wait=0;this.nextRoute=0;this.remaining=0
    this.result=null;this.visitTime=0
  }
  save(){
    try{localStorage.setItem('hs-drive-progress-v1',JSON.stringify({records:this.records,visited:[...this.visited]}))}catch{}
  }
  clear(){
    this.grid=null
    this.ghost.clear()
    this.active=null;this.target=null;this.route=[];this.step=0;this.elapsed=0;this.wait=0;this.result=null
  }
  goTo(p){
    this.clear()
    this.target=p
    this.refresh()
    this.emit('nav',p.name+' 경로 안내')
  }
  travel(p,spot=null){
    this.clear()
    const moved=spot||this.player.roadSpot(p,p.heading,true)
    if(moved)this.player.teleport(moved)
    this.lookAt=landmarkViews[p.id]||null
    if(moved&&sameLevel(p,this.player)&&distance(p,this.player)<25)this.emit('travel',p.name+' 도착')
    else {
      this.emit('travel')
      this.goTo(p)
    }
  }
  start(id){
    const mission=this.missions.find(m=>m.id===id)
    if(!mission)return
    this.clear()
    const driver=this.player,previous=driver.type
    if(mission.vehicle){
      driver.type=mission.vehicle
      driver.color=mission.vehicle==='truck'?'#3279ac':'#efc43c'
      driver.route='220';driver.destination='삼천리'
    }else if(driver.type==='bus'||driver.type==='truck'){
      driver.type='sport';driver.color='#12161d'
    }
    if(driver.type!==previous){
      driver.registration=undefined;driver.tune=0
      Object.assign(driver,garagePreferences.get(driver.type))
    }
    const start={...mission.start}
    if(!mission.vehicle&&mission.id!=='sprint'){
      const dest=mission.targets[0]
      const path=this.w.route(start,dest),next=path.find(p=>distance(p,start)>4)
      if(next)start.heading=Math.atan2(next.x-start.x,start.z-next.z)
    }
    driver.damage=[];driver.teleport(start)
    if(driver.hitAt(driver.x,driver.z,driver.heading))driver.relocate(start)
    this.active=mission;this.target=mission.targets[0]
    if(mission.id==='practice'){
      this.ghost.start(driver)
      this.grid={x:driver.x,z:driver.z,life:driver.life,type:driver.type}
    }
    this.refresh()
    this.emit('start',mission.title)
  }
  refresh(){
    const player=this.player
    this.route=this.w.route(player,this.target)
    // The paved customer entrance extends beyond the end of the public road.
    if(this.target.driveway&&this.route.length)this.route.push({x:this.target.x,z:this.target.z})
    this.lastRoute={x:player.x,z:player.z};this.nextRoute=.75
    this.measure()
  }
  measure(){
    const p=this.player,r=this.route,t=this.target
    if(!t)return
    let d=0,turn=0,td=Infinity
    if(r.length<2)d=distance(p,t)
    else {
      let start=0,nearest=null
      for(let i=1;i<Math.min(9,r.length);i++){
        const near=closestSegment(p.x,p.z,r[i-1].x,r[i-1].z,r[i].x,r[i].z)
        if(!nearest||near.d<nearest.d){nearest=near;start=i}
      }
      const from=nearest||p
      d=distance(p,from)+distance(from,r[start])
      let previous=Math.atan2(r[start].x-from.x,from.z-r[start].z)
      for(let i=start+1;i<r.length;i++){
        const a=r[i-1],b=r[i],delta=distance(a,b)
        if(delta<.2)continue
        const dir=Math.atan2(b.x-a.x,a.z-b.z),angle=wrap(dir-previous)
        if(d>3&&td===Infinity&&Math.abs(angle)>.59){td=d;turn=angle}
        d+=delta;previous=dir
      }
    }
    this.remaining=d;this.turnDistance=td;this.turn=turn
  }
  get instruction(){
    if(!this.active)return ''
    if(this.active.walkFinish&&this.step===this.active.targets.length-1)return '도보로 도착'
    if(this.active.stop)return this.wait>0?'정차 중 '+Math.ceil(this.active.stop-this.wait)+'초':'목적지에서 정차'
    return '통과 지점 '+(this.step+1)+' / '+this.active.targets.length
  }
  update(dt){
    const player=this.player
    // Loading the course, changing view and joining from a phone must not
    // cost lap time. Release the clock and ghost on the same simulation tick.
    if(this.grid){
      if(player.life===this.grid.life&&player.type===this.grid.type&&!player.walking&&!player.flight&&
        !player.fall&&!player.wreck&&Math.abs(player.speed)<.05&&distance(player,this.grid)<.02)return
      this.grid=null
    }
    if(this.active?.id==='practice')this.ghost.update(player,this.elapsed+dt)
    if(player.flight||player.demo){
      if(this.active)this.elapsed+=dt
      this.wait=0
      if(this.target)this.remaining=distance(player,this.target)
      return
    }
    this.visitTime-=dt
    if(this.visitTime<=0){
      this.visitTime=.5
      for(const p of this.places)if(!this.visited.has(p.id)&&distance(p,player)<(p.id==='nonghyup'||p.id==='seoyang'||p.id==='bu505'?12:38)&&sameLevel(p,player)){
        this.visited.add(p.id);this.save()
        if(!this.target&&p.id!=='gwang')this.emit('visit',p.name+' · '+this.visited.size+' / '+this.places.length+' 방문')
      }
    }
    if(!this.target)return
    if(this.active)this.elapsed+=dt
    this.nextRoute-=dt
    if(this.nextRoute<=0&&distance(this.lastRoute,player)>6)this.refresh()
    else this.measure()
    // Dedicated games confirm their own stops, vehicle changes and finish times.
    if(this.target.taxi||this.target.event)return
    const active=this.active
    const circuit=active?.id==='practice'
    const near=distance(player,this.target)<(circuit?9:this.target.driveway?8:active?.stop?13:active?17:21)&&sameLevel(player,this.target)
    if(!near){this.wait=0;return}
    if(circuit){
      if(player.walking||!this.w.isPracticePavement(player.x,player.z,player.lift))return
      if(this.step===active.targets.length-1&&player.x<this.target.x)return
    }
    if(!active){
      const name=this.target.name
      this.clear();this.emit('arrive',name+' 도착')
      return
    }
    if(active.vehicle&&(player.type!==active.vehicle||player.walking))return
    if(active.walkFinish&&this.step===active.targets.length-1&&!player.walking)return
    if(active.stop){
      if(Math.abs(player.speed)>.72){this.wait=0;return}
      this.wait+=dt
      if(this.wait<active.stop)return
    }
    this.step++;this.wait=0
    if(circuit)this.ghost.checkpoint(player,this.step,this.elapsed)
    if(this.step<active.targets.length){
      this.target=active.targets[this.step];this.refresh()
      this.emit('waypoint',this.step+' / '+active.targets.length+' 완료')
    }else{
      if(circuit)this.ghost.finish()
      const before=this.records[active.id]
      const best=!before||this.elapsed<before
      if(best)this.records[active.id]=this.elapsed
      this.save()
      const result={mission:active,time:this.elapsed,best,record:this.records[active.id]}
      this.clear();this.result=result
      this.emit('finish',active.title+' 완주')
    }
  }
}
