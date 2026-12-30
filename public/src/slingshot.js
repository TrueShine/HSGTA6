// Six outward-facing seats share the capsule frame, including its rocking motion.
import {clamp,mix,multiply,pose,smooth,TAU} from './math.js'
import {drum,orb,harnessGrips} from './fair-models.js'
import {buildSeatedDriver,outfits} from './people.js'

const X=1026,Z=1380,DURATION=24,SLOTS=6
const ink='#172d43',metal='#406277',silver='#acc3c6',coral='#fc765e',mint='#7ef3dc',gold='#ffd48b'
const sides=[-1,1]
const viewingAngles=[Math.PI+.14,Math.PI+.79,-.79,-.14,.79,Math.PI-.79]
const point=(m,x,y,z)=>[m[12]+m[0]*x+m[4]*y+m[8]*z,m[13]+m[1]*x+m[5]*y+m[9]*z,m[14]+m[2]*x+m[6]*y+m[10]*z]
const turns=[
  [0,0],[2,0],[5.45,44.8],[8.55,8.5],[11.1,25.2],[13.3,4.9],
  [15.2,14.1],[17.05,2.5],[18.55,7],[20.05,1.15],[21.45,3.2],[23.35,0],[DURATION,0]
]
function motion(seconds){
  const t=clamp(seconds,0,DURATION)
  const end=turns.findIndex(k=>k[0]>=t),[ta,ya]=turns[Math.max(0,end-1)],[tb,yb]=turns[end]
  const f=(t-ta)/(tb-ta||1)
  // The first stretched-band release accelerates quickly and coasts into the crest.
  const release=end===2,phase=release?f+.25*f*(1-f):f
  const y=mix(ya,yb,.5-.5*Math.cos(Math.PI*phase))
  const vy=(yb-ya)*.5*Math.PI*Math.sin(Math.PI*phase)*(release?1.25-.5*f:1)/(tb-ta||1)
  const energy=smooth(0,12,y)*Math.min(1,Math.sqrt(y/44.8))
  return {y,vy,dx:.7*energy*Math.sin(t*1.2),dz:.52*energy*Math.sin(t*1.51),
    yaw:.39*energy*Math.sin(t*.82),pitch:.68*energy*Math.cos((t-5.45)*1.17),
    roll:.38*energy*Math.sin(t*1.47)}
}
function capsule(w,s){
  return pose(X+s.dx,w.height(X,Z)+2.48+s.y,Z+s.dz,s.yaw,s.pitch,s.roll)
}
const seatIndex=slot=>((Math.trunc(slot)%SLOTS)+SLOTS)%SLOTS
function seatFrame(m,slot){
  const a=Math.PI+seatIndex(slot)*TAU/SLOTS
  return multiply(m,pose(Math.sin(a)*.92,-.32,-Math.cos(a)*.92,a))
}
function seat(w,seconds,slot=0){
  const m=seatFrame(capsule(w,motion(seconds)),slot)
  return {x:m[12],y:m[13]-.24,z:m[14],hipsY:m[13],heading:Math.atan2(-m[8],m[10]),up:[m[4],m[5],m[6]]}
}
function camera(w,seconds,slot=0,firstPerson=false,aspect=1.7){
  const s=motion(seconds),m=seatFrame(capsule(w,s),slot),narrow=clamp(1.12-aspect,0,.75)
  let eye,target,viewUp
  if(firstPerson){
    eye=point(m,0,.74,-.10)
    const look=clamp(s.vy/23,-1,1)
    target=point(m,0,1.44+look*8.9,-15)
    viewUp=[m[4],m[5],m[6]]
  }else{
    // Look between the ribs from the rider's side of the globe. Looking
    // straight down the east-west cable used to hide seats 1 and 4.
    const reach=10.2+narrow*4
    const angle=viewingAngles[seatIndex(slot)]+s.yaw*.65
    eye=[X+Math.sin(angle)*reach,w.height(X,Z)+5.3+s.y*1.08,Z-Math.cos(angle)*reach]
    target=[mix(X,m[12],.35),m[13]+.35,mix(Z,m[14],.35)]
    viewUp=[0,1,0]
  }
  const dx=target[0]-eye[0],dz=target[2]-eye[2],norm=Math.hypot(dx,dz)||1
  return {eye,target,viewUp,fx:dx/norm,fz:dz/norm,fov:(firstPerson?1.12:.87)+narrow*.27+.13*clamp(Math.abs(s.vy)/22,0,1)}
}
function status(seconds,slot=0){
  const t=clamp(seconds,0,DURATION),m=motion(t)
  const p=seatFrame(capsule(flat,m),slot)
  const span=.012,before=Math.max(0,t-span),after=Math.min(DURATION,t+span)
  const a=seatFrame(capsule(flat,motion(before)),slot),b=seatFrame(capsule(flat,motion(after)),slot)
  const speed=Math.hypot(b[12]-a[12],b[13]-a[13],b[14]-a[14])/(after-before)
  const label=t<2?'발사 '+Math.ceil(2-t)+'초 전':t<5?'발사':t<5.9?'최고점':t<8.55?'자유낙하':t<21.45?'반동 비행':t<23.35?'착지':'도착'
  const cue=t>=2&&t<2.38?'launch':turns.some(([at],i)=>i>=3&&i<11&&i%2===1&&t>=at&&t<at+.28)?'rebound':''
  return {label,speed,height:p[13]-.24,cue}
}
const flat={height:()=>0}
const rectangle=(id,x,z,w,d,height)=>({id,height,ring:[x-w/2,z-d/2,x+w/2,z-d/2,x+w/2,z+d/2,x-w/2,z+d/2]})
const solids=[...sides.map(s=>rectangle('sling-mast',X+s*16,Z,4.8,5.6,33)),
  {id:'sling-pad',height:.57,ring:Array.from({length:24},(_,i)=>[X+4.8*Math.sin(i*TAU/24),Z+4.8*Math.cos(i*TAU/24)]).flat()},
  rectangle('sling-steps',X,Z+5.2,3.16,1.24,.42),
  rectangle('sling-marquee',X-6,Z+9,5.4,.52,3.9)]
function mast(m,s){
  // Tapered triangular lattice, swept outwards so that both tethers have a clear span.
  const node=(j,k)=>{
    const f=j/8,a=k*TAU/3
    return [s*(16+1.65*f)+Math.sin(a)*mix(2.04,.48,f),.32+32*f,Math.cos(a)*mix(2.28,.59,f)]
  }
  m.box(s*16,-.03,0,4.8,.7,5.6,metal)
  for(let i=0;i<8;i++)for(let k=0;k<3;k++){
    const a=node(i,k),b=node(i+1,k),c=node(i+1,(k+1)%3)
    m.beam(a,b,.16,ink)
    m.beam(a,c,.075,i%2?metal:silver)
    m.beam(b,c,.10,i%2?metal:coral)
    if(k!==1)m.beam([a[0]+s*.13,a[1],a[2]+.07],[b[0]+s*.13,b[1],b[2]+.07],.055,k?coral:mint,5)
  }
  const x=s*17.65
  drum(m,x,32.32,0,.79,.64,.78,metal)
  drum(m,x,33.1,0,.66,.54,.24,mint,5,16)
  orb(m,x,33.69,0,.44,.45,.44,gold,5)
  m.beam([x,32.1,-.65],[x,32.1,.65],.24,coral)
}
function station(m,sign){
  for(const s of sides)mast(m,s)
  drum(m,0,-.18,0,4.8,4.8,.53,ink,0,40)
  drum(m,0,.35,0,4.8,4.65,.14,coral,0,40)
  drum(m,0,.49,0,4.65,4.54,.08,silver,0,40)
  drum(m,0,.57,0,1.58,1.23,.57,metal,0,24)
  // Keep the stairs open and set the illuminated queue rail behind the
  // capsule, clear of the elastic bands as the riders leave the ground.
  const rim=(i,y)=>[4.42*Math.sin(i*TAU/32),y,4.42*Math.cos(i*TAU/32)]
  for(let i=2;i<=30;i++){
    if(i%2===0){
      m.beam(rim(i,.55),rim(i,1.52),.05,ink)
      m.beam(rim(i,1.49),rim(i,1.64),.061,mint,5)
    }
    if(i===30)continue
    for(const h of [.92,1.45])m.beam(rim(i,h),rim(i+1,h),.034,h>1?coral:metal)
    m.beam(rim(i,.58),rim(i+.6,.58),.026,i%2?mint:gold,5)
  }
  for(let i=0;i<3;i++){
    const h=.14*(3-i)
    m.box(0,h/2,4.67+i*.46,3.16,h,.48,metal)
    m.box(0,h-.015,4.89+i*.46,2.96,.04,.05,gold,5)
  }
  for(const s of sides){
    m.box(-6+s*2.05,1.64,9,.18,3.6,.28,metal)
    m.beam([-6+s*2.05,.24,9],[-6+s*1.35,2.47,9],.065,coral)
  }
  m.box(-6,3.06,9,5.4,1.46,.52,ink)
  for(const dir of sides){
    const z=9+dir*.27
    m.box(-6,3.78,z,5.4,.075,.08,mint,5)
    const p=(dx,h)=>[-6+dx*dir,h,z]
    sign(p(-2.52,2.63),p(2.52,2.63),p(2.52,3.56),p(-2.52,3.56),'로켓 슬링샷',ink,'#ffdfab')
  }
  for(let i=0;i<3;i++)orb(m,-6+(i-1)*.68,2.12,9,.16,.16,.16,metal)
}
function cage(m){
  // An open titanium globe: meridians pass between the six seats, not across their sightlines.
  const sphere=(a,b)=>[2.16*Math.cos(b)*Math.sin(a),1.78*Math.sin(b),-2.16*Math.cos(b)*Math.cos(a)]
  for(let j=0;j<SLOTS;j++){
    const a=(j+.5)*TAU/SLOTS
    for(let i=0;i<12;i++)m.beam(sphere(a,-Math.PI/2+i*Math.PI/12),sphere(a,-Math.PI/2+(i+1)*Math.PI/12),.058,j%2?coral:silver)
  }
  for(const b of [-.63,.76]){
    for(let i=0;i<36;i++)m.beam(sphere(i*TAU/36,b),sphere((i+1)*TAU/36,b),.054,b<0?mint:gold,5)
  }
  drum(m,0,-1.45,0,1.04,1.64,.41,ink,0,30)
  drum(m,0,-1.04,0,1.64,1.71,.10,coral,0,30)
  drum(m,0,-.94,0,1.71,1.72,.08,metal,0,30)
  for(const s of sides){
    orb(m,s*2.06,.02,0,.23,.25,.31,metal)
    m.beam([s*2.04,.04,-.33],[s*2.04,.04,.33],.10,coral)
  }
}
function chair(m){
  harnessGrips(m,coral)
  m.box(0,-.19,.08,.59,.18,.64,ink)
  m.box(0,-.09,-.05,.51,.15,.48,'#28575f')
  m.box(0,.26,.19,.55,.72,.15,ink)
  m.box(0,.39,.102,.45,.44,.095,'#336771')
  m.box(0,.67,.15,.32,.20,.13,'#28575f')
  for(const side of sides){
    const a=[side*.225,.52,.14],b=[side*.225,.565,-.065],c=[side*.183,.18,-.245]
    m.beam(a,b,.05,coral);m.beam(b,c,.053,coral)
    m.beam(c,[side*.142,.09,-.27],.038,gold)
  }
  m.beam([-.15,.09,-.27],[.15,.09,-.27],.044,metal)
}
// A reusable unit beam scaled along its local Y axis. Its ends stay on the moving clevis.
function beamFrame(a,b){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],xz=Math.hypot(x,z),len=Math.hypot(xz,y)
  const ux=z/xz,uz=-x/xz
  return new Float32Array([ux,0,uz,0,x,y,z,0,-uz*y/len,-xz/len,ux*y/len,0,...a,1])
}
function draw(actors,w,player,seconds=0,riders=[]){
  const dist=Math.hypot(player.x-X,player.z-Z)
  if(dist>500)return
  const base=w.height(X,Z),root=pose(X,base,Z),model=capsule(w,motion(seconds))
  const mesh=(key,build)=>actors.geometry('slingshot-'+key,build)
  const put=(object,frame,cast=true)=>actors.r.push(object,frame,cast)
  put(mesh('station',m=>station(m,actors.atlas.writer(m,true))),root)
  put(mesh('capsule',cage),model)
  if(seconds>0&&seconds<5){
    const index=Math.min(2,Math.floor(seconds/.82))
    put(mesh('signal-'+index,m=>orb(m,0,0,0,.171,.171,.18,[coral,gold,mint][index],5)),
      multiply(root,pose(-6+(index-1)*.68,2.12,9)),false)
  }
  const cable=mesh('band',m=>m.box(0,.5,0,.10,1,.10,'#374d60'))
  for(const s of sides)for(const fore of sides){
    let a=[X+s*17.65,base+32.1,Z+fore*.63]
    const start=a,end=point(model,s*2.04,.04,fore*.30)
    const sag=Math.max(.16,2.7-.075*Math.abs(end[1]-start[1]))
    for(let i=1;i<=4;i++){
      const t=i/4,b=[mix(start[0],end[0],t),mix(start[1],end[1],t)-4*t*(1-t)*sag,mix(start[2],end[2],t)]
      put(cable,beamFrame(a,b),false);a=b
    }
  }
  if(dist>175)return
  const shell=mesh('seat',chair)
  for(let i=0;i<SLOTS;i++)put(shell,seatFrame(model,i),dist<95)
  for(const r of riders){
    if(r.firstPerson||!Number.isInteger(r.slot)||r.slot<0||r.slot>=SLOTS)continue
    const outfit=clamp(Math.trunc(r.outfit)||0,0,outfits.length-1)
    put(actors.geometry('fair-passenger-'+outfit,m=>buildSeatedDriver(m,outfit,true)),seatFrame(model,r.slot),dist<95)
  }
}
export const slingshotRide={id:'slingshot',name:'로켓 슬링샷',x:X,z:Z,board:{x:X,z:1392,heading:Math.PI,lift:0},
  slots:SLOTS,duration:DURATION,color:mint,solids,seat,camera,status,draw}
