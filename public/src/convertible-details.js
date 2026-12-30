// Fixed coachwork and trim installed after the donor roof is cut away.
// Dimensions are in vehicle-local metres. The rear glass of each mirror faces +Z.
import {face} from './british-grand.js'
import {tint} from './mesh.js'

const black='#22282a',rubber='#1b2022',bright='#bdc7c8'
const fittings={
  m4c:{offset:.053,width:.112,height:.057,depth:.152,rise:.165,position:.356,round:.79,tip:.14,glass:'#738791'},
  dawn:{offset:.062,width:.119,height:.071,depth:.197,rise:.180,position:.284,round:.75,tip:-.045,glass:'#7e8c92'},
  cabrio:{offset:.044,width:.112,height:.059,depth:.181,rise:.143,position:.393,round:.91,tip:.20,glass:'#788b94'}
}
const shaped=(v,e)=>Math.sign(v)*Math.abs(v)**e
const mix=(a,b,t)=>a+(b-a)*t
export function convertibleMirror(m,type,d,side,paint) {
  const s=fittings[type],half=d.width/2,cx=half+s.offset,cy=d.belt+s.rise,cz=d.cowl+s.position
  const n=14,hand=p=>[side*p[0],p[1],p[2]],cap=type==='m4c'?'#3c4244':paint
  const shellMat=type==='m4c'?52:1
  const quad=(a,b,c,e,col,mat)=>side>0?m.quad(hand(a),hand(b),hand(c),hand(e),col,mat):m.quad(hand(e),hand(c),hand(b),hand(a),col,mat)
  const tri=(a,b,c,col,mat)=>side>0?m.tri(hand(a),hand(b),hand(c),col,mat):m.tri(hand(c),hand(b),hand(a),col,mat)
  const p=(a,t,scale,extra=0)=>{
    const u=shaped(Math.cos(a),s.round),v=shaped(Math.sin(a),s.round)
    return [cx+s.width*(u*scale-.09*(1-t)),
      cy+s.height*(v*scale+s.tip*u*scale-.19*(1-t)),
      cz-s.depth*(1-t)+s.width*u*scale*.22+s.height*v*.12+extra]
  }
  const stations=[[.018,.19],[.17,.62],[.43,.90],[.72,1],[.93,.99],[1,.934]]
  const shell=stations.map(([t,k])=>Array.from({length:n},(_,i)=>p(2*Math.PI*i/n,t,k)))
  for(let i=0;i<n;i++){
    const j=(i+1)%n,a=(i+.5)*2*Math.PI/n,top=Math.sin(a)>-.35
    tri(p(0,0,0),shell[0][j],shell[0][i],top?cap:black,top?shellMat:19)
    for(let k=1;k<shell.length;k++){
      const seal=k===shell.length-1,c=seal?rubber:top?cap:black
      quad(shell[k-1][i],shell[k-1][j],shell[k][j],shell[k][i],c,seal||!top?19:shellMat)
    }
    const ai=i*2*Math.PI/n,aj=j*2*Math.PI/n,inside=a=>p(a,1,.85,-.008)
    quad(shell.at(-1)[i],shell.at(-1)[j],inside(aj),inside(ai),'#30393b',19)
    const mid=a=>p(a,1,.43,-.004)
    quad(inside(ai),inside(aj),mid(aj),mid(ai),s.glass,2)
    tri(p(0,1,0,-.003),mid(ai),mid(aj),s.glass,2)
  }
  // The shoe straddles the painted belt ledge. Both arms on the M housing
  // meet it, so neither support relies on the discarded donor A-pillar.
  const fx=half*.902,fy=d.belt+.006,fz=cz-s.depth*.70-.045
  const shoe=Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5
    return [fx+Math.cos(a)*.041,fy,fz+Math.sin(a)*(type==='dawn'?.101:.079)]
  })
  for(let i=0;i<10;i++){
    const j=(i+1)%10,top=q=>[mix(fx,q[0],.89),q[1]+.021,mix(fz,q[2],.88)]
    quad(shoe[i],top(shoe[i]),top(shoe[j]),shoe[j],black,19)
    tri([fx,fy+.021,fz],top(shoe[j]),top(shoe[i]),black,19)
  }
  const stem=(base,neck,r,colour,mat)=>m.beam(hand(base),hand(neck),r,colour,mat)
  stem([fx,fy+.014,fz+.014],[cx-.055,cy-.037,cz-.081],type==='dawn'?.031:.023,black,19)
  if(type==='m4c')stem([fx+.008,fy+.013,fz-.044],[cx-.043,cy+.008,cz-.101],.012,'#3c4244',52)
  if(type==='dawn')stem([fx+.010,fy+.022,fz+.008],[cx-.049,cy-.029,cz-.083],.014,bright,6)
  // Narrow directional lens wraps the leading cap seam towards the outside.
  const angle=[1.14,.92,.70,.48,.26,.10]
  for(let i=1;i<angle.length;i++){
    const lens=(a,dy)=>{const q=p(a,.49,.928,.001);return [q[0]+.001,q[1]+dy,q[2]-.006]}
    quad(lens(angle[i-1],-.002),lens(angle[i],-.002),lens(angle[i],.002),lens(angle[i-1],.002),'#c7cbbe',6)
  }
}

export function convertibleHeader(m,type,pt,paint) {
  const dawn=type==='dawn',frame=dawn?'#b5babc':type==='m4c'?'#45494b':paint,mat=dawn?6:type==='m4c'?19:1
  const front=[0,.65,-.75],rear=[0,-.25,1]
  for(let i=0;i<10;i++){
    const a=i*.2-1,b=a+.2
    const rail=(u,row)=>{
      const t=[.90,.933,.992,1,1][row],p=pt(u,t)
      return [p[0],p[1]+[0,.001,.006,.009,-.020][row],p[2]+[-.004,-.004,-.004,.017,.035][row]]
    }
    for(let j=0;j<4;j++){
      const colour=[rubber,frame,dawn?bright:frame,'#3a3b3b'][j]
      face(m,[rail(a,j),rail(b,j),rail(b,j+1),rail(a,j+1)],j<3?front:rear,colour,j===1||j===2?mat:0)
    }
  }
  for(const side of [-1,1]){
    const upright=(u,t,depth)=>{
      const p=pt(side*u,t);return [p[0],p[1],p[2]+depth]
    }
    for(const [lo,hi] of [[0,.54],[.54,1]]){
      const ua=mix(.939,.961,lo),ub=mix(.939,.961,hi)
      const band=(a,b,offset,colour,material)=>face(m,[upright(a,lo,offset),upright(1,lo,offset),upright(1,hi,offset),upright(b,hi,offset)],
        [side,.35,-.65],colour,material)
      band(ua-.016,ub-.016,-.001,rubber,0)
      band(ua,ub,-.004,frame,mat)
      face(m,[upright(1,lo,-.005),upright(1.013,lo,.012),upright(1.013,hi,.012),upright(1,hi,-.005)],[side,0,0],frame,mat)
      face(m,[upright(ua,lo,.011),upright(ua,hi,.011),upright(1.013,hi,.012),upright(1.013,lo,.012)],rear,black,19)
    }
  }
  // Stowed visors hinge under the fixed header. Their trailing edge lies
  // below the soft top when closed and never travels with a moving bow.
  for(const side of [-1,1]){
    const anchor=pt(side*.497,1),cx=anchor[0],cy=anchor[1]-.018,cz=anchor[2]+.022
    const w=dawn?.197:.178,rim=[[-w+.014,0],[w-.014,0],[w,.016],[w-.013,.079],[-w+.019,.079],[-w,.056]]
    const underside=rim.map(([u,v])=>[cx+u,cy-.008+v*.058,cz+v])
    const above=underside.map(([x,y,z])=>[x,y+.012,z])
    face(m,underside,[0,-1,0],dawn?'#58514c':black,51)
    face(m,above,[0,1,0],dawn?'#635c56':'#333739',51)
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length
      face(m,[underside[i],underside[j],above[j],above[i]],[rim[i][0],0,rim[i][1]-.038],rubber,19)
    }
    m.beam([cx+side*w*.74,cy+.001,cz+.010],[cx+side*w*.75,cy+.014,cz-.009],.007,black)
  }
  const root=pt(0,.961),mz=root[2]+.075,my=root[1]-.079
  m.beam(root,[0,my,mz],.010,black)
  m.box(0,my-.005,mz,.192,.051,.030,black,19)
  const glass=[[-.089,-.013],[-.086,.015],[.083,.018],[.090,.010],[.087,-.016],[-.080,-.020]]
  face(m,glass.map(([x,y])=>[x,my+y,mz+.0156+x*.035]),[0,0,1],'#8b9a9c',6)
}

export function seatRest(m,type,x,y,z,w,h,depth,leather){
  // A wrapped pad tapers to the polished posts instead of a square block.
  const corners=[[-.42,-.47],[-.50,-.23],[-.46,.29],[-.34,.48],[.32,.48],[.46,.32],[.5,-.23],[.42,-.47]]
  const loop=(scale,dz)=>corners.map(([u,v])=>[x+u*w*scale,y+v*h*scale,z+dz+v*.012])
  const faces=[loop(.76,-depth*.53),loop(1,-depth*.27),loop(1,depth*.24),loop(.81,depth*.50)]
  face(m,faces[0],[0,.1,-1],leather,51)
  face(m,faces[3],[0,.1,1],type==='m4c'?tint(leather,.7):leather,51)
  for(let i=0;i<8;i++)for(let j=1;j<4;j++){
    const k=(i+1)%8
    face(m,[faces[j-1][i],faces[j][i],faces[j][k],faces[j-1][k]],
      [corners[i][0]+corners[k][0],corners[i][1]+corners[k][1],0],j===3?tint(leather,.88):leather,51)
  }
}

export function convertibleInstruments(m,type,d,w){
  const z=d.cowl+.193,y=d.belt-.015,glass='#18272e',silver='#a8b1b0',cluster=-w*.47
  const screen=(cx,cy,cz,width,height)=>{
    m.box(cx,cy,cz,width,height,.022,'#343b3c',19)
    const dx=width*.468,dy=height*.410,pt=(x,y)=>[cx+x,cy+y,cz+.013+.002*x]
    face(m,[pt(-dx,-dy),pt(dx,-dy),pt(dx,dy),pt(-dx,dy)],[0,0,1],glass,19)
    for(const k of [-1,1]){
      const centre=k*dx*.5
      const arc=Array.from({length:10},(_,i)=>{const a=(.18+i*.294)*Math.PI/1.12;return [centre+Math.cos(a)*dx*.201,Math.sin(a)*dy*.65]})
      for(let j=1;j<arc.length;j++){
        const point=(p,dy)=>{const q=pt(p[0],p[1]+dy);q[2]+=.001;return q}
        face(m,[point(arc[j-1],-.0014),point(arc[j],-.0014),point(arc[j],.0014),point(arc[j-1],.0014)],[0,0,1],'#879da4',6)
      }
    }
  }
  const dial=(cx,cy,cz,r,colour)=>{
    const circle=(radius,depth)=>Array.from({length:14},(_,i)=>{
      const a=i*Math.PI/7;return [cx+radius*Math.cos(a),cy+radius*Math.sin(a),cz+depth]
    })
    const rim=circle(r,0),inner=circle(r*.85,.0017)
    for(let i=0;i<14;i++){
      const j=(i+1)%14
      m.quad(rim[i],rim[j],inner[j],inner[i],silver,6)
    }
    face(m,inner,[0,0,1],glass,19)
    m.tri([cx-.002,cy,cz+.0024],[cx+.002,cy+.002,cz+.0024],[cx-r*.43,cy+r*.50,cz+.0024],colour,6)
  }
  if(type==='m4c'){
    screen(cluster+.135,y,z,.565,.088)
    screen(.071,y-.003,z-.011,.294,.081)
  }else if(type==='dawn'){
    m.box(.004,y-.014,z-.002,w*1.47,.106,.025,'#5d4433',53)
    for(const k of [-1,0,1])dial(cluster+k*.080,y,z+.014,k===0?.045:.034,'#ced2cb')
    dial(w*.36,y+.001,z+.014,.032,'#d7c7a8')
  }else{
    m.box(cluster,y-.006,z-.004,.313,.098,.036,black,19)
    for(const k of [-1,0,1])dial(cluster+k*.076,y,z+.016,k===0?.046:.032,'#cba681')
    screen(.002,y-.023,z,.249,.068)
  }
}

export function convertibleDoorTrim(m,type,d,rim,side){
  const z0=d.cowl+.13,z1=mix(d.cowl,d.back,.69),top=d.belt-.021
  const p=(fraction,down,inset)=>[side*(rim-inset),top-down,mix(z0,z1,fraction)]
  const inside=[-side,0,0],accent=type==='dawn'?'#725343':type==='m4c'?'#44494b':'#6a6660'
  const finish=type==='dawn'?53:type==='m4c'?52:19
  face(m,[p(0,0,.004),p(1,0,.004),p(.99,.094,.013),p(.69,.113,.013),p(.04,.104,.013)],inside,black,51)
  face(m,[p(.026,.038,.012),p(.98,.031,.012),p(.97,.051,.018),p(.035,.062,.018)],inside,accent,finish)
  // The armrest is upholstered across the top and its end returns to the card.
  const topLine=[[.19,.126],[.41,.148],[.76,.146],[.82,.125]]
  for(let i=1;i<topLine.length;i++){
    const [a,ya]=topLine[i-1],[b,yb]=topLine[i]
    face(m,[p(a,ya,.002),p(b,yb,.002),p(b,yb,.068),p(a,ya,.068)],[0,1,0],d.leather,51)
    face(m,[p(a,ya,.068),p(b,yb,.068),p(b,yb+.042,.049),p(a,ya+.042,.049)],inside,tint(d.leather,.79),51)
  }
  face(m,[p(.18,.066,.020),p(.34,.066,.020),p(.32,.103,.018),p(.17,.106,.018)],inside,rubber,19)
  m.beam(p(.20,.087,.026),p(.315,.074,.038),.007,bright,6)
}

export function convertibleSeatBack(m,type,x,sx,back,base,high,leather){
  const skin=tint(leather,.85)
  const ring=[[-.44,.03],[-.50,.24],[-.47,.69],[-.37,.91],[-.27,.98],[.27,.98],[.37,.91],[.47,.69],[.50,.24],[.44,.03]]
  const form=(p,inside)=>{
    const [u,v]=p
    return [x+u*sx*(inside?.83:1),mix(base+.036,high,v),back+.052+v*.085+(inside?.039:0)]
  }
  const outer=ring.map(p=>form(p,false)),inner=ring.map(p=>form(p,true))
  face(m,inner,[0,0,1],type==='m4c'?'#424347':skin,type==='m4c'?52:51)
  for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length
    face(m,[outer[i],outer[j],inner[j],inner[i]],[ring[i][0]+ring[j][0],0,1],skin,51)
  }
}

export function convertibleConsole(m,type,d){
  const y=d.belt-.227,z=(d.cowl+d.back)*.43,trim=type==='dawn'?'#624b39':'#393f42',mat=type==='dawn'?53:19
  m.box(0,y+.016,z+.132,.166,.035,.378,d.leather,51)
  m.box(0,y+.005,z-.213,.158,.014,.257,trim,mat)
  const knobZ=z-.157,cx=.027,r=type==='dawn'?.028:.023
  for(let i=0;i<12;i++){
    const p=(j,radius,h)=>[cx+Math.cos(j*Math.PI/6)*radius,y+h,knobZ+Math.sin(j*Math.PI/6)*radius]
    const j=i+1
    face(m,[p(i,r,.010),p(j,r,.010),p(j,r*.95,.032),p(i,r*.95,.032)],[Math.cos(i*Math.PI/6),0,Math.sin(i*Math.PI/6)],i%2?'#929899':'#646e72',6)
    face(m,[[cx,y+.033,knobZ],p(i,r*.95,.032),p(j,r*.95,.032)],[0,1,0],black,19)
  }
}
