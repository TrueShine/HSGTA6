// Korean electric crossovers and tall city car. All dimensions in metres.
// The longitudinal station t ranges from -1 at the nose to 1 at the hatch.
import {tint} from './mesh.js'
import {mix,clamp} from './math.js'

const satin='#939da2',aluminium='#d1d5d5',seal='#171d21',black='#10151a',liner='#14181b'
const ice='#e0f6ff',ruby='#d82630',glass='#345463'
const profiles={
  ioniq5:{
    // station, width fraction, belt and crown heights
    shell:[[-1,.890,.780,.818],[-.952,.953,.806,.844],[-.844,.994,.879,.911],
      [-.65,1,.947,.968],[-.51,.989,.971,1.003],[-.30,.979,.996,1.019],[.16,.978,1.035,1.044],
      [.52,.995,1.075,1.087],[.68,1,1.082,1.103],[.888,.997,1.075,1.093],[1,.926,1.019,1.056]],
    roof:[[-.518,0],[-.499,.074],[-.453,.200],[-.218,.80],[-.160,.918],[-.118,.962],[.04,1],
      [.38,1],[.589,.979],[.683,.936],[.746,.859],[.896,.206],[.924,.067],[.941,0]],
    windows:[-.491,.024,.081,.478,.513,.813],glassEnds:[-.486,-.169,.73,.920],doors:[-.433,.057,.509],
    skirt:.163,curl:.142,taper:.153,cap:.049,mirror:-.397,flange:.066,front:.47,rear:.455
  },
  ev6:{
    shell:[[-1,.803,.737,.785],[-.951,.932,.800,.834],[-.82,.989,.853,.892],[-.65,1,.922,.938],
      [-.479,.984,.953,.974],[-.10,.968,.987,1.002],[.27,.981,1.041,1.056],[.63,1,1.101,1.124],
      [.813,.989,1.122,1.153],[.911,.965,1.098,1.149],[1,.91,1.049,1.085]],
    roof:[[-.553,0],[-.53,.092],[-.460,.30],[-.278,.708],[-.184,.886],[-.052,.969],[.11,1],
      [.256,.991],[.385,.954],[.512,.881],[.60,.754],[.745,.474],[.835,.191],[.884,0]],
    windows:[-.51,.014,.070,.462,.495,.72],glassEnds:[-.515,-.186,.559,.859],doors:[-.445,.047,.485],
    skirt:.16,curl:.21,taper:.166,cap:.059,mirror:-.38,flange:.041,front:.444,rear:.47
  },
  ray:{
    shell:[[-1,.84,.775,.818],[-.945,.947,.824,.856],[-.838,.993,.873,.898],[-.655,1,.915,.931],
      [-.37,.995,.935,.957],[.07,.992,.963,.975],[.72,1,.979,.998],[.92,.986,.985,1.007],[1,.927,.977,.992]],
    roof:[[-.687,0],[-.653,.154],[-.505,.771],[-.460,.9],[-.396,.981],[-.212,1],[.55,1],[.793,.993],
      [.873,.966],[.921,.896],[.948,.774],[.97,.177],[.973,0]],
    windows:[-.622,-.01,.059,.538,.582,.916],glassEnds:[-.661,-.466,.925,.968],doors:[-.53,.027,.567],
    skirt:.147,curl:.104,taper:.094,cap:.068,mirror:-.505,flange:.027,front:.389,rear:.572
  }
}
function vehicle(type,name,make,year,spec,tuning,mass,hood){
  const profile=profiles[type],h=spec.length/2
  return {name,make,year,spec,tuning,mass,hood,plates:[profile.front,-h,profile.rear,h],
    build:(m,color='#d1c5b2')=>build(m,color,spec,profile,type)}
}
export const urbanCars={
  ioniq5:vehicle('ioniq5','아이오닉 5','현대','2024 · NE',{
    length:4.655,width:1.890,height:1.605,axleFront:1.4625,axleRear:1.5375,track:1.642,radius:.37055
  },[52,8.2,1.01],1945,1.66),
  ev6:vehicle('ev6','EV6','기아','2024 · CV',{
    length:4.695,width:1.88,height:1.55,axleFront:1.5025,axleRear:1.3975,track:1.64,radius:.37055
  },[55,8.9,1.06],1930,1.61),
  ray:vehicle('ray','레이','기아','2022 · TAM',{
    length:3.595,width:1.595,height:1.7,axleFront:1.18,axleRear:1.34,track:1.42,radius:.2768
  },[38,4.82,.994],1090,1.75)
}

function sample(rows,t){
  let i=1
  while(i<rows.length-1&&rows[i][0]<t)i++
  const a=rows[i-1],b=rows[i],u=clamp((t-a[0])/(b[0]-a[0]),0,1)
  return a.slice(1).map((x,j)=>mix(x,b[j+1],u))
}
const sorted=values=>Array.from(new Set(values)).sort((a,b)=>a-b)
function strip(m,a,b,c,d,color,mat=0){
  // Collapse the inner face at a cutout to one triangle.
  if(a[1]===d[1]&&a[0]===d[0]&&a[2]===d[2]){
    if(b[1]!==c[1]||b[0]!==c[0]||b[2]!==c[2])m.tri(a,b,c,color,mat)
  }else if(b[1]===c[1]&&b[0]===c[0]&&b[2]===c[2])m.tri(a,b,d,color,mat)
  else m.quad(a,b,c,d,color,mat)
}

function build(m,col,spec,g,type){
  const W=spec.width/2,L=spec.length/2,r=spec.radius,R=r+.046,base=g.skirt
  const axles=[-spec.axleFront,spec.axleRear],ray=type==='ray',pixel=type==='ioniq5'
  const archColor=ray?col:pixel?satin:'#292e34',archMat=ray?1:pixel?6:0
  const section=t=>{
    const [width,belt,crown]=sample(g.shell,t)
    return {w:width*W,belt,crown}
  }
  // Bend longitudinal seams around the front and rear corners. Match the
  // bumper surface exactly at t = ±1, including its return under the sill.
  const depth=(t,x,y)=>{
    // The short rear overhang of the Ray leaves much less space behind its tyre.
    const short=ray&&t>0
    const inset=(short?.066:g.curl)*(Math.abs(x)/W)**3
    const tuck=(short?.031:.093)*Math.max(0,(.41-y)/.26)**2
    return t*L-Math.sign(t)*Math.abs(t)**(short?23:10)*(.027+inset+tuck)
  }
  function side(s,t,y,lift=0){
    const {w,belt}=section(t)
    const lip=Math.max(0,(y-belt+.085)/.085)
    const x=w-.029*lip*lip-.063*Math.max(0,(.52-y)/.38)**2-.012*Math.sin(clamp((y-.48)/.37,0,1)*Math.PI)
    return [s*(x+lift),y,depth(t,x,y)]
  }
  const X=[-1,-.952,-.89,-.73,-.45,0,.45,.73,.89,.952,1]
  const points=[...g.shell.map(a=>a[0]),...g.roof.map(a=>a[0]),...g.windows,...g.glassEnds,...g.doors]
  for(const z of axles){
    for(let i=0;i<=18;i++)points.push((z+R*Math.cos(i*Math.PI/18))/L)
    points.push((z-R-.002)/L,(z+R+.002)/L)
  }
  const ts=sorted(points)
  const cut=t=>{
    const d=Math.min(...axles.map(a=>Math.abs(t*L-a)))
    return d<R+.00001?r+Math.sqrt(Math.max(0,R*R-d*d)):base
  }
  const rows=t=>{
    const {belt}=section(t)
    return [base,.253,.408,.585,belt-.085,belt-.036,belt]
  }
  function roof(t,u){
    const {belt,crown,w}=section(t),[f]=sample(g.roof,t)
    const x=(w-.029-g.taper*f)*u
    const y=mix(crown,spec.height,f)-mix(crown-belt,g.cap,f)*u**4
    return [x,y,depth(t,x,y)]
  }
  function pillar(s,t,v,lift=0){
    const a=side(s,t,section(t).belt),b=roof(t,s)
    return [mix(a[0],b[0],v)+s*(lift+.014*Math.sin(Math.PI*v)),mix(a[1],b[1],v),mix(a[2],b[2],v)]
  }
  const [nose,wind,hatch,back]=g.glassEnds
  const [a,b,c,d,e,f]=g.windows
  for(let i=1;i<ts.length;i++){
    const t=ts[i-1],u=ts[i],mid=(t+u)*.5
    const l=rows(t),h=rows(u),cabin=mid>g.roof[0][0]&&mid<g.roof.at(-1)[0]
    const glint=(mid>nose&&mid<wind)||(mid>hatch&&mid<back)
    for(let j=1;j<X.length;j++){
      const x=X[j-1],xx=X[j],edge=Math.abs((x+xx)/2)
      const isGlass=glint&&edge<.89
      const dark=(glint&&edge<.952)||(!ray&&mid>wind&&mid<hatch&&edge<.73)
      const panorama=dark&&!glint
      m.quad(roof(t,x),roof(t,xx),roof(u,xx),roof(u,x),isGlass?glass:dark?seal:col,isGlass||panorama?2:dark?0:1)
    }
    for(const s of [-1,1]){
      for(let j=1;j<l.length;j++){
        const A=y=>side(s,t,Math.max(y,cut(t))),B=y=>side(s,u,Math.max(y,cut(u)))
        const sill=j===1&&!ray
        strip(m,A(l[j-1]),B(h[j-1]),B(h[j]),A(l[j]),sill?archColor:col,sill?archMat:1)
      }
      if(!cabin)continue
      const window=(mid>a&&mid<b)||(mid>c&&mid<d)||(mid>e&&mid<f)
      const pillarPaint=mid<a||mid>f
      const bands=[0,.043,.89,.947,1]
      for(let j=1;j<bands.length;j++){
        const v=bands[j-1],vv=bands[j]
        const clear=window&&j===2,paint=pillarPaint||(j===4&&ray)
        strip(m,pillar(s,t,v),pillar(s,u,v),pillar(s,u,vv),pillar(s,t,vv),clear?glass:paint?col:seal,clear?2:paint?1:0)
      }
    }
  }
  // Side skin, tyre housings, the aero crease and the right sliding-door rail.
  m.box(0,base+.122,0,W*1.52,.23,2*L-.49,liner)
  for(const s of [-1,1]){
    for(const axle of axles){
      const left=(axle-R)/L,right=(axle+R)/L
      const inner=(t,y)=>[s*W*.745,y,t*L]
      const arch=(t,offset,lift=.008)=>{
        const dz=t*L-axle,dy=Math.sqrt(Math.max(0,R*R-dz*dz))
        return side(s,(axle+dz*(1+offset/R))/L,r+dy*(1+offset/R),lift)
      }
      const arc=ts.filter(t=>t>=left-1e-6&&t<=right+1e-6)
      for(let j=1;j<arc.length;j++){
        const t=arc[j-1],u=arc[j],v=arch(t,0),w=arch(u,0)
        m.quad(v,w,arch(u,g.flange),arch(t,g.flange),archColor,archMat)
        m.quad(v,w,inner(u,w[1]),inner(t,v[1]),liner)
        m.tri(inner(u,w[1]),inner(t,v[1]),inner(axle/L,r),liner)
        if(pixel&&j%2===0)m.quad(arch(t,.011,.011),arch(u,.011,.011),arch(u,.052,.011),arch(t,.052,.011),'#68747a',6)
      }
      for(const dir of [-1,1]){
        const t=(axle+dir*R)/L,u=t+dir*g.flange/L
        m.quad(side(s,t,base,.007),side(s,u,base,.007),side(s,u,r,.008),side(s,t,r,.008),archColor,archMat)
        m.quad(side(s,t,r),side(s,t,base),inner(t,base),inner(t,r),liner)
      }
    }
    function accent(nodes,thickness,color,mat=0,lift=.011){
      for(let i=1;i<nodes.length;i++){
        const [t,y]=nodes[i-1],[u,h]=nodes[i]
        m.quad(side(s,t,y,lift),side(s,u,h,lift),side(s,u,h+thickness,lift),side(s,t,y+thickness,lift),color,mat)
      }
    }
    for(const [i,t] of g.doors.entries()){
      const low=i===0?(axles[0]+R+g.flange)/L+.016:i===1?t:(axles[1]-R-g.flange)/L-.023
      const gap=y=>mix(low,t,clamp((y-.36)/.49,0,1))
      const ys=rows(t).slice(1)
      for(let j=1;j<ys.length;j++){
        const p=y=>side(s,gap(y),y,.006)
        m.beam(p(ys[j-1]),p(ys[j]),.0042,'#363a3c')
      }
    }
    for(const t of [g.doors[1]-.072,ray&&s===1?g.doors[1]+.082:g.doors[2]-.082]){
      const {belt}=section(t),y=belt-.099
      accent([[t-.048,y-.016],[t+.048,y-.016]],.033,seal)
      accent([[t-.042,y-.011],[t+.042,y-.011]],.023,ray?satin:tint(col,.80),ray?6:1,.016)
    }
    if(pixel){
      for(let j=0;j<4;j++)accent([[-.406,.192+j*.017],[.440,.192+j*.017]],.007,'#55646b',6)
      const line=[[-.431,.343],[-.183,.516],[.149,.75],[.393,.920],[.546,1.03]]
      accent(line,.014,tint(col,.59),1)
      accent(line.map(([t,y])=>[t,y+.014]),.009,tint(col,1.17),1)
    }else if(ray){
      accent([[-.395,.25],[.41,.25]],.019,tint(col,.76),1)
      if(s===1)accent([[.565,.85],[.751,.848],[.913,.844]],.022,seal)
    }else{
      accent([[-.42,.263],[.135,.295],[.31,.338],[.431,.441]],.03,satin,6)
      const flare=[[.826,.651],[.89,.675],[.95,.711],[1,.748]]
      accent(flare,.062,'#39262b')
      accent(flare.map(([t,y])=>[t,y+.022]),.019,ruby,4,.018)
      const tip=[[-1,.636],[-.968,.679],[-.935,.715],[-.909,.728]]
      accent(tip,.08,black)
      accent(tip.map(([t,y])=>[t,y+.064]),.014,ice,3,.019)
    }
    const gap=ray?.004:.0032
    for(const [start,end] of [[-1,g.roof[0][0]],[g.roof.at(-1)[0],1]]){
      for(let i=0;i<8;i++){
        const p=f=>{const t=mix(start,end,f),[x,y,z]=roof(t,s*(.843+.058*f));return [x,y+.003,z]}
        m.beam(p(i/8),p((i+1)/8),gap,'#474d51')
      }
    }
    if((s===1&&!ray)||(s===-1&&ray)){
      const door=ray?[[.665,.70],[.774,.70],[.774,.847],[.665,.847]]:
        [[.70,.877],[.791,.881],[.793,1.026],[.707,1.017]]
      for(let i=0;i<4;i++){
        const p=point=>side(s,point[0],point[1],.006)
        m.beam(p(door[i]),p(door[(i+1)%4]),.0035,'#43484c')
      }
    }
    mirror(m,s,side(s,g.mirror,section(g.mirror).belt),col)
  }
  endPanels(m,col,g,section,side,depth,roof,rows,type)
  for(const s of [-1,1]){
    const blade=(u,t)=>{const [x,y,z]=roof(t,u);return [x,y+.009,z-.008]}
    m.beam(blade(s*.046,nose+.022),blade(s*.782,nose+.044),.008,seal)
  }
  if(ray||pixel){
    const wiper=(t,u)=>{const [x,y,z]=roof(t,u);return [x,y+.012,z+.019]}
    m.beam(wiper(back-.007,-.38),wiper(back-.012,.38),.011,seal)
  }
  const z=ray?.88:pixel?.707:.574
  for(const s of [-1,1])m.beam(roof(z,s*.75),roof(z+.048,s*.75),.024,seal)
  for(let i=1;i<X.length;i++){
    const a=X[i-1],b=X[i]
    const lip=(u,k)=>{const [x,y,v]=roof(z,u);return [x,y+.024-.036*k,v+k*(ray?.11:.163)]}
    m.quad(lip(a,0),lip(b,0),lip(b,1),lip(a,1),ray?col:seal,ray?1:0)
    const v=lip(a,1),w=lip(b,1)
    m.quad(v,w,[w[0],w[1]-.032,w[2]],[v[0],v[1]-.032,v[2]],Math.abs((a+b)/2)<.45?ruby:seal,Math.abs((a+b)/2)<.45?4:0)
  }
}

function mirror(m,s,point,col){
  const [x,y,z]=point
  m.beam([x-s*.011,y-.027,z],[x+s*.076,y+.049,z+.009],.024,seal)
  const hub=[x+s*.107,y+.092,z]
  const pt=(i,k,scale)=>[hub[0]+s*.101*Math.cos(i*Math.PI/6)*scale,
    hub[1]+.059*Math.sin(i*Math.PI/6)*scale,hub[2]+k]
  for(let j=0;j<12;j++){
    const c=j<6?col:seal,mat=j<6?1:0
    m.quad(pt(j,-.057,.50),pt(j+1,-.057,.50),pt(j+1,.014,1),pt(j,.014,1),c,mat)
    m.tri(pt(j,-.057,.50),pt(j+1,-.057,.50),pt(j,-.069,0),c,mat)
    m.quad(pt(j,.014,1),pt(j+1,.014,1),pt(j+1,.05,.87),pt(j,.05,.87),seal)
    m.tri(pt(j,.05,.87),pt(j+1,.05,.87),pt(j,.049,0),satin,6)
  }
}

function endPanels(m,col,g,section,side,depth,roof,rows,type){
  // Bands follow the same rolled bumper as the shell. Subdivide long strips
  // so thin running lights stay outside the curvature at all viewing angles.
  const face=(k,x,y,h)=>[x,y,depth(k,x,y)+k*h]
  function band(k,from,to,bottom,top,h,color,mat=0){
    const n=Math.max(1,Math.ceil(Math.abs(to-from)/.087))
    for(let i=0;i<n;i++){
      const p=(j,b)=>face(k,mix(from,to,j/n),Array.isArray(b)?mix(b[0],b[1],j/n):b,h)
      m.quad(p(i,bottom),p(i+1,bottom),p(i+1,top),p(i,top),color,mat)
    }
  }
  const bezel=(k,x,y,w,h,d,color,mat=0)=>band(k,x-w/2,x+w/2,y-h/2,y+h/2,d,color,mat)
  for(const k of [-1,1]){
    const levels=rows(k),{belt}=section(k)
    const point=(u,j)=>{
      if(j===levels.length)return roof(k,u)
      const y=levels[j],x=u*side(1,k,y)[0]
      return face(k,x,y,0)
    }
    const cols=[-1,-.952,-.89,-.73,-.60,-.45,-.23,0,.23,.45,.60,.73,.89,.952,1]
    for(let j=1;j<=levels.length;j++)for(let i=1;i<cols.length;i++){
      const x=cols[i-1],xx=cols[i]
      strip(m,point(x,j-1),point(xx,j-1),point(xx,j),point(x,j),col,1)
    }
    const py=k===-1?g.front:g.rear,end=depth(k,0,.50)+k*.027
    m.box(0,py,end-k*.017,.556,.146,.029,seal)
    m.box(0,py,end-k*.006,.52,.11,.012,'#eff0e8')
    if(k===1){
      const y=type==='ray'?.73:py+.105
      bezel(1,0,y,.262,.021,.011,seal)
      for(const s of [-1,1]){
        const x=section(1).w*.78
        const p=(a,b)=>face(1,a*s,b,.008)
        m.beam(p(0,.329),p(x*.68,.329),.004,'#353539')
        m.beam(p(x*.68,.329),p(x,.435),.004,'#353539')
        m.beam(p(x,.435),p(x,belt-.03),.004,'#353539')
      }
    }
  }
  if(type==='ioniq5'){
    band(-1,-.808,.808,.557,.758,.008,black)
    band(-1,-.782,.782,.533,.555,.011,satin,6)
    band(-1,-.722,.722,.248,.380,.022,seal)
    band(1,-.822,.822,.786,1.001,.009,black)
    band(1,-.793,.793,.746,.785,.012,satin,6)
    for(const k of [-1,1]){
      band(k,-.71,.71,.18,.283,.014,satin,6)
      for(let j=0;j<3;j++)band(k,-.641,.641,.206+.026*j,.215+.026*j,.02,'#474f53')
    }
    for(const s of [-1,1]){
      for(let i=0;i<2;i++){
        const x=s*(.495+i*.157)
        bezel(-1,x,.657,.136,.122,.015,ice,3)
        bezel(-1,x,.664,.102,.099,.019,'#243441')
        bezel(-1,x,.671,.071,.057,.023,'#aed3e5',5)
      }
      for(let i=0;i<10;i++)for(let j=0;j<3;j++){
        const x=s*(.352+.0445*i),on=i>=2&&(i===2||i===9||j!==1)
        bezel(1,x,.843+j*.047,.038,.038,.017,on?'#ef3435':'#522129',on?4:0)
      }
      for(let i=0;i<7;i++)bezel(-1,s*(.355+i*.058),.32,.046,.06,.028,'#34383b')
      band(-1,s*.56,s*.824,[.34,.466],[.403,.544],.017,satin,6)
      band(1,s*.562,s*.793,[.382,.398],[.412,.431],.013,ruby,4)
    }
  }else if(type==='ev6'){
    band(-1,-.716,.716,.562,.594,.008,seal)
    band(-1,-.673,.673,.23,.381,.02,black)
    for(let i=0;i<4;i++)band(-1,-.62,.62,.274+i*.029,.282+i*.029,.026,'#51595f',6)
    band(1,-.724,.724,.179,.362,.016,seal)
    for(const s of [-1,1]){
      const light=(k,x,z,a,b,w,d,color,mat=0)=>band(k,x*s,z*s,[a,b],[a+w,b+w],d,color,mat)
      light(-1,.386,.69,.583,.648,.079,.014,black)
      light(-1,.628,.729,.493,.56,.129,.015,black)
      light(-1,.671,.731,.445,.555,.17,.019,black)
      light(-1,.399,.682,.636,.703,.016,.020,ice,3)
      light(-1,.682,.73,.702,.727,.015,.023,ice,3)
      const wing=(lo,hi,d,color,mat)=>{
        const p=y=>face(-1,s*.717,y,d)
        m.quad(p(lo),side(s,-1,lo,.011),side(s,-1,hi,.011),p(hi),color,mat)
      }
      wing(.631,.721,.018,black,0)
      wing(.700,.715,.024,ice,3)
      light(-1,.622,.691,.510,.686,.018,.024,ice,3)
      light(-1,.622,.689,.511,.517,.012,.025,ice,3)
      for(let i=0;i<3;i++)bezel(-1,(.493+i*.052)*s,.614+i*.012,.033,.03,.022,'#cce6f2',5)
      light(-1,.475,.693,.263,.356,.031,.031,satin,6)
      const arc=[[0,1.010],[.308,1.005],[.502,.989],[.643,.937],[.773,.825],[.854,.77]]
      for(let i=1;i<arc.length;i++){
        const [x,y]=arc[i-1],[xx,yy]=arc[i]
        light(1,x,xx,y-.038,yy-.038,.082,.011,'#351f27')
        light(1,x,xx,y,yy,.025,.018,ruby,4)
        light(1,x,xx,y-.048,yy-.048,.008,.021,satin,6)
      }
      for(let i=0;i<8;i++)light(1,.38+.041*i,.398+.041*i,.773-i*.004,.768-i*.004,.032,.02,'#b5bbba',6)
      light(1,.536,.79,.371,.447,.03,.020,ruby,4)
      for(let i=0;i<4;i++)light(1,.099+i*.123,.135+i*.123,.205,.226,.098,.022,'#373d44')
    }
  }else{
    band(-1,-.641,.641,.597,.729,.008,'#393e42')
    band(-1,-.681,.681,.705,.726,.014,satin,6)
    band(-1,-.552,.552,.192,.475,.009,seal)
    for(let i=0;i<7;i++){
      const y=.248+i*.032
      band(-1,-.521,.521,y,y+.011,.02,'#687073',6)
    }
    band(1,-.625,.625,.759,.904,.012,seal)
    band(1,-.579,.579,.762,.778,.019,satin,6)
    band(1,-.6,.6,.15,.254,.016,'#303539')
    for(const s of [-1,1]){
      const x=s*.538
      bezel(-1,x,.636,.211,.224,.014,black)
      bezel(-1,x,.642,.17,.178,.019,satin,6)
      bezel(-1,x,.651,.147,.138,.024,'#22313b')
      bezel(-1,x,.659,.094,.087,.026,'#d6e8ee',5)
      bezel(-1,x,.55,.176,.019,.023,ice,3)
      bezel(-1,s*.633,.634,.019,.186,.022,ice,3)
      bezel(-1,s*.580,.325,.066,.078,.026,'#b5c1c8',5)
      bezel(1,s*.582,.82,.132,.277,.017,'#481e27')
      bezel(1,s*.62,.829,.028,.233,.024,ruby,4)
      bezel(1,s*.569,.923,.111,.039,.025,ruby,4)
      bezel(1,s*.574,.774,.088,.064,.021,'#9b272b',4)
      bezel(1,s*.545,.32,.101,.038,.015,ruby,4)
    }
  }
}
