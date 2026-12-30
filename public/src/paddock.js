import {distance} from './math.js'
import {Mesh} from './mesh.js'
import {drawMount,drawMountContact} from './mount-art.js'
import {mountTypes} from './mounts.js'

const centre={x:1015,z:1497}
export const paddockAnimals=[
  {mount:'pig',x:1008,z:1496,heading:0},
  {mount:'cow',x:1015,z:1496,heading:0},
  {mount:'horse',x:1022,z:1496,heading:0}
]
const rails=[[997,1488,1004,1488],[1026,1488,1032,1488],
  [997,1488,997,1509],[1032,1488,1032,1509],[997,1509,1032,1509]]
const shed={left:1002,right:1028,front:1504.9,back:1509,posts:[1002,1011.5,1018.5,1028]}
const planters=[[1000.5,1489.1],[1029.4,1489.1]]
const bales=[[1003.8,1507.1],[1025.6,1507.3]]
const solid=(id,x,z,width,depth,height)=>({id,height,ring:[x-width/2,z-depth/2,x+width/2,z-depth/2,
  x+width/2,z+depth/2,x-width/2,z+depth/2]})
export const paddockSolids=[
  ...rails.map(([a,b,c,d])=>solid('목장 울타리',(a+c)/2,(b+d)/2,Math.abs(a-c)+.22,Math.abs(b-d)+.22,1.28)),
  solid('목장 입구 간판',1000.5,1488,3.38,.36,2.57),
  solid('외양간 뒤벽',1015,shed.back,26.25,.26,3.21),
  ...[shed.left,shed.right].map(x=>solid('외양간 옆벽',x,(shed.front+shed.back)/2,.25,shed.back-shed.front+.22,1.48)),
  ...shed.posts.map(x=>solid('외양간 기둥',x,shed.front,.26,.26,3.25)),
  ...planters.map(([x,z])=>solid('목장 화단',x,z,3.0,.81,.72)),
  ...bales.map(([x,z])=>solid('건초 더미',x,z,2.59,1.23,1.51))
]
const red='#a34e40',redLight='#c36a52',cream='#f2dfbc',wood='#a77854',
  woodLight='#c3996c',beam='#76523d',roof='#41625e',roofEdge='#35504e',green='#345b52'
function northSign(sign,x,y,z,w,h,label,bg,fg){
  sign([x+w/2,y-h/2,z],[x-w/2,y-h/2,z],[x-w/2,y+h/2,z],[x+w/2,y+h/2,z],label,bg,fg)
}
// A frame with an open centre avoids z-fighting against the letter face
// on mobile depth buffers. The atlas quad supplies the opaque sign face.
function signBoard(m,sign,x,y,z,width,height,label,bg,fg,rim=cream){
  const border=Math.min(.085,height*.1)
  for(const side of [-1,1]){
    m.box(x,y+side*(height/2+border/2),z+.065,width+2*border,border,.17,rim)
    m.box(x+side*(width/2+border/2),y,z+.065,border,height,.17,rim)
  }
  northSign(sign,x,y,z,width,height,label,bg,fg)
}
function fence(m,w){
  const posts=new Set()
  for(const [x,z,ex,ez] of rails){
    const runs=Math.ceil(Math.hypot(ex-x,ez-z)/3.6)
    const at=i=>{
      const px=x+(ex-x)*i/runs,pz=z+(ez-z)*i/runs
      return [px,w.height(px,pz),pz]
    }
    for(let i=0;i<=runs;i++){
      const [x,y,z]=at(i),key=x+'/'+z
      if(!posts.has(key)){
        posts.add(key)
        m.box(x,y+.55,z,.183,1.34,.182,wood)
        m.box(x,y+1.22,z,.212,.092,.212,cream)
      }
      if(i)for(const h of [.47,.96]){
        const [px,py,pz]=at(i-1)
        m.beam([px,py+h,pz],[x,y+h,z],.076,h>.5?woodLight:wood)
      }
    }
  }
}
function roofFace(m,a,b,c,d,color){
  m.quad(a,b,c,d,color)
  m.quad(d,c,b,a,roofEdge)
}
function barnHeight(w){
  return Math.max(...[shed.left,shed.right].flatMap(x=>[shed.front,shed.back].map(z=>w.height(x,z))))
}
const gateLeft=1004,gateRight=1026
function gateCable(world,t){
  const left=world.height(gateLeft,1488),right=world.height(gateRight,1488)
  return [gateLeft+t*(gateRight-gateLeft),left+(right-left)*t+4.82-1.56*t*(1-t),1490.53]
}
export function paddockLampHeads(world){
  const lamps=[1007,1015,1023].map(x=>{
    const [,wire,z]=gateCable(world,(x-gateLeft)/(gateRight-gateLeft))
    return {x,y:wire-.32,z,power:.39}
  })
  const eave=barnHeight(world)
  for(const x of [1012.4,1017.6])lamps.push({x,y:eave+3.94,z:shed.front-1.95,power:.29})
  return lamps
}
// Green enamel shades, rolled rims and a warm opal lens match the painted
// barn. The light uniform uses the same lens centre as the visible geometry.
function workLamp(m,{x,y,z},r){
  const at=(i,a,b)=>[x+r*a*Math.cos(i*Math.PI/4),y+b,z+r*a*Math.sin(i*Math.PI/4)]
  m.box(x,y+.17,z,.094,.13,.094,'#624f3d')
  for(let i=0;i<8;i++){
    const j=i+1
    m.quad(at(i,.19,.16),at(j,.19,.16),at(j,1,.018),at(i,1,.018),green)
    m.quad(at(i,1,.018),at(j,1,.018),at(j,1,-.006),at(i,1,-.006),woodLight)
    m.quad(at(i,1,-.006),at(j,1,-.006),at(j,.35,.037),at(i,.35,.037),'#e4cda3')
    m.quad(at(i,.29,.039),at(j,.29,.039),at(j,.23,-.043),at(i,.23,-.043),'#ffe8b8',5)
    m.tri(at(i,.23,-.043),at(j,.23,-.043),[x,y-.065,z],'#fff2ca',5)
  }
}
function yardLights(m,world){
  const cableColor='#4a5147',heads=paddockLampHeads(world)
  for(const [x,t] of [[gateLeft,0],[gateRight,1]]){
    const base=world.height(x,1488),end=gateCable(world,t),cap=end[1]+.09
    // The timber standards stand on the gate's existing end posts.
    m.box(x,(base+cap)/2,1488,.18,cap-base,.18,beam)
    m.box(x,cap,1488,.246,.095,.246,green)
    m.beam([x,cap-.14,1488],[x,end[1],end[2]+.12],.082,woodLight)
    m.beam([x,cap-1.12,1488],[x,end[1]-.09,end[2]-.26],.062,wood)
  }
  for(let i=0;i<8;i++)m.beam(gateCable(world,i/8),gateCable(world,(i+1)/8),.020,cableColor)
  for(const [i,head] of heads.entries()){
    const {x,y,z}=head
    if(i<3)m.beam([x,y+.32,z],[x,y+.217,z],.021,cableColor)
    else{
      const fascia=shed.front-.77
      m.box(x,y-.64,fascia,.19,.19,.09,green)
      m.beam([x,y-.64,fascia],[x,y+.22,fascia-.28],.039,beam)
      m.beam([x,y+.22,fascia-.28],[x,y+.22,z],.035,beam)
      m.beam([x,y-.47,fascia-.06],[x,y+.21,z+.18],.025,woodLight)
    }
    workLamp(m,head,i<3?.235:.295)
  }
}
function barn(m,w,sign){
  const {left,right,front,back,posts}=shed
  const y=barnHeight(w)
  const mid=(back+front)/2,boards=48
  // The walking surface follows the surveyed field. A level slab would
  // hide the animals' feet at its western end.
  for(let x=left-.14;x<right+.14;x+=2){
    const ex=Math.min(right+.14,x+2),n=front-.28,s=back+.07
    const point=(a,b)=>[a,w.height(a,b)+.009,b]
    m.quad(point(x,n),point(x,s),point(ex,s),point(ex,n),'#bca986')
  }
  const low=Math.min(...[left,right].flatMap(x=>[front,back].map(z=>w.height(x,z))))-.045
  m.box(1015,(low+y+.17)/2,back,26.17,y+.17-low,.25,'#9f957e')
  m.box(1015,y+1.53,back,26.1,3.13,.21,red)
  for(let i=0;i<=boards;i++){
    const x=left+(right-left)*i/boards
    m.box(x,y+1.65,back-.123,.044,2.94,.063,i%3?redLight:'#95453c')
  }
  for(const side of [left,right]){
    m.box(side,y+.63,mid,.19,1.42,back-front,red)
    m.box(side,y+1.39,mid,.25,.14,back-front+.10,cream)
    m.box(side,y+2.76,back,.25,.86,.26,cream)
  }
  for(const x of posts){
    const heel=w.height(x,front)-.04,cap=y+3.20
    m.box(x,(cap+heel)/2,front,.255,cap-heel,.255,cream)
    m.box(x,(y+.64+heel)/2,front,.29,y+.64-heel,.29,green)
    for(const side of [-1,1])if(x+side>left&&x+side<right)
      m.beam([x,y+2.32,front],[x+side*.91,y+3.08,front],.081,woodLight)
  }
  for(const z of [front,back])m.box(1015,y+3.15,z,26.5,.28,.32,cream)
  const L=left-.49,R=right+.49,N=front-.72,S=back+.56,e=y+3.30,peak=y+4.61
  roofFace(m,[L,e,N],[L,peak,mid],[R,peak,mid],[R,e,N],roof)
  roofFace(m,[L,peak,mid],[L,e,S],[R,e,S],[R,peak,mid],'#51716b')
  m.box(1015,peak,mid,R-L+.05,.12,.12,roofEdge)
  for(const z of [N,S])m.box(1015,e-.035,z,R-L+.03,.19,.10,green)
  for(let x=L+.36;x<R;x+=.73){
    m.beam([x,e+.027,N],[x,peak+.024,mid],.019,'#789084')
    m.beam([x,peak+.024,mid],[x,e+.027,S],.019,'#789084')
  }
  for(const x of [L,R]){
    m.tri([x,e,N],[x,peak,mid],[x,e,S],red)
    m.tri([x,e,S],[x,peak,mid],[x,e,N],red)
    m.beam([x,e,N],[x,peak,mid],.079,cream)
    m.beam([x,peak,mid],[x,e,S],.079,cream)
    m.beam([x,e,mid],[x,peak,mid],.063,cream)
  }
  const labelZ=N-.29
  for(const side of [-1,1])m.beam([1015+side*2.7,e,N],[1015+side*2.7,y+2.67,labelZ+.12],.065,wood)
  signBoard(m,sign,1015,y+2.89,labelZ,6.66,1.15,'별빛 목장',green,cream,woodLight)
  // Three simple nameboards match the left-to-right order from inside the shed.
  for(const a of paddockAnimals){
    signBoard(m,sign,a.x,y+1.96,back-.51,1.50,.42,mountTypes[a.mount].name,red,cream)
  }
}
function hay(m,x,y,z,w,h,d,tone){
  // Bevelled corners and two vertical twine loops keep the cut ends distinct.
  const p=(side,level,i)=>{
    const dx=side*(w/2-(i===0||i===3?.11:0)),dz=[-d/2,-d/2+.12,d/2-.12,d/2][i]
    return [x+dx,y+level*h,z+dz]
  }
  const ring=[p(-1,0,0),p(1,0,0),p(1,0,1),p(1,0,2),p(1,0,3),p(-1,0,3),p(-1,0,2),p(-1,0,1)]
  const top=ring.map(([x,y,z])=>[x,y+h,z])
  for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length
    m.quad(ring[j],ring[i],top[i],top[j],i%2?'#be934a':tone)
    m.tri([x,y+h,z],top[j],top[i],'#e0bc70')
  }
  for(const side of [-1,1]){
    const a=x+side*w*.255
    for(const edge of [-1,1])m.box(a,y+h/2,z+edge*d*.501,.037,h+.008,.016,'#948351')
    m.box(a,y+h+.005,z,.037,.019,d,'#a08e58')
  }
  for(let i=0;i<6;i++){
    const a=x-w*.36+(i%3)*w*.23,b=y+h*(i<3?.31:.72)
    m.beam([a,b,z-d*.506],[a+w*.12,b+.022,z-d*.506],.008,'#c69e56')
  }
}
function trough(m,x,y,z){
  m.box(x,y+.15,z,2.62,.26,.60,beam)
  m.box(x,y+.38,z,2.94,.38,.73,wood)
  m.box(x,y+.59,z,3.00,.10,.81,woodLight)
  m.box(x,y+.645,z,2.79,.04,.62,'#63543c')
  for(let i=0;i<10;i++){
    const a=x-1.24+i*.273,b=z+.15*Math.sin(i*2.7),h=.84+.09*Math.sin(i*2.19)
    m.beam([a,y+.63,b],[a+.025,y+h,b],.018,'#5b8055')
    m.tri([a,y+.70,b],[a-.11,y+.73,b-.045],[a-.14,y+.82,b-.04],'#698b58')
    const color=['#dfa64d','#d67d66','#edd5a4'][i%3]
    for(let j=0;j<5;j++){
      const t=j*Math.PI*.4,u=t+.82
      m.tri([a,y+h-.025,b],[a+Math.sin(t)*.075,y+h+.025,b+Math.cos(t)*.075],
        [a+Math.sin(u)*.075,y+h+.025,b+Math.cos(u)*.075],color)
    }
  }
}
function fixtures(m,w,sign){
  for(const [x,z] of bales){
    const y=w.height(x,z)
    for(const d of [-1,1])hay(m,x+d*.63,y,z,1.25,.63,1.14,'#d1a755')
    hay(m,x+.09,y+.64,z+.014,1.29,.62,1.12,'#caa257')
  }
  for(const [x,z] of planters)trough(m,x,w.height(x,z),z)
  const x=1000.5,z=1488,y=w.height(x,z)
  for(const d of [-1,1])m.box(x+d*1.38,y+1.13,z,.18,2.39,.18,beam)
  signBoard(m,sign,x,y+1.81,z-.20,2.98,.77,'별빛 목장',green,cream,woodLight)
  m.box(x,y+2.32,z,3.38,.12,.36,roofEdge)
  for(const dx of [-1,1]){
    m.box(x+dx*1.38,y+2.43,z,.14,.20,.15,'#ffde9d',5)
    m.box(x+dx*1.38,y+2.55,z,.27,.067,.26,green)
  }
}
// Fixed resting poses can share a single draw call per animal, including its
// four planted feet. Dynamic mounts use the same model and joint builders.
function restingAnimal(mesh,w,animal){
  const pieces=new Map()
  const builder={geometry(key,build){
    if(!pieces.has(key)){const part=new Mesh();build(part);pieces.set(key,part)}
    return pieces.get(key)
  },r:{push(part,model){
    const point=i=>{
      const j=i*6,x=part.f[j],y=part.f[j+1],z=part.f[j+2]
      return [0,1,2].map(k=>model[12+k]+model[k]*x+model[4+k]*y+model[8+k]*z)
    }
    for(let i=0;i<part.count;i+=3)mesh.tri(point(i),point(i+1),point(i+2),part.u[i*6+4],part.u[i*6+3]>>>24)
  }}}
  drawMount(builder,w,{...animal,y:w.height(animal.x,animal.z)},false,true)
}
export function drawPaddock(actors,w,player){
  const d=distance(player,centre)
  if(d>310)return
  const yard=actors.geometry('paddock-stable',m=>{
    const sign=actors.atlas.writer(m,true)
    fence(m,w);barn(m,w,sign);fixtures(m,w,sign);yardLights(m,w)
  })
  actors.r.push(yard,undefined,d<130)
  if(d>100)return
  for(const animal of paddockAnimals){
    if(player.mount===animal.mount)continue
    drawMountContact(actors,w,animal)
    const shape=actors.geometry('paddock-resting-'+animal.mount,m=>restingAnimal(m,w,animal))
    actors.r.push(shape,undefined,d<72)
  }
}
