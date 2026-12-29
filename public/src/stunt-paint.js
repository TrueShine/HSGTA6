import {park,parkEntry,parkPoint,stuntLanes} from './stunt-park.js'
import {TAU,rng} from './math.js'

const chalk='#e2e1d4',thin='#999e97',seam='#30393c',surface='#475052'
const outer=[...parkEntry,...[-1,1].flatMap(a=>[-1,1].map(b=>parkPoint(a*park.halfLength,b*park.halfWidth)))]
const minX=Math.min(...outer.map(p=>p.x))-6,maxX=Math.max(...outer.map(p=>p.x))+6
const minZ=Math.min(...outer.map(p=>p.z))-6,maxZ=Math.max(...outer.map(p=>p.z))+6
const visible=(x,z,r)=>x+r>=minX&&x-r<=maxX&&z+r>=minZ&&z-r<=maxZ

function path(g,points){
  g.beginPath();g.moveTo(...points[0])
  for(let i=1;i<points.length;i++)g.lineTo(...points[i])
}
function line(g,points,color,width){
  path(g,points);g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function polygon(g,points,color){
  path(g,points);g.closePath();g.fillStyle=color;g.fill()
}
function rect(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
function arc(g,x,y,r,start,end,color,width){
  g.beginPath();g.arc(x,y,r,start,end);g.lineWidth=width;g.strokeStyle=color;g.stroke()
}
function pitOutline(g,margin,color){
  const w=park.halfWidth-margin,l=park.halfLength-margin,c=5
  polygon(g,[[-w,-l+c],[-w+c,-l],[w-c,-l],[w,-l+c],[w,l-c],[w-c,l],[-w+c,l],[-w,l-c]],color)
}
function entry(g,map=false){
  const points=parkEntry.map(({x,z})=>[x,z])
  g.lineCap='butt'
  line(g,points,map?'#455555':'#898d82',10.6)
  line(g,points,map?'#899595':surface,10)
}
function arrow(g,x,y,size,color){
  polygon(g,[[x-size,y+size*.4],[x,y-size*.35],[x+size,y+size*.4],
    [x+size,y+size*.69],[x,y-size*.04],[x-size,y+size*.69]],color)
}
function checkered(g,x,y,width,count){
  const tile=width/count
  for(let i=0;i<count;i++)rect(g,x-width/2+i*tile,y+(i%2)*tile,tile,tile,chalk)
}
function text(g,label,x,y,height,color,maxWidth){
  g.font='italic 900 '+height+'px Arial, sans-serif'
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.fillText(label,x,y,maxWidth)
}
function target(g,lane,detail){
  const y=-lane.target,x=lane.e,r=lane.targetRadius
  if(!r){
    checkered(g,x,y,10,16);return
  }
  g.fillStyle='#434c4e';g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
  arc(g,x,y,r,0,TAU,lane.color,.63)
  arc(g,x,y,r*.72,0,TAU,thin,.23)
  arc(g,x,y,r*.40,0,TAU,lane.color,.41)
  rect(g,x-1.35,y-.14,2.7,.28,chalk);rect(g,x-.14,y-1.35,.28,2.7,chalk)
  if(detail)for(let i=0;i<16;i++){
    const a=TAU*i/16,short=i%4!==0
    arc(g,x,y,r+.77,a+.009,a+(short?.07:.20),short?thin:chalk,short?.20:.44)
  }
}
function launch(g,lane,detail){
  const x=lane.e,y=-lane.start
  for(const side of [-1,1]){
    const e=x+6.65*side
    line(g,[[e-side*2.15,y+3.4],[e,y+3.4],[e,y-4.6]],lane.color,.30)
    line(g,[[e,y-9.8],[e,y-11.5],[e-side*1.15,y-11.5]],chalk,.19)
  }
  const num='0'+(lane.id+1)
  // Put the number beyond the bonnet so it is visible from the launch box.
  text(g,num,x,y-15.4,6.6,chalk,7.8)
  rect(g,x-3.34,y-19.48,6.68,.23,lane.color)
  for(let t=-67;t<lane.rampStart-5;t+=7.4)arrow(g,x,-t,2.45,lane.color)
  if(detail){
    for(let t=lane.start+36;t<lane.rampStart-2;t+=9){
      for(const side of [-1,1])rect(g,x+side*5.65-.085,-t,.17,3.8,thin)
    }
    for(const d of [-2.3,2.3])checkered(g,x+d,y+5.5,3.6,6)
  }
}
function curb(g,x,y,length){
  rect(g,x-.65,y,1.3,length,'#a5a79b')
  for(let pos=0,i=0;pos<length;pos+=2.5,i++){
    rect(g,x-.53,y+pos,1.06,Math.min(2.43,length-pos),i%2?'#c55240':chalk)
  }
}
function laneSurface(g,lane,detail){
  const x=lane.e
  rect(g,x-9.3,-108,18.6,229,'#424b4e')
  for(const side of [-1,1]){
    const e=x+side*9.25
    line(g,[[e,108],[e,84]],thin,.18)
    line(g,[[e,69],[e,-10]],thin,.16)
    for(let t=10;t<110;t+=12)rect(g,e-.08,-t,.16,5.9,thin)
  }
  if(detail){
    const random=rng(704+lane.id)
    for(let i=0;i<50;i++){
      const t=-105+random()*207,e=x+(random()-.5)*8
      line(g,[[e,-t],[e+.02,-t-2.5],[e+.08,-t-4-random()*3.5]],i%2?'#3f484b':'#404a4c',.10+random()*.11)
    }
  }
}
export function paintStuntPark(g,x,z,r,detail){
  if(!visible(x,z,r))return
  g.save();entry(g)
  g.translate(park.x,park.z);g.rotate(park.heading)
  g.lineCap='butt';g.lineJoin='bevel'
  pitOutline(g,0,'#969a8c');pitOutline(g,.6,surface)
  for(const lane of stuntLanes)laneSurface(g,lane,detail)
  // The broad cross aisle links the public driveway to all three start boxes.
  rect(g,-park.halfWidth,71.8,park.halfWidth*2,10.4,'#495254')
  for(const e of [-50,-22,14,49]){
    rect(g,e,71.7,7.3,.18,thin);rect(g,e,82.1,7.3,.18,thin)
  }
  for(const side of [-1,1]){
    const e=side*(park.halfWidth-1.65)
    curb(g,e,-121,43);curb(g,e,-19,38)
    for(let t=-62;t<110;t+=5){
      rect(g,side*51.7-.085,-t,.17,3.2,thin)
    }
  }
  for(const lane of stuntLanes){launch(g,lane,detail);target(g,lane,detail)}
  const end=-114
  checkered(g,0,end,32,32)
  text(g,'HWASUN',0,end-6.0,6.6,chalk,40)
  text(g,'S T U N T   P A R K',0,end-10.75,3.3,'#a0b2aa',37)
  if(detail){
    for(const e of [-18,18])for(const t of [-93,-54,32,77]){
      rect(g,e-1.1,-t-.055,2.2,.11,seam);rect(g,e-.055,-t-1.1,.11,2.2,seam)
    }
  }
  g.restore()
}

export function paintStuntMap(g,x,z,size,scale){
  if(scale<.03||!visible(x+size/2,z+size/2,size/2))return
  g.save();entry(g,true)
  g.translate(park.x,park.z);g.rotate(park.heading)
  pitOutline(g,0,'#7b8b86');pitOutline(g,1.4,'#374449')
  for(const lane of stuntLanes){
    const x=lane.e,y=-lane.target
    rect(g,x-4.5,-lane.lip,9,lane.lip-lane.rampStart,'#626e6d')
    line(g,[[x,-lane.start],[x,-lane.rampStart]],lane.color,Math.max(.68,.64/scale))
    if(lane.targetRadius)arc(g,x,y,lane.targetRadius*.78,0,TAU,lane.color,Math.max(.95,.72/scale))
    else rect(g,x-4.7,y-.88,9.4,1.76,lane.color)
    if(scale>.36)arrow(g,x,-lane.rampStart+4,2.4,chalk)
  }
  g.restore()
}
