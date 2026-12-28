import {practiceLanes,skidpad,nearCourse,coursePoint} from './practice.js'
import {loop,loopPoint} from './loop.js'
import {pad,rocketBay,lineup,loopRoads,loopGates} from './rocket-pad.js'

// One world-space drawing for the close asphalt overlay and the terrain tiles.
const white='#f2efe5',red='#d93a35',tarmac='#555b60',gold='#f1bf4e'
/** @type {[number,string][]} */
const layers=[[4,'#848e7b'],[2.4,'#4c7e72'],[1.36,white],[1.36,red],[0,'#50565b'],[-.44,white],[-.86,tarmac]]
let lanes
function paths(){
  if(lanes)return lanes
  lanes=practiceLanes.map(({id,width,points})=>{
    const path=new Path2D()
    for(const [i,[x,z]] of points.entries()){
      if(i===0)path.moveTo(x,id==='access'?779.05:z)
      else path.lineTo(x,z)
    }
    if(id==='circuit')path.closePath()
    return {id,width,path}
  })
  return lanes
}
function disk(g,x,z,r,col){
  g.fillStyle=col;g.beginPath();g.arc(x,z,r,0,Math.PI*2);g.fill()
}
const loopMapShape=Array.from({length:41},(_,i)=>{
  const [x,,z]=loopPoint({height:()=>0},2*Math.PI*loop.radius*i/40)
  return [x,z]
})
export function paintCourseMap(g,x,z,size,scale){
  if(scale<.0625||!nearCourse(x+size/2,z+size/2,size/2))return
  g.save()
  g.lineJoin='round';g.lineCap='round'
  const {x:a,z:b,radius:r}=skidpad
  const outline='#213036',main='#eca957',branch='#e4c691'
  g.fillStyle='#35454d';g.fillRect(pad.x0,pad.z0,pad.x1-pad.x0,pad.z1-pad.z0)
  g.fillStyle='#9bd6d2'
  for(const z of [pad.flip,pad.wall,pad.sprint])g.fillRect(pad.x0+4,z-1,128,2)
  if(scale>.1)disk(g,rocketBay.x,rocketBay.z,Math.min(6,3/scale),'#60e9df')
  for(const {x0,x1,z:line} of loopRoads){
    g.fillStyle=outline;g.fillRect(x0,line-loop.width/2,x1-x0,loop.width)
    g.fillStyle='#f1a855';g.fillRect(x0,line-.9,x1-x0,1.8)
  }
  if(scale>.13){
    g.strokeStyle='#ffad52';g.lineWidth=1.4/scale
    g.beginPath()
    for(const [i,[ax,az]] of loopMapShape.entries()){
      if(i)g.lineTo(ax,az);else g.moveTo(ax,az)
    }
    g.stroke()
  }
  disk(g,a,b,r+1/scale,outline);disk(g,a,b,r,'#67594a')
  if(scale>=.2){
    g.strokeStyle=branch;g.lineWidth=Math.max(1/scale,1.8)
    for(const rad of [r-2,27]){
      g.beginPath();g.arc(a,b,rad,0,Math.PI*2);g.stroke()
    }
  }
  for(const edge of [true,false])for(const lane of paths()){
    const major=lane.id==='circuit'||lane.id==='bridge'
    g.lineWidth=Math.max(lane.width*.81,(major?1.95:1.22)/scale)+(edge?1.45/scale:0)
    g.strokeStyle=edge?outline:major?main:branch
    g.stroke(lane.path)
  }
  g.restore()
}
function arrow(g,x,z,a,scale=1){
  g.save();g.translate(x,z);g.rotate(a);g.scale(scale,scale)
  g.fillStyle=white
  g.beginPath();g.moveTo(-2.4,-.20);g.lineTo(.44,-.20);g.lineTo(-.07,-1.04)
  g.lineTo(2.36,0);g.lineTo(-.07,1.04);g.lineTo(.44,.20);g.lineTo(-2.4,.20)
  g.closePath();g.fill();g.restore()
}
function rocketLanes(g,detail){
  const teal='#50d7cc'
  g.save()
  g.fillStyle='#45494f';g.fillRect(pad.x0,pad.z0,pad.x1-pad.x0,pad.z1-pad.z0)
  g.fillRect(rocketBay.x-5.5,rocketBay.z-2.55,11,9)
  g.strokeStyle=teal;g.lineWidth=.22;g.strokeRect(rocketBay.x-3.8,rocketBay.z-2.2,7.6,4.4)
  for(const [i,z] of [pad.flip,pad.wall,pad.sprint].entries()){
    const color=i===0?teal:i===1?'#ff754c':gold
    g.fillStyle='#373b40';g.fillRect(-183,z-6.85,136,13.7)
    for(const d of [-1,1]){
      g.fillStyle=white;g.fillRect(-181,z+d*6.18,132,.15)
      g.fillStyle=color;g.fillRect(-181,z+d*6.61,132,.26)
      for(let j=0;j<26;j++)g.fillRect(-180+j*5,z+d*4.9,.16,1)
    }
    g.fillStyle=white;g.fillRect(-56,z-3,.29,6)
    g.strokeStyle=white;g.lineWidth=.13;g.strokeRect(-61,z-1.72,5.8,3.44)
    g.fillStyle=white
    for(let j=-179;j<-64;j+=6)g.fillRect(j,z-.09,3.1,.18)
    if(detail){
      g.save();g.translate(-52,z);g.rotate(-Math.PI/2)
      g.textAlign='center';g.font='900 2.2px Barlow, sans-serif';g.fillStyle=color
      g.fillText(['01   KICKFLIP','02   RAMP','03   LAUNCH'][i],0,.75);g.restore()
      arrow(g,-67,z,Math.PI,.77)
    }
  }
  for(const car of lineup){
    g.strokeStyle='#dddcd1';g.lineWidth=.115;g.strokeRect(car.x-1.36,car.z-4,2.72,8)
  }
  for(const [x,z] of [[-117,pad.flip],[-102,pad.wall],[-142,pad.sprint]]){
    g.fillStyle=red;g.fillRect(x-9,z+6.7,18,.5);g.fillRect(x-9,z-7.2,18,.5)
  }
  for(const [x,z] of [[-142,pad.flip],[-74,pad.wall]]){
    g.strokeStyle=teal;g.lineWidth=.32
    for(const radius of [4.7,5.45]){
      g.beginPath();g.arc(x,z,radius,0,Math.PI*2);g.stroke()
    }
    g.fillStyle=white;g.fillRect(x-.2,z-2.3,.4,4.6)
  }
  g.fillStyle=teal
  for(let i=0;i<5;i++)for(const s of [-1,1])g.fillRect(-93-i*1.3,pad.flip+s*3.7-1.6,.62,3.2)
  g.fillStyle=white
  for(let j=0;j<4;j++)for(let k=j%2;k<24;k+=2)g.fillRect(-139-j*.5,pad.sprint-6+k*.5,.5,.5)
  g.restore()
}
function loopLanes(g,detail){
  const edge=loop.width/2,orange='#ee702f'
  for(const {x0,x1,z} of loopRoads){
    g.fillStyle='#888c86';g.fillRect(x0,z-edge-.36,x1-x0,loop.width+.72)
    g.fillStyle='#41494c';g.fillRect(x0,z-edge,x1-x0,loop.width)
    for(const side of [-1,1]){
      const rail=z+side*(edge-.21)
      g.fillStyle=orange;g.fillRect(x0,rail-.14,x1-x0,.28)
      g.fillStyle=white
      for(let j=x0;j<x1;j+=4)g.fillRect(j,rail-.14,Math.min(2,x1-j),.28)
      g.fillRect(x0,z+side*(edge-.45)-.065,x1-x0,.13)
    }
  }
  // The two run-ups are mirrored. Leave the middle of each apron clear.
  for(const {x,z,side} of loopGates){
    g.save();g.translate(loop.x,z);if(side<0)g.rotate(Math.PI)
    g.fillStyle='#dd792f'
    for(const dx of [28,24,20,16]){
      g.beginPath();g.moveTo(dx,-2.55);g.lineTo(dx+.82,-2.55)
      g.lineTo(dx-1.12,0);g.lineTo(dx+.82,2.55)
      g.lineTo(dx,2.55);g.lineTo(dx-1.94,0);g.closePath();g.fill()
    }
    if(detail){
      for(const dx of [37,50,63])arrow(g,dx,0,Math.PI,.62)
      g.translate(Math.abs(x-loop.x)+4,0);g.rotate(-Math.PI/2)
      g.textAlign='center';g.font='900 1.35px sans-serif';g.fillStyle=white;g.fillText('360° LOOP',0,.45)
    }
    g.restore()
  }
}
function checks(g){
  // An offset pair of starting boxes followed by a three-row finish line.
  for(const [x,z] of [[-77,949.45],[-85,944.55],[-93,949.45]]){
    g.strokeStyle=white;g.lineWidth=.15
    g.beginPath();g.moveTo(x-3.8,z-1.4);g.lineTo(x+2.5,z-1.4);g.lineTo(x+2.5,z+1.4);g.lineTo(x-3.8,z+1.4);g.stroke()
  }
  g.fillStyle=white;g.fillRect(-71.9,940.83,1.8,12.34)
  g.fillStyle='#252931'
  for(let i=0;i<3;i++)for(let j=i%2;j<22;j+=2)g.fillRect(-71.84+i*.56,940.84+j*.56,.56,.56)
}
export function paintCourse(g,x,z,r,detail){
  if(!nearCourse(x,z,r))return
  g.save();g.lineJoin='round';g.lineCap='butt'
  const roads=paths().filter(v=>v.id!=='bridge')
  if(x+r>=pad.x0&&x-r<=pad.x1&&z+r>=rocketBay.z-2.55&&z-r<=pad.z1)rocketLanes(g,detail)
  if(x+r>=loopRoads[1].x0&&x-r<=loopRoads[0].x1&&z+r>=loop.z-loop.width/2-.36&&z-r<=loop.exitZ+loop.width/2+.36)loopLanes(g,detail)
  // Drawing all outlines before all interiors leaves gaps at genuine junctions.
  for(const [delta,color] of layers){
    if(color===red)g.setLineDash([3,3])
    for(const {id,width,path} of roads){
      if(delta>0&&id!=='circuit'&&id!=='north')continue
      g.strokeStyle=color;g.lineWidth=width+delta;g.stroke(path)
    }
    if(color===red)g.setLineDash([])
  }
  const {x:a,z:b,radius:rad}=skidpad
  if(Math.abs(x-a)<r+rad+3&&Math.abs(z-b)<r+rad+3){
    disk(g,a,b,rad,tarmac)
    for(const radius of [12,26,39,rad-.5]){
      const outer=radius===rad-.5
      const open=outer?.145:0
      g.strokeStyle=outer?white:radius===26?gold:'#bbc1bf';g.lineWidth=outer?.32:.21
      if(!outer)g.setLineDash([3,2.4])
      g.beginPath();g.arc(a,b,radius,Math.PI/2+open,Math.PI*2.5-open);g.stroke();g.setLineDash([])
    }
    for(let i=0;i<4;i++){
      const t=i*Math.PI/2
      arrow(g,a+Math.cos(t)*32,b+Math.sin(t)*32,t+Math.PI/2,.95)
    }
    disk(g,a,b,1.9,white);disk(g,a,b,1.52,red);disk(g,a,b,.84,white)
  }
  if(Math.abs(z-947)<r+7&&Math.abs(x+82)<r+16)checks(g)
  if(z-r<840){
    arrow(g,-20,793,Math.PI,.76);arrow(g,-110,793,Math.PI,.72)
    g.fillStyle=gold
    for(let i=0;i<6;i++)g.fillRect(-90+i*8,824.85,3.9,.30)
    for(let i=0;i<5;i++)g.fillRect(-79+i*8,788.64,.17,8.72)
    g.fillStyle=white;g.fillRect(-84,788.61,.4,8.78)
    if(detail){g.save();g.translate(-81,793);g.rotate(-Math.PI/2);g.font='900 1.6px sans-serif';g.textAlign='center';g.fillText('정지',0,.5);g.restore()}
  }
  for(const d of [55,147,271,366,470,563,682,794,918,1024,1112,1173]){
    const q=coursePoint(d)
    if(Math.abs(x-q.x)<r+4&&Math.abs(z-q.z)<r+4)arrow(g,q.x,q.z,Math.atan2(q.dz,q.dx),1.2)
  }
  g.restore()
}
