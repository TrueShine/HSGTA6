// Stock wheels use the same 340 mm rolling radius as the suspension and garage wheels.
import {buildM4Wheel} from './m4-wheel.js'
import {buildRoadsterWheel} from './roadster-wheel.js'
import {clamp} from './math.js'

const tau=Math.PI*2
const silver=['#c2c5c6','#788189','#42494f'],graphite=['#899297','#424a50','#252b30']
const bright=['#d1d2cc','#979b9a','#50575a'],bronze=['#cab084','#897455','#4d4640']
const dark=['#6b737c','#363b42','#262a2e']

// Each option specifies the cast spoke pattern, rim diameter in inches and section width in mm.
// Centre-lock cars use one threaded nut in place of a passenger car's lug pattern.
function design(pattern,spokes,inches,section,metal=silver,lugs=5){
  return {pattern,spokes,inches,section,metal,lugs}
}
const designs={
  sedan:design('split',5,17,215),compact:design('blade',6,15,175),suv:design('fork',5,18,235),
  truck:design('steel',6,15,195,bright,6),x5:design('fork',5,21,275,graphite),
  countryman:design('blade',5,19,225,dark),rexton:design('split',6,18,255,graphite,6),
  morning:design('blade',7,15,175,silver,4),sportage:design('twin',5,19,245,graphite),
  m4:design('fork',5,19,275,dark),m4c:design('fork',5,19,275,dark),
  roadster:design('split',10,20,265,graphite),
  avante:design('blade',5,17,225),sonata:design('twin',5,19,245,graphite),
  grandeur:design('turbine',10,19,245,bright),santafe:design('block',6,20,255,graphite),
  sorento:design('block',5,20,255),carnival:design('twin',7,19,235,bright),
  ioniq5:design('lattice',5,20,255),ev6:design('blade',5,20,255,graphite),
  ray:design('block',4,15,175,bright,4),casper:design('aero',4,17,205,graphite,4),
  porter:design('steel',6,15,195,bright,6),bongo:design('steel',5,15,195,silver,6),
  model3:design('petal',5,18,235,dark),modely:design('turbine',10,20,255,graphite),
  ioniq6:design('aero',5,20,245,silver),ev9:design('block',4,21,285,graphite),
  urus:design('fork',5,22,285,graphite),revuelto:design('fork',6,21,265,dark,1),
  aventador:design('twin',7,20,255,graphite,1),sf90:design('blade',5,20,255,graphite),
  f40:design('star',5,17,245,bright,1),gt3rs:design('twin',10,20,275,bronze,1),
  mclaren:design('fork',5,19,245,graphite),r8:design('fork',5,20,245,bright),
  fordgt:design('star',10,20,245,graphite),chiron:design('fork',8,20,285,bright),
  jesko:design('star',5,20,265,dark,1),nevera:design('turbine',10,20,275,dark),
  taycan:design('aero',5,21,265,graphite),phantom:design('disc',15,22,255,bright),
  dawn:design('disc',7,21,255,bright),continental:design('twin',9,22,275,bright),
  dbs:design('split',10,21,265,graphite),amggt:design('fork',10,19,285,dark),
  cabrio:design('split',5,20,245,bright)
}
const bigBrakes=new Set(['roadster','m4','m4c','urus','revuelto','aventador','sf90','f40','gt3rs','mclaren','r8','fordgt','chiron','jesko','nevera','taycan','dbs','amggt','cabrio','continental'])
const lacquer={m4:'#1857aa',m4c:'#1857aa',countryman:'#a72f31',urus:'#cfac24',sf90:'#dbaf1e',
  f40:'#9d3336',gt3rs:'#c6a024',mclaren:'#cb6c27',chiron:'#4d83a5',jesko:'#8c9d55',
  nevera:'#519195',taycan:'#b59837',amggt:'#ab8948',cabrio:'#ad4039'}
const flatbed=type=>type==='porter'||type==='bongo'

function fit(type,spec,rear){
  const d=designs[type]||designs.sedan
  const radius=rear&&spec.rearRadius||spec.radius,track=rear&&spec.rearTrack||spec.track
  const inches=rear&&flatbed(type)?13:rear&&['m4','m4c','roadster','cabrio'].includes(type)?d.inches+1:d.inches
  const width=rear&&['m4','m4c','roadster','cabrio'].includes(type)?d.section+20:d.section
  const half=clamp(Math.min(width*.0005,(spec.width-track)*.5-.002)*.34/radius,.075,.153)
  const rim=clamp((inches*.0127+.006)*.34/radius,.18,.269)
  const rotor=rim*(bigBrakes.has(type)?.797:d.pattern==='steel'?.693:.763)
  return {d,half,rim,rotor,inches,radius}
}
// The painted fender has a rolled lip. A second, inboard shell closes the
// well behind the turning tyre. Leave an open bed above exposed truck axles.
export function buildArchLiners(m,type,spec){
  const low=spec.height<1.35
  const gap=low?.033:type==='bus'?.084:type==='rexton'||type==='cybertruck'?.067:.052
  for(const rear of [false,true]){
    if(rear&&(flatbed(type)||type==='semi'||type==='truck'))continue
    const z=rear?spec.axleRear:-spec.axleFront,hub=rear&&spec.rearRadius||spec.radius
    const track=(rear&&spec.rearTrack||spec.track)*.5
    const outer=track+(low?-.024:.018),inner=track-hub*.62
    const r=hub+gap,skirt=hub*.53
    const square=type==='santafe'||type==='cybertruck'
    for(const side of [-1,1]){
      const pivot=[side*inner,skirt,z]
      const edge=(i,x)=>{
        const a=Math.PI*clamp(i/16,0,1)
        const t=Math.cos(a)
        const rise=square?(1-Math.abs(t)**3.25)**(1/3.25):Math.sin(a)
        return [side*x,i<0||i>16?skirt:hub+r*rise,z-side*r*t]
      }
      for(let i=-1;i<=16;i++){
        const a=edge(i,inner),b=edge(i+1,inner)
        m.tri(pivot,a,b,'#12151a')
        m.quad(a,edge(i,outer),edge(i+1,outer),b,'#1c1f22')
      }
    }
  }
}

const polar=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)]
function band(m,x,r,xx,rr,color,material,count=32){
  for(let i=0;i<count;i++){
    const a=tau*i/count,b=tau*(i+1)/count
    m.quad(polar(x,r,a),polar(x,r,b),polar(xx,rr,b),polar(xx,rr,a),color,material)
  }
}
function sideTools(m,side){
  const at=(x,r,a)=>polar(side*x,r,side*a)
  const ring=(x,r,xx,rr,color,material=0,count=32)=>side===1
    ?band(m,x,r,xx,rr,color,material,count):band(m,-xx,rr,-x,r,color,material,count)
  const circle=(x,y,z,r,n,color,material=0,start=0)=>{
    for(let i=0;i<n;i++){
      const a=tau*i/n+start,b=tau*(i+1)/n+start
      m.tri([side*x,y,side*z],[side*x,y+r*Math.cos(a),side*(z+r*Math.sin(a))],
        [side*x,y+r*Math.cos(b),side*(z+r*Math.sin(b))],color,material)
    }
  }
  return {at,ring,circle}
}

// Moulded sidewall lettering follows the curvature and stays attached as the wheel rolls.
const glyphs={R:['110','101','110','101','101'],A:['010','101','111','101','101'],D:['110','101','101','101','110'],
  I:['1','1','1','1','1'],L:['100','100','100','100','111'],0:['111','101','101','101','111'],
  1:['01','11','01','01','01'],2:['110','001','010','100','111'],3:['110','001','010','001','110'],
  4:['101','101','111','001','001'],5:['111','100','110','001','110'],6:['011','100','111','101','111'],
  7:['111','001','010','010','010'],8:['111','101','111','101','111'],9:['111','101','111','001','110']}
function lettering(m,at,x,r,a,word){
  const em=.0037
  for(const char of word){
    const glyph=glyphs[char]
    for(let row=0;row<5;row++){
      const outer=r+em*(2.5-row),inner=outer-em*.86
      for(const run of glyph[row].matchAll(/1+/g)){
        const start=a-run.index*em/r,end=start-run[0].length*em*.94/r
        m.quad(at(x,inner,start),at(x,outer,start),at(x,outer,end),at(x,inner,end),'#424344',19)
      }
    }
    a-=(glyph[0].length+1)*em/r
  }
}

// UV.x runs once around the axle; UV.y walks from the bead across the
// shoulder to the crown. Packing a tread family in the spare integer range
// keeps both the rotating draw call and the existing 24-byte vertex layout.
const performanceTyres=new Set(['m4','m4c','roadster','revuelto','aventador','sf90','f40','gt3rs','mclaren',
  'r8','fordgt','chiron','jesko','nevera','taycan','dbs','amggt','cabrio'])
const utilityTyres=new Set(['suv','x5','rexton','sportage','santafe','sorento','ev9','urus','cybertruck'])
const touringTyres=new Set(['phantom','dawn','continental','grandeur','ioniq6','carnival'])
function treadFamily(type){
  if(performanceTyres.has(type))return 1
  if(utilityTyres.has(type))return 2
  if(type==='truck'||flatbed(type)||type==='bus'||type==='semi')return 3
  return touringTyres.has(type)?4:0
}
function sectionUV(x,r,half,rim,family){
  const cheek=Math.max(0,.329-r)/(.329-rim)
  return 2.5+5*family+Math.sign(x)*(Math.abs(x)/half+cheek)
}
function tyre(m,half,rim,type){
  const family=treadFamily(type)
  function strip(x,r,xx,rr,color){
    const v=sectionUV(x,r,half,rim,family),vv=sectionUV(xx,rr,half,rim,family)
    for(let i=0;i<32;i++){
      const u=i/32,uu=(i+1)/32,a=tau*u,b=tau*uu
      m.quad(polar(x,r,a),polar(x,r,b),polar(xx,rr,b),polar(xx,rr,a),color,57,uu,vv,u,v)
    }
  }
  const curve=[[-.87,.328],[-.68,.34],[-.42,.34],[-.39,.336],[-.35,.34],
    [.35,.34],[.39,.336],[.42,.34],[.68,.34],[.87,.328]]
  for(let i=1;i<curve.length;i++){
    const a=curve[i-1],b=curve[i]
    strip(a[0]*half,a[1],b[0]*half,b[1],i===3||i===7?'#202224':'#292b2d')
  }
  for(const side of [-1,1]){
    const ring=(x,r,xx,rr,c)=>side===1?strip(x,r,xx,rr,c):strip(-xx,rr,-x,r,c)
    ring(half*.87,.328,half,.306,'#282a2c')
    ring(half,.306,half,rim+.010,'#2a2b2d')
    ring(half,rim+.010,half*.96,rim+.005,'#2c2d2e')
    ring(half*.96,rim+.005,half*.94,rim,'#1c1e20')
  }
}

// These two authored performance wheels share the same tyre material but have
// staggered cross sections and different rim lips. Unwrap their existing
// triangles individually so interpolation never crosses an entire revolution.
function performanceUV(m,start,half,rim){
  for(let i=start*6;i<m.count*6;i+=18){
    if((m.u[i+3]>>>24)!==19)continue
    let origin=0
    for(let j=0;j<3;j++){
      const k=i+j*6,x=m.f[k],y=m.f[k+1],z=m.f[k+2]
      let u=Math.atan2(z,y)/tau
      if(j===0)origin=u
      else u+=Math.round(origin-u)
      const v=sectionUV(x,Math.hypot(y,z),half,rim,1)
      m.u[k+5]=(Math.round(u*1024)&65535)|(Math.round(v*1024)<<16)
      m.u[k+3]=(m.u[k+3]&0xffffff)|(57<<24)
    }
  }
}
function dressTyre(m,side,x,r,inch,rim,lip){
  const {at,circle}=sideTools(m,side)
  lettering(m,at,x,r,.15,'RADIAL')
  lettering(m,at,x,r,Math.PI+.08,'R'+inch)
  for(let i=0;i<24;i++){
    const a=tau*i/24+.062
    // Short ribs of rubber at mould joins, kept clear of both legends.
    if(Math.abs(Math.sin(a))<.32)continue
    m.quad(at(x,r+.013,a),at(x,r+.019,a+.008),at(x,r+.018,a+.011),at(x,r+.012,a+.003),'#37393b',19)
  }
  // Rubber valve stem and its small dark cap sit just inside the machined lip.
  const a=1.92,rad=rim-.018,y=rad*Math.cos(a),z=rad*Math.sin(a)
  circle(lip+.001,y,z,.007,9,'#292b2b')
  m.beam([side*(lip+.0005),y,side*z],[side*(lip+.010),y-.005,side*(z-.003)],.003,'#303231')
  circle(lip+.011,y-.005,z-.003,.004,7,'#4a4b4a')
}

// Angular locations are fractions of the pitch between spokes. Rounded ridges
// catch the sky on the front facet and leave the inner return in shadow.
function spoke(m,at,angle,pitch,half,rim,sections,metal){
  function row([radius,offset,width,depth]){
    const r=radius*rim,a=angle+offset*pitch,h=width*pitch
    return [at(depth*half-.003,r,a-h),at(depth*half,r,a-.41*h),
      at(depth*half-.002,r,a+h),at(depth*half-.014,r,a+h+.007)]
  }
  let last=row(sections[0])
  for(const s of sections.slice(1)){
    const next=row(s)
    for(let edge=0;edge<3;edge++)m.quad(last[edge],next[edge],next[edge+1],last[edge+1],metal[edge],6)
    last=next
  }
}
function spokes(m,at,d,half,rim){
  const pitch=tau/d.spokes
  const leaf=(a,rows)=>spoke(m,at,a,pitch,half,rim,rows,d.metal)
  for(let i=0;i<d.spokes;i++){
    const a=i*pitch
    switch(d.pattern){
      case 'fork':{
        leaf(a,[[.19,0,.21,.70],[.37,.018,.135,.77],[.53,.034,.083,.87]])
        for(const sign of [-1,1])leaf(a,[[.47,.029+sign*.034,.053,.84],[.68,.033+sign*.115,.043,.92],
          [.86,.031+sign*.18,.045,.96],[.974,.024+sign*.22,.058,.92]])
        break
      }
      case 'split':case 'twin':{
        const straight=d.pattern==='twin'
        for(const s of [-1,1])leaf(a,[[.18,s*(straight?.12:.046),.117,.71],
          [.45,s*(straight?.13:.081),.089,.78],[.72,s*(straight?.16:.165),.066,.91],
          [.972,s*(straight?.16:.26),.059,.94]])
        break
      }
      case 'aero':case 'block':{
        const block=d.pattern==='block',sweep=block?.065:.26
        // A recessed dark aero fin and bright diamond-cut shoulder, with a true open relief slot.
        spoke(m,at,a,pitch,half,rim,[[.20,-.02,.37,.74],[.57,.012,.27,.85],[.96,sweep-.095,.216,.88]],
          [d.metal[1],d.metal[2],'#282b30'])
        leaf(a,[[.21,-.15,.12,.78],[.58,.047,.075,.92],[.824,sweep+.074,.065,.98],[.964,sweep+.037,.082,.95]])
        leaf(a,[[.765,sweep-.22,.055,.89],[.86,sweep-.13,.084,.95],[.964,sweep-.087,.125,.96]])
        break
      }
      case 'lattice':{
        // A pair of diamond-cut webs surrounds a dark, slotted aero insert.
        // Alternating polished braces make a repeated lattice across all five lobes.
        spoke(m,at,a,pitch,half,rim,[[.22,0,.16,.71],[.58,0,.20,.76],
          [.84,0,.27,.85],[.969,0,.26,.88]],[d.metal[2],'#383d42','#282e32'])
        for(const s of [-1,1]){
          leaf(a,[[.20,s*.084,.098,.77],[.48,s*.137,.065,.85],[.75,s*.23,.044,.92],[.969,s*.335,.045,.95]])
          leaf(a,[[.50,-s*.141,.026,.855],[.75,s*.214,.032,.92]])
          leaf(a,[[.75,s*.22,.024,.921],[.967,s*.045,.034,.952]])
        }
        break
      }
      case 'petal':{
        // Five near-flush aero covers leave a crescent at the trailing edge of each panel.
        leaf(a,[[.22,-.068,.37,.79],[.52,.01,.42,.91],[.78,.12,.33,.967],[.97,.22,.31,.956]])
        spoke(m,at,a,pitch,half,rim,[[.39,-.286,.066,.877],[.70,-.154,.058,.958],
          [.89,-.058,.043,.985],[.966,.034,.035,.969]],['#898e91','#51565c','#34383d'])
        break
      }
      case 'steel':{
        // Through-holes separate the pressed steel arms. Two spun flanges curl around each hole.
        leaf(a,[[.23,0,.48,.96],[.50,0,.47,.83],[.66,.025,.2,.66],[.82,.04,.196,.72],[.934,0,.48,.86]])
        break
      }
      case 'disc':{
        leaf(a,[[.19,0,.50,.93],[.58,0,.5,.96],[.70,.015,.460,.97],[.975,.035,.36,.94]])
        break
      }
      case 'turbine':case 'blade':case 'star':{
        const star=d.pattern==='star',blade=d.pattern==='blade'
        const sweep=star?0:blade?.27:.365,width=star?.086:blade?.15:.227
        leaf(a,[[.18,-.025,.214,.69],[.39,-.034,.162,.76],[.69,sweep*.46,width*.82,.91],[.972,sweep,width,.94]])
        break
      }
    }
  }
}
function rotor(m,{at,ring,circle},half,outer,drilled){
  const x=half*.51
  ring(x-.011,outer-.002,x-.003,outer,'#56595a',6,28)
  ring(x-.003,outer,x,outer-.004,'#8b8e8d',6,28)
  ring(x,outer-.004,x,outer*.61,'#757979',56,28)
  ring(x,outer*.61,x-.002,outer*.56,'#626668',6,28)
  ring(x-.002,outer*.56,x+.003,outer*.42,'#484e50',6,24)
  circle(x+.003,0,0,outer*.42,20,'#33393a',6)
  if(drilled)for(let lane=0;lane<2;lane++){
    for(let i=0;i<18;i++){
      const a=tau*i/18+lane*.13,rad=outer*(lane?.713:.864),r=.0034
      m.quad(at(x+.0008,rad+r,a),at(x+.0008,rad,a+r/rad),
        at(x+.0008,rad-r,a),at(x+.0008,rad,a-r/rad),'#35393a')
    }
  }
}
function capFace(m,at,x,r,{u,v,du,dv}){
  const side=Math.sign(at(x,0,0)[0]),n=(62<<24)|(side*127&255)
  const edge=a=>m.push(at(x,r,a),n,0xffffff,u-Math.sin(a)*du,v-Math.cos(a)*dv)
  for(let i=0;i<22;i++){
    m.push(at(x,0,0),n,0xffffff,u,v)
    edge(i*tau/22);edge((i+1)*tau/22)
  }
}
function hub(m,api,d,type,half,mark){
  const {at,ring,circle}=api
  const x=half*(d.pattern==='disc'?.981:d.pattern==='steel'?1.008:.824)
  const lugs=d.lugs,single=lugs===1,cap=single?.034:.026
  ring(x-.009,.068,x,.057,d.metal[1],6,24)
  circle(x,0,0,.057,24,d.metal[1],6)
  if(single){
    circle(x+.001,0,0,.045,22,'#24282b')
    circle(x+.003,0,0,.041,6,type==='f40'?'#a39281':d.metal[0],6,.18)
  }else for(let i=0;i<lugs;i++){
    const a=tau*(i+.5)/lugs,r=.044,y=r*Math.cos(a),z=r*Math.sin(a)
    circle(x+.0008,y,z,.0093,8,'#2e3235')
    circle(x+.002,y,z,.0064,6,'#959896',6,a)
  }
  ring(x+.001,cap+.003,x+.004,cap,d.metal[0],6,22)
  if(mark)return capFace(m,at,x+.0045,cap,mark)
  const brightCap=['sf90','f40'].includes(type)?'#d8ab39':'#30383c'
  circle(x+.0043,0,0,cap,22,brightCap,1)
  if(type==='phantom'||type==='dawn')return
  // A contrasting inlay gives the hub a visible orientation as the rim rotates.
  if(type==='x5'){
    for(let i=0;i<20;i++)m.tri(at(x+.005,0,0),at(x+.005,.017,i*tau/20),at(x+.005,.017,(i+1)*tau/20),
      Math.floor(i/5)%2?'#d9dddc':'#5b91ae',1)
  }else{
    const w=cap*.65
    const point=(y,z)=>at(x+.005,Math.hypot(y,z),Math.atan2(z,y))
    m.quad(point(.001,-w),point(.004,-w*.54),point(.003,w),point(-.001,w*.64),d.metal[0],6)
  }
}

export function buildRoadWheel(m,type,spec,rear=false,mark=undefined){
  const {d,half,rim,rotor:outer,inches}=fit(type,spec,rear)
  if(type==='m4'||type==='m4c'||type==='roadster'){
    const rocket=type==='roadster',start=m.count
    if(rocket)buildRoadsterWheel(m,rear)
    else buildM4Wheel(m,rear)
    const originalHalf=rocket?(rear?.140:.123):(rear?.142:.138)
    const originalRim=rocket?(rear?.265:.258):(rear?.254:.243)
    const rotorFace=rocket?0x656967:0x737578
    const widthScale=half/originalHalf
    for(let i=start;i<m.count;i++){
      const v=i*6
      m.f[v]*=widthScale
      const packed=m.u[v+3],nx=(packed<<24>>24)/widthScale,ny=packed<<16>>24,nz=packed<<8>>24
      const normalize=127/(Math.hypot(nx,ny,nz)||1)
      const material=m.u[v+4]===rotorFace?56:packed>>>24
      m.u[v+3]=(Math.round(nx*normalize)&255)|(Math.round(ny*normalize)&255)<<8|
        (Math.round(nz*normalize)&255)<<16|material<<24
    }
    performanceUV(m,start,half,originalRim)
    // Place marks on the outside of the moulded shoulder, including its gentle camber.
    for(const s of [-1,1]){
      dressTyre(m,s,half+.0009,.292,inches,originalRim,half-.007)
      if(rocket&&mark)capFace(m,sideTools(m,s).at,(originalHalf-.0214)*widthScale,.0267,mark)
    }
    return
  }
  tyre(m,half,rim,type)
  for(const side of [-1,1]){
    const api=sideTools(m,side),{ring,circle,at}=api,lip=half*.956
    dressTyre(m,side,half+.00065,(.306+rim+.010)*.5,inches,rim,lip)
    ring(half*.94,rim,lip,rim-.002,d.metal[0],6)
    ring(lip,rim-.002,half*.936,rim-.006,d.metal[1],6)
    ring(half*.936,rim-.006,half*.29,rim-.012,'#454b4f',6)
    circle(half*.29,0,0,rim-.012,32,'#25292b')
    rotor(m,api,half,outer,bigBrakes.has(type))
    spokes(m,at,d,half,rim)
    hub(m,api,d,type,half,mark)
  }
}

// Axle-fixed hardware shares the wheel's translation, steering and scale.
// A two-piece casting wraps around the spinning iron track on both sides.
export function buildRoadBrake(m,type,spec,rear=false){
  const {half,rotor:outer}=fit(type,spec,rear),large=bigBrakes.has(type)
  const color=lacquer[type]||(large?'#55585a':'#64676a')
  const x=half*.625
  for(const side of [-1,1]){
    const direction=rear?1:-1
    const pt=(depth,rad,angle)=>[side*depth,rad*Math.sin(angle),direction*rad*Math.cos(angle)]
    const radius=type==='m4'||type==='m4c'?(rear?.185:.191):type==='roadster'?(rear?.183:.197):outer
    const depth=type==='m4'||type==='m4c'?half*.76:type==='roadster'?half*.79:x
    const cast=(angle,bulge)=>[pt(depth-.025,radius+.006,angle),pt(depth-.005,radius+bulge,angle),
      pt(depth,radius+bulge-.006,angle),pt(depth,radius-.027,angle),pt(depth-.008,radius-.041,angle)]
    const span=large&&!rear?.42:.33,segments=large&&!rear?8:6
    let previous
    for(let i=0;i<=segments;i++){
      const angle=span*(i*2/segments-1),current=cast(angle,.010+.011*Math.sin(i*Math.PI/segments))
      if(previous)for(let edge=0;edge<4;edge++){
        m.quad(previous[edge],current[edge],current[edge+1],previous[edge+1],edge===0?'#424749':color,edge===0?0:1)
      }
      if(i===0||i===segments)for(let j=1;j<4;j++)m.tri(current[0],current[j],current[j+1],color,1)
      previous=current
    }
    if(large){
      for(let i=-1;i<=1;i++){
        const a=i*.092,w=.017
        m.quad(pt(depth+.0009,radius-.012,a-w),pt(depth+.0009,radius-.012,a+w),
          pt(depth+.0009,radius-.003,a+w+.026),pt(depth+.0009,radius-.003,a-w+.026),'#d3d3c8')
      }
    }
    m.beam(pt(depth-.019,radius+.006,-span*.53),pt(depth-.015,radius+.017,-span*.42),.0035,'#8f928e',6)
    if(type==='phantom'||type==='dawn'){
      // The counterweighted monogram on the centre cap rides with the axle.
      const front=half*.981+.0054,col='#bfc5c6'
      for(const s of [-1,1]){
        const stroke=(y,z,yy,zz)=>m.beam([side*front,y,side*(z+s*.0034)],[side*front,yy,side*(zz+s*.0034)],.0011,col,6)
        stroke(-.012,-.005,.012,-.005);stroke(.011,-.005,.011,.002)
        stroke(.011,.002,.006,.005);stroke(.006,.005,0,.001)
        stroke(0,.001,0,-.005);stroke(0,0,-.011,.006)
      }
    }
  }
}

function heavyRim(m,api,half,rim,semi){
  const {at,ring,circle}=api,ports=semi?10:8,pitch=tau/ports,x=half*.87
  const paint=semi?'#b9bdbd':'#9babae',dark=semi?'#72797c':'#687779'
  const inner=rim*.44,outer=rim*.87,mid=(inner+outer)/2
  // Join each eight-sided ventilation opening to its sector of the stamped dish.
  // A return lip follows the actual hole and reveals the drum behind it.
  const bounds=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]]
  const point=(angle,r)=>at(x+(r-mid)*.35,r,angle)
  for(let section=0;section<ports;section++){
    const angle=section*pitch,a=[],b=[],c=[]
    for(let k=0;k<8;k++){
      const [u,v]=bounds[k],t=tau*(k/8-.375)
      a.push(point(angle+u*pitch*.5,mid+v*(outer-inner)*.5))
      const hr=mid+Math.sin(t)*(outer-inner)*.31,ha=angle+Math.cos(t)*pitch*.293
      b.push(point(ha,hr))
      c.push(at(x+(hr-mid)*.35-.009,hr,ha))
    }
    for(let k=0;k<8;k++){
      const next=(k+1)%8
      m.quad(a[k],a[next],b[next],b[k],paint,6)
      m.quad(b[k],b[next],c[next],c[k],dark,6)
    }
  }
  // Each port uses one dark cavity rather than a black graphic on silver steel.
  circle(half*.42,0,0,outer,24,'#32393a')
  ring(x+(inner-mid)*.35,inner,half*1.02,inner*.87,paint,6,ports*4)
  circle(half*1.02,0,0,inner*.87,ports*4,paint,6)
  ring(x+(outer-mid)*.35,outer,half*.97,rim-.007,dark,6,ports*4)
  ring(half*.97,rim-.007,half*.99,rim-.002,paint,6,32)
  ring(half*.99,rim-.002,half*.94,rim,'#b6bebe',6,32)
  for(let j=0;j<10;j++){
    const a=tau*(j+.5)/10,r=inner*.68,y=r*Math.cos(a),z=r*Math.sin(a)
    circle(half*1.021,y,z,.008,7,'#4c5455')
    circle(half*1.035,y,z,.0062,6,'#a7b0b0',6,a)
  }
  ring(half*1.025,inner*.45,half*1.11,inner*.37,dark,6,20)
  circle(half*1.11,0,0,inner*.37,20,semi?'#737f83':'#829494',6)
  circle(half*1.115,0,0,inner*.16,16,semi?'#555f63':'#596667')
}
function goldAeroCover(m,api,half,rim){
  const {ring,circle,at}=api
  // Crown the continuous shell and roll its outer lip around the shadowed air gap.
  ring(half*.94,rim,half*.985,rim-.003,'#d8c38e',6,40)
  ring(half*.985,rim-.003,half*.91,rim-.008,'#9f865b',6,40)
  circle(half*.87,0,0,rim-.005,40,'#4b4136')
  ring(half*.903,rim-.010,half*1.005,rim*.942,'#b29b6b',6,40)
  ring(half*1.005,rim*.942,half*1.045,rim*.81,'#c3a775',1,40)
  ring(half*1.045,rim*.81,half*1.086,rim*.57,'#c9ac77',1,40)
  ring(half*1.086,rim*.57,half*1.112,rim*.22,'#ccb07b',1,40)
  circle(half*1.112,0,0,rim*.22,40,'#ccb07b',1)
  for(let i=0;i<20;i++){
    const a=i*tau/20
    m.quad(at(half*.93,rim-.008,a),at(half*.967,rim-.011,a+.012),
      at(half*.967,rim-.011,a+.080),at(half*.93,rim-.008,a+.068),'#b7a170',6)
  }
}
function cybertruckCover(m,api,half,rim){
  const {at,ring,circle}=api
  const pitch=tau/7
  ring(half*.94,rim,half*.965,rim-.007,'#576067',6)
  ring(half*.965,rim-.007,half*.40,rim-.013,'#343b40')
  circle(half*.41,0,0,rim-.013,28,'#252a2d')
  rotor(m,api,half,rim*.80,false)
  ring(half*.76,.128,half*.89,.084,'#353b41',1,14)
  ring(half*.89,.084,half*.935,.051,'#41484e',1,7)
  for(let i=0;i<7;i++){
    const a=pitch*i
    // The seven projecting cover blades line up with the rubber shoulder blocks.
    const q=(depth,r,turn)=>at(half*depth,r,a+turn*pitch)
    m.quad(q(.79,.047,-.36),q(.82,.047,.36),q(.98,.174,.24),q(.97,.173,-.16),'#333a41',1)
    m.quad(q(.97,.173,-.16),q(.98,.174,.24),q(1.04,.268,.19),q(1.05,.274,-.105),'#4c5359',1)
    m.quad(q(1.05,.274,-.105),q(1.04,.268,.19),q(1.017,.287,.13),q(1.024,.294,-.12),'#3d444b')
    m.quad(q(.944,.082,-.26),q(.921,.098,.01),q(1.026,.205,.045),q(1.014,.210,-.12),'#555c60',1)
    m.quad(q(1.014,.210,-.12),q(1.026,.205,.045),q(1.055,.269,.02),q(1.056,.274,-.104),'#50585e',1)
    m.quad(q(.79,.047,-.36),q(.97,.173,-.16),q(1.05,.274,-.105),q(.88,.198,-.25),'#262b30')
    m.quad(q(.98,.174,.24),q(1.04,.268,.19),q(.965,.266,.225),q(.85,.176,.29),'#272c31')
    for(const dir of [-1,1]){
      m.quad(q(1.007,.282,dir*.24),q(1.005,.305,dir*.245),q(.882,.325,dir*.285),q(1.003,.300,dir*.30),'#333538',19)
    }
  }
  circle(half*.944,0,0,.055,7,'#272d32')
  circle(half*.955,0,0,.041,7,'#525b60',1)
  circle(half*.966,0,0,.021,7,'#394147',1)
}
export function buildTransitWheel(m){
  const half=.102,rim=.208
  tyre(m,half,rim,'bus')
  for(const side of [-1,1]){
    const api=sideTools(m,side)
    heavyRim(m,api,half,rim,false)
    dressTyre(m,side,half+.0007,.27,22,rim,half*.981)
  }
}
export function buildDisplayWheel(m,type,side,radius){
  const semi=type==='semi',cab=type==='cybercab',scale=radius/.34
  const half=(semi?.157:cab?.106:.145)/scale,rim=semi?.203:cab?.258:.208
  const start=m.count
  tyre(m,half,rim,type)
  const api=sideTools(m,side)
  if(semi)heavyRim(m,api,half,rim,true)
  else if(cab)goldAeroCover(m,api,half,rim)
  else cybertruckCover(m,api,half,rim)
  dressTyre(m,side,half+.0007,(rim+.316)*.5,semi?22:20,rim,half*.96)
  const inner=sideTools(m,-side)
  inner.ring(half*.94,rim,half*.81,rim-.010,'#505557')
  inner.circle(half*.81,0,0,rim-.010,32,'#373b3e')
  // These demonstration vehicles use full-scale wheel meshes directly in their axle poses.
  for(let i=start*6;i<m.count*6;i+=6){
    m.f[i]*=scale;m.f[i+1]*=scale;m.f[i+2]*=scale
  }
}
