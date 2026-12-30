// Twin counter-rotating booms in separate vertical planes. Both gondolas align
// with the central platform at rest, so all twelve seats can board at ground level.
import {clamp,distance,multiply,pose,smooth,TAU} from './math.js'
import {orb,harnessGrips} from './fair-models.js'
import {buildSeatedDriver,outfits} from './people.js'

const cx=1073,cz=1462,duration=36,reach=17.2,hubHeight=18.85
const colors={base:'#272d4d',ink:'#202739',royal:'#524693',violet:'#8273be',mint:'#77e6dd',sky:'#78b9f0',
  flame:'#ff806d',gold:'#ffcc70',metal:'#8497a9',shell:'#e4e5d9',rubber:'#343443',wood:'#ba956d'}
const sides=[-1,1],platformTop=.72
const board={x:1074,z:1453.5,heading:Math.PI,lift:0}
const rect=(id,x,z,w,d,height)=>({id,height,ring:[x-w/2,z-d/2,x+w/2,z-d/2,x+w/2,z+d/2,x-w/2,z+d/2]})
const solids=[
  rect('허리케인 승강장',cx,cz,8.2,9.15,platformTop),rect('허리케인 계단',cx+1.0,1457.02,2.05,.95,.59),
  rect('허리케인 기둥',cx,cz,2.12,1.91,hubHeight+1.12),
  ...sides.map(s=>rect('허리케인 안내판',cx+s*3.6,cz-5.27,.17,.22,4.78))
]
const foundationCache=new WeakMap()
function foundation(w){
  if(!foundationCache.has(w)){
    const heights=sides.flatMap(s=>sides.map(d=>w.height(cx+s*4.51,cz+d*4.63)))
    foundationCache.set(w,Math.max(...heights)+.055)
  }
  return foundationCache.get(w)
}

// Integral of smoothstep. Velocity and acceleration join continuously.
const easeIntegral=u=>u*u*u*(1-u*.5)
const start=2.4,rampUp=7.2,steady=16.8,rampDown=7.4
const peak=5*TAU/(rampUp/2+steady+rampDown/2)
function motion(seconds){
  const t=clamp(Number.isFinite(seconds)?seconds:0,0,duration)-start
  let turns=0
  if(t>0&&t<rampUp)turns=rampUp*easeIntegral(t/rampUp)
  else if(t>=rampUp&&t<rampUp+steady)turns=rampUp/2+t-rampUp
  else if(t>=rampUp+steady){
    const u=clamp((t-rampUp-steady)/rampDown,0,1)
    turns=rampUp/2+steady+rampDown*(u-easeIntegral(u))
  }
  const phase=turns*peak
  // The arms gain speed through the bottom of the circle and slow at the crown.
  const arm=phase+.14*Math.sin(phase)
  // One extra gondola tumble on the middle revolution, eased at both ends.
  const roll=arm+.14*Math.sin(arm)+TAU*smooth(2.08*TAU,2.92*TAU,phase)
  // Split the loading bays either side of the pier; both sets of chairs are level.
  return {arm:arm+.116,roll}
}
const coordinates=(slot=0)=>{
  const n=Number.isFinite(slot)?clamp(Math.floor(slot),0,11):0
  return {bank:n<6?-1:1,row:n%6<3?-1:1,column:n%3-1}
}
function podFrame(w,phase,bank){
  const angle=phase.arm*(-bank)
  return pose(cx+reach*Math.sin(angle),foundation(w)+hubHeight-reach*Math.cos(angle),
    cz+bank*3.26,0,0,phase.roll*(-bank))
}
// Local X is the travel tangent, local Z spans all three seats in a row.
const chair=(row,column)=>pose(row*.27,-.115,column*.80,row*Math.PI/2)
function riderFrame(w,t,slot){
  const {bank,row,column}=coordinates(slot)
  return multiply(podFrame(w,motion(t),bank),chair(row,column))
}
const at=(m,x,y,z)=>[m[12]+m[0]*x+m[4]*y+m[8]*z,m[13]+m[1]*x+m[5]*y+m[9]*z,m[14]+m[2]*x+m[6]*y+m[10]*z]
function seat(w,t,slot=0){
  const m=riderFrame(w,t,slot)
  return {x:m[12],y:m[13]-.24,z:m[14],hipsY:m[13],heading:Math.atan2(-m[8],m[10]),up:[m[4],m[5],m[6]]}
}
function camera(w,t,slot=0,firstPerson=false,aspect=1.7){
  const m=riderFrame(w,t,slot),{bank}=coordinates(slot)
  const portrait=clamp(1.12-aspect,0,.75)
  let eye,target,viewUp
  if(firstPerson){
    eye=at(m,0,.72,-.11);target=at(m,0,.67,-13)
    viewUp=[m[4],m[5],m[6]]
  }else{
    const aim=at(m,0,.38,0),front=at(m,0,.55,-4.5)
    eye=[front[0]+.7,Math.max(front[1]+2.45,aim[1]+1.2),front[2]+bank*(6.95+portrait*3.4)]
    eye[1]=Math.max(eye[1],w.height(eye[0],eye[2])+1.5);target=aim
  }
  const dx=target[0]-eye[0],dz=target[2]-eye[2],len=Math.hypot(dx,dz)||1
  return {eye,target,fx:dx/len,fz:dz/len,viewUp,fov:(firstPerson?1.16:.94)+portrait*.24}
}
const levelGround={height:(_x,_z)=>0}
function status(t,slot=0,w=levelGround){
  const m=riderFrame(w,t,slot),step=.032,before=riderFrame(w,t-step,slot),after=riderFrame(w,t+step,slot)
  const speed=Math.hypot(after[12]-before[12],after[13]-before[13])/(2*step)
  const height=Math.max(0,m[13]-w.height(m[12],m[14]))
  const label=t<start?'출발 대기':t>start+rampUp+steady+rampDown?'도착':t>start+rampUp+steady?'감속':
    m[5]<-.65?(height>30?'정상 반전':'공중 반전'):speed<9?'가속':height<6.5?'최고속':'공중 회전'
  return {label,speed,height,cue:height<3.65&&speed>16?'sweep':''}
}

const anchor=(m,x,z)=>{
  m.box(x,.89,z,.38,.27,.44,colors.metal,6)
  for(const d of [-.13,.13])m.box(x+d,1.044,z,.056,.053,.056,colors.gold,6)
}
function controls(m,sign){
  const k=colors
  m.box(0,.31,0,8.22,.82,9.16,'#aea9a1')
  m.box(0,.649,0,8.21,.145,9.15,k.base)
  for(let i=0;i<19;i++)m.box(0,platformTop+.009,-4.31+i*.48,8.07,.025,.462,i%3?k.wood:'#ad8a67')
  for(let i=0;i<4;i++){
    const z=-4.7-i*.23,h=platformTop*(4-i)/5
    m.box(1,h/2-.07,z,2.04,h+.14,.27,k.metal)
    m.box(1,h+.008,z-.096,2.04,.016,.046,k.gold,5)
  }
  // Three short queue openings face the central plaza and the front stair.
  for(const [x0,x1,z] of [[-3.93,-.39,-4.42],[2.42,3.93,-4.42],[-3.93,3.93,4.42]]){
    for(let i=0;i<=Math.ceil((x1-x0)/1.9);i++){
      const x=x0+(x1-x0)*i/Math.ceil((x1-x0)/1.9)
      m.box(x,1.21,z,.071,.94,.071,k.base,6)
    }
    for(const h of [1.12,1.64])m.beam([x0,h,z],[x1,h,z],h>1.4?.043:.025,k.metal,6)
  }
  for(const s of sides){
    m.box(s*1.46,1.02,0,.63,.63,1.72,k.base)
    for(const d of sides)anchor(m,s*1.74,d*.68)
    m.beam([s*1.51,1.13,.01],[s*.61,8.68,.01],.32,k.royal)
  }
  m.box(0,(hubHeight+.8)/2,0,1.63,hubHeight-.8,1.62,k.royal)
  for(const zSide of sides){
    const outer=(x,y)=>[x,y,zSide*.825]
    for(let i=0;i<7;i++){
      const y=2.2+i*2.04
      m.beam(outer(-.69,y),outer(.65,y+.76),.068,i%2?k.violet:k.mint,i%2?0:5)
      m.beam(outer(.65,y+.76),outer(-.69,y+1.52),.068,k.violet)
    }
    for(const x of [-.75,.75])m.beam(outer(x,1.3),outer(x,hubHeight-.45),.069,k.shell,6)
  }
  for(const x of [-.83,.83])m.box(x,hubHeight/2+.42,0,.075,hubHeight-1.4,.35,k.sky,5)
  // A bevelled backlit sign. Font comes from the same dynamic Hangul atlas as the park gate.
  const z=-5.27
  for(const d of sides){
    m.box(d*3.6,2.32,z,.17,4.79,.22,k.base)
    m.box(d*3.6,2.28,z-.12,.062,4.38,.05,k.mint,5)
  }
  m.box(0,4.62,z,7.42,.19,.25,k.royal)
  m.box(0,4.32,z,4.35,1.33,.23,k.violet)
  m.box(0,4.32,z-.121,4.15,1.21,.033,k.base)
  const front=(u,y)=>[-u,y,z-.147]
  sign(front(-1.83,3.98),front(1.83,3.98),front(1.83,4.82),front(-1.83,4.82),'허리케인',k.base,k.mint)
  for(let i=0;i<7;i++)m.box(-1.5+i*.5,3.87,z-.15,.32,.047,.022,i<3?k.flame:k.mint,5)
}
function axialDrum(m,x,y,z,r,depth,color,cap,n=24){
  const edge=(i,d)=>[x+Math.sin(i*TAU/n)*r,y+Math.cos(i*TAU/n)*r,z+d]
  for(let i=0;i<n;i++){
    const a=-depth/2,b=depth/2
    m.quad(edge(i,a),edge(i,b),edge(i+1,b),edge(i+1,a),color,6)
    m.tri([x,y,z+a],edge(i,a),edge(i+1,a),cap,6);m.tri([x,y,z+b],edge(i+1,b),edge(i,b),cap,6)
  }
}
function tower(m,sign){
  controls(m,sign)
  axialDrum(m,0,hubHeight,0,1.18,2.28,colors.ink,colors.metal)
  for(const d of sides){
    axialDrum(m,0,hubHeight,d*1.10,.86,.20,colors.gold,colors.base)
    axialDrum(m,0,hubHeight,d*1.18,.61,.18,colors.metal,colors.royal)
  }
}
function boom(m,bank){
  const k=colors,light=bank<0?k.mint:k.flame
  // From the hub (y=0) toward the gondola (y=-17.2). The inboard end
  // carries a short, broad counterweight so the tower can stay compact.
  const chord=t=>.23+.45*Math.cos(t*Math.PI/2)
  const end=reach-.40
  for(let i=0;i<9;i++){
    const t0=i/9,t1=(i+1)/9,h0=-t0*end,h1=-t1*end,w0=chord(t0),w1=chord(t1)
    for(const s of sides){
      for(const d of sides){
        m.beam([s*w0,h0,d*.22],[s*w1,h1,d*.22],.085,s<0?k.violet:k.shell,6)
        if(i%3!==2)m.beam([s*w0,h0-.15,d*.307],[s*w1,h1+.13,d*.307],.04,light,5)
      }
      m.beam([s*w0,h0,.19],[-s*w1,h1,.19],.055,k.royal)
      m.beam([s*w0,h0,-.19],[-s*w1,h1,-.19],.055,k.royal)
    }
    m.beam([-w1,h1,0],[w1,h1,0],.061,k.metal,6)
  }
  m.box(0,1.90,0,.79,3.77,.57,k.violet)
  m.box(0,4.50,0,1.13,1.77,.64,k.base)
  for(const s of sides){
    m.beam([s*.53,3.63,.29],[s*.37,5.56,.29],.085,light,5)
    m.beam([s*.53,3.63,-.29],[s*.37,5.56,-.29],.085,light,5)
  }
  for(let i=0;i<3;i++)m.box(0,3.95+.35*i,0,1.18,.09,.68,k.metal,6)
  axialDrum(m,0,0,0,1.05,.81,k.base,k.royal)
  axialDrum(m,0,0,bank*.426,.83,.085,k.metal,k.ink)
  for(let i=0;i<6;i++){
    const a=i*TAU/6,at=(r,b,d)=>[Math.sin(a+b)*r,Math.cos(a+b)*r,bank*d]
    m.quad(at(.22,0,.483),at(.51,.38,.483),at(.76,.53,.483),at(.66,.91,.483),light,5)
  }
  axialDrum(m,0,0,bank*.462,.243,.13,k.metal,k.gold)
  axialDrum(m,0,-reach,0,.43,.55,k.violet,k.shell)
  m.beam([0,-reach,0],[0,-reach,bank*.65],.17,k.metal,6)
}
function chairShell(m){
  const k=colors
  harnessGrips(m,k.flame)
  // Local origin at hips, facing -Z. Clear chest space between the padded arms.
  m.box(0,-.19,.08,.68,.26,.62,k.base)
  orb(m,0,-.066,-.019,.341,.096,.315,'#773f55',0,12,5)
  m.box(0,.275,.259,.57,.70,.125,'#75465e')
  orb(m,0,.61,.251,.264,.224,.10,'#824b63',0,10,5)
  const bar=[[.229,.706,.153],[.231,.679,-.023],[.208,.531,-.164],[.177,.303,-.209],[.123,.144,-.171]]
  for(const s of sides){
    for(let i=1;i<bar.length;i++){
      const p=(j)=>[s*bar[j][0],bar[j][1],bar[j][2]]
      m.beam(p(i-1),p(i),i===1?.039:.045,i<3?k.flame:k.rubber)
    }
    m.beam([s*.131,.345,-.239],[s*.151,.267,-.245],.02,k.gold,6)
    m.box(s*.284,.04,-.075,.08,.13,.445,k.base)
  }
  m.box(0,.128,-.166,.287,.075,.079,k.flame)
  m.box(0,.135,-.212,.076,.048,.035,k.gold,6)
}
function transformed(m,frame){
  const p=v=>at(frame,v[0],v[1],v[2])
  return {
    box:(x,y,z,w,h,d,color,mat=0)=>{
      const q=(u,v,b)=>at(frame,x+w*u/2,y+h*v/2,z+d*b/2)
      const a=q(-1,-1,-1),b=q(1,-1,-1),c=q(1,-1,1),e=q(-1,-1,1),A=q(-1,1,-1),B=q(1,1,-1),C=q(1,1,1),E=q(-1,1,1)
      m.quad(e,c,C,E,color,mat);m.quad(b,a,A,B,color,mat);m.quad(c,b,B,C,color,mat);m.quad(a,e,E,A,color,mat)
      m.quad(E,C,B,A,color,mat);m.quad(a,b,c,e,color,mat)
    },
    quad:(a,b,c,d,color,mat)=>m.quad(p(a),p(b),p(c),p(d),color,mat),
    tri:(a,b,c,color,mat)=>m.tri(p(a),p(b),p(c),color,mat),
    beam:(a,b,r,color,mat)=>m.beam(p(a),p(b),r,color,mat)
  }
}
function gondola(m,bank){
  const k=colors,light=bank<0?k.mint:k.flame
  m.box(0,-.39,0,1.30,.21,2.45,k.base)
  m.box(0,-.45,0,1.33,.08,2.52,k.royal)
  for(const row of sides){
    const end=row*.96
    m.box(end,-.596,0,.63,.094,2.38,k.metal,6)
    m.box(row*1.254,-.57,0,.045,.094,2.39,light,5)
    for(const z of [-.95,0,.95])m.beam([row*.482,-.36,z],[row*1.17,-.59,z],.044,k.ink)
    for(let col=-1;col<=1;col++)chairShell(transformed(m,chair(row,col)))
  }
  for(const s of sides){
    m.box(0,-.03,s*1.23,1.18,.53,.073,k.violet)
    m.beam([-.554,.20,s*1.273],[.55,.20,s*1.273],.039,light,5)
    axialDrum(m,0,0,s*1.251,.223,.14,k.ink,k.gold,12)
  }
}
function draw(a,w,p,t,riders=[]){
  const dist=distance(p,{x:cx,z:cz})
  if(dist>530)return
  const k='hurricane-',base=foundation(w),phase=motion(t)
  a.r.push(a.geometry(k+'tower',m=>tower(m,a.atlas.writer(m,true))),pose(cx,base,cz),dist<170)
  for(const bank of sides){
    const arm=pose(cx,base+hubHeight,cz+bank*1.49,0,0,-bank*phase.arm)
    a.r.push(a.geometry(k+'boom'+bank,m=>boom(m,bank)),arm,dist<180)
    const model=podFrame(w,phase,bank)
    a.r.push(a.geometry(k+'pod'+bank,m=>gondola(m,bank)),model,dist<125)
  }
  if(dist>135)return
  const occupied=new Set()
  for(const rider of riders){
    if(!Number.isInteger(rider?.slot)||rider.slot<0||rider.slot>=12||occupied.has(rider.slot))continue
    occupied.add(rider.slot)
    if(rider.firstPerson)continue
    const outfit=Number.isInteger(rider.outfit)&&outfits[rider.outfit]?rider.outfit:0
    const frame=riderFrame(w,t,rider.slot)
    a.r.push(a.geometry('passenger-'+outfit,m=>buildSeatedDriver(m,outfit,true)),frame,dist<65)
  }
}
export const hurricaneRide={id:'hurricane',name:'허리케인',x:cx,z:cz,board,slots:12,duration,color:colors.mint,solids,seat,camera,status,draw}
