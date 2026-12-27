// Procedural mid-engine coupes, front towards -Z. Lengths are metres.
import {tint} from './mesh.js'
import {urusHull,urusCabin,buildUrusDetails} from './urus.js'
const up=[0,1,0],carbon='#202529',black='#111518',liner='#181b1c',glass='#354550'
const red='#eb2936',white='#e4f6fa',chrome='#a2acaf'
const mix=(a,b,t)=>a+(b-a)*t
function section(rows,t){
  let i=1
  while(i<rows.length-1&&rows[i][0]<t)i++
  const a=rows[i-1],b=rows[i],f=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])))
  return a.slice(1).map((v,k)=>mix(v,b[k+1],f))
}
function face(m,p,n,col,mat=0){
  for(let j=1;j<p.length-1;j++){
    const a=p[0],b=p[j],c=p[j+1]
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    if(nx*nx+ny*ny+nz*nz<1e-19)continue
    if(nx*n[0]+ny*n[1]+nz*n[2]<0)m.tri(a,c,b,col,mat)
    else m.tri(a,b,c,col,mat)
  }
}
function ring(x,y,rx,ry,count=16,power=1){
  return Array.from({length:count},(_,i)=>{
    const a=2*Math.PI*i/count,c=Math.cos(a),s=Math.sin(a)
    return [x+rx*Math.sign(c)*Math.abs(c)**power,y+ry*Math.sign(s)*Math.abs(s)**power]
  })
}
// Raised surround, bevel and recessed centre. Origin is the polygon's own centre.
function inset(m,poly,point,n,layers){
  const cx=poly.reduce((a,p)=>a+p[0],0)/poly.length,cy=poly.reduce((a,p)=>a+p[1],0)/poly.length
  // Follow the nose curvature so a long grille or lamp does not sink inside its bumper.
  const perimeter=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length]
    const first=point(a[0],a[1],0),last=point(b[0],b[1],0),mid=point((a[0]+b[0])/2,(a[1]+b[1])/2,0)
    const error=Math.hypot(...mid.map((v,k)=>v-(first[k]+last[k])/2))
    const steps=Math.max(1,Math.min(6,Math.ceil(Math.sqrt(error/.002))))
    for(let k=0;k<steps;k++)perimeter.push([mix(a[0],b[0],k/steps),mix(a[1],b[1],k/steps)])
  }
  let prev
  for(const [scale,depth,col,mat] of layers){
    const next=perimeter.map(([x,y])=>point(mix(cx,x,scale),mix(cy,y,scale),depth))
    if(prev)for(let i=0;i<next.length;i++){const j=(i+1)%next.length;face(m,[prev[i],prev[j],next[j],next[i]],n,col,mat)}
    prev=next
  }
  const [size,d,col,mat]=layers.at(-1),center=point(cx,cy,d)
  const cap=perimeter.map(([x,y])=>point(mix(cx,x,size*.49),mix(cy,y,size*.49),d))
  for(let i=0;i<prev.length;i++){
    const j=(i+1)%prev.length
    const curved=Math.hypot(...cap[i].map((v,k)=>v-mix(center[k],prev[i][k],.49)))>.0018
    const nextCurved=Math.hypot(...cap[j].map((v,k)=>v-mix(center[k],prev[j][k],.49)))>.0018
    if(curved||nextCurved){
      face(m,[prev[i],prev[j],cap[j],cap[i]],n,col,mat)
      face(m,[center,cap[i],cap[j]],n,col,mat)
    }else face(m,[center,prev[i],prev[j]],n,col,mat)
  }
}
function line(m,points,r,col,mat=0){for(let i=1;i<points.length;i++)m.beam(points[i-1],points[i],r,col,mat)}
const vent=[[1,.006,carbon,0],[.94,.018,'#42474b',0],[.79,.010,black,0]]
// Station, half width fraction, central deck height, top of fender.
const hulls={
  urus:urusHull,
  revuelto:[[-1,.85,.446,.518],[-.89,.948,.491,.618],[-.62,1,.596,.774],[-.40,.969,.671,.737],[-.14,.929,.710,.718],[.18,.94,.751,.772],[.50,1,.778,.863],[.70,.99,.781,.842],[.89,.954,.754,.806],[1,.884,.710,.761]],
  sf90:[[-1,.807,.430,.476],[-.93,.895,.479,.553],[-.79,.966,.533,.679],[-.62,1,.579,.753],[-.48,.988,.628,.749],[-.32,.955,.663,.705],[-.07,.934,.691,.687],[.16,.94,.71,.701],[.37,.968,.73,.773],[.57,1,.75,.854],[.68,.994,.755,.866],[.84,.967,.741,.821],[1,.869,.724,.766]],
  aventador:[[-1,.86,.445,.53],[-.83,.967,.506,.641],[-.59,1,.598,.766],[-.38,.973,.642,.727],[-.11,.94,.691,.71],[.17,.944,.729,.724],[.38,.989,.755,.828],[.62,1,.788,.858],[.84,.973,.774,.827],[1,.91,.754,.776]],
  f40:[[-1,.857,.423,.45],[-.94,.918,.467,.511],[-.80,.977,.542,.641],[-.58,1,.611,.724],[-.39,.973,.673,.702],[-.12,.934,.693,.704],[.19,.939,.712,.709],[.39,.98,.743,.785],[.58,1,.758,.837],[.81,.982,.754,.797],[1,.954,.735,.755]]
}
// Each canopy has different windshield rake, roof width/height and sill width.
const cabins={
  urus:urusCabin,
  revuelto:[[-.622,.603,.657,.729],[-.52,.703,.666,.762],[-.403,.825,.647,.788],[-.269,.973,.612,.796],[-.155,1.077,.575,.797],[-.072,1.139,.550,.784],[.010,1.16,.545,.78],[.115,1.16,.541,.775],[.201,1.122,.552,.766],[.30,.991,.581,.747],[.405,.811,.612,.72]],
  sf90:[[-.585,.603,.656,.728],[-.511,.697,.667,.755],[-.397,.842,.646,.781],[-.273,1.007,.600,.786],[-.170,1.12,.552,.78],[-.089,1.175,.537,.774],[0,1.185,.537,.77],[.071,1.186,.545,.764],[.146,1.162,.554,.754],[.22,1.093,.572,.744],[.31,.934,.594,.722],[.391,.754,.623,.69]],
  aventador:[[-.574,.599,.666,.733],[-.463,.715,.648,.771],[-.314,.890,.629,.789],[-.173,1.053,.578,.792],[-.089,1.118,.55,.789],[-.024,1.136,.544,.78],[.169,1.133,.55,.77],[.211,1.10,.554,.758],[.334,.963,.595,.737],[.434,.807,.642,.718]],
  f40:[[-.479,.651,.696,.747],[-.41,.764,.658,.756],[-.241,1.009,.597,.767],[-.145,1.103,.565,.761],[-.079,1.13,.559,.756],[.144,1.125,.57,.744],[.220,1.064,.593,.739],[.329,.948,.622,.729],[.481,.785,.666,.708]]
}
function build(m,color,car,id){
  const {spec,plates}=car,rev=id==='revuelto',svj=id==='aventador',f40=id==='f40',lambo=rev||svj
  const suv=id==='urus'
  const half=spec.length/2-.028,base=suv?.215:.144,arch=spec.radius+.039,hull=hulls[id],cabin=cabins[id]
  const axles=[-spec.axleFront,spec.axleRear]
  const floor=t=>{
    const d=Math.min(...axles.map(a=>Math.abs(t*half-a)))
    return d<=arch+1e-8?spec.radius+Math.sqrt(Math.max(0,arch*arch-d*d)):base
  }
  const width=t=>section(hull,t)[0]*spec.width/2
  const zAt=(t,u)=>t*half-Math.sign(t)*Math.max(0,(Math.abs(t)-.70)/.30)**1.65*
    (t<0?(f40?.149:.292):(f40?.079:.19))*Math.abs(u)**(lambo?2.15:2.8)
  const top=(t,u,d=0)=>{
    const [,center,shoulder]=section(hull,t),crown=Math.max(shoulder,floor(t)+.043),a=Math.abs(u)
    const y=a<.76?mix(center,crown-.010,(a/.76)**2):a<.91?mix(crown-.01,crown,(a-.76)/.15):mix(crown,Math.max(floor(t)+.017,crown-.044),(a-.91)/.09)
    return [u*width(t),y+d,zAt(t,u)]
  }
  const side=(s,t,y,d=0)=>{
    const lo=floor(t),v=Math.min(1,Math.max(0,(y-lo)/(top(t,1)[1]-lo)))
    const cut=1-Math.min(.97,(lo-base)/.20),waist=Math.max(0,1-Math.abs(t-.03)/.58)
    const scallop=(rev?.083:svj?.064:f40?.025:suv?.046:.068)*waist
    const profile=section([[0,.90],[.18,.968],[.39,.988-scallop],[.62,.994-scallop*.55],[.78,1],[1,1]],v)[0]
    const u=mix(1,profile,cut)
    return [s*(width(t)*u+d),y,zAt(t,u)]
  }
  const end=(s,u,y,d=0)=>[u*width(s),y,zAt(s,u)+s*d]
  const stations=new Set(hull.map(r=>r[0]))
  for(const axle of axles)for(let j=0;j<=20;j++){
    const z=axle+arch*Math.cos(Math.PI*j/20)
    stations.add(z/half)
    if(j===0||j===20)stations.add((z+(j===0?.003:-.003))/half)
  }
  const all=[...stations].sort((a,b)=>a-b),xs=[0,.27,.49,.68,.76,.84,.91,.97,1]
  for(const s of [-1,1]){
    for(let i=1;i<all.length;i++){
      const a=all[i-1],b=all[i]
      for(let j=1;j<xs.length;j++){
        const x=s*xs[j-1],y=s*xs[j]
        face(m,[top(a,x),top(a,y),top(b,y),top(b,x)],up,color,1)
      }
      const panel=(t,v)=>side(s,t,mix(floor(t),top(t,1)[1],v))
      for(const [u,v] of [[0,.18],[.18,.39],[.39,.62],[.62,.78],[.78,1]])face(m,[panel(a,u),panel(b,u),panel(b,v),panel(a,v)],[s,0,0],u===0?tint(color,.69):color,1)
    }
    for(const axle of axles){
      const lip=(i,depth)=>{
        const a=Math.PI*i/20,t=(axle+arch*Math.cos(a))/half,p=side(s,t,spec.radius+arch*Math.sin(a))
        return [p[0]-s*depth,p[1],p[2]]
      }
      const innerX=s*(spec.track/2-.18)
      face(m,[[innerX,base,axle-arch],[innerX,spec.radius,axle-arch],[innerX,spec.radius,axle+arch],[innerX,base,axle+arch]],[s,0,0],black)
      for(const dir of [-1,1]){
        const outer=lip(dir>0?0:20,0),inner=lip(dir>0?0:20,.26)
        face(m,[outer,inner,[inner[0],base,inner[2]],[outer[0],base,outer[2]]],[0,0,-dir],liner)
      }
      for(let i=0;i<20;i++){
        const a=lip(i,0),b=lip(i+1,0),c=lip(i+1,.26),d=lip(i,.26)
        face(m,[a,b,c,d],[0,-Math.sin((i+.5)*Math.PI/20),-Math.cos((i+.5)*Math.PI/20)],liner)
        face(m,[[s*(spec.track/2-.18),base,axle],d,c],[s,0,0],black)
      }
    }
    for(const dir of [-1,1])for(let j=1;j<xs.length;j++){
      const a=xs[j-1]*s,b=xs[j]*s
      const p=(u,v)=>Math.abs(u)===1?side(s,dir,mix(base,top(dir,u)[1],v)):end(dir,u,mix(base,top(dir,u)[1],v))
      for(const [lo,hi] of [[0,.18],[.18,.39],[.39,.62],[.62,.78],[.78,1]])face(m,[p(a,lo),p(b,lo),p(b,hi),p(a,hi)],[0,0,dir],lo===0?carbon:color,lo===0?0:1)
    }
  }
  m.box(0,.152,-.01,1.44,.042,spec.length-.61,carbon)
  const roof=(t,u)=>{
    const [h,w]=section(cabin,t),height=h-(lambo?.027:.042)*Math.abs(u)**2
    const f=Math.min(1,Math.max(0,(t-cabin[0][0])/.162))
    return [w*u,mix(Math.max(height,top(t,w*u/width(t))[1]+.005),height,f),t*half]
  }
  const window=(s,t,f)=>{
    const [,w,belt]=section(cabin,t),y=top(t,belt/width(t))[1]+.001
    return [s*(mix(belt,w,f)+.010*Math.sin(f*Math.PI)),mix(y,roof(t,1)[1],f),t*half]
  }
  const glassEnds=suv?[-.404,-.157,.428,.798]:[cabin[0][0]+.022,rev?-.042:svj?-.094:-.142,f40?.167:.153,cabin.at(-1)[0]-.055]
  const doors=suv?[-.366,.009,.055,.414,.449,.680]:[cabin[0][0]+.055,rev?.217:svj?.12:.13,rev?.231:svj?.147:.159,cabin.at(-1)[0]-.060]
  const cg=[...new Set([...cabin.map(r=>r[0]),...glassEnds,...doors])].sort((a,b)=>a-b)
  for(let i=1;i<cg.length;i++)for(const s of [-1,1]){
    const a=cg[i-1],b=cg[i],mid=(a+b)/2
    const pane=mid>glassEnds[0]&&mid<glassEnds[1]||mid>glassEnds[2]&&mid<glassEnds[3]
    for(const [l,r] of [[0,.54],[.54,.84],[.84,.942],[.942,.97],[.97,1]]){
      const glazing=pane&&r<=.942,seal=pane&&l===.942
      const dark=(id==='sf90'||suv)&&!pane&&mid>glassEnds[1]&&mid<glassEnds[2]
      face(m,[roof(a,s*l),roof(a,s*r),roof(b,s*r),roof(b,s*l)],up,glazing?glass:seal?black:dark?carbon:color,glazing?2:seal?0:1)
    }
    const mask=mid>doors[0]&&mid<doors[1]||mid>doors[2]&&mid<doors[3]||mid>doors[4]&&mid<doors[5]
    for(const [l,r] of [[0,.056],[.056,.092],[.092,.58],[.58,.916],[.916,.95],[.95,1]]){
      const glazing=mask&&l>=.092&&r<=.916,seal=mask&&(l===.056||l===.916)
      const pillar=suv&&mid>doors[0]&&mid<doors[5]&&!mask
      face(m,[window(s,a,l),window(s,b,l),window(s,b,r),window(s,a,r)],[s,.4,0],glazing?glass:seal||pillar?black:color,glazing?2:seal||pillar?0:1)
    }
  }
  for(const s of [-1,1]){
    const t=cabin.at(-1)[0]
    face(m,[top(t,0),roof(t,0),roof(t,s),window(s,t,0)],[0,0,1],carbon)
    const first=cabin[0][0]
    for(const [lo,hi] of [[0,.54],[.54,.84],[.84,.942],[.942,.97],[.97,1]]){
      const basePoint=u=>top(first,roof(first,s*u)[0]/width(first))
      face(m,[basePoint(lo),roof(first,s*lo),roof(first,s*hi),basePoint(hi)],[0,0,-1],color,1)
    }
  }
  if(suv){
    buildUrusDetails(m,color,{spec,half,base,arch,axles,side,top,end,floor,face,line,inset,ring})
    plateMounts(m,plates)
    return
  }
  for(const s of [-1,1]){
    const fp=(x,y,d=0)=>end(-1,s*x,y,d),rp=(x,y,d=0)=>end(1,s*x,y,d)
    const sp=(t,y,d=0)=>side(s,t,y,d),deck=(u,t,d=0)=>top(t,s*u,d)
    const front=[0,0,-1],rear=[0,0,1],out=[s,0,0]
    // The rear drum is the middle of the dark intake. An outer gloss lip catches highlights.
    const intake=rev?[[.015,.34],[.207,.574],[.355,.738],[.39,.70],[.311,.414],[.205,.28]]:
      svj?[[.050,.31],[.169,.490],[.304,.683],[.388,.705],[.375,.445],[.219,.299]]:
      f40?[[.056,.471],[.186,.445],[.336,.409],[.321,.509],[.258,.589],[.175,.532]]:
      [[.056,.410],[.143,.523],[.273,.643],[.376,.696],[.415,.674],[.389,.566],[.289,.387],[.174,.329]]
    inset(m,intake,sp,out,[[1,.016,color,1],[.94,.029,tint(color,.78),1],[.81,.020,'#333a3c',0],[.72,.012,black,0]])
    const sill=f40?[[-.373,.228],[-.335,.158],[.337,.159],[.369,.224]]:
      [[-.385,.206],[-.31,.147],[.285,.154],[.383,.354],[.201,.248],[-.242,.226]]
    face(m,sill.map(([t,y])=>sp(t,y,.02)),out,f40?tint(color,.76):carbon,f40?1:0)
    const door=[[-.356,.661],[-.331,.392],[-.281,.271],[-.215,.238],[.071,.257],[.183,.394],[.238,.575],[.238,.698]]
    line(m,door.map(([t,y])=>sp(t,y,.007)),.0055,'#313537')
    line(m,[[.117,.682],[.152,.681],[.171,.689]].map(([t,y])=>sp(t,y,.015)),.0085,tint(color,.53))
    const zMirror=lambo?-.653:-.705
    m.beam([s*.765,.791,zMirror+.083],[s*.948,.849,zMirror],.021,carbon)
    const outline=ring(0,0,1,1,12,.73)
    const mirrorPoint=(station,j)=>[s*(.969+station[1]*outline[j][0]),.861+station[2]*outline[j][1],zMirror+station[0]]
    const stations=[[-.099,.017,.016],[-.068,.088,.042],[-.013,.115,.052],[.055,.102,.045]]
    for(let k=1;k<stations.length;k++)for(let j=0;j<12;j++){
      const n=(j+1)%12,normal=[s*(outline[j][0]+outline[n][0]),outline[j][1]+outline[n][1],-.2]
      face(m,[mirrorPoint(stations[k-1],j),mirrorPoint(stations[k-1],n),mirrorPoint(stations[k],n),mirrorPoint(stations[k],j)],normal,normal[1]<-.45?carbon:color,normal[1]<-.45?0:1)
    }
    inset(m,outline,(x,y,d)=>[s*(.969+.102*x),.861+.045*y,zMirror+.056+d],rear,
      [[1,0,carbon,0],[.89,.002,carbon,0],[.85,.005,'#98a9ae',6]])
    const hoodLine=lambo?[[-.942,.184],[-.841,.292],[-.727,.425],[-.674,.512]]:
      [[-.904,.257],[-.832,.373],[-.729,.459],[-.597,.518],[-.543,.606]]
    line(m,hoodLine.map(([t,u])=>deck(u,t,.008)),.0047,tint(color,.48))
    if(rev){
      const carbonBlade=[[.055,-.995],[.296,-.960],[.568,-.868],[.710,-.836],[.635,-.895],[.295,-.986]]
      face(m,carbonBlade.map(([u,t])=>deck(u,t,.012)),up,tint(color,.72),1)
      const fenderLight=[[.496,-.941],[.620,-.914],[.855,-.846],[.944,-.821],[.924,-.871],[.741,-.922],[.574,-.952]]
      inset(m,fenderLight,deck,up,[[1,.011,carbon,0],[.94,.018,'#343a3d',2],[.82,.020,'#263035',2]])
      for(let i=0;i<3;i++)inset(m,ring(.690+i*.061,-.912+i*.019,.023,.009,8),deck,up,[[1,.026,chrome,6],[.77,.031,'#dce8eb',5]])
      inset(m,[[.39,.373],[.869,.414],[.966,.462],[.920,.513],[.717,.489],[.543,.447]],fp,front,vent)
      const joint=fp(.744,.427,.032)
      line(m,[fp(.419,.392,.034),joint,fp(.928,.492,.03)],.011,white,3)
      line(m,[joint,fp(.851,.266,.034)],.012,white,3)
      for(let i=0;i<3;i++)inset(m,ring(.688+i*.066,.450+i*.009,.022,.012,8),fp,front,
        [[1,.025,black,0],[.81,.031,'#d4e4ed',5]])
      inset(m,[[.240,.160],[.691,.163],[.959,.213],[.977,.445],[.859,.435],[.627,.359]],fp,front,vent)
      for(let i=0;i<3;i++)line(m,[fp(.62+i*.091,.213,.029),fp(.69+i*.074,.281+i*.015,.030)],.006,'#485052')
      const jaw=[[.017,.144],[.558,.146],[.923,.176],[.983,.202],[.974,.237],[.719,.212],[.546,.201],[.018,.193]]
      inset(m,jaw,fp,front,[[1,.022,carbon,0],[.948,.047,'#353a3b',0],[.72,.050,carbon,0]])
      inset(m,[[.014,.16],[.29,.183],[.546,.283],[.365,.305],[.012,.249]],fp,front,vent)
      inset(m,[[.332,.570],[.574,.575],[.971,.649],[.928,.724],[.692,.682],[.502,.623]],rp,rear,[[1,.012,carbon,0],[.91,.020,'#40232b',0]])
      const y=rp(.676,.629,.033)
      line(m,[rp(.364,.594,.032),y,rp(.921,.695,.032)],.015,red,4)
      line(m,[y,rp(.918,.616,.033)],.014,red,4)
      inset(m,ring(.174,.587,.158,.094,6),rp,rear,
        [[1,.019,carbon,0],[.87,.032,chrome,6],[.77,.042,'#4c5255',6],[.64,.026,black,0]])
    }else if(id==='sf90'){
      inset(m,[[.513,.389],[.863,.398],[.969,.445],[.925,.478],[.649,.463],[.529,.436]],fp,front,vent)
      line(m,[fp(.546,.431,.030),fp(.728,.447,.031),fp(.917,.449,.030)],.011,white,3)
      line(m,[fp(.911,.443,.030),fp(.884,.387,.029),fp(.764,.366,.029)],.008,white,3)
      for(let i=0;i<4;i++)inset(m,ring(.589+i*.069,.410,.027,.011,8),fp,front,[[1,.021,carbon,0],[.77,.032,'#d5e1ec',5]])
      inset(m,[[.539,.189],[.739,.202],[.904,.245],[.929,.378],[.769,.363],[.631,.302]],fp,front,vent)
      inset(m,[[.01,.168],[.487,.19],[.591,.257],[.462,.29],[.011,.256]],fp,front,vent)
      inset(m,[[.156,.540],[.358,.556],[.606,.617],[.923,.617],[.976,.678],[.92,.742],[.555,.721],[.277,.672]],
        rp,rear,[[1,.008,carbon,0],[.96,.017,'#25292e',0]])
      for(const x of [.580,.807])inset(m,ring(x,.667+(x-.58)*.065,.102,.050,24,.47),rp,rear,
        [[1,.018,carbon,0],[.94,.023,'#57212a',0],[.85,.032,red,4],[.60,.029,'#ea474c',4],[.46,.023,'#451a25',0]])
      inset(m,ring(.347,.579,.100,.073,24),rp,rear,[[1,.018,carbon,0],[.86,.028,chrome,6],[.74,.043,'#666e70',6],[.62,.024,black,0]])
    }else if(svj){
      for(const [a,b,w] of [[-.883,-.755,.25],[-.850,-.750,.34]]){
        inset(m,[[w,a],[w+.057,a+.011],[w+.146,b+.020],[w+.091,b+.012]],deck,up,
          [[1,.012,color,1],[.90,.024,'#3c4143',0],[.68,.016,black,0]])
      }
      // Inboard teardrop projector, longitudinal cap and the narrow Y below it.
      const cover=[[.42,-.916],[.74,-.857],[.917,-.770],[.929,-.818],[.773,-.904],[.519,-.948]]
      inset(m,cover,deck,up,[[1,.008,black,0],[.93,.012,'#454e52',2],[.85,.016,'#293235',2]])
      inset(m,ring(.746,-.864,.053,.022,12),deck,up,[[1,.020,chrome,6],[.75,.026,'#dde5e7',5]])
      const y=deck(.710,-.882,.031)
      line(m,[deck(.477,-.929,.031),y,deck(.872,-.821,.030)],.011,white,3)
      line(m,[y,deck(.864,-.859,.032)],.009,white,3)
      inset(m,[[.289,.160],[.841,.163],[.977,.246],[.952,.467],[.726,.418],[.478,.302]],fp,front,vent)
      const splitter=[[.056,.142],[.477,.139],[.951,.195],[.975,.244],[.722,.219],[.410,.193],[.02,.181]]
      inset(m,splitter,fp,front,[[1,.012,carbon,0],[.94,.039,'#44494d',0],[.82,.047,carbon,0]])
      inset(m,[[.028,.259],[.338,.288],[.447,.372],[.327,.410],[.027,.359]],fp,front,vent)
      line(m,[fp(.472,.223,.030),fp(.718,.213,.033),fp(.933,.301,.029)],.016,'#454c4f')
      inset(m,[[.327,.599],[.938,.581],[.977,.708],[.926,.739],[.532,.705],[.316,.675]],rp,rear,vent)
      for(const x of [.405,.58,.755]){
        const joint=rp(x+.084,.645,.035)
        line(m,[rp(x,.611,.034),joint,rp(x+.15,.676,.035)],.0095,red,4)
        line(m,[joint,rp(x+.151,.624,.035)],.0095,red,4)
      }
      inset(m,ring(.166,.566,.093,.082,22),rp,rear,[[1,.021,carbon,0],[.88,.039,chrome,6],[.72,.043,'#585f62',6],[.6,.019,black,0]])
    }else{
      // Stowed pop-up lids sit flush on the sloping hood. Fixed lenses remain visible at the tip.
      const cover=[[.460,-.882],[.777,-.873],[.806,-.723],[.477,-.735]]
      inset(m,cover,deck,up,[[1,.008,black,0],[.97,.012,'#303335',0],[.933,.013,color,1]])
      inset(m,[[.461,.268],[.925,.276],[.942,.400],[.483,.39]],fp,front,
        [[1,.011,carbon,0],[.946,.022,'#677075',6],[.865,.021,'#a9b8bb',5]])
      inset(m,[[.831,.292],[.893,.296],[.900,.373],[.836,.368]],fp,front,[[1,.032,black,0],[.83,.039,'#d58a32',0]])
      for(const x of [.57,.722])inset(m,ring(x,.333,.073,.046,14),fp,front,[[1,.023,chrome,6],[.78,.028,'#dce4e6',5]])
      inset(m,[[.018,.155],[.591,.166],[.688,.215],[.535,.242],[.018,.223]],fp,front,vent)
      inset(m,[[.022,.359],[.924,.366],[.963,.401],[.951,.672],[.032,.667]],rp,rear,
        [[1,.012,black,0],[.977,.020,'#3a3f40',0],[.947,.015,'#171b1d',0]])
      for(let row=0;row<4;row++)for(let col=0;col<16;col++){
        const x=.056+col*.053+row%2*.018,y=.406+row*.055
        face(m,ring(x,y,.018,.014,6).map(([u,h])=>rp(u,h,.023)),rear,'#303638')
      }
      for(const [x,c] of [[.601,red],[.808,'#de3741']])inset(m,ring(x,.538,.103,.095,24),rp,rear,
        [[1,.024,black,0],[.90,.034,'#612427',0],[.76,.044,c,4],[.36,.045,'#ad3235',4]])
      line(m,[sp(-.34,.410,.009),sp(-.12,.409,.011),sp(.081,.408,.011)],.008,black)
      // Three vertical exits cut through the rear quarter behind the wheel.
      for(let i=0;i<3;i++){
        const t=.820+i*.043
        inset(m,[[t,.408],[t+.018,.421],[t+.026,.651],[t+.008,.633]],sp,out,vent)
      }
      inset(m,[[.540,-.654],[.601,-.646],[.568,-.563],[.539,-.527],[.508,-.545]],deck,up,vent)
    }
    if(!f40){
      // Thin vertical strakes leave an air gap below each side of the extractor.
      inset(m,[[.018,.182],[.374,.155],[.822,.185],[.921,.275],[.819,.397],[.597,.425],[.365,.331],[.015,.286]],rp,rear,vent)
      for(const x of [.319,.534,.756]){
        const a=rp(x,.150,.037),b=rp(x,.329,.038),c=rp(x,.269,-.179),d=rp(x,.165,-.212)
        face(m,[a,b,c,d],out,'#3a3e41')
        line(m,[a,b],.009,carbon)
      }
      const bridge=rev?[[.162,.54,1.116],[.305,.575,.996],[.492,.606,.895],[.697,.67,.843]]:
        svj?[[.185,.55,1.106],[.334,.585,.972],[.51,.681,.858],[.718,.75,.831]]:
        [[.134,.552,1.149],[.248,.561,1.069],[.353,.615,.963],[.486,.708,.880],[.614,.772,.844]]
      for(let k=1;k<bridge.length;k++){
        const point=(b,j)=>{
          const flare=Math.max(0,Math.min(1,(b[0]-.17)/.32))*(rev?.15:svj?.10:.13)
          return [s*(b[1]+[0,.042+flare*.3,.086+flare,.068+flare,-.008][j]),b[2]+[0,.006,-.019,-.049-flare*.24,-.035][j],b[0]*half]
        }
        for(let j=0;j<4;j++)face(m,[point(bridge[k-1],j),point(bridge[k],j),point(bridge[k],j+1),point(bridge[k-1],j+1)],j===3?[-s,0,0]:j<2?up:out,j===3?carbon:color,j===3?0:1)
      }
    }
    if(svj||f40){
      const endPlate=f40?[[.748,.757],[.949,.736],[.966,1.021],[.940,1.054],[.817,1.061],[.780,1.028]]:
        [[.805,.913],[.831,.900],[.942,.928],[.943,1.042],[.863,1.041],[.819,1.004]]
      const plane=(t,y,x)=>[s*x,y,t*half]
      const outer=endPlate.map(([t,y])=>plane(t,y,f40?.916:.947)),inner=endPlate.map(([t,y])=>plane(t,y,f40?.873:.922))
      const wingColor=f40?color:carbon,mat=f40?1:0
      face(m,outer,out,wingColor,mat);face(m,inner,[-s,0,0],wingColor,mat)
      for(let j=0;j<outer.length;j++){
        const k=(j+1)%outer.length,dy=outer[k][1]-outer[j][1],dz=outer[k][2]-outer[j][2]
        face(m,[outer[j],inner[j],inner[k],outer[k]],[0,-dz,dy],wingColor,mat)
      }
      const wingSection=(u,j)=>{
        const twist=svj?Math.abs(u-.42)*.088:0
        const h=f40?1.045:.969+.059*u*u,z=(f40?.866:.847)*half+twist
        return [s*u*(f40?.90:.935),h+[0,.014,.027,.019,-.011][j],z+[-.159,-.072,.127,.145,-.064][j]]
      }
      for(const [a,b] of [[0,.32],[.32,.72],[.72,1]])for(let j=0;j<5;j++){
        const k=(j+1)%5
        face(m,[wingSection(a,j),wingSection(b,j),wingSection(b,k),wingSection(a,k)],j<=1?up:j===2?[0,0,1]:[0,-1,0],wingColor,mat)
      }
      if(svj){
        const support=[[.73,.808],[.83,.811],[.917,.953],[.804,.971],[.746,.902]]
        face(m,support.map(([t,y])=>plane(t,y,.292)),out,carbon)
        face(m,support.map(([t,y])=>plane(t,y,.266)),[-s,0,0],carbon)
        line(m,[plane(.73,.81,.279),plane(.806,.967,.279)],.014,carbon)
        for(let j=0;j<2;j++){
          const t=-.78+j*.075
          face(m,[[.77,t],[.875,t-.002],[.91,t+.021],[.80,t+.036]].map(([u,z])=>deck(u,z,.014)),up,carbon)
        }
      }
    }else{
      const wing=[[.015,.842],[.579,.824],[.854,.823],[.900,.872],[.613,.947],[.015,.956]]
      inset(m,wing,deck,up,[[1,.016,carbon,0],[.97,.033,color,1]])
    }
  }
  // Engine bay, glazing and cooling louvers have independent relief.
  const deck=(u,t,d)=>top(t,u,d)
  const bay=rev?[[-.34,.36],[.34,.36],[.45,.50],[.45,.71],[.272,.836],[-.272,.836],[-.45,.71],[-.45,.50]]:
    [[-.331,.367],[.331,.367],[.479,.546],[.451,.726],[.331,.809],[-.331,.809],[-.451,.726],[-.479,.546]]
  inset(m,bay,deck,up,[[1,.013,carbon,0],[.964,.025,'#444b4e',0],[.90,.018,rev?carbon:glass,rev?0:2]])
  for(const s of [-1,1]){
    const bankPoint=(u,t,d)=>top(t,s*u,d)
    const bank=[[.047,.478],[.161,.444],[.274,.503],[.274,.712],[.179,.742],[.07,.690]]
    inset(m,bank,bankPoint,up,[[1,.032,black,0],[.83,.054,lambo?'#737a7c':'#833137',lambo?6:0]])
    for(let i=0;i<(lambo?6:4);i++){
      const t=.493+i*(lambo?.034:.050)
      line(m,[bankPoint(.102,t,.060),bankPoint(.176,t+.013,.065),bankPoint(.228,t+.012,.058)],.008,lambo?'#b4b9b6':'#ad7a73',6)
    }
    for(let i=0;i<5;i++){
      const t=.463+i*.047
      face(m,[[.619,t],[.648,t+.018],[.793,t+.034],[.784,t+.015]].map(([u,z])=>bankPoint(u,z,.014)),up,carbon)
    }
    if(rev){
      line(m,[bankPoint(.334,.407,.055),bankPoint(.039,.541,.082)],.016,'#818785',6)
      line(m,[bankPoint(.316,.710,.055),bankPoint(.036,.631,.078)],.015,'#808684',6)
    }
    if(f40||svj){
      for(let i=0;i<(f40?9:5);i++){
        const t=(f40?.45:.465)+i*(f40?.040:.067),w=(f40?.362:.411)-Math.abs(.59-t)*.40
        const p=(u,z,d)=>bankPoint(u,z,d)
        const edge=f40?.024:.041
        face(m,[p(0,t,.084),p(w,t+.009,.077),p(w,t+edge,.065),p(0,t+edge,.073)],up,f40?'#424a50':carbon)
        line(m,[p(0,t,.084),p(w,t+.009,.077)],f40?.005:.008,f40?'#81888b':'#50565a',f40?6:0)
      }
    }
  }
  if(f40){
    for(const x of [-.118,0,.118])inset(m,ring(x,.243,x===0?.047:.055,x===0?.045:.052,20),
      (u,y,d)=>end(1,u,y,d),[0,0,1],[[1,.025,black,0],[.86,.041,chrome,6],[.67,.044,black,0]])
  }else line(m,[end(1,-.17,.701,.015),end(1,.17,.701,.015)],.008,red,4)
  plateMounts(m,plates)
}

function plateMounts(m,plates){
  for(const [y,z] of [[plates[0],plates[1]],[plates[2],plates[3]]]){
    const d=Math.sign(z)
    m.box(0,y,z-d*.015,.551,.137,.023,'#35383a')
    m.box(0,y,z-d*.002,.520,.110,.004,'#eeede6')
  }
}

function exotic(id,name,make,year,spec,frontY,rearY,tuning,mass,hood){
  const plates=[frontY,-spec.length/2,rearY,spec.length/2]
  const description={name,make,year,spec,plates,tuning,mass,hood}
  return {...description,build:(mesh,color)=>build(mesh,color,description,id)}
}

export const italianExotics={
  urus:exotic('urus','우루스 퍼포만테','람보르기니','2022 · V8 트윈 터보',
    {length:5.137,width:2.026,height:1.618,axleFront:1.536,axleRear:1.470,track:1.704,radius:.399},
    .498,.545,[68,9.45,1.04],2210,1.61),
  revuelto:exotic('revuelto','레부엘토','람보르기니','2023 · V12 HPEV',
    {length:4.947,width:2.033,height:1.16,axleFront:1.402,axleRear:1.377,track:1.71,radius:.350},
    .308,.411,[79,12.4,1.16],1845,1.09),
  sf90:exotic('sf90','SF90 스트라달레','페라리','2019 · V8 PHEV',
    {length:4.710,width:1.972,height:1.186,axleFront:1.285,axleRear:1.365,track:1.666,radius:.345},
    .325,.438,[77,12.1,1.20],1680,1.10),
  aventador:exotic('aventador','아벤타도르 SVJ','람보르기니','2018 · V12',
    {length:4.943,width:2.098,height:1.136,axleFront:1.374,axleRear:1.326,track:1.710,radius:.351},
    .303,.412,[78,11.8,1.15],1670,1.09),
  f40:exotic('f40','F40','페라리','1987 · V8 트윈 터보',
    {length:4.358,width:1.970,height:1.124,axleFront:1.229,axleRear:1.221,track:1.605,radius:.322},
    .298,.458,[71,10.0,1.03],1220,1.08)
}
