import {Mesh,tint} from './mesh.js'
import {building} from './architecture.js'
import {buildGwangdeok} from './gwangdeok.js'
import {buildDaeri} from './daeri.js'
import {buildForecourt,marketGrounds,marketSign,buildMarketSign} from './parking.js'
import {buildPractice} from './practice-scenery.js'
import {nearCourse} from './practice.js'
import {buildStones,buildTrailEdge,stones} from './hanyang-path.js'
import {onField} from './airfield.js'
import {onPark} from './stunt-park.js'
import {onFair} from './fair.js'
import {nearDragon} from './dragon.js'
import {distance,len,rng,pick,inRing,pose,closestSegment} from './math.js'

const greens=['#61913e','#739941','#487b39','#6d9939','#7d9f46','#577e34','#468063','#65944b']
const TAU=Math.PI*2
function crown(m,x,y,z,rx,ry,rz,col,rnd,sides=6) {
  const top=[x+.11*rx,y+ry,z],bottom=[x,y-ry,z-.12*rz]
  const a=[],b=[]
  for(let i=0;i<sides;i++){
    const angle=TAU*i/sides,f=.8+.3*rnd(),g=.86+.18*rnd()
    a.push([x+Math.cos(angle)*rx*f,y-(.14+rnd()*.33)*ry,z+Math.sin(angle)*rz*f])
    b.push([x+Math.cos(angle+.41)*rx*g*.83,y+(.34+rnd()*.35)*ry,z+Math.sin(angle+.41)*rz*g*.83])
  }
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides
    m.tri(top,b[j],b[i],tint(col,1.02+rnd()*.19),15)
    m.tri(a[i],b[i],a[j],tint(col,.9+rnd()*.17),15)
    m.tri(a[j],b[i],b[j],tint(col,.97+rnd()*.12),15)
    m.tri(bottom,a[i],a[j],tint(col,.73+rnd()*.14),15)
  }
}
function tree(m,x,y,z,h,rnd,close,road=false) {
  const green=pick(greens,rnd)
  const r=h*(.225+rnd()*.09)
  if(close){
    const trunk=rnd()<.45?'#6b5847':'#7f715e'
    m.box(x,y+h*.29-.08,z,h*.045,h*.61,h*.046,trunk)
    if(road){
      m.box(x,y+.035,z,1.04,.08,1.04,'#726957')
      m.box(x,y+.09,z,.8,.04,.8,'#4f543c')
    }
    for(let i=0;i<4;i++){
      const t=i*1.57+rnd()*.72
      const ax=x+Math.sin(t)*r*.64,az=z+Math.cos(t)*r*.64,ay=y+h*(.54+rnd()*.2)
      m.beam([x,y+h*.33,z],[ax,ay,az],h*.012,trunk)
      crown(m,ax,ay,az,r*.67,h*.185,r*.67,tint(green,.9+rnd()*.22),rnd,5)
    }
  }
  crown(m,x,y+h*.783,z,r*.91,h*.277,r*.95,green,rnd,close?7:5)
}

function lamp(m,x,y,z,rx,rz,height=8.4) {
  const col='#7e8a8e',stem=[x,y+height-.59,z],arm=[x+rx*1.3,y+height,z+rz*1.3]
  m.box(x,y+height/2-.34,z,.12,height+.54,.12,col,6)
  m.box(x,y+.49,z,.23,1.04,.23,'#566269')
  m.beam(stem,arm,.066,col,6)
  m.obox(arm[0]+rx*.37,arm[1],arm[2]+rz*.37,.93,.14,.37,rx,rz,'#5b656a',6,true)
  m.obox(arm[0]+rx*.37,arm[1]-.08,arm[2]+rz*.37,.74,.055,.32,rx,rz,'#fff5cb',5,true)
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

function street(m,sign,w,s,bounds,rnd) {
  const inside=(x,z)=>x>=bounds.x0&&x<bounds.x1&&z>=bounds.z0&&z<bounds.z1
  if(s.kind<2||s.tunnel||s.circle||w.viaducts.has(s.index))return
  if(s.bridge){
    if(!inside(s.ax,s.az))return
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
      if(onField(x,z,3)||onPark(x,z,4)||onFair(x,z,5)||nearDragon(x,z,3)||nearCourse(x,z)&&w.practiceAt(x,z,10,null))continue
      if(w.props.at(x,z).some(o=>o.type==='junction'?distance(o,{x,z})<(o.rad||3)+4:(o.type==='stop'||o.type==='signal'||o.type==='cross')&&distance(o,{x,z})<6.2))continue
      const nearby=w.nearest(x,z,13,r=>r.index!==s.index&&r.kind>=1)
      if(nearby&&nearby.d<nearby.s.width/2+.55)continue
      if(w.hitBuilding(x,z,.65))continue
      const h=w.height(x,z),idx=Math.round((s.start+d)/gap)
      if(s.kind===2&&rnd()<.6)continue
      if(s.kind>=3&&idx%4===1)lamp(m,x,h,z,-rx,-rz)
      else if(s.kind>=3)tree(m,x,h,z,5.7+rnd()*2.3,rnd,true,true)
      else tree(m,x,h,z,4+rnd()*2.1,rnd,true)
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

function vegetation(m,w,box,rnd,detail) {
  const points=detail?79:25
  for(let i=0;i<points;i++){
    const x=box.x0+rnd()*CHUNK,z=box.z0+rnd()*CHUNK,y=w.height(x,z)
    if(marketGrounds(x,z)||onField(x,z,4)||onPark(x,z,4)||onFair(x,z,5)||nearDragon(x,z,3)||Math.abs(x+182)<7&&Math.abs(z-676)<10)continue
    if(nearCourse(x,z)&&(w.isPracticePavement(x,z)||w.practiceAt(x,z,12,null)))continue
    if((x>1116&&x<1143&&z>233&&z<353)||(x>-182&&x<-137&&z>601&&z<657)||
      (x>-806&&x<-666&&z>731&&z<783)||(x>574&&x<598&&z>-494&&z<-467)||
      (x>-60&&x<-26&&z>750&&z<783))continue
    const area=w.plots.at(x,z).find(p=>inRing(p.ring,x,z))
    const forest=area?.type==='forest'||area?.type==='brush'||(!area&&y>113)
    const park=area?.type==='park'||area?.type==='grass'
    if(!forest&&!park&&rnd()>.12)continue
    if(area&&!forest&&!park)continue
    if(!w.inside(x,z)||w.hitBuilding(x,z,2.1))continue
    const nearby=w.nearest(x,z,17)
    if(nearby&&nearby.d<nearby.s.width*.5+3.35||w.wet(x,z))continue
    if(w.tracks.at(x,z).some(s=>s.x0-2<x&&s.x1+2>x&&s.z0-2<z&&s.z1+2>z))continue
    if(!forest&&rnd()<.27)crown(m,x,y+.66,z,1.14,.76,1.2,pick(greens,rnd),rnd,5)
    else tree(m,x,y,z,forest?7.5+rnd()*6:4+rnd()*4,rnd,detail)
  }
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
      crown(m,a,w.height(a,z)+.52,z,.95,.54,.71,pick(greens,rnd),rnd,6)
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
    const m=new Mesh(),w=this.w,x0=i*CHUNK,z0=j*CHUNK,x1=x0+CHUNK,z1=z0+CHUNK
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
      if(inside({x:1130,z:298}))buildGwangdeok(m,w,sign)
      if(inside({x:-758,z:754}))buildDaeri(m,w,sign)
      if(inside(marketSign))buildMarketSign(m,w,sign)
      if(inside({x:-160,z:619}))buildForecourt(m,w)
      if(inside({x:-43,z:775}))ssangchungRoad(m,w,rnd)
      for(const p of w.props.near(x,z,CHUNK*.5)){
        if(!inside(p))continue
        if(p.type==='stop')stop(m,sign,w,p)
        else if(p.type==='signal')signal(m,sign,w,p)
      }
      for(const s of w.roads.near(x,z,CHUNK*.5+13))street(m,sign,w,s,box,rnd)
    }
    vegetation(m,w,box,rnd,detail)
    const tile=this.r.upload(m)
    tile.district={x,z,radius:CHUNK*.5+18}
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
      tile.detail=d<(r.quality>0?274:183)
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
