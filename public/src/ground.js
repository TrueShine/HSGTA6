import {paintParking} from './parking.js'
import {paintDaeri} from './daeri.js'
import {Mesh} from './mesh.js'
import {clamp, distance, rng} from './math.js'

const colors={
  forest:'#48795a',brush:'#7a995c',grass:'#93af66',park:'#89b05c',works:'#aaa99d',
  urban:'#b8b7ab',campus:'#c8c1ad',farm:'#b2b36b',lot:'#888d90',pitch:'#66a16e',lake:'#3897b1'
}
const PAD=2, TILE=128

function line(g,pts) {
  g.beginPath();g.moveTo(pts[0],pts[1])
  for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1])
}
function stroke(g,color,w){
  g.lineWidth=w;g.strokeStyle=color;g.stroke()
}
function pathFor(pts) {
  const p=new Path2D()
  p.moveTo(pts[0],pts[1])
  for(let i=2;i<pts.length;i+=2)p.lineTo(pts[i],pts[i+1])
  return p
}

function drawRoadSet(g,items,pass) {
  for(const r of items) {
    const w=r.width,k=r.kind
    if(!pass&&k<1)continue
    if(!r.form)r.form=pathFor(r.path)
    g.lineWidth=w
    if(pass===0){
      g.lineWidth=w+(k>=3?5.4:k===2?2.35:.7)
      g.strokeStyle=k>=3?'#93938e':'#b6b39e'
      g.stroke(r.form)
      if(k>=2){
        g.lineWidth-=.48;g.strokeStyle=k>=3?'#c9c6b9':'#c4bdae';g.stroke(r.form)
        if(k>=3){
          g.lineWidth=w+2.45;g.strokeStyle='#aeaead';g.stroke(r.form)
          g.lineWidth-=.23;g.strokeStyle='#d2cec1';g.stroke(r.form)
          g.lineWidth=w+.53;g.strokeStyle='#a5a6a1';g.stroke(r.form)
        }
      }
    } else {
      g.strokeStyle=r.name==='광덕로'?gwangAsphalt:r.name==='쌍충로'?gateAsphalt:
        k===0?'#bb9676':k===1?'#848587':k===2?'#717578':'#545a61'
      g.stroke(r.form)
    }
  }
}

function stripe(g,x,z,length,width,color,dash=0){
  g.fillStyle=color
  if(!dash){g.fillRect(x,z-width*.5,length,width);return}
  const end=x+length
  for(let i=x;i<end;i+=dash*2)g.fillRect(i,z-width*.5,Math.min(dash,end-i),width)
}

function paintSegment(g,s,full) {
  if(s.kind<2||s.d<.3||s.circle)return
  const w=s.width,d=s.d
  const skipA=s.a.all.length>2&&s.a.all.filter(e=>e.kind>=2).length>=3
  const skipB=s.b.all.length>2&&s.b.all.filter(e=>e.kind>=2).length>=3
  const from=skipA?Math.min(d*.47,(s.a.rad||3)+1):0
  const to=d-(skipB?Math.min(d*.47,(s.b.rad||3)+1):0)
  if(to-from<.35)return
  const l=to-from
  g.save();g.translate(s.ax,s.az);g.rotate(Math.atan2(s.dz,s.dx))
  if(s.kind>=3||s.width>6) {
    for(let side=-1;side<=1;side+=2){
      const edge=side*(w*.5-.17)
      if(s.name==='쌍충로')stripe(g,from,edge,l,.105,'#dfdfd5',2.0)
      else stripe(g,from,edge,l,.15,s.kind===5?'#e0e1d6':'#f2dd82')
      if(full&&s.kind>=3) {
        stripe(g,from,edge+side*.39,l,.10,'#73767a')
        stripe(g,from,edge+side*.57,l,.18,'#deddd4')
        for(let x=from;x<to;x+=1.55)stripe(g,x,edge+side*1.53,.035,2,'#a7a59e')
        if(s.kind<5)stripe(g,from,edge+side*2.15,l,.23,'#ddc071')
        // Flush storm drains with individual slats in the kerb.
        for(let a=from+3.2;a<to-.85;a+=22){
          stripe(g,a,edge+side*.34,.75,.32,'#555c5e')
          for(let j=0;j<8;j++)stripe(g,a+.044+j*.087,edge+side*.34,.034,.247,'#303734')
        }
      }
    }
    if(!s.one) {
      if(s.lanes>=4){
        stripe(g,from,-.16,l,.14,'#ffc242');stripe(g,from,.16,l,.14,'#ffc242')
      }else stripe(g,from,0,l,.15,'#ffce60')
    }
    for(let j=1;j<s.lanes;j++){
      if(!s.one&&j===s.lanes/2)continue
      const z=(j/s.lanes-.5)*w
      const start=from-((s.start+from)%8)
      for(let x=start;x<to;x+=8){
        const a=Math.max(x,from),b=Math.min(to,x+4)
        if(b>a)stripe(g,a,z,b-a,.155,'#f6f5e9')
      }
    }
    if(full&&s.kind>=3&&s.lanes>1&&l>24){
      for(let j=0;j<s.lanes;j++) {
        const z=((j+.5)/s.lanes-.5)*w,dir=s.one||z>0?1:-1
        if(!((dir===1&&skipB)||(dir===-1&&skipA)||l>55))continue
        g.save();g.translate(dir===1?to-14:from+14,z);g.scale(dir,dir)
        g.fillStyle='#efefe5';g.fillRect(-2,-.12,3.45,.24)
        g.beginPath();g.moveTo(.4,-.61);g.lineTo(2.6,0);g.lineTo(.4,.61);g.lineTo(1,0);g.fill()
        g.restore()
      }
    }
  }
  g.restore()
}

function paintCrossing(g,x,z,s) {
  const width=s.width-.4
  g.save();g.translate(x,z);g.rotate(Math.atan2(s.dz,s.dx))
  g.fillStyle='#f0f0e7'
  const count=Math.floor(width/.87)
  for(let i=0;i<count;i++)g.fillRect(-1.86,(i-count/2)*.87+.11,3.72,.51)
  g.fillRect(-3.75,.07,.28,width*.5-.1)
  if(!s.one)g.fillRect(3.45,-width*.5,.28,width*.5-.1)
  g.restore()
}

const gwangAsphalt='#898987',gateAsphalt='#908e88'
const marking='#e5e4d9',yellow='#e6b751'

// These two blocks use the same world-space coordinates in the close overlay
// and in terrain tiles. Only sub-metre wear and pavement joints vary by LOD.
function pavers(g,left,top,right,bottom,detail){
  const w=right-left,h=bottom-top
  if(w<=0||h<=0)return
  g.fillStyle='#c2bfb2';g.fillRect(left,top,w,h)
  if(!detail)return
  g.save();g.beginPath();g.rect(left,top,w,h);g.clip()
  const cell=.49
  g.beginPath()
  for(let x=Math.ceil(left/cell)*cell;x<right;x+=cell){g.moveTo(x,top);g.lineTo(x,bottom)}
  for(let z=Math.ceil(top/cell)*cell;z<bottom;z+=cell){g.moveTo(left,z);g.lineTo(right,z)}
  stroke(g,'#a6a498',.025);g.restore()
}
function manhole(g,x,z,detail){
  g.beginPath();g.arc(x,z,.344,0,Math.PI*2);g.fillStyle='#716f67';g.fill()
  if(!detail)return
  g.beginPath();g.arc(x,z,.29,0,Math.PI*2);stroke(g,'#959188',.026)
  g.save();g.translate(x,z);g.rotate(.53);g.strokeStyle='#555853';g.lineWidth=.021
  g.beginPath()
  for(let i=-3;i<=3;i++){
    const a=i*.067,b=Math.sqrt(.25*.25-a*a)
    g.moveTo(-b,a);g.lineTo(b,a);g.moveTo(a,-b);g.lineTo(a,b)
  }
  g.stroke();g.restore()
}
function wornSurface(g,left,top,right,bottom,seed){
  const random=rng(seed),w=right-left,h=bottom-top
  g.save();g.beginPath();g.rect(left,top,w,h);g.clip()
  for(let i=0;i<Math.ceil(w*h*.31);i++){
    const x=left+random()*w,z=top+random()*h,size=.025+random()*.105
    g.fillStyle=i%2?'#90908a':'#82827d';g.fillRect(x,z,size,size*.56)
  }
  for(let i=0;i<Math.ceil(w*h/46);i++){
    let x=left+random()*w,z=top+random()*h
    const angle=random()*Math.PI,dx=Math.cos(angle),dz=Math.sin(angle)
    g.beginPath();g.moveTo(x,z)
    for(let j=0;j<5;j++){
      const step=.15+random()*.47
      x+=dx*step+(random()-.5)*.20;z+=dz*step+(random()-.5)*.20;g.lineTo(x,z)
      if(j===2&&i%3===0){g.lineTo(x+dz*.32,z-dx*.41);g.moveTo(x,z)}
    }
    stroke(g,i%3?'#777872':'#72736f',i%3?.025:.044)
  }
  g.restore()
}
function guidanceBlocks(g,x,z,w,h,detail){
  g.fillStyle='#d9b75b';g.fillRect(x,z,w,h)
  if(!detail)return
  g.fillStyle='#e6c56f'
  if(h>w){
    for(let a=x+.065;a<x+w;a+=.095)g.fillRect(a,z+.03,.024,h-.06)
  }else{
    for(let b=z+.05;b<z+h;b+=.085)g.fillRect(x+.03,b,w-.06,.024)
  }
}
function warningPad(g,x,z,w,h,detail){
  g.fillStyle='#ddb957';g.fillRect(x,z,w,h)
  if(!detail)return
  g.fillStyle='#f1ce70'
  for(let a=x+.08;a<x+w;a+=.11)for(let b=z+.08;b<z+h;b+=.11)g.fillRect(a-.024,b-.025,.047,.05)
}
function gwangdeokRoad(g,detail){
  // +x is east. The main road runs slightly west of true north.
  g.save();g.translate(1130.60,338.30);g.transform(1,0,-.0061,1,0,0)
  const edge=6.90,top=-105,bottom=20
  // Painting the setting-out area also removes default short approaches and
  // incorrect crossing marks at the side street. Its asphalt matches both ends.
  g.fillStyle=gwangAsphalt;g.fillRect(-edge,top,edge*2,bottom-top)
  if(detail)wornSurface(g,-edge,top,edge,bottom,736342)
  for(const [a,b] of [[top,-10.75],[6.2,bottom]]){
    g.fillStyle=yellow
    for(const x of [-.20,.08])g.fillRect(x,a,.12,b-a)
    g.fillStyle=marking
    for(const x of [-3.46,3.46])for(let z=Math.floor(a/8)*8;z<b;z+=8){
      const l=Math.max(z,a),r=Math.min(z+3.6,b)
      if(r>l)g.fillRect(x-.075,l,.15,r-l)
    }
  }
  // The four traffic lanes cross a 4.25 m deep zebra, north of the side street.
  const n=15,pitch=13.80/n
  g.fillStyle=marking
  for(let i=0;i<n;i++)g.fillRect(-edge+(i+.5)*pitch-.255,-8.425,.51,4.25)
  g.fillRect(-edge+.13,-10.51,edge-.20,.35)
  g.fillRect(.08,5.55,edge-.21,.35)
  manhole(g,3.07,9.10,detail);manhole(g,-4.91,-36.50,detail)
  for(const side of [-1,1]){
    const intervals=side<0?[[top,-91.8],[-87.9,-33.15],[-29.1,-3.5],[3.5,bottom]]:
      [[top,-3.5],[3.5,bottom]]
    for(const [a,b] of intervals){
      const curb=side<0?-edge-.21:edge,left=side<0?-edge-2.37:edge+.21,right=side<0?-edge-.21:edge+2.37
      pavers(g,left,a,right,b,detail)
      g.fillStyle='#b4b2a8';g.fillRect(curb,a,.21,b-a)
      g.fillStyle='#d9d5c7';g.fillRect(curb+.025,a,.10,b-a)
      g.fillStyle='#e5c473';g.fillRect(side<0?-edge+.11:edge-.22,a,.105,b-a)
      const tactile=side<0?right-.80:left+.48
      guidanceBlocks(g,tactile,a,.31,b-a,detail)
    }
    // Detectable warning squares at each end of the zebra.
    warningPad(g,side<0?-edge-.84:edge+.21,-7.98,.64,3.43,detail)
  }
  g.restore()
}
function hanyangRoad(g,detail){
  g.save();g.translate(-43.4,775.4);g.transform(1,.0089,0,1,0,0)
  const left=-34,right=34,edge=3.40
  g.fillStyle=gateAsphalt;g.fillRect(left,-edge,right-left,edge*2)
  if(detail)wornSurface(g,left,-edge,right,edge,42454)
  stripe(g,left,0,right-left,.13,yellow)
  for(const z of [-edge+.15,edge-.15]){
    for(let i=-36;i<right;i+=4.5){
      const a=Math.max(i,left),b=Math.min(i+2.10,right)
      if(b>a)stripe(g,a,z,b-a,.105,marking)
    }
  }
  for(const [px,pz,dir] of [[-16,1.65,1],[16,-1.65,-1]]){
    g.save();g.translate(px,pz);g.scale(dir,dir);g.fillStyle=marking
    g.fillRect(-1.95,-.105,2.87,.21)
    g.beginPath();g.moveTo(.57,-.45);g.lineTo(2.04,0);g.lineTo(.57,.45);g.lineTo(.81,0);g.fill();g.restore()
  }
  manhole(g,5.8,1.75,detail);manhole(g,-19.75,-.85,detail)
  g.restore()
  // Keep the apron aligned with the actual gate in the world, and reapply its
  // crossing after the mapped north-south service road has been painted.
  const leftEdge=-49.15,rightEdge=-36.30
  for(const [a,b] of [[-62.4,leftEdge],[rightEdge,-21.0]]){
    pavers(g,a,767.0,b,771.98,detail)
    for(const z of [767.69,767.94])stripe(g,a,z,b-a,.09,'#eee9d9')
  }
  g.fillStyle='#9d9c96';g.fillRect(leftEdge,766.7,rightEdge-leftEdge,5.35)
  g.fillStyle=marking
  for(let i=0;i<10;i++)g.fillRect(-49.0+i*1.31,769.02,.87,2.94)
  for(const [edge,dir] of [[leftEdge,-1],[rightEdge,1]]){
    g.beginPath();g.moveTo(edge+dir*10.8,769.20);g.lineTo(edge+dir*2.05,769.20)
    g.quadraticCurveTo(edge+dir*.91,769.20,edge+dir*.69,770.28)
    g.lineTo(edge+dir*.47,771.18);stroke(g,'#d5b358',.31)
    warningPad(g,edge+(dir<0?-.47:0),769.05,.47,2.80,detail)
  }
}
function observedRoads(g,x,z,r,detail){
  paintDaeri(g,x,z,r,detail)
  if(Math.abs(x-1130.6)<r+12&&Math.abs(z-295.8)<r+63)gwangdeokRoad(g,detail)
  if(Math.abs(x+43.4)<r+35&&Math.abs(z-771.5)<r+10)hanyangRoad(g,detail)
}

function roadArt(g,world,x,z,r,detail){
  if(detail)paintParking(g,x,z,r)
  const segments=world.roads.near(x,z,r+21).flatMap(s=>world.viaducts?.groundSections.get(s)??s)
  const items=[...new Map(segments.map(s=>[s.path,s])).values()].sort((a,b)=>a.kind-b.kind)
  g.lineCap='round';g.lineJoin='round'
  const tracks=world.tracks.near(x,z,r+3)
  for(const s of tracks) {
    g.save();g.translate(s.ax,s.az);g.rotate(Math.atan2(s.dz,s.dx))
    stripe(g,0,0,s.d,3.6,s.disused?'#82845b':'#786e5e')
    if(detail)stripe(g,0,0,s.d,2.7,'#574636',.39)
    for(const off of [-.72,.72])stripe(g,0,off,s.d,.16,s.disused?'#845f42':'#c4c2b5')
    g.restore()
  }
  drawRoadSet(g,items,0)
  drawRoadSet(g,items,1)
  for(const s of segments)paintSegment(g,s,detail)
  if(!detail){observedRoads(g,x,z,r,false);return}
  const near=world.props.near(x,z,r+28)
  for(const p of near) {
    if(p.type==='cross')paintCrossing(g,p.x,p.z,p.s)
    if(p.type==='junction'&&p.large){
      for(const s of p.all){
        if(s.kind<3||s.d<10||s.one)continue
        const d=(p.rad+4)*(s.a===p?1:-1)
        const px=p.x+s.dx*d,pz=p.z+s.dz*d
        if(!near.some(q=>q.type==='cross'&&Math.hypot(px-q.x,pz-q.z)<9))paintCrossing(g,px,pz,s)
      }
    }
    if(p.type==='stop') {
      const s=p.s
      if(s.width<6)continue
      g.save();g.translate(p.x,p.z)
      g.rotate(Math.atan2(s.dz,s.dx)+(p.side<0?Math.PI:0))
      g.lineWidth=.11;g.strokeStyle='#f1c45d'
      g.strokeRect(-6.6,-4.4,13.2,2.6)
      g.rotate(-Math.PI/2)
      g.fillStyle='#efefdd';g.font='900 1.4px sans-serif';g.textAlign='center'
      g.fillText('버',3.06,.9);g.fillText('스',3.06,-.87)
      g.restore()
    }
  }
  observedRoads(g,x,z,r,true)
}

function paint(g,world,bounds,x0,z0,size,pixels,detail) {
  const k=pixels/size,r=size/2,x=x0+r,z=z0+r
  g.setTransform(k,0,0,k,-x0*k,-z0*k)
  g.save();g.clip(bounds)
  const random=rng((x0*771+z0*149)|0)
  g.fillStyle='#89a65f';g.fillRect(x0,z0,size,size)
  const step=size>800?92:32
  for(let px=Math.floor(x0/step)*step;px<x0+size;px+=step)
    for(let pz=Math.floor(z0/step)*step;pz<z0+size;pz+=step){
      const y=world.height(px+step*.5,pz+step*.5)
      g.fillStyle=y>175?'#527b50':y>126?'#66884b':y>91?'#829b51':'#a1af65'
      g.fillRect(px,pz,step+.45,step+.45)
    }
  const land=world.plots.near(x,z,r)
  const order=['forest','brush','farm','urban','works','campus','grass','park','pitch','lot','lake']
  land.sort((a,b)=>order.indexOf(a.type)-order.indexOf(b.type))
  for(const plot of land){
    const p=plot.path||(plot.path=pathFor(plot.ring))
    g.fillStyle=colors[plot.type];g.fill(p)
    if(plot.type==='farm'&&detail){
      g.save();g.clip(p)
      const offset=Math.max(plot.x0,x0)
      for(let i=offset;i<Math.min(x0+size,plot.x1);i+=7){
        g.fillStyle=random()>.5?'#939f58':'#bbbe72'
        g.fillRect(i,z0,.52,size)
      }
      g.restore()
    }
  }
  for(const s of world.water.near(x,z,r+32)){
    g.lineCap='round'
    g.beginPath();g.moveTo(s.ax,s.az);g.lineTo(s.bx,s.bz)
    stroke(g,'#3a98ae',s.width)
  }
  // Draw lightweight foundations first so roads remain continuous at map inaccuracies.
  if(detail)for(const b of world.homes.near(x,z,r+4)){
    line(g,b.ring);g.closePath();stroke(g,b.type==='house'?'#bab2a0':'#b6b1a7',4)
    g.fillStyle='#9f9c92';g.fill()
  }
  roadArt(g,world,x,z,r,detail)
  g.restore()
}

function makeTerrain(world,x0,z0,span,steps,far=false) {
  const mesh=new Mesh(steps*steps*6)
  const stride=span/steps
  let previous
  for(let j=0;j<=steps;j++){
    const row=[]
    for(let i=0;i<=steps;i++){
      const x=x0+i*stride,z=z0+j*stride
      row.push([x,world.height(x,z)-(far?2:0),z])
      if(i&&j){
        const a=previous[i-1],b=previous[i],c=row[i],d=row[i-1]
        mesh.tri(a,d,c,0xffffff,20)
        mesh.tri(a,c,b,0xffffff,20)
      }
    }
    previous=row
  }
  return mesh
}

export class Ground {
  constructor(world,renderer) {
    this.world=world;this.r=renderer
    this.bounds=pathFor(world.boundary)
    this.tiles=new Map()
    const b=world.bounds,span=Math.ceil(Math.max(b.x1-b.x0,b.z1-b.z0)/64)*64+128
    const x0=b.x-span/2,z0=b.z-span/2
    const m=makeTerrain(world,x0,z0,span,Math.ceil(span/48),true)
    this.far=renderer.upload(m)
    this.canvas=document.createElement('canvas')
    this.ink=document.createElement('canvas')
    this.paintTile(this.far,x0,z0,span,3072,0)
    this.frames=0
  }
  paintTile(mesh,x,z,size,px,pad) {
    const canvas=this.canvas
    canvas.width=canvas.height=px
    const g=canvas.getContext('2d',{alpha:true})
    paint(g,this.world,this.bounds,x-pad,z-pad,size+2*pad,px,px>=512&&size<=TILE)
    mesh.tex=this.r.texture(canvas,mesh.tex,px>=512&&size<=TILE)
    mesh.tile=new Float32Array([x-pad,z-pad,1/(size+pad*2),0])
    mesh.px=px
  }
  // A small world-anchored overlay keeps nearby lane lines legible without
  // raising the resolution of every terrain tile in the district.
  closeRoad(x,z) {
    const r=this.r
    if(!r.quality){r.inkTile[2]=0;return}
    const size=40,scale=32
    if(r.inkTile[2]&&Math.hypot(x-this.inkX,z-this.inkZ)<10.5)return
    this.inkX=Math.round(x);this.inkZ=Math.round(z)
    const left=this.inkX-size/2,top=this.inkZ-size/2
    const c=this.ink
    if(c.width!==size*scale)c.width=c.height=size*scale
    const g=c.getContext('2d')
    g.setTransform(scale,0,0,scale,-left*scale,-top*scale)
    g.clearRect(left,top,size,size)
    g.save();g.clip(this.bounds)
    roadArt(g,this.world,this.inkX,this.inkZ,size/2,true)
    g.restore()
    r.roadTexture=r.texture(c,r.roadTexture,true)
    r.inkTile.set([left,top,1/size,0])
  }
  update(player,force=false) {
    const {x,z}=player
    const r=this.r,ix=Math.floor(x/TILE),iz=Math.floor(z/TILE)
    this.closeRoad(x,z)
    const candidates=[]
    this.frames++
    for(let i=ix-4;i<=ix+4;i++)for(let j=iz-4;j<=iz+4;j++){
      const cx=(i+.5)*TILE,cz=(j+.5)*TILE
      const dist=Math.hypot(x-cx,z-cz)
      if(dist>535)continue
      const key=i*32768+j
      const tile=this.tiles.get(key)
      const lod=dist<125?(r.quality===0?768:1536):dist<218?512:192
      if(!tile||tile.px<lod)candidates.push({i,j,key,dist,lod,tile})
      if(tile)tile.used=this.frames
    }
    candidates.sort((a,b)=>a.dist-b.dist)
    let budget=force?12:2
    for(const {i,j,key,dist,lod,tile} of candidates) {
      if(budget--<=0&&dist>78)break
      const t=tile||r.upload(makeTerrain(this.world,i*TILE,j*TILE,TILE,32))
      this.paintTile(t,i*TILE,j*TILE,TILE,lod,PAD)
      t.used=this.frames;t.x=(i+.5)*TILE;t.z=(j+.5)*TILE
      this.tiles.set(key,t)
    }
    for(const [k,t] of this.tiles){
      if(this.frames-t.used>25||distance(t,player)>750){
        r.dispose(t);this.tiles.delete(k)
      } else if(t.px>512&&distance(t,player)>290){
        this.paintTile(t,t.x-TILE/2,t.z-TILE/2,TILE,192,PAD)
      }
    }
  }
  draw(camera){
    for(const t of this.tiles.values()){
      const dx=t.x-camera.eye[0],dz=t.z-camera.eye[2]
      if(dx*camera.fx+dz*camera.fz>=-97)this.r.push(t,undefined,false)
    }
    this.r.push(this.far,undefined,false)
  }
}
