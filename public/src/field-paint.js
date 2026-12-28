import {field,fieldPoint,trainingLanes} from './airfield.js'

const paint='#eeeae0',taxiYellow='#e7b64f',asphalt='#484e50'
const serviceLanes=trainingLanes.filter(lane=>lane.id==='entry'||lane.id==='service')
const outerPoints=[...serviceLanes.flatMap(lane=>lane.points),
  ...[[-146,-16],[-146,77],[146,-16],[146,77]].map(([t,e])=>{
    const {x,z}=fieldPoint(t,e)
    return [x,z]
  })]
const bounds={
  left:Math.min(...outerPoints.map(p=>p[0]))-6,right:Math.max(...outerPoints.map(p=>p[0]))+6,
  top:Math.min(...outerPoints.map(p=>p[1]))-6,bottom:Math.max(...outerPoints.map(p=>p[1]))+6
}
function visible(x,z,r){
  return x+r>=bounds.left&&x-r<=bounds.right&&z+r>=bounds.top&&z-r<=bounds.bottom
}
function line(g,points,color,width){
  g.beginPath()
  for(const [i,[x,y]] of points.entries()){
    if(i===0)g.moveTo(x,y)
    else g.lineTo(x,y)
  }
  g.lineWidth=width;g.strokeStyle=color;g.stroke()
}
function ring(g,x,y,r,color,width){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI)
  g.lineWidth=width;g.strokeStyle=color;g.stroke()
}
function access(g,mapScale=0){
  g.lineJoin='round';g.lineCap='round'
  for(const lane of serviceLanes){
    const width=mapScale?Math.max(lane.width,1.25/mapScale):lane.width
    line(g,lane.points,mapScale?'#35444a':'#8b8a80',width+.65)
    line(g,lane.points,mapScale?'#8e9991':'#6a6e6b',width)
  }
  g.lineCap='butt'
}

// Numerals use measured strokes in metres so tiled ground and close road ink
// always agree, including when no fonts have loaded.
const numbers={
  1:[[[.7,2.1],[2.1,.7],[2.1,8.3]]],
  2:[[[.6,1.6],[1.35,.7],[3.35,.7],[4.1,1.5],[4.1,3.2],[.7,7.5],[.7,8.3],[4.2,8.3]]],
  3:[[[.6,.7],[4.15,.7],[4.15,2.25],[2.10,4.05],[3.4,4.05],[4.15,4.9],[4.15,7.5],[3.4,8.3],[.6,8.3]]],
  4:[[[3.4,.65],[.6,5.25],[.6,5.85],[4.7,5.85]],[[3.4,.65],[3.4,8.4]]]
}
function runwayEnd(g,number,detail){
  g.fillStyle=paint
  g.fillRect(-14,142,28,.72)
  for(const side of [-1,1]){
    for(let i=0;i<4;i++)g.fillRect(side*(2.5+i*3.05)-.69,129.5,1.38,9.4)
    g.fillRect(side*6.25-.78,77,1.56,9)
    if(detail){
      // Rubber laid down by the main wheels just beyond the touchdown marks.
      for(let i=0;i<18;i++){
        const x=side*(.98+(i*17%37)*.048)
        const y=58+(i*19%41),length=5+(i*13%18)
        line(g,[[x,y],[x+side*.07,y-length*.65],[x+side*.03,y-length]],
          ['#424749','#3d4345','#404648'][i%3],.055+.03*(i%3))
      }
    }
  }
  g.save();g.translate(-5.05,110.3);g.lineCap='square';g.lineJoin='bevel'
  for(const digit of number){
    for(const stroke of numbers[digit])line(g,stroke,paint,1)
    g.translate(5.9,0)
  }
  g.restore()
}
function runway(g,detail){
  g.fillStyle='#8c8980';g.fillRect(-15.55,-145.55,31.1,291.1)
  g.fillStyle=asphalt;g.fillRect(-15,-145,30,290)
  if(detail){
    // Adjacent paving passes reflect slightly differently along the runway.
    g.fillStyle='#4c5152';g.fillRect(-14.7,-145,4.8,290)
    g.fillStyle='#464c4e';g.fillRect(4.9,-145,4.8,290)
    g.fillStyle='#41484a'
    for(const offset of [-9.9,-4.85,4.9,9.7])g.fillRect(offset,-145,.045,290)
  }
  g.fillStyle=paint
  g.fillRect(-14.1,-142,.3,284)
  g.fillRect(13.8,-142,.3,172.8)
  g.fillRect(13.8,39.2,.3,102.8)
  for(let y=-98;y<=98;y+=21)g.fillRect(-.19,y,.38,10)
  runwayEnd(g,'14',detail)
  g.save();g.rotate(Math.PI);runwayEnd(g,'32',detail);g.restore()
}
function helipad(g,map=false){
  const x=55,y=50
  g.fillStyle=map?'#506268':'#797e78'
  g.beginPath();g.arc(x,y,12.15,0,2*Math.PI);g.fill()
  ring(g,x,y,11.65,map?'#e4d99e':taxiYellow,.55)
  g.fillStyle=map?'#f2ecd5':paint
  for(const dx of [-3.5,2.3])g.fillRect(x+dx,y-4.7,1.2,9.4)
  g.fillRect(x-2.3,y-.62,4.6,1.24)
}
function apron(g,detail){
  g.fillStyle='#9a9c91';g.fillRect(15,-15,61,108)
  if(detail){
    // Shade and joint each concrete slab, following the same world grid across tiles.
    const slabs=['#9d9e95','#a4a39a','#a0a298','#a3a49a','#9c9e95']
    for(let e=15,i=0;e<76;e+=8.3,i++){
      for(let y=-15,j=0;y<93;y+=9,j++){
        g.fillStyle=slabs[(i*17+j*13)%slabs.length]
        g.fillRect(e+.055,y+.055,Math.min(8.3,76-e)-.1,Math.min(9,93-y)-.1)
      }
    }
  }
  g.fillStyle=taxiYellow
  g.fillRect(72,-12,.15,60)
  g.fillRect(27,67,.21,23)
  for(const end of [67,90])g.fillRect(25.5,end,3.2,.18)
  // Lead-in from the runway and a stand centreline on the hangar apron.
  g.beginPath();g.moveTo(.4,12);g.bezierCurveTo(.4,28,9,35,23,35)
  g.lineTo(35,35);g.quadraticCurveTo(40,35,40,40);g.lineTo(40,75)
  g.quadraticCurveTo(40,79,44,79);g.lineTo(52,79)
  g.strokeStyle=taxiYellow;g.lineWidth=.26;g.stroke()
  if(detail){
    // A pair of solid and dashed bars delineates the apron hold position.
    for(let i=0;i<4;i++){
      g.setLineDash(i<2?[]:[.95,.63])
      line(g,[[18+i*.37,30.8],[18+i*.37,39.2]],taxiYellow,.16)
    }
    g.setLineDash([])
    for(const end of [30.8,39.2])g.fillRect(17.8,end,1.45,.11)
  }
  helipad(g)
}
function rangeFloor(g,detail){
  g.fillStyle='#a39473';g.fillRect(24,-125,50,66)
  g.fillStyle='#b8a27d';g.fillRect(24.7,-124.4,48.6,43.4)
  if(detail){
    for(let i=0;i<50;i++){
      const x=25+(i*113%451)/10,y=-123+(i*67%394)/10
      line(g,[[x,y],[x+1.1+(i%4)*.45,y+.05]],i%3?'#ae9875':'#c0ac89',.04+(i%3)*.03)
    }
  }
  g.fillStyle='#545756';g.fillRect(24,-81,50,22)
  g.fillStyle='#e5cb87';g.fillRect(24.8,-80.7,48.4,.27)
  for(const x of [25.45,72.4]){
    g.fillStyle=paint;g.fillRect(x,-120,.2,37.5)
    for(const y of [-120,-110,-100,-90])g.fillRect(x<30?x:x-1.2,y,1.4,.17)
  }
  for(const e of [35,49,63]){
    g.fillRect(e-2.75,-78.3,.16,3.9);g.fillRect(e+2.6,-78.3,.16,3.9)
    g.fillRect(e-2.75,-74.55,1.05,.16);g.fillRect(e+1.71,-74.55,1.05,.16)
  }
}
export function paintField(g,x,z,r,detail){
  if(!visible(x,z,r))return
  g.save()
  access(g)
  g.translate(field.x,field.z);g.rotate(field.heading)
  runway(g,detail);apron(g,detail);rangeFloor(g,detail)
  g.restore()
}

export function paintFieldMap(g,x,z,size,scale){
  if(scale<.03||!visible(x+size/2,z+size/2,size/2))return
  g.save()
  access(g,scale)
  g.translate(field.x,field.z);g.rotate(field.heading)
  g.fillStyle='#72807d';g.fillRect(15,-15,61,108)
  g.fillStyle='#88785c';g.fillRect(24,-125,50,66)
  g.fillStyle='#4f5c5b';g.fillRect(24,-81,50,22)
  g.fillStyle='#3e5058';g.fillRect(-15,-145,30,290)
  g.strokeStyle='#9eafb1';g.lineWidth=Math.max(.55,.55/scale);g.strokeRect(-15,-145,30,290)
  g.fillStyle='#dce9e0'
  for(let y=-118;y<=118;y+=33)g.fillRect(-.9,y,1.8,15)
  if(scale>=.125)helipad(g,true)
  g.restore()
}
