import {isExotic} from './fleet.js'
import {paintMarketMap} from './parking.js'
import {paintCourseMap} from './practice-paint.js'
import {paintFieldMap} from './field-paint.js'
import {jetfield} from './jetfield.js'
import {paintJetfieldMap} from './jetfield-art.js'
import {field} from './airfield.js'
import {park} from './stunt-park.js'
import {paintStuntMap} from './stunt-paint.js'
import {paintFairMap} from './fair-paint.js'
import {fair} from './fair.js'
// Both maps use the same local metric projection as the simulation. The scenery
// is cached separately from route guidance, labels and the moving driver.
const TILE=256, lime='#d6fb55', paper='#f7f4e9';
const font='Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const landColors={
  urban:'#253c4c',lot:'#304655',works:'#354853',farm:'#304641',grass:'#304b45',
  brush:'#294740',forest:'#223f3d',park:'#34554b',pitch:'#436654',campus:'#3a4958',lake:'#286775',
};
const roadColors=['#637985','#7a8f98','#a7b6b6','#d5d2b8','#eee0b1','#fff0c5'];
const symbols={
  fair:'M5 0A5 5 0 1 1-5 0A5 5 0 1 1 5 0M-3 6L0 0L3 6M0 0V-5M-4-2L0 0L4-2M-3 6H3',
  stunt:'M-6 4H0V1L-6 4M-1-1Q3-6 7-2M4-4L7-2L5 0',
  fighter:'M0-6L1-2L5 2V3L1.5 2L2.5 5L0 4L-2.5 5L-1.5 2L-5 3V2L-1-2Z',
  airfield:'M0-5V5M-5 1L0-2L5 1M-2 5L0 4L2 5',
  helipad:'M-3-4V4M3-4V4M-3 0H3',
  targets:'M5 0A5 5 0 1 1-5 0A5 5 0 1 1 5 0M2 0A2 2 0 1 1-2 0A2 2 0 1 1 2 0',
  practice:'M-3 5V-5H4L2-2L4 1H-3M-1-5V1M1-5V1M-3-2H2',
  drift:'M4.2-2.3A4.8 4.8 0 1 0 4 2.7M4.2-5V-2H1.2M1 0A1 1 0 1 1-1 0A1 1 0 1 1 1 0',
  bu5:'M-5 5V-3H0V5M0 5V-5H4V5M-3 0H-1M-3 2H-1M1-2H3M1 1H3',
  bu505:'M-5-1L0-5L5-1M-4-2V4H4V-2M-1 4V1H1V4',
  hanyang:'M-4 5V-3H0V5M0 5V-5H4V5M-5 5H5M-3 0H-1M1-2H3M1 1H3',
  nanum:'M0-5V5M-3.5-1.8H3.5',
  lips105:'M-4 5V-5H4V5M-1.4 5V1H1.4V5M-2-2H-1M1-2H2',
  nonghyup:'M-5-4H-3L-2 2H4L5-2H-2M-1 4H0M3 4H4',
  flyover:'M-5 3V0Q0-5 5 0V3M-3 3V-1M3 3V-1M-5-3H5',
  underpass:'M-5-2H5M-3 2V-2M3 2V-2M0-1V4M-1 2L0 4L1 2',
  ramp:'M-2 5V-5M-4.5-2L-2-5L.5-2M4 5C4 1-2 2-2-2',
  exit:'M-3 5V-5M-3 3C-3 0 4 0 4-4M1-2L4-5L6-2',
  seoyang:'M-5 0Q0-6 5 0M-4 0V2M4 0V2M-5 4Q-2.5 2 0 4T5 4',
  gyori:'M0 5V1Q0-1-4-4M-4-1V-4H-1M0 1Q0-1 4-4M1-4H4V-1',
  gwang:'M-5 5L-2-5M2 5L5-5M0 3L.6 1M1-1L1.6-3',
  post:'M-5-3.5H5V3.5H-5ZM-5-3.5L0 .5L5-3.5',
  office:'M-5-2L0-5L5-2ZM-4 4H4M-3-1V3M0-1V3M3-1V3',
  market:'M-5-1L-3.6-4H3.6L5-1ZM-4 0V4H4V0M-1.5 4V1H1.5V4',
  terminal:'M-4-4H4V3H-4ZM-3-2H3V.5H-3ZM-3 3V4.4M3 3V4.4',
  station:'M-3.5-4.5H3.5V2H-3.5ZM-2-2.5H2M-2 4.5L-1 2M2 4.5L1 2',
  hani:'M-5-1L0-3.8L5-1V2L0 4L-5 2ZM-5-1L0 1.2L5-1',
  fountain:'M-5 3.5Q0 6 5 3.5M0 3V-4M-4-1Q-1-2 0 2M4-1Q1-2 0 2',
  lookout:'M-5 4L-1-3L1 0L2.5-2L5 4ZM-1-3L.1-1',
  hospital:'M-1.5-5H1.5V-1.5H5V1.5H1.5V5H-1.5V1.5H-5V-1.5H-1.5Z',
  temple:'M-5-1.5Q-1-1.5 0-4Q1-1.5 5-1.5M-4 .5H4M-3 1V4H3V1',
  lake:'M-5 1Q-2.5-1 0 1T5 1M-5 4Q-2.5 2 0 4T5 4M-2-1L.5-4L3-1',
  east:'M-5 4L-1-3L1 .5L2.8-2L5 4',
};
const iconPaths=new Map();
function feature(coords,close=false){
  const path=new Path2D();let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(let i=0;i<coords.length;i+=2){
    const x=coords[i],z=coords[i+1];if(i)path.lineTo(x,z);else path.moveTo(x,z);
    x0=Math.min(x,x0);z0=Math.min(z,z0);x1=Math.max(x,x1);z1=Math.max(z,z1);
  }
  if(close)path.closePath();return {path,x0,z0,x1,z1};
}
function boxVisible(v,x,z,size,pad=0){return v.x1>=x-pad&&v.x0<=x+size+pad&&v.z1>=z-pad&&v.z0<=z+size+pad;}
function canvasSize(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return null;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const rw=Math.round(w*dpr),rh=Math.round(h*dpr);
  if(canvas.width!==rw||canvas.height!==rh){canvas.width=rw;canvas.height=rh;}
  return {w,h,dpr};
}
function project(x,z,v){
  const dx=(x-v.x)*v.s,dz=(z-v.z)*v.s;
  return [v.cx+v.cos*dx+v.sin*dz,v.cy-v.sin*dx+v.cos*dz];
}
function touches(a,b){
  return a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]
}
// CSS lays out the guide, credit and buttons differently in each orientation.
function overlayBoxes(canvas,selector){
  const controls=canvas.parentElement?.querySelectorAll?.(selector)
  if(!controls?.length)return []
  const frame=canvas.getBoundingClientRect(),boxes=[]
  for(const control of controls){
    const r=control.getBoundingClientRect()
    if(r.width&&r.height&&r.right>frame.left&&r.left<frame.right&&r.bottom>frame.top&&r.top<frame.bottom){
      boxes.push([r.left-frame.left-3,r.top-frame.top-3,r.right-frame.left+3,r.bottom-frame.top+3])
    }
  }
  return boxes
}
function scaleMark(w,h,s,boxes){
  const units=[10,25,50,100,250,500,1000,2000,5000]
  const preferred=units.findIndex(n=>n*s>=Math.min(45,w*.16))
  for(let i=preferred<0?units.length-1:preferred;i>=0;i--){
    const meters=units[i],length=meters*s
    if(length<15||length>w-20)continue
    for(const bottom of [h-9,h-31,h-53]){
      const left=w-12-length,rect=[left-4,bottom-24,w-7,bottom+3]
      if(rect[1]>3&&!boxes.some(b=>touches(rect,b)))return {meters,length,left,bottom,rect}
    }
  }
  return null
}
function label(g,text,x,y,size,color,align='left',weight=650){
  g.font=weight+' '+size+'px '+font;g.textAlign=align;g.textBaseline='middle';
  g.lineWidth=3.5;g.strokeStyle='#102532';g.lineJoin='round';g.strokeText(text,x,y);
  g.fillStyle=color;g.fillText(text,x,y);
}
// Intersect the bearing with the inset map frame. The nose points toward
// the actual off-screen vehicle even when the map rotates with the camera.
function edgePoint(x,y,v){
  const dx=x-v.cx,dy=y-v.cy
  const tx=dx===0?Infinity:((dx>0?v.w-13:13)-v.cx)/dx
  const ty=dy===0?Infinity:((dy>0?v.h-13:13)-v.cy)/dy
  const t=Math.min(tx,ty)
  return [v.cx+dx*t,v.cy+dy*t]
}
export function driverMarkers(online,v,mini=false){
  if(!online?.id)return []
  const positions=new Map(online.dots)
  for(const [id,p] of online.peers)if(p.ready)positions.set(id,p)
  const result=[],tag=online.tag
  const chasing=mini&&tag?.it&&tag.players.some(o=>o.id===online.id)
  for(const [id,p] of positions){
    if(id===online.id)continue
    const [x,y]=project(p.x,p.z,v)
    const rival=chasing&&(id===tag.it||online.id===tag.it&&tag.players.some(o=>o.id===id))
    if(rival&&(x<13||y<13||x>v.w-13||y>v.h-13)){
      const [ex,ey]=edgePoint(x,y,v)
      result.push({id,x:ex,y:ey,name:p.name,edge:Math.atan2(y-v.cy,x-v.cx)})
    }else if(x>=0&&y>=0&&x<=v.w&&y<=v.h)result.push({id,x,y,name:p.name})
  }
  return result
}
function paintDrivers(g,v,online,mini){
  for(const {id,x,y,name,edge} of driverMarkers(online,v,mini)){
    const it=id===online.tag?.it
    g.beginPath()
    if(edge!==undefined){
      g.save();g.translate(x,y);g.rotate(edge)
      g.moveTo(9,0);g.lineTo(-5,-6);g.lineTo(-2,0);g.lineTo(-5,6);g.closePath()
      g.restore()
    }else g.arc(x,y,it?(mini?6:8):(mini?4.7:6),0,Math.PI*2)
    g.fillStyle=it?'#ff4a4a':'#57ebff';g.fill()
    g.strokeStyle='#0d2838';g.lineWidth=2;g.stroke()
    if(!mini&&name)label(g,it?'술래 · '+name:name,x,y-15,13,it?'#ff9084':'#87f3fe','center',800)
  }
}
function playerArrow(g,px,py,angle,size,jet=false){
  g.save();g.translate(px,py);g.rotate(angle);g.scale(size,size);
  g.beginPath();g.moveTo(0,-9)
  if(jet){
    for(const [x,y] of [[1.6,-3],[8,2],[8,3.5],[1.6,2.4],[3.8,7.3],[0,6],[-3.8,7.3],[-1.6,2.4],[-8,3.5],[-8,2],[-1.6,-3]])g.lineTo(x,y)
  }else{g.lineTo(6.6,6.3);g.lineTo(0,3.6);g.lineTo(-6.6,6.3)}
  g.closePath()
  g.shadowColor='#09151c';g.shadowBlur=4;g.lineJoin='round';g.lineWidth=2.5;
  g.strokeStyle='#17272b';g.stroke();g.fillStyle=paper;g.fill();g.restore();
}
export function rareCarMarkers(v,player,small){
  const traffic=player?.traffic
  if(!traffic)return []
  const active=traffic.finds?.active,markers=[],seen=new Set()
  function add(car){
    if(!car||car===player.car||car.done||!isExotic(car.type)||seen.has(car))return
    seen.add(car)
    let [x,y]=project(car.x,car.z,v)
    if(!Number.isFinite(x+y))return
    const dx=x-v.cx,dy=y-v.cy,d=Math.hypot(dx,dy)
    const edge=x<13||y<13||x>v.w-13||y>v.h-13
    if(edge){
      if(!small||car!==active)return
      const edgePos=edgePoint(x,y,v)
      x=edgePos[0];y=edgePos[1]
    }else if(small&&d<17){
      x=v.cx+(d?dx/d:1)*17;y=v.cy+(d?dy/d:0)*17
    }
    markers.push({x,y,edge,angle:Math.atan2(dy,dx),range:Math.round(Math.hypot(car.x-player.x,car.z-player.z)),active:car===active})
  }
  for(const list of [traffic.parked,traffic.near,traffic.cars]){
    if(list)for(const car of list)if(car!==active)add(car)
  }
  add(active)
  return markers
}
function paintRareCars(g,v,markers,small,compassX,compassY){
  for(const m of markers){
    g.save();g.translate(m.x,m.y)
    if(m.edge){
      g.save();g.rotate(m.angle);g.beginPath();g.moveTo(12,0);g.lineTo(6,-4);g.lineTo(6,4);g.closePath()
      g.lineWidth=2;g.strokeStyle='#30291b';g.stroke();g.fillStyle='#ffd16a';g.fill();g.restore()
    }
    g.beginPath();g.arc(0,0,m.active?7.5:6.5,0,Math.PI*2)
    g.fillStyle='#ffd16a';g.fill();g.lineWidth=1.6;g.strokeStyle='#352d1e';g.stroke()
    g.fillStyle='#342e24';g.beginPath();g.moveTo(-5,1);g.lineTo(-4,-1)
    g.lineTo(-2,-3);g.lineTo(2,-3);g.lineTo(4,-.8);g.lineTo(5,0);g.lineTo(5,2);g.lineTo(-5,2);g.fill()
    for(const x of [-3,3]){g.beginPath();g.arc(x,2,1.4,0,Math.PI*2);g.fill()}
    g.restore()
    if(small&&m.active&&m.edge&&v.w>=130&&v.h>=80){
      const lx=clamp(m.x,28,v.w-28),ly=m.y<v.h*.5?m.y+15:m.y-15
      if(Math.hypot(lx-compassX,ly-compassY)>31&&Math.hypot(lx-v.cx,ly-v.cy)>28)
        label(g,m.range>=1000?(m.range/1000).toFixed(1)+' km':m.range+' m',lx,ly,9,paper,'center')
    }
  }
}
function poi(g,p,x,y,selected,small){
  const r=small?6.7:9.1;g.save();g.translate(x,y);
  g.fillStyle=selected?lime:'#23343a';g.strokeStyle=selected?'#27392c':'#a3c5bd';g.lineWidth=1.25;
  g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();g.stroke();
  if(!iconPaths.has(p.id))iconPaths.set(p.id,new Path2D(symbols[p.id]||'M0-4V4M-4 0H4'));
  g.scale(small?.81:1.02,small?.81:1.02);
  g.strokeStyle=selected?'#1e342d':'#e0e8d9';g.lineWidth=1.25;g.lineJoin='round';g.lineCap='round';
  g.stroke(iconPaths.get(p.id));g.restore();
}

// Label a whole estate once. Use the centre of its towers, not individual units.
export function estateLabels(buildings){
  const groups=new Map()
  for(const b of buildings){
    if(!b.complex)continue
    const q=groups.get(b.complex)||{name:b.complex,x:0,z:0,count:0}
    q.x+=b.x;q.z+=b.z;q.count++;groups.set(b.complex,q)
  }
  return [...groups.values()].sort((a,b)=>b.count-a.count).map(p=>({...p,x:p.x/p.count,z:p.z/p.count}))
}

export class Maps {
  constructor(world,journey,miniCanvas,fullCanvas,onPick,invalid=()=>{}){
    this.online=null
    this.invalid=invalid;this.starting=false
    this.w=world;this.j=journey;this.small=miniCanvas;this.full=fullCanvas;this.onPick=onPick;
    this.miniCtx=miniCanvas.getContext('2d');this.fullCtx=fullCanvas.getContext('2d');
    const data=world.data;
    this.border=feature(world.boundary,true);
    this.land=data.land.map(([type,p])=>({...feature(p,true),type}));
    this.roads=world.streets.map(({path,kind,width})=>({...feature(path),kind,width})).sort((a,b)=>a.kind-b.kind);
    this.buildings=data.buildings.map(b=>feature(b[6],true));
    this.estates=estateLabels(world.buildings||[])
    this.rivers=data.rivers.map(([,width,p])=>({...feature(p),width}));
    this.rail=data.rail.filter(([tunnel])=>!tunnel).map(([,p])=>feature(p));
    this.tiles=new Map();this.tileRatio=Math.min(2,window.devicePixelRatio||1);
    this.player=null;this.selected=null;this.focus={x:world.bounds.x,z:world.bounds.z};this.scale=0;this.hit=[];
    this.lastMini=-1e5;this.pointers=new Map();this.dragged=false;this.frame=0;
    this.relief=this.shade();this.events();
  }
  shade(){
    const b=this.border,c=document.createElement('canvas');c.width=256;
    c.height=Math.max(1,Math.round(256*(b.z1-b.z0)/(b.x1-b.x0)));
    const g=c.getContext('2d'),img=g.createImageData(c.width,c.height),arr=img.data;
    const dx=(b.x1-b.x0)/c.width,dz=(b.z1-b.z0)/c.height;
    for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
      const x=b.x0+i*dx,z=b.z0+j*dz,h=this.w.height(x,z);
      const slope=clamp((this.w.height(x-dx*.6,z-dz*.6)-h)*.30,-14,16);
      const m=clamp((h-85)/250,0,1),n=(j*c.width+i)*4;
      arr[n]=34-8*m+slope;arr[n+1]=53+4*m+slope;arr[n+2]=65-12*m+slope;arr[n+3]=255;
    }
    g.putImageData(img,0,0);return c;
  }
  tile(zoom,ix,iz){
    const key=zoom+'/'+ix+'/'+iz,old=this.tiles.get(key);
    if(old){this.tiles.delete(key);this.tiles.set(key,old);return old;}
    const scale=2**zoom,size=TILE/scale,x=ix*size,z=iz*size,ratio=this.tileRatio;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=Math.round(TILE*ratio);
    const g=canvas.getContext('2d',{alpha:false});
    g.fillStyle='#11222f';g.fillRect(0,0,canvas.width,canvas.height);
    g.setTransform(scale*ratio,0,0,scale*ratio,-x*scale*ratio,-z*scale*ratio);
    const b=this.border;
    if(boxVisible(b,x,z,size)){
      g.save();g.clip(b.path);
      g.drawImage(this.relief,b.x0,b.z0,b.x1-b.x0,b.z1-b.z0);
      for(const v of this.land)if(boxVisible(v,x,z,size)){
        g.fillStyle=landColors[v.type]||'#39463f';g.globalAlpha=v.type==='forest'?.48:v.type==='brush'?.65:.95;g.fill(v.path);
      }
      g.globalAlpha=1;
      paintMarketMap(g,x,z,size,scale)
      if(scale>=.125){
        g.fillStyle='#425a69';
        for(const v of this.buildings)if(boxVisible(v,x,z,size))g.fill(v.path);
      }
      g.lineJoin='round';g.lineCap='round';
      for(const v of this.rivers)if(boxVisible(v,x,z,size,v.width)){
        g.strokeStyle='#46a5ac';g.lineWidth=Math.max(v.width,1.55/scale);g.stroke(v.path);
      }
      const local=this.roads.filter(v=>boxVisible(v,x,z,size,40) && (v.kind>0||scale>=.25));
      for(const margin of [true,false]){
        for(const v of local){
          const min=[.59,.78,1.04,1.58,2.02,2.36][v.kind]||.9;
          const width=Math.max(min,v.width*scale*(v.kind<2?.62:.77));
          g.lineWidth=(width+(margin?(scale<.12?.55:1.45):0))/scale;
          g.strokeStyle=margin?'#213642':roadColors[v.kind]||'#a5a59c';g.stroke(v.path);
        }
      }
      paintCourseMap(g,x,z,size,scale)
      paintFieldMap(g,x,z,size,scale)
      paintJetfieldMap(g,x,z,size,scale)
      paintStuntMap(g,x,z,size,scale)
      paintFairMap(g,x,z,size,scale)
      if(scale>=.10){
        g.lineWidth=1.25/scale;g.strokeStyle='#445052';
        for(const v of this.rail)if(boxVisible(v,x,z,size,5))g.stroke(v.path);
        g.setLineDash([2.3/scale,4.1/scale]);g.strokeStyle='#a6a99d';g.lineWidth=.85/scale;
        for(const v of this.rail)if(boxVisible(v,x,z,size,5))g.stroke(v.path);
        g.setLineDash([]);
      }
      g.restore();
      g.lineWidth=1.25/scale;g.strokeStyle='#718878';g.setLineDash([4/scale,4/scale]);g.stroke(b.path);g.setLineDash([]);
    }
    this.tiles.set(key,canvas);
    if(this.tiles.size>48)this.tiles.delete(this.tiles.keys().next().value);
    return canvas;
  }
  base(g,v){
    const zoom=clamp(Math.round(Math.log2(v.s)),-7,1),size=TILE/2**zoom;
    const rx=(Math.abs(v.cos)*v.w+Math.abs(v.sin)*v.h)/v.s*.5;
    const rz=(Math.abs(v.sin)*v.w+Math.abs(v.cos)*v.h)/v.s*.5;
    // The minimap anchors the player slightly below centre. Use the actual world view centre.
    const ox=(v.w/2-v.cx)/v.s,oz=(v.h/2-v.cy)/v.s;
    const xc=v.x+v.cos*ox-v.sin*oz,zc=v.z+v.sin*ox+v.cos*oz;
    g.setTransform(v.dpr,0,0,v.dpr,0,0);g.fillStyle='#11222f';g.fillRect(0,0,v.w,v.h);
    g.save();g.translate(v.cx,v.cy);g.rotate(-v.yaw);g.scale(v.s,v.s);g.translate(-v.x,-v.z);
    for(let i=Math.floor((xc-rx)/size);i<=Math.floor((xc+rx)/size);i++)
      for(let j=Math.floor((zc-rz)/size);j<=Math.floor((zc+rz)/size);j++)
        g.drawImage(this.tile(zoom,i,j),i*size,j*size,size+.25/v.s,size+.25/v.s);
    g.restore();
  }
  guidance(g,v,small){
    const r=this.j.route;if(r.length>1){
      g.beginPath();
      for(let i=0;i<r.length;i++){
        const [x,y]=project(r[i].x,r[i].z,v);if(i===0)g.moveTo(x,y);else g.lineTo(x,y);
      }
      g.lineCap='round';g.lineJoin='round';g.strokeStyle='#39482b';g.lineWidth=small?5.7:6.5;g.stroke();
      g.strokeStyle=lime;g.lineWidth=small?2.8:3.6;g.save();g.shadowColor='#badf62';g.shadowBlur=3;g.stroke();g.restore();
    }
    const t=this.j.target;
    if(t){const [x,y]=project(t.x,t.z,v);g.beginPath();g.arc(x,y,small?4:6,0,Math.PI*2);g.fillStyle=lime;
      g.fill();g.strokeStyle='#35452d';g.lineWidth=2;g.stroke();}
  }
  mini(player,camera,school=null){
    this.player=player;
    const now=performance.now();if(now-this.lastMini<53)return;
    this.lastMini=now;
    const box=canvasSize(this.small);if(!box)return;
    const {w,h}=box,yaw=Number.isFinite(camera?.yaw)?camera.yaw:player.heading||0;
    const jet=player.type==='fighter'&&!player.walking,speed=Math.abs(player.speed||0)
    // At full thrust the road zoom only shows a second or two of flight.
    const zoom=jet?1+clamp((speed-26)/28,0,3.8):1+Math.min(.25,speed*.006)
    const v={...box,s:Math.min(w/205,h/144)*.46/zoom,
      x:player.x,z:player.z,cx:w*.5,cy:h*.58,yaw,sin:Math.sin(yaw),cos:Math.cos(yaw)};
    const g=this.miniCtx;this.base(g,v);this.guidance(g,v,true);
    if(this.radarWidth!==w||this.radarHeight!==h){
      this.radarWidth=w;this.radarHeight=h
      this.radarControls=overlayBoxes(this.small,'.mapkey')
    }
    const markers=rareCarMarkers(v,player,true)
    const corners=[[w-16,16],[16,16],[16,h-16],[w-16,h-16]]
    const [cx,cy]=corners.find(([x,y])=>markers.every(m=>Math.hypot(m.x-x,m.y-y)>23)&&
      !this.radarControls.some(b=>touches([x-12,y-12,x+12,y+12],b)))||corners[0]
    const occupied=[...this.radarControls,[cx-12,cy-12,cx+12,cy+12],[v.cx-13,v.cy-13,v.cx+13,v.cy+13]]
    for(const m of markers)occupied.push([m.x-8,m.y-8,m.x+8,m.y+8])
    for(const p of this.j.places){
      const [x,y]=project(p.x,p.z,v),rect=[x-7,y-7,x+7,y+7]
      if(x<=8||y<=8||x>=w-8||y>=h-8||occupied.some(b=>touches(rect,b)))continue
      poi(g,p,x,y,p.id===this.j.target?.id,true);occupied.push(rect)
    }
    const dot=(point,color,r)=>{
      const [x,y]=project(point.x,point.z,v)
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()
      g.strokeStyle='#13232b';g.lineWidth=1.3;g.stroke()
    }
    for(const car of player.pursuit?.cars||[])dot(car,'#ff6158',4.4)
    if(player.walking){
      if(player.car)dot(player.car,'#d6fb55',4)
      for(const car of player.traffic?.parked||[])if(!isExotic(car.type))dot(car,'#b3d5ea',2.9)
      for(const car of player.traffic?.near||[])if(!isExotic(car.type)&&!car.patrol&&car.speed<=1.35&&!car.impact)dot(car,'#b3d5ea',2.8)
    }
    paintRareCars(g,v,markers,true,cx,cy)
    paintDrivers(g,v,this.online,true)
    const gate=jet&&school?.active&&school.gates[school.hits]
    if(gate){
      const [x,y]=project(gate.x,gate.z,v)
      const dx=x-v.cx,dy=y-v.cy
      const r=Math.max(1,Math.abs(dx)/(v.cx-9),dy/(h-v.cy-9),-dy/(v.cy-9))
      const a=v.cx+dx/r,b=v.cy+dy/r
      g.save();g.strokeStyle='#f6e15a';g.lineWidth=1.5;g.setLineDash([3,3])
      g.beginPath();g.moveTo(v.cx,v.cy);g.lineTo(a,b);g.stroke()
      g.setLineDash([]);g.beginPath();g.arc(a,b,4,0,Math.PI*2)
      g.fillStyle='#27322c';g.fill();g.lineWidth=2;g.stroke();g.restore()
    }
    g.beginPath();g.arc(v.cx,v.cy,11,0,2*Math.PI);g.fillStyle='#122c39dc';g.fill();
    g.lineWidth=1;g.strokeStyle='#c4e4e779';g.stroke();
    playerArrow(g,v.cx,v.cy,player.heading-yaw,1.08,jet);
    g.save();g.translate(cx,cy);
    g.beginPath();g.arc(0,0,10,0,Math.PI*2);g.fillStyle='rgba(21,31,35,.88)';g.fill();
    g.rotate(-yaw);g.beginPath();g.moveTo(0,-7);g.lineTo(3,-1);g.lineTo(-3,-1);g.closePath();g.fillStyle=lime;g.fill();
    g.restore();label(g,'북',cx,cy+4,7.2,paper,'center',700);
  }
  fit(){
    const w=this.full.clientWidth,h=this.full.clientHeight,b=this.border;
    return Math.max(.004,Math.min((w-28)/(b.x1-b.x0),(h-30)/(b.z1-b.z0)));
  }
  overview(){
    this.framePick=false;this.focus={x:this.w.bounds.x,z:this.w.bounds.z};this.scale=this.fit();this.draw()
  }
  open(player,starting=false){
    this.player=player;
    this.starting=starting
    if(starting){
      const w=this.full.clientWidth,h=this.full.clientHeight
      this.focus=this.selected?{x:this.selected.x,z:this.selected.z}:{x:w<610?360:150,z:310}
      this.framePick=true
      this.scale=clamp(Math.min((w-65)/(w<610?2320:3450),(h-65)/2170),.108,.34)
    }else if(!this.scale)this.overview()
    else this.center(player)
    this.draw();
    // A modal that has just become visible may not have its final CSS size yet.
    this.queue();
  }
  center(point=this.player){
    if(!point)return;
    this.framePick=this.starting&&!!this.selected
    if(point.id==='bu5'||point.id==='bu505'){
      this.focus={x:point.x,z:point.z}
      this.scale=clamp(Math.max(this.scale,.95),this.fit(),1.7)
      this.draw();return
    }
    if(point.id==='fair'){
      this.focus={x:fair.x+13,z:fair.z}
      this.scale=clamp(Math.min(this.full.clientWidth/235,this.full.clientHeight/168),this.fit(),2)
      this.draw();return
    }
    if(point.id==='stunt'){
      this.focus={x:park.x,z:park.z}
      this.scale=clamp(Math.min(this.full.clientWidth/388,this.full.clientHeight/333),this.fit(),2)
      this.draw();return
    }
    if(point.id==='fighter'){
      const w=this.full.clientWidth,h=this.full.clientHeight,py=Math.max(.25*h,Math.min(82,.36*h))
      this.scale=clamp(Math.min(w/455,(h-py-18)/265),this.fit(),1.7)
      this.focus={x:jetfield.x,z:point.z+(h*.5-py)/this.scale}
      this.draw();return
    }
    if(['airfield','helipad','targets'].includes(point.id)){
      this.focus={x:field.x-18,z:field.z+20}
      this.scale=clamp(Math.min(this.full.clientWidth/385,this.full.clientHeight/362),this.fit(),1.7)
      this.draw();return
    }
    if(point.id==='practice'||point.id==='drift'){
      this.focus={x:-137,z:943};
      this.scale=clamp(Math.min(this.full.clientWidth/578,this.full.clientHeight/405),this.fit(),1.7);
      this.draw();return;
    }
    this.focus={x:point.x,z:point.z};
    this.scale=clamp(Math.max(this.scale,.22),this.fit(),1.7);this.draw();
  }
  zoom(factor){this.zoomAt(factor,this.full.clientWidth/2,this.full.clientHeight/2);}
  zoomAt(factor,x,y){
    if(!Number.isFinite(factor)||factor<=0)return;
    this.framePick=false
    const before=this.scale||this.fit(),after=clamp(before*factor,this.fit()*.78,1.7);
    this.focus.x+=(x-this.full.clientWidth/2)*(1/before-1/after);
    this.focus.z+=(y-this.full.clientHeight/2)*(1/before-1/after);
    this.scale=after;this.bound();this.queue();
  }
  bound(){
    const b=this.border,dx=(b.x1-b.x0)*.08,dz=(b.z1-b.z0)*.08;
    this.focus.x=clamp(this.focus.x,b.x0-dx,b.x1+dx);this.focus.z=clamp(this.focus.z,b.z0-dz,b.z1+dz);
  }
  queue(){if(this.frame)return;this.frame=requestAnimationFrame(()=>{this.frame=0;this.draw();});}
  draw(){
    const box=canvasSize(this.full);if(!box)return;
    const {w,h}=box;this.scale=clamp(this.scale||this.fit(),this.fit()*.78,1.7);
    const v={...box,x:this.focus.x,z:this.focus.z,s:this.scale,cx:w/2,cy:h/2,yaw:0,sin:0,cos:1};
    const g=this.fullCtx,boxes=overlayBoxes(this.full,'#startGuide,#wideMap,.maptools,.mapCredit')
    const scale=scaleMark(w,h,v.s,boxes)
    if(scale)boxes.push(scale.rect)
    const free=(x,y,r,b)=>!boxes.some(q=>touches([x,y,r,b],q))
    const selected=this.selected,large=this.starting,ring=large?23:13
    if(large&&this.framePick&&selected){
      const [px,py]=project(selected.x,selected.z,v)
      const margin=ring+5
      // Keep a special venue's overview if its entrance already sits comfortably in it.
      const comfort=(x,y)=>x>=Math.max(margin,w*.20)&&x<=Math.min(w-margin,w*.80)&&
        y>=Math.max(margin,h*.21)&&y<=Math.min(h-margin,h*.79)&&free(x-margin,y-margin,x+margin,y+margin)
      if(!comfort(px,py)){
        const xs=[.50,.59,.41,.68,.32,.76,.24],ys=[.52,.62,.42,.72,.32]
        let best=null,score=Infinity
        for(const y of ys)for(const x of xs)if(comfort(w*x,h*y)){
          const d=(x-.50)**2+(y-.52)**2
          if(d<score){best=[w*x,h*y];score=d}
        }
        const [ax,ay]=best||[w*.5,h*.5]
        this.focus.x=v.x+=(px-ax)/v.s;this.focus.z=v.z+=(py-ay)/v.s
      }
    }
    this.base(g,v);this.guidance(g,v,false)
    this.hit=[]
    const active=selected?selected.id:this.j.target?.id
    const places=this.j.places.slice().sort((a,b)=>Number(b.id===active)-Number(a.id===active))
    if(selected&&!places.some(p=>p.id&&p.id===selected.id))places.unshift(selected)
    const addLabel=(hit,chosen)=>{
      const {x,y,p}=hit,size=chosen?13:large?12:11.5,gap=chosen&&large?26:large?15:13
      if(this.scale<.055&&!chosen&&!['market','station','temple','lake','east'].includes(p.id))return
      g.font=(chosen?780:650)+' '+size+'px '+font
      const tw=Math.ceil(g.measureText(p.name||'선택한 위치').width)
      for(const [left,mid] of [[x+gap,y],[x-gap-tw,y],[x-tw/2,y-gap-6],[x-tw/2,y+gap+6]]){
        const rect=[left-3,mid-9,left+tw+3,mid+9]
        if(rect[0]<4||rect[1]<3||rect[2]>w-4||rect[3]>h-3||!free(rect[0],rect[1],rect[2],rect[3]))continue
        label(g,p.name||'선택한 위치',left,mid,size,chosen?lime:paper,'left',chosen?780:650)
        hit.label=rect;boxes.push(rect);break
      }
    }
    for(const p of places){
      const chosen=p===selected||!!active&&p.id===active
      const point=chosen&&large&&selected?selected:p,[x,y]=project(point.x,point.z,v)
      const r=chosen&&large?ring:large?11:9
      if(x<r||y<r||x>w-r||y>h-r||!free(x-r,y-r,x+r,y+r))continue
      if(p.id&&!(large&&chosen)){
        g.save();g.translate(x,y);if(large)g.scale(1.15,1.15);poi(g,p,0,0,chosen,false);g.restore()
      }
      const hit={x,y,p,label:null}
      this.hit.push(hit);boxes.push([x-r,y-r,x+r,y+r])
      if(chosen)addLabel(hit,true)
    }
    for(const hit of this.hit)if(hit.p!==selected&&(!active||hit.p.id!==active))addLabel(hit,false)
    if(this.scale>=.36)for(const p of this.estates){
      if(this.hit.some(hit=>hit.label&&hit.p.name===p.name))continue
      const [x,y]=project(p.x,p.z,v)
      if(x<16||y<10||x>w-16||y>h-10)continue
      g.font='650 11px '+font
      const dx=g.measureText(p.name).width/2+4
      if(x<dx||x>w-dx||!free(x-dx,y-9,x+dx,y+9))continue
      label(g,p.name,x,y,11,'#c0d1da','center')
      boxes.push([x-dx,y-9,x+dx,y+9])
    }
    for(const p of this.w.villages){
      const [x,y]=project(p.x,p.z,v);if(x<24||y<14||x>w-24||y>h-14)continue;
      g.font='600 11px '+font;const half=g.measureText(p.name).width/2+4;
      if(x<half||x>w-half||!free(x-half,y-9,x+half,y+9))continue;
      label(g,p.name,x,y,11,'#b2c7cc','center',600);boxes.push([x-half,y-9,x+half,y+9]);
    }
    if(this.selected&&!this.selected.id&&!large&&this.hit.some(hit=>hit.p===selected)){
      const [x,y]=project(this.selected.x,this.selected.z,v);
      g.beginPath();g.arc(x,y,6,0,2*Math.PI);g.fillStyle=lime;g.fill();g.strokeStyle='#172228';g.lineWidth=2.5;g.stroke();
    }
    if(this.starting&&this.selected&&this.hit.some(hit=>hit.p===selected||hit.p.id&&hit.p.id===selected.id)){
      const [x,y]=project(this.selected.x,this.selected.z,v)
      g.save();g.translate(x,y)
      g.fillStyle='#d6fb5521';g.strokeStyle='#d6fb55a1';g.lineWidth=1.5
      g.beginPath();g.arc(0,0,23,0,2*Math.PI);g.fill();g.stroke()
      g.fillStyle=lime;g.strokeStyle='#1c2d26';g.lineWidth=2
      g.beginPath();g.arc(0,0,13.5,0,2*Math.PI);g.fill();g.stroke()
      g.rotate(this.selected.heading||0);g.fillStyle='#172623'
      g.beginPath();g.moveTo(0,-9);g.lineTo(7,7);g.lineTo(0,4);g.lineTo(-7,7);g.closePath();g.fill()
      g.restore()
    }else if(!this.starting&&this.player){const [x,y]=project(this.player.x,this.player.z,v);paintRareCars(g,v,rareCarMarkers(v,this.player,false),false,0,0);paintDrivers(g,v,this.online,false);playerArrow(g,x,y,this.player.heading||0,1.2,this.player.type==='fighter'&&!this.player.walking)}
    if(scale){
      const {left,bottom,meters,length}=scale
      g.strokeStyle=paper;g.lineWidth=1.5;g.beginPath();g.moveTo(left,bottom-4)
      g.lineTo(left,bottom);g.lineTo(left+length,bottom);g.lineTo(left+length,bottom-4);g.stroke()
      label(g,meters>=1000?(meters/1000)+' km':meters+' m',left,bottom-12,10,paper)
    }
  }
  events(){
    const element=this.full;element.style.touchAction='none';
    const local=e=>{const v=element.getBoundingClientRect();return {x:e.clientX-v.left,y:e.clientY-v.top};};
    const pinch=()=>{const [a,b]=[...this.pointers.values()];return {
      x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};};
    element.addEventListener('wheel',e=>{
      if(e.defaultPrevented)return
      e.preventDefault();e.stopPropagation();const p=local(e);
      this.zoomAt(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?14:1),-180,180)*.0028),p.x,p.y);
    },{passive:false});
    element.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      const p=local(e);if(!this.pointers.size){this.dragged=false;this.down=p;}
      this.pointers.set(e.pointerId,p);element.setPointerCapture?.(e.pointerId);
      if(this.pointers.size>1)this.dragged=true;
    });
    element.addEventListener('pointermove',e=>{
      const old=this.pointers.get(e.pointerId);if(!old)return;const n=local(e);
      const before=this.pointers.size===2?pinch():null;this.pointers.set(e.pointerId,n);
      if(before){const after=pinch();this.zoomAt(after.d/before.d,before.x,before.y);
        this.focus.x-=(after.x-before.x)/this.scale;this.focus.z-=(after.y-before.y)/this.scale;
      }else if(this.pointers.size===1){
        if(!this.dragged&&Math.hypot(n.x-this.down.x,n.y-this.down.y)<4)return;
        this.framePick=false;this.dragged=true;this.focus.x-=(n.x-old.x)/this.scale;this.focus.z-=(n.y-old.y)/this.scale;
      }
      this.bound();this.queue();
    });
    const finish=(e,cancelled)=>{
      if(!this.pointers.has(e.pointerId))return;
      const pos=local(e),pick=!cancelled&&!this.dragged&&this.pointers.size===1;
      this.pointers.delete(e.pointerId);
      if(element.hasPointerCapture?.(e.pointerId))element.releasePointerCapture(e.pointerId);
      if(!pick)return;
      element.focus?.({preventScroll:true});
      const mark=this.hit.find(v=>Math.hypot(v.x-pos.x,v.y-pos.y)<(this.starting?17:14)||
        (v.label&&pos.x>v.label[0]&&pos.y>v.label[1]&&pos.x<v.label[2]&&pos.y<v.label[3]));
      if(mark){if(this.onPick?.(mark.p)&&this.starting)this.framePick=true;this.queue();return;}
      const x=this.focus.x+(pos.x-element.clientWidth/2)/this.scale,z=this.focus.z+(pos.y-element.clientHeight/2)/this.scale;
      if(!this.w.inside(x,z)){this.invalid();return}
      const point=this.w.navPoint(x,z);if(!point||!this.w.inside(point.x,point.z)){this.invalid();return}
      const lift=this.w.viaducts.surface(point.x,point.z,-1,point.s.angle,point.s.index);
      const selected=this.onPick?.({x:point.x,z:point.z,name:point.s.name||this.w.village(point.x,point.z)||'선택한 위치',
        heading:point.s.angle,roadIndex:point.s.index,lift,offset:point.d});
      if(selected&&this.starting)this.framePick=true
      if(selected&&point.d*this.scale>Math.min(element.clientWidth,element.clientHeight)*.25)this.center(point);
      this.queue();
    };
    element.addEventListener('pointerup',e=>finish(e,false));
    element.addEventListener('pointercancel',e=>finish(e,true));
    if(typeof ResizeObserver!=='undefined'){this.resize=new ResizeObserver(()=>this.queue());this.resize.observe(element);}
  }
}
