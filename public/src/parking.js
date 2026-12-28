// Game parking bays outside the carriageways. The church register lists eight spaces.
// Game parking measures follow the visible rows, with the driveway kept clear.
import {inRing} from './math.js'

export const marketPosts=[-218.5,-212.5,-208.1]
const paving=[
  [-264,774,-239,821],[-267,803.3,-212,813.4],[-248,797,-189,814.5],[-201.45,782,-188,799],
  [-220,812,-212,836]
]
// The service lane meets Seoyang-ro at (-239.9, 832.3). Its splayed
// corners follow the surveyed edge into the turning aisle.
const mouths=[
  [-244.1,824.7,-232.6,826.8,-233.9,823.0,-231.7,810.2,-228.8,807.2,-242.5,807.2,-239.3,810.2,-241.6,822.3],
  [-222.1,828.7,-209.9,830.9,-212,827.6,-212,814.1,-220,814.1,-220,825.8]
]
// A service lane can have a nearer centreline while a tyre is still on the
// outer traffic lane. Include that half-carriageway in the apron surface.
const roadFront=[-266,820.37,-201.6,832.0,-202.85,839,-267.25,827.37]
const marketBays=Array.from({length:8},(_,i)=>({x:-262+i*2.75,z:816,heading:0,
  type:i===2?'morning':i===5?'sonata':null,length:5.3}))
const onMarket=(x,z,r)=>Math.abs(x+227.5)<=r+40&&Math.abs(z-805)<=r+32
export const marketPaved=(x,z)=>x>=-267&&x<=-188&&z>=774&&z<=839&&
  (paving.some(([l,n,r,s])=>x>=l&&x<=r&&z>=n&&z<=s)||mouths.some(ring=>inRing(ring,x,z))||inRing(roadFront,x,z))
export const marketGrounds=(x,z)=>x>=-269&&x<=-185&&z>=772&&z<=835

function fillMouth(g,ring){
  g.beginPath();g.moveTo(ring[0],ring[1])
  for(let i=2;i<ring.length;i+=2)g.lineTo(ring[i],ring[i+1])
  g.closePath();g.fill()
}
function drawMarketBays(g,color){
  // Open the north end of each stall onto the manoeuvring aisle.
  g.strokeStyle=color;g.lineWidth=.115;g.beginPath()
  for(const {x,z,length} of marketBays){
    g.moveTo(x-1.35,z-length/2);g.lineTo(x-1.35,z+length/2)
    g.lineTo(x+1.35,z+length/2);g.lineTo(x+1.35,z-length/2)
  }
  g.stroke()
}
export function paintMarketMap(g,x,z,size,scale){
  if(scale<.5||!onMarket(x+size/2,z+size/2,size/2))return
  g.fillStyle='#536061'
  g.fillRect(-265,803.3,51,16.2)
  for(const ring of mouths)fillMouth(g,ring)
  if(scale>=1)drawMarketBays(g,'#96a3a0')
}
export function paintMarket(g,x,z,r){
  if(!onMarket(x,z,r))return
  g.fillStyle='#8b9f6c'
  g.fillRect(-239,814.5,43,11)
  g.fillStyle='#818483'
  for(const [a,n,c,s] of paving)g.fillRect(a,n,c-a,s-n)
}

// Paint over the generic road kerbs and edge stripes at both aprons.
// Each apron ends at the edge of the driving lane.
export function paintMarketEntrances(g,x,z,r,detail){
  if(!onMarket(x,z,r))return
  g.fillStyle='#818483'
  for(const ring of mouths)fillMouth(g,ring)
  if(!detail)return
  drawMarketBays(g,'#eeeade')
  for(const [cx,cz,angle] of [[-235.9,821.2,.18],[-216,820.6,0],[-225.1,810.2,-Math.PI/2]]){
    g.save();g.translate(cx,cz);g.rotate(angle)
    g.fillStyle='#ebe8d9';g.fillRect(-.14,-.52,.28,2.5)
    g.beginPath();g.moveTo(0,-2);g.lineTo(-.70,-.4);g.lineTo(.70,-.4);g.closePath();g.fill()
    g.restore()
  }
}

export const bays=[
  ...marketBays,
  {x:1119.4,z:330.25,heading:Math.PI,type:'suv',length:6.4},
  {x:1119.4,z:323.6,heading:Math.PI,type:'morning',length:6.4},
  ...[{x:-108,type:null},{x:-99,type:'countryman'},{x:-82,type:'sportage'},{x:-75,type:'rexton'},
      {x:-19,type:'morning'},{x:18,type:'x5'},{x:27,type:null}].map(({x,type})=>({
    x,z:770.16+(x+43)*.009,
    heading:-Math.PI/2+.009,type,length:6.3
  })),
  ...['sport',null,'x5',null].map((type,i)=>({
    x:-175.35,z:612.95+i*2.8,heading:Math.PI/2,type,length:5.45
  })),
  ...[null,'morning',null,'countryman'].map((type,i)=>({
    x:-168.55+i*2.75,z:614.45,heading:i===1?0:Math.PI,type,length:5.3
  }))
]

// Visible solids on the church lot, shared by the model and collision queries.
const posts=[611.55,617.15,622.75]
const poles=[[-149.4,585.7],[-156.4,611.3],[-148.2,642.4]]
export const marketSign={x:-231.35,z:822.65,width:.56,depth:1.08,height:3.15}
export const forecourtSolids=[
  [marketSign.x,marketSign.z,marketSign.width,marketSign.depth,marketSign.height],
  ...marketPosts.map(x=>[x,798.45,.22,.22,.83]),
  [-178.45,617.15,.11,11.42,2.37],[-180.42,614.15,3.42,4.92,2.57],
  ...posts.map(z=>[-172.36,z,.12,.12,2.8]),
  ...poles.map(([x,z])=>[x,z,.26,.26,9.35])
]

export function buildMarketSign(m,w,sign){
  const {x,z,width,depth,height}=marketSign,y=w.height(x,z)
  m.box(x,y+.10,z,width,.24,depth,'#888b80')
  m.box(x,y+height*.5,z,.18,height,depth*.69,'#697774',6)
  m.box(x,y+2.25,z,.30,1.80,depth,'#24625b')
  for(const side of [-1,1]){
    const point=(u,h)=>[x+side*.156,y+h,z-side*u]
    sign(point(-.46,2.12),point(.46,2.12),point(.46,3.02),point(-.46,3.02),'P','#24625b','#faf8e8',true)
    sign(point(-.52,1.62),point(.52,1.62),point(.52,1.99),point(-.52,1.99),'주차장','#24625b','#faf8e8',true)
  }
}

export function buildForecourt(m,w){
  const at=(x,z,h)=>[x,w.height(x,z)+h,z]
  const steel='#677178',roof='#e5e5dc'
  const beam=(a,b,r,c=steel)=>m.beam(a,b,r,c,6)
  const box=(x,z,h,a,b,d,c,mat=0)=>m.box(...at(x,z,h),a,b,d,c,mat)
  const panel=(x,z)=>at(x,z,2.48+(x+178.45)*.073)
  // West-facing back wall, open parking bays. A thin folded sheet on angle iron.
  box(-178.45,617.15,1.11,.11,2.55,11.42,'#5c6568')
  for(const x of [-178.45,-172.36]){
    beam(panel(x,611.35),panel(x,622.95),.079)
    for(const z of posts)beam(at(x,z,-.13),panel(x,z),.06)
  }
  for(const z of posts)beam(panel(-178.7,z),panel(-172.02,z),.068)
  const a=panel(-178.64,611.3),b=panel(-171.99,611.3),c=panel(-171.99,623),d=panel(-178.64,623)
  m.quad(a,d,c,b,roof);m.quad(a,b,c,d,'#999f9f')
  for(let i=0;i<=45;i++){
    const z=611.3+i*.26
    beam(panel(-178.64,z),panel(-171.99,z),.027,'#c1c6c7')
    box(-178.38,z,1.22,.035,2.38,.046,'#495457')
  }
  box(-180.42,614.15,1.18,3.42,2.7,4.92,'#d1d2cc')
  box(-180.42,614.15,2.58,3.75,.16,5.25,'#517681')
  box(-180.61,616.65,1.03,1.23,2.11,.12,'#899d9f')
  box(-180.61,616.72,1.53,.95,.71,.04,'#425e64',2)
  // Field rows, weathered black-and-yellow pole guards and sagging service wires.
  for(let i=0;i<5;i++)for(let k=0;k<30;k++){
    const x=-178.4+k*.82,z=605.4+i*1.12,t=(i*29+k*17)%7
    if(t===4)continue
    const base=at(x,z,.03),h=.21+t*.031
    for(let j=0;j<6;j++){
      const angle=t+j*Math.PI/3,r=.31+.052*Math.sin(t+j*2)
      const leaf=(u,v)=>[x+Math.sin(angle+u)*r,base[1]+h*v,z+Math.cos(angle+u)*r]
      m.quad(base,leaf(-.59,.56),leaf(.04,1),leaf(.57,.73),['#587738','#506532','#6f893c'][(t+j)%3],15)
    }
  }
  for(const [i,[x,z]] of poles.entries()){
    box(x,z,4.52,.25,9.69,.25,'#a3a197')
    for(let j=0;j<9;j++)box(x,z,.29+.158*j,.276,.161,.276,j%2?'#e2b534':'#373937')
    box(x,z,8.63,1.83,.13,.14,steel,6)
    for(const u of [-.72,.72]){
      box(x+u,z,8.79,.14,.28,.14,'#d9e0dc',6)
      if(!i)continue
      const [px,pz]=poles[i-1]
      const wire=t=>at(px+u+(x-px)*t,pz+(z-pz)*t,8.91-2.6*t*(1-t))
      for(let j=0;j<6;j++)beam(wire(j/6),wire((j+1)/6),.021,'#333839')
    }
  }
  for(let k=0;k<48;k++){
    const x=-179+k*.79,z=661.7-(x+179)*.4095
    if(w.nearest(x,z,3.15,s=>s.kind>0))continue
    const h=.21+(k*13%11)*.045
    m.tri(at(x-.53,z,0),at(x+.36,z-.33,0),at(x+.1,z-.19,h),k%2?'#728041':'#7e8849',15)
  }
}

export function paintParking(g,x,z,r){
  if(Math.abs(x+162)<r+21&&Math.abs(z-633)<r+27){
    g.fillStyle='#bcb7a6'
    g.beginPath();g.moveTo(-182,611);g.lineTo(-144,611);g.lineTo(-144,644)
    g.lineTo(-152,651);g.lineTo(-180,660);g.closePath();g.fill()
    g.fillStyle='#a59c89';g.fillRect(-178.8,611.2,6.85,12)
    g.fillStyle='#907352';g.fillRect(-179.6,604.41,26.34,6.5)
    for(let i=0;i<5;i++){
      g.fillStyle='#6e593d';g.fillRect(-179.6,605.17+i*1.12,26.34,.53)
    }
    g.fillStyle='#686961';g.fillRect(-148.8,612.6,.38,28.85)
    g.fillStyle='#9b9b8b'
    for(let k=0;k<115;k++)g.fillRect(-148.79,612.68+k*.25,.36,.088)
    for(const [cx,cz] of [[-151.1,635.6],[-159.3,621.95]]){
      g.fillStyle='#64675f';g.beginPath();g.arc(cx,cz,.44,0,Math.PI*2);g.fill()
      g.fillStyle='#77796f';g.beginPath();g.arc(cx,cz,.33,0,Math.PI*2);g.fill()
    }
  }
  if(Math.abs(x-1119)<r+4&&Math.abs(z-327)<r+10){
    g.fillStyle='#9b9c99';g.fillRect(1117.15,319,4.25,17.1)
  }
  if(Math.abs(x+43)<r+14&&Math.abs(z-766)<r+11){
    g.fillStyle='#a7a29b';g.fillRect(-54.2,755.1,22.1,17.4)
    // Leave room for the two gate lanes. The public-street crossing is drawn
    // after the mapped driveway by roadArt, so its stripes remain visible.
    g.fillStyle='#92928d';g.fillRect(-49.15,755.1,12.85,17.0)
  }
  for(const bay of bays){
    if(marketBays.includes(bay))continue
    if(Math.abs(x-bay.x)>r+4||Math.abs(z-bay.z)>r+4)continue
    g.save();g.translate(bay.x,bay.z);g.rotate(-bay.heading)
    g.lineWidth=.095;g.strokeStyle='#e9e6d8';g.strokeRect(-1.30,-bay.length/2,2.6,bay.length)
    g.restore()
  }
}
