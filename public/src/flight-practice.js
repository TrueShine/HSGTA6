import {jetfield,jetPoint} from './jetfield.js'
import {field,fieldPoint,fieldStructures,helipad,runway} from './airfield.js'
import {buildHangar,buildTower,buildWindsock} from './airfield-models.js'
import {pose,TAU,mix,distance} from './math.js'

const models={hangar:buildHangar,tower:buildTower,wind:buildWindsock}
function edgeLights(m,w){
  for(const side of [-1,1]){
    for(let t=-140;t<=140;t+=14){
      if(side>0&&t>=-93&&t<=15)continue
      const {x,z}=fieldPoint(t,15.5*side),y=w.height(x,z)
      m.box(x,y+.034,z,.26,.12,.26,'#504e41')
      m.box(x,y+.132,z,.18,.095,.18,'#fff6c3',3)
    }
    for(let e=-13;e<=13;e+=2){
      const {x,z}=fieldPoint(side*144,e)
      m.box(x,w.height(x,z)+.031,z,.21,.06,.21,'#6ff5aa',3)
    }
  }
  for(const t of [-39,-61])for(const e of [44,66]){
    const {x,z}=fieldPoint(t,e)
    m.box(x,w.height(x,z)+.043,z,.34,.09,.34,'#56ffbd',3)
  }
}
export function drawField(actors,p){
  if(distance(p,field)>650)return
  const {r,w}=actors
  for(const object of fieldStructures){
    const {x,z,id,heading}=object
    const m=actors.geometry('field-'+id,models[id])
    r.push(m,pose(x,w.height(x,z)-.05,z,heading))
  }
  r.push(actors.geometry('field-lights',m=>edgeLights(m,w)),undefined,false)
}

// The hoops are visual checkpoints only. The player always flies the aircraft.
function hoop(m,active){
  const color=active?'#d9fe43':'#6fcbe5',edge=active?'#49693a':'#426479'
  const point=(i,r,z=0)=>[Math.cos(TAU*i/64)*r,Math.sin(TAU*i/64)*r,z]
  for(let i=0;i<64;i++){
    const a=point(i,1),b=point(i+1,1),c=point(i+1,1.065),d=point(i,1.065)
    m.quad(a,d,c,b,i%8===0?'#f3fff7':color,3)
    m.quad(a,b,point(i+1,1,-.037),point(i,1,-.037),edge)
    m.quad(c,d,point(i,1.065,-.037),point(i+1,1.065,-.037),edge)
    if(active&&i%16===0)m.tri(point(i-1,1),point(i+1,1),point(i,.89),color,3)
  }
}
function course(w,plane){
  const path=plane?[[50,0,32],[180,0,32],[320,0,32],[490,0,32]]:
    [[-50,55,18],[-50,-39,32],[-50,-140,32],[-50,-224,26]]
  const heading=plane?runway.heading:helipad.heading
  return path.map(([t,e,h],i)=>{
    const {x,z}=fieldPoint(t,e)
    // Starting with the stick forward moves the helicopter 14 m during lift-off.
    const up=!plane&&i===0
    return {x,z,y:w.height(x,z)+h,heading,up,radius:up?17:plane?15:11}
  })
}
// The fast jet reaches the second gate over a steep ravine. Place it in
// the descent corridor from the threshold, well above the valley floor.
function jetCourse(w){
  return [[110,64,21],[310,36,29],[680,64,28],[1035,73,29],[1440,64,30]].map(([t,h,radius])=>{
    const {x,z}=jetPoint(t,0),base=t===310?jetfield:{x,z}
    return {x,z,y:w.height(base.x,base.z)+h,heading:jetfield.heading,up:false,radius}
  })
}
function signed(g,p){
  return g.up?p.y-g.y:(p.x-g.x)*Math.sin(g.heading)-(p.z-g.z)*Math.cos(g.heading)
}
export function crossedHoop(g,a,b){
  const start=signed(g,a),end=signed(g,b)
  if(start*end>0||start===end)return false
  const t=start/(start-end)
  return Math.hypot(mix(a.x,b.x,t)-g.x,mix(a.y,b.y,t)-g.y,mix(a.z,b.z,t)-g.z)<=g.radius
}

export class FlightPractice{
  constructor(w){
    this.courses={fighter:jetCourse(w),plane:course(w,true),helicopter:course(w,false)}
    this.life=null;this.active=false;this.hits=0;this.elapsed=0
  }
  update(p,dt){
    const gates=this.courses[p.type]
    const outside=p.type==='fighter'?distance(p,jetfield)>1910:distance(p,field)>840
    if(!gates||!p.trainingBase||p.walking||p.wreck||p.demo||p.fall||outside){
      this.active=false;this.life=null;return
    }
    if(p.life!==this.life||this.gates!==gates){
      this.gates=gates;this.life=p.life;this.hits=0;this.elapsed=0
      this.previous={x:p.x,y:p.y,z:p.z};this.complete=false
    }
    this.active=true
    const next=gates[this.hits]
    if(next&&p.flight){
      this.elapsed+=dt
      if(crossedHoop(next,this.previous,p)){
        this.hits++
        this.complete=this.hits===gates.length
        p.emit(this.complete?'finishFlight':'waypoint',this.complete?'비행 연습 완료 · '+this.elapsed.toFixed(1)+'초':undefined)
      }
    }
    this.previous.x=p.x;this.previous.y=p.y;this.previous.z=p.z
  }
  draw(actors){
    if(!this.active)return
    const end=this.gates===this.courses.fighter?Math.min(this.hits+2,this.gates.length):this.gates.length
    for(let i=this.hits;i<end;i++){
      const g=this.gates[i],next=i===this.hits
      const mesh=actors.geometry('flight-hoop-'+next,m=>hoop(m,next))
      actors.r.push(mesh,pose(g.x,g.y,g.z,g.heading,g.up?Math.PI/2:0,0,g.radius),false)
    }
  }
}
