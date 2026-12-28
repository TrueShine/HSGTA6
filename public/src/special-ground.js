// Original fictional vehicles. X is right, Y is up and -Z is forward.
import {tint} from './mesh.js'
import {multiply,pose,TAU} from './math.js'
import {ridingClothes} from './people.js'

const sides=[-1,1],rubber='#22282a',tread='#343a3a',iron='#505955',hub='#68705c'
const deep='#2e3530',glass='#354f58',lamp='#ffefd1',red='#d4463d',alloy='#bbc3c4'
const mix=(a,b,t)=>a+(b-a)*t
function axle(m,xc,y,z,profile,n=24){
  for(let j=1;j<profile.length;j++){
    const [a,ar]=profile[j-1],[b,br,color,mat=0]=profile[j]
    const p=(x,r,t)=>[xc+x,y+r*Math.cos(t),z+r*Math.sin(t)]
    for(let i=0;i<n;i++){
      const t=TAU*i/n,u=TAU*(i+1)/n
      if(ar===0)m.tri(p(a,0,t),p(b,br,u),p(b,br,t),color,mat)
      else if(br===0)m.tri(p(a,ar,t),p(a,ar,u),p(b,0,t),color,mat)
      else m.quad(p(a,ar,t),p(a,ar,u),p(b,br,u),p(b,br,t),color,mat)
    }
  }
}
// Each deck is a loft between bevelled octagonal plan sections.
function shell(m,cx,cz,rows,color){
  const rings=rows.map(([y,w,front,back,cut])=>[
    [-w+cut,-front],[w-cut,-front],[w,-front+cut],[w,back-cut],
    [w-cut,back],[-w+cut,back],[-w,back-cut],[-w,-front+cut]
  ].map(([x,z])=>[cx+x,y,cz+z]))
  for(let i=0;i<8;i++){
    const next=(i+1)%8,a=rings[0],b=rings.at(-1)
    m.tri([cx,a[0][1],cz],a[i],a[next],tint(color,.65))
    m.tri([cx,b[0][1],cz],b[next],b[i],color)
    for(let k=1;k<rings.length;k++)m.quad(rings[k-1][i],rings[k][i],rings[k][next],rings[k-1][next],color)
  }
}
function hatch(m,x,y,z,rx,rz,c){
  const p=(t,dy)=>[x+rx*Math.sin(t),y+dy,z+rz*Math.cos(t)]
  for(let i=0;i<16;i++){
    const t=TAU*i/16,u=TAU*(i+1)/16
    m.quad(p(t,0),p(u,0),p(u,.037),p(t,.037),deep);m.tri([x,y+.037,z],p(t,.037),p(u,.037),c)
  }
  m.box(x,y+.061,z+.06,.17,.035,.035,iron)
  for(const s of sides)m.box(x+s*.071,y+.046,z+.06,.022,.032,.027,iron)
}
function grill(m,x,y,z,w,d){
  m.box(x,y,z,w,.025,d,deep)
  for(let i=0;i<10;i++)m.box(x,y+.022,z+d*(i/10-.45),w*.95,.032,d/27,iron)
}
function rail(m,x,y,z,len){
  for(const s of sides)m.beam([x,y,z+s*len/2],[x,y+.105,z+s*len/2],.015,iron)
  m.beam([x,y+.105,z-len/2],[x,y+.105,z+len/2],.016,iron)
}
function tube(m,sections,color){
  const p=(z,y,r,a)=>[r*Math.sin(a),y+r*Math.cos(a),z]
  for(let j=1;j<sections.length;j++){
    const [z0,y0,r0]=sections[j-1],[z1,y1,r1]=sections[j]
    for(let i=0;i<16;i++){
      const t=TAU*i/16,u=TAU*(i+1)/16
      m.quad(p(z0,y0,r0,t),p(z1,y1,r1,t),p(z1,y1,r1,u),p(z0,y0,r0,u),color)
    }
  }
}
function stripe(m,s,x,y,z,dy,dz,c){
  const p=(u,v)=>[s*x,y+v*dy,z+u*dz]
  m.quad(p(-.5,-.5),p(-.2,-.5),p(.45,.5),p(.1,.5),c)
}
// Small markings sit on the slope of the plate so the hull never clips them.
function nosePanel(m,rows,points,color,mat=0){
  const [[z0,y0],[z1,y1]]=rows
  const offset=mat?.012:.004
  const vertex=([x,t])=>[x,mix(y0,y1,t)+offset,mix(z0,z1,t)-offset]
  for(let i=1;i<points.length-1;i++)m.tri(vertex(points[0]),vertex(points[i]),vertex(points[i+1]),color,mat)
}
function chevron(m,s,x,y,z){
  const p=(u,v)=>[s*x,y+.16*v,z+.24*u]
  for(const sign of sides)m.quad(p(-.55,sign*.7),p(.4,0),p(.08,0),p(-.58,sign*.48),'#e3e4ce')
}
function eyelet(m,x,y,z){
  for(let i=0;i<10;i++){
    const p=t=>[x+.067*Math.sin(t),y+.086*Math.cos(t),z+.025*Math.cos(t)]
    m.beam(p(i*TAU/10),p((i+1)*TAU/10),.018,iron)
  }
}
const roadWheels=[-2.15,-1.29,-.43,.43,1.29,2.15]
const beltOutline=[[-2.13,.065],[2.13,.065],[2.57,.14],[2.91,.32],[3.06,.51],[3.10,.73],[3.02,.92],[2.82,1.045],
  [-2.82,1.045],[-3.02,.92],[-3.10,.73],[-3.06,.51],[-2.91,.32],[-2.57,.14]]
const beltLengths=beltOutline.map(([z,y],i)=>{
  const b=beltOutline[(i+1)%beltOutline.length]
  return Math.hypot(b[0]-z,b[1]-y)
})
const beltLength=beltLengths.reduce((a,b)=>a+b,0),shoes=64,phases=8
function beltPoint(x,d,h){
  let t=(d%beltLength+beltLength)%beltLength,i=0
  while(i<beltLengths.length-1&&t>beltLengths[i]){t-=beltLengths[i];i++}
  const [z,y]=beltOutline[i],[zz,yy]=beltOutline[(i+1)%beltOutline.length],len=beltLengths[i]
  return [x,mix(y,yy,t/len)+h*(z-zz)/len,mix(z,zz,t/len)+h*(yy-y)/len]
}
function beltPads(m,phase){
  const pitch=beltLength/shoes
  for(const s of sides){
    const x=s*1.35
    for(let i=0;i<shoes;i++){
      const center=(i+phase/phases)*pitch
      const pt=(w,t,h)=>beltPoint(x+w,center+t*pitch,h)
      for(const [w0,w1] of [[-.255,-.024],[.024,.255]]){
        m.quad(pt(w0,-.40,.031),pt(w1,-.40,.031),pt(w1,.40,.031),pt(w0,.40,.031),tread)
        m.quad(pt(w0,-.40,.031),pt(w0,-.29,.056),pt(w1,-.29,.056),pt(w1,-.40,.031),iron)
      }
      const w=s*.293
      m.quad(pt(w,-.39,.018),pt(w,.39,.018),pt(w,.39,-.075),pt(w,-.39,-.075),i%4===0?'#777b70':iron)
    }
  }
}
function tank(m,c){
  shell(m,0,0,[[.46,1.14,2.58,2.65,.37],[1.04,1.36,3.47,3.36,.33],[1.40,1.61,2.73,3.19,.35],[1.53,1.5,2.33,3.07,.32]],c)
  for(const s of sides){
    const x=s*1.35
    for(let i=0,at=0;i<beltOutline.length;i++){
      const z=at;at+=beltLengths[i]
      m.quad(beltPoint(x-.285,z,.014),beltPoint(x+.285,z,.014),beltPoint(x+.285,at,.014),beltPoint(x-.285,at,.014),rubber)
      const w=x+s*.285
      m.quad(beltPoint(w,z,.014),beltPoint(w,at,.014),beltPoint(w,at,-.082),beltPoint(w,z,-.082),deep)
    }
    for(let i=0;i<7;i++){
      const z=-2.58+i*.85,panel=i%3===1?tint(c,.77):i%3===2?tint(c,1.13):c
      m.box(s*1.60,1.06,z,.16,.58,.83,panel)
      m.box(s*1.607,.755,z,.135,.12,.815,rubber)
      stripe(m,s,1.683,1.06,z,.56,.78,i%2?'#58634d':'#726e55')
      for(const q of [-.31,.31])m.box(s*1.690,1.27,z+q,.018,.047,.05,iron)
    }
    m.box(s*1.38,1.32,-3.02,.59,.12,.81,c)
    m.box(s*1.28,1.39,-3.22,.27,.14,.125,deep)
    m.box(s*1.28,1.39,-3.29,.19,.085,.015,lamp,3)
    m.box(s*1.28,1.34,3.20,.19,.09,.04,red,3)
    grill(m,s*.83,1.54,2.32,.88,1.15)
    rail(m,s*.99,1.55,2.78,.42)
  }
  const bow=[[-3.47,1.04],[-2.73,1.40]]
  nosePanel(m,bow,[[-.89,.07],[-.55,.04],[-.23,.42],[-.43,.65],[-.69,.53]],'#626650')
  nosePanel(m,bow,[[.47,.40],[.74,.43],[.99,.96],[.53,.98],[.37,.70]],'#5a6551')
  for(const x of [-1.03,1.03])eyelet(m,x,1.01,-3.49)
  for(const s of sides)chevron(m,s,1.696,1.10,-1.73)
  hatch(m,-.48,1.545,-1.55,.35,.38,c)
  shell(m,0,.16,[[1.52,.95,1.02,1.13,.24],[1.66,1.20,1.26,1.48,.43],[1.91,1.40,1.51,1.67,.48],[2.27,1.20,1.03,1.42,.4],[2.36,1.03,.86,1.26,.3]],tint(c,1.06))
  for(const s of sides){
    m.box(s*.95,2.03,1.66,.36,.47,.27,tint(c,.78))
    for(let i=0;i<3;i++)m.box(s*1.22,1.96,.60+i*.29,.23,.36,.25,tint(c,.87))
    rail(m,s*1.08,2.33,.87,.61)
  }
  hatch(m,.51,2.365,.45,.37,.40,tint(c,1.13));hatch(m,-.50,2.365,.36,.28,.33,c)
  m.box(.53,2.47,.14,.28,.17,.19,deep);m.box(.53,2.49,.038,.22,.058,.02,glass,2)
  m.beam([-.83,2.35,1.12],[-.86,2.90,1.16],.014,iron)
  m.box(0,1.98,-1.17,.80,.44,.52,deep)
  tube(m,[[-1.24,2.00,.235],[-1.55,2.03,.19],[-1.82,2.03,.13],[-2.58,2.03,.108],[-2.62,2.03,.135],[-2.96,2.03,.135],[-2.99,2.03,.105],[-4.13,2.03,.09],[-4.19,2.03,.108],[-4.31,2.03,.108]],c)
  tube(m,[[-4.312,2.03,.108],[-4.315,2.03,.066],[-4.22,2.03,.062]],iron)
  m.box(0,2.03,-4.225,.09,.09,.01,deep)
}
function roadWheel(m){
  for(const s of sides){
    const x=s*1.35
    axle(m,x,0,0,[[-.19,0],[-.19,.35,deep],[-.157,.423,rubber],[.157,.423,rubber],[.19,.35,rubber],[.193,.27,hub],[.21,.12,deep],[.24,.107,hub],[.24,0,hub]],28)
    const face=x+s*.207
    for(let i=0;i<8;i++){
      const a=i*TAU/8
      m.box(face,.239*Math.cos(a),.239*Math.sin(a),.025,.035,.035,iron)
    }
  }
}
const apcAxles=[-2.37,-.91,.91,2.37],apcRadius=.517
function apc(m,c){
  shell(m,0,0,[[.43,.81,2.55,2.85,.31],[.91,1.21,3.5,3.39,.37],[1.22,1.34,3.43,3.46,.30],[1.57,1.33,3.07,3.39,.22],[2.03,1.07,2.30,3.13,.19]],c)
  hatch(m,-.54,2.04,-1.61,.33,.42,c);hatch(m,.49,2.04,-1.54,.30,.39,c)
  for(const s of sides){
    m.box(s*.49,2.082,-2.008,.36,.092,.084,deep)
    m.box(s*.49,2.091,-2.055,.31,.048,.012,glass,2)
    m.box(s*1.03,1.39,-3.18,.36,.16,.115,deep)
    m.box(s*1.03,1.40,-3.244,.27,.096,.012,lamp,3)
    m.box(s*1.13,1.3,3.47,.19,.14,.037,red,3)
    for(let i=0;i<5;i++){
      const z=-2.30+i*1.07
      m.box(s*1.328,1.45,z,.052,.29,.98,i%3===1?tint(c,.81):c)
      stripe(m,s,1.36,1.45,z,.275,.87,i%2?'#555f4c':'#7a775d')
    }
    for(const z of [-.35,.49,1.30,2.15]){
      m.box(s*1.18,1.87,z,.067,.139,.34,deep)
      m.box(s*1.224,1.88,z,.024,.093,.265,glass,2)
    }
    for(const z of [-2.25,-.64,1.38,2.67])rail(m,s*1.04,2.05,z,.38)
    for(const z of apcAxles)m.box(s*1.24,1.13,z,.26,.09,1.03,c)
    m.box(s*.73,2.047,2.25,.49,.03,.82,tint(c,.8))
  }
  const bow=[[-3.07,1.57],[-2.30,2.03]]
  for(const s of sides){
    const mid=s*.47
    nosePanel(m,bow,[[mid-.32,.36],[mid+.32,.36],[mid+.27,.87],[mid-.27,.87]],deep)
    nosePanel(m,bow,[[mid-.277,.41],[mid+.275,.41],[mid+.237,.82],[mid-.237,.82]],'#426774',2)
    m.beam([mid-.30,1.746,-2.788],[mid+.29,1.746,-2.788],.011,iron)
    eyelet(m,s*.99,.88,-3.47)
    chevron(m,s,1.365,1.47,-1.18)
    const bumper=[[-3.43,1.22],[-3.07,1.57]]
    nosePanel(m,bumper,[[s*.84,.32],[s*1.09,.32],[s*1.08,.59],[s*.86,.59]],'#252c29')
    nosePanel(m,bumper,[[s*.87,.36],[s*1.05,.36],[s*1.05,.55],[s*.88,.55]],lamp,3)
    for(let i=0;i<3;i++)m.box(s*.57,.88+i*.21,3.48,.08,.10,.07,'#70796a')
  }
  for(const z of [.69,1.83])hatch(m,0,2.05,z,.44,.38,c)
  shell(m,0,-.49,[[2.04,.48,.38,.41,.13],[2.11,.53,.42,.43,.15],[2.36,.41,.32,.34,.13]],tint(c,1.09))
  m.box(.04,2.45,-.54,.36,.18,.28,deep);m.box(.04,2.46,-.687,.28,.11,.016,glass,2)
  grill(m,.56,2.05,-.51,.58,.77)
  m.box(0,1.37,3.429,1.59,1.13,.061,tint(c,.84))
  for(const x of [-.64,.64])m.box(x,1.39,3.469,.077,.98,.066,c)
  for(const y of [1.03,1.23,1.43,1.63])m.box(-.76,y,3.47,.27,.033,.14,iron)
}
function apcWheel(m){
  axle(m,0,0,0,[[-.178,0],[-.178,.32,deep],[-.17,.456,rubber],[-.126,.51,tread],[.126,.51,tread],[.17,.456,rubber],[.178,.306,rubber],[.172,.29,iron],[.158,.231,hub],[.187,.167,hub],[.206,.102,iron],[.208,0,hub]],32)
  for(let i=0;i<28;i++){
    const a=i*TAU/28,b=(i+.55)*TAU/28
    for(const s of sides){
      const p=(x,r,t)=>[x,r*Math.cos(t),r*Math.sin(t)]
      m.quad(p(0,apcRadius,a),p(s*.13,.511,a+.084),p(s*.13,.511,b+.084),p(0,apcRadius,b),rubber)
    }
  }
  for(const s of sides)for(let i=0;i<8;i++){
    const a=i*TAU/8
    m.box(s*.190,.197*Math.cos(a),.197*Math.sin(a),.030,.035,.035,iron)
  }
}
// Body stations run from nose to tail. Each station is an ellipse across X and Y.
function pod(m,rows,color,material=0,sides=16){
  const ring=([z,x,y,w,h],a)=>[x+w*Math.sin(a),y+h*Math.cos(a),z]
  for(let i=1;i<rows.length;i++)for(let j=0;j<sides;j++){
    const a=j*TAU/sides,b=(j+1)*TAU/sides
    const p=rows[i-1],q=rows[i]
    if(!p[3])m.tri(ring(p,a),ring(q,a),ring(q,b),color,material)
    else if(!q[3])m.tri(ring(p,a),ring(q,a),ring(p,b),color,material)
    else m.quad(ring(p,a),ring(q,a),ring(q,b),ring(p,b),color,material)
  }
}
function round(m,x,y,z,rx,ry,rz,c,mat=0){
  const rows=[]
  for(let i=0;i<=8;i++){
    const a=i*Math.PI/8,k=i===8?0:Math.sin(a)
    rows.push([z-rz*Math.cos(a),x,y,rx*k,ry*k])
  }
  pod(m,rows,c,mat)
}
function bike(m,c){
  const dark='#232930',frame='#454c50'
  // Belly pan, rising fuel tank, narrow saddle and upswept tail.
  pod(m,[[-.46,0,.43,0,0],[-.37,0,.43,.16,.19],[-.13,0,.43,.225,.22],[.16,0,.41,.205,.19],[.27,0,.40,0,0]],dark)
  pod(m,[[-.47,0,.77,0,0],[-.34,0,.78,.145,.104],[-.16,0,.83,.203,.119],[.016,0,.825,.185,.115],[.15,0,.764,.112,.073],[.20,0,.72,0,0]],c,1)
  pod(m,[[.075,0,.746,0,0],[.15,0,.760,.14,.03],[.33,0,.775,.143,.037],[.47,0,.830,.13,.03],[.52,0,.86,0,0]],rubber)
  pod(m,[[.28,0,.65,0,0],[.41,0,.74,.14,.091],[.56,0,.831,.154,.09],[.76,0,.885,.113,.062],[.87,0,.895,0,0]],c,1)
  pod(m,[[.46,0,.857,0,0],[.54,0,.893,.125,.019],[.70,0,.927,.09,.019],[.76,0,.926,0,0]],deep)
  pod(m,[[.74,0,.863,0,0],[.79,0,.878,.102,.027],[.846,0,.887,.072,.013],[.86,0,.89,0,0]],red,3)
  for(const s of sides){
    const paint=(z,x,y)=>[s*x,y,z]
    m.quad(paint(-.62,.12,.89),paint(-.36,.245,.86),paint(.025,.238,.59),paint(-.40,.184,.486),c,1)
    m.tri(paint(-.40,.184,.486),paint(.025,.238,.59),paint(.18,.193,.417),tint(c,.78),1)
    m.quad(paint(-.34,.244,.78),paint(-.24,.249,.765),paint(-.018,.243,.597),paint(-.15,.235,.654),'#253139')
    m.quad(paint(-.56,.153,.88),paint(-.33,.247,.834),paint(-.30,.249,.820),paint(-.55,.164,.865),'#eef0de')
    m.beam(paint(-.32,.116,.78),paint(.14,.16,.418),.043,frame)
    m.beam(paint(.13,.15,.42),paint(.59,.095,.795),.027,alloy)
    m.beam(paint(.17,.116,.465),paint(.72,.115,.31),.037,frame)
    m.beam(paint(.15,.111,.435),paint(.71,.113,.298),.025,alloy)
    m.beam(paint(.10,.112,.48),paint(.11,.224,.41),.017,alloy)
    m.beam(paint(-.37,.13,.81),paint(-.48,.332,.91),.012,deep)
    round(m,s*.337,.924,-.491,.046,.028,.037,dark)
    round(m,s*.338,.925,-.464,.038,.021,.014,'#93a9ae',2)
    const l=[paint(-.690,.057,.83),paint(-.586,.166,.86),paint(-.598,.16,.818),paint(-.690,.060,.800)]
    m.quad(...l,lamp,3)
    m.beam(paint(-.27,.13,.42),paint(-.16,.1,.234),.022,'#79736b')
    m.beam(paint(-.16,.1,.234),paint(.27,.16,.28),.025,'#79736b')
  }
  // Front fairing and a blue-grey curved screen.
  pod(m,[[-.72,0,.799,0,0],[-.665,0,.822,.112,.051],[-.550,0,.82,.182,.076],[-.430,0,.795,.17,.10],[-.35,0,.771,0,0]],c,1)
  const screen=[[-.634,.854,.095],[-.574,.957,.132],[-.420,1.075,.157],[-.369,1.102,.15]]
  for(let i=1;i<screen.length;i++)for(let j=0;j<6;j++){
    const p=(row,k)=>[row[2]*k,row[1]-.040*k*k,row[0]+.038*k*k]
    const a=j/3-1,b=(j+1)/3-1
    m.quad(p(screen[i-1],a),p(screen[i-1],b),p(screen[i],b),p(screen[i],a),'#748d93',2)
  }
  round(m,.164,.405,.50,.061,.068,.20,'#9b9d96',6)
  round(m,.166,.417,.697,.049,.046,.011,rubber)
  for(let i=0;i<4;i++)m.box(0,.47+i*.027,-.125,.323,.013,.213,iron)
}
function bikeFork(m){
  for(const s of sides){
    m.beam([s*.106,0,0],[s*.108,.255,.050],.020,alloy)
    m.beam([s*.108,.239,.047],[s*.103,.508,.158],.025,'#b99d60',6)
    m.beam([s*.103,.505,.158],[s*.28,.556,.297],.020,deep)
    m.beam([s*.20,.554,.266],[s*.31,.55,.30],.022,rubber)
  }
  m.beam([-.113,.373,.1],[.113,.373,.1],.027,iron)
  const r=.357
  for(let i=0;i<12;i++){
    const pts=(a,s)=>[s*.087,r*Math.cos(a),r*Math.sin(a)]
    const a=-1.04+i*.145,b=a+.145
    m.quad(pts(a,-1),pts(a,1),pts(b,1),pts(b,-1),'#303b43',1)
  }
}
function bikeWheel(m,rear){
  const w=rear?.093:.066,r=rear?.314:.307
  axle(m,0,0,0,[[-w*.70,.215],[-w,.245,rubber],[-w*.95,r*.90,rubber],[-w*.52,r*.98,rubber],[0,r,tread],[w*.52,r*.98,tread],[w*.95,r*.90,rubber],[w,.245,rubber],[w*.70,.215,rubber],[w*.65,.203,alloy],[-w*.65,.203,iron],[-w*.70,.215,alloy]],32)
  axle(m,0,0,0,[[-w*.88,0],[-w*.88,.059,alloy],[w*.88,.059,iron],[w*.88,0,alloy]],18)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    const p=(r,t,x)=>[x,r*Math.cos(t),r*Math.sin(t)]
    m.beam(p(.05,a,0),p(.137,a+.15,.002),.012,'#697174')
    for(const s of sides)m.beam(p(.137,a+.15,.002),p(.211,a+.16+s*.17,s*.014),.008,'#78858a',6)
  }
  const rim=rear?.119:.144,sx=w*1.06
  axle(m,0,0,0,[[sx,.075],[sx,rim,alloy],[sx+.005,rim,iron],[sx+.005,.075,alloy],[sx,.075,iron]],28)
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    m.box(sx+.008,.113*Math.cos(a),.113*Math.sin(a),.003,.009,.009,rubber)
  }
}
function rider(m,outfit){
  const blackTrim='#383c3b',boot='#20282c',helmet='#e3e6da',visor='#283f4a'
  const {body:suit,sleeve,trim,pants,accent,forearm}=ridingClothes(outfit)
  round(m,0,.846,.274,.125,.107,.126,pants)
  pod(m,[[-.165,0,1.19,0,0],[-.125,0,1.17,.112,.118],[-.018,0,1.12,.161,.170],[.126,0,1.005,.141,.141],[.245,0,.923,.116,.104],[.29,0,.89,0,0]],suit)
  for(const s of sides){
    m.beam([s*.088,.87,.23],[s*.217,.654,-.026],.078,pants)
    round(m,s*.206,.648,-.025,.069,.072,.075,trim)
    m.beam([s*.209,.646,-.018],[s*.183,.427,.154],.048,boot)
    round(m,s*.181,.414,.113,.051,.043,.104,boot)
    round(m,s*.146,1.177,-.037,.068,.066,.078,sleeve)
    m.beam([s*.142,1.175,-.035],[s*.232,1.006,-.005],.05,sleeve)
    m.beam([s*.232,1.006,-.004],[s*.252,.904,-.39],.037,forearm)
    m.beam([s*.225,1.038,-.015],[s*.239,.992,-.072],.038,trim)
    round(m,s*.251,.893,-.413,.041,.037,.051,boot)
    m.beam([s*.094,1.258,-.108],[s*.14,1.204,-.055],.012,accent)
  }
  round(m,0,1.298,-.133,.075,.085,.072,boot)
  round(m,0,1.44,-.163,.115,.139,.13,helmet,1)
  pod(m,[[-.325,0,1.423,0,0],[-.307,0,1.447,.067,.045],[-.269,0,1.456,.095,.047],[-.206,0,1.464,.113,.044],[-.151,0,1.469,.117,.035],[-.128,0,1.466,0,0]],visor,2)
  for(const s of sides){
    m.beam([s*.065,1.495,-.289],[s*.111,1.505,-.205],.005,blackTrim)
    m.beam([s*.09,1.37,-.194],[s*.078,1.38,-.27],.019,helmet)
    m.beam([s*.091,1.48,-.24],[s*.105,1.501,-.184],.006,'#869ca3')
  }
}
export const groundSpecials={
  tank:{name:'탱크',make:'특수',year:'궤도형 전차',spec:{length:7.10,width:3.38,height:2.62,axleFront:2.71,axleRear:2.71,track:2.70,radius:.423},mass:24000,hood:1.51,eye:[-.48,1.62,-1.47],plates:[1.07,-3.48,1.16,3.37],tuning:[18.1,3.6,.81],build:tank},
  apc:{name:'장갑차',make:'특수',year:'8륜 장갑 수송차',spec:{length:7.08,width:2.76,height:2.55,axleFront:2.37,axleRear:2.37,track:2.39,radius:apcRadius},mass:15000,hood:1.71,eye:[-.52,1.88,-1.61],plates:[1.04,-3.48,1.11,3.46],tuning:[25.3,4.7,.88],build:apc},
  bike:{name:'오토바이',make:'특수',year:'스포츠 모터사이클',spec:{length:2.06,width:.76,height:1.17,axleFront:.72,axleRear:.71,track:.14,radius:.307,rearRadius:.314},mass:215,hood:.86,eye:[0,1.42,.02],plates:[.72,-.68,.73,.89],tuning:[53.6,10.9,1.14],build:bike}
}
export function drawGroundParts(actors,v,body,dist,occupied){
  const angle=v.wheel||0,turn=(v.steer||0)*.43
  const part=(id,build)=>actors.geometry('special-'+id,build,'special-'+id)
  const push=(mesh,local=undefined)=>actors.r.push(mesh,local?multiply(body,local):body,dist<95)
  if(v.type==='tank'){
    // Twelve track shoes pass a road wheel during each revolution.
    const step=Math.round(angle/TAU*12*phases),phase=((step%phases)+phases)%phases
    push(part('track-'+phase,m=>beltPads(m,phase)))
    const road=part('tank-axle',roadWheel)
    for(const z of roadWheels)push(road,pose(0,.456,z,0,-angle))
    for(const z of [-2.70,2.70]){
      const axlePose=pose(0,.552,z,0,-angle)
      for(let i=4;i<12;i++)axlePose[i]*=.77
      push(road,axlePose)
    }
  }else if(v.type==='apc'){
    const wheel=part('apc-wheel',apcWheel)
    for(const [i,z] of apcAxles.entries())for(const s of sides){
      const carrier=pose(s*1.195,apcRadius,z,turn*(i===0?1:i===1?.69:0))
      const rotation=pose(0,0,0,s<0?Math.PI:0,-angle*s)
      push(wheel,multiply(carrier,rotation))
    }
  }else if(v.type==='bike'){
    const fork=pose(0,.307,-.72,turn)
    push(part('bike-fork',bikeFork),fork)
    push(part('bike-rim-front',m=>bikeWheel(m,false)),multiply(fork,pose(0,0,0,0,-angle)))
    push(part('bike-rim-rear',m=>bikeWheel(m,true)),pose(0,.314,.71,0,-(v.rearWheel??angle)))
    if(occupied)push(part('bike-rider-'+(v.outfit||0),m=>rider(m,v.outfit)))
  }
}
