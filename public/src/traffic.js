import {bays} from './parking.js'
import {yieldToRear,mergeRoom} from './yield.js'
import {placePedestrian} from './terrain.js'
import {rng,pick,clamp,distance,wrap,closestSegment,len,mix,lerpAngle,inRing} from './math.js'
import {specs,randomPaint,rollWheels} from './actors.js'
import {collisions} from './driver.js'
import {regularFleet} from './fleet.js'
import {rocketBay,onRocketPad,lineup,policeBay} from './rocket-pad.js'
import {jetfield,jetPlace,onJetfield} from './jetfield.js'
import {field,fieldPlaces,onField} from './airfield.js'
import {onPark} from './stunt-park.js'
import {onFair} from './fair.js'
import {nearDragon} from './dragon.js'

const models=['sedan','morning','sport','truck','suv','sportage','rexton','compact',
  'sport','sportage','truck','morning','countryman','x5',...Object.keys(regularFleet),
  'avante','sonata','grandeur','avante','santafe','sorento','carnival']
const crossingSteps=[0,3,6,10,15,21,28,36]
const busCrossingSteps=[0,1,2,3,4,5,6,7,8,9,10,13,15,21,28,36]
const ordinaryLimit=26
const empty=[]
function separation2(a,b){const x=a.x-b.x,z=a.z-b.z;return x*x+z*z}
function crowdsWalker(people,walker,next,radius){
  for(const other of people){
    if(other===walker)continue
    const dx=next.x-other.x
    if(Math.abs(dx)>=radius)continue
    const dz=next.z-other.z,d=dx*dx+dz*dz
    if(d<radius*radius&&d<separation2(walker,other))return true
  }
  return false
}
const signalCell=(x,z)=>x*65536+z
const showCars=()=>[...lineup,policeBay].map(b=>({...b,display:true,showSlot:b===policeBay?'police':b.type}))
const majorRoad=s=>s.kind>=4||s.lanes>=4
const at=(a,b,t)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)})
const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)
function laneOffset(s, inner=false) {
  const lanes=Math.max(1,s.lanes),half=s.width/2
  if(s.one&&lanes===1)return 0
  if(!s.one&&lanes===1)return half*.48
  const laneWidth=s.width/lanes
  const nextLane=inner&&(s.one?lanes>=2:lanes>=4)
  return half-laneWidth*(nextLane?1.5:.5)
}

function rounded(points,bus) {
  if(points.length<3)return points
  const list=[points[0]]
  for(let i=1;i<points.length-1;i++) {
    const a=points[i-1],b=points[i],c=points[i+1]
    const d1=distance(a,b),d2=distance(b,c)
    if(Math.min(d1,d2)<.05)continue
    const turn=Math.abs(wrap(heading(b,c)-heading(a,b)))
    if(turn<.11){list.push(b);continue}
    const d=Math.min(bus?7.4:5,d1*.48,d2*.48)
    const p=at(b,a,d/d1),q=at(b,c,d/d2)
    for(let k=0;k<=4;k++){
      const t=k*.25
      list.push(at(at(p,b,t),at(b,q,t),t))
    }
  }
  list.push(points.at(-1))
  return list
}

export class Path {
  constructor(points,bus=false,smooth=true){
    this.route=''
    this.destination=''
    this.stops=[]
    this.points=smooth?rounded(points,bus):points
    this.length=0
    this.points[0].s=0
    this.segmentHeadings=new Float64Array(this.points.length)
    this.segmentIndex=1
    for(let i=1;i<this.points.length;i++){
      const a=this.points[i-1],b=this.points[i]
      this.length+=distance(a,b);b.s=this.length
      this.segmentHeadings[i]=heading(a,b)
    }
  }
  sample(pos) {
    const p=this.points
    let lo=this.segmentIndex
    if(pos>p[lo].s||pos<=p[lo-1].s){
      let hi=p.length-1
      lo=1
      while(lo<hi){
        const i=(lo+hi)>>1
        if(p[i].s<pos)lo=i+1
        else hi=i
      }
      this.segmentIndex=lo
    }
    const a=p[lo-1],b=p[lo]
    const t=clamp((pos-a.s)/(b.s-a.s||1),0,1)
    return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),heading:this.segmentHeadings[lo]}
  }
  project(x,z,after=-1,before=Infinity){
    let best=Infinity,pos=-1
    for(let i=1;i<this.points.length;i++){
      const a=this.points[i-1],b=this.points[i]
      if(b.s<after)continue
      if(a.s>before)break
      const near=closestSegment(x,z,a.x,a.z,b.x,b.z)
      const at=mix(a.s,b.s,near.t)
      if(at>=after&&at<=before&&near.d<best){pos=at;best=near.d}
    }
    return {pos,d:best}
  }
}

// Offset each directed road segment using its own width and lane count. At a
// junction the approach and exit each retain their lane until the curved turn.
function offsetPath(points,offsets,bus){
  const dirs=[]
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],d=distance(a,b)||1
    dirs.push({x:(b.x-a.x)/d,z:(b.z-a.z)/d,d})
  }
  const lanePoint=(p,u,f,off)=>({x:p.x+u.x*f-u.z*off,z:p.z+u.z*f+u.x*off})
  const line=[lanePoint(points[0],dirs[0],0,offsets[0])]
  for(let i=1;i<points.length-1;i++){
    const p=points[i],a=dirs[i-1],b=dirs[i],left=offsets[i-1],right=offsets[i]
    const dot=clamp(a.x*b.x+a.z*b.z,-1,1),angle=Math.acos(dot)
    if(angle<.035&&Math.abs(left-right)<.10) {
      line.push(lanePoint(p,b,0,right))
      continue
    }
    const width=Math.max(Math.abs(left),Math.abs(right))
    const trim=clamp((bus?4.4:3.0)*angle+width*Math.sin(angle/2)+Math.abs(left-right)*2,1,13)
    const da=Math.min(trim,a.d*.45),db=Math.min(trim,b.d*.45)
    const u=lanePoint(p,a,-da,left),v=lanePoint(p,b,db,right)
    const c=lanePoint(u,a,da*.70,0),d=lanePoint(v,b,-db*.70,0)
    line.push(u)
    const count=angle>1.45?7:4
    for(let j=1;j<count;j++){
      const t=j/count,one=1-t
      line.push({x:one**3*u.x+3*one**2*t*c.x+3*one*t**2*d.x+t**3*v.x,
        z:one**3*u.z+3*one**2*t*c.z+3*one*t**2*d.z+t**3*v.z})
    }
    line.push(v)
  }
  line.push(lanePoint(points.at(-1),dirs.at(-1),0,offsets.at(-1)))
  return new Path(line,bus,false)
}

export function busPath(world,line) {
  const [number,destination,ids,coords]=line,points=[],offsets=[]
  for(let i=0;i<coords.length;i+=2) {
    const p={x:coords[i],z:coords[i+1]},prev=points.at(-1)
    if(prev&&distance(prev,p)<.15)continue
    if(prev){
      const mid=at(prev,p,.5),angle=heading(prev,p)
      const road=world.nearest(mid.x,mid.z,22,s=>s.kind>=2&&
        (s.one?Math.cos(s.angle-angle):Math.abs(Math.cos(s.angle-angle)))>.55)
      offsets.push(road?laneOffset(road.s):1.28)
    }
    points.push(p)
  }
  const path=offsetPath(points,offsets,true)
  path.route=number;path.destination=destination
  path.stops=[]
  let after=0
  for(const id of ids){
    const [name,x,z]=world.data.stops[id],spot=path.project(x,z,after)
    if(spot.d>45||spot.pos<0)continue
    path.stops.push({id,name,at:spot.pos,...path.sample(spot.pos)})
    after=spot.pos+3
  }
  return path
}

export function streetPath(first,rnd,bus=false){
  let edge=first
  const points=[], offsets=[], inner=!bus&&rnd()<.58
  const passedExits=new Set()
  let traveled=0
  for(let i=0;i<130&&traveled<1420;i++){
    const {from,to,s,dir}=edge
    if(!points.length)points.push(from)
    points.push(to);offsets.push(laneOffset(s,inner))
    traveled+=s.d
    let choices=to.edges.filter(e=>e.to!==from&&e.s.kind>=2)
    if(!choices.length)break
    // The shallow curve usually scores above every exit. Once the vehicle
    // returns to an exit it already passed, take a legal road out of the circle.
    if(s.circle){
      const exits=choices.filter(e=>!e.s.circle)
      if(exits.length){
        if(passedExits.has(to))choices=exits
        passedExits.add(to)
      }
    }else passedExits.clear()
    let best=-Infinity
    for(const e of choices){
      const turn=Math.abs(wrap(e.dir-dir))
      const score=(e.s.name===s.name?.45:0)+(e.s.kind>=3?.63:0)+Math.cos(turn)*1.35+rnd()*1.37
      if(score>best){best=score;edge=e}
    }
  }
  return offsetPath(points,offsets,bus)
}

function roadPose(v,at) {
  const p=v.path.sample(at),pass=v.pass
  if(!pass||at<=pass.start||at>=pass.end)return p
  let blend=1,slope=0
  if(at<pass.out||at>pass.back){
    const outward=at<pass.out
    const length=outward?pass.out-pass.start:pass.end-pass.back
    const t=(outward?at-pass.start:pass.end-at)/length
    blend=t*t*(3-2*t)
    slope=(outward?1:-1)*6*t*(1-t)/length
  }
  return {x:p.x+Math.cos(p.heading)*pass.shift*blend,
    z:p.z+Math.sin(p.heading)*pass.shift*blend,heading:p.heading+Math.atan(pass.shift*slope)}
}

function vehicle(path,at,type,color,speed,cruise){
  const data={...path.sample(at),path,at,type,color,speed,cruise,steer:0,wheel:0,hold:0,braking:false,
    route:path.route,destination:path.destination,stuck:0,terminal:false,deadhead:false,service:path}
  data.next=path.stops?.findIndex(s=>s.at>at+4)??-1
  return data
}

export function lightsGreen(signal,time,perpendicular=false) {
  return (time+(Math.abs(signal.s.dx)>.7?8:0)+(perpendicular?8:0))%16<7
}

const sameLevel=(a,b)=>Math.abs((a.lift||0)-(b.lift||0))<2.4
function locate(w,v,ref=v.lift??-1,road=-1) {
  v.lift=w.viaducts?.surface(v.x,v.z,ref,v.heading,road)||0
  v.y=w.height(v.x,v.z)+v.lift
  return v
}

export class Traffic {
  constructor(w,finds=null){
    this.w=w;this.rnd=rng(821756)
    this.finds=finds
    this.paths=w.data.lines.map(l=>busPath(w,l))
    this.buses=[];this.patrolCars=[]
    this.cars=[]
    // Eight BIS services share the university hospital stops. Stagger their
    // initial arrivals in both directions, including the 1003 at its terminus.
    const hospitalLines=this.paths.filter(path=>path.stops.some(stop=>stop.name==='화순전남대병원'))
    for(const path of this.paths) {
      const hospital=path.stops.find(stop=>stop.name==='화순전남대병원')
      const count=Math.max(1,Math.ceil(path.length/(hospital?5600:2450)))
      for(let j=0;j<count;j++) {
        let at=(j+.27+this.rnd()*.42)*path.length/count
        if(hospital){
          const gap=path.length/count,slot=hospitalLines.indexOf(path)
          at=(hospital.at-25-gap*slot/hospitalLines.length+j*gap+path.length)%path.length
          // Some inbound lines double back near the stop. Measure map distance
          // as well so a second bus does not start on the adjacent approach.
          if(slot||j)for(let k=0;k<8&&distance(path.sample(at),hospital)<175;k++)at=(at+90)%path.length
        }
        for(let k=0;k<45&&this.buses.some(v=>distance(v,path.sample(at))<18);k++) at=(at+21)%path.length
        this.buses.push(locate(w,vehicle(path,at,'bus','',8,10.8+this.rnd()*2.6)))
      }
    }
    this.cars=[];this.people=[];this.near=[]
    this.pool=[];this.lastRef={x:Infinity,z:Infinity}
    this.parked=[];this.userParked=[];this.peers=null
    this.exhibits=showCars()
    this.trainingCars=[...fieldPlaces,jetPlace].map(({x,z,heading,vehicle:type,color})=>({
      x,z,heading,type,color,speed:0,lift:0,display:true,showSlot:type,wheel:0
    }))
    this.paintOffset=Math.random()
    this.forecourt=bays.filter(b=>b.type).map(b=>({...b,color:randomPaint(b.type),speed:0}))
    this.timer=0
    this.nearBus=0
    this.serial=0;this.majorArrivals=0;this.reservations=new Map()
  }
  reset(pos) {
    this.finds?.clear()
    this.display=null
    if(pos.demo)this.exhibits=showCars()
    this.cars=[];this.people=[];this.near=[];this.parked=[]
    this.refresh(pos)
    for(const v of this.buses)if(!v.impact)locate(this.w,v,-1)
    for(let i=0;i<ordinaryLimit;i++)this.addCar(pos,true)
    // Seed the usual distribution first, including its spacing checks. Keep
    // every second major-road arrival and all vehicles assigned to small roads.
    this.majorArrivals=0
    this.cars=this.cars.filter(v=>!v.majorSpawn||this.majorArrivals++%2===0)
    for(let i=0;i<26;i++)this.addPerson(pos,true)
    this.parking(pos)
    this.near=[...this.buses,...this.cars].filter(a=>distance(a,pos)<280)
  }
  // Place one regularly scheduled service on the opening street. It continues on its BIS route.
  opening(pos) {
    const bus=this.buses.find(b=>b.route==='217'&&b.destination==='사평')
    if(!bus){this.reset(pos);return}
    const snap=bus.path.project(1126,287)
    if(snap.d<12){
      Object.assign(bus,vehicle(bus.path,snap.pos,'bus','',5.6,10.6))
    }
    for(const b of this.buses) {
      if(b===bus)continue
      if(distance(b,pos)<93){
        b.at=(b.at+188)%b.path.length
        Object.assign(b,vehicle(b.path,b.at,'bus','',8,b.cruise))
      }
    }
    this.reset(pos)
  }
  refresh(pos) {
    this.lastRef={x:pos.x,z:pos.z}
    this.pool=this.w.streetEdges.filter(e=>e.s.d>25&&!e.s.tunnel&&
      Math.min(distance(e.from,pos),distance(e.to,pos))<339)
    this.walkEdges=this.pool.filter(e=>e.s.kind===3&&!e.s.bridge&&!e.s.one)
    this.walkEdges.sort((a,b)=>distance(a.from,pos)-distance(b.from,pos))
    this.walkEdges.length=Math.min(30,this.walkEdges.length)
  }
  addCar(pos,initial=false) {
    if(!this.pool.length)return
    // A retained arterial car represents two of the original traffic slots.
    // Scheduled buses and rare encounters use independent dispatchers.
    let room=ordinaryLimit
    if(!initial)for(const v of this.cars){
      if(v.majorSpawn!==undefined)room-=v.majorSpawn?2:1
    }
    if(room<=0)return
    const rnd=this.rnd
    for(let i=0;i<14;i++){
      const e=pick(this.pool,rnd),f=rnd()
      const arterial=majorRoad(e.s)
      if(arterial&&room<2)continue
      const p=at(e.from,e.to,f),d=distance(pos,p)
      if(d<(initial?18:103)||d>(initial?232:320))continue

      const path=streetPath(e,rnd)
      if(path.length-e.s.d*f<95)continue
      const type=pick(models,rnd)
      const color=randomPaint(type,(rnd()+this.paintOffset)%1)
      const v=vehicle(path,Math.min(path.length-4,e.s.d*f),type,color,6+rnd()*4,9+rnd()*6)
      locate(this.w,v,-1,e.s.index)
      if(this.w.hitBuilding(v.x,v.z,1)||!this.w.inside(v.x,v.z)||
        [...this.cars,...this.buses,...this.userParked,pos].some(a=>sameLevel(v,a)&&distance(v,a)<17))continue
      // Leave the two northbound taxi grid lanes clear to the first pickup.
      // Later traffic enters normally, including the scheduled buses.
      if(initial&&pos.taxi&&v.x>1129.8&&v.x<1139&&v.z>119&&v.z<350)continue
      if(!initial&&arterial&&this.majorArrivals++%2)return
      this.cars.push({...v,majorSpawn:arterial})
      return
    }
  }
  // Look for an approaching lane, not simply the closest vehicle. Existing
  // traffic must never change models in the player's field of view.
  spawnRare(pos,type,random){
    const spec=specs[type],w=this.w
    const color=randomPaint(type,random())
    const parked=()=>{
      if(Math.abs(pos.lift||0)>=2.4)return null
      const slots=bays.filter(b=>!b.type&&b.length>=spec.length+.17&&distance(b,pos)>18&&distance(b,pos)<138)
      if(slots.length){
        const bay=pick(slots,random)
        const v={...bay,type,color,speed:0,lift:0}
        if(![...this.parked,...this.cars,...this.buses].some(o=>sameLevel(v,o)&&collisions(v,o,.22))){
          this.parked.push(locate(w,v,0))
          return v
        }
      }
      const lots=w.plots.near(pos.x,pos.z,140).filter(l=>l.type==='lot'&&distance(l,pos)<135)
      for(const lot of lots){
        for(const dx of [-5.7,5.7,0])for(const dz of [0,6.4,-6.4]){
          const x=lot.x+dx,z=lot.z+dz
          const v={type,x,z,heading:random()<.5?0:Math.PI,color,lift:0,speed:0}
          if(distance(v,pos)<49||distance(v,pos)>136||this.parked.some(o=>distance(o,v)<3.6))continue
          const half=spec.length/2+.3
          const road=w.nearest(x,z,16,s=>s.kind>0)
          if(road&&road.d<road.s.width/2+half)continue
          if([-1,1].some(s=>[-1,1].some(k=>!inRing(lot.ring,x+s*1.24,z+k*half))))continue
          if([-1,0,1].some(k=>w.blocked(x,z+k*(half-1),1.18,0)||w.viaducts.collision(x,z+k*(half-1),1.18,0)))continue
          if([...this.parked,...this.cars,...this.buses].some(o=>sameLevel(v,o)&&collisions(v,o,.46)))continue
          this.parked.push(locate(w,v,0))
          return v
        }
      }
      return null
    }
    const preferLot=random()<.24
    if(preferLot){
      const v=parked()
      if(v)return v
    }
    let best=null,score=Infinity
    const paths=this.cars.map(v=>v.path)
    // Include roads with few vehicles, and routes that have not been used yet.
    for(const edge of this.pool){
      if(edge.s.width/edge.s.lanes<spec.width+.18||edge.s.circle)continue
      const dx=pos.x-edge.from.x,dz=pos.z-edge.from.z
      if(dx*Math.sin(edge.dir)-dz*Math.cos(edge.dir)>60)paths.push(streetPath(edge,random))
    }
    const consider=path=>{
      const closest=path.project(pos.x,pos.z,0,900)
      if(closest.d>90||closest.pos<93||path.length-closest.pos<18)return
      const start=Math.max(0,closest.pos-105-random()*42)
      const v=vehicle(path,start,type,color,6.5+random()*2,8.2+random()*2.2)
      const d=distance(v,pos)
      if(d<92||d>185)return
      const road=w.nearest(v.x,v.z,12,s=>s.kind>=2&&!s.tunnel&&Math.abs(Math.cos(s.angle-v.heading))>.86)
      if(!road||road.s.width/road.s.lanes<spec.width+.18||road.d+spec.width*.45>road.s.width*.5+.35)return
      locate(w,v,-1,road.s.index)
      const arrival=path.sample(closest.pos)
      if(closest.d<34&&!sameLevel(locate(w,arrival,v.lift),pos))return
      if([...this.cars,...this.buses,...this.parked,...this.patrolCars].some(o=>sameLevel(v,o)&&distance(v,o)<13))return
      if([-1,0,1].some(k=>{
        const a=k*(spec.length-spec.width)*.5
        const x=v.x+Math.sin(v.heading)*a,z=v.z-Math.cos(v.heading)*a
        return w.blocked(x,z,spec.width*.47,v.lift)||w.viaducts.collision(x,z,spec.width*.47,v.lift)
      }))return
      const ahead=((v.x-pos.x)*Math.sin(pos.heading)-(v.z-pos.z)*Math.cos(pos.heading))/d
      const value=closest.d+random()*16-ahead*23
      if(value<score){best=v;score=value}
    }
    for(const path of paths)consider(path)
    if(!best){
      // At the edge of town the main traffic pool can be empty. Only use
      // connected two-way streets with enough room to pass an oncoming car.
      for(const s of w.roads.near(pos.x,pos.z,225)){
        if(s.kind!==2||s.lanes<2||s.width<2*spec.width+1||s.one||s.tunnel||s.circle)continue
        for(const node of [s.a,s.b]){
          const d=distance(node,pos)
          if(d<94||d>245)continue
          const edge=node.edges.find(e=>e.s===s)
          if(edge&&(pos.x-node.x)*Math.sin(edge.dir)-(pos.z-node.z)*Math.cos(edge.dir)>50)
            consider(streetPath(edge,random))
        }
      }
    }
    if(best){this.cars.push(best);return best}
    return preferLot?null:parked()
  }
  addPerson(pos,initial=false){
    if(!this.walkEdges.length)return
    const rnd=this.rnd
    for(let i=0;i<10;i++){
      const e=pick(this.walkEdges,rnd),s=e.s,u=.09+rnd()*.82
      const off=e.sign*(s.width*.5+1.92)
      const x=mix(s.ax,s.bx,u)-s.dz*off,z=mix(s.az,s.bz,u)+s.dx*off
      const d=len(x-pos.x,z-pos.z)
      if(d<(initial?7:49)||d>170||this.w.hitBuilding(x,z,.43)||this.people.some(p=>len(p.x-x,p.z-z)<3))continue
      if(this.w.viaducts?.collision(x,z,.37,0))continue
      this.people.push(placePedestrian(this.w,{x,z,heading:e.dir,phase:rnd()*6,variant:Math.floor(rnd()*6)+1,
        stride:.5,speed:.78+rnd()*.74,s,dir:e.sign,t:s.d*u,off}))
      return
    }
  }
  syncExhibits(pos){
    const airfield=distance(pos,field)<265?field:distance(pos,jetfield)<385?jetfield:null
    if(!airfield&&distance(pos,rocketBay)>=235)return
    for(const v of airfield?this.trainingCars:this.exhibits){
      if(airfield&&distance(v,airfield)>220)continue
      let taken=pos.demo?v.showSlot==='police':
        pos.showSlot===v.showSlot||this.userParked.some(c=>c.showSlot===v.showSlot||distance(v,c)<2.6)
      if(airfield&&v.type===pos.type)taken=true
      if(!pos.demo&&this.peers)for(const peer of this.peers.values()){
        if(peer.ready&&(peer.showSlot===v.showSlot||airfield&&peer.type===v.type&&distance(peer,airfield)<400)){taken=true;break}
      }
      const index=this.parked.indexOf(v)
      if(taken&&index>=0)this.parked.splice(index,1)
      else if(!taken&&index<0&&(!airfield||distance(v,pos.walking?pos.car||pos:pos)>2.6)){
        this.parked.push(locate(this.w,v,0))
      }
    }
  }
  parking(pos){
    const existing=this.parked
    this.parked=pos.demo?this.userParked.filter(v=>!onRocketPad(v.x,v.z)):this.userParked.slice()
    const rare=this.finds?.active
    if(rare&&!rare.path&&distance(pos,rare)<205)this.parked.push(rare)
    this.syncExhibits(pos)
    if(pos.type!=='roadster'&&distance(pos,rocketBay)<225&&!this.userParked.some(v=>distance(v,rocketBay)<5)){
      this.display??={...rocketBay,display:true,length:specs[rocketBay.type].length}
      this.parked.push(this.display)
    }
    for(const car of this.forecourt){
      if(distance(car,pos)<225&&!this.userParked.some(v=>distance(v,car)<5))this.parked.push(car)
    }
    for(const p of this.w.plots.near(pos.x,pos.z,180)){
      if(p.type!=='lot'||p.x1-p.x0<10||p.z1-p.z0<9)continue
      for(let i=-1;i<=1;i++){
        if(this.parked.length>=14)break
        const x=p.x+i*2.8,z=p.z,s=this.w.nearest(x,z,16)
        if(onField(x,z,5)||onJetfield(x,z,7)||onPark(x,z,4)||onFair(x,z,5)||nearDragon(x,z,3)||this.w.blocked(x,z,2.5)||s&&s.d<s.s.width*.5+1||distance(pos,{x,z})<7||
          this.userParked.some(v=>distance(v,{x,z})<6)||rare&&!rare.path&&distance(rare,{x,z})<6)continue
        const type=pick(models,this.rnd)
        const color=randomPaint(type,(this.rnd()+this.paintOffset)%1)
        this.parked.push(existing.find(v=>v.x===x&&v.z===z)??{x,z,type,color,heading:i===0?0:Math.PI,speed:0})
      }
    }
    for(const car of this.parked){car.lift??=0;car.y=this.w.height(car.x,car.z)+car.lift}
  }
  tryPassing(v,obstacle,neighbors) {
    if(!obstacle||!sameLevel(v,obstacle)||obstacle.walking||Math.abs(obstacle.speed||0)>.7||v.pass)return
    const dx=obstacle.x-v.x,dz=obstacle.z-v.z
    const ahead=dx*Math.sin(v.heading)-dz*Math.cos(v.heading)
    if(ahead<5||ahead>33||Math.abs(dx*Math.cos(v.heading)+dz*Math.sin(v.heading))>2.6)return
    const road=this.w.nearest(v.x,v.z,11,s=>s.kind>=2&&(s.one?s.lanes>=2:s.lanes>=4)&&Math.abs(Math.cos(v.heading-s.angle))>.95)
    if(!road)return
    const {s}=road,width=s.width/s.lanes
    const side=road.side*Math.sign(Math.cos(v.heading-s.angle))
    const shift=side>laneOffset(s)-width*.5?-width:width
    const spot=v.path.project(obstacle.x,obstacle.z,v.at,v.at+40)
    if(spot.pos<0||spot.d>(specs[v.type].width+specs[obstacle.type].width)*.5+.32)return
    const clear=(specs[v.type].length+specs[obstacle.type].length)/2+1.6
    const out=spot.pos-clear
    if(out-v.at<4.8)return
    const pass={start:v.at,out,back:spot.pos+clear,end:spot.pos+clear+15,shift,obstacle}
    const moving={...v,pass},base=v.heading
    // Confirm the full move and merge fit a legal passing lane on the same street.
    for(let t=pass.start;t<=pass.end;t+=2){
      const p=roadPose(moving,t)
      const r=this.w.nearest(p.x,p.z,14,k=>k.name===s.name&&k.lanes===s.lanes&&k.one===s.one&&
        Math.abs(Math.cos(k.angle-base))>.94)
      if(!r||r.d+specs[v.type].width/2>s.width/2+.12||
        (!s.one&&r.side*Math.sign(Math.cos(base-r.s.angle))<specs[v.type].width/2-.15)||
        collisions({...p,type:v.type,lift:v.lift},obstacle,.17))return
    }
    for(const o of neighbors){
      if(o===v||!sameLevel(o,v))continue
      const x=o.x-v.x,z=o.z-v.z,along=x*Math.sin(base)-z*Math.cos(base)
      const lateral=x*Math.cos(base)+z*Math.sin(base)
      if(Math.abs(lateral-shift)<2.65&&along> -Math.max(12,(o.speed||0)*1.7)&&along<35)return
    }
    v.pass=pass
  }
  nearbySignals(v){
    const signals=this.w.signals
    if(this.signalSource!==signals||this.signalCount!==signals.length){
      this.signalSource=signals;this.signalCount=signals.length
      this.signalCells=new Map()
      for(const signal of signals){
        // Any approach accepted by move() is at most 40 m forward and one
        // road half-width across. Index every possible observer cell once.
        const radius=Math.hypot(40,Math.max(6.5,signal.s.width*.5+1))
        for(let x=Math.floor((signal.x-radius)/64);x<=Math.floor((signal.x+radius)/64);x++){
          for(let z=Math.floor((signal.z-radius)/64);z<=Math.floor((signal.z+radius)/64);z++){
            const key=signalCell(x,z),cell=this.signalCells.get(key)
            if(cell)cell.push(signal);else this.signalCells.set(key,[signal])
          }
        }
      }
    }
    return this.signalCells.get(signalCell(Math.floor(v.x/64),Math.floor(v.z/64)))||empty
  }
  crossingPriorities(active,time,pos) {
    // Reserve the swept area of a turn before either driver enters. Vehicle
    // rectangles include the bus overhang that a centre-line test misses.
    const clock=this.crossingClock??0
    if(time>=clock && time-clock<.16 && this.crossingClock!==undefined)return
    this.crossingClock=time
    for(const v of active){
      v.yieldAt=Infinity
      if(v.impact||!v.others.length){v.preview=null;continue}
      // A turning bus can swing a corner across a stopped vehicle between
      // two consecutive 3 m samples. Inspect the immediate approach metre by metre.
      const steps=v.type==='bus'?busCrossingSteps:crossingSteps
      const wheelbase=v.type==='bus'?3.4:1.4,body=specs[v.type]
      // Half the body diagonal bounds it at every steering angle, including
      // a margin for the four separating-axis overlap checks.
      v.previewRadius=Math.hypot(body.length,body.width)*.5+.30
      v.previewX0=Infinity;v.previewX1=-Infinity;v.previewZ0=Infinity;v.previewZ1=-Infinity
      v.preview=steps.map(d=>{
        const p=roadPose(v,v.at+d)
        v.previewX0=Math.min(v.previewX0,p.x);v.previewX1=Math.max(v.previewX1,p.x)
        v.previewZ0=Math.min(v.previewZ0,p.z);v.previewZ1=Math.max(v.previewZ1,p.z)
        const turn=d?heading(roadPose(v,v.at+d-wheelbase),roadPose(v,v.at+d+wheelbase)):v.heading
        return {x:p.x,z:p.z,ahead:d,type:v.type,lift:v.lift,heading:turn}
      })
      v.exitHeading=v.preview[steps.indexOf(15)].heading
    }
    const conflicts=[],waits=new Map(active.map(v=>[v,[]]))
    for(let i=0;i<active.length;i++){
      const v=active[i]
      if(!v.preview)continue
      for(const o of v.others){
        if(o.order>=v.order||!o.preview)continue
        const align=Math.cos(v.heading-o.heading)
        if(align>.82){
          const dx=o.x-v.x,dz=o.z-v.z
          const longitudinal=dx*Math.sin(v.heading)-dz*Math.cos(v.heading)
          const lateral=Math.abs(dx*Math.cos(v.heading)+dz*Math.sin(v.heading))
          if(lateral<1.6&&Math.abs(longitudinal)<18){
            const leader=longitudinal>=0?o:v
            waits.get(leader===o?v:o).push(leader)
          }
          if(Math.cos(v.exitHeading-o.exitHeading)>.82)continue
        }
        let entryA=Infinity,entryB=Infinity
        const span=v.previewRadius+o.previewRadius
        if(v.previewX0>o.previewX1+span||v.previewX1<o.previewX0-span||
          v.previewZ0>o.previewZ1+span||v.previewZ1<o.previewZ0-span)continue
        for(let a=0;a<v.preview.length;a++){
          const p=v.preview[a]
          if(p.x>o.previewX1+span||p.x<o.previewX0-span||p.z>o.previewZ1+span||p.z<o.previewZ0-span)continue
          // Only the first overlapping sample in this row can lower entryB.
          for(let b=0;b<entryB&&b<o.preview.length;b++){
            const q=o.preview[b]
            if(separation2(p,q)>span*span||!collisions(p,q,.20))continue
            entryA=Math.min(entryA,a);entryB=b;break
          }
          if(!entryB)break
        }
        if(entryA===Infinity)continue
        const da=v.preview[entryA].ahead,db=o.preview[entryB].ahead
        const key=o.order+':'+v.order
        let reservation=this.reservations.get(key)
        if(!reservation||time-reservation.time>1.1) {
          const etaA=da/Math.max(2.0,v.speed),etaB=db/Math.max(2.0,o.speed)
          const first=da===0&&db>0?v:db===0&&da>0?o:
            v.hold>0&&db>0?o:o.hold>0&&da>0?v:etaA<etaB?v:o
          reservation={first,time}
          this.reservations.set(key,reservation)
        }
        if(da===0&&db>0)reservation.first=v
        if(db===0&&da>0)reservation.first=o
        reservation.time=time
        conflicts.push({v,o,da,db,reservation,occupied:Math.min(da,db)===0&&da!==db})
      }
    }
    // Dependencies for a line of followers take priority. A queue of three
    // intersecting routes must never have A wait for B, B for C and C for A.
    const reaches=(start,target)=>{
      const seen=new Set([start]),stack=[start]
      while(stack.length){
        for(const next of waits.get(stack.pop())){
          if(next===target)return true
          if(!seen.has(next)){seen.add(next);stack.push(next)}
        }
      }
      return false
    }
    conflicts.sort((a,b)=>Number(b.occupied)-Number(a.occupied)||
      Math.min(a.da,a.db)-Math.min(b.da,b.db))
    for(const {v,o,da,db,reservation} of conflicts){
      let first=reservation.first,other=first===v?o:v
      if(reaches(first,other)){[first,other]=[other,first];reservation.first=first}
      waits.get(other).push(first)
      const room=other===v?da:db
      other.yieldAt=Math.min(other.yieldAt,other.at+Math.max(0,room-3.45))
    }
    for(const [key,r] of this.reservations)if(time-r.time>2)this.reservations.delete(key)
  }
  terminal(v,pos) {
    const service=v.service||v.path
    if(distance(v,pos)>270 && distance(service.points[0],pos)>270 &&
      ![...this.buses,...this.cars].some(a=>a!==v&&distance(a,service.points[0])<18)) {
      Object.assign(v,locate(this.w,vehicle(service,0,'bus','',0,v.cruise)),{hold:2.5})
      return
    }
    // Visible buses continue on the connected road after service instead of
    // reappearing at a distant origin. Dispatch starts again only out of view.
    if(distance(v,pos)>270){v.hold=1.2;return}
    const match=this.w.nearest(v.x,v.z,18,s=>s.kind>=2&&
      (s.one?Math.cos(s.angle-v.heading):Math.abs(Math.cos(s.angle-v.heading)))>.55)
    if(!match){v.hold=2;return}
    const seg=match.s,from=Math.cos(seg.angle-v.heading)>=0?seg.a:seg.b
    const edge=from.edges.find(e=>e.s===seg)
    if(!edge){v.hold=2;return}
    let path=streetPath(edge,this.rnd,true)
    const start=path.project(v.x,v.z,-1,edge.s.d+10)
    if(start.d>6 || start.pos<0 || path.length-start.pos<20){v.hold=2;return}
    const next=[{x:v.x,z:v.z},...path.points.filter(p=>p.s>start.pos+1)]
    path=new Path(next,true,false)
    Object.assign(v,vehicle(path,0,'bus','',0,Math.min(v.cruise,10.2)),
      {service,route:service.route,destination:'운행 종료',deadhead:true})
  }
  move(v,dt,time,pos,close){
    if(v.impact||v.wreck)return
    const bus=v.type==='bus',path=v.path
    if(v.hold>0){
      v.hold-=dt;v.braking=true;v.speed=0
      return
    }
    if(v.terminal){this.terminal(v,pos);return}
    if(v.deadhead&&distance(v,pos)>280&&distance(v.service.points[0],pos)>280){
      this.terminal(v,pos);return
    }
    let goal=v.cruise,limitAdvance=Infinity
    if(v.pullOver>0){
      v.pullOver-=dt
      goal=0
    }
    if(v===this.finds?.active&&pos.walking&&sameLevel(v,pos)&&distance(v,pos)<13)goal=0
    if(v.pass&&v.at>=v.pass.end)v.pass=null
    const fx=Math.sin(v.heading),fz=-Math.cos(v.heading),own=specs[v.type]
    const neighbors=v.others||this.near
    if(close){
      this.tryPassing(v,pos.walking?pos.car:pos,neighbors)
      for(const parked of this.userParked)if(!v.pass)this.tryPassing(v,parked,neighbors)
      yieldToRear(this,v,pos,neighbors,time,roadPose)
    }
    if(v.pass?.yieldTo){
      const room=mergeRoom(v,pos,neighbors)
      goal=Math.min(goal*.88,Math.sqrt(8*room))
      limitAdvance=Math.min(limitAdvance,room)
    }
    if(close&&sameLevel(v,pos)&&pos.walking&&v.speed<4.4){
      const x=pos.x-v.x,z=pos.z-v.z
      if(Math.abs(x*fx+z*fz)<own.length/2+1.3&&Math.abs(x*fz-z*fx)<own.width/2+1.65)
        goal=0
    }
    if(v.yieldAt<Infinity){
      const room=Math.max(0,v.yieldAt-v.at)
      goal=Math.min(goal,Math.sqrt(2*4.3*room),room*1.65)
      limitAdvance=Math.min(limitAdvance,room)
    }
    if(close || neighbors.length) {
      const next=roadPose(v,v.at+Math.max(8,v.speed*1.3))
      const angle=Math.abs(wrap(v.heading-next.heading))
      if(angle>.16)goal=Math.min(goal,Math.max(3.3,10-angle*4.8))
      const lead=(p,player)=>{
        if(!sameLevel(v,p)||p===v||p.done||v.pass?.obstacle===p)return
        const x=p.x-v.x,z=p.z-v.z,ahead=x*fx+z*fz,side=x*fz-z*fx
        if(ahead< -1||ahead>38)return
        const foot=!!p.walking,other=specs[p.type]||specs.sport
        const otherSpeed=Math.max(0,p.speed||0)
        const ux=Math.sin(p.heading),uz=-Math.cos(p.heading)
        const dot=fx*ux+fz*uz,cross=fx*uz-fz*ux
        // NPCs approaching from another direction already have an explicit
        // crossing reservation. The hard body check below also protects them.
        if(!player&&!p.impact&&dot<.74&&v.preview&&p.preview)return
        if(!foot&&Math.abs(dot)<.79&&Math.abs(cross)>.1&&otherSpeed>.45){
          const myCross=(x*uz-z*ux)/cross, theirCross=(x*fz-z*fx)/cross
          if(myCross>own.length*.5&&myCross<29&&theirCross> -other.length*.4&&theirCross<26){
            const ourTime=myCross/Math.max(v.speed,2),theirTime=theirCross/Math.max(otherSpeed,2)
            if(theirTime<ourTime+.12&&theirTime>ourTime-2.9){
              const clearance=myCross-(own.length+other.width)*.5-1.15
              goal=Math.min(goal,Math.sqrt(Math.max(0,2*3.8*clearance)))
            }
          }
        }
        if(ahead<=0)return
        const sideLimit=foot?own.width/2+.37:(own.width+other.width*Math.abs(dot)+other.length*Math.abs(cross))*.5+.09
        if(Math.abs(side)>sideLimit)return
        if(!player&&dot<-.64&&Math.abs(side)>(own.width+other.width)*.46)return
        const gap=own.length/2+(foot?.36:(other.length*Math.abs(dot)+other.width*Math.abs(cross))/2)+1.10
        const room=Math.max(0,ahead-gap)
        const leading=foot?0:otherSpeed*Math.max(0,dot)
        goal=Math.min(goal,Math.max(0,Math.min(room*.91+leading*.68,
          Math.sqrt(leading*leading+2*3.85*room))))
      }
      for(const other of neighbors)lead(other,false)
      if(close){lead(pos,true);if(pos.walking&&pos.car)lead(pos.car,true)}
    }
    if(close){
      for(const sig of this.nearbySignals(v)){
        const x=sig.x-v.x,z=sig.z-v.z,along=x*fx+z*fz
        const transverse=Math.abs(fx*sig.s.dx+fz*sig.s.dz)<.62
        const stopLine=own.length/2+Math.max(4.5,sig.s.width*.5)+1.65
        if(along<stopLine-.42||along>40||Math.abs(x*fz-z*fx)>Math.max(6.5,sig.s.width*.5+1))continue
        if(!sameLevel(v,{lift:this.w.viaducts?.surface(sig.x,sig.z,-1,sig.s.angle,sig.s.index)}))continue
        if(!lightsGreen(sig,time,transverse)){
          const room=Math.max(0,along-stopLine)
          goal=Math.min(goal,Math.sqrt(2*4.1*room),room*1.38)
          limitAdvance=Math.min(limitAdvance,room)
        }
      }
    }
    if(bus&&v.next>=0){
      const delta=path.stops[v.next].at-v.at
      if(delta<.62){
        v.hold=3.8;v.speed=0;v.braking=true
        v.next=v.next+1>=path.stops.length?-1:v.next+1
        return
      }
      if(delta<32)goal=Math.min(goal,Math.sqrt(4.65*delta))
    }
    v.braking=v.speed>goal+.6||goal<.45
    const speed=v.speed+clamp(goal-v.speed,-dt*7.7,dt*(bus?2.05:3.1))
    const ds=Math.min(speed*dt,limitAdvance,path.length-v.at)
    const nextAt=v.at+ds,p=roadPose(v,nextAt),f=bus?3.4:1.4
    const a=roadPose(v,nextAt-f),b=roadPose(v,nextAt+f),turn=heading(a,b)
    const h=lerpAngle(v.heading,turn,1-Math.exp(-dt*14))
    const candidate=locate(this.w,{x:p.x,z:p.z,type:v.type,heading:h},v.lift??-1)
    const occupied=other=>{
      if(!sameLevel(candidate,other)||other===v||other.done||Math.abs(other.x-p.x)>12||Math.abs(other.z-p.z)>12)return false
      if(other.walking||!other.type){
        const dx=other.x-p.x,dz=other.z-p.z,fx=Math.sin(h),fz=-Math.cos(h)
        return Math.abs(dx*fx+dz*fz)<own.length/2+.28 && Math.abs(dx*fz-dz*fx)<own.width/2+.28
      }
      return collisions(candidate,other,.025)
    }
    if(this.w.viaducts?.collision(p.x,p.z,own.width*.40,v.lift)||this.w.wet(p.x,p.z,candidate.lift)||
      neighbors.some(occupied)||(v.pass?.yieldTo&&this.people.some(occupied))||
      (close&&(occupied(pos)||(pos.walking&&pos.car&&occupied(pos.car))))){
      v.speed=0;v.braking=true;v.stuck+=dt
      return
    }
    v.at=nextAt;v.x=p.x;v.z=p.z;v.lift=candidate.lift;v.y=candidate.y
    v.speed=ds/dt;v.stuck=v.speed<.4?v.stuck+dt:0
    rollWheels(v,ds)
    v.steer=clamp(wrap(turn-v.heading)*3,-1,1)
    v.heading=h
    if(v.at>=path.length-.001){
      if(bus){v.terminal=true;v.speed=0;v.hold=3.8}
      else v.done=true
    }
  }
  update(pos,dt,time){
    if(distance(pos,this.lastRef)>73){this.refresh(pos);this.parking(pos)}
    this.timer+=dt
    this.nearBus=0;this.near=[]
    for(const v of this.buses){
      const d=distance(v,pos)
      if(d<285||v.impact)this.near.push(v)
      if(sameLevel(v,pos))this.nearBus=Math.max(this.nearBus,1-d/37)
    }
    this.near.push(...this.cars)
    const active=[...this.buses,...this.cars,...(this.patrolCars||[])]
    for(const v of active){
      if(v.lift==null)locate(this.w,v)
      const others=v.others??=[]
      others.length=0
      for(const other of this.parked)if(separation2(v,other)<42*42&&sameLevel(v,other))others.push(other)
      v.order??=++this.serial
    }
    for(let i=0;i<active.length;i++)for(let j=0;j<i;j++){
      const v=active[i],o=active[j],x=o.x-v.x,z=o.z-v.z
      if(x*x+z*z<42*42&&sameLevel(v,o)){v.others.push(o);o.others.push(v)}
    }
    this.crossingPriorities(active,time,pos)
    for(const v of this.buses)this.move(v,dt,time,pos,distance(v,pos)<285)
    for(const v of this.cars)this.move(v,dt,time,pos,true)
    this.cars=this.cars.filter(v=>v.impact||(!v.done&&distance(v,pos)<350&&!(v.stuck>18&&!(v.pullOver>0)&&distance(v,pos)>65)))
    for(const p of this.people){
      if(p.impact)continue
      const step=p.dir*p.speed*dt,s=p.s
      // On meeting another walker, keep to separate strips of the same sidewalk.
      const target=p.off+p.dir*.39
      const lateral=clamp(target-((p.x-s.ax)*-s.dz+(p.z-s.az)*s.dx),-dt*.66,dt*.66)
      const x=p.x+step*s.dx-lateral*s.dz,z=p.z+step*s.dz+lateral*s.dx
      const next={x,z}
      if(p.t+step<2.5||p.t+step>s.d-2.5||this.w.hitBuilding(x,z,.37)||this.w.viaducts?.collision(x,z,.37,p.lift)||
        (sameLevel(pos,p)&&distance(pos,next)<(pos.walking?.58:1.6)&&distance(pos,next)<distance(pos,p))){
        p.dir*=-1;p.heading=wrap(p.heading+Math.PI)
      }else{
        if(!crowdsWalker(this.people,p,next,.62)){p.x=x;p.z=z;p.t+=step;p.phase+=dt*p.speed*4.4}
        else {
          const sideStep={x:p.x-lateral*s.dz,z:p.z+lateral*s.dx}
          if(!this.w.hitBuilding(sideStep.x,sideStep.z,.35)&&!this.w.viaducts?.collision(sideStep.x,sideStep.z,.35,p.lift)&&
            !crowdsWalker(this.people,p,sideStep,.61)){
            p.x=sideStep.x;p.z=sideStep.z
          }
        }
      }
    }
    for(const p of this.people)if(!p.impact)placePedestrian(this.w,p)
    this.people=this.people.filter(p=>p.impact||distance(pos,p)<188)
    if(this.timer>.18){
      if(this.peers)this.syncExhibits(pos)
      this.finds?.update(this,pos,this.timer)
      this.timer=0
      this.addCar(pos)
      if(this.people.length<24)this.addPerson(pos)
    }
  }
  draw(actors,cam,player,scene=this) {
    const visible=(v,range)=>{
      const a=v.x-cam.eye[0],b=v.z-cam.eye[2]
      return (a*cam.fx+b*cam.fz>-10||cam.seat&&a*a+b*b<95*95)&&a*a+b*b<range*range
    }
    for(const v of scene.near)if(visible(v,v.type==='bus'?250:190))actors.vehicle(v,false,distance(v,player),true)
    for(const v of scene.parked)if(visible(v,152))actors.vehicle(v,false,distance(v,player))
    for(const p of scene.people)if(visible(p,106))actors.person(p,p.variant,distance(p,player))
  }
}
