import {Mesh,tint} from './mesh.js'
import {lineDoor} from './door-lining.js'
import {cabinPassenger,cabinSeating} from './panoramic-cabin.js'
import {lineRear,rearLength} from './rear-cabin.js'
import {tub,plate,cabinSides} from './cockpit-trim.js'
import {cabinInlays as inserts} from './road-cabin-instruments.js'
import {buildSteering} from './steering-art.js'
import {sideGlass,rearGlass} from './cockpit-mirrors.js'
import {monitor,ring,clock,nozzle,consoleBank,ridgeInlay} from './dash-art.js'
import {armrest} from './console-detail.js'

const black='#171c21',slate='#333a40',chrome='#b2b3ae',ivory='#bfc4c1'

function dashboard(m,d,left,right,nose,top,floor){
  const {form,accent,inlay,seat}=d,[rail,mat]=inserts[inlay]
  const glass=form==='tablet'||form==='rocket'||form==='semi'
  const gallery=form==='gallery'||form==='heritage',retro=form==='retro'
  const sport=['wrap','hex','five','bow','horseshoe'].includes(form)
  const face=glass?-.682:sport?-.617:gallery?-.638:-.652
  const brow=glass?-.333:top-.041
  const main=gallery?'#493b35':d.form==='pixel'?'#6a7071':retro?'#424448':'#353b42'
  // The top wraps down over the crash pad. Below it sits a real recessed
  // vent, a narrow edge light, a trim blade and the coloured lower bolster.
  const edge=[
    [nose,brow-.097,main,51],[-.95,brow-.034,main,51],[-.846,brow-.003,main,51],
    [face-.082,brow+.003,main,51],[face-.025,brow-.004,main,51],
    [face-.007,brow-.016,tint(main,1.05),51],[face,brow-.038,main,51],
    [face-.002,brow-.048,black,0],[face-.002,brow-.063,'#0e151c',0],
    [face+.000,brow-.067,retro?main:accent,retro?51:50],
    [face+.001,brow-(gallery?.142:.106),rail,mat],[face-.005,brow-(gallery?.150:.115),chrome,6],
    [face-.008,brow-.166,seat,51],[face-.041,brow-.238,tint(seat,.85),51],
    [face-.094,brow-.284,slate,51],[face-.19,floor,black,0]
  ]
  const at=(x,row)=>{
    const [z,y]=edge[row]
    const fall=gallery?.003:glass?.008:.023
    const curve=glass?.005:sport?.056:.027
    const wing=Math.min(1,Math.abs(x-.22))
    return [x,y+fall*wing*wing,z+curve*wing*wing]
  }
  function band(a,b,row){
    const [,,color,material]=edge[row]
    m.quad(at(a,row-1),at(a,row),at(b,row),at(b,row-1),color,material)
  }
  let last=left
  for(let j=1;j<=22;j++){
    const x=left+(right-left)*j/22
    for(let row=1;row<edge.length;row++)band(last,x,row)
    // Double-stitched rolled lip, interrupted at the dashboard centre.
    for(const delta of [0,.006]){
      const a=at(last,4),b=at(x,4)
      a[1]+=.001;b[1]+=.001;a[2]-=delta;b[2]-=delta
      m.beam(a,b,.00065,retro?'#3e4344':tint(seat,1.35))
    }
    last=x
  }
  // Demister slots and two shallow dash-top speaker grilles.
  for(const x of [left+.165,right-.168]){
    m.box(x,brow-.013,-.871,.183,.019,.078,'#2c3034')
    for(let j=-7;j<=7;j++)m.box(x+j*.010,brow-.002,-.871,.004,.003,.050,'#171b20')
  }
  for(const s of [-1,1]){
    const x=s<0?left+.119:right-.142
    if(d.vents!=='hidden'){
      const port=d.vents==='port',stack=d.vents==='stack'
      const height=port?.104:stack?.088:d.vents==='hex'?.07:.044
      nozzle(m,x,brow-(port?.06:.073),face+.029,port?.11:.136,height,d.vents,chrome)
    }
    const x0=s<0?left:right
    m.quad([x0,brow+.012,face-.17],[x0,brow-.017,face+.004],
      [x0,brow-.12,face+.009],[x0,brow-.123,face-.083],main,51)
  }
  if(form!=='coach')armrest(m,d,Math.min(.397,right*.313))
  if(form==='work'||form==='coach'){
    for(let i=0;i<5;i++){
      const x=.57+.036*i
      m.box(x,brow-.124,face+.015,.031,.044,.032,darkButton)
      m.box(x,brow-.112,face+.033,.014,.007,.003,i===3?'#ff8256':'#d9d9bc',50)
    }
    if(form==='coach')m.box(.755,brow+.015,-.746,.28,.042,.18,'#3f474a')
  }
  return {face,brow}
}
const darkButton='#25282b'
function hood(m,x,y,z,w,h,color,classic){
  // Twin leather binnacle and rolled front lip leave the top of the dials
  // just below the lower edge of the windscreen.
  const p=(u,t)=>{
    const rise=classic?.019*Math.sin(Math.abs(u)*Math.PI):.006*(1-u*u)
    return [x+w*u*(.54-.075*t),y+h*(.555-.39*t)+rise,z+.018-.15*t]
  }
  for(let i=0;i<22;i++){
    const a=i/11-1,b=(i+1)/11-1
    m.quad(p(a,0),p(b,0),p(b,1),p(a,1),color,51)
    m.beam(p(a,0),p(b,0),.0038,'#363b3c',51)
  }
}
function cluster(m,d,z=-.702){
  const simple=d.form==='retro'||d.form==='classic'||d.form==='work'||d.form==='coach'
  const w=d.form==='oxford'?.265:d.form==='mini'?.292:d.form==='five'?.352:.316
  const y=d.form==='coach'?-.25:-.235
  const h=d.form==='oxford'?.09:.108
  if(simple||['five','wrap','mini','horseshoe'].includes(d.form)){
    hood(m,0,y,z,w,h,'#33373b',simple)
    plate(m,0,y,z-.014,w+.033,h+.022,.085,.028,black,black)
  }else plate(m,0,y,z-.017,w+.027,h+.019,.03,.021,black,black)
  monitor(m,0,y,z,w,h,48,.33)
  if(d.gauges==='pair'||d.gauges==='compact'||d.gauges==='british'||d.gauges==='reserve'){
    const r=w*.144
    for(const s of [-1,1])ring(m,w*.276*s,y,z+.017,r,r-.0026,chrome,6,48)
  }
}
function navigator(m,x,y,z,w,h,tilt=.135){
  plate(m,x,y,z-.031,w+.028,h+.026,.036,.014,black,black)
  monitor(m,x,y,z,w,h,47,0,tilt)
}
function consoleUnit(m,d,face,brow){
  const cx=d.id==='morning'?.306:d.form==='mini'?.322:d.form==='work'?.336:.358
  const z=face+.042,form=d.form,classic=form==='retro'
  if(form==='tablet'||form==='rocket'||form==='semi'){
    const portrait=form==='rocket'
    const x=portrait?.297:.352,y=portrait?-.306:-.245
    const w=portrait?.204:.334,h=portrait?.283:.187
    const edge=d.id==='cybertruck'?'#696b6b':'#363a3c'
    plate(m,x,y,z-.019,w+.020,h+.020,.016,.011,edge,black)
    if(portrait){
      monitor(m,x,y+.089,z,w,.102,48,0,0,black)
      monitor(m,x,y-.056,z+.019,w,.168,47,0,0,black)
    }else{
      monitor(m,x-.102,y+.026,z,.123,.118,48,0,0,black)
      monitor(m,x+.069,y,z,.195,h,47,0,0,black)
      // Small vehicle silhouette anchored between lane markings.
      for(const s of [-1,1]){
        m.beam([x-.102+s*.041,y-.084,z+.013],[x-.102+s*.025,y-.042,z+.007],.0011,'#939da0')
        m.box(x-.102+s*.012,y-.070,z+.014,.010,.002,.003,'#e95043',50)
      }
      plate(m,x-.102,y-.059,z+.012,.034,.021,.006,.007,chrome,'#8a9598')
      if(form==='semi'){
        monitor(m,-.358,y,z,.284,h,47,0,-.12)
        m.beam([-.35,brow-.085,z-.05],[-.35,y,z-.06],.018,slate)
      }
    }
    m.beam([x,brow-.105,z-.065],[x,y,z-.045],.017,black)
    return
  }
  if(['curve','twin','pixel'].includes(form)){
    const round=form==='curve',light=form==='pixel',bmw=d.gauges==='m'||d.gauges==='x'
    const base=light?'#d1d5d1':black
    const y=-.241,x=round?.334:.342,h=light?.116:.113
    plate(m,.169,y,-.728,.684,h+.020,.027,.012,'#383f44',base)
    monitor(m,.005,y,-.699,.318,h,48,round?.25:0,0,base)
    monitor(m,x,y,round?-.674:-.693,.316,h,47,round?.25:0,round?.17:.036,base)
    if(light)for(let i=0;i<4;i++)m.box(.17,y-.018+i*.012,-.680,.005,.005,.003,'#8d999f')
    const split=d.vents==='stack'
    for(const s of [-1,1]){
      nozzle(m,x+s*.088,brow-.044,z,.157,split?.068:bmw?.043:.031,d.vents,chrome)
    }
    consoleBank(m,x,brow-.120,z,.292,d)
    if(bmw){
      m.box(.708,brow-.088,face+.025,.316,.024,.005,'#242e38',52)
      for(let i=0;i<10;i++){
        const u=.57+i*.026
        m.beam([u,brow-.098,face+.029],[u+.032,brow-.078,face+.029],.0017,i%2===0?d.accent:'#738b9d',50)
      }
    }
    return
  }
  cluster(m,d)
  if(form==='oxford'){
    const y=-.303
    ring(m,cx,y,z,.13,.122,chrome,6,60)
    ring(m,cx,y,z+.001,.122,.116,'#f45434',50,60)
    ring(m,cx,y,z,.116,0,black,0,50)
    monitor(m,cx,y+.002,z+.020,.187,.099,47)
    ring(m,cx,y-.078,z+.017,.021,.016,chrome,6,24)
    for(const s of [-1,1])nozzle(m,cx+s*.176,y,z,.074,.09,'port')
    consoleBank(m,cx,y-.164,z,.249,d)
  }else if(form==='gallery'||form==='heritage'){
    navigator(m,cx,-.267,z-.016,.254,.111)
    for(const s of [-1,1])nozzle(m,cx+s*.084,-.397,z,.095,.096,'port',ivory)
    // A single clock, either set between the vents or in the passenger fascia.
    m.box(.817,-.321,face+.029,.564,.149,.032,inserts[d.inlay][0],53)
    for(const y of [-.248,-.394])m.box(.817,y,face+.048,.565,.005,.005,ivory,6)
    if(form==='heritage')clock(m,cx,-.391,z+.001,.029)
    else{
      if(d.id==='phantom')ridgeInlay(m,face+.046)
      clock(m,.615,-.315,face+.050,.033)
      // Fluted organ-stop vent pulls either side of the central divider.
      m.box(cx,-.397,z-.004,.056,.075,.014,'#292725')
      for(const s of [-1,1]){
        const x=cx+s*.013
        ring(m,x,-.397,z+.006,.010,.006,chrome,6,20)
        ring(m,x,-.397,z+.007,.006,0,black,0,20)
        ring(m,x,-.397,z+.011,.0065,0,ivory,6,20)
      }
    }
    consoleBank(m,cx,-.492,z,.267,d)
  }else if(classic){
    for(const j of [-1,0,1])nozzle(m,cx+j*.091,-.331,z,.079,.078,'port')
    consoleBank(m,cx,-.425,z,.30,d)
  }else if(form==='hex'||form==='wrap'||form==='horseshoe'){
    const band=form==='hex'?'hex':d.vents
    for(const s of [-1,1])nozzle(m,cx+s*.066,-.278,z,.121,.074,band)
    if(d.id==='sf90'){
      // SF90's centre instrument binnacle carries the main display.
      navigator(m,.63,-.303,z,.25,.074,0)
      for(let j=0;j<3;j++)ring(m,cx-.073+j*.073,-.371,z,.029,.022,chrome,6)
    }else{
      const w=d.id==='urus'?.243:.164
      navigator(m,cx,-.419,z,w,.173,.125)
      for(const s of [-1,1])m.beam([cx+s*(w/2+.015),-.314,z],[cx+s*(w/2+.035),-.542,z+.073],.007,chrome,6)
      if(d.id==='revuelto'||d.id==='nevera')navigator(m,.677,-.318,z-.028,.248,.078,.04)
    }
    consoleBank(m,cx,-.55,z,.236,d)
  }else if(form==='coach'){
    navigator(m,.361,-.306,z,.193,.134)
    plate(m,.55,-.331,z,.138,.1,.023,.01,chrome,black)
    for(let i=0;i<12;i++)m.box(.501+i%4*.032,-.302-Math.floor(i/4)*.03,z+.005,.027,.021,.007,i===3?'#d64532':'#586064')
  }else{
    const raised=form==='pods'||form==='five'||form==='bow'||d.id==='avante'
    const w=form==='work'?.189:form==='mini'?.185:.232
    const y=raised?-.267:-.340
    navigator(m,cx,y,z,w,.117)
    if(form==='work'||form==='mini'||d.id==='sportage'||d.id==='rexton'){
      for(const s of [-1,1])nozzle(m,cx+s*(w/2+.046),y,z,.057,.128,'stack')
    }else for(const s of [-1,1])nozzle(m,cx+s*.065,raised?y-.101:y+.102,z,.111,.04,d.vents)
    consoleBank(m,cx,raised?-.461:-.46,z,.239,d)
  }
  if(d.id==='police'){
    m.box(.634,-.245,face,.172,.089,.112,slate)
    m.box(.634,-.247,face+.058,.145,.063,.007,black)
    for(let i=0;i<7;i++)m.box(.587+.016*i,-.239,face+.063,.009,.005,.002,i<4?'#6babf7':'#cb5e55',50)
  }
}

function pillar(m,side,top,nose,roof,panels){
  const s=Math.sign(side)
  const foot=[side,top-.155,nose+.04],head=[side*.92,roof,-.40]
  const pt=(u,v,depth)=>[foot[0]+(head[0]-foot[0])*u+s*v,foot[1]+(head[1]-foot[1])*u,foot[2]+(head[2]-foot[2])*u+depth]
  for(let j=0;j<5;j++){
    const a=j*.2,b=a+.2
    m.quad(pt(a,-.045,.049),pt(b,-.042,.049),pt(b,.025,.059),pt(a,.032,.059),panels,51)
    m.beam(pt(a,-.042,.049),pt(b,-.042,.049),.0024,'#41464b')
  }
}
export function buildDashboard(kind,paint,spec,convertible,d){
  const cabin=new Mesh(),bus=kind==='bus',low=kind==='track'||kind==='m4'||kind==='roadster'
  const width=spec.width,[left,right]=cabinSides(d.id,width)
  const floor=-(bus?1.18:low?.78:.90),sill=bus?-.38:low?-.22:-.28
  const fit=cabinSeating(d.id),rear=rearLength(fit)
  const roof=bus?.67:low?.34:.47,nose=bus?-1.12:low?-1.27:-1.16,top=low?-.255:-.27
  const [trim,material]=inserts[d.inlay]
  tub(cabin,{left,right,floor,sill,roof,rear,nose,top,cowl:top-.114,trim,upholstery:d.seat,bus,convertible,manual:d.form==='retro'})
  for(const side of [left,right]){
    pillar(cabin,side,top,nose,roof,d.form==='gallery'?'#a8947c':'#41464d')
    lineDoor(cabin,d,side,sill,floor,trim,material)
    sideGlass(cabin,side,paint,kind,d,sill)
  }
  lineRear(cabin,d,fit,left,right,sill,floor,roof,rear,convertible)
  const {face,brow}=dashboard(cabin,d,left,right,nose,top,floor)
  consoleUnit(cabin,d,face,brow)
  // Column shroud, independent indicator stalks and a trimmed mirror shell.
  // A tapering sleeve behind the hub leaves both needles in view.
  for(let j=0;j<20;j++){
    const point=(i,t)=>{
      const a=Math.PI*i/10
      return [(.047+t*.012)*Math.cos(a),-.292-.065*t+(.042+t*.012)*Math.sin(a),-.52-.18*t]
    }
    cabin.quad(point(j,0),point(j+1,0),point(j+1,1),point(j,1),'#292e33',51)
  }
  for(const s of [-1,1]){
    cabin.beam([s*.043,-.284,-.585],[s*.177,-.241,-.592],.0085,black)
    cabin.beam([s*.120,-.256,-.590],[s*.181,-.241,-.593],.012,slate)
    cabin.beam([s*.154,-.249,-.592],[s*.158,-.248,-.592],.0125,chrome,6)
  }
  rearGlass(cabin,d,kind,roof,nose,top)
  const wheelPivot=[0,bus?-.291:low?-.264:-.271,bus?-.54:-.515]
  const wheel=buildSteering(d.id,kind,bus?.144:low?.126:.132)
  const passenger=cabinPassenger(cabin,d,width)
  return {cabin,wheel,wheelPivot,passenger}
}
