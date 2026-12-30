// Original four-wheel convertibles. Front is -Z. The open cockpit, unbroken
// rear deck and three independently upholstered roof bows share one set of stations.
import {britishGrand,face,outline} from './british-grand.js'
import {m4} from './m4.js'
import {trackSpecials} from './track-specials.js'
import {clamp,mix,multiply,pose,smooth} from './math.js'
import {Mesh,tint} from './mesh.js'
import {designFor} from './cabin-design.js'
import {convertibleMirror,convertibleHeader,convertibleInstruments,convertibleDoorTrim,convertibleConsole,convertibleSeatBack,seatRest} from './convertible-details.js'
import {buildSeatedDriver,buildDrivingArms,steeringHub} from './people.js'

const up=[0,1,0],metal='#a9b7bb',dark='#151b20',black='#24292e'
const bodies={dawn:britishGrand.phantom,m4c:m4,cabrio:trackSpecials.gt3rs}
const definitions={
  dawn:{name:'던',make:'롤스로이스',year:'2018 · Dawn',length:5.285,width:1.947,height:1.502,base:3.112,front:1.63,track:1.622,radius:.365,mass:2560,
    tuning:[69.4,6.4,.95],hood:1.44,belt:.96,cowl:-.87,back:1.37,headerTop:-.02,rearTop:.88,cloth:'#44484c'},
  m4c:{name:'M4 컨버터블',make:'BMW',year:'2024 · G83',length:4.794,width:1.887,height:1.394,base:2.857,front:1.53,track:1.613,radius:.338,mass:2050,
    tuning:[69.4,9.0,1.08],hood:1.32,belt:.884,cowl:-1.02,back:1.26,headerTop:-.22,rearTop:.79,cloth:'#303740'},
  cabrio:{name:'911 카브리올레',make:'포르쉐',year:'2024 · 992',length:4.519,width:1.852,height:1.297,base:2.45,front:1.24,track:1.58,radius:.34,mass:1680,
    tuning:[81,9.7,1.13],hood:1.24,belt:.825,cowl:-.96,back:1.13,headerTop:-.26,rearTop:.73,cloth:'#302d2c'}
}
function carModel(type,definition){
  const d={...definition,leather:designFor(type).seat}
  const spec={length:d.length,width:d.width,height:d.height,axleFront:d.front,axleRear:d.base-d.front,track:d.track,
    rearTrack:d.track+(type==='cabrio'?.028:-.008),radius:d.radius,rearRadius:d.radius+(type==='cabrio'?.022:0)}
  const base=bodies[type],plates=base.plates.map((n,i)=>i%2?mapLength(n,base.spec,spec):n*d.height/base.spec.height)
  return {name:d.name,make:d.make,year:d.year,spec,plates,tuning:d.tuning,mass:d.mass,hood:d.hood,
    build:(m,paint)=>buildOpen(m,type,d,spec,paint)}
}
export const convertibles=Object.fromEntries(Object.entries(definitions).map(([id,d])=>[id,carModel(id,d)]))

// Seat, pedals and steering wheel share the same hip point in all three cars.
// The lower sports-car seats leave clearance for the cloth top when closed.
const seat=d=>[-d.width*.235,d.height-.884,d.headerTop+.28]
export function drawDriverArms(actors,frame,v,dist=0,inside=false){
  const step=Math.round(clamp(v.steer||0,-1,1)*9)
  const arms=actors.geometry('driver-arms-'+step+'-'+(v.outfit||0),m=>buildDrivingArms(m,-step*.082,v.outfit))
  actors.r.push(arms,frame,!inside&&dist<45)
}
export function drawConvertible(actors,body,v,dist,occupied){
  const d=definitions[v.type]
  drawCanopy(actors,v,body,dist)
  // The windscreen blends after the driver, seats and road write depth.
  const glass=actors.geometry('windscreen-'+v.type,m=>{
    const pt=screenPoints(d)
    for(let i=0;i<8;i++){
      const a=i*.25-1,b=a+.25
      face(m,[pt(a,0),pt(b,0),pt(b,1),pt(a,1)],[0,1,-1],'#94b4bd',44)
    }
  })
  actors.r.contacts.push({model:body,mesh:glass,damage:v.damage,glazing:true})
  if(!occupied||dist>=100)return
  const [x,y,z]=seat(d)
  const hips=multiply(body,pose(x,y,z))
  actors.r.push(actors.geometry('seated-driver-'+(v.outfit||0),m=>buildSeatedDriver(m,v.outfit)),hips,dist<45)
  drawDriverArms(actors,multiply(hips,pose(steeringHub[0],steeringHub[1],steeringHub[2])),v,dist)
  if(v.passenger){
    const rider=actors.geometry('passenger-'+(v.passengerOutfit||0),m=>buildSeatedDriver(m,v.passengerOutfit,true))
    actors.r.push(rider,multiply(body,pose(-x,y,z)),dist<45)
  }
}
// Fit both axles exactly; the front and rear overhangs vary independently.
function mapLength(z,from,to){
  const a=[-from.length/2,-from.axleFront,from.axleRear,from.length/2]
  const b=[-to.length/2,-to.axleFront,to.axleRear,to.length/2]
  const i=z<a[1]?0:z<a[2]?1:2
  return mix(b[i],b[i+1],(z-a[i])/(a[i+1]-a[i]))
}
function clip(points,axis,value,sign){
  const out=[]
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    const da=(a[axis]-value)*sign,db=(b[axis]-value)*sign
    if(da>=0)out.push(a)
    if((da>0&&db<0)||(da<0&&db>0)){
      const t=da/(da-db)
      out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)])
    }
  }
  return out
}
function buildOpen(m,type,d,s,paint){
  const base=bodies[type],shell=new Mesh(),w=s.width*.5,rim=w*.835
  base.build(shell,paint)
  const xyz=i=>[shell.f[i]*s.width/base.spec.width,shell.f[i+1]*d.height/base.spec.height,mapLength(shell.f[i+2],base.spec,s)]
  // Keep the sculpted bumper, lamps, grille and wheel arches from our detailed
  // marque models. Cut the fixed roof and deck out of the passenger opening.
  for(let i=0;i<shell.count*6;i+=18){
    const tri=[xyz(i),xyz(i+6),xyz(i+12)],color=shell.u[i+4],mat=shell.u[i+3]>>>24
    const emit=points=>{for(let j=2;j<points.length;j++)m.tri(points[0],points[j-1],points[j],color,mat)}
    const minZ=Math.min(...tri.map(p=>p[2])),maxZ=Math.max(...tri.map(p=>p[2]))
    if(minZ<d.cowl)emit(maxZ<=d.cowl?tri:clip(tri,2,d.cowl,-1))
    if(maxZ>d.back){
      const rear=minZ>=d.back?tri:clip(tri,2,d.back,1)
      emit(clip(rear,1,d.belt+.073,-1))
    }
    if(maxZ<=d.cowl||minZ>=d.back)continue
    const mid=clip(clip(clip(tri,2,d.cowl,1),2,d.back,-1),1,d.belt+.026,-1)
    for(const sign of [-1,1])emit(clip(mid,0,sign*rim,sign))
  }
  const floor=seat(d)[1]-.224
  for(const sign of [-1,1]){
    const x=sign*rim,y=d.belt+.018
    face(m,[[x,y,d.cowl],[x,y,d.back],[x,floor,d.back],[x,floor,d.cowl]],[-sign,0,0],d.leather)
    outline(m,[[x,y,d.cowl],[x,y,d.back]],.013,type==='dawn'?metal:black,type==='dawn'?6:0)
    convertibleDoorTrim(m,type,d,rim,sign)
    const side=sign*w*.938
    face(m,[[x,y,d.cowl],[side,y-.009,d.cowl],[side,y-.009,d.back],[x,y,d.back]],up,paint,1)
  }
  m.box(0,floor-.027,(d.cowl+d.back)/2,rim*2,.054,d.back-d.cowl+.06,dark)
  for(const z of [d.cowl,d.back])m.box(0,(d.belt+floor)/2,z,rim*2,d.belt-floor,.033,dark)
  // Painted tonneau covers the folded fabric and closes the rear bulkhead.
  for(let j=0;j<12;j++){
    const a=j/6-1,b=a+1/6
    const deck=(u,t)=>[u*rim,d.belt+.022+.031*(1-u*u)-.018*t,d.back+t*(type==='cabrio'?.53:.41)]
    face(m,[deck(a,0),deck(b,0),deck(b,1),deck(a,1)],up,paint,1)
    outline(m,[deck(a,0),deck(b,0)],.011,black)
  }
  buildSeats(m,type,d,w)
  for(const side of [-1,1])convertibleMirror(m,type,d,side,paint)
  glassFrame(m,type,d,paint)
}

function screenPoints(d){
  return (u,t)=>[u*d.width*.5*mix(.894,.751,t),mix(d.belt+.031,d.height-.035,t)+.013*(1-u*u),mix(d.cowl,d.headerTop,t)-.053*(1-u*u)]
}
function glassFrame(m,type,d,paint){
  const pt=screenPoints(d)
  convertibleHeader(m,type,pt,paint)
  const sill=Array.from({length:9},(_,i)=>pt(i*.25-1,0))
  outline(m,sill,.010,black)
}
// Reuse the actual two compact rear seats instead of the donor coupe's
// back wall or bench when the driver looks over their shoulder.
export function convertibleRearSeats(m,type){
  const d={...definitions[type],leather:designFor(type).seat}
  const start=m.count*6
  buildSeats(m,type,d,d.width*.5,true)
  for(let i=start;i<m.count*6;i+=6){
    m.f[i]+=d.width*.21;m.f[i+1]-=d.height-.285;m.f[i+2]+=d.length*.043
  }
}
function buildSeats(m,type,d,w,rearOnly=false){
  const [x,hip,front]=seat(d),rear=d.back-.31,seats=type==='cabrio'?.375:.425
  for(const z of rearOnly?[rear]:[front,rear])for(const sign of [-1,1]){
    const x=sign*w*.47,small=z===rear,factor=small?.85:1,base=small?d.belt-.337:hip-.11
    const sx=seats*factor,sz=(small?.38:.49)
    m.box(x,base,z,sx,.115,sz,d.leather)
    m.box(x,(base+hip-.224)/2,z,sx*.91,base-hip+.224,sz*.91,dark)
    const skin=tint(d.leather,.91),back=z+sz*.39,high=small?d.belt+.015:hip+.447
    for(let j=0;j<5;j++){
      const ax=x+sx*(j/5-.5),bx=ax+sx/5,depth=back-.044+.030*Math.sin(Math.PI*j/5)
      m.quad([ax,base+.05,back-.068],[bx,base+.05,back-.068],[bx,high,depth+.11],[ax,high,depth+.11],skin)
    }
    for(const side of [-1,1]){
      const px=x+side*(sx*.47-.02)
      outline(m,[[px,base+.073,z-sz*.40],[px,base+.084,back-.047],[px-side*.02,high,back+.067]],.019,d.leather)
      m.beam([px,high-.24,back+.095],[px-side*.026,high,back+.103],.010,tint(d.leather,1.24))
    }
    for(let j=0;j<4;j++)m.beam([x-sx*.30,base+.079+j*.035,back-.069+j*.012],[x+sx*.30,base+.079+j*.035,back-.069+j*.012],.0028,tint(d.leather,.67))
    if(!small)convertibleSeatBack(m,type,x,sx,back,base,high,d.leather)
    const rest=high+(small?.074:.092)
    m.beam([x-.052,high,back+.082],[x-.052,rest,back+.10],.007,metal,6)
    m.beam([x+.052,high,back+.082],[x+.052,rest,back+.10],.007,metal,6)
    seatRest(m,type,x,rest,back+.105,sx*(small?.56:.49),small?.104:.118,.098,d.leather)
  }
  if(rearOnly)return
  const dashY=d.belt-.062
  m.box(0,dashY,d.cowl+.08,w*1.72,.165,.205,'#30383b')
  const y=hip+steeringHub[1],z=front+steeringHub[2],r=.132
  const ring=Array.from({length:28},(_,i)=>{const a=i*Math.PI/14;return [x+Math.cos(a)*r,y+Math.sin(a)*r,z-.26*r*Math.sin(a)]})
  m.beam([x,y,z],[x,dashY-.043,d.cowl+.11],.041,black)
  outline(m,ring,.014,black,0,true)
  for(const i of [0,14,21])m.beam([x,y,z],ring[i],.012,metal,6)
  m.box(x,y,z,.093,.06,.035,black)
  m.box(0,d.belt-.31,(d.cowl+d.back)*.43,.186,.16,.75,d.leather)
  m.box(0,d.belt-.20,d.cowl+.46,.065,.095,.074,black)
  convertibleInstruments(m,type,d,w)
  convertibleConsole(m,type,d)
}
// Each bow rotates about the preceding bow, from the deck hinge to the
// windscreen header. When opened the three lengths nest underneath the cover.
function roofGeometry(d){
  return [
    {z:d.back-.064,y:d.belt+.007,w:d.width*.427},
    {z:d.rearTop,y:d.height-.039,w:d.width*.390},
    {z:(d.rearTop+d.headerTop)*.5,y:d.height-.018,w:d.width*.392},
    {z:d.headerTop,y:d.height-.035,w:d.width*.375}
  ]
}
function buildBow(m,d,n,from,to,length,windowOnly=false){
  const insetRoof=(u,v,lift=0)=>[u*mix(from.w,to.w,v),.032*(1-u*u)+lift,-length*v]
  const xs=[-1,-.86,-.79,-.38,0,.38,.79,.86,1]
  const rows=n===0?[0,.13,.935,1]:[0,.46,1]
  for(let j=1;j<rows.length;j++)for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i],lo=rows[j-1],hi=rows[j]
    const glass=n===0&&j===2&&a>=-.79&&b<=.79
    if(glass!==windowOnly)continue
    face(m,[insetRoof(a,lo),insetRoof(b,lo),insetRoof(b,hi),insetRoof(a,hi)],up,glass?'#94b4bd':d.cloth,glass?44:0)
    if(!glass)face(m,[insetRoof(a,hi,-.014),insetRoof(b,hi,-.014),insetRoof(b,lo,-.014),insetRoof(a,lo,-.014)],[0,-1,0],'#515353')
  }
  if(windowOnly)return
  for(const s of [-1,1]){
    outline(m,[insetRoof(s,0),insetRoof(s,1)],.010,'#262c2f')
    outline(m,[insetRoof(s*.88,0,.002),insetRoof(s*.88,1,.002)],.0024,tint(d.cloth,1.30))
  }
  for(let i=1;i<xs.length;i++)outline(m,[insetRoof(xs[i-1],1),insetRoof(xs[i],1)],.004,'#242a2c')
}
export function drawCanopy(actors,v,body,dist=0,inside=false){
  const d=definitions[v.type],closed=clamp(v.canopy||0,0,1)
  if(!d||closed<=.001)return
  const q=1-closed,bows=roofGeometry(d)
  let y=bows[0].y-.17*smooth(.64,1,q),z=bows[0].z+.115*smooth(.48,1,q)
  for(let i=0;i<3;i++){
    const a=bows[i],b=bows[i+1],length=Math.hypot(b.z-a.z,b.y-a.y)
    const rest=Math.atan2(b.y-a.y,a.z-b.z),fold=[Math.PI+.025,-.025,Math.PI+.014][i]
    const fraction=smooth(i===0?.12:0,i===0?.99:i===1?.91:.76,q)
    const pitch=mix(rest,fold,fraction)
    const model=multiply(body,pose(0,y,z,0,pitch))
    const mesh=actors.geometry('fabric-roof-'+v.type+'-'+i,m=>buildBow(m,d,i,a,b,length))
    actors.r.push(mesh,model,!inside&&dist<75)
    if(i===0){
      // Draw the rear window after the driver writes depth, just like the windscreen.
      const glass=actors.geometry('rear-glass-'+v.type,m=>buildBow(m,d,i,a,b,length,true))
      actors.r.contacts.push({model,mesh:glass,glazing:true,inside})
    }
    y+=length*Math.sin(pitch);z-=length*Math.cos(pitch)
  }
}
