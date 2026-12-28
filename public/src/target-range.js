import {pose,smooth,TAU} from './math.js'

// Fan the targets out so the chase camera can see all five from the pad.
/** @type {[number,number,number,string][]} */
const boards=[
  [-14,29,1.25,'#ff9460'],[-8,38,1.18,'#58cdea'],[0,23,1.53,'#ffa474'],
  [8,39,1.18,'#bd9dff'],[15,30,1.24,'#5bdcca']
]
const discRadius=1.15,hingeHeight=.24
const bands=[1,.92,.81,.59,.36,.15,0]
function face(mesh,accent){
  const colors=['#233c47','#f5f3dd',accent,'#fff6d5','#ffb321',accent]
  const point=(i,r,z)=>[Math.cos(i*TAU/40)*r*discRadius,Math.sin(i*TAU/40)*r*discRadius,z]
  for(let i=0;i<40;i++){
    mesh.quad(point(i,1,-.13),point(i+1,1,-.13),point(i+1,1,0),point(i,1,0),'#19313b')
    mesh.tri([0,0,-.13],point(i+1,1,-.13),point(i,1,-.13),'#354a53')
    for(let j=0;j<colors.length;j++){
      const outer=bands[j],inner=bands[j+1],color=colors[j]
      const a=point(i,outer,0),b=point(i+1,outer,0)
      if(inner)mesh.quad(a,b,point(i+1,inner,0),point(i,inner,0),color)
      else mesh.tri(a,b,[0,0,0],color,3)
    }
  }
}
function pedestal(mesh){
  for(const side of [-1,1]){
    mesh.box(side*.58,.095,0,.28,.19,.95,'#384951')
    mesh.box(side*.58,.14,.42,.27,.08,.07,'#ffb021')
    mesh.box(side*.58,.235,0,.12,.29,.15,'#697a7a')
  }
  mesh.beam([-.68,hingeHeight,0],[.68,hingeHeight,0],.07,'#7c8b89')
}
function marker(mesh){
  mesh.box(0,.026,0,5.1,.052,3.3,'#374851')
  for(const s of [-1,1]){
    mesh.box(s*2.47,.061,0,.1,.02,3.26,'#ffe19c')
    for(const end of [-1,1])mesh.box(s*1.89,.061,end*1.58,1.19,.02,.10,'#ffe19c')
  }
}

export class TargetRange{
  constructor(world,site){
    this.world=world;this.site=site
    const s=Math.sin(site.heading),c=Math.cos(site.heading)
    this.targets=boards.map(([side,ahead,height,color])=>{
      const x=site.x+c*side+s*ahead,z=site.z+s*side-c*ahead
      const ground=world.height(x,z),heading=Math.atan2(x-site.x,site.z-z)
      return {x,z,ground,heading,y:ground+height,color,
        nx:-Math.sin(heading),nz:Math.cos(heading),down:null}
    })
    this.total=this.targets.length
    this.round=0;this.reset()
  }
  reset(){
    this.round++
    this.shots=0;this.hits=0;this.score=0;this.elapsed=0;this.complete=false
    for(const board of this.targets)board.down=null
  }
  near(p){
    const dx=p.x-this.site.x,dz=p.z-this.site.z,s=Math.sin(this.site.heading),c=Math.cos(this.site.heading)
    return Math.abs(c*dx+s*dz)<26&&s*dx-c*dz>=-17&&s*dx-c*dz<=49&&
      Math.abs(p.y-this.world.height(p.x,p.z))<5
  }
  fired(p){
    if(this.complete||!this.near(p))return null
    this.shots++
    return this.round
  }
  update(p,dt){
    if(this.shots&&!this.complete&&p.type==='tank'&&!p.walking&&this.near(p))this.elapsed+=dt
    for(const board of this.targets)if(board.down!==null&&board.down<.7)board.down+=dt
  }
  // Use the painted face for the sight and the flying projectile alike.
  intersect(from,to,at){
    const dx=to[0]-from[0],dz=to[2]-from[2]
    if(Math.hypot(from[0]-this.site.x,from[2]-this.site.z)>Math.hypot(dx,dz)+50)return null
    let nearest=null
    for(const board of this.targets){
      if(board.down!==null)continue
      const toward=dx*board.nx+dz*board.nz
      if(Math.abs(toward)<1e-7)continue
      const fraction=((board.x-from[0])*board.nx+(board.z-from[2])*board.nz)/toward
      if(fraction<0||fraction>1||nearest&&nearest.fraction<=fraction)continue
      const position=at(fraction)
      const side=(position[0]-board.x)*board.nz-(position[2]-board.z)*board.nx
      const distance=Math.hypot(side,position[1]-board.y)/discRadius
      if(distance<=1.02)nearest={board,position,fraction,distance}
    }
    return nearest
  }
  hit(contact,round){
    if(round!==this.round||contact.board.down!==null||this.complete)return 0
    const points=contact.distance<=.36?150:contact.distance<=.81?100:75
    contact.board.down=0;this.hits++;this.score+=points
    this.complete=this.hits===this.total
    return points
  }
  draw(actors,viewer){
    if(!viewer||Math.hypot(viewer.x-this.site.x,viewer.z-this.site.z)>225)return
    const base=actors.geometry('range-pedestal',pedestal)
    const pad=actors.geometry('range-pad-marker',marker)
    actors.r.push(pad,pose(this.site.x,this.world.height(this.site.x,this.site.z)+.018,this.site.z,this.site.heading),false)
    for(const board of this.targets){
      const {x,z,y,ground,heading,color}=board
      actors.r.push(base,pose(x,ground,z,heading),false)
      const angle=board.down===null?0:-1.54*smooth(0,.48,board.down)
      const height=y-ground-hingeHeight,d=Math.sin(angle)*height
      const model=pose(x-Math.sin(heading)*d,ground+hingeHeight+Math.cos(angle)*height,z+Math.cos(heading)*d,heading,angle)
      actors.r.push(actors.geometry('range-disc-'+color,m=>face(m,color)),model,true)
    }
  }
}
