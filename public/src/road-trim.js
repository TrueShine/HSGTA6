// Body-mounted trim, in metres. The parent shell supplies the curved bumper
// and door surfaces so the factory fittings follow each stamped panel.
import {face} from './british-grand.js'
import {tint} from './mesh.js'
import {mix} from './math.js'

const black='#22292d',rubber='#303638',satin='#849197',chrome='#bdc3c3'
const housing='#353d42',smoke='#51292c',brake='#c42f36',amber='#c27b37'
const tau=2*Math.PI

// Lateral width is a fraction of this half of the bumper. Depth is a real
// offset from the curved end cap, including its corner radius in plan.
function band(m,p,rows,color,material=0,depth=.012){
  for(let i=1;i<rows.length;i++){
    const [a,al,ah]=rows[i-1],[b,bl,bh]=rows[i]
    m.quad(p(a,al,depth),p(b,bl,depth),p(b,bh,depth),p(a,ah,depth),color,material)
  }
}
function lens(m,p,cx,cy,rx,ry,near){
  const sides=near?12:6,rad=(a,r,depth)=>p(cx+rx*r*Math.cos(a),cy+ry*r*Math.sin(a),depth)
  // A conical chromed reflector surrounds a smaller curved optic. Most of the
  // lens stays dark in daylight, so only the filament and light guide emit.
  for(let i=0;i<sides;i++){
    const a=i*tau/sides,b=(i+1)*tau/sides
    if(!near){
      m.tri(p(cx,cy,.046),rad(a,.78,.037),rad(b,.78,.037),i<3?'#b9c9ce':'#e9ede0',5)
      continue
    }
    m.quad(rad(a,1,.034),rad(b,1,.034),rad(b,.83,.040),rad(a,.83,.040),satin,6)
    m.quad(rad(a,.83,.040),rad(b,.83,.040),rad(b,.51,.032),rad(a,.51,.032),i<sides/2?'#83929a':'#c4cacf',6)
    m.quad(rad(a,.51,.032),rad(b,.51,.032),rad(b,.35,.043),rad(a,.35,.043),'#566a77',2)
    m.tri(p(cx,cy,.047),rad(a,.35,.043),rad(b,.35,.043),i<sides/2?'#eff3e9':'#bdcddb',5)
  }
}
function grille(m,p,rows,blades,near,vertical=false){
  band(m,p,rows,'#1d252a',0,.016)
  const top=rows.map(([x,,y])=>[x,y-.005,y+.0025])
  const bottom=rows.map(([x,y])=>[x,y-.003,y+.003])
  band(m,p,top,satin,6,.022)
  band(m,p,bottom,'#536066',6,.021)
  const yAt=(x,k)=>{
    for(let i=1;i<rows.length;i++)if(x<=rows[i][0]){
      const a=rows[i-1],b=rows[i];return mix(a[k],b[k],(x-a[0])/(b[0]-a[0]))
    }
    return rows.at(-1)[k]
  }
  if(vertical){
    const end=rows.at(-1)[0],n=near?blades:Math.ceil(blades*.54)
    for(let j=0;j<n;j++){
      const x=(j+.5)*end/n,w=.0065
      const y0=yAt(x,1)+.010,y1=yAt(x,2)-.009
      m.quad(p(x-w,y0,.020),p(x+w,y0,.023),p(x+w+.012,y1,.023),p(x-w+.012,y1,.019),'#75818a',6)
    }
  }else for(let j=1;j<=(near?blades:2);j++){
    const t=j/(1+(near?blades:2)),slat=rows.map(([x,lo,hi])=>[x,mix(lo,hi,t)-.002,mix(lo,hi,t)+.006])
    band(m,p,slat,j===blades?satin:'#546268',6,.0235)
  }
}
function carFront(m,p,compact,suv,near){
  const lamp=compact?[[.47,.587,.670],[.52,.563,.716],[.72,.578,.747],[.90,.608,.727],[.96,.646,.695]]:
    suv?[[.390,.594,.652],[.481,.555,.688],[.704,.569,.711],[.898,.613,.722],[.951,.650,.695]]:
    [[.380,.612,.652],[.467,.589,.680],[.65,.600,.705],[.855,.625,.723],[.960,.652,.715]]
  band(m,p,lamp,'#58636a',6,.017)
  const inset=lamp.map(([x,lo,hi])=>[x,lo+.004,hi-.004])
  band(m,p,inset,housing,2,.025)
  const guide=lamp.map(([x,lo,hi])=>[x,hi-.018,hi-.008])
  band(m,p,guide,suv?'#c9e0e1':'#e6eae2',3,.039)
  if(compact){
    lens(m,p,.652,.649,.087,.048,near)
    lens(m,p,.826,.662,.054,.028,near)
  }else if(suv){
    lens(m,p,.525,.613,.067,.037,near)
    lens(m,p,.715,.642,.095,.038,near)
  }else{
    lens(m,p,.555,.636,.074,.027,near)
    lens(m,p,.758,.651,.087,.036,near)
  }
  if(near)band(m,p,[[.887,.651,.658],[.925,.664,.679],[.944,.671,.680]],amber,6,.041)
  if(compact){
    grille(m,p,[[0,.357,.486],[.31,.356,.483],[.56,.383,.465],[.669,.412,.454]],3,near)
    band(m,p,[[.018,.620,.636],[.28,.624,.643],[.452,.639,.651]],black,0,.013)
    band(m,p,[[.025,.633,.637],[.288,.636,.641],[.450,.647,.651]],chrome,6,.019)
  }else if(suv){
    grille(m,p,[[0,.548,.682],[.232,.548,.682],[.367,.573,.669],[.408,.613,.658]],5,near)
    grille(m,p,[[0,.319,.396],[.40,.322,.397],[.61,.345,.387]],3,near)
    band(m,p,[[.690,.367,.472],[.799,.363,.478],[.915,.398,.464]],'#353e41',0,.017)
    band(m,p,[[.745,.390,.414],[.824,.396,.427],[.886,.411,.429]],'#c5c9c2',6,.023)
    band(m,p,[[0,.262,.283],[.53,.265,.286],[.75,.303,.317]],'#91989a',6,.017)
  }else{
    grille(m,p,[[0,.566,.649],[.183,.568,.652],[.326,.578,.651],[.386,.604,.647]],9,near,true)
    grille(m,p,[[0,.294,.416],[.343,.301,.421],[.556,.333,.408],[.631,.366,.397]],3,near)
    band(m,p,[[.665,.358,.421],[.819,.341,.459],[.911,.378,.469]],black,0,.015)
    band(m,p,[[.696,.362,.369],[.809,.351,.361],[.895,.391,.406]],satin,6,.021)
  }
}
function carRear(m,p,compact,suv,near,paint){
  const lamp=compact?[[.583,.674,.739],[.654,.636,.822],[.810,.651,.846],[.950,.727,.828]]:
    suv?[[.517,.717,.783],[.652,.690,.811],[.812,.693,.826],[.965,.726,.818]]:
    [[.34,.713,.742],[.471,.681,.769],[.705,.685,.792],[.894,.709,.805],[.970,.738,.800]]
  band(m,p,lamp,'#543f40',6,.018)
  band(m,p,lamp.map(([x,lo,hi])=>[x,lo+.006,hi-.006]),smoke,2,.024)
  const tube=lamp.map(([x,lo,hi])=>[x,hi-.028,hi-.015])
  band(m,p,tube,brake,4,.032)
  if(compact){
    band(m,p,[[.657,.665,.686],[.726,.660,.670],[.830,.670,.682],[.904,.702,.715]],brake,4,.032)
    band(m,p,[[.642,.671,.740],[.669,.667,.738]],'#9c3534',4,.031)
  }else if(suv){
    for(const x of [.595,.750,.887]){
      const y= x>.87?.715:.703
      band(m,p,[[x,y,y+.079],[x+.021,y+.003,y+.084],[x+.032,y+.008,y+.084]],brake,4,.032)
    }
  }else{
    band(m,p,[[.459,.706,.716],[.653,.707,.718],[.811,.725,.736],[.908,.748,.756]],'#9f2d34',4,.035)
  }
  if(near){
    band(m,p,[[.689,.710,.721],[.764,.714,.728],[.816,.722,.732]],'#adaa9c',6,.0335)
    for(let i=0;i<4;i++){
      const x=.737+.031*i,y=.745+i*.003
      band(m,p,[[x,y,y+.011],[x+.006,y+.002,y+.012]],'#9a5d47',1,.034)
    }
  }
  const skirt=suv?[[0,.248,.349],[.46,.252,.354],[.79,.279,.376],[.963,.320,.398]]:
    [[0,.258,.302],[.46,.256,.307],[.80,.274,.333],[.958,.307,.342]]
  band(m,p,skirt,'#383e40',0,.014)
  if(suv)band(m,p,[[0,.251,.280],[.446,.259,.288],[.655,.281,.298]],satin,6,.022)
  band(m,p,[[.707,.338,.352],[.849,.358,.377],[.912,.381,.395]],'#914448',1,.021)
  band(m,p,[[0,.676,.683],[.260,.675,.682],[compact?.55:suv?.50:.37,.702,.708]],'#788288',6,.015)
  // Opposed pressed flanges surround the plate recess. The plate's face is
  // separately placed at 29 mm, proud of the stamped sheet and bulb housings.
  if(near){
    band(m,p,[[0,.618,.627],[.295,.618,.627],[.400,.608,.615],[.463,.587,.593]],tint(paint,.69),1,.012)
    band(m,p,[[0,.461,.466],[.287,.460,.465],[.382,.470,.476],[.463,.508,.511]],tint(paint,1.12),1,.013)
    band(m,p,[[.184,.606,.612],[.255,.606,.612]],'#b5b6a5',6,.018)
    const shut=suv?[[0,.408],[.50,.410],[.662,.444],[.737,.520],[.834,.661]]:
      compact?[[0,.421],[.473,.424],[.662,.464],[.746,.535],[.831,.637]]:
      [[0,.445],[.428,.448],[.548,.479],[.626,.539],[.677,.667]]
    for(let i=1;i<shut.length;i++){
      const [x,y]=shut[i-1],[xx,yy]=shut[i]
      m.quad(p(x,y,.010),p(xx,yy,.010),p(xx-.003,yy+.003,.010),p(x-.003,y+.003,.010),tint(paint,.56),1)
    }
  }
}

export function addRoadEnds(m,body,at,detail){
  for(const side of [-1,1]){
    const front=body.section(-body.half).width,rear=body.section(body.half).width
    carFront(m,(f,y,d)=>at(side*front*f,y,-1,d),body.compact,body.suv,detail)
    carRear(m,(f,y,d)=>at(side*rear*f,y,1,d),body.compact,body.suv,detail,body.color)
  }
}

// A cast folding foot, rounded painted cap and bevel around its convex return glass.
function wingMirror(m,s,x,y,z,w,h,length,paint,detail,tall=false){
  const foot=[s*(x-w*2.43),y-h*.95,z-length*.77],hinge=[s*(x-w*.83),y-h*.70,z-length*.48]
  m.beam(foot,hinge,h*.245,black)
  m.beam(hinge,[s*(x-w*.50),y-h*.60,z-length*.32],h*.26,rubber)
  const facets=detail?12:6
  const shell=(t,rx,ry,cz=0)=>{
    const exp=tall?.64:.88
    const pow=n=>Math.sign(n)*Math.abs(n)**exp
    return Array.from({length:facets},(_,i)=>{
      const a=tau*i/facets,u=pow(Math.cos(a)),v=pow(Math.sin(a))
      return [s*(x+(u*rx-.16*(1-t))*w),y+(v*ry-u*(tall?.04:.12))*h+cz,
        z+(t-1)*length+t*u*rx*w*.17+v*ry*h*.08]
    })
  }
  if(!detail){
    const nose=shell(0,.34,.36),rim=shell(.64,1,1),edge=shell(1,.88,.88),center=[s*x,y,z+length*.025]
    for(let i=0;i<facets;i++){
      const j=(i+1)%facets,n=Math.sin(tau*(i+.5)/facets),dir=[s*Math.cos(tau*(i+.5)/facets),n,0]
      face(m,[nose[i],nose[j],rim[j],rim[i]],dir,tall?black:paint,tall?0:1)
      face(m,[rim[i],rim[j],edge[j],edge[i]],dir,n<0||tall?black:paint,n<0||tall?0:1)
      face(m,[edge[i],edge[j],center],[0,0,1],'#768b95',2)
    }
    return
  }
  const rings=[shell(0,.23,.26),shell(.28,.85,.88),shell(.64,1,1),shell(1,.94,.94)]
  for(let j=0;j<3;j++)for(let i=0;i<facets;i++){
    const k=(i+1)%facets,a=tau*(i+.5)/facets
    const shade=Math.sin(a)<-.40
    face(m,[rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]],[s*Math.cos(a),Math.sin(a),j===0?-1:0],
      shade||tall?black:paint,shade||tall?0:1)
  }
  const outer=rings[3],gasket=shell(.995,.855,.82),glass=shell(.990,.810,.78),center=shell(1.019,.47,.45)
  const rear=[s*x,y,z+.002],nose=[s*(x-w*.16),y,z-length-.001]
  for(let i=0;i<facets;i++){
    const k=(i+1)%facets
    face(m,[nose,rings[0][i],rings[0][k]],[0,0,-1],tall?black:paint,tall?0:1)
    face(m,[outer[i],outer[k],gasket[k],gasket[i]],[0,0,1],black)
    face(m,[gasket[i],gasket[k],glass[k],glass[i]],[0,0,1],'#586167',6)
    face(m,[glass[i],glass[k],center[k],center[i]],[0,0,1],'#768b95',2)
    face(m,[center[i],center[k],rear],[0,0,1],'#768b95',2)
  }
  if(detail&&!tall){
    const outer=(t,scale,yy)=>[s*(x+scale*w),y+yy*h,z+(t-1)*length+w*.125*t]
    m.quad(outer(.10,.49,-.12),outer(.29,.84,-.21),outer(.29,.84,-.12),outer(.10,.49,-.085),'#bac4c3',6)
    m.quad(outer(.29,.84,-.21),outer(.67,1.012,-.21),outer(.67,1.012,-.12),outer(.29,.84,-.12),'#c5cfcb',6)
  }
}
function seam(m,at,path,color,thick,mat=0){
  for(let i=1;i<path.length;i++){
    const [z,y]=path[i-1],[zz,yy]=path[i],dz=zz-z,dy=yy-y,n=Math.hypot(dz,dy)
    if(n<1e-6)continue
    const u=-dy/n*thick*.5,v=dz/n*thick
    m.quad(at(z-u,y-v,.005),at(zz-u,yy-v,.005),at(zz+u,yy+v,.005),at(z+u,y+v,.005),color,mat)
  }
}
export function addRoadDoors(m,b,s,at,detail){
  const {half,halfWidth,suv,compact,color}=b
  const mid=compact?.085:suv?.087:.074,rear=compact?.668:suv?.556:.500,front=compact?-.48:suv?-.48:-.437
  const height=t=>b.section(t*half).shoulder
  const lo=suv?.357:.295
  const cut=0x33383a
  const top=height(mid)-.016
  seam(m,at,[[front+.014,height(front)-.010],[front-.005,height(front)-.133],[front+.026,lo+.151],[front+.065,lo],
    [mid-.059,lo-.006],[mid-.026,lo+.034],[mid-.006,top-.19],[mid,top]],cut,.004)
  const doorTail=Math.min(rear-.214,(b.spec.axleRear-b.spec.radius-.093)/half)
  seam(m,at,[[mid-.059,lo-.006],[doorTail,lo+.008],[doorTail+.051,lo+.084],
    [rear-.104,height(rear)-.233],[rear-.044,height(rear)-.115],[rear,height(rear)-.024]],cut,.004)
  for(const t of [mid-.072,rear-.117]){
    const y=height(t)-.080,w=compact?.033:.037
    const ring=(u,v,d)=>at(t+w*u,y+v*.030,d)
    const mouth=[[-1,-.4],[-.8,-.76],[.58,-.81],[1,-.31],[.80,.38],[-.61,.45]].map(([u,v])=>ring(u,v,.0068))
    face(m,mouth,[s,0,0],'#42484a')
    const handle=[[-.93,-.12],[-.71,.22],[.66,.30],[.95,.13],[.74,-.24],[-.72,-.35]]
    const lip=handle.map(([u,v])=>ring(u,v,.017)),base=handle.map(([u,v])=>ring(u,v,.007))
    face(m,lip,[s,0,0],suv||compact?tint(color,1.125):chrome,suv||compact?1:6)
    if(detail)for(let i=0;i<6;i++){
      const j=(i+1)%6;m.quad(base[i],base[j],lip[j],lip[i],tint(color,.78),1)
    }
  }
  if(detail){
    const crease=[[-.71,.134,.000],[-.43,.115,.008],[.045,.104,.010],[.424,.102,.008],[.734,.091,.003],[.846,.077,.000]]
    for(let i=1;i<crease.length;i++){
      const [a,ay,ao]=crease[i-1],[c,cy,co]=crease[i],ya=height(a)-ay,yc=height(c)-cy
      const p=at(a,ya,.008+ao),q=at(c,yc,.008+co)
      face(m,[at(a,ya+.010,.006),at(c,yc+.010,.006),q,p],[s,.3,0],tint(color,1.045),1)
      face(m,[p,q,at(c,yc-.011,.006),at(a,ya-.011,.006)],[s,-.3,0],tint(color,.92),1)
    }
    const z=compact?.736:.763,y=height(z)-.090
    if(s===-1)seam(m,at,[[z-.049,y+.029],[z-.045,y+.064],[z+.011,y+.068],[z+.023,y+.047],[z+.020,y-.024],
      [z+.003,y-.032],[z-.040,y-.030],[z-.049,y-.011],[z-.049,y+.029]],'#53595a',.0024)
    // Sill trim follows the doors and finishes clear of the tyre recess.
    const ends=[[-.37,lo-.042],[-.276,lo-.053],[.273,lo-.049],[.366,lo-.025]]
    for(let i=1;i<ends.length;i++){
      const [a,ay]=ends[i-1],[c,cy]=ends[i]
      m.quad(at(a,ay,.008),at(c,cy,.008),at(c,cy+.012,.008),at(a,ay+.012,.008),suv?'#849091':tint(color,.79),suv?6:1)
    }
  }
  const y=suv?1.195:compact?1.061:1.059,z=-(compact?.416:suv?.421:.386)*half
  wingMirror(m,s,halfWidth+.022,y,z,compact?.081:suv?.11:.102,compact?.050:suv?.065:.053,
    compact?.14:suv?.206:.178,color,detail)
}
export function addGlassHardware(m,b,roof,sideWindow,detail){
  // Each wiper lies along its own windscreen at the leading edge of the daylight opening.
  const base=b.suv?-.588:b.compact?-.631:-.516
  for(const s of [-1,1]){
    const p=(t,f,h)=>roof(base+t,s*f,h)
    m.beam(p(.034,.35,.005),p(.073,.59,.008),.005,'#3c4447')
    m.beam(p(.050,.447,.009),p(.101,.838,.011),.0065,'#292f31')
    if(detail)m.beam(p(.061,.527,.015),p(.085,.720,.015),.0024,'#737c7d')
    if(!detail)continue
    const end=b.suv?.73:b.compact?.76:.47,start=b.suv?-.52:b.compact?-.52:-.448
    const cuts=[start,-.24,.09,.27,end]
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],c=cuts[i],rise=t=>t>.33?(t-.33)*.34:.015
      const p=(z,y)=>sideWindow(z,rise(z)+y,s,.013)
      m.quad(p(a,0),p(c,0),p(c,.014),p(a,.014),b.compact?'#515a60':satin,b.compact?0:6)
    }
  }
}

export function truckCabSide(m,s,color,detail){
  const at=(z,y,d)=>[s*(Math.min(.829,.836-Math.max(0,y-.94)*.067)+d),y,z]
  const door=[[-2.050,1.118],[-2.075,.934],[-2.043,.699],[-1.982,.567],
    [-1.710,.570],[-1.67,.609],[-1.57,.687],[-1.43,.762],[-1.28,.788],
    [-1.14,.754],[-1.019,.697],[-.907,.601],[-.865,.489],[-.721,.486],
    [-.666,.537],[-.659,.967],[-.682,1.152]]
  seam(m,at,door,'#333a40',.0041)
  m.box(s*.835,1.063,-.883,.024,.048,.138,'#374146')
  m.box(s*.846,1.066,-.882,.021,.014,.113,'#6b7980',6)
  m.box(s*.805,.467,-.734,.128,.044,.200,'#4e5a60')
  if(detail)for(let j=0;j<5;j++)m.box(s*.829,.490,-.811+j*.030,.100,.004,.010,'#8b9392',6)
  wingMirror(m,s,.964,1.371,-1.85,.080,.099,.139,color,detail,true)
  const p=(u,z,h=0)=>[s*u,1.250+(.035*(1-u/.81))+(z+2.16)*2.03+h,z]
  m.beam(p(.229,-2.151,.008),p(.46,-2.120,.010),.006,rubber)
  m.beam(p(.32,-2.141,.012),p(.692,-2.095,.015),.0075,black)
}
export function truckFascia(m,s,detail){
  const p=(f,y,d=.01)=>[s*f*.831,y,-2.233+.032*f**3-d]
  band(m,p,[[0,.423,.638],[.52,.419,.639],[.84,.440,.657],[1,.472,.634]],'#555e64',0,.015)
  band(m,p,[[0,.428,.460],[.55,.429,.456],[.88,.448,.479],[.985,.476,.487]],black,0,.019)
  grille(m,p,[[0,.702,.868],[.291,.714,.872],[.419,.754,.850]],4,detail)
  band(m,p,[[.462,.774,.889],[.494,.745,.922],[.714,.751,.948],[.867,.778,.930],[.924,.824,.899]],satin,6,.018)
  band(m,p,[[.476,.779,.882],[.507,.753,.916],[.713,.758,.938],[.854,.787,.921],[.911,.831,.892]],housing,2,.023)
  lens(m,p,.615,.843,.091,.067,detail)
  lens(m,p,.785,.857,.067,.045,detail)
  band(m,p,[[.506,.901,.910],[.715,.921,.931],[.85,.904,.913]],'#d2dad5',6,.039)
  band(m,p,[[.865,.828,.895],[.898,.835,.899],[.919,.849,.884]],amber,6,.039)
  band(m,p,[[.654,.518,.555],[.777,.510,.554],[.887,.532,.566]],'#333b3f',0,.021)
  band(m,p,[[.701,.524,.541],[.787,.528,.546]],'#bcc1b6',6,.027)
}
export function truckBedSide(m,s,color,detail){
  const edge=tint(color,1.12),shadow=tint(color,.76),inner=tint(color,.86)
  const stations=[[-.536,.83],[-.491,1],[2.296,1],[2.352,.83]]
  const rows=[[.796,.805],[.811,.853],[.840,.854],[.855,.847],
    [.898,.847],[.908,.829],[.938,.829],[.954,.847],[1.023,.847],
    [1.039,.829],[1.073,.829],[1.087,.847],[1.178,.847],[1.194,.855],[1.220,.854],[1.231,.812]]
  const out=(z,p,k)=>[s*(.813+(p[1]-.813)*k),p[0],z]
  const sections=detail?stations:[stations[1],stations[2]]
  for(let j=1;j<sections.length;j++){
    const [a,ka]=sections[j-1],[b,kb]=sections[j]
    const dark=(j)=>j===5||j===9?shadow:j===12||j===7?edge:color
    for(let i=1;i<rows.length;i++)face(m,[out(a,rows[i-1],ka),out(b,rows[i-1],kb),out(b,rows[i],kb),out(a,rows[i],ka)],
      [s,i===5||i===9?-.8:0,0],dark(i),1)
    m.quad([s*.811,.805,a],[s*.811,1.229,a],[s*.811,1.229,b],[s*.811,.805,b],inner,1)
  }
  for(const z of [-.527,2.33])m.box(s*.83,1.014,z,.044,.422,.034,edge,1)
  for(const z of detail?[-.40,.54,1.49,2.24]:[-.40,2.24]){
    // Fold-down side gates use short barrel hinges on paired steel ears.
    m.box(s*.854,.809,z,.022,.048,.123,'#60676a',6)
    m.beam([s*.863,.813,z-.070],[s*.863,.813,z+.070],.0095,'#a6a7a1',6)
    if(detail){
      for(const dz of [-.047,.047])m.box(s*.853,.846,z+dz,.016,.080,.023,edge,1)
      m.box(s*.858,1.173,z,.018,.095,.028,'#727d7e',6)
    }
  }
  if(detail)for(const z of [-.457,2.203]){
    m.box(s*.864,1.080,z,.021,.097,.082,'#5c6262',6)
    m.beam([s*.878,1.038,z-.016],[s*.880,1.120,z+.018],.010,satin,6)
    m.box(s*.848,.745,z,.019,.043,.093,black)
    m.box(s*.859,.746,z,.005,.031,.077,'#ca8a43',6)
  }
  if(detail)for(const z of [-.28,.57,1.47,2.20])m.box(s*.45,.695,z,.683,.057,.06,'#41484a')
  // Visible under the bed from a low side view: frame rail, tank straps and footsteps.
  m.box(s*.46,.531,.75,.074,.145,3.11,'#343b3d')
  if(s<0){
    m.box(s*.638,.483,.092,.234,.276,.710,'#424a4a')
    if(detail)for(const z of [-.113,.293])m.box(s*.638,.482,z,.239,.279,.035,'#697270',6)
  }else{
    m.box(s*.642,.487,.023,.254,.235,.49,'#42484c')
    m.box(s*.652,.613,.023,.261,.024,.52,'#646d72',6)
  }
  m.box(s*.711,.414,1.743,.206,.256,.028,'#343a3b')
  if(detail)for(let i=0;i<3;i++)m.box(s*.703,.339+i*.026,1.760,.158,.006,.004,'#51595a')
  const back=(f,y,d)=>[s*(.46+f*.33),y,2.347+d]
  band(m,back,[[0,.564,.650],[.064,.547,.665],[.916,.547,.664],[1,.561,.650]],black,0,.005)
  /** @type {[number,number,string,number][]} */
  const lights=[[.069,.254,'#a8aaa7',6],[.272,.691,'#b7463d',4],[.709,.920,'#bc773d',6]]
  for(const [a,b,c,mat] of lights){
    band(m,back,[[a,.569,.647],[b,.569,.647]],c,mat,.009)
    if(detail)for(let j=0;j<4;j++){
      const x=mix(a,b,(j+.5)/4)
      band(m,back,[[x,.573,.644],[x+.006,.573,.644]],'#7c5c52',1,.010)
    }
  }
}
export function truckBedFrame(m,color,detail){
  const paint=tint(color,.82),z=-.419
  for(const s of [-1,1])m.beam([s*.757,1.219,z],[s*.757,1.827,z],.024,paint,1)
  m.beam([-.757,1.832,z],[.757,1.832,z],.025,paint,1)
  for(const x of detail?[-.48,-.235,0,.235,.48]:[-.42,0,.42])m.beam([x,1.245,z],[x,1.808,z],.0125,paint,1)
  m.beam([-.744,1.514,z],[.744,1.514,z],.0115,paint,1)
  if(detail)for(const s of [-1,1]){
    const a=s*.541,az=2.334
    m.box(a,1.009,az+.027,.054,.378,.026,tint(color,1.11),1)
    m.box(s*.742,.872,az+.033,.122,.038,.035,'#6f7574',6)
    m.beam([s*.635,.913,az+.037],[s*.739,.917,az+.037],.012,satin,6)
  }
  if(detail){
    m.box(0,.44,1.889,.639,.093,.49,'#434b4c')
    m.box(0,.395,1.889,.365,.040,.32,'#636e70',6)
  }
}
