// Hwasun Samcheon Hanyang Leeps. The roof ring and plinth are shared with apartments.js.
import {clamp,inRing,ringsDistance} from './math.js'
import {lobbyFixtures,boothDetails,westGarden,courtWalk} from './leeps-detail.js'

export const HANYANG='화순 삼천 한양립스 아파트'

const ivory='#f5f0e3',light='#e7e1d6',graphite='#525158',stone='#b29e98'
const bronze='#bd7b51',clay='#b28f81',white='#f9f8f3',ink='#292935'
const stoneFloors=4
const curtains=['#649094','#88989b','#c6bcab','#597e84','#bfc0b7']

function lettering(f,sign,text,u,y,width,h,v,bg,fg=ink){
  const x=u-width/2,z=u+width/2,lo=y-h/2,hi=y+h/2
  sign(f.p(x,lo,v),f.p(z,lo,v),f.p(z,hi,v),f.p(x,hi,v),String(text),bg,fg,true)
}

function endWall(f,b,sign,base){
  const {panel,width:w,nx}=f,half=w/2,H=b.height
  const outside=(b.number===104||b.number===105)&&nx<-.7
  const accent=outside?bronze:'#9c7666'
  const side=nx<0?-1:1
  panel(-half,half,0,base,.055,'#716d70')
  // Stone piers and patchwork tiles around the lower storeys.
  for(let i=0;i<6;i++){
    const a=w*(i-3)/9
    panel(a,a+w*.108,.12,base-.3,.08,i%2?stone:'#aa9486')
    for(let j=0;j<3;j++){
      const y=(j*2+i%2)*base/6
      panel(a,a+w*.108,y+.12,y+base/6-.12,.10,i%3?'#827877':'#716d70')
    }
  }
  const col=side*w*.405
  panel(col-w*.09,col+w*.09,base,H,.069,accent)
  const center=-side*w*.078
  for(let i=0;i<10;i++){
    const y=base+4.9+i*(H-base-12.8)/10
    panel(center-w*.19,center+w*.19,y,y+.84,.075,
      i%3===1?accent:i%2?'#ddd7d4':'#c4b4ab')
  }
  lettering(f,sign,b.number,center,base+1.88,w*.72,2.45,.123,ivory)
  lettering(f,sign,outside?'LEEPS':b.number,center,H-4.3,w*.73,2.45,.126,ivory)
}

function crown(f,b,num){
  const {width:w,box,panel}=f,H=b.height
  // Open, rectangular frames stand above a continuous low parapet.
  const bay=w/num,k=Math.min(5.8,bay*.48),e=w/2
  panel(-e,e,H,H+.48,.04,'#a5acad',6)
  box(0,H+.52,0,w,.12,.28,white)
  for(let i=0;i<num;i++){
    const u=-e+bay*(i+.5)
    for(const edge of [-1,1])box(u+edge*k*.5,H+.88,0,.68,1.76,.72,ivory)
    box(u,H+1.75,0,k+.68,.27,.71,ivory)
  }
}

function balconies(f,b,base,bays){
  const {panel,box,p,mesh,width:w}=f,e=w*.5,span=w/bays,t=b.height/b.floors
  const paint=b.number===104||b.number===105?bronze:clay
  for(let i=0;i<bays;i++){
    // The broad living-room aperture is flanked by a bedroom and narrow utility window.
    const a=i*span-e
    const mirror=i%2===1
    const u=x=>a+span*(mirror?1-x:x)
    const glassDepth=.48
    // Shorten the projecting bay where a ground-floor pilotis replaces a flat.
    const bayOverEntry=(b.number===102&&i<1.7)||(b.number===103&&i===bays-1)
    const firstRail=bayOverEntry?1:0
    const stack=(left,right,col,depth=.093)=>{
      const lo=Math.min(u(left),u(right)),hi=Math.max(u(left),u(right))
      const skip=depth===glassDepth?firstRail:0
      panel(lo,hi,skip*t+.015,base,depth,stone,11,1,stoneFloors-skip)
      panel(lo,hi,base,b.height,depth,col,11,1,b.floors-stoneFloors)
    }
    stack(.025,.23,ivory)
    // Project the glazed living-room bays and close their returns. The adjacent
    // bedroom windows remain behind them, as seen obliquely from Ssangchung-ro.
    stack(.245,.585,white,glassDepth)
    const lo=Math.min(u(.245),u(.585)),hi=Math.max(u(.245),u(.585))
    for(const [x,front,back] of [[lo,glassDepth,.02],[hi,.02,glassDepth]]){
      mesh.quad(p(x,firstRail*t,back),p(x,firstRail*t,front),p(x,b.height,front),p(x,b.height,back),light)
    }
    mesh.quad(p(lo,b.height,.02),p(lo,b.height,glassDepth),
      p(hi,b.height,glassDepth),p(hi,b.height,.02),ivory)
    stack(.60,.785,light)
    stack(.85,.982,ivory)
    const j=u(.817),d=span*.033
    panel(j-d,j+d,base,b.height-.2,.066,paint)
    for(let k=0;k<3;k++){
      const y=base+(k*3+(i%3))*t
      panel(j-d,j+d,y,y+t*1.7,.083,light)
    }
    // The visible railings cast short shadows at street level. Their upper rail ends at each window jamb.
    const left=Math.min(u(.28),u(.55)),right=Math.max(u(.28),u(.55))
    for(let row=firstRail;row<stoneFloors;row++){
      const y=row*t+.45
      for(let k=1;k<7;k++){
        const l=left+(right-left)*k/7
        panel(l-.023,l+.023,y,y+.87,glassDepth+.14,white)
      }
    }
    // Some panes are partly screened by blinds, others reflect a cool sky.
    for(let floor=firstRail;floor<b.floors;floor++){
      const rail=floor*t+1.30
      panel(left,right,rail,rail+.065,glassDepth+.15,white)
      const seed=(floor*7+i*17+b.number)%19
      const start=seed%3===0?.064:seed%3===1?.291:.424
      const width=start===.064?.06:.108
      const l=Math.min(u(start),u(start+width))
      panel(l,l+span*width,(floor+(seed%2?.31:.48))*t,(floor+.751)*t,(start===.064?.093:glassDepth)+.025,
        curtains[seed%curtains.length],6)
    }
  }
  for(let k=1;k<b.floors;k++){
    const y=t*k
    panel(-e,e,y-.045,y+.055,.069,k>stoneFloors?'#cfc9c3':'#746766')
  }
  if(b.number===102||b.number===103){
    // Dark undercroft and a row of piers next to the entrance on Ssangchung-ro.
    const length=span*(b.number===102?1.7:.9)
    const a=b.number===102?-e:e-length
    panel(a,a+length,0,t-.19,.295,'#34373c')
    const count=Math.ceil(length/4.2)
    for(let k=0;k<=count;k++){
      const u=a+.45+k*(length-.9)/count
      box(u,t*.48,.41,.85,t*.96,.79,'#99999a')
    }
    box(a+length/2,t-.13,.4,length,.22,.88,graphite)
  }
  crown(f,b,bays)
}

function serviceCore(f,b,sign,base,count,first,world){
  const {mesh,box,panel,width:w,nx,nz,rx,rz}=f,H=b.height
  for(let i=0;i<count;i++){
    const u=w*((i+.5)/count-.5),d=Math.min(2.6,w/count*.22)
    const core='#a29d9d'
    box(u,H*.5,.36,d*2,H,.8,core)
    panel(u-d,u+d,.03,base,.78,'#817a78')
    panel(u-.96,u+.96,.43,H-.7,.82,core,10,1,b.floors)
    for(let j=1;j<b.floors;j++){
      const y=j*H/b.floors
      panel(u-d,u+d,y,y+.092,.86,j<=stoneFloors?graphite:light)
    }
    // Set the lift overruns inside the footprint, including the short diagonal wings.
    const x=f.x+rx*u-nx*2.48,z=f.z+rz*u-nz*2.48
    if(inRing(b.ring,x,z)&&ringsDistance(b.ring,x,z)>2.27){
      const top=b.y+H
      mesh.obox(x,top+1.55,z,d*1.65,3.1,3.33,rx,rz,core)
      mesh.obox(x,top+3.11,z,d*1.65+.16,.17,3.49,rx,rz,light)
      mesh.obox(x+nx*1.69,top+1.6,z+nz*1.69,1.45,.42,.08,rx,rz,'#58636b')
    }
    // Light granite vestibule with paired sliding doors and brass lettering.
    const trim='#797979'
    box(u,2.1,.88,4.22,4.2,.40,trim)
    panel(u-1.52,u+1.52,.035,3.23,1.114,'#607879',2)
    for(const s of [-1,0,1])panel(u+1.46*s-.035,u+1.46*s+.035,.06,3.25,1.17,light)
    box(u,3.3,1,3.23,.15,.62,graphite)
    if(b.number===104||b.number===105)lobbyFixtures(f,u,world)
    const from=first+2*i
    if(b.number===105){
      // The north-facing entrance is closest to the west gate.
      const lines=nz<-.7?'4·5':'1·2·3'
      const granite='#b9b2a9'
      for(const side of [-1,1])box(u+side*2.18,2.09,1.01,.35,4.18,.63,granite)
      box(u,4.15,1.01,4.71,.30,.63,granite)
      panel(u-2.01,u+2.01,3.38,3.99,1.21,graphite)
      lettering(f,sign,'105동  '+lines+'라인',u,3.69,3.87,.53,1.23,graphite,white)
    }else{
      lettering(f,sign,b.number+'  '+from+'·'+(from+1),u,3.81,3.15,.68,1.164,trim,'#ffe2a4')
    }
  }
}

// The two halves of the south entrance share one scenery tile with towers 102 and 103.
const gateX=-43.25,gateZ=764.2
function entrance(mesh,sign,world,number){
  const y=world.height(gateX,gateZ)
  const p=(u,h,v)=>[gateX+u,y+h,gateZ+v]
  const box=(u,h,v,w,t,d,col,mat=0)=>mesh.obox(...p(u,h,v),w,t,d,1,0,col,mat)
  const panel=(a,c,h,k,v,col,mat=0)=>mesh.quad(p(a,h,v),p(c,h,v),p(c,k,v),p(a,k,v),col,mat)
  const granite='#d5c2b7',gray='#888589',slab='#76777b'
  if(number===103){
    // The booth abuts the street side of the west pier. Its window faces the lane.
    box(-8.67,1.46,2.72,4.25,3.05,3.37,'#e1d6c1')
    box(-8.67,.265,2.72,4.32,.72,3.43,slab)
    box(-8.67,1.847,2.72,4.30,1.25,3.42,'#577f84',2)
    for(const u of [-10.73,-9.45,-7.91,-6.62])panel(u-.053,u+.053,1.19,2.49,4.45,gray)
    for(const v of [1.11,2.79,4.36])box(-6.506,1.85,v,.044,1.29,.063,gray)
    mesh.box(...p(-8.16,2.903,2.77),5.61,.24,3.91,slab)
    const east=(v,h)=>p(-5.34,h,v)
    sign(east(4.48,2.791),east(1,2.791),east(1,3.012),east(4.48,3.012),
      'INFORMATION',slab,white,true)
    // Folded canvas over the extended edge of the canopy.
    for(let i=0;i<5;i++){
      const u=-6.89+i*.28
      mesh.quad(p(u,3.03,4.56),p(u+.27,3.03,4.56),p(u+.27,3.03,1.01),
        p(u,3.03,1.01),i%2?'#bd882b':'#f3bb49')
    }
    panel(-6.88,-5.49,2.983,3.093,4.747,'#ebae33')
    // Two street-facing benches and planters on the pedestrian side.
    for(const u of [-9.76,-7.61]){
      box(u,.397,4.76,1.84,.105,.49,'#885738')
      box(u,.737,4.54,1.84,.384,.084,'#996543')
      panel(u-.922,u+.922,.741,.778,4.59,'#573622')
      for(const s of [-1,1])box(u+s*.695,.177,4.76,.098,.466,.411,graphite)
    }
    for(const [u,v,r] of [[-11.31,4.65,.52],[-12.69,3.85,.89],[-5.84,4.53,.35]]){
      box(u,.223,v,r*1.25,.574,r*1.25,'#92654d')
      const pt=i=>p(u+Math.sin(i*Math.PI/3)*r,.52+r*.35,v+Math.cos(i*Math.PI/3)*r)
      for(let i=0;i<6;i++){
        mesh.tri(pt(i),pt(i+1),p(u,.52+r*2.2,v),i%2?'#618553':'#426c47')
        mesh.tri(pt(i+1),pt(i),p(u,.315,v),'#3c6343')
      }
    }
    return
  }
  for(const u of [-9.1,9.1]){
    box(u,2.76,0,1.51,5.68,2.13,granite)
    box(u,.34,0,1.57,.84,2.24,'#9c8e86')
    for(let k=1;k<6;k++)panel(u-.75,u+.75,k*.90,k*.90+.014,1.069,'#b3a69f')
  }
  panel(8.687,9.576,1.447,2.54,1.09,'#685b50',6)
  for(let i=0;i<3;i++)panel(8.79,9.469,1.71+i*.19,1.762+i*.19,1.105,'#c5a77a')
  box(7.1,2.76,0,.95,5.68,1.94,gray)
  panel(7.024,7.176,.18,5.42,.974,'#fff3d7',3)
  box(0,6.32,0,19.72,1.62,2.2,granite)
  box(0,7.18,0,19.9,.16,2.36,'#a99a91')
  mesh.box(...p(0,5.502,0),19.7,.18,2.19,slab)
  for(let j=-4;j<=4;j++)panel(j*2.05,j*2.05+.014,5.604,7.118,1.107,'#bbaea8')
  // The lintel photograph shows a shallow inset framed by the stone fascia.
  panel(-8.25,8.95,5.74,6.98,1.115,'#8a7d77')
  panel(-8.18,8.95,5.74,6.91,1.122,granite)
  const g=(u,h)=>p(u,h,1.137)
  sign(g(2.44,5.78),g(8.81,5.78),g(8.81,6.87),g(2.44,6.87),
    '𝓗 LEEPS',granite,'#23233d',true)
  // Two rows of recessed downlights. The main opening has 5.4 metres of clear height.
  for(const v of [-.556,.556])for(let i=-2;i<=2;i++){
    const u=-.66+2.95*i
    const led=k=>p(u+Math.cos(k*Math.PI/4)*.128,5.401,v+Math.sin(k*Math.PI/4)*.128)
    for(let j=1;j<7;j++)mesh.tri(led(0),led(j),led(j+1),'#ffefd4',3)
  }
  // The mapped approach is a single 3.5 m lane. Offset the island and raise the arms.
  box(-2.51,.024,.11,.71,.242,3.72,'#b8b4ac')
  for(const v of [-.91,1.12]){
    box(-2.51,.659,v,.463,1.10,.424,'#d5d8d6')
    box(-2.51,1.107,v,.495,.218,.444,'#3c474b')
    box(-2.51,2.553,v,.086,2.97,.064,white)
    for(let k=0;k<4;k++)panel(-2.56,-2.46,1.39+k*.691,1.62+k*.691,v+.04,'#de442d')
  }
  for(const u of [-3.49,5.9]){
    box(u,.006,2.531,.44,.12,.44,graphite)
    const point=(k,t,r)=>p(u+Math.sin(k*Math.PI/3)*r,t,2.531+Math.cos(k*Math.PI/3)*r)
    for(const [h,r,t,a,col] of [[.06,.176,.298,.107,0xdc5529],[.298,.107,.441,.065,0xf6efdf],[.441,.065,.60,.02,0xdc5529]]){
      for(let i=0;i<6;i++)mesh.quad(point(i,h,r),point(i+1,h,r),point(i+1,t,a),point(i,t,a),col)
    }
  }
}

// West approach between towers 104 and 105, seen from Ssangchung-ro.
const booth={x:-165,z:726,w:4.16,d:3.26,h:2.94}
const park={x:-145,z:711.75,w:7.4,d:7.6,h:3.26}
const island={x:-163,z:716.9,w:4.9,d:.67}
export const westEntrySolids=[
  [booth.x,booth.z,booth.w,booth.d,booth.h],
  ...[-1,1].map(s=>[park.x,park.z+s*(park.d/2-.18),park.w,.36,park.h]),
  [island.x,island.z,island.w,island.d,.13],
  ...[-1.85,-.62,.61,1.84].map(u=>[island.x+u,island.z,.27,.30,1.16])
]

export function westEntrance(m,sign,w){
  const base=w.height(booth.x,booth.z)
  const box=(x,y,z,a,h,d,c,mat=0)=>m.box(x,base+y,z,a,h,d,c,mat)
  const glass='#414f54',trim='#43494a',pink='#ad9b94'
  box(booth.x,1.36,booth.z,booth.w,3.04,booth.d,pink)
  box(booth.x,2.91,booth.z,booth.w+.08,.09,booth.d+.09,'#827875')
  // Fine panel joints on both visible walls; the wide window faces the entrance lane.
  for(let i=1;i<=3;i++){
    box(booth.x,i*.70,booth.z-booth.d/2-.006,booth.w,.014,.012,'#92827f')
    box(booth.x-booth.w/2-.006,i*.70,booth.z,.012,.014,booth.d,'#92827f')
  }
  const left=booth.x-booth.w/2,front=booth.z-booth.d/2
  box(booth.x-.64,1.52,front-.027,2.31,1.22,.055,trim)
  box(booth.x-.64,1.52,front-.058,2.15,1.08,.025,glass,2)
  box(booth.x-.64,1.52,front-.079,.05,1.09,.033,trim)
  box(left-.023,1.61,booth.z-.23,.055,1.11,1.32,trim)
  box(left-.059,1.61,booth.z-.23,.029,.99,1.21,glass,2)
  box(booth.x-.67,2.24,front-.17,2.52,.09,.38,'#766e6e')
  boothDetails(m,sign,w,booth)
  westGarden(m,w)
  courtWalk(m,w)
  const floor=w.height(park.x,park.z),{x,z}=park
  for(const side of [-1,1]){
    m.box(x,floor+1.47,z+side*(park.d/2-.18),park.w,3.4,.36,'#817d7c')
    m.box(x,floor+2.53,z+side*(park.d/2-.37),park.w,.16,.09,'#c4bbb0')
  }
  m.box(x,floor+3.10,z,park.w,.32,park.d,'#6e696b')
  for(const u of [-2.31,.05,2.37])m.box(x+u,floor+2.92,z,.085,.045,3.88,'#eee6cc',3)
  const face=(u,y)=>[x-park.w/2-.016,floor+y,z+u]
  sign(face(-1.83,3.035),face(1.83,3.035),face(1.83,3.245),face(-1.83,3.245),'PARKING','#6e696b','#ece7db',true)
  const y=w.height(island.x,island.z)
  m.box(island.x,y+.063,island.z,island.w,.13,island.d,'#a9a79d')
  for(const u of [-1.85,-.62,.61,1.84]){
    m.box(island.x+u,y+.63,island.z,.27,1.04,.30,'#e5ad42')
    m.box(island.x+u,y+.98,island.z,.28,.25,.31,'#35393a')
  }
}

export function hanyang(mesh,sign,world,b,frames,detail){
  const H=b.height,base=H*stoneFloors/b.floors
  let first=1
  for(const f of frames){
    const {width:w,nx,nz,panel,box}=f,e=w/2
    const gable=w>8.4&&w<12.2&&Math.max(Math.abs(nx),Math.abs(nz))>.94
    const front=nz>.5||nx>.82
    const bays=clamp(Math.round(w/15),1,4)
    const broad=w>12.25
    const glass=broad?(detail&&front?0:front?11:10):!gable&&w>4?10:0
    const columns=clamp(Math.round(w/(front?3.9:3.15)),1,28)
    panel(-e,e,0,base,0,stone,glass,columns,stoneFloors)
    panel(-e,e,base,H,0,ivory,glass,columns,b.floors-stoneFloors)
    if(w<1.8)continue
    if(!detail){
      if(gable||broad)panel(-e,-e+Math.min(1.25,w*.14),base,H,.057,bronze)
      continue
    }
    box(0,base,.15,w,.21,.36,graphite)
    if(gable)endWall(f,b,sign,base)
    if(!broad)continue
    if(front)balconies(f,b,base,bays)
    else{
      const count=Math.max(1,Math.round(bays*.5))
      serviceCore(f,b,sign,base,count,first,world)
      first+=2*count
    }
  }
  if(detail&&(b.number===102||b.number===103))entrance(mesh,sign,world,b.number)
}
