import {practiceLanes,skidpad,nearCourse,coursePoint} from './practice.js'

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
export function paintCourseMap(g,x,z,size,scale){
  if(scale<.0625||!nearCourse(x+size/2,z+size/2,size/2))return
  g.save()
  g.lineJoin='round';g.lineCap='round'
  const {x:a,z:b,radius:r}=skidpad
  const outline='#213036',main='#eca957',branch='#e4c691'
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
