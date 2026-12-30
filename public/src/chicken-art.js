import {vehicleFrame} from './actors.js'
import {TAU,distance,pose,multiply,clamp} from './math.js'
import {chickenCart,chickenRecipient,chickenStops,chickenVehicle,CHICKEN_RADIUS} from './chicken.js'

const cherry='#a83732',paper='#fff1c6',mustard='#ffbb46',brass='#bb853e'
const charcoal='#303937',steel='#9aaba9',wood='#9c643f'

function oval(m,x,y,z,rx,ry,rz,color,mat=0,sides=10){
  const rows=6
  const point=(i,j)=>{
    const a=i*TAU/sides,b=(j/rows-.5)*Math.PI
    return [x+rx*Math.cos(a)*Math.cos(b),y+ry*Math.sin(b),z+rz*Math.sin(a)*Math.cos(b)]
  }
  for(let j=0;j<rows;j++)for(let i=0;i<sides;i++){
    const a=point(i,j),b=point(i,j+1),c=point(i+1,j+1),d=point(i+1,j)
    if(j===0)m.tri(a,b,c,color,mat)
    else if(j===rows-1)m.tri(a,b,d,color,mat)
    else m.quad(a,b,c,d,color,mat)
  }
}
function drumstick(m,x,y,z,k){
  const bone='#fae7ba'
  m.beam([x+.025*k,y+.01*k,z],[x+.47*k,y+.37*k,z],.082*k,bone)
  oval(m,x+.47*k,y+.41*k,z,.10*k,.09*k,.10*k,bone,0,7)
  oval(m,x+.52*k,y+.32*k,z,.092*k,.087*k,.1*k,bone,0,7)
  oval(m,x-.05*k,y-.035*k,z,.32*k,.235*k,.22*k,'#ce782d',0,10)
  oval(m,x-.19*k,y+.034*k,z+.13*k,.11*k,.08*k,.05*k,'#e6a24a',0,6)
  oval(m,x+.012*k,y+.081*k,z+.135*k,.13*k,.074*k,.069*k,'#f0b25e',0,6)
}
function frontSign(sign,x,y,z,w,h,text,bg,fg=paper){
  sign([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],text,bg,fg)
}
function chickenMascot(m){
  const x=-1.28,y=3.44,z=.16
  oval(m,x,y,z,.49,.47,.37,'#ffe1a1')
  oval(m,x+.07,y+.39,z+.05,.32,.36,.295,paper)
  for(const [dx,dy] of [[-.10,.68],[.05,.73],[.18,.70]])oval(m,x+dx,y+dy,z+.055,.098,.155,.09,cherry)
  for(const side of [-1,1]){
    oval(m,x+.07+side*.147,y+.45,z+.302,.04,.049,.039,charcoal,0,8)
    oval(m,x+side*.408,y-.005,z+.07,.18,.22,.12,mustard,0,8)
    m.beam([x+side*.16,y-.34,z+.03],[x+side*.17,y-.49,z+.07],.038,brass)
    m.beam([x+side*.17,y-.49,z+.07],[x+side*.17,y-.49,z+.18],.034,brass)
  }
  const tip=[x+.075,y+.329,z+.526],bill=[x-.03,y+.38,z+.304],right=[x+.18,y+.38,z+.304],base=[x+.07,y+.28,z+.315]
  m.tri(right,bill,tip,mustard);m.tri(bill,base,tip,'#e89b40');m.tri(base,right,tip,'#e89b40')
}

export function buildChickenCart(m,sign){
  // A small towable market trailer. The serving window faces the pavement.
  m.box(0,.40,0,4.22,.19,1.84,charcoal,6)
  for(const x of [-1.55,1.55])for(const z of [-.73,.73]){
    oval(m,x,.28,z,.235,.27,.125,'#303338',0,10)
    oval(m,x,.28,z+Math.sign(z)*.098,.125,.125,.04,'#a4ada9',6,9)
  }
  m.box(0,.86,0,4.15,.83,1.73,cherry)
  m.box(0,1.32,.06,4.36,.105,1.96,steel,6)
  m.box(0,.55,.872,4.11,.12,.028,brass,6)
  for(let i=0;i<18;i++)m.box(-2.01+i*.236,.858,.872,.026,.46,.025,'#bc5640')
  m.box(0,1.89,-.81,4.11,1.14,.11,'#6c5040')
  for(const x of [-2,2])for(const z of [-.80,.80])m.box(x,1.91,z,.079,1.17,.079,steel,6)
  m.box(-.90,1.62,-.682,1.84,.39,.12,'#4b4440')
  m.box(-.9,1.87,-.61,2.01,.066,.32,steel,6)
  for(let i=0;i<5;i++)m.box(-1.61+i*.31,2.02,-.58,.165,.24,.145,[cherry,paper,mustard][i%3])
  for(const x of [-1.30,-.48]){
    m.box(x,1.435,.33,.74,.12,.5,steel,6)
    m.box(x,1.500,.33,.65,.025,.41,'#493b31')
    for(let i=0;i<4;i++)drumstick(m,x-.21+(i%2)*.30,1.548,.21+Math.floor(i/2)*.21,.28)
  }
  m.box(1.28,1.55,.40,.54,.36,.44,'#efe4ba')
  m.box(1.28,1.76,.40,.59,.055,.48,cherry)
  m.box(-1.55,1.17,1.02,1.01,.077,.31,wood)
  m.box(.21,2.46,-.04,4.59,.15,2.05,paper)
  // Pitched fabric panels and a scalloped valance under the eaves.
  const n=12,w=4.59/n
  for(let i=0;i<n;i++){
    const a=-2.10+i*w,b=a+w,col=i%2?paper:cherry
    m.quad([a,2.42,1.29],[b,2.42,1.29],[b,2.72,-.91],[a,2.72,-.91],col)
    m.box((a+b)/2,2.34,1.294,w,.15,.026,col)
    const center=[(a+b)/2,2.27,1.31]
    for(let j=0;j<6;j++){
      const arc=k=>[(a+b)/2+w*.5*Math.cos(k*Math.PI/6),2.27-.10*Math.sin(k*Math.PI/6),1.31]
      m.tri(center,arc(j+1),arc(j),col)
    }
  }
  for(const x of [-1.77,.08,1.91])m.box(x,2.35,.85,.28,.054,.20,'#ffe1a6',5)
  m.box(0,2.86,.18,4.11,.72,.23,charcoal)
  m.box(0,2.86,.306,4.03,.64,.022,brass)
  frontSign(sign,0,2.86,.326,3.87,.54,'별빛치킨',cherry)
  // A projecting blade sign can be read while driving north along Sijang-gil.
  m.beam([1.94,2.45,.60],[1.94,2.45,1.63],.035,charcoal,6)
  for(const z of [.98,1.51])m.beam([1.94,2.45,z],[1.94,2.21,z],.017,brass)
  m.box(1.94,1.96,1.25,.12,.5,.83,mustard)
  const side=(u,h)=>[2.008,h,1.25-u]
  sign(side(-.37,1.76),side(.37,1.76),side(.37,2.16),side(-.37,2.16),'픽업',mustard,charcoal)
  const back=(u,h)=>[1.872,h,1.25+u]
  sign(back(-.37,1.76),back(.37,1.76),back(.37,2.16),back(-.37,2.16),'픽업',mustard,charcoal)
  chickenMascot(m)
}
function cargo(m,sign){
  // Width fits between the wheel tubs in the 2022 Rexton's real model.
  const bottom=.735,z=1.82
  m.box(0,bottom+.085,z,1.26,.17,.99,charcoal)
  m.box(0,bottom+.37,z,1.22,.55,.94,cherry)
  m.box(0,bottom+.69,z,1.29,.105,1.02,paper)
  m.box(0,bottom+.755,z,1.19,.042,.93,'#e1b46e')
  for(const x of [-.48,.48]){
    m.box(x,bottom+.784,z,.076,.023,.96,'#946a41')
    for(const side of [-1,1]){
      const face=z+side*.482
      m.box(x,bottom+.386,face,.073,.69,.026,'#946a41')
      m.box(x,bottom+.40,face+side*.02,.094,.12,.018,steel,6)
    }
  }
  frontSign(sign,0,bottom+.386,z+.477,.76,.27,'별빛치킨',cherry,paper)
  m.box(0,bottom+.83,z,.34,.06,.09,charcoal)
  for(const x of [-.14,.14])m.box(x,bottom+.80,z,.048,.081,.089,charcoal)
}
export function drawDeliveryBox(a,p){
  if(!p||p.walking||p.wreck||p.type!==chickenVehicle)return
  const mesh=a.geometry('market-chicken-cargo',m=>cargo(m,a.atlas.writer(m)))
  const base=vehicleFrame(a.w,p)
  const frame=p.flight||p.fall?base:multiply(base,pose(0,0,0,0,p.pitch||0,p.roll||0))
  a.r.push(mesh,frame,true)
}
function stopRing(m,w,t,pickup){
  // Drape every segment over the street grade, including the camber.
  const color=pickup?mustard:'#9ae5c2'
  const at=(angle,r)=>{const x=Math.sin(angle)*r,z=Math.cos(angle)*r;return [x,w.height(t.x+x,t.z+z)-t.y+.095,z]}
  const count=44
  for(let i=0;i<count;i++){
    const a=i*TAU/count,b=(i+.84)*TAU/count,r=CHICKEN_RADIUS
    m.quad(at(a,r-.20),at(a,r),at(b,r),at(b,r-.20),i%11<2?paper:color,5)
    if(i%11===0)m.tri(at(a-.049,r+.62),at(a,r+.24),at(a+.049,r+.62),color,5)
  }
}
function steam(a,base,time){
  const mesh=a.geometry('chicken-steam',m=>{
    m.beam([-.036,0,0],[.025,.082,.008],.013,'#ede6cd')
    m.beam([.025,.082,.008],[.002,.149,.018],.011,'#ede6cd')
  })
  for(let i=0;i<3;i++){
    const f=(time*.59+i/3)%1
    const x=-1.30+Math.sin(i*2.1+f*6.4)*.085,z=.33+i*.058
    a.r.push(mesh,multiply(base,pose(x,1.65+f*.46,z,f*2,0,f*.4,Math.sin(f*Math.PI)*1.1)),false)
  }
}
function spill(a,w,run){
  const e=run.spill,t=Math.max(0,((run.previous?.at??e.at)-e.at)/1000)
  if(t>1.25)return
  const fragment=a.geometry('chicken-spill',m=>drumstick(m,0,0,0,.66))
  for(let i=0;i<e.lost*2;i++){
    const angle=e.heading+Math.PI+(i%3-1)*.65+(i%2?-.14:.22)
    const x=e.x+Math.sin(angle)*(1.28+t*(1.7+i*.24)),z=e.z-Math.cos(angle)*(1.28+t*(1.7+i*.24))
    const y=Math.max(w.height(x,z)+.12,e.y+t*(2.6+i*.42)-4.9*t*t)
    a.r.push(fragment,pose(x,y,z,angle+t*3.7,t*4,0,clamp((1.25-t)*4,0,1)),false)
  }
}
export function drawChicken(a,w,p,time,run=null){
  const cartDistance=distance(p,chickenCart)
  if(cartDistance<230){
    const {x,z,heading}=chickenCart,base=pose(x,w.height(x,z),z,heading)
    a.r.push(a.geometry('market-chicken-cart',m=>buildChickenCart(m,a.atlas.writer(m,true))),base,cartDistance<110)
    if(cartDistance<32)steam(a,base,time)
  }
  if(!run||!['pickup','delivery'].includes(run.phase))return
  const pickup=run.phase==='pickup',t=chickenStops[pickup?0:1]
  if(!pickup){
    drawDeliveryBox(a,p)
    if(run.spill)spill(a,w,run)
  }
  if(distance(p,t)>170)return
  const ring=a.geometry('chicken-stop-'+(pickup?'market':'home'),m=>stopRing(m,w,t,pickup))
  a.r.push(ring,pose(t.x,t.y,t.z),false)
  if(!pickup)a.person(chickenRecipient,1,distance(p,chickenRecipient))
}
