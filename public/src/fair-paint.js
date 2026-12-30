// Terrain tiles carry the paving down the survey grade and into Gwangdeok-ro.
import {fair,fairRides,fairRoads} from './fair.js'
import {dragonLength,dragonRide,dragonZones,nearDragon,trackAt} from './dragon.js'
import {thrillRides} from './thrill.js'
import {bumperRide,court} from './bumper.js'
import {TAU} from './math.js'
const lawn='#81985d',stone='#c6b7a1',border='#9c9580',cream='#e3d6ba',terracotta='#b9856f'
const bounds={left:fair.x-fair.halfWidth-.5,right:1146,top:1360,bottom:1510}
const marks=[...fairRides,...thrillRides,bumperRide]
const visible=(x,z,r)=>x+r>=bounds.left&&x-r<=bounds.right&&z+r>=bounds.top&&z-r<=bounds.bottom
function line(g,points,width,color){
  g.beginPath();for(let i=0;i<points.length;i++)g[i?'lineTo':'moveTo'](...points[i])
  g.lineWidth=width;g.strokeStyle=color;g.stroke()
}
function circle(g,x,z,r,color){
  g.beginPath();g.arc(x,z,r,0,TAU);g.fillStyle=color;g.fill()
}
function oval(g,x,z,rx,rz,color){
  g.beginPath()
  for(let i=0;i<40;i++){
    const a=i*TAU/40;g[i?'lineTo':'moveTo'](x+rx*Math.cos(a),z+rz*Math.sin(a))
  }
  g.closePath();g.fillStyle=color;g.fill()
}
function roundGarden(g,offset,color,north=false){
  const x=(north?998:fair.x-60)+offset,z=(north?1361:fair.z-40)+offset
  const w=(north?56:120)-2*offset,d=(north?49:80)-2*offset,r=6
  g.beginPath();g.moveTo(x+r,z);g.lineTo(x+w-r,z);g.quadraticCurveTo(x+w,z,x+w,z+r)
  g.lineTo(x+w,z+d-r);g.quadraticCurveTo(x+w,z+d,x+w-r,z+d);g.lineTo(x+r,z+d)
  g.quadraticCurveTo(x,z+d,x,z+d-r);g.lineTo(x,z+r);g.quadraticCurveTo(x,z,x+r,z)
  g.closePath();g.fillStyle=color;g.fill()
}
const paths=[[[988,1444],[1046,1444],[1075,1444],[1106,1444]],
  [[1029,1432],[1039,1444],[1030,1463]],[[1048,1444],[1069,1435]],[[1049,1444],[1061,1460],[1064,1474]],
  [[1092,1444],[1092,1457],[1083,1468],[1065,1474]],
  [[1041,1444],[1041,1425]],[[1041,1429],[1030,1429],[1030,1413],[1026,1392],[1026,1384]],
  [[1074,1444],[1074,1462]],[[1010,1380],[1026,1380],[1042,1380]]]
function access(g,map=false){
  const parts=fairRoads[0].points,end=parts[0],edge=[end[0]-6.7,end[1]+.4]
  // End at the edge stripe, preserving the existing lane markings.
  line(g,[edge,parts[1],parts[2]],9.5,map?'#596461':border)
  line(g,[edge,parts[1],parts[2]],8.85,map?'#78807b':'#696e70')
  g.fillStyle=map?'#6c7473':'#a8a398';g.fillRect(1105,1430,21,28)
  g.fillStyle=map?'#525f60':'#72777a';g.fillRect(1105.5,1430.5,20,27)
}
function medallion(g,map){
  const x=1050,z=1444,r=5.8
  circle(g,x,z,r+.3,map?'#92947d':border);circle(g,x,z,r,map?'#507678':'#6d9287')
  const p=(i,r)=>[x+Math.sin(i*TAU/8)*r,z+Math.cos(i*TAU/8)*r]
  for(let i=0;i<8;i++){
    g.beginPath();g.moveTo(x,z)
    g.lineTo(...p(i,i%2?1.77:4.28));g.lineTo(...p(i+1,i%2?4.28:1.77));g.closePath()
    g.fillStyle=i%2?cream:'#eab963';g.fill()
  }
}
function garden(g,map){
  g.fillStyle=map?'#486b5a':lawn;g.fillRect(995,1480,78,31)
  g.fillStyle=map?'#978560':'#bb9d73';g.fillRect(997,1486,36,22)
  oval(g,1015,1494,17,9,map?'#a19775':'#cbb589')
  g.fillStyle=map?'#518481':border;g.fillRect(court.x-16,court.z-11,32,22)
  g.fillStyle=map?'#39576a':stone;g.fillRect(court.x-15,court.z-10,30,20)
  for(const north of [false,true])roundGarden(g,0,map?'#788777':border,north)
  for(const north of [false,true])roundGarden(g,.53,map?'#486b5a':lawn,north)
  g.lineCap='round';g.lineJoin='round'
  const width=[8,4.8,5.2,4.8,4,5,4.5,5.5,6]
  paths.forEach((p,i)=>line(g,p,width[i]+.60,map?'#849084':border))
  paths.forEach((p,i)=>line(g,p,width[i],map?'#8c9688':stone))
  line(g,[[1061,1460],[1055,1470],[1054,1484]],4.5,map?'#8c9688':stone)
  line(g,[[1010,1444],[1015,1465],[1015,1487]],4.8,map?'#8c9688':stone)
  line(g,[[1015,1482],[1054,1482]],4.3,map?'#8c9688':stone)
  circle(g,1050,1444,8.2,map?'#87968b':stone)
  oval(g,1019,1429,11,20,map?'#4c827d':terracotta)
  oval(g,1019,1429,10.5,19.5,map?'#5a7d75':'#c9b49b')
  circle(g,1030,1463,10.3,map?'#b58e76':terracotta);circle(g,1030,1463,9.77,map?'#9c8577':stone)
  oval(g,1069,1427,16,8.2,map?'#ab9a72':terracotta);oval(g,1069,1427,15.43,7.66,map?'#8f9075':stone)
  for(const [x,z,rx,rz] of [[1041,1419,8.4,8.4],[1073,1462,11,8.1],[1026,1380,10.7,10.7]]){
    oval(g,x,z,rx,rz,map?'#91c6b5':'#578984')
    oval(g,x,z,rx-.72,rz-.72,map?'#558477':'#c4b6a3')
    oval(g,x,z,rx-1.4,rz-1.4,map?'#507773':'#a99586')
  }
  medallion(g,map);access(g,map)
}
const rails=Array.from({length:251},(_,i)=>{
  const {x,z}=trackAt(i*dragonLength/250)
  return [x,z]
})
const inversions=dragonZones.map(({from,to})=>Array.from({length:65},(_,i)=>{
  const {x,z}=trackAt(from+(to-from)*i/64)
  return [x,z]
}))
function coaster(g,x,z,r,map){
  if(!nearDragon(x,z,r))return
  g.save()
  g.lineCap='round';g.lineJoin='round'
  line(g,rails,map?6.3:4.3,map?'#233e41':'#918a61')
  line(g,rails,map?3.2:2.7,map?'#74c6b3':'#9b916d')
  if(map)for(const section of inversions)line(g,section,3.4,'#ffbf67')
  const walk=[[990,1444],[980,1444],[971,1452],[943,1452]]
  line(g,walk,8.6,map?'#839b8b':border)
  line(g,walk,7.9,map?'#64917d':stone)
  g.fillStyle=map?'#387b75':'#917660';g.fillRect(938,1438.3,28,11.4)
  const b=dragonRide.board
  circle(g,b.x,b.z,map?1.6:1.02,dragonRide.color)
  if(!map)circle(g,b.x,b.z,.76,'#305356')
  g.restore()
}
export function paintFair(g,x,z,r,detail){
  coaster(g,x,z,r,false)
  if(!visible(x,z,r))return
  g.save();garden(g,false)
  for(let row=0;row<2;row++){
    const zz=row?1453.4:1430.9
    for(let i=0;i<=6;i++){
      const xx=1106+i*3.15
      line(g,[[xx,zz],[xx,zz+3.52]],.12,cream)
      if(i<6)line(g,[[xx+.035,zz+(row?3.52:0)],[xx+3.12,zz+(row?3.52:0)]],.12,cream)
    }
  }
  for(let i=0;i<8;i++)line(g,[[1106.2,1440.83+i*.91],[1108.3,1440.83+i*.91]],.43,cream)
  if(detail){
    g.lineCap='butt'
    for(let i=989;i<1105;i+=2.3)if(Math.abs(i-1050)>7){
      line(g,[[i,1440.22],[i,1447.78]],.035,'#a99f8d')
    }
    for(const ride of marks){
      const b=ride.board
      circle(g,b.x,b.z,.96,ride.color);circle(g,b.x,b.z,.72,'#394f56')
      line(g,[[b.x-.25,b.z+.06],[b.x+.20,b.z+.06],[b.x+.01,b.z-.22]],.10,cream)
    }
  }
  g.restore()
}
export function paintFairMap(g,x,z,size,scale){
  if(scale<.026)return
  coaster(g,x+size/2,z+size/2,size/2,true)
  if(!visible(x+size/2,z+size/2,size/2))return
  g.save();garden(g,true)
  if(scale>.14)for(const r of marks)circle(g,r.board.x,r.board.z,1.48,r.color)
  g.restore()
}
