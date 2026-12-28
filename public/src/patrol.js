import {busPath,Path} from './traffic.js'
import {collisions} from './driver.js'
import {clamp,distance,lerpAngle,wrap,closestSegment} from './math.js'

const look=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)
const locate=p=>({x:p.x,z:p.z,lift:p.lift??0})
const sameLevel=(a,b)=>Math.abs((a.lift||0)-(b.lift||0))<2.6

// The pursuit follows the same directed, right-hand road geometry as ordinary traffic.
function route(world,from,to) {
  const raw=world.route(from,to,true),coords=[]
  for(const p of raw){
    const i=coords.length
    if(!i||Math.hypot(p.x-coords[i-2],p.z-coords[i-1])>.18)coords.push(p.x,p.z)
  }
  if(coords.length<4)return null
  const path=busPath(world,['','',[],coords])
  return path.length>1?path:null
}

function clearRoad(world,p,radius=.70) {
  if(world.blocked(p.x,p.z,radius,p.lift)||world.viaducts.collision(p.x,p.z,radius,p.lift))return false
  return world.roads.at(p.x,p.z).some(s=>s.kind>0&&
    closestSegment(p.x,p.z,s.ax,s.az,s.bx,s.bz).d<s.width/2+.16)
}

function sees(world,car,player) {
  const dx=player.x-car.x,dz=player.z-car.z,d=Math.hypot(dx,dz)
  if(d>158 || (d>31 && (dx*Math.sin(car.heading)-dz*Math.cos(car.heading))/d<-.18))return false
  if(d<32&&!sameLevel(car,player))return false
  const a=world.height(car.x,car.z)+(car.lift||0)+1.56,b=world.height(player.x,player.z)+(player.lift||0)+1.46
  for(let step=3.4;step<d-1;step+=5.8){
    const t=step/d,x=car.x+dx*t,z=car.z+dz*t,y=a+(b-a)*t
    const ground=world.height(x,z),deck=world.viaducts.nearestDeck(x,z,0,null,-1)
    if(world.hitBuilding(x,z,.12,y)||ground>y+.50)return false
    if(deck&&deck.lift>1.5&&Math.abs(ground+deck.lift-.55-y)<.92)return false
  }
  return true
}

export class Patrol {
  /** @param {(event:string, message?:string)=>void} [emit] */
  constructor(world,traffic,emit=()=>{}) {
    this.world=world;this.traffic=traffic;this.emit=emit
    this.cars=[]
    if(traffic)traffic.patrolCars=this.cars
    this.active=true
    this.now=0
    this.recent=new Map()
    this.reset()
  }
  get enabled(){return this.active}
  set enabled(value){
    this.active=Boolean(value)
    if(!this.active)this.reset()
  }
  reset(){
    const near=this.traffic?.near
    if(Array.isArray(near))for(let i=near.length-1;i>=0;i--)
      if(this.cars.includes(near[i]))near.splice(i,1)
    this.cars.length=0;this.level=0;this.heat=0;this.progress=0;this.message=''
    this.wait=0;this.hidden=0;this.halt=0;this.scan=0;this.visible=false
    this.lastKnown=null;this.recent.clear()
  }
  // Severity is normalized to [0,1]. A successful takeover is reported by its caller.
  report(kind,severity=1) {
    if(!this.enabled||!['car','person','take'].includes(kind)||!Number.isFinite(severity))return
    const strength=clamp(severity,0,1),threshold=kind==='car'?.63:kind==='person'?.48:.5
    if(strength<threshold||this.now-(this.recent.get(kind)??-Infinity)<1.65)return
    this.recent.set(kind,this.now)
    const old=this.level
    this.heat=Math.min(3,this.heat+(kind==='person'?1.25:1))
    this.level=Math.max(1,Math.floor(this.heat))
    this.hidden=0;this.halt=0;this.progress=0;this.scan=0;this.wait=0
    this.lastKnown=null
    this.message='순찰차 출동 · '+this.level+'단계'
    if(this.level!==old)this.emit('patrol',this.message)
  }
  publish(){
    const near=this.traffic?.near
    if(!Array.isArray(near))return
    for(const car of this.cars)if(!near.includes(car))near.push(car)
  }
  dispatch(player) {
    const w=this.world,index=this.cars.length,range=105+index*27,origin=this.lastKnown||player
    const crowd=[...(this.traffic?.near||[]),...(this.traffic?.parked||[]),...this.cars]
    const candidates=[]
    for(const edge of w.streetEdges){
      const {s,from,to}=edge
      if(s.tunnel||from.component!==w.mainComponent)continue
      const t=.46,p={x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t}
      const d=distance(origin,p)
      if(d<54||d>range+730||distance(p,player)<48)continue
      const lift=w.viaducts.surface(p.x,p.z,-1,edge.dir,s.index)
      const start={...p,lift,roadIndex:s.index}
      if(crowd.some(v=>sameLevel(start,v)&&distance(v,p)<19))continue
      const toward=((origin.x-p.x)*Math.sin(edge.dir)-(origin.z-p.z)*Math.cos(edge.dir))/d
      const angle=Math.atan2(p.x-origin.x,origin.z-p.z)
      const spread=this.cars.reduce((cost,v)=>{
        const other=Math.atan2(v.x-origin.x,origin.z-v.z)
        return cost+Math.max(0,Math.cos(angle-other)) * 42
      },0)
      candidates.push({p:start,score:Math.abs(d-range)+22*(1-toward)+spread+(sameLevel(start,origin)?0:65)})
    }
    candidates.sort((a,b)=>a.score-b.score)
    for(const {p} of candidates.slice(0,18)){
      const path=route(w,p,this.lastKnown||player)
      if(!path||path.length>distance(p,origin)*3+165)continue
      const a=path.sample(0)
      const lift=w.viaducts.surface(a.x,a.z,-1,a.heading,p.roadIndex)
      const start={...a,lift,y:w.height(a.x,a.z)+lift}
      if(!clearRoad(w,start,.83)||crowd.some(o=>sameLevel(o,start)&&distance(o,start)<13))continue
      const car={...start,type:'sedan',patrol:true,color:'#e4e9e8',damage:[],wheel:0,steer:0,
        speed:7.0,braking:false,at:0,path,hold:0,stuck:0,goal:locate(this.lastKnown||player),repath:1.5+index*.4}
      this.cars.push(car)
      return true
    }
    return false
  }
  redirect(car,target) {
    const candidate=route(this.world,car,target)
    if(!candidate)return
    const snap=candidate.project(car.x,car.z,-1,Math.min(45,candidate.length))
    if(snap.pos<0||snap.d>12)return
    // Join the next legal lane from the vehicle's current location, never jump on replan.
    const join=Math.min(candidate.length,snap.pos+Math.max(3,snap.d*1.55))
    const end=candidate.sample(join),d=distance(car,end)
    let lift=car.lift
    for(let s=1;s<d;s+=1.4){
      const x=car.x+(end.x-car.x)*s/d,z=car.z+(end.z-car.z)*s/d
      const next=this.world.viaducts.surface(x,z,lift,car.heading)
      if(Math.abs(next-lift)>1.65||!clearRoad(this.world,{x,z,lift:next}))return
      lift=next
    }
    const pts=[locate(car)]
    if(d>.12)pts.push(locate(end))
    for(const p of candidate.points)if(p.s>join+.15)pts.push(locate(p))
    if(pts.length<2)return
    car.path=new Path(pts,false,false);car.at=0;car.goal=locate(target)
  }
  follow(car,player,dt) {
    if(car.impact||car.wreck)return
    if(car.hold>0){car.hold-=dt;car.speed=0;return}
    car.repath-=dt
    const target=this.lastKnown,goalMoved=distance(car.goal,target)
    if(car.repath<=0&&goalMoved>5){
      this.redirect(car,target)
      car.repath=1.6+this.cars.indexOf(car)*.34
    }
    const remaining=car.path.length-car.at,d=distance(car,player)
    const lookAhead=car.path.sample(Math.min(car.path.length,car.at+9+car.speed*.30))
    const bend=Math.abs(wrap(car.heading-lookAhead.heading))
    let desired=(15+this.level*2.1)/(1+Math.min(2.3,bend)*.85)
    desired=Math.min(desired,Math.sqrt(2*4.6*Math.max(0,remaining-.15)))
    if(d<16&&this.visible&&sameLevel(car,player))desired=Math.min(desired,Math.max(0,(d-5.3)*1.13+Math.abs(player.speed||0)*.35))
    const old=car.speed
    car.speed+=clamp(desired-car.speed,-dt*7.4,dt*3.7)
    const ds=Math.min(remaining,Math.max(0,car.speed*dt)),at=car.at+ds
    const next=car.path.sample(at),back=car.path.sample(at-1.55),fore=car.path.sample(at+1.55)
    const angle=look(back,fore),heading=lerpAngle(car.heading,angle,1-Math.exp(-dt*11))
    const lift=this.world.viaducts.surface(next.x,next.z,car.lift,heading)
    const body={...next,type:'sedan',heading,lift},crowd=this.traffic?.near||[]
    const blocked=o=>o!==car&&o?.type&&Math.abs(o.x-next.x)<12&&Math.abs(o.z-next.z)<12&&collisions(body,o,.12)
    if(Math.abs(lift-car.lift)>1.65||!clearRoad(this.world,body)||crowd.some(blocked)||this.cars.some(blocked)||
       (!player.walking&&blocked(player))){
      car.braking=true;car.speed=0;car.stuck+=dt
      if(car.stuck>2.5&&car.repath<=0){this.redirect(car,target);car.repath=2.7}
      return
    }
    car.stuck=0;car.braking=car.speed<old-.10||desired<.4
    car.steer=clamp(wrap(heading-car.heading)*4,-1,1)
    car.wheel=(car.wheel+ds/.325)%(Math.PI*2)
    car.x=next.x;car.z=next.z;car.at=at;car.heading=heading
    car.lift=lift;car.y=this.world.height(next.x,next.z)+lift
  }
  update(player,dt) {
    dt=clamp(Number.isFinite(dt)?dt:0,0,.20);this.now+=dt
    if(!this.enabled||!this.level)return
    if(!this.lastKnown)this.lastKnown=locate(player)
    this.wait-=dt
    if(this.cars.length<this.level&&this.wait<=0){
      this.wait=this.dispatch(player) ? .65 : 1.4
    }
    this.publish()
    this.scan-=dt
    if(this.scan<=0){
      this.visible=this.cars.some(c=>!c.impact&&sees(this.world,c,player));this.scan=.26
      if(this.visible)this.lastKnown=locate(player)
    }
    for(const car of this.cars)this.follow(car,player,dt)
    const close=this.visible&&this.cars.some(c=>!c.impact&&sameLevel(c,player)&&distance(c,player)<11.6)
    if(close&&Math.abs(player.speed||0)<.95){
      this.halt+=dt;this.hidden=0;this.progress=clamp(this.halt/3.3,0,1)
      this.message='정차 확인 중'
      if(this.halt>=3.3){
        this.reset()
        const road=this.world.roadFor(player,1200,2)
        if(road)road.roadIndex=road.s.index
        if(road&&typeof player.relocate==='function')player.relocate(road,road.s.angle)
        this.message='추격 종료 · 안전한 도로로 복귀'
        this.emit('patrol',this.message)
      }
      return
    }
    this.halt=0
    if(this.visible){
      this.hidden=0;this.progress=0;this.message='추격 중 · '+this.level+'단계'
    }else{
      this.hidden+=dt
      const seconds=12+this.level*3
      this.progress=clamp(this.hidden/seconds,0,1);this.message='마지막 위치 수색 중'
      if(this.hidden>=seconds){
        this.reset();this.message='수색 종료 · 추격 해제';this.emit('patrol',this.message)
      }
    }
  }
}
