import {buildDisplayWheel} from './roadwheel.js'
import {face,outline} from './british-grand.js'

// Parked display cars, in metres. Each section gives Z, shoulder half-width
// and height, then roof height and half-width. The front of each mesh is -Z.
const black='#20262b',steel='#a7abae',glass='#52636c',roofGlass='#374750'
const props={
  cybercab:{
    paint:'#c8a369',base:.215,r:.338,axles:[-1.40,1.41],wheelX:.795,
    arch:.04,window:[-1.04,1.30],glassTop:[-1.14,.91],pillars:[[-1.03,-.99],[1.19,1.30]],
    profiles:[
      [-2.24,.708,.600,.65,.50],[-2.13,.822,.627,.680,.66],[-1.79,.913,.72,.766,.79],
      [-1.41,.94,.755,.831,.82],[-1.14,.93,.779,.884,.82],[-.68,.926,.822,1.155,.748],
      [-.30,.919,.858,1.36,.685],[.035,.913,.885,1.44,.646],[.35,.907,.912,1.448,.638],
      [.655,.913,.944,1.396,.649],[.91,.929,.972,1.302,.69],[1.30,.945,1.005,1.157,.77],
      [1.72,.919,1.015,1.065,.815],[2.14,.846,.965,.995,.744],[2.24,.762,.930,.959,.678]
    ]
  },
  cybertruck:{
    paint:'#afb2b1',base:.345,r:.434,axles:[-1.81,1.82],wheelX:.936,
    arch:.07,window:[-1.57,1.20],glassTop:[-1.56,.62],pillars:[[.00,.072],[1.075,1.20]],
    profiles:[
      [-2.847,.936,.995,1.036,.82],[-2.50,1.022,1.047,1.103,.91],[-1.57,1.025,1.105,1.266,.902],
      [-.415,1.026,1.180,1.806,.79],[-.28,1.026,1.193,1.80,.792],[.62,1.027,1.21,1.638,.842],
      [1.20,1.031,1.231,1.518,.889],[1.82,1.019,1.199,1.393,.938],[2.847,.994,1.153,1.226,.949]
    ]
  },
  semi:{
    paint:'#e9e9e2',base:.42,r:.479,axles:[-2.19,1.445,2.74],wheelX:1.061,
    arch:.06,window:[-2.76,-.36],glassTop:[-2.96,-1.46],pillars:[[-1.09,-.98],[-.46,-.36]],
    profiles:[
      [-3.59,1.075,1.20,1.267,.854],[-3.41,1.168,1.32,1.438,1.035],[-2.96,1.218,1.495,1.71,1.103],
      [-2.76,1.226,1.51,2.029,1.091],[-2.15,1.237,1.57,2.955,1.025],[-1.46,1.239,1.626,3.538,.975],
      [-.95,1.242,1.66,3.735,1.03],[-.27,1.24,1.696,3.79,1.075],[.37,1.219,1.70,3.737,1.102]
    ]
  }
}

function crossSection(cfg,z){
  const rows=cfg.profiles
  const end=rows.findIndex(row=>row[0]>=z)
  if(end<=0)return end===0?rows[0]:rows.at(-1)
  const a=rows[end-1],b=rows[end],t=(z-a[0])/(b[0]-a[0])
  return [z,...a.slice(1).map((v,i)=>v+(b[i+1]-v)*t)]
}
const inside=(x,range)=>x>=range[0]&&x<=range[1]
function skin(m,id,cfg){
  const {r,arch,base,profiles}=cfg,axles=id==='semi'?cfg.axles.slice(0,1):cfg.axles
  const radius=r+arch,angular=id==='cybertruck'
  const stations=new Set([...profiles.map(p=>p[0]),...cfg.window,...cfg.glassTop,...cfg.pillars.flat()])
  const archKnots=angular?[-1,-.62,-.36,.36,.62,1]:Array.from({length:13},(_,i)=>Math.cos(i*Math.PI/12))
  for(const axle of axles)for(const d of [-1.015,...archKnots,1.015])stations.add(axle+radius*d)
  const floor=z=>{
    const d=Math.min(...axles.map(axle=>Math.abs(z-axle)))/radius
    if(d>1.00001)return base
    return r+radius*(angular?Math.min(.98,(1.14-d)*1.51):Math.sqrt(Math.max(0,1-d*d)))
  }
  const zs=[...stations].sort((a,b)=>a-b)
  function ring(z,s){
    const [,w,belt,peak,top]=crossSection(cfg,z),y=floor(z)
    const trim=angular&&y>base ? .080 : .044
    return [[s*(w-.045),y,z],[s*(w+.002),y+trim,z],[s*w,belt,z],[s*top,peak-.025,z],[0,peak,z]]
  }
  for(let i=1;i<zs.length;i++){
    const a=zs[i-1],b=zs[i],mid=(a+b)*.5
    if(b-a<.0001)continue
    const pane=inside(mid,cfg.window)&&!cfg.pillars.some(p=>inside(mid,p))
    const roof=inside(mid,cfg.glassTop)
    for(const s of [-1,1]){
      const u=ring(a,s),v=ring(b,s),side=[s,0,0]
      const strip=(i,color,mat,dir)=>face(m,[u[i],v[i],v[i+1],u[i+1]],dir,color,mat)
      strip(0,black,0,side)
      strip(1,cfg.paint,angular?6:1,side)
      if(id==='semi'&&pane){
        const lintel=p=>p[2].map((v,i)=>v+(p[3][i]-v)*.74)
        face(m,[u[2],v[2],lintel(v),lintel(u)],side,glass,2)
        face(m,[lintel(u),lintel(v),v[3],u[3]],side,cfg.paint,1)
      }else strip(2,pane?glass:cfg.paint,pane?2:angular?6:1,side)
      strip(3,roof?roofGlass:cfg.paint,roof?2:angular?6:1,[0,1,0])
      const inboard=p=>[p[0]-s*.22,p[1],p[2]]
      face(m,[u[0],v[0],inboard(v[0]),inboard(u[0])],[0,-1,0],black)
    }
  }
  for(const z of [zs[0],zs.at(-1)]){
    const l=ring(z,-1),r=ring(z,1),dir=[0,0,Math.sign(z)]
    for(let i=0;i<3;i++)face(m,[l[i],r[i],r[i+1],l[i+1]],dir,i?cfg.paint:black,i?1:0)
    face(m,[l[3],r[3],l[4]],dir,cfg.paint,1)
  }
  // Door seams sit just outside the side panel and stop above the tyre recess.
  for(const s of [-1,1]){
    const sidePoint=(z,y)=>{const [,w,belt,top,half]=crossSection(cfg,z)
      return [s*(w+(half-w)*Math.max(0,(y-belt)/(top-.025-belt))+.012),y,z]}
    const cuts=id==='semi'?[-1.44,-.48]:angular?[-1.29,.07,1.36]:[-1.03,1.13]
    for(const z of cuts)outline(m,[sidePoint(z,crossSection(cfg,z)[2]-.016),
      sidePoint(z+.015,Math.max(floor(z)+.078,base+.085))],.006,'#4b4e4c')
    const z0=Math.max(cuts[0],axles[0]+radius+.055)
    const z1=Math.min(cuts.at(-1),(axles[1]??1)-radius-.055)
    outline(m,[sidePoint(z0,base+.082),sidePoint(z1,base+.082)],.012,black)
    if(id!=='semi'){
      const z=angular?.718:-.903,y=crossSection(cfg,z)[2]
      outline(m,[sidePoint(z,y-.046),sidePoint(z+.124,y-.04)],.012,angular?'#565d60':'#967f57')
    }
  }
}

function wheel(m,id,cfg,side,z,local=false){
  const {r,wheelX}=cfg,hw=id==='semi'?.157:id==='cybertruck'?.145:.106
  const count=24,tau=Math.PI*2
  const point=(a,rad,offset)=>[side*((local?0:wheelX)+offset),(local?0:r)+Math.cos(a)*rad,z+Math.sin(a)*rad]
  const ring=(rad1,x1,rad2,x2,color,mat)=>{
    for(let j=0;j<count;j++){
      const a=j*tau/count,b=(j+1)*tau/count
      const dir=rad1===rad2?[0,Math.cos((a+b)/2),Math.sin((a+b)/2)]:[side,0,0]
      face(m,[point(a,rad1,x1),point(b,rad1,x1),point(b,rad2,x2),point(a,rad2,x2)],dir,color,mat)
    }
  }
  const disk=(rad,x,color,mat)=>{
    for(let j=0;j<count;j++)face(m,[point(0,0,x),point(j*tau/count,rad,x),
      point((j+1)*tau/count,rad,x)],[side,0,0],color,mat)
  }
  ring(r,-hw,r,hw*.68,'#292d31',19)
  if(local){
    for(let j=0;j<count;j++)face(m,[point(0,0,-hw),point(j*tau/count,r,-hw),
      point((j+1)*tau/count,r,-hw)],[-side,0,0],'#24282c',19)
  }else for(let j=0;j<12;j++){
    const angle=k=>(k/12-.5)*Math.PI
    face(m,[point(0,0,-hw-.08),point(angle(j),r*1.12,-hw-.08),point(angle(j+1),r*1.12,-hw-.08)],
      [side,0,0],'#191d20',19)
  }
  ring(r,hw*.68,r*.94,hw,'#24282c',19)
  ring(r*.94,hw,r*.705,hw*1.01,'#303337',19)
  ring(r*.705,hw*1.01,r*.65,hw*.97,id==='cybercab'?'#e3c78d':steel,6)
  const aero=id==='cybercab',semi=id==='semi'
  disk(r*.655,hw*.96,aero?'#c0a36d':semi?'#858d93':'#252b30',aero?1:6)
  const n=semi?10:aero?1:7
  if(!aero)for(let j=0;j<n;j++){
    const a=tau*j/n
    const points=semi?[point(a-.10,r*.46,hw*.99),point(a-.075,r*.55,hw*.99),
      point(a+.075,r*.55,hw*.99),point(a+.10,r*.46,hw*.99)]:
      [point(a-.14,r*.20,hw*1.03),point(a-.11,r*.63,hw*1.03),point(a+.19,r*.59,hw*1.03),point(a+.14,r*.21,hw*1.03)]
    face(m,points,[side,0,0],semi?black:'#51585c',semi?0:6)
  }
  ring(r*(aero?.59:.25),hw*.976,r*(aero?.57:.20),hw*1.06,aero?'#a99065':steel,6)
  disk(r*(aero?.57:.20),hw*1.06,aero?'#ccb07b':black,aero?1:6)
}

function lamps(m,z,y,w,rear=false){
  m.box(0,y,z,w,.080,.026,black)
  m.box(0,y+.008,z+Math.sign(z)*.014,w*.98,.025,.009,rear?'#e85051':'#e1edf4',rear?4:3)
}

function semiHardware(m){
  m.box(0,.72,1.78,1.68,.42,3.61,'#333b40',6)
  m.box(0,.925,2.07,1.42,.115,1.00,'#34393c',6)
  // The coupling's open slot faces the trailer.
  for(let i=0;i<22;i++){
    const ring=(j,r)=>{const a=(j+1)*Math.PI/12;return [Math.sin(a)*r,.997,2.04+Math.cos(a)*r*.80]}
    face(m,[ring(i,.585),ring(i+1,.585),ring(i+1,.135),ring(i,.135)],[0,1,0],'#596064',6)
  }
  m.box(0,.56,3.57,2.27,.20,.060,'#596267',6)
  for(const s of [-1,1]){
    m.box(s*1.022,1.016,2.10,.48,.081,2.39,'#444d52')
    m.box(s*1.025,1.62,-.076,.24,.65,.39,'#dde0df',1)
    m.box(s*1.024,.50,3.351,.45,.64,.044,'#292e32')
    outline(m,[[s*.862,1.115,-3.615],[s*1.018,1.107,-3.602],[s*1.095,1.06,-3.53]],.023,black)
    outline(m,[[s*.89,1.119,-3.619],[s*1.018,1.111,-3.612],[s*1.10,1.06,-3.539]],.012,'#e9f1ee',3)
    m.box(s*.914,.80,-3.60,.238,.088,.030,black)
    m.box(s*.914,.814,-3.623,.208,.046,.015,'#c4dbe2',5)
    m.box(s*.94,.6,3.605,.23,.073,.017,'#d84349',4)
    for(let i=0;i<2;i++)m.box(s*1.167,.555+i*.21,-.39,.19,.030,.86,'#676e71',6)
    m.beam([s*1.10,2.35,-1.77],[s*1.265,2.30,-1.72],.028,black)
    m.box(s*1.277,2.27,-1.71,.094,.21,.22,'#53616a',2)
  }
  m.box(0,.532,-3.588,1.70,.172,.055,'#394248')
  for(let i=0;i<3;i++)m.box(0,.473+i*.048,-3.619,1.54-i*.055,.012,.014,'#717b80',6)
  // Rear of the tractor is exposed behind the tall roof fairing.
  m.box(0,2.12,.382,1.70,1.87,.025,'#aeb6ba',1)
  for(let i=0;i<4;i++)m.box(0,1.62+i*.18,.397,1.30,.023,.016,'#899397',6)
  lamps(m,-3.60,1.119,2.01)
}

export function buildProp(m,type){
  const cfg=props[type]
  if(!cfg)throw new RangeError('Unknown display vehicle '+type)
  buildShowBody(m,type,cfg.paint)
  for(const s of [-1,1])for(const z of cfg.axles)wheel(m,type,cfg,s,z)
}

export function buildShowWheel(m,type,side,detail=true){
  if(detail)buildDisplayWheel(m,type,side,props[type].r)
  else wheel(m,type,props[type],side,0,true)
}

export function buildShowBody(m,type,color){
  const cfg={...props[type],paint:color??props[type].paint}
  skin(m,type,cfg)
  if(type==='semi'){semiHardware(m);return}
  const truck=type==='cybertruck',nose=truck?-2.855:-2.249,tail=-nose
  lamps(m,nose,truck?.973:.579,truck?1.89:1.40)
  lamps(m,tail,truck?1.117:.908,truck?1.96:1.55,true)
  m.box(0,cfg.base+.058,0,truck?1.49:1.39,.12,truck?5.275:4.22,black)
  m.box(0,truck?.445:.324,nose,truck?1.77:1.26,.104,.027,black)
  for(const s of [-1,1]){
    m.box(s*(truck?.865:.651),truck?.627:.475,nose,.155,.040,.032,'#cfdce1',5)
    m.box(s*(truck?.908:.695),truck?.572:.438,tail,.115,.038,.024,'#ab3940',4)
  }
  if(truck){
    // Stainless sail rails flank the closed, dark ribbed cargo-bed cover.
    const top=(z,s)=>{const [,w,,h,half]=crossSection(cfg,z);return [s*Math.min(w,half-.065),h+.012,z]}
    face(m,[top(1.23,-1),top(1.23,1),top(2.81,1),top(2.81,-1)],[0,1,0],'#292f33',6)
    for(let j=0;j<12;j++){const z=1.25+j*.133;m.beam(top(z,-1),top(z,1),.004,'#555b5d',6)}
    for(const s of [-1,1]){
      m.beam([s*1.014,1.185,-1.07],[s*1.071,1.245,-1.06],.024,black)
      m.box(s*1.087,1.258,-1.083,.09,.070,.18,black)
    }
  }
}
