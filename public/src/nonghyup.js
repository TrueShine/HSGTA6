// Seoyang-ro 41. Fronts are aligned to the cadastral outline, from the parking side.
import {marketPosts} from './parking.js'
import {roof} from './architecture.js'

const silver='#acb1b4',joint='#81888c',metal='#c6d0cc',green='#197359',glass='#496269'
function frontage(m,b,sign,x0,z0,x1,z1){
  const width=Math.hypot(x1-x0,z1-z0),rx=(x1-x0)/width,rz=(z1-z0)/width
  const p=(u,h,v)=>[x0+rx*u-rz*v,b.y+h,z0+rz*u+rx*v]
  const panel=(a,c,l,h,v,col,mat=0)=>m.quad(p(a,l,v),p(c,l,v),p(c,h,v),p(a,h,v),col,mat)
  const box=(u,h,v,w,t,d,col,mat=0)=>m.obox(...p(u,h,v),w,t,d,rx,rz,col,mat)
  const label=(a,c,l,h,v,text,bg,fg)=>sign(p(a,l,v),p(c,l,v),p(c,h,v),p(a,h,v),text,bg,fg,true)
  return {p,panel,box,label,width}
}
function glazing(f,a,c,low,high,panes){
  const {panel,box}=f
  panel(a,c,low,high,.042,'#363f44')
  panel(a+.065,c-.065,low+.08,high-.08,.058,glass,2)
  for(let i=0;i<=panes;i++)box(a+(c-a)*i/panes,(low+high)/2,.087,.055,high-low,.115,metal,6)
  panel(a,c,high-.68,high-.61,.122,metal,6)
  box((a+c)/2,low,.115,c-a+.10,.10,.24,'#878d8e')
}
function cartRack(f){
  const {box}=f
  // Nested baskets over their undercarriage; individually spaced green handles
  // give the row its distinctive ribbed outline without modeling every wire.
  box(15.81,.63,.66,3.04,.31,.66,'#687b78',6)
  box(15.81,.22,.65,2.96,.085,.59,'#555e60')
  for(let i=0;i<9;i++){
    const u=14.49+i*.334
    box(u,.78,.68,.035,.04,.69,metal,6)
    box(u,.94,.65,.056,.055,.63,'#218667')
    for(const v of [.37,.94]){
      box(u,.81,v,.043,.25,.042,'#258166')
      box(u,.32,v,.038,.31,.037,metal,6)
      if(v>.9)box(u,.15,v,.103,.107,.071,'#303335')
    }
  }
}
function entrance(m,f){
  const {p,panel,box,label,width:w}=f
  glazing(f,.22,7.28,.08,3.50,4)
  glazing(f,7.54,12.22,.035,3.48,3)
  for(const u of [8.76,10.95])panel(u-.05,u+.05,1.02,1.42,.145,metal)
  for(const u of [14.22,16.65])glazing(f,u-.47,u+.47,1.92,2.54,2)
  // Blue-green glass awning over the entrance with thin metal rafters.
  for(let i=0;i<11;i++){
    const a=i*w/11,c=(i+1)*w/11
    m.quad(p(a,3.77,.03),p(a,3.60,1.60),p(c,3.60,1.60),p(c,3.77,.03),'#588987',2)
    m.beam(p(a,3.77,.035),p(a,3.60,1.60),.043,metal,6)
  }
  box(w/2,3.60,1.59,w,.10,.12,'#bdc8c7',6)
  // Gold cooperative symbol and the separated green names above the canopy.
  const emblem=(points)=>{
    const [a,b,c]=points.map(([u,h])=>p(u,h,.16))
    m.tri(a,b,c,'#eeb73d')
  }
  emblem([[.78,5.63],[1.52,5.21],[1.16,4.86]])
  emblem([[2.14,5.63],[1.47,5.23],[1.77,4.86]])
  label(2.33,11.35,4.63,5.54,.095,'화순농협 서부지점',silver,green)
  label(11.86,17.72,4.59,5.55,.096,'하나로마트',silver,'#247e71')
  cartRack(f)
}

export function buildNonghyup(m,w,b,sign,detail=true){
  if(b.i!==852||(b.address&&b.address!=='서양로 41'))return false
  const H=b.height,r=b.ring,pts=[]
  for(let i=0;i<r.length;i+=2){
    const j=(i+2)%r.length
    const f=frontage(m,b,sign,r[j],r[j+1],r[i],r[i+1]),s=f.width
    const low=Math.min(b.y,w.height(r[i],r[i+1]),w.height(r[j],r[j+1]))-b.y-.20
    f.panel(0,s,low,H,0,silver)
    pts.push([r[i],b.y+H,r[i+1]])
    if(!detail)continue
    f.box(s/2,H-.045,.02,s,.09,.14,metal)
    const n=Math.ceil(s/1.55)
    for(let k=1;k<n;k++)f.panel(s*k/n-.012,s*k/n+.012,0,H-.09,.006,joint)
    for(let h=1.04;h<H-.15;h+=1.04)f.panel(0,s,h,h+.018,.009,joint)
  }
  roof(m,pts,'#8b9694')
  const west=frontage(m,b,sign,-238.1,802.2,-219.7,802),main=frontage(m,b,sign,-219.8,797,-201.3,796.7)
  // The local food lettering turns the projecting west pavilion's corner.
  const inside=frontage(m,b,sign,-219.7,802,-219.8,797)
  for(const f of [west,inside]){
    f.box(f.width/2,H+.24,-.16,f.width,.49,.38,silver)
    f.box(f.width/2,H+1.04,-.19,f.width,1.17,.37,'#508a64')
    if(detail){
      const mid=f.width/2,half=Math.min(4.28,mid-.20)
      f.label(mid-half,mid+half,H+.91,H+1.55,.021,'LOCAL FOOD','#508a64','#faf5d7')
      f.label(mid-half,mid+half,H+.50,H+.88,.022,'화순 로컬푸드 직매장','#508a64','#eef1d8')
    }
  }
  if(!detail)return true
  entrance(m,main)
  west.label(.38,3.46,3.68,4.33,.055,'NH','#2b7296','#ffffff')
  west.label(3.48,18.08,3.68,4.33,.056,'화순농협 365 Auto Bank',green,'#f2f2dc')
  glazing(west,2.2,5.37,1.13,2.84,3)
  glazing(inside,1.62,4.76,.04,2.87,2)
  inside.label(.21,4.88,3.00,3.59,.088,'365 Auto Bank',green,'#edead3')
  inside.box(3.81,.95,.24,.66,1.68,.39,'#acb8b5')
  inside.panel(3.58,4.04,1.13,1.49,.446,'#2e434b')
  inside.panel(3.63,4.01,.85,.91,.45,'#405254')
  const bakery=frontage(m,b,sign,-201.4,782,-192.7,781.8)
  glazing(bakery,1.44,7.15,.26,3.26,4)
  bakery.box(4.94,3.25,.46,6.8,.18,.91,'#a83336')
  bakery.box(4.94,3.12,.90,6.8,.16,.055,'#972e32')
  bakery.label(6.91,8.28,2.00,2.62,.081,'미담','#faf0d8','#9e4541')
  bakery.box(4.36,.106,.44,6.32,.22,.89,'#635953')
  bakery.box(4.36,.065,1.02,6.32,.13,.30,'#716762')
  for(const x of marketPosts){
    const z=798.45,y=w.height(x,z)
    m.box(x,y+.025,z,.22,.055,.22,'#545857')
    m.box(x,y+.43,z,.084,.80,.084,'#cf552b')
    for(const h of [.44,.67])m.box(x,y+h,z,.087,.075,.087,'#f6f0d8')
  }
  return true
}
