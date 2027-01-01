import {towerProfile} from './apartments.js'
import {practicePillars,practiceWalls} from './practice.js'
import {gradeRoads,terrainHeight} from './terrain.js'
import {Viaducts} from './viaducts.js'
import {forecourtSolids} from './parking.js'
import {lookoutFooting} from './landmarks.js'
import {buildPracticeGraph,onSkidpad,outsidePracticeLots} from './practice-nav.js'
import {practiceBridge} from './practice-bridge.js'
import {onRocketPad,padSolids} from './rocket-pad.js'
import {nanumFloor} from './nanum.js'
import {westEntrySolids} from './hanyang.js'
import {trailFence} from './hanyang-path.js'
import {jetStructures,jetGateRoad,onJetfield} from './jetfield.js'
import {fieldStructures,onField} from './airfield.js'
import {onPark} from './stunt-park.js'
import {onFair,fairSolids,fairGateRoad} from './fair.js'
import {dragonStructure} from './dragon-structure.js'
import {thrillRides} from './thrill.js'
import {court} from './bumper.js'
import {paddockSolids} from './paddock.js'
import {chickenCartSolid} from './chicken.js'
import {parkArtSolids} from './stunt-props.js'
import {ssangchungProfile} from './ssangchung.js'
import {clamp, mix, len, distance, closestSegment, polyBounds, inRing, ringsDistance} from './math.js'

const key=(x,z)=>x*32768+z
class Grid {
  constructor(size){this.size=size;this.cells=new Map()}
  insert(obj,pad=0) {
    const s=this.size,lo=Math.floor((obj.x0-pad)/s),hi=Math.floor((obj.x1+pad)/s)
    for(let i=lo;i<=hi;i++)for(let j=Math.floor((obj.z0-pad)/s);j<=Math.floor((obj.z1+pad)/s);j++) {
      const k=key(i,j)
      if(!this.cells.has(k))this.cells.set(k,[])
      this.cells.get(k).push(obj)
    }
  }
  at(x,z){return this.cells.get(key(Math.floor(x/this.size),Math.floor(z/this.size)))||[]}
  near(x,z,r){
    const s=this.size,set=new Set()
    for(let i=Math.floor((x-r)/s);i<=Math.floor((x+r)/s);i++)for(let j=Math.floor((z-r)/s);j<=Math.floor((z+r)/s);j++){
      const items=this.cells.get(key(i,j))
      if(items)for(const item of items)if(item.x0<=x+r&&item.x1>=x-r&&item.z0<=z+r&&item.z1>=z-r)set.add(item)
    }
    return [...set]
  }
}

function smoothGrid(src,w,h,passes=4) {
  let a=Float32Array.from(src),b=new Float32Array(a.length)
  for(let pass=0;pass<passes;pass++){
    const stride=pass%2?w:1
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x
      if(x<1||y<1||x>=w-1||y>=h-1) b[i]=a[i]
      else b[i]=a[i]*.5+(a[i-stride]+a[i+stride])*.25
    }
    ;[a,b]=[b,a]
  }
  return a
}

// A smoother street-grade surface suppresses individual apartment blocks recorded by the DSM.
export class Elevation {
  constructor(data,meta,buffer,segments=[]) {
    this.w=meta.width;this.h=meta.height
    this.x0=(meta.west-data.origin[0])*data.scale[0]
    this.z0=(data.origin[1]-meta.north)*data.scale[1]
    this.dx=meta.stepDegrees*data.scale[0];this.dz=meta.stepDegrees*data.scale[1]
    const raw=new Int16Array(buffer)
    if(raw.length!==this.w*this.h)throw new Error('지형 파일 크기가 올바르지 않습니다.')
    const highlands=smoothGrid(raw,this.w,this.h,2)
    const heights=smoothGrid(highlands,this.w,this.h,2)
    const town=smoothGrid(smoothGrid(smoothGrid(heights,this.w,this.h),this.w,this.h),this.w,this.h)
    for(let i=0;i<heights.length;i++){
      const x=this.x0+i%this.w*this.dx,z=this.z0+Math.floor(i/this.w)*this.dz
      const urban=clamp((1130-Math.abs(z))/310,0,1)*clamp((2380-Math.abs(x))/520,0,1)
      // In the hills, one pass per axis removes isolated DSM peaks while
      // retaining ridge crests and valley floors. Keep the gentler valley
      // floor and town filter where trees and roofs contaminate street level.
      const upland=clamp((heights[i]-85)/65,0,1)*(1-urban)
      heights[i]=mix(mix(heights[i],highlands[i],upland),town[i],urban*.91)
    }
    this.grid=heights
    this.beds=gradeRoads(this,segments)
  }
  at(x,z){
    const u=clamp((x-this.x0)/this.dx,0,this.w-1.001),v=clamp((z-this.z0)/this.dz,0,this.h-1.001)
    const a=Math.floor(u),b=Math.floor(v),i=b*this.w+a,j=i+this.w
    return mix(mix(this.grid[i],this.grid[i+1],u-a),mix(this.grid[j],this.grid[j+1],u-a),v-b)
  }
}

const pointBounds=(x,z)=>({x,z,x0:x,z0:z,x1:x,z1:z})
const id=(x,z)=>Math.round(x*10)*262144+Math.round(z*10)
function addLine(grid,pts,props,pad) {
  const result=[]
  let start=0
  for(let i=2;i<pts.length;i+=2){
    const ax=pts[i-2],az=pts[i-1],bx=pts[i],bz=pts[i+1],d=len(bx-ax,bz-az)
    if(d<.01)continue
    const dx=(bx-ax)/d,dz=(bz-az)/d
    const seg={...props,ax,az,bx,bz,dx,dz,d,start,angle:Math.atan2(dx,-dz),
      x0:Math.min(ax,bx),x1:Math.max(ax,bx),z0:Math.min(az,bz),z1:Math.max(az,bz)}
    start+=d
    grid.insert(seg,pad)
    result.push(seg)
  }
  return result
}
function nearest(list,x,z,accept,max) {
  let best=null,bestD=max
  for(const s of list){
    if(accept&&!accept(s))continue
    const p=closestSegment(x,z,s.ax,s.az,s.bx,s.bz)
    if(p.d<bestD){
      bestD=p.d
      best={...p,s,side:(x-p.x)*-s.dz+(z-p.z)*s.dx}
    }
  }
  return best
}

export class World {
  constructor(data,meta,heights){
    this.data=data
    this.boundary=data.boundary
    this.bounds=polyBounds(this.boundary)
    this.roads=new Grid(64)
    this.plots=new Grid(160)
    this.homes=new Grid(48)
    this.barriers=new Grid(48)
    this.props=new Grid(80)
    this.water=new Grid(96)
    this.tracks=new Grid(128)
    this.nodes=new Map()
    this.streets=[]
    this.segments=[]
    this.areas=[]
    this.graph=[]
    this.villages=[]
    this.buildings=[]
    this.stops=[]
    this.signals=[]
    this.junctions=[]
    this.crossings=[]
    this.streetEdges=[]
    this.initRoads(data)
    this.elevation=new Elevation(data,meta,heights,this.segments)
    this.initLand(data)
    this.viaducts=new Viaducts(this)
    this.initDetails(data)
    this.practiceRoads=new Grid(64)
    this.practice=buildPracticeGraph(this.practiceRoads,addLine)
    const gate=this.practice.gate
    this.practice.streetGate=this.nearest(gate.x,gate.z,4,s=>s.index===634)
    this.field=buildPracticeGraph(this.practiceRoads,addLine,'airfield')
    const entry=this.field.gate
    this.field.streetGate=this.nearest(entry.x,entry.z,4,s=>s.index===1297)
    this.jetfield=buildPracticeGraph(this.practiceRoads,addLine,'jetfield')
    const jetGate=this.jetfield.gate
    this.jetfield.streetGate=this.nearest(jetGate.x,jetGate.z,4,s=>s.index===jetGateRoad)
    this.park=buildPracticeGraph(this.practiceRoads,addLine,'park')
    const driveway=this.park.gate
    this.park.streetGate=this.nearest(driveway.x,driveway.z,4,s=>s.index===347)
    this.fair=buildPracticeGraph(this.practiceRoads,addLine,'fair')
    const plaza=this.fair.gate
    this.fair.streetGate=this.nearest(plaza.x,plaza.z,4,s=>s.index===fairGateRoad)
  }
  initRoads(data){
    const node=(x,z)=>{
      const k=id(x,z)
      let value=this.nodes.get(k)
      if(!value){
        value={...pointBounds(x,z),key:k,edges:[],all:[],index:this.graph.length,major:0}
        this.nodes.set(k,value);this.graph.push(value)
      }
      return value
    }
    for(const [index,[name,kind,width,lanes,flags,source]] of data.roads.entries()){
      const path=outsidePracticeLots(index,source)
      if(!path)continue
      const road={index,name,kind,width,lanes,flags,one:!!(flags&1),bridge:!!(flags&2),tunnel:!!(flags&4),circle:!!(flags&8),path}
      this.streets.push(road)
      const list=addLine(this.roads,path,road,32)
      for(const s of list){
        this.segments.push(s)
        if(!s.kind)continue
        s.a=node(s.ax,s.az);s.b=node(s.bx,s.bz)
        s.a.all.push(s);s.b.all.push(s)
        s.a.major=Math.max(s.kind,s.a.major);s.b.major=Math.max(s.kind,s.b.major)
        const edge=(from,to,sign)=>{
          const e={from,to,s,sign,dir:sign>0?s.angle:s.angle+Math.PI}
          from.edges.push(e)
          if(s.kind>=3&&!s.circle&&s.d>22)this.streetEdges.push(e)
        }
        edge(s.a,s.b,1)
        if(!road.one)edge(s.b,s.a,-1)
      }
    }
    for(const n of this.graph) {
      const big=n.all.filter(s=>s.kind>=3)
      if(n.all.length<3||n.major<2)continue
      n.rad=Math.max(...n.all.map(s=>s.width))*.5
      n.type='junction'
      n.large=big.length>2&&!n.all.some(s=>s.circle||s.flags&16)
      this.junctions.push(n)
      this.props.insert(n,16)
    }
  }
  initLand(data){
    for (const [type,ring] of data.land){
      if(ring.length<6)continue
      const o={...polyBounds(ring),type,ring}
      this.areas.push(o);this.plots.insert(o)
    }
    for(const [name,width,path] of data.rivers)addLine(this.water,path,{name,width},width/2+3)
    for(const [tunnel,path,status] of data.rail)if(!tunnel)addLine(this.tracks,path,{width:3,disused:status==='disused'},6)
    for(const [i,[type,floors,height,name,flags,clearance,ring]] of data.buildings.entries()){
      const bounds=polyBounds(ring)
      const b={...bounds,type,floors,height,name,flags,clearance,ring,i,y:this.height(bounds.x,bounds.z)}
      if(type==='apt')Object.assign(b,towerProfile(b))
      const store=data.storefronts?.[i]
      if(store)Object.assign(b,{address:store[0],shops:store[1]})
      if(b.i===852&&store?.[0]==='서양로 41')Object.assign(b,{name:'화순농협 서부지점',floors:1,height:6.35})
      const streetShop=ssangchungProfile(b)
      if(streetShop){b.floors=streetShop.floors;b.height=streetShop.height}
      this.homes.insert(b,5);this.buildings.push(b)
      if(name==='나눔의교회')this.nanum=b
      if(name==='개미산전망대'){
        const footing=lookoutFooting(b)
        this.barriers.insert({...polyBounds(footing.ring),...footing},4)
      }
    }
    const solid=(ring,height)=>{
      const bounds=polyBounds(ring)
      this.barriers.insert({...bounds,ring,height,y:this.height(bounds.x,bounds.z)},4)
    }
    this.practiceWalls=practiceWalls(this)
    for(const object of [...fieldStructures,...jetStructures,...parkArtSolids,...fairSolids,...paddockSolids,...dragonStructure(this).solids,chickenCartSolid])solid(object.ring,object.height)
    for(const ride of thrillRides)for(const object of ride.solids)solid(object.ring,object.height)
    const {x:cx,z:cz,halfWidth:hw,halfDepth:hd}=court
    const x0=cx-hw-.48,x1=cx+hw+.48,z0=cz-hd-.48,z1=cz+hd+.48
    solid([x0,z0,x1,z0,x1,z1,x0,z1],1.19)
    solid([cx-10.5,z0-.55,cx-4.6,z0-.55,cx-4.6,z0,cx-10.5,z0],3.96)
    for(const wall of this.practiceWalls)solid(wall.ring,.85)
    for(const [x,z,w,d,h] of [...forecourtSolids,...westEntrySolids,trailFence,...practicePillars,...padSolids,[-52.35,764.2,1.51,2.13,5.55],[-34.15,764.2,1.51,2.13,5.55],
      [-36.15,764.2,.95,1.94,5.55],[-51.92,766.92,4.32,3.43,3.08],[-45.76,764.31,.71,3.72,1.32]]){
      solid([x-w/2,z-d/2,x+w/2,z-d/2,x+w/2,z+d/2,x-w/2,z+d/2],h)
    }
    const south=x=>779.57+(x+43.4)*.009
    for(const [a,b] of [[-129,-6],[5,56]]){
      solid([a,south(a),b,south(b),b,south(b)+.16,a,south(a)+.16],.86)
    }
  }
  initDetails(data) {
    for(const [type,name,x,z] of data.points) {
      const p={...pointBounds(x,z),name,type,s:null}
      if(type==='ri')this.villages.push(p)
      if(type==='cross'||type==='signal'){
        const road=this.nearest(x,z,18,s=>s.kind>=2)
        if(!road)continue
        p.s=road.s
        if(type==='cross')this.crossings.push(p)
        else this.signals.push(p)
      }
      this.props.insert(p,4)
    }
    for(const [id,[name,x,z]] of Object.entries(data.stops)){
      const r=this.nearest(x,z,48,s=>s.kind>=2)
      if(!r)continue
      const side=r.side>0?1:-1,d=side*(r.s.width*.5+1.65)
      const p={...pointBounds(r.x-r.s.dz*d,r.z+r.s.dx*d),type:'stop',id,name,s:r.s,side,route:[]}
      for(const [n,,ids] of data.lines)if(ids.includes(id)&&!p.route.includes(n))p.route.push(n)
      this.stops.push(p);this.props.insert(p,6)
    }
    for(const n of this.junctions){
      if(!n.large||this.signals.some(p=>distance(n,p)<24))continue
      const s=n.all.find(s=>s.kind>=3)
      if(!s||s.one||s.width<10)continue
      const p={...pointBounds(n.x,n.z),name:'',type:'signal',s}
      this.props.insert(p,4);this.signals.push(p)
    }
    // The hand-modelled Oseong-ro signal is drawn by buildDaeri. Its stop line
    // is 8.75 m west of this controller, on the surface road under Hwabo-ro.
    const oseong=this.nearest(-714,757,6,s=>s.name==='오성로'&&s.index===560)
    if(oseong)this.signals.push({...pointBounds(oseong.x,oseong.z),type:'signal',s:oseong.s})
    this.computeComponents()
  }
  computeComponents(){
    const comps=[]
    for(const n of this.graph){
      if(n.component)continue
      const list=[n],num=comps.length+1
      n.component=num
      for(let i=0;i<list.length;i++){
        for(const s of list[i].all){
          const other=s.a===list[i]?s.b:s.a
          if(!other.component){other.component=num;list.push(other)}
        }
      }
      comps.push({num,n:list.length})
    }
    this.mainComponent=comps.sort((a,b)=>b.n-a.n)[0].num
  }
  coords(lon,lat){const {origin,scale}=this.data;return {x:(lon-origin[0])*scale[0],z:(origin[1]-lat)*scale[1]}}
  height(x,z){return terrainHeight(this.elevation,x,z)}
  walkHeight(x,z,lift=0){
    const y=this.height(x,z)+lift,b=this.nanum
    if(!b||x<b.x0||x>b.x1+3||z<b.z0||z>b.z1)return y
    return Math.max(y,nanumFloor(b,x,z))
  }
  inside(x,z){return inRing(this.boundary,x,z)}
  nearest(x,z,r=30,fn=null){
    return nearest(r<=32?this.roads.at(x,z):this.roads.near(x,z,r),x,z,fn,r)
  }
  practiceAt(x,z,r,lift,index,paved=false){
    const list=r<=32?this.practiceRoads.at(x,z):this.practiceRoads.near(x,z,r)
    return nearest(list,x,z,s=>{
      if(index!=null&&s.index!==index)return false
      if(paved&&closestSegment(x,z,s.ax,s.az,s.bx,s.bz).d>s.width/2)return false
      if(lift==null)return true
      const y=s.index===practiceBridge.index?this.viaducts.surface(x,z,-1,s.angle,s.index):0
      return Math.abs(y-lift)<1.65
    },r)
  }
  isPracticePavement(x,z,lift=0){
    if(lift<1.65&&(onSkidpad(x,z)||onRocketPad(x,z)||onField(x,z)||onJetfield(x,z)||onPark(x,z)||onFair(x,z)))return true
    // At a merge the nearer centreline can belong to the narrower lane.
    return !!this.practiceAt(x,z,12,lift,null,true)
  }
  pickPractice(x,z,r,lift,street){
    const pad=onSkidpad(x,z)||onField(x,z)||onJetfield(x,z)||onPark(x,z)||onFair(x,z)
    let p=this.practiceAt(x,z,Math.min(r,pad?100:14),lift)
    if(p&&!pad&&p.d>p.s.width/2+.7)p=this.practiceAt(x,z,Math.min(r,12),lift,null,true)
    if(!p)return street
    if(street&&street.d<=street.s.width/2&&
      (street.s.index===634||p.s.index===practiceBridge.index&&lift==null||street.s.kind>=2&&street.d<p.d))return street
    return p
  }
  // At a grade separation the closest line in plan can be several metres overhead.
  streetAt(p,r=25,named=false,minKind=1,connected=false,publicOnly=false){
    const {x,z,lift}=p
    const deck=lift!=null&&this.viaducts.nearestDeck(x,z,.2,null,-1)
    const street=this.nearest(x,z,r,s=>s.kind>=minKind&&(!named||s.name)&&
      (!connected||s.a.component===this.mainComponent)&&
      (!deck||Math.abs(this.viaducts.surface(x,z,-1,s.angle,s.index)-lift)<2.6))
    return publicOnly||minKind>2?street:this.pickPractice(x,z,r,lift,street)
  }
  roadFor(p,r=1000,minKind=1,publicOnly=false){
    if(p.roadIndex!=null){
      if(!publicOnly&&minKind<=2&&p.roadIndex>=practiceBridge.index){
        const exact=this.practiceAt(p.x,p.z,Math.min(18,r),p.lift,p.roadIndex)
        if(exact)return exact
      }
      const exact=this.nearest(p.x,p.z,Math.min(18,r),s=>s.index===p.roadIndex&&s.kind>=minKind&&s.a.component===this.mainComponent)
      if(exact)return exact
    }
    if(!publicOnly&&minKind<=2&&(p.lift??0)<1.65&&onSkidpad(p.x,p.z))return this.navPoint(p.x,p.z,r,minKind)
    return this.streetAt(p,Math.min(30,r),false,minKind,true,publicOnly)||this.navPoint(p.x,p.z,r,minKind,publicOnly)
  }
  navPoint(x,z,r=1000,minKind=1,publicOnly=false) {
    if(!publicOnly&&minKind<=2&&(onSkidpad(x,z)||onField(x,z)||onJetfield(x,z)||onPark(x,z)||onFair(x,z))){
      const pad=this.practiceAt(x,z,Math.min(r,100))
      if(pad)return pad
    }
    const fn=s=>s.kind>=minKind&&s.a?.component===this.mainComponent
    for(const radius of [30,100,300,r]){
      if(radius>r&&radius!==r)continue
      const p=this.nearest(x,z,radius,fn)
      const best=publicOnly||minKind>2?p:this.pickPractice(x,z,radius,null,p)
      if(best)return best
    }
    return null
  }
  village(x,z) {
    // The church and its drive are parcel 121-3, Daeri, beside the Samcheon-ri boundary.
    if(x>-181&&x<-137&&z>576&&z<653)return '대리'
    let name='',d=Infinity
    for(const p of this.villages){
      const m=len(p.x-x,p.z-z)
      if(m<d){d=m;name=p.name}
    }
    return name
  }
  hitBuilding(x,z,r=0,y=0) {
    for(const b of this.barriers.at(x,z)){
      if(y<=b.y+b.height&&(inRing(b.ring,x,z)||(r&&ringsDistance(b.ring,x,z)<r)))return b
    }
    for(const b of this.homes.at(x,z)){
      if(x+r<b.x0||x-r>b.x1||z+r<b.z0||z-r>b.z1||y>b.y+b.height)continue
      if(inRing(b.ring,x,z)||(r&&ringsDistance(b.ring,x,z)<r))return b
    }
    return null
  }
  wet(x,z,lift=0) {
    const river=nearest(this.water.at(x,z),x,z,null,22)
    const water=(river&&river.d<river.s.width*.45)||this.plots.at(x,z).some(p=>p.type==='lake'&&inRing(p.ring,x,z))
    if(!water)return false
    // A narrow path below can be closer in plan than the outer lane of a
    // four-lane bridge. Only a surface supporting this actor keeps it dry.
    const deck=this.viaducts.nearestDeck(x,z,0,null,-1)
    if(deck&&Math.abs(deck.lift-lift)<1.65)return false
    if(lift>1.15)return true
    return !this.roads.at(x,z).some(s=>{
      if(this.viaducts.has(s.index))return false
      if(closestSegment(x,z,s.ax,s.az,s.bx,s.bz).d>s.width*.5+1)return false
      return Math.abs(this.viaducts.surface(x,z,-1,s.angle,s.index)-lift)<1.65
    })
  }
  blocked(x,z,r=0,lift=0) {
    if(!this.inside(x,z))return 'boundary'
    if(this.hitBuilding(x,z,r))return 'building'
    if(this.wet(x,z,lift))return 'water'
    return ''
  }
  // Shortest path over the directed OSM graph. Service alleys carry a mild penalty.
  route(from,to,publicOnly=false){
    const a=this.roadFor(from,1000,1,publicOnly),b=this.roadFor(to,1000,1,publicOnly)
    if(!a||!b)return []
    const network=q=>q.s.site==='jetfield'?this.jetfield:q.s.site==='airfield'?this.field:q.s.site==='park'?this.park:q.s.site==='fair'?this.fair:q.s.practice?this.practice:null
    const start=network(a),end=network(b)
    if(start===end)return this.graphRoute(a,b,start?.graph??this.graph)
    if(start&&!start.streetGate||end&&!end.streetGate)return []
    const legs=[]
    if(start)legs.push(this.graphRoute(a,start.gate,start.graph))
    legs.push(this.graphRoute(start?.streetGate??a,end?.streetGate??b,this.graph))
    if(end)legs.push(this.graphRoute(end.gate,b,end.graph))
    return legs.every(leg=>leg.length)?legs.flatMap((leg,i)=>i?leg.slice(1):leg):[]
  }
  graphRoute(a,b,graph){
    if(a.s===b.s&&(!a.s.one||a.t<=b.t))return [a,b]
    const costs=new Float64Array(graph.length).fill(Infinity)
    const prev=new Int32Array(graph.length).fill(-1)
    const queue=[]
    const add=(n,g,parent)=>{
      if(g>=costs[n.index])return
      costs[n.index]=g;prev[n.index]=parent
      const v={n,g,f:g+distance(n,b)}
      let i=queue.length
      while(i>0&&queue[(i-1)>>1].f>v.f){queue[i]=queue[(i-1)>>1];i=(i-1)>>1}
      queue[i]=v
    }
    const pop=()=>{
      const top=queue[0],last=queue.pop()
      if(queue.length){
        let i=0
        while(i*2+1<queue.length){
          let c=i*2+1
          if(c+1<queue.length&&queue[c+1].f<queue[c].f)c++
          if(queue[c].f>=last.f)break
          queue[i]=queue[c];i=c
        }
        queue[i]=last
      }
      return top
    }
    if(!a.s.one)add(a.s.a,a.t*a.s.d,-1)
    add(a.s.b,(1-a.t)*a.s.d,-1)
    while(queue.length){
      const {n,g}=pop()
      if(g>costs[n.index])continue
      if(n===b.s.a||(!b.s.one&&n===b.s.b)){
        const path=[b]
        for(let j=n.index;j>=0;j=prev[j])path.push(graph[j])
        path.push(a)
        return path.reverse().map(p=>({x:p.x,z:p.z}))
      }
      for(const e of n.edges)add(e.to,g+e.s.d*(e.s.kind===1?1.65:e.s.kind===2?1.16:1),n.index)
    }
    return []
  }
}

export async function loadWorld() {
  const read=async (name,binary=false)=>{
    const r=await fetch('/data/'+name)
    if(!r.ok)throw new Error('화순읍 지도 파일을 불러오지 못했습니다. '+r.status)
    return binary?r.arrayBuffer():r.json()
  }
  const args=await Promise.all([read('hwasun.json'),read('elevation-meta.json'),read('elevation.bin',true)])
  return new World(...args)
}
