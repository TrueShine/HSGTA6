import {Mesh} from './mesh.js'
import {plantTree,shrub,vergePatch} from './foliage.js'
import {building} from './architecture.js'
import {buildGwangdeok,gwangdeokLampHeads} from './gwangdeok.js'
import {buildDaeri} from './daeri.js'
import {buildForecourt,marketGrounds,marketSign,buildMarketSign} from './parking.js'
import {buildPractice} from './practice-scenery.js'
import {nearCourse} from './practice.js'
import {buildStones,buildTrailEdge,stones} from './hanyang-path.js'
import {onJetfield} from './jetfield.js'
import {onField} from './airfield.js'
import {onPark} from './stunt-park.js'
import {onFair,fairLamps} from './fair.js'
import {nearDragon} from './dragon.js'
import {distance,len,rng,inRing,pose,closestSegment,ringsDistance} from './math.js'

const TAU=Math.PI*2
function tree(m,x,y,z,h,random,close,road=false){
  const seed=Math.floor(random()*0x7fffffff)
  plantTree(m,x,y,z,h,seed,close,road&&(seed&7)<2?'ginkgo':'zelkova',road)
}

function lamp(m,x,y,z,rx,rz,height=8.4) {
  const col='#7e8a8e',stem=[x,y+height-.59,z],arm=[x+rx*1.3,y+height,z+rz*1.3]
  m.box(x,y+height/2-.34,z,.12,height+.54,.12,col,6)
  m.box(x,y+.49,z,.23,1.04,.23,'#566269')
  m.beam(stem,arm,.066,col,6)
  m.obox(arm[0]+rx*.37,arm[1],arm[2]+rz*.37,.93,.14,.37,rx,rz,'#5b656a',6,true)
  m.obox(arm[0]+rx*.37,arm[1]-.08,arm[2]+rz*.37,.74,.055,.32,rx,rz,'#fff5cb',5,true)
  m.lights.push({x:arm[0]+rx*.37,y:arm[1]-.08,z:arm[2]+rz*.37})
}

function stop(m,sign,world,p){
  const {x,z,s,side}=p,y=world.height(x,z),rx=s.dx*side,rz=s.dz*side
  const nx=-rz,nz=rx
  const pos=(u,h,v)=>[x+rx*u+nx*v,y+h,z+rz*u+nz*v]
  const block=(u,h,v,w,a,d,c,mat=0)=>m.obox(...pos(u,h,v),w,a,d,rx,rz,c,mat,true)
  const teal='#166765',metal='#4b565b'
  for(const u of [-2.12,0,2.12])block(u,1.25,.63,.105,2.85,.105,metal,6)
  block(0,1.32,.67,4.22,2.39,.055,'#6a929e',2)
  block(1.66,1.41,.60,.84,1.29,.08,'#f0f1e9')
  for(let i=0;i<6;i++)block(1.66,1.85-i*.18,.55,.68,.04,.02,i===0?teal:'#939e9f')
  block(0,2.66,-.04,4.82,.16,1.83,metal)
  block(0,2.53,-.93,4.82,.38,.09,teal)
  sign(pos(2.32,2.34,-.985),pos(-2.32,2.34,-.985),pos(-2.32,2.7,-.985),pos(2.32,2.7,-.985),p.name,teal)
  block(-.42,.5,.19,2.94,.12,.58,'#b7875b')
  for(const u of [-1.56,.72])block(u,.23,.2,.105,.65,.38,metal)
  block(2.86,1.37,-.45,.095,3,.095,metal)
  block(2.86,2.2,-.45,.65,.87,.13,'#215b95')
  sign(pos(3.17,2.08,-.53),pos(2.55,2.08,-.53),pos(2.55,2.56,-.53),pos(3.17,2.56,-.53),'BUS','#215b95')
  if(p.route.length)sign(pos(3.17,1.82,-.53),pos(2.55,1.82,-.53),pos(2.55,2.08,-.53),pos(3.17,2.08,-.53),p.route.slice(0,2).join(' '),'#f8f7eb','#274057')
}

// Signal records can sit on the footway or in a turning lane. Keep the
// controller in place and move only the support to a clear verge.
export function signalSupport(w,p,side){
  const s=p.s,r=Math.max(s.width*.5,3.2)+.62,rx=-s.dz*side,rz=s.dx*side
  const origin=closestSegment(p.x,p.z,s.ax,s.az,s.bx,s.bz)
  for(let step=0;step<=13;step++)for(let extra=0;extra<=Math.min(6,step);extra++){
    const rad=r+extra,shift=step-extra
    for(const along of shift&&shift<=5?[shift,-shift]:[shift]){
      const x=origin.x+rx*rad+rz*(r+2.8+along),z=origin.z+rz*rad-rx*(r+2.8+along)
      if(w.roads.at(x,z).some(t=>t.kind&&closestSegment(x,z,t.ax,t.az,t.bx,t.bz).d<t.width/2+.32))continue
      if(!w.hitBuilding(x,z,.36)&&!w.wet(x,z))return {x,z,rad,rx,rz}
    }
  }
  return null
}
function signal(m,sign,w,p) {
  const s=p.s
  for(const side of [-1,1]){
    const base=signalSupport(w,p,side)
    if(!base)continue
    const {x,z,rad,rx,rz}=base,nx=-rz,nz=rx,y=w.height(x,z)
    const pt=(u,h,v)=>[x+rx*u+nx*v,y+h,z+rz*u+nz*v]
    const block=(u,h,v,width,height,depth,c,mat=0)=>m.obox(...pt(u,h,v),width,height,depth,rx,rz,c,mat,true)
    block(0,3.19,0,.19,7.82,.19,'#667174',6)
    block(0,.63,0,.34,1.54,.34,'#566066')
    block(-rad*.49,6.12,0,rad+.5,.16,.16,'#788185',6)
    block(-rad*.58,5.78,0,1.81,.49,.27,'#21292b')
    for(let i=0;i<4;i++){
      block(-rad*.58-.63+.42*i,5.78,.145,.275,.27,.056,'#172422',0)
      if(i!==2)block(-rad*.58-.63+.42*i,5.78,.185,.223,.219,.032,'#1c2626',(i===0?30:i===1?31:32)+(Math.abs(s.dx)>.7?3:0))
    }
    const label=s.name||'화순읍'
    block(-1.64,6.62,0,3.4,.84,.12,'#165b9c')
    sign(pt(-3.3,6.24,.072),pt(.02,6.24,.072),pt(.02,7,.072),pt(-3.3,7,.072),label,'#165b9c')
  }
}

function overhead(m,sign,w,s,x,z,side){
  const rx=-s.dz*side,rz=s.dx*side,nx=-rz,nz=rx
  const d=s.width/2+.78,py=w.height(x,z)
  const p=(u,h,v)=>[x+rx*u+nx*v,py+h,z+rz*u+nz*v]
  const block=(u,h,v,a,b,c,col)=>m.obox(...p(u,h,v),a,b,c,rx,rz,col,0,true)
  block(d,3.43,0,.22,7.72,.22,'#717979')
  block(d*.6,6.53,0,d*.86,.13,.16,'#758083')
  block(d*.55,6.3,.09,5.2,1.51,.19,'#135d47')
  const dir=side===1?s.angle:s.angle+Math.PI
  let text=Math.abs(Math.sin(dir))>.72?(Math.sin(dir)>0?'화순전남대병원':'화순역'):(Math.cos(dir)>0?'군청 · 광주':'화순터미널')
  if(s.name!=='광덕로'&&s.name!=='중앙로')text=s.name
  const u=d*.55
  sign(p(u-2.55,5.61,.2),p(u+2.55,5.61,.2),p(u+2.55,6.95,.2),p(u-2.55,6.95,.2),'↑  '+text,'#116448')
}

function street(m,sign,w,s,bounds,detail) {
  const inside=(x,z)=>x>=bounds.x0&&x<bounds.x1&&z>=bounds.z0&&z<bounds.z1
  if(s.kind<2||s.tunnel||s.circle||w.viaducts.has(s.index))return
  if(s.bridge){
    if(!detail||!inside(s.ax,s.az))return
    for(const side of [-1,1]){
      const dx=-s.dz*side*(s.width/2+.24),dz=s.dx*side*(s.width/2+.24)
      const a=[s.ax+dx,w.height(s.ax+dx,s.az+dz)+.83,s.az+dz]
      const b=[s.bx+dx,w.height(s.bx+dx,s.bz+dz)+.83,s.bz+dz]
      m.beam(a,b,.115,'#a3a69e')
      const count=Math.ceil(s.d/3.3)
      for(let k=0;k<count;k++){
        const x=a[0]+s.dx*s.d*k/count,z=a[2]+s.dz*s.d*k/count
        m.box(x,w.height(x,z)+.31,z,.18,1.12,.18,'#b6bebc')
      }
    }
    return
  }
  const gap=s.kind===2?28:(s.kind===5?32:13.5)
  const seed=s.index*711
  for(const side of [-1,1]){
    if(s.one&&side<0)continue
    const off=s.width/2+(s.kind===2?.78:1.08)
    const a=(gap-(s.start+seed+(side>0?0:gap*.35))%gap)%gap
    for(let d=a;d<s.d;d+=gap){
      const u=s.ax+d*s.dx,v=s.az+d*s.dz
      const rx=-s.dz*side,rz=s.dx*side,x=u+rx*off,z=v+rz*off
      if(!inside(x,z)||!w.inside(x,z)||marketGrounds(x,z))continue
      if(w.viaducts.surface(u,v,-1,s.angle,s.index)>.15)continue
      if(x>1117&&x<1144&&z>231&&z<367)continue
      if(x>-790&&x<-713&&z>741&&z<769)continue
      if(x>-135&&x<61&&z>763&&z<787)continue
      if(onField(x,z,3)||onJetfield(x,z,6)||onPark(x,z,4)||onFair(x,z,5)||nearDragon(x,z,3)||nearCourse(x,z)&&w.practiceAt(x,z,10,null))continue
      if(w.props.at(x,z).some(o=>o.type==='junction'?distance(o,{x,z})<(o.rad||3)+4:(o.type==='stop'||o.type==='signal'||o.type==='cross')&&distance(o,{x,z})<6.2))continue
      const nearby=w.nearest(x,z,13,r=>r.index!==s.index&&r.kind>=1)
      if(nearby&&nearby.d<nearby.s.width/2+.55)continue
      if(w.hitBuilding(x,z,.65))continue
      const h=w.height(x,z),idx=Math.round((s.start+d)/gap)
      const treeSeed=Math.imul(s.index+1,3253)^Math.imul(idx,887)^side,sample=rng(treeSeed)
      if(s.kind===2&&sample()<.6)continue
      if(s.kind>=3&&idx%4===1){
        if(detail)lamp(m,x,h,z,-rx,-rz)
      }else{
        const height=s.kind>=3?5.7+sample()*2.3:4+sample()*2.1
        // Keep even the outer crown outside the carriageway and clear water,
        // buildings, driveways and parallel side streets.
        const spread=height*.55
        const pad=spread+(s.kind>=3?.35:.18)
        const tx=u+rx*(s.width/2+pad),tz=v+rz*(s.width/2+pad)
        if(clearPlanting(w,tx,tz,spread))tree(m,tx,w.height(tx,tz),tz,height,sample,detail,s.kind>=3)
      }
      if(!detail)continue
      if(s.kind>=3&&!s.one&&idx%13===4&&s.name&&s.width>11)overhead(m,sign,w,s,u,v,side)
      if(s.kind===3&&s.width>=10&&idx%3===0){
        const tx=x+rx*.86,tz=z+rz*.86
        const oy=w.height(tx,tz)
        m.box(tx,oy+4.51,tz,.195,9.62,.195,'#a8a59b')
        m.obox(tx,oy+8.35,tz,1.65,.12,.14,rx,rz,'#5f6464')
        if(s.d-d>gap*3+.05){
          const bx=tx+s.dx*gap*3,bz=tz+s.dz*gap*3
          for(const offset of [-.57,.57]){
            const v1=[tx+rx*offset,oy+8.44,tz+rz*offset]
            const v2=[bx+rx*offset,w.height(bx,bz)+8.44,bz+rz*offset]
            const mid=[(v1[0]+v2[0])/2,(v1[1]+v2[1])/2-.57,(v1[2]+v2[2])/2]
            m.beam(v1,mid,.021,'#363938');m.beam(mid,v2,.021,'#363938')
          }
        }
      }
    }
  }
}

// Authored kerbs, plazas and practice surfaces have their own planting plans.
function reservedPlanting(x,z,pad){
  return marketGrounds(x,z)||onField(x,z,pad)||onJetfield(x,z,pad+4)||onPark(x,z,pad)||onFair(x,z,pad)||nearDragon(x,z,pad)||
    x>1116-pad&&x<1143+pad&&z>233-pad&&z<353+pad||
    x>-182-pad&&x<-137+pad&&z>601-pad&&z<657+pad||
    x>-806-pad&&x<-666+pad&&z>731-pad&&z<783+pad||
    x>574-pad&&x<598+pad&&z>-494-pad&&z<-467+pad||
    x>-135-pad&&x<61+pad&&z>763-pad&&z<787+pad||
    Math.abs(x+182)<7+pad&&Math.abs(z-676)<10+pad
}
function aroundCell(grid,x,z,r,check){
  const size=grid.size
  const left=Math.floor((x-r)/size),right=Math.floor((x+r)/size)
  const top=Math.floor((z-r)/size),bottom=Math.floor((z+r)/size)
  for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
    if(grid.at((i+.5)*size,(j+.5)*size).some(check))return true
  }
  return false
}
const footprintNear=(grid,x,z,r)=>aroundCell(grid,x,z,r,s=>{
  const pad=s.width*.5+r
  return x>=s.x0-pad&&x<=s.x1+pad&&z>=s.z0-pad&&z<=s.z1+pad&&
    closestSegment(x,z,s.ax,s.az,s.bx,s.bz).d<pad
})
function clearPlanting(w,x,z,r){
  if(reservedPlanting(x,z,r)||!w.inside(x,z))return false
  const hitsRing=p=>x>=p.x0-r&&x<=p.x1+r&&z>=p.z0-r&&z<=p.z1+r&&
    (inRing(p.ring,x,z)||ringsDistance(p.ring,x,z)<r)
  if(aroundCell(w.homes,x,z,r,hitsRing)||aroundCell(w.barriers,x,z,r,hitsRing))return false
  if(footprintNear(w.roads,x,z,r)||footprintNear(w.tracks,x,z,r+.5)||
    footprintNear(w.water,x,z,r)||footprintNear(w.practiceRoads,x,z,r))return false
  if(nearCourse(x,z,r)&&w.isPracticePavement(x,z))return false
  return !aroundCell(w.plots,x,z,r,p=>p.type==='lake'&&hitsRing(p))
}
const developedGround=new Set(['lot','works','pitch','campus','lake'])
const streetProps=new Set(['stop','cross','signal','junction'])
function habitat(w,x,z){
  const plots=w.plots.at(x,z)
  let type=''
  for(const p of plots){
    if(x<p.x0||x>p.x1||z<p.z0||z>p.z1||!inRing(p.ring,x,z))continue
    if(developedGround.has(p.type))return p.type
    if(!type||type==='urban')type=p.type
  }
  return type
}

// Fixed, jittered cells preserve the skyline across LOD boundaries. A seed per
// cell isolates tree dimensions and groundcover from previous road mesh draws.
export function plantWoodland(m,w,box,seed,detail){
  const cells=7,size=(box.x1-box.x0)/cells
  for(let row=0;row<cells;row++)for(let col=0;col<cells;col++){
    const id=(Math.imul(row*cells+col+1,0x6c8e9cf5)^seed)>>>0
    const r=rng(id)
    const x=box.x0+(col+.13+.74*r())*size,z=box.z0+(row+.13+.74*r())*size
    const type=habitat(w,x,z),y=w.height(x,z)
    const woods=type==='forest'||type==='brush'||!type&&y>113
    const open=type==='park'||type==='grass'
    // Cultivated parcels keep their open sightlines. Ground cover follows
    // the verges of the mapped farm roads.
    if(type&&!woods&&!open)continue
    const odds=r()
    if(!woods&&!open&&odds>.16)continue
    const low=type==='brush'?odds<.54:open?odds<.39:odds<.12
    const h=(woods?8.5:4.9)+r()*(woods?4.8:3.3),rad=low?1.5:h*(woods?.63:.55)
    if(!clearPlanting(w,x,z,rad))continue
    const treeSeed=Math.floor(r()*0x7fffffff)
    if(low)shrub(m,x,y,z,rad,treeSeed,detail)
    else{
      const pine=woods&&(.4+.14*Math.sin(x*.012+z*.004))>r()
      plantTree(m,x,y,z,h,treeSeed,detail,pine?'pine':woods?'oak':odds<.50?'ginkgo':'zelkova')
    }
    if(detail&&odds<.44)vergePatch(m,w,x,z,id^4291,type==='brush'?'plume':'grass')
  }
}
const openVerge=new Set(['forest','brush','park','grass','farm'])
export function plantVerge(m,w,s,box,remaining=56){
  let patches=0
  if(remaining<=0||s.tunnel||s.bridge||s.circle||w.viaducts.has(s.index))return patches
  const gap=s.kind>=3?11:8
  for(const side of [-1,1]){
    const offset=(s.index*13+(side<0?3.7:0))%gap
    const start=(gap-((s.start+offset)%gap))%gap
    for(let t=start;t<s.d;t+=gap){
      const id=(Math.imul(s.index+1,117017)^Math.imul(Math.round((s.start+t+offset)/gap),7649)^side)>>>0
      const r=rng(id),edge=s.width/2+(s.kind>=3?4.3:2.75)+r()*2.8
      const x=s.ax+s.dx*t-s.dz*edge*side,z=s.az+s.dz*t+s.dx*edge*side
      if(x<box.x0||x>=box.x1||z<box.z0||z>=box.z1)continue
      const area=habitat(w,x,z)
      if(!openVerge.has(area)&&(area||s.kind>=3||r()>.45))continue
      if(!clearPlanting(w,x,z,1.72))continue
      // Leave room for waiting passengers, pedestrian crossings and sightlines
      // at the near edge of any junction.
      if(w.props.at(x,z).some(o=>streetProps.has(o.type)&&
        distance(o,{x,z})<(o.rad||0)+6.8))continue
      const group=Math.floor((s.start+t)/29)+s.index
      vergePatch(m,w,x,z,id,group%5===0?'flower':group%3===0?'plume':'grass')
      if(++patches>=remaining)return patches
    }
  }
  return patches
}

function ssangchungRoad(m,w,rnd){
  // Corrugated safety rail along the field, with a gap at the farm access.
  for(const [from,to] of [[-129,-6],[5,56]]){
    const count=Math.ceil((to-from)/3)
    let prev
    for(let i=0;i<=count;i++){
      const x=from+(to-from)*i/count,z=779.57+(x+43.4)*.009,y=w.height(x,z)
      m.box(x,y+.34,z+.12,.13,.89,.14,'#858f90',6)
      if(i%4===0)m.box(x,y+.75,z-.01,.15,.091,.064,'#e9962c',3)
      const a=[x,y+.60,z]
      if(prev){
        for(const h of [-.105,0,.105]){
          const off=h===0?.058:0
          m.beam([prev[0],prev[1]+h,prev[2]+off],[x,y+.60+h,z+off],.063,h===0?'#888e90':'#c4c8c5',6)
        }
      }
      prev=a
    }
  }
  for(const x of [-118,-90,-59,-30,-4,29,53]){
    const z=770.5+(x+43)*.009
    lamp(m,x,w.height(x,z),z,0,1,7.65)
  }
  for(const x of [-115,-106,-87,-67,-26,-14,6,13,27,40]){
    const z=766.7+(x+43)*.009
    if(w.hitBuilding(x,z,1.45))continue
    tree(m,x,w.height(x,z),z,4.8+rnd()*1.95,rnd,true)
    for(let k=-2;k<=2;k++){
      const a=x+k*.94
      shrub(m,a,w.height(a,z),z,1.04,Math.floor(rnd()*0x7fffffff))
    }
  }
  const x=-71,z=770.42,y=w.height(x,z)
  m.box(x,y+1.51,z,.065,3.08,.065,'#91979b',6)
  for(const [r,c,off] of [[.52,0xbb3b2e,0],[.39,0xffbe34,.014]]){
    m.tri([x-off,y+2.98+r,z],[x-off,y+2.98-r*.6,z+r],[x-off,y+2.98-r*.6,z-r],c)
  }
  m.tri([x-.023,y+2.89,z-.27],[x-.023,y+3.055,z],[x-.023,y+2.89,z+.27],'#262624')
}

const CHUNK=112
export class Scenery {
  constructor(world,renderer,atlas){
    this.w=world;this.r=renderer;this.atlas=atlas;this.chunks=new Map()
    this.frame=0
    const fountain=world.coords(126.9670964,35.0467331)
    this.fountain={x:fountain.x,z:1465.8}
    this.jet=this.makeJet()
  }
  makeJet(){
    const mesh=new Mesh()
    for(let j=0;j<7;j++){
      const a=j*TAU/7,b=(j+1)*TAU/7
      mesh.tri([Math.sin(a)*.34,0,Math.cos(a)*.34],[Math.sin(b)*.34,0,Math.cos(b)*.34],[0,8,0],'#b0edff',17)
    }
    return this.r.upload(mesh)
  }
  make(i,j,detail){
    const m=Object.assign(new Mesh(),{lights:[]}),w=this.w,x0=i*CHUNK,z0=j*CHUNK,x1=x0+CHUNK,z1=z0+CHUNK
    const x=x0+CHUNK/2,z=z0+CHUNK/2,box={x0,z0,x1,z1}
    const inside=p=>p.x>=x0&&p.x<x1&&p.z>=z0&&p.z<z1
    const sign=this.atlas.writer(m)
    const rnd=rng(i*1337+j*8923+4872)
    w.viaducts.build(m,box,detail)
    buildPractice(m,w,sign,box,detail)
    if(inside(stones[0]))buildStones(m,w)
    if(inside(stones[0])&&detail){
      buildTrailEdge(m,w)
      const trailRng=rng(105)
      for(const [x,z,h] of [[-169.2,649.5,5.3],[-168,650,4.9],[-176.7,684,5.9],[-176.7,692,6.4],[-176.7,701,5.6]]){
        tree(m,x,w.height(x,z),z,h,trailRng,true)
      }
    }
    for(const b of w.homes.near(x,z,CHUNK*.5))if(inside(b))building(m,this.atlas,w,b,detail)
    if(detail){
      if(inside({x:1130,z:298})){
        buildGwangdeok(m,w,sign)
        m.lights.push(...gwangdeokLampHeads(w))
      }
      for(const [x,z] of fairLamps)if(inside({x,z}))m.lights.push({x,z,y:w.height(x,z)+4.83})
      if(inside({x:-758,z:754}))buildDaeri(m,w,sign)
      if(inside(marketSign))buildMarketSign(m,w,sign)
      if(inside({x:-160,z:619}))buildForecourt(m,w)
      if(inside({x:-43,z:775}))ssangchungRoad(m,w,rnd)
      for(const p of w.props.near(x,z,CHUNK*.5)){
        if(!inside(p))continue
        if(p.type==='stop')stop(m,sign,w,p)
        else if(p.type==='signal')signal(m,sign,w,p)
      }
    }
    let vergeBudget=detail?56:0
    for(const s of w.roads.near(x,z,CHUNK*.5+20)){
      street(m,sign,w,s,box,detail)
      if(vergeBudget>0)vergeBudget-=plantVerge(m,w,s,box,vergeBudget)
    }
    plantWoodland(m,w,box,Math.imul(i,517561)^Math.imul(j,728851)^4872,detail)
    const tile=this.r.upload(m)
    tile.district={x,z,radius:CHUNK*.5+18,lights:m.lights}
    return tile
  }
  update(camera,player,force=false) {
    const frame=++this.frame
    const x=player.x,z=player.z,i0=Math.floor(x/CHUNK),j0=Math.floor(z/CHUNK)
    const todo=[],r=this.r,w=this.w
    const radius=r.quality>0?8:6
    for(let i=i0-radius;i<=i0+radius;i++)for(let j=j0-radius;j<=j0+radius;j++){
      const cx=(i+.5)*CHUNK,cz=(j+.5)*CHUNK,dx=cx-x,dz=cz-z,d=len(dx,dz)
      const front=dx*camera.fx+dz*camera.fz
      if(d>radius*CHUNK||front<-135&&d>204||front<d*.17-100&&d>370)continue
      const key=i*65536+j
      let tile=this.chunks.get(key)
      if(!tile){
        tile={cx,cz,i,j}
        this.chunks.set(key,tile)
      }
      tile.frame=frame;tile.d=d;tile.front=front
      const lodDistance=r.quality>0?274:183
      const margin=tile.detail===undefined?0:tile.detail?16:-8
      tile.detail=d<lodDistance+margin
      if(!(tile.detail?tile.high:tile.low)){
        todo.push(tile)
      }
    }
    todo.sort((a,b)=>a.d-.35*a.front-b.d+.35*b.front)
    const start=performance.now()
    for(const tile of todo){
      if(tile.d>172&&performance.now()-start>(force?110:4.8))break
      const geom=this.make(tile.i,tile.j,tile.detail)
      if(tile.detail)tile.high=geom
      else tile.low=geom
    }
    for(const [k,t] of this.chunks){
      if(t.frame!==frame){
        if(frame-t.frame>100||Math.hypot(t.cx-x,t.cz-z)>1200){
          r.dispose(t.low);r.dispose(t.high);this.chunks.delete(k)
        }
        continue
      }
      if(t.d>405&&t.high&&t.low){r.dispose(t.high);t.high=null}
      if(t.front>-90||t.d<122)r.push(t.detail?(t.high||t.low):(t.low||t.high),undefined,t.d<174)
    }
  }
  waterShow(player,time) {
    if(distance(player,this.fountain)>600)return
    for(let i=-12;i<=12;i++){
      const x=this.fountain.x+i*2.14,z=this.fountain.z-i*.95
      const s=Math.max(.18,(1.16+.67*Math.cos(time*1.77+i*.92))*(1+Math.exp(-i*i/8)*2.45))
      this.r.push(this.jet,pose(x,this.w.height(x,z),z,0,0,Math.sin(time+i)*.055,s),false)
    }
  }
}
