// Steering geometry is laid out in units of wheel radius in the tilted plane
// of the rim. The driver's wrists and the column use this same 0.26 rake.
import {Mesh} from './mesh.js'
import {openYoke} from './cabin-design.js'
import {legend,trimFor} from './cockpit-trim.js'

const tau=2*Math.PI
const leather='#343638',black='#202529',button='#252c30',silver='#a6acae',engraving='#cededf'
const profiles={
  bmw:'m4 m4c x5',mini:'countryman',kia:'morning sportage ev6 ev9 ray carnival sorento bongo',
  hyundai:'avante sonata grandeur santafe ioniq5 ioniq6 casper porter police',
  kg:'rexton',tesla:'model3 modely cybertruck cybercab semi roadster',
  lamborghini:'urus revuelto aventador',ferrari:'sf90 f40',porsche:'gt3rs cabrio taycan',
  rolls:'phantom dawn',bentley:'continental',aston:'dbs',mclaren:'mclaren',
  bugatti:'chiron',mercedes:'amggt',audi:'r8',ford:'fordgt',koenigsegg:'jesko',rimac:'nevera'
}
const makes=new Map(Object.entries(profiles).flatMap(([make,ids])=>ids.split(' ').map(id=>/** @type {[string,string]} */([id,make]))))
const tourers=new Set(['phantom','dawn','continental','dbs'])
const fourDots=new Set(['ioniq5','ioniq6','sonata','grandeur','santafe'])
const olderKia=new Set(['morning','sportage','bongo'])
const carbon=new Set(['m4','m4c','revuelto','aventador','sf90','amggt','gt3rs','fordgt','chiron','nevera','jesko','mclaren','r8','roadster'])
const paddles=new Set(['m4','m4c','x5','countryman','ev6','ioniq5','ioniq6','ev9','urus','revuelto','aventador','sf90','gt3rs','cabrio','taycan','continental','dbs','amggt','r8','fordgt','chiron','jesko','mclaren','nevera'])
const shiftLights=new Set(['sf90','fordgt'])
const work=new Set(['bus','truck','porter','bongo','semi'])
const gold='#bd9c59'

function wheelStyle(type,kind){
  const make=makes.get(type)||'utility',mSport=type==='m4'||type==='m4c',vintage=type==='f40'
  const classic=tourers.has(type),truck=work.has(type)
  const stitch=mSport?'#b46660':type==='countryman'||type==='r8'?'#af5a54':
    type==='gt3rs'||type==='urus'?'#b49c60':classic?'#ac9983':'#777a77'
  const cover=type==='dawn'?'#827764':type==='phantom'?'#605855':type==='continental'?'#594b45':
    fourDots.has(type)?'#686b66':type==='ev9'?'#555d58':type==='countryman'?'#363635':'#414346'
  return {make,mSport,vintage,classic,truck,stitch,cover,kind,type}
}

function projection(mesh,r){
  const p=([x,y,z])=>[r*x,r*y,r*(z-.26*y)]
  // Per-vertex normals preserve the curvature across color boundaries in a
  // cloisonné badge or a leather horn pad under a sweeping light.
  const normals=(values,mat)=>{
    const start=mesh.count-values.length
    for(let i=0;i<values.length;i++){
      const n=values[i]
      mesh.u[(start+i)*6+3]=packedNormal(n[0],n[1],n[2],mat)
    }
  }
  return {normals,
    tri:(a,b,c,color,mat=0)=>mesh.tri(p(a),p(b),p(c),color,mat),
    quad:(a,b,c,d,color,mat=0)=>mesh.quad(p(a),p(b),p(c),p(d),color,mat)
  }
}
function ellipse(x,y,rx,ry,n=32){
  return Array.from({length:n},(_,i)=>[x+rx*Math.cos(tau*i/n),y+ry*Math.sin(tau*i/n)])
}
function rounded(points,amount=.10){
  return points.flatMap((p,i)=>{
    const a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length]
    const end=[p[0]+(b[0]-p[0])*amount,p[1]+(b[1]-p[1])*amount]
    const start=[p[0]+(a[0]-p[0])*amount,p[1]+(a[1]-p[1])*amount]
    return [start,[(start[0]+2*p[0]+end[0])*.25,(start[1]+2*p[1]+end[1])*.25],end]
  })
}
// All cap layers share one perimeter. Upper shoulder chamfers catch cabin
// light while the central horn cap has a gentle crown.
function cap(m,path,z,depth,col,mat=0,crown=.011){
  const cx=path.reduce((a,p)=>a+p[0],0)/path.length,cy=path.reduce((a,p)=>a+p[1],0)/path.length
  const at=(p,s,h)=>[cx+(p[0]-cx)*s,cy+(p[1]-cy)*s,h]
  for(let i=0;i<path.length;i++){
    const a=path[i],b=path[(i+1)%path.length]
    m.quad(at(a,.97,z-depth),at(b,.97,z-depth),at(b,1,z-depth*.32),at(a,1,z-depth*.32),col,mat)
    m.quad(at(a,1,z-depth*.32),at(b,1,z-depth*.32),at(b,.93,z),at(a,.93,z),col,mat)
    m.tri(at(a,.93,z),at(b,.93,z),[cx,cy,z+crown],col,mat)
  }
}
function disc(m,x,y,rx,ry,z,c,mat=0,n=22){
  const path=ellipse(x,y,rx,ry,n)
  for(let i=0;i<n;i++)m.tri([x,y,z],[...path[i],z],[...path[(i+1)%n],z],c,mat)
}
function bezel(m,x,y,rx,ry,z,w,color,mat=6,n=28){
  const outer=ellipse(x,y,rx,ry,n),inner=ellipse(x,y,rx-w,ry-w,n)
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    m.quad([...outer[i],z], [...outer[j],z],[...inner[j],z+.004],[...inner[i],z+.004],color,mat)
  }
}
function strip(m,a,b,w,color,mat=0){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)
  if(l<.00001)return
  const x=dy*w/(2*l),y=-dx*w/(2*l)
  m.quad([a[0]+x,a[1]+y,a[2]],[b[0]+x,b[1]+y,b[2]],
    [b[0]-x,b[1]-y,b[2]],[a[0]-x,a[1]-y,a[2]],color,mat)
}
function polyline(m,path,z,w,color,mat=0){
  for(let i=1;i<path.length;i++)strip(m,[...path[i-1],z],[...path[i],z],w,color,mat)
}
function shortBox(m,x,y,w,h,z,color,mat=0){
  m.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],color,mat)
}

function rimPath(s){
  if(openYoke(s.type)){
    // The yoke has two capped upper grips joined by a curved lower bridge.
    return [[-1,.55],[-.987,.21],[-.96,-.12],[-.86,-.38],[-.70,-.59],[-.50,-.706],
      [-.26,-.72],[0,-.72],[.26,-.72],[.50,-.706],[.70,-.59],[.86,-.38],[.96,-.12],[.987,.21],[1,.55]]
  }
  const lower=s.vintage?-.84:trimFor(s.kind)[0]==='track'?-.78:s.mSport?-.88:-.995
  const top=s.type==='cybertruck'?.918:s.type==='fordgt'?.91:1
  const segments=72
  return Array.from({length:segments},(_,i)=>{
    const a=tau*i/segments,y=Math.sin(a)
    return [Math.cos(a),Math.min(top,Math.max(lower,y))]
  })
}
function packedNormal(x,y,z,mat){
  y+=.26*z
  const k=127/Math.hypot(x,y,z)
  return Math.round(k*x)&255|(Math.round(k*y)&255)<<8|(Math.round(k*z)&255)<<16|mat<<24
}

const interp3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
function rimFinish(m,rings,s){
  const n=rings.length,k=rings[0].length
  const pos=(i,t,j)=>{
    const a=Math.floor(j),f=j-a,b=(a+1)%k
    const row=idx=>interp3(rings[idx][a].pos,rings[idx][b].pos,f)
    const p=interp3(row(i),row((i+1)%n),t)
    p[2]+=.002
    return p
  }
  const perforated=s.mSport||s.make==='mini'||s.make==='porsche'||s.make==='lamborghini'||s.make==='ferrari'&&!s.vintage
  for(let i=0;i<n;i++){
    const a=(i+.5)*tau/n
    if(perforated&&Math.abs(Math.cos(a))>.47&&Math.abs(Math.cos(a))<.95){
      // Oblique rows of punched pinholes in the thumb rests. Dark back and
      // short reflected edge use the same curvature as the leather sleeve.
      for(let j=0;j<3;j++){
        const d=2.10+j*.79,t=j%2?.30:.76
        const A=pos(i,t-.095,d),B=pos(i,t,d-.164),C=pos(i,t+.096,d),D=pos(i,t,d+.164)
        m.quad(A,B,C,D,'#202427')
        if(j===1)m.tri(A,D,pos(i,t+.041,d+.115),'#626360')
      }
    }
    if(s.vintage||s.truck||s.make==='tesla')continue
    if(![1,3,5,7].some(octant=>i===n*octant/8))continue
    for(let j=0;j<k;j++){
      const a=rings[i][j].pos,b=rings[i][(j+1)%k].pos
      const c=rings[(i+1)%n][(j+1)%k].pos,d=rings[(i+1)%n][j].pos
      const lift=p=>[p[0]*1.002,p[1]*1.002,p[2]*1.013]
      m.quad(lift(interp3(a,d,.43)),lift(interp3(a,d,.54)),lift(interp3(b,c,.54)),lift(interp3(b,c,.43)),'#1f2527',51)
    }
  }
}

function buildRim(m,mesh,s){
  const path=rimPath(s),n=path.length,open=openYoke(s.type)
  const steps=open?16:12,classic=s.classic||s.vintage
  const rings=path.map((p,i)=>{
    const a=path[open?Math.max(0,i-1):(i+n-1)%n],b=path[open?Math.min(n-1,i+1):(i+1)%n]
    const vx=b[1]-a[1],vy=a[0]-b[0],len=Math.hypot(vx,vy)||1,nx=vx/len,ny=vy/len
    const thumb=Math.max(0,1-Math.abs(p[1]-.33)/.25)*Math.abs(p[0])
    const width=(s.vintage?.076:classic?.084:s.truck?.089:open?.106:.102)+(classic?0:.027)*thumb
    const thick=(s.vintage?.064:classic?.077:.092)+.007*thumb
    return Array.from({length:steps},(_,j)=>{
      const c=Math.cos(tau*j/steps),v=Math.sin(tau*j/steps)
      return {pos:[p[0]+width*nx*c,p[1]+width*ny*c,thick*v],normal:[nx*c/width,ny*c/width,v/thick]}
    })
  })
  for(let i=0;i<(open?n-1:n);i++){
    const next=(i+1)%n,py=(path[i][1]+path[next][1])*.5
    const wood=s.make==='bentley'&&(py>.7||py<-.68)
    const weave=carbon.has(s.type)&&py>.67&&['sf90','fordgt','jesko','amggt'].includes(s.type)
    const mat=wood?53:weave?52:51
    const rimColor=wood?'#7b5541':weave?'#373b3c':s.type==='dawn'?'#655a50':classic?'#45413e':leather
    for(let j=0;j<steps;j++){
      const k=(j+1)%steps,a=rings[i][j],b=rings[next][j],c=rings[next][k],d=rings[i][k]
      const start=mesh.count
      m.quad(a.pos,b.pos,c.pos,d.pos,rimColor,mat)
      const verts=[a,b,c,a,c,d]
      for(let v=0;v<6;v++){
        const [x,y,z]=verts[v].normal
        mesh.u[(start+v)*6+3]=packedNormal(x,y,z,mat)
      }
    }
    const a=rings[i][4].pos,b=rings[next][4].pos
    if(!s.truck&&!wood&&!weave&&!s.vintage){
      const lerp=t=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),.003+a[2]+t*(b[2]-a[2])]
      const l=lerp(.05),h=lerp(.65)
      strip(m,l,h,open?.009:.012,s.stitch)
      if(s.mSport){l[0]*=.988;l[1]*=.988;h[0]*=.988;h[1]*=.988;strip(m,l,h,.008,'#69839c')}
    }
  }
  if(!open)rimFinish(m,rings,s)
  if(open)for(const end of [0,n-1]){
    const center=[...path[end],0]
    for(let j=0;j<steps;j++)m.tri(center,rings[end][j].pos,rings[end][(j+1)%steps].pos,silver,6)
  }
  if(s.type==='gt3rs'||s.type==='countryman'||s.mSport){
    const y=1;const color=s.type==='countryman'?'#8f3334':s.mSport?'#9d3535':'#d7ac39'
    for(let j=0;j<14;j++){
      const at=(angle,x)=>[x,y+.104*Math.cos(angle),.095*Math.sin(angle)]
      const a=j*tau/14,b=(j+1)*tau/14
      m.quad(at(a,-.026),at(a,.026),at(b,.026),at(b,-.026),color,51)
    }
  }
}
function spoke(m,stations,color,mat=0,lip=black){
  let prev
  for(let i=0;i<stations.length;i++){
    const [x,y,z,w]=stations[i],a=stations[Math.max(0,i-1)],b=stations[Math.min(stations.length-1,i+1)]
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),ux=dy/l,uy=-dx/l
    const p=(t,d)=>[x+ux*w*t,y+uy*w*t,z+d]
    const cross=[p(-.80,-.084),p(-1,-.026),p(-.82,0),p(0,.016),p(.82,0),p(1,-.026),p(.80,-.084)]
    if(prev)for(let j=0;j<6;j++)m.quad(prev[j],prev[j+1],cross[j+1],cross[j],j===0||j===5?lip:color,j===0||j===5?0:mat)
    prev=cross
  }
}
// Three blackened alloy blades on the F40 terminate at the leather rim.
// Build around the nine real openings so the instruments can be seen through
// them. The rolled lips and dark cylindrical returns give each hole depth.
function drilledBlades(m){
  const face='#43464a',edge='#20272b'
  for(const [dx,dy,reach] of [[.982,.185,1],[-.982,.185,1],[0,-1,.83]]){
    const point=(t,w,h=0)=>[dx*t-dy*w,-.027+dy*t+dx*w,.091-.095*t+h]
    const width=t=>.098-.025*t+.012*Math.abs(t-.54)
    const bridge=(a,b)=>{
      const aw=width(a),bw=width(b)
      m.quad(point(a,-aw),point(b,-bw),point(b,bw),point(a,aw),face,1)
    }
    let prev=.17
    for(const [fraction,r] of [[.44,.046],[.63,.042],[.81,.036]]){
      const center=fraction*reach,extent=r*1.31
      bridge(prev,center-extent)
      for(let i=0;i<16;i++){
        const polar=a=>{
          const c=Math.cos(a),v=Math.sin(a),k=1/Math.max(Math.abs(c),Math.abs(v))
          const t=center+extent*c*k
          return [point(t,width(t)*v*k),point(center+(r+.006)*c,(r+.006)*v),
            point(center+r*c,r*v,-.007),point(center+r*c,r*v,-.026)]
        }
        const A=polar(tau*i/16),B=polar(tau*(i+1)/16)
        m.quad(A[0],B[0],B[1],A[1],face,1)
        m.quad(A[1],B[1],B[2],A[2],'#767b7d',6)
        m.quad(A[2],B[2],B[3],A[3],edge)
      }
      prev=center+extent
    }
    bridge(prev,reach)
    for(const side of [-1,1]){
      const a=point(.17,side*width(.17)),b=point(reach,side*width(reach))
      m.quad(a,b,[b[0],b[1],b[2]-.026],[a[0],a[1],a[2]-.026],edge)
    }
  }
}
function bones(m,s){
  if(s.vintage){drilledBlades(m);return}
  const two=fourDots.has(s.type)||s.make==='tesla'||s.type==='ev6'
  const four=s.make==='kg'||['ev9','avante','santafe','sorento','bongo','continental'].includes(s.type)||s.truck
  const bare=s.make==='mclaren',rimY=s.type==='grandeur'?0:s.make==='tesla'?.01:s.type==='morning'?.03:.095
  for(const side of [-1,1]){
    const path=[[.25*side,-.02,.045,.145],[.46*side,-.012,.056,.112],
      [.67*side,.025,.029,bare?.064:.109],[.84*side,rimY,-.002,.099],[.96*side,rimY+.015,-.026,.103]]
    const spokeColor=s.make==='mini'?'#a3a7a5':s.make==='porsche'?'#777f82':carbon.has(s.type)?'#303337':s.cover
    spoke(m,path,spokeColor,carbon.has(s.type)?52:s.make==='mini'?6:0)
    if(!bare){
      const fillet=path.map(([x,y,z,w])=>[x,y-w*.76,z+.004])
      for(let i=2;i<fillet.length;i++)strip(m,fillet[i-1],fillet[i],s.mSport?.024:.015,s.make==='lamborghini'?gold:silver,6)
    }
    if(four){
      spoke(m,[[side*.20,-.13,.031,.094],[side*.34,-.37,.005,.072],
        [side*.46,-.56,-.007,.061],[side*.64,-.746,-.025,.084]],s.cover,51)
    }
  }
  if(!two&&!four){
    const split=s.mSport||s.make==='lamborghini'||s.make==='porsche'||s.make==='rolls'||s.type==='amggt'
    const bottom=trimFor(s.kind)[0]==='track'?.78:s.mSport?.88:.99
    for(const side of split?[-1,1]:[0]){
      const h=split?.045:.09
      spoke(m,[[side*.23,-.16,.068,h*1.45],[side*.155,-.34,.043,h*1.20],[side*.117,-.54,.012,h],
        [side*.10,-bottom+.12,.006,h*1.07],[side*.115,-bottom,-.019,h*1.34]],
        s.make==='rolls'?'#b5a995':carbon.has(s.type)?'#383a3d':silver,carbon.has(s.type)?52:6)
    }
  }
}
function gripPaddles(m,s){
  if(!paddles.has(s.type))return
  const tall=['sf90','mclaren','revuelto','aventador','gt3rs'].includes(s.type)
  for(const side of [-1,1]){
    const x=side*.75,top=tall?.66:.43
    const outline=rounded([[x-side*.12,-.03],[x+side*.04,-.065],[x+side*.11,top-.12],
      [x+side*.055,top],[x-side*.036,top-.04],[x-side*.09,.19]],.13)
    cap(m,outline,-.129,.032,carbon.has(s.type)?'#555858':'#8e9292',carbon.has(s.type)?52:6)
    shortBox(m,x+side*.027,top-.15,.068,.013,-.112,'#a9b8b8',50)
    if(side>0)shortBox(m,x+side*.027,top-.15,.013,.063,-.112,'#a9b8b8',50)
  }
}
function pods(m,s){
  if(s.vintage||s.make==='mclaren')return
  for(const side of [-1,1]){
    const x=side*(s.make==='tesla'?.575:.642),y=s.make==='tesla'?.01:.085
    if(s.make==='tesla'){
      const z=.104
      cap(m,ellipse(x,y,.168,.131,20),z,.038,'#22282e',1)
      cap(m,rounded([[x-.052,y-.069],[x+.052,y-.069],[x+.052,y+.069],[x-.052,y+.069]],.29),z+.024,.038,'#545c60',19)
      for(let i=-3;i<=3;i++)shortBox(m,x,y+i*.015,.078,.0065,z+.038,silver,6)
      for(const sign of [-1,1])polyline(m,[[x+sign*.084,y-.023],[x+sign*.099,y],[x+sign*.084,y+.023]],z+.012,.011,engraving,50)
      continue
    }
    const round=s.make==='mini'||s.make==='rolls'||s.make==='bentley'
    const outline=round?ellipse(x,y,.145,.131,20):rounded([[x-side*.14,y-.095],[x+side*.116,y-.105],[x+side*.150,y+.018],
      [x+side*.118,y+.102],[x-side*.090,y+.118],[x-side*.157,y+.061]],.22)
    cap(m,outline,.112,.055,round?'#4a5255':'#293035',1)
    const face=outline.map(([u,v])=>[x+(u-x)*.87,y+(v-y)*.82])
    for(let i=0;i<face.length;i++){
      const a=face[i],b=face[(i+1)%face.length],top=p=>[x+(p[0]-x)*.94,y+(p[1]-y)*.94,.120]
      m.quad([...a,.113],[...b,.113],top(b),top(a),'#50585b',1)
      m.tri(top(a),top(b),[x,y,.121],'#1d2328',1)
    }
    if(round)bezel(m,x,y,.135,.122,.116,.012,silver,6,24)
    if(s.type==='sf90'||s.type==='fordgt'){
      // Capacitive face and its separate, physical thumb switch.
      shortBox(m,x,y,.164,.104,.128,button,1)
      polyline(m,[[x-.056,y-.017],[x-.037,y+.004],[x-.017,y-.009]],.132,.013,engraving,50)
      shortBox(m,x+.033,y+.007,.068,.007,.132,'#6c7577')
    }else{
      const center=x+side*.049
      cap(m,rounded([[center-.034,y-.050],[center+.034,y-.050],[center+.034,y+.053],[center-.034,y+.053]],.19),.147,.020,'#727a7c',6)
      for(let i=-2;i<=2;i++)shortBox(m,center,y+.018*i,.047,.008,.158,'#293035')
      const a=x-side*.050
      polyline(m,[[a-.025,y+.042],[a,y+.065],[a+.025,y+.042]],.133,.012,engraving,50)
      polyline(m,[[a-.025,y-.038],[a,y-.062],[a+.025,y-.038]],.133,.012,engraving,50)
      // Shallow grooves split the rocker into two individually molded keys.
      shortBox(m,a,y,.069,.009,.129,'#0d141a')
      shortBox(m,a,y-.009,.066,.005,.128,'#626a6c')
      if(!round)shortBox(m,x,y-.078,.171,.005,.126,'#757b7b')
    }
    if(s.mSport){
      const bx=side*.58
      spoke(m,[[side*.65,.090,.038,.052],[side*.60,.19,.034,.044],[bx,.245,.041,.043]],black)
      cap(m,rounded([[bx-.065,.205],[bx+.07,.205],[bx+.062,.288],[bx-.059,.292]],.22),.094,.063,'#b33b34',1)
      legend(m,'M',bx-.025,.237,.105,.0085,'#e5cbc0',50)
      const numeral=side<0?[[bx+.019,.240],[bx+.030,.252],[bx+.030,.236]]:
        [[bx+.017,.254],[bx+.033,.254],[bx+.033,.245],[bx+.019,.240],[bx+.019,.231],[bx+.034,.231]]
      polyline(m,numeral,.107,.009,'#e8cfc5',50)
    }
    const hasRotary=side===1&&['sf90','gt3rs'].includes(s.type)||['amggt','r8'].includes(s.type)
    if(hasRotary){
      const x=side*.532,y=-.249
      spoke(m,[[.41*side,-.034,.029,.099],[.513*side,-.125,.030,.065],[x,y,.035,.076]],black)
      cap(m,ellipse(x,y,.117,.117,22),.107,.045,'#33393b',1)
      bezel(m,x,y,.102,.102,.111,.011,silver)
      for(let i=0;i<7;i++){
        const a=(-.83+i*.28)*Math.PI
        const pt=r=>[x+Math.cos(a)*r,y+Math.sin(a)*r,.120]
        strip(m,pt(.074),pt(.091),.011,engraving,50)
      }
      const red=s.type==='sf90'||s.type==='r8'&&side===-1
      strip(m,[x-.022,y-.019,.123],[x+.044,y+.054,.123],.042,red?'#ba4440':silver,red?0:6)
    }
  }
}
function hornPath(s){
  if(s.vintage)return ellipse(0,-.048,.233,.220)
  if(s.type==='x5')return rounded([[-.389,.117],[-.288,.240],[-.113,.295],[.113,.295],[.288,.240],[.389,.117],[.372,-.125],[.227,-.304],[-.227,-.304],[-.372,-.125]],.33)
  if(s.make==='bmw'||s.make==='mini'||s.make==='porsche')
    return ellipse(0,s.make==='mini'?-.055:-.036,s.type==='x5'?.401:.368,s.type==='x5'?.33:.34,36)
  if(s.make==='rolls')return ellipse(0,-.052,.404,.362)
  if(s.make==='lamborghini')return rounded([[-.43,.17],[-.24,.29],[.24,.29],[.43,.17],[.365,-.14],
    [.19,-.305],[-.19,-.305],[-.365,-.14]],.16)
  if(s.make==='tesla')return rounded([[-.443,.183],[-.366,.239],[.366,.239],[.443,.183],
    [.378,-.135],[.270,-.233],[-.270,-.233],[-.378,-.135]],.27)
  if(s.type==='ev9'||s.type==='santafe')return rounded([[-.448,.198],[-.347,.267],[.347,.267],[.448,.198],[.393,-.148],[.246,-.259],[-.246,-.259],[-.393,-.148]],.24)
  if(s.type==='ioniq6')return ellipse(0,-.010,.415,.236,32)
  if(s.make==='hyundai'&&fourDots.has(s.type)){
    if(s.type==='grandeur')return rounded([[-.32,.163],[.31,.163],[.32,-.05],[.145,-.266],[.090,-.489],
      [-.09,-.489],[-.145,-.266],[-.32,-.05]],.22)
    return rounded([[-.46,.14],[-.27,.242],[.27,.242],[.46,.14],[.386,-.122],[.218,-.222],
      [-.218,-.222],[-.386,-.122]],.27)
  }
  if(s.type==='ray')return rounded([[-.391,.128],[-.283,.249],[.283,.249],[.391,.128],[.286,-.178],[.130,-.267],[-.130,-.267],[-.286,-.178]],.30)
  if(s.type==='sportage')return rounded([[-.434,.143],[-.313,.234],[.313,.234],[.434,.143],[.285,-.175],[.17,-.265],[-.17,-.265],[-.285,-.175]],.24)
  if(s.make==='ferrari'||s.make==='ford'||s.type==='jesko')return rounded([[-.360,.145],[-.233,.225],[.233,.225],[.360,.145],
    [.298,-.09],[.142,-.276],[-.142,-.276],[-.298,-.09]],.23)
  const w=s.truck?.49:s.type==='morning'?.353:.422
  return rounded([[-w,.105],[-w*.77,.226],[w*.77,.226],[w,.105],[w*.80,-.139],[w*.46,-.302],
    [-w*.46,-.302],[-w*.80,-.139]],s.classic?.32:.23)
}
function crest(m,x,y,z,width,height,color,mat=6){
  const path=rounded([[x-width,y+height],[x,y+height*.83],[x+width,y+height],
    [x+width*.83,y-height*.31],[x,y-height],[x-width*.83,y-height*.31]],.12)
  cap(m,path,z,.014,color,mat,.003)
  return path
}
function wings(m,x,y,z){
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const off=i*.029
    polyline(m,[[x+side*.083,y+.054-off],[x+side*(.20-off*.40),y+.054-off*.67],
      [x+side*(.246-off*.90),y+.073-off]],z,.017,silver,6)
  }
}
// Smooth enamel curvature gives the inserted blue and white fields a single
// rolling reflection even though each quarter is a different material color.
function roundel(m,y,z){
  const n=32,rad=.147,edge=.010,crown=.025
  const pos=(i,f)=>[rad*f*Math.cos(tau*i/n),y+rad*f*Math.sin(tau*i/n),z+edge+crown*(1-f*f)]
  const normal=(i,f)=>[Math.cos(tau*i/n)*2*crown*f/rad,Math.sin(tau*i/n)*2*crown*f/rad,1]
  disc(m,0,y,.159,.159,z,'#1b2229',1,n)
  bezel(m,0,y,.157,.157,z+.003,.011,'#c9ced0',6,n)
  for(let i=0;i<n;i++){
    const j=(i+1)%n,color=i%(n/2)<n/4?'#4a8ab9':'#dedfd9'
    const a=pos(i,.705),b=pos(j,.705),c=pos(i,1),d=pos(j,1)
    const na=normal(i,.705),nb=normal(j,.705),nc=normal(i,1),nd=normal(j,1)
    m.tri([0,y,z+edge+crown],a,b,color,1)
    m.normals([[0,0,1],na,nb],1)
    m.quad(a,c,d,b,'#141c24',1)
    m.normals([na,nc,nd,na,nd,nb],1)
  }
  // The letters follow the top of the bezel and stand proud of the enamel.
  /** @type {Array<[number,number[][][]]>} */
  const lettering=[
    [-.64,[[[-.5,-.5],[-.5,.5],[.16,.5],[.50,.24],[.18,0],[-.43,0]],[[.14,0],[.5,-.24],[.23,-.5],[-.46,-.5]]]],
    [0,[[[-.5,-.5],[-.5,.5],[0,-.06],[.5,.5],[.5,-.5]]]],
    [.64,[[[-.5,.5],[-.30,-.5],[0,.07],[.30,-.5],[.5,.5]]]]
  ]
  for(const [angle,paths] of lettering){
    const co=Math.cos(angle),si=Math.sin(angle)
    for(const path of paths){
      const points=path.map(([x,h])=>[si*.126+co*x*.042+si*h*.032,y+co*.126-si*x*.042+co*h*.032])
      polyline(m,points,z+.027,.0081,'#e2e1db',6)
    }
  }
}
function horseRelief(m,y,z,color,scale=1){
  // A small cast profile combines a solid torso and haunch with a raised neck,
  // narrow legs and tail. It remains readable inside the enameled shields.
  const point=([x,v])=>[x*scale,y+v*scale]
  const fill=path=>{
    const p=path.map(point),c=p.reduce((out,v)=>[out[0]+v[0]/p.length,out[1]+v[1]/p.length],[0,0])
    for(let i=0;i<p.length;i++)m.tri([...c,z],[...p[i],z],[...p[(i+1)%p.length],z],color,1)
  }
  fill([[-.045,-.034],[-.049,-.014],[-.037,.006],[-.016,.008],[.003,.030],[.010,.064],
    [.026,.087],[.032,.073],[.044,.080],[.041,.065],[.061,.050],[.061,.040],[.038,.041],
    [.031,.013],[.014,-.009],[-.003,-.023],[-.021,-.024],[-.025,-.037]])
  for(const line of [
    [[-.041,-.022],[-.054,-.046],[-.031,-.056],[-.017,-.083],[-.029,-.087]],
    [[-.035,-.024],[-.027,-.048],[-.040,-.060],[-.054,-.084],[-.065,-.083]],
    [[.013,.010],[.046,-.002],[.055,.014],[.065,.019]],
    [[.012,.021],[.036,.027],[.038,.046],[.052,.045]],
    [[-.039,-.012],[-.068,.004],[-.076,.024],[-.067,.043],[-.078,.052]]
  ])polyline(m,line.map(point),z+.001,.011*scale,color,1)
}
function badge(m,s,z){
  const y=s.vintage?-.048:-.016
  const chrome='#d4d7d1',dark='#20282d'
  if(s.make==='bmw'){
    roundel(m,y,z)
  }else if(s.make==='mini'||s.make==='bentley'||s.make==='aston'){
    wings(m,0,y,z)
    const bent=s.make==='bentley'
    disc(m,0,y,.097,bent?.077:.094,z+.001,dark,1)
    bezel(m,0,y,.098,bent?.079:.095,z+.002,.010,chrome)
    if(s.make==='mini')legend(m,'MINI',-.058,y-.013,z+.007,.0071,chrome,6)
    if(s.make==='aston')legend(m,'A',-.021,y-.020,z+.007,.010,chrome,6)
    if(bent){
      polyline(m,[[-.023,y-.040],[-.023,y+.041],[.014,y+.041],[.033,y+.019],[.010,y+.001],[-.020,y+.001]],z+.007,.009,chrome,6)
      polyline(m,[[.007,y+.001],[.036,y-.011],[.030,y-.036],[-.019,y-.040]],z+.007,.009,chrome,6)
    }
  }else if(s.make==='hyundai'&&fourDots.has(s.type)){
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.064
      shortBox(m,x,y,.039,.036,z,black)
      shortBox(m,x,y+.001,.031,.029,z+.002,'#a4b5ac',s.type==='ioniq6'?5:6)
    }
  }else if(s.make==='kia'){
    if(olderKia.has(s.type)){
      disc(m,0,y,.161,.085,z,dark,1)
      bezel(m,0,y,.161,.085,z+.003,.010,chrome)
      legend(m,'KIA',-.081,y-.030,z+.007,.014,chrome,6)
    }else{
      polyline(m,[[-.135,y-.031],[-.135,y+.034],[-.053,y-.023],[.012,y+.034],[.012,y-.031],[.132,y+.035],[.132,y-.030]],z,.016,chrome,6)
    }
  }else if(s.make==='hyundai'){
    bezel(m,0,y,.156,.084,z,.012,chrome,6)
    for(const x of [-.061,.059])polyline(m,[[x-.025,y-.058],[x+.025,y+.057]],z,.025,chrome,6)
    polyline(m,[[-.056,y-.013],[.054,y+.018]],z+.001,.025,chrome,6)
  }else if(s.make==='tesla'){
    if(s.type==='cybertruck'){
      polyline(m,[[-.137,y-.010],[0,y+.066],[.147,y-.013],[.022,y+.036],[-.069,y-.029]],z,.014,chrome,6)
    }else{
      polyline(m,[[-.124,y+.054],[-.058,y+.074],[0,y+.079],[.060,y+.073],[.124,y+.054]],z,.014,chrome,6)
      polyline(m,[[-.103,y+.034],[-.047,y+.049],[0,y+.040],[.047,y+.049],[.103,y+.034]],z,.025,chrome,6)
      // Buckled side facets catch the light independently on the cast T spine.
      m.tri([-.032,y+.049,z],[0,y+.041,z+.008],[0,y-.094,z],'#eceddf',6)
      m.tri([0,y+.041,z+.008],[.032,y+.049,z],[0,y-.094,z],'#9fa8aa',6)
    }
  }else if(s.make==='ferrari'){
    disc(m,0,y,.147,.147,z,'#d3a331',1,32)
    bezel(m,0,y,.151,.151,z+.002,.012,'#383c40',6)
    bezel(m,0,y,.131,.131,z+.004,.004,'#f0c962',6)
    horseRelief(m,y+.003,z+.009,'#232523')
    for(const [i,c] of ['#497864','#e4dcba','#af4740'].entries())shortBox(m,(i-1)*.038,y+.099,.036,.009,z+.008,c)
    shortBox(m,0,y-.103,.124,.007,z+.010,black)
  }else if(s.make==='lamborghini'||s.make==='porsche'||s.make==='koenigsegg'){
    crest(m,0,y,z,.099,.125,gold)
    crest(m,0,y,z+.005,.086,.110,s.make==='porsche'?'#ac965f':dark,1)
    if(s.make==='porsche'){
      const faceZ=z+.016
      shortBox(m,0,y+.071,.130,.016,faceZ,'#d5b374',6)
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const yy=y+.042-i*.033
        shortBox(m,side*.052,yy,.052,.016,faceZ,i===1?'#9f443a':dark)
      }
      crest(m,0,y-.008,faceZ+.004,.041,.058,'#c8a15a')
      horseRelief(m,y-.008,faceZ+.013,dark,.47)
    }else if(s.make==='koenigsegg'){
      for(let i=-1;i<2;i++)polyline(m,[[i*.030-.017,y+.047],[i*.030+.025,y-.045]],z+.013,.013,'#b8884b',6)
    }else{
      polyline(m,[[-.058,y+.029],[-.034,y+.049],[-.022,y+.023],[.022,y+.022],[.040,y+.048],[.062,y+.024]],z+.014,.013,gold,6)
      polyline(m,[[-.037,y+.023],[.023,y-.004],[.043,y-.034],[.012,y-.023],[-.008,y-.056]],z+.014,.018,gold,6)
    }
  }else if(s.make==='rolls'){
    cap(m,rounded([[-.075,y-.111],[.075,y-.111],[.075,y+.111],[-.075,y+.111]],.10),z,.015,silver,6,.003)
    shortBox(m,0,y,.128,.204,z+.006,dark)
    legend(m,'R',-.045,y-.029,z+.010,.017,chrome,6)
    legend(m,'R',-.005,y-.059,z+.013,.015,chrome,6)
    for(const h of [-.073,.073])shortBox(m,0,y+h,.106,.006,z+.011,chrome,6)
  }else if(s.make==='audi'){
    for(let i=0;i<4;i++)bezel(m,(i-1.5)*.062,y,.048,.047,z+.0006*i,.010,chrome,6,20)
  }else if(s.make==='mercedes'){
    bezel(m,0,y,.115,.115,z,.011,chrome,6)
    for(let i=0;i<3;i++){
      const a=Math.PI/2+i*tau/3
      m.tri([.023*Math.sin(a),y-.023*Math.cos(a),z+.005],[.107*Math.cos(a),y+.107*Math.sin(a),z+.005],[-.023*Math.sin(a),y+.023*Math.cos(a),z+.005],chrome,6)
    }
  }else if(s.make==='ford'||s.make==='bugatti'){
    disc(m,0,y,.139,.073,z,s.make==='ford'?'#354c64':'#914b43',1)
    bezel(m,0,y,.137,.073,z+.002,.009,chrome)
    if(s.make==='bugatti')legend(m,'E',-.016,y-.024,z+.009,.012,chrome,6)
    else polyline(m,[[-.078,y-.022],[-.043,y+.029],[.049,y+.022],[.079,y+.033],[.037,y-.018],[.004,y-.010]],z+.008,.009,chrome)
  }else if(s.make==='mclaren'){
    polyline(m,[[-.127,y-.031],[-.035,y+.036],[.060,y+.066],[.125,y+.048],[.086,y+.006],[.037,y-.032],[.064,y+.025]],z,.019,silver,6)
  }else{
    bezel(m,0,y,.12,.071,z,.008,'#8f9694')
    const letter={kg:'S',rimac:'R'}[s.make]
    if(letter)legend(m,letter,-.023,y-.028,z+.007,.014,chrome,6)
    else polyline(m,[[-.075,y-.027],[-.033,y+.026],[.063,y+.026]],z+.006,.012,chrome)
  }
}
// A padded horn switch is a low convex surface, with a pinched return where
// the molded leather wraps around the injection-molded carrier underneath.
function hornCover(m,s,outline){
  const area=outline.reduce((v,p,i)=>v+p[0]*outline[(i+1)%outline.length][1]-p[1]*outline[(i+1)%outline.length][0],0)
  const path=area>0?outline:[...outline].reverse()
  const cx=path.reduce((v,p)=>v+p[0],0)/path.length,cy=path.reduce((v,p)=>v+p[1],0)/path.length
  const axes=path.map((_,i)=>{
    const a=path[(i+path.length-1)%path.length],b=path[(i+1)%path.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1
    return [dy/l,-dx/l]
  })
  const surface=[[.987,.067,.95,.23],[1,.147,.84,.49],[.977,.179,.53,.85],[.91,.199,.22,.976],[.64,.217,.13,.992]]
  const color=s.vintage?'#2d3134':s.cover
  const point=(i,f,z)=>[cx+(path[i][0]-cx)*f,cy+(path[i][1]-cy)*f,z]
  const normal=(i,u,v)=>[axes[i][0]*u,axes[i][1]*u,v]
  for(let i=0;i<path.length;i++){
    const j=(i+1)%path.length
    for(let k=1;k<surface.length;k++){
      const [fa,za,ua,va]=surface[k-1],[fb,zb,ub,vb]=surface[k]
      m.quad(point(i,fa,za),point(j,fa,za),point(j,fb,zb),point(i,fb,zb),color,51)
      const ni=normal(i,ua,va),nj=normal(j,ua,va),oi=normal(i,ub,vb),oj=normal(j,ub,vb)
      m.normals([ni,nj,oj,ni,oj,oi],51)
    }
    m.tri(point(i,.64,.217),point(j,.64,.217),[cx,cy,.232],color,51)
    m.normals([normal(i,.13,.992),normal(j,.13,.992),[0,0,1]],51)
    if(s.vintage||s.truck)continue
    const a=point(i,.895,.202),b=point(j,.895,.202)
    if(s.classic||s.mSport||s.make==='lamborghini'){
      // Only a few millimetres of contrasting thread emerge between holes.
      strip(m,interp3(a,b,.14),interp3(a,b,.67),.008,s.stitch)
    }else if(s.make==='mini'||s.make==='porsche'){
      strip(m,a,b,.007,'#2b2f31')
    }
  }
}
function airbagMark(m,s){
  const y=s.make==='tesla'?-.159:-.215,z=.223
  const glyphs=[
    [[[0,0],[.45,1],[.95,0]],[[.22,.45],[.71,.45]]],
    [[[.4,0],[.4,1]]],
    [[[0,0],[0,1],[.64,1],[.86,.76],[.63,.48],[0,.48]],[[.49,.48],[.92,0]]],
    [[[0,0],[0,1],[.58,1],[.82,.75],[.55,.51],[0,.51]],[[.55,.51],[.85,.28],[.64,0],[0,0]]],
    [[[0,0],[.45,1],[.95,0]],[[.22,.45],[.71,.45]]],
    [[[.86,.86],[.65,1],[.21,1],[0,.74],[0,.24],[.22,0],[.83,0],[.83,.43],[.48,.43]]]
  ]
  for(let i=0;i<glyphs.length;i++)for(const part of glyphs[i]){
    const trace=part.map(([u,v])=>[-.102+i*.035+.026*u,y+v*.030])
    polyline(m,trace,z,.0065,s.classic?'#807672':'#626a6d')
  }
}
function horn(m,s){
  const path=hornPath(s),rim=s.make==='mini'||s.make==='porsche'||s.make==='rolls'
  if(rim){
    const lip=path.map(p=>[p[0]*1.025,p[1]*1.025])
    cap(m,lip,.165,.064,s.make==='porsche'?'#656d6f':silver,6)
  }
  hornCover(m,s,path)
  // Enlarge the pressed medallions to read at the game's normal seating
  // distance, while keeping the horn-pad boundary and column depth intact.
  const scale=s.make==='bmw'?1.07:s.make==='ferrari'&&s.vintage?1.08:s.make==='tesla'?1.23:1.15
  const at=p=>[p[0]*scale,p[1]*scale,p[2]]
  const raised={tri:(a,b,c,col,mat=0)=>m.tri(at(a),at(b),at(c),col,mat),
    quad:(a,b,c,d,col,mat=0)=>m.quad(at(a),at(b),at(c),at(d),col,mat),normals:m.normals}
  badge(raised,s,.234)
  if(!s.vintage)airbagMark(m,s)
  else for(let i=0;i<6;i++){
    const a=Math.PI/2+i*tau/6,x=.199*Math.cos(a),y=-.048+.183*Math.sin(a)
    disc(m,x,y,.015,.015,.208,'#9b9c97',6,10)
    disc(m,x,y,.0085,.0085,.210,'#262c2c',0,6)
  }
  if(s.type==='sf90'){
    cap(m,rounded([[-.115,-.398],[.114,-.398],[.094,-.455],[-.095,-.455]],.18),.067,.024,'#272b2d',1,.003)
    legend(m,'START',-.087,-.440,.074,.0082,'#bf8a83',50)
  }
  if(s.mSport||s.type==='countryman'){
    const y=s.mSport?-.53:-.49
    cap(m,rounded([[-.083,y-.037],[.083,y-.037],[.083,y+.037],[-.083,y+.037]],.15),.050,.016,'#41474b',1,.002)
    shortBox(m,0,y,.145,.061,.054,black,1)
    if(s.mSport){
      for(const [i,c] of ['#82b7c8','#5a7798','#b55754'].entries())
        polyline(m,[[-.063+i*.027,y-.018],[-.042+i*.027,y+.019]],.056,.021,c,1)
      legend(m,'M',.018,y-.019,.057,.0085,'#d2d7d2')
    }else{
      shortBox(m,0,y+.019,.139,.010,.057,'#a24746')
      legend(m,'C',-.013,y-.016,.057,.0073,'#bbc3bc')
    }
  }
  if(shiftLights.has(s.type)){
    for(let i=-4;i<5;i++){
      const a=Math.PI/2+i*.052,z=.096
      const x=Math.cos(a),y=Math.sin(a)
      shortBox(m,x,y,.030,.027,z,'#141919')
      shortBox(m,x,y,.018,.014,z+.003,Math.abs(i)>2?'#6d6250':'#794f46',1)
    }
  }
}

// Reuse the steering dies for the small enamel caps on the road wheels.
// Rasterise each mark once, retaining the separate inlaid BMW quadrants and
// floating Rolls-Royce monograms already modelled on their respective axles.
export function wheelMarks(atlas){
  const groups=new Map()
  for(const [id,make] of makes){
    if(make==='rolls'||make==='bmw'||id==='semi'||id==='cybercab'||id==='cybertruck')continue
    const key=olderKia.has(id)?'old-kia':make
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(id)
  }
  const stamps=atlas.medallions([...groups.keys()],(g,key,x,y,r)=>{
    const style=wheelStyle(groups.get(key)[0],'car')
    const paths=[]
    const collect={tri:(a,b,c,col)=>paths.push([[a,b,c],col]),
      quad:(a,b,c,d,col)=>paths.push([[a,b,c,d],col]),normals:()=>{}}
    badge(collect,style,0)
    const size=Math.max(...paths.flatMap(([points])=>points.map(([u,v])=>Math.hypot(u,v+.016))))
    const scale=.95*r/size
    g.save();g.translate(x,y);g.lineJoin='round';g.lineWidth=.42
    for(const [points,color] of paths){
      g.beginPath()
      for(const [u,v] of points)g.lineTo(u*scale,-(v+.016)*scale)
      g.closePath();g.strokeStyle=g.fillStyle=color;g.fill();g.stroke()
    }
    g.restore()
  })
  const marks=new Map()
  for(const [key,ids] of groups)for(const id of ids)marks.set(id,stamps.get(key))
  return marks
}

export function buildSteering(type,kind,r){
  const mesh=new Mesh(),m=projection(mesh,r),style=wheelStyle(type,kind)
  buildRim(m,mesh,style)
  gripPaddles(m,style)
  bones(m,style)
  pods(m,style)
  horn(m,style)
  return mesh
}
