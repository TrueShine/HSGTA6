// A two-drop observation tower. Animation, seat packets and both cameras sample
// the same elapsed-time trajectory, including a stationary seat before dispatch.
import {clamp,mix,multiply,pose,smooth,TAU} from './math.js'
import {orb} from './fair-models.js'
import {Mesh} from './mesh.js'
import {buildSeatedDriver,outfits} from './people.js'

const x=1041,z=1419,slots=12,seatRadius=3.38,rest=1.48,summit=70,secondSummit=45
const release=.24,gravity=9.81
const dark='#182947',blue='#294882',violet='#5c57bc',steel='#829aad',ice='#b5ebec'
const cyan='#52e4de',gold='#ffcb58',coral='#ff7759',chalk='#f0eee1',rubber='#273342'

// Open the latch over 240 ms before reaching gravitational acceleration.
// Integrating this curve from rest gives both speed and distance at release.
function free(t){
  const u=Math.min(t,release),angle=Math.PI*u/release
  const v=gravity*(u/2-release*Math.sin(angle)/(2*Math.PI))
  const d=gravity*(u*u/4+release*release*(Math.cos(angle)-1)/(2*Math.PI*Math.PI))
  const s=Math.max(0,t-release)
  return {d:d+v*s+.5*gravity*s*s,v:v+gravity*s}
}
function drop(from,to,fallSeconds){
  const {d,v}=free(fallSeconds),remaining=from-to-d
  // A Hermite braking profile matches incoming acceleration and settles with
  // zero speed and acceleration. Its integral must exactly reach the next floor.
  const brake=2*remaining/(v/2+Math.sqrt(v*v/4+gravity*remaining/3))
  return {from,to,fall:fallSeconds,brake,d,v,length:fallSeconds+brake}
}
const first=drop(summit,11.5,2.92),second=drop(secondSummit,3.45,2.4)
const liftAt=1.9,topAt=liftAt+18.0,firstAt=topAt+2.55
const riseAt=firstAt+first.length+.62,secondTop=riseAt+8.2,secondAt=secondTop+1.57
const settleAt=secondAt+second.length,unlockAt=settleAt+2.35,duration=unlockAt+1.8

function fall(part,t){
  if(t<part.fall){
    const q=free(t)
    return {h:part.from-q.d,vy:-q.v}
  }
  const b=part.brake,u=clamp((t-part.fall)/b,0,1),u2=u*u,u3=u2*u,u4=u3*u
  const v=part.v*(1-3*u2+2*u3)+gravity*b*(u3-2*u2+u)
  const d=part.d+b*(part.v*(u-u3+u4/2)+gravity*b*(u4/4-2*u3/3+u2/2))
  return {h:part.from-d,vy:-v}
}
// A lift with a half-cosine acceleration ramp, steady cable speed and a mirrored release.
function lift(t,seconds,from,to,ramp){
  const cruise=(to-from)/(seconds-ramp),a=clamp(t,0,seconds)
  const rampPosition=s=>cruise*(s-ramp*Math.sin(Math.PI*s/ramp)/Math.PI)/2
  const rampSpeed=s=>cruise*(1-Math.cos(Math.PI*s/ramp))/2
  if(a<ramp)return {h:from+rampPosition(a),vy:rampSpeed(a)}
  if(a>seconds-ramp)return {h:to-rampPosition(seconds-a),vy:rampSpeed(seconds-a)}
  return {h:from+cruise*(a-ramp/2),vy:cruise}
}
function motion(seconds){
  const t=clamp(Number.isFinite(seconds)?seconds:0,0,duration)
  let state={h:rest,vy:0},label='출발준비'
  if(t>=unlockAt)label='도착'
  else if(t>=settleAt){state=lift(t-settleAt,unlockAt-settleAt,second.to,rest,.72);label='복귀중'}
  else if(t>=secondAt){state=fall(second,t-secondAt);label=t<secondAt+second.fall?'재낙하':'최종제동'}
  else if(t>=secondTop){state.h=secondSummit;label='낙하대기'}
  else if(t>=riseAt){state=lift(t-riseAt,secondTop-riseAt,first.to,secondSummit,1.48);label='재상승'}
  else if(t>=firstAt){state=fall(first,t-firstAt);label=t<firstAt+first.fall?'자유낙하':'자기제동'}
  else if(t>=topAt){state.h=summit;label='정상대기'}
  else if(t>=liftAt){state=lift(t-liftAt,topAt-liftAt,rest,summit,2.6);label='상승중'}
  // Carry the floor through one full revolution only during its two powered climbs.
  const yaw=TAU*(.66*smooth(liftAt,topAt,t)+.34*smooth(riseAt,secondTop,t))
  const rotation=(a,b,turn)=>{
    const f=clamp((t-a)/(b-a),0,1)
    return TAU*turn*6*f*(1-f)/(b-a)
  }
  const spin=rotation(liftAt,topAt,.66)+rotation(riseAt,secondTop,.34)
  const open=1-smooth(.08,1.49,t)+smooth(unlockAt+.12,duration-.12,t)
  // The hoist releases at the crest. While the floor is freely moving, the empty
  // catch comes down independently and locks onto it before the next ascent.
  let catchHeight=state.h
  if(t>=firstAt&&t<riseAt)catchHeight=Math.max(state.h,mix(summit,first.to,smooth(firstAt+.86,riseAt,t)))
  if(t>=secondAt&&t<settleAt+1)catchHeight=Math.max(state.h,mix(secondSummit,state.h,smooth(secondAt+.78,settleAt+1,t)))
  return {...state,yaw,speed:Math.hypot(state.vy,spin*seatRadius),open,catchHeight:catchHeight+1.56,label}
}
const footings=new WeakMap()
function level(w){
  if(!footings.has(w)){
    const samples=[[-5,0],[5,0],[0,5],[0,-5]].map(([dx,dz])=>w.height(x+dx,z+dz))
    footings.set(w,Math.max(...samples)+.075)
  }
  return footings.get(w)
}
const slotFor=i=>Number.isInteger(i)&&i>=0&&i<slots?i:0
const status=seconds=>{
  const {h:height,speed,label}=motion(seconds)
  const cue=[firstAt,secondAt].some(t=>seconds>=t&&seconds<t+.34)?'release':
    [firstAt+first.fall,secondAt+second.fall].some(t=>seconds>=t&&seconds<t+.45)?'brake':''
  const waiting=label==='정상대기'?firstAt:label==='낙하대기'?secondAt:0
  return {label,speed,height,cue,countdown:waiting?Math.ceil(waiting-seconds):0}
}
function seat(w,seconds,slot=0){
  const track=motion(seconds),a=track.yaw+slotFor(slot)*TAU/slots-.16
  const hips=level(w)+track.h
  return {x:x+Math.sin(a)*seatRadius,y:hips-.24,z:z-Math.cos(a)*seatRadius,heading:a,hipsY:hips}
}
function camera(w,seconds,slot=0,firstPerson=false,aspect=1.65){
  const p=seat(w,seconds,slot),q=motion(seconds),a=p.heading,s=Math.sin(a),c=Math.cos(a)
  const portrait=clamp(1.16-aspect,0,.82),rush=clamp(-q.vy/26,0,1)
  let eye,target
  if(firstPerson){
    eye=[p.x+.125*s,p.hipsY+.73,p.z-.125*c]
    // Let the visitor see the horizon on the way up and the approaching plaza on the way down.
    const tilt=.10+.19*smooth(11,62,q.h)+.39*rush
    target=[eye[0]+s*16,eye[1]-Math.tan(tilt)*16,eye[2]-c*16]
  }else{
    const high=smooth(3.5,10,q.h)
    const back=mix(3.45,5.15+portrait*1.9,high)+rush*1.25
    const side=mix(2.45,3.45+portrait*1.25,high)
    eye=[p.x+s*back+c*side,p.hipsY+2.37+1.25*rush,p.z-c*back+s*side]
    target=[p.x-s*.15,p.hipsY+.44,p.z+c*.15]
  }
  eye[1]=Math.max(eye[1],w.height(eye[0],eye[2])+.7)
  const dx=target[0]-eye[0],dz=target[2]-eye[2],span=Math.hypot(dx,dz)||1
  return {eye,target,fx:dx/span,fz:dz/span,fov:(firstPerson?1.05:.94)+portrait*.24+rush*.13}
}

const ring=(radius,n=32)=>Array.from({length:n},(_,i)=>[x+Math.sin(TAU*i/n)*radius,z-Math.cos(TAU*i/n)*radius]).flat()
const solids=[{ring:ring(5.62),height:1.60},{ring:ring(1.78,12),height:78.2}]
const polar=(i,n,r,y)=>[r*Math.sin(i*TAU/n),y,-r*Math.cos(i*TAU/n)]
function annulus(m,inner,outer,y,h,color,mat=0,n=36){
  for(let i=0;i<n;i++){
    const at=(j,r,d)=>polar(j,n,r,y+d)
    m.quad(at(i,inner,h),at(i,outer,h),at(i+1,outer,h),at(i+1,inner,h),color,mat)
    m.quad(at(i,outer,0),at(i+1,outer,0),at(i+1,outer,h),at(i,outer,h),color,mat)
    m.quad(at(i+1,inner,0),at(i,inner,0),at(i,inner,h),at(i+1,inner,h),color,mat)
    if(inner>.01)m.quad(at(i,inner,0),at(i+1,inner,0),at(i+1,outer,0),at(i,outer,0),color,mat)
  }
}
function bolt(m,sideX,sideZ,y,size,color,mat){
  // Two overlapping facets form one original lightning emblem on each tower face.
  const v=(u,h)=>[sideX*1.37+sideZ*u*size,y+h*size,sideZ*1.37-sideX*u*size]
  const p=[[.08,1],[-.58,-.03],[-.09,-.03],[-.34,-1],[.63,.22],[.13,.22]]
  const pt=i=>v(...p[i])
  m.quad(pt(0),pt(1),pt(2),pt(5),color,mat)
  m.quad(pt(2),pt(3),pt(4),pt(5),color,mat)
}
function mast(m){
  const head=73.08
  for(const i of [-1,1])for(const j of [-1,1]){
    m.box(i*1.05,head/2,j*1.05,.19,head,.19,ice,6)
    m.box(i*1.17,head/2,j*1.17,.12,head,.12,steel,6)
  }
  const levels=14,bay=5.05
  for(const [sx,sz] of [[0,1],[1,0],[0,-1],[-1,0]]){
    const p=(u,y,d)=>[sx*d+sz*u,y,sz*d-sx*u]
    for(let i=0;i<levels;i++){
      const y=1.4+i*bay,t=y+bay
      m.beam(p(-1.04,y,1.04),p(1.04,y,1.04),.09,blue,6)
      m.beam(p(-1.04,y,1.04),p(1.04,t,1.04),.068,steel,6)
      m.beam(p(1.04,y,1.04),p(-1.04,t,1.04),.055,ice,6)
      // Twin uninterrupted guide rails and spaced running lights follow the central carriage.
      for(const sign of [-1,1]){
        m.beam(p(sign*.47,y,1.18),p(sign*.47,t+.014,1.18),.074,dark,6)
        m.beam(p(sign*.47,y+.27,1.26),p(sign*.47,t-.27,1.26),.021,i%3===1?gold:cyan,5)
      }
      if(i%3===1){
        const k=p(0,y+2.30,1.25)
        m.obox(k[0],k[1],k[2],1.03,2.38,.14,sz,-sx,blue)
        bolt(m,sx,sz,k[1],.75,gold,5)
      }
    }
  }
  for(const y of [9.7,27.3,44.9,62.5])annulus(m,1.48,1.77,y,.18,violet,6,12)
  // Wind-cut crown. Solid fins are slim edge-on, with alternating illuminated tips.
  for(const side of [-1,1]){
    const dx=side*1.52
    m.beam([dx,72.67,-.46],[dx,72.67,.46],.120,steel,6)
    orb(m,dx,72.72,0,.25,.36,.14,dark,0,12,6)
    orb(m,dx,72.72,.12,.17,.22,.03,gold,6,10,5)
  }
  annulus(m,.12,2.13,72.34,.50,dark,6,12)
  annulus(m,.12,2.17,72.86,.15,gold,5,12)
  for(let i=0;i<6;i++){
    const at=(n,r,h)=>polar(n,6,r,h)
    const a=at(i-.37,1.86,73),b=at(i+.37,1.86,73),tip=at(i+.17,1.04,76.22+(i%2)*.62),mid=at(i,2.22,74.1)
    m.tri(a,b,mid,blue,6);m.tri(a,tip,mid,violet,6);m.tri(mid,tip,b,ice,6)
    m.beam(mid,tip,.068,i%2?gold:cyan,5)
  }
  m.beam([0,72.8,0],[0,77.90,0],.136,dark,6);orb(m,0,78.02,0,.20,.20,.20,coral,5,8,4)
}
function station(m,sign){
  annulus(m,0,5.60,-.42,.73,'#9d9e9a',0,48)
  annulus(m,0,5.62,.31,.18,dark,0,48)
  annulus(m,.02,5.53,.49,.07,'#67797f',6,48)
  annulus(m,4.82,4.90,.563,.006,gold,0,48)
  annulus(m,2.39,2.40,.565,.006,ice,0,48)
  for(let i=0;i<24;i++){
    m.beam(polar(i,24,4.05,.574),polar(i,24,4.64,.574),.025,i%2?ice:gold)
    if(i%2)continue
    const [x,,z]=polar(i,24,4.49,.57)
    // Arrowheads at each position mark where the circular carriage docks.
    m.obox(x,.573,z,.21,.009,.20,Math.cos(i*TAU/24),Math.sin(i*TAU/24),'#d6ba76')
  }
  for(let i=0;i<24;i++){
    // Keep a generous, direct gap in the south railing for the return path.
    if(i>=10&&i<=13)continue
    const a=polar(i,24,5.49,.52),b=polar(i,24,5.49,1.63)
    m.beam(a,b,.052,blue,6)
    for(const y of [.91,1.60])m.beam(polar(i,24,5.49,y),polar(i+1,24,5.49,y),.045,ice,6)
  }
  for(let i=0;i<3;i++){
    const y=.12+i*.145,front=6.55-i*.39
    m.box(0,y/2,front-1.0,2.66,y+.11,2.0,'#929b98')
    m.box(0,y+.06,front-.045,2.66,.037,.089,gold)
  }
  // Control pedestal stands beside the entrance, clear of the returning passengers.
  m.box(-3.69,.91,3.65,.72,.8,.43,blue)
  m.box(-3.69,1.35,3.65,.83,.16,.54,steel,6)
  m.box(-3.69,1.448,3.67,.51,.025,.235,'#4caaa8',5)
  for(let i=0;i<4;i++)orb(m,-3.93+i*.13,1.467,3.80,.040,.029,.039,i===3?coral:gold,5,7,4)
  // Nameplate sits to the right of the steps, below the passenger's high sight line.
  const bx=2.88,bz=4.76
  m.box(bx,.92,bz,1.99,1.01,.31,blue)
  m.box(bx,1.464,bz,2.10,.077,.36,gold,6)
  sign([bx-.93,.89,bz+.17],[bx+.93,.89,bz+.17],[bx+.93,1.36,bz+.17],[bx-.93,1.36,bz+.17],
    '번개 드롭',blue,chalk)
  for(const side of [-1,1]){
    const face=side*1.30
    m.box(face,2.39,0,.18,4.02,.69,dark,6)
    m.box(face*1.07,2.40,0,.032,3.36,.089,cyan,5)
  }
}
function hoist(m){
  annulus(m,1.59,2.02,-.04,.27,dark,6,16)
  annulus(m,1.95,2.04,.19,.095,gold,6,16)
  for(const side of [-1,1]){
    m.box(side*1.77,.34,0,.27,.61,.38,steel,6)
    m.box(side*1.87,-.30,0,.15,.61,.34,blue,6)
    m.box(side*1.87,-.64,0,.32,.105,.37,gold,6)
  }
}
function cables(m){
  for(const side of [-1,1])for(const dz of [-.093,.093]){
    m.beam([side*1.77,0,dz],[side*1.77,1,dz],.021,steel,6)
  }
}
function bearing(m){
  annulus(m,1.72,2.13,-.58,1.42,dark,6,20)
  for(const y of [-.49,.39])annulus(m,2.09,2.28,y,.18,steel,6,24)
  for(let i=0;i<8;i++){
    const [x,,z]=polar(i,8,1.85,0)
    m.box(x,.99,z,.22,.41,.22,blue)
  }
}
function carriage(m){
  annulus(m,2.06,2.72,-.51,.47,blue,6,36)
  annulus(m,2.62,2.78,-.27,.081,cyan,5,36)
  annulus(m,2.32,2.76,-.075,.10,gold,6,36)
  for(let i=0;i<slots;i++){
    const a=i*TAU/slots
    const strut=(r,h,side)=>[Math.sin(a)*r+Math.cos(a)*side,h,-Math.cos(a)*r+Math.sin(a)*side]
    for(const side of [-1,1]){
      m.beam(strut(2.44,-.34,.21*side),strut(3.49,-.22,.28*side),.087,steel,6)
      m.beam(strut(2.51,.21,.21*side),strut(3.34,-.17,.28*side),.067,blue,6)
    }
  }
}
function chair(m){
  // A moulded bucket with distinct cushion, side wings, head pillow, pivots and floor rollers.
  m.box(0,-.173,-.016,.78,.18,.76,blue,6)
  m.box(0,-.064,-.047,.69,.117,.58,violet)
  m.box(0,.31,.282,.75,.87,.18,blue,6)
  m.box(0,.34,.167,.63,.69,.094,violet)
  orb(m,0,.624,.162,.240,.178,.071,rubber,0,12,6)
  for(const side of [-1,1]){
    m.box(side*.359,.286,.219,.106,.77,.237,gold,6)
    m.box(side*.342,.005,-.014,.087,.212,.53,dark)
    orb(m,side*.286,.567,.104,.099,.105,.10,steel,6,10,4)
    m.box(side*.348,-.146,-.392,.095,.048,.041,cyan,5)
  }
}
function restraint(m){
  // Pivot is on the backrest. A rigid U lowers over the shoulders and closes across the lap.
  for(const s of [-1,1]){
    const line=[[s*.274,0,0],[s*.269,.071,-.16],[s*.240,.062,-.29],[s*.218,-.055,-.397],[s*.17,-.263,-.408]]
    for(let i=1;i<line.length;i++)m.beam(line[i-1],line[i],i<3?.051:.061,i===4?dark:gold,i===4?0:6)
    orb(m,s*.17,-.263,-.408,.077,.071,.073,rubber,0,8,4)
  }
  m.beam([-.17,-.263,-.408],[.17,-.263,-.408],.052,dark)
  m.box(0,-.265,-.465,.091,.046,.027,cyan,5)
}
function rider(m,outfit){
  // The tower has no footwell. Lower the shins from the passenger's seated knees.
  const hang=([x,y,z])=>{
    const leg=clamp((-z-.32)/.395,0,1)*(1-smooth(.14,.29,y))
    return [x,y-.31*leg,z+.25*leg*leg]
  }
  buildSeatedDriver({
    tri:(a,b,c,color,mat)=>m.tri(hang(a),hang(b),hang(c),color,mat),
    quad:(a,b,c,d,color,mat)=>m.quad(hang(a),hang(b),hang(c),hang(d),color,mat)
  },outfit,true)
}
const chairOffset=slot=>{
  const a=slot*TAU/slots
  return pose(Math.sin(a)*seatRadius,0,-Math.cos(a)*seatRadius,a)
}
const offsets=Array.from({length:slots},(_,slot)=>chairOffset(slot))
const harness=open=>pose(0,.568,.106,0,open*1.28)
// Twelve seats rotate as a single draw on mobile. The harnesses only need
// separate transforms for the brief intervals in which their hinges move.
function allChairs(target,make,offset=null){
  const one=new Mesh()
  make(one)
  for(const position of offsets){
    const m=offset?multiply(position,offset):position
    const transformed=v=>{
      const x=one.f[v*6],y=one.f[v*6+1],z=one.f[v*6+2]
      return [m[12]+m[0]*x+m[4]*y+m[8]*z,m[13]+m[1]*x+m[5]*y+m[9]*z,m[14]+m[2]*x+m[6]*y+m[10]*z]
    }
    for(let i=0;i<one.count;i+=3){
      target.tri(transformed(i),transformed(i+1),transformed(i+2),one.u[i*6+4],one.u[i*6+3]>>>24)
    }
  }
}
function halo(m,color){
  for(let i=0;i<slots;i++){
    const a=i*TAU/slots
    const [x,y,z]=polar(i,slots,2.79,-.17)
    m.obox(x,y,z,.58,.13,.054,Math.cos(a),Math.sin(a),color,5)
  }
}
function draw(actors,w,player,seconds=0,riders=[]){
  const d=Math.hypot(player.x-x,player.z-z)
  if(d>970)return
  const y=level(w),frame=pose(x,y,z),q=motion(seconds),carY=y+q.h
  const {r}=actors
  const geom=(name,build)=>actors.geometry('drop-'+name,build)
  r.push(geom('tower',mast),frame,d<185)
  const chassis=pose(x,carY,z),turn=pose(x,carY,z,q.yaw-.16)
  r.push(geom('bearing',bearing),chassis,d<165)
  r.push(geom('carriage',carriage),turn,d<165)
  const lamp=q.label.includes('낙하')?coral:q.label==='정상대기'||q.label==='낙하대기'?gold:cyan
  r.push(geom('signal-'+lamp,m=>halo(m,lamp)),turn,false)
  if(d>360)return
  const hoistY=y+q.catchHeight,rope=pose(x,hoistY+.48,z)
  rope[5]=Math.max(.05,72.72-q.catchHeight-.48)
  r.push(geom('catch',hoist),pose(x,hoistY,z),d<140)
  r.push(geom('cables',cables),rope,false)
  r.push(geom('station',m=>station(m,actors.atlas.writer(m,true))),frame,d<170)
  r.push(geom('chairs',m=>allChairs(m,chair)),turn,d<100)
  if(q.open===0||q.open===1){
    r.push(geom('bars-'+q.open,m=>allChairs(m,restraint,harness(q.open))),turn,d<100)
  }else{
    const bar=geom('bar',restraint)
    for(const anchor of offsets)r.push(bar,multiply(turn,multiply(anchor,harness(q.open))),d<90)
  }
  if(d>170)return
  for(const visitor of riders){
    const slot=visitor.slot
    if(visitor.firstPerson||!Number.isInteger(slot)||slot<0||slot>=slots)continue
    const outfit=Number.isInteger(visitor.outfit)&&outfits[visitor.outfit]?visitor.outfit:0
    const chairFrame=multiply(turn,offsets[slot])
    r.push(geom('rider-'+outfit,m=>rider(m,outfit)),chairFrame,d<80)
  }
}

export const dropRide={id:'drop',name:'번개 드롭',x,z,slots,duration,color:'#64dddf',
  board:{x:1041,z:1428.5,heading:0,lift:0},solids,seat,camera,status,draw}
