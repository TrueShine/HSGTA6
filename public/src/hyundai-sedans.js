// Korean-market sedans. Positions are in metres, with the front towards -Z.
import {tint} from './mesh.js'

const lerp=(a,b,t)=>a+(b-a)*t
const clamp=t=>Math.max(0,Math.min(1,t))
const black='#14191d', chrome='#b9c2c6', lens='#39474c', drl='#e4f7f8', red='#e13236'
const front=[0,0,-1], rear=[0,0,1], up=[0,1,0]

function surface(mesh,points,outward,color,mat=0){
  const a=points[0],b=points[1],c=points.at(-1)
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2]
  const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
  if((uy*vz-uz*vy)*outward[0]+(uz*vx-ux*vz)*outward[1]+(ux*vy-uy*vx)*outward[2]<0)points.reverse()
  if(points.length===4)mesh.quad(points[0],points[1],points[2],points[3],color,mat)
  else for(let i=1;i<points.length-1;i++)mesh.tri(points[0],points[i],points[i+1],color,mat)
}
function sample(rows,t){
  let i=1
  while(i<rows.length-1&&rows[i][0]<t)i++
  const a=rows[i-1],b=rows[i],f=clamp((t-a[0])/(b[0]-a[0]))
  return a.slice(1).map((v,k)=>lerp(v,b[k+1],f))
}

// Each body has its own nose, deck height, shoulder, glasshouse and pillar stations.
// Shell rows are [station / half length, width / half width, shoulder Y, hood/deck Y].
// Cabin rows are [station / half length, height, roof half width, belt half width].
const avanteShape={
  shell:[[-1,.942,.684,.716],[-.91,.985,.745,.770],[-.69,1,.817,.808],[-.47,.988,.857,.875],
    [-.19,.979,.891,.907],[.15,.976,.918,.930],[.43,.991,.947,.954],[.69,1,.992,1.004],
    [.88,.984,.978,1.004],[1,.933,.892,.925]],
  cabin:[[-.505,.899,.802,.817],[-.458,.974,.774,.825],[-.250,1.291,.682,.834],[-.150,1.381,.641,.835],
    [-.026,1.419,.626,.832],[.195,1.412,.633,.826],[.356,1.380,.653,.811],[.513,1.305,.674,.806],
    [.66,1.186,.704,.800],[.786,1.012,.785,.792]],
  wind:[-.484,-.166,.321,.754],sideWindows:[[-.444,.026],[.065,.408],[.44,.619]],
  corners:[.207,.225],hip:.89,arch:.054,mirror:-.323,handle:[-.029,.376],doors:[-.386,.050,.562],
  kind:'avante'
}
const sonataShape={
  shell:[[-1,.929,.733,.747],[-.90,.975,.788,.793],[-.72,.994,.855,.818],[-.56,1,.905,.863],
    [-.385,.993,.930,.926],[-.16,.978,.918,.932],[.14,.975,.927,.953],
    [.43,.982,.974,.984],[.64,1,1.049,1.045],[.86,.978,1.037,1.056],[1,.909,.935,1.006]],
  cabin:[[-.449,.936,.810,.833],[-.40,1.035,.766,.847],[-.229,1.306,.675,.852],[-.104,1.409,.633,.848],
    [.039,1.445,.620,.841],[.231,1.430,.633,.832],[.385,1.386,.654,.826],[.573,1.292,.691,.817],
    [.712,1.171,.720,.803],[.827,1.065,.771,.786]],
  wind:[-.429,-.136,.315,.807],sideWindows:[[-.393,.074],[.115,.453],[.481,.702]],
  corners:[.238,.231],hip:.84,arch:.055,mirror:-.302,handle:[.036,.440],doors:[-.351,.1,.615],
  kind:'sonata'
}
const grandeurShape={
  shell:[[-1,.955,.788,.820],[-.923,.983,.845,.873],[-.733,.996,.896,.926],[-.49,.991,.947,.959],
    [-.273,.987,.978,.981],[.068,.989,.996,1.001],[.342,.994,1.010,1.027],
    [.605,1,1.043,1.050],[.826,.992,1.046,1.052],[1,.955,.987,1.016]],
  cabin:[[-.466,.965,.814,.842],[-.411,1.063,.773,.849],[-.247,1.321,.689,.852],[-.133,1.418,.656,.857],
    [-.023,1.454,.645,.859],[.279,1.46,.647,.858],[.415,1.443,.659,.853],[.556,1.406,.683,.838],
    [.653,1.326,.705,.827],[.735,1.207,.733,.815],[.820,1.064,.780,.797]],
  wind:[-.449,-.143,.436,.801],sideWindows:[[-.395,.063],[.094,.443],[.481,.596]],
  corners:[.214,.216],hip:.82,arch:.060,mirror:-.319,handle:[.016,.395],doors:[-.364,.083,.534],
  kind:'grandeur'
}

function carModel(mesh,shape,spec,color,plates){
  const half=spec.length/2-.027,halfWidth=spec.width/2
  const axles=[-spec.axleFront,spec.axleRear],well=spec.radius+shape.arch
  const faceZ=(dir,fraction)=>dir*(half-shape.corners[dir<0?0:1]*Math.abs(fraction)**2.7)
  const frontBumper=[[.18,.122],[.29,.055],[.43,.009],[.52,0],[.62,.018],[.72,.045],[.84,.071]]
  const rearBumper=[[.18,.138],[.29,.083],[.39,.025],[.49,0],[.57,.006],[.65,.050],[.77,.071],[.89,.062],[1.08,.091]]
  const bumper=dir=>dir<0?frontBumper:rearBumper
  const setback=(dir,y)=>sample(bumper(dir),y)[0]
  const wrapZ=(z,fraction,y)=>{
    const dir=Math.sign(z),weight=clamp((Math.abs(z/half)-.71)/.29)**1.65
    return z-dir*weight*(shape.corners[z<0?0:1]*Math.abs(fraction)**2.7+setback(dir,y))
  }
  const lower=.206
  function cross(z,side){
    const [w,lip,top]=sample(shape.shell,z/half)
    const gap=Math.min(...axles.map(a=>Math.abs(z-a)))
    const foot=gap<=well+.000001?spec.radius+Math.sqrt(Math.max(0,well*well-gap*gap)):lower
    const t=clamp((foot-lower)/.27)
    const hip=lerp(lip*.725,lip*.88,shape.hip)
    const ring=[[.887+.094*t,foot],[.968+.022*t,Math.max(foot+.013,.39)],
      [.990,Math.max(foot+.023,hip-.092)],[1,Math.max(foot+.032,hip)],
      [.991,Math.max(foot+.040,lip-.034)],[.935,lip],[.762,lerp(lip,top,.68)+.011],[.475,top+.010],[0,top]]
    return ring.map(([f,h])=>[side*f*w*halfWidth,h,wrapZ(z,f,h)])
  }
  // Project panel gaps and character lines onto the same skin as the wheel openings.
  function flank(t,h,side,offset){
    const row=cross(t*half,side)
    let i=1
    while(i<5&&row[i][1]<h)i++
    const a=row[i-1],b=row[i],f=clamp((h-a[1])/Math.max(.001,b[1]-a[1]))
    return [lerp(a[0],b[0],f)+side*offset,h,lerp(a[2],b[2],f)]
  }
  const grid=new Set(shape.shell.map(s=>s[0]*half))
  for(const axle of axles)for(let j=0;j<=16;j++){
    const z=axle+Math.cos(j*Math.PI/16)*well
    grid.add(z)
    if(j===0||j===16)grid.add(z+(j===0?.003:-.003))
  }
  const stations=[...grid].sort((a,b)=>a-b)
  for(const side of [-1,1]){
    let old=cross(stations[0],side)
    for(const z of stations.slice(1)){
      const next=cross(z,side)
      for(let j=0;j<next.length-1;j++){
        const panelColor=j===0?tint(color,.64):j===1?tint(color,.91):color
        surface(mesh,[old[j],next[j],next[j+1],old[j+1]],[side,j>=5?1:0,0],panelColor,1)
      }
      old=next
    }
    for(const axle of axles){
      const hoop=(angle,lateral)=>{
        const z=axle+well*Math.cos(angle)
        const edge=cross(z,side)[0]
        return [edge[0]-side*lateral,spec.radius+well*Math.sin(angle),edge[2]]
      }
      for(let j=0;j<16;j++){
        const a=Math.PI*j/16,b=Math.PI*(j+1)/16
        const innerA=hoop(a,.21),innerB=hoop(b,.21)
        surface(mesh,[hoop(a,.002),hoop(b,.002),innerB,innerA],
          [0,-Math.sin((a+b)/2),-Math.cos((a+b)/2)],'#191c1e')
        surface(mesh,[[side*(halfWidth-.21),lower,axle],innerA,innerB],[side,0,0],'#141719')
      }
    }
  }
  // Curvature and seam lines continue over both end faces. The plate plinth is planar.
  mesh.box(0,lower+.016,-.02,halfWidth*1.66,.052,spec.length-.83,'#292d2d')
  function end(dir,f,y,depth=0){
    const [w]=sample(shape.shell,dir)
    return [f*w*halfWidth,y,faceZ(dir,f)+dir*(depth-setback(dir,y))]
  }
  for(const dir of [-1,1]){
    for(const side of [-1,1]){
      const ring=cross(dir*half,side)
      const heights=[...new Set([...ring.slice(0,5).map(p=>p[1]),...bumper(dir).map(row=>row[0]).filter(y=>y>lower&&y<ring[4][1])])].sort((a,b)=>a-b)
      const stations=[0,.475,.762,.887,.95]
      const outerEdge=y=>{
        let j=1
        while(j<4&&ring[j][1]<y)j++
        const t=clamp((y-ring[j-1][1])/(ring[j][1]-ring[j-1][1]))
        return ring[j-1].map((v,k)=>lerp(v,ring[j][k],t))
      }
      for(let j=1;j<heights.length;j++){
        const lo=heights[j-1],hi=heights[j]
        for(let k=1;k<stations.length;k++){
          const a=stations[k-1],b=stations[k]
          const f=(x,y)=>{
            const edge=outerEdge(y)
            return x===.95?edge:end(dir,x*edge[0]/(.95*halfWidth*sample(shape.shell,dir)[0]),y)
          }
          surface(mesh,[f(a,lo),f(b,lo),f(b,hi),f(a,hi)],[0,0,dir],color,1)
        }
      }
      // Meet the end of the hood/deck with an edge that follows the actual transverse crown.
      for(let i=4;i<8;i++){
        const a=ring[i],b=ring[i+1],y=heights.at(-1)
        const fa=a[0]/ring[3][0],fb=b[0]/ring[3][0]
        const lowerB=end(dir,side*fb,y)
        if(i===4)surface(mesh,[a,lowerB,b],[0,.15,dir],color,1)
        else surface(mesh,[end(dir,side*fa,y),lowerB,b,a],[0,.15,dir],color,1)
      }
    }
  }

  // Layered glasshouse uses separate top and side skins so painted pillars cast distinct highlights.
  function canopy(t,x,raise=0){
    const [height,rw]=sample(shape.cabin,t)
    return [rw*x,height-.036*x*x+raise,half*t]
  }
  function window(t,f,side,offset=0){
    const [height,rw,bw]=sample(shape.cabin,t)
    const [,lip,deck]=sample(shape.shell,t)
    const belt=lerp(lip,deck,.30)-.008
    return [side*(lerp(bw,rw,f)+offset),lerp(belt,height-.036,f),half*t]
  }
  const [f0,f1,r0,r1]=shape.wind
  const glassBreaks=shape.sideWindows.flatMap(([a,b])=>[a,b])
  const stops=extra=>[...new Set([...shape.cabin.map(r=>r[0]),...extra])].sort((a,b)=>a-b)
  const sideStops=stops(glassBreaks),roofStops=stops(shape.wind)
  for(const side of [-1,1]){
    for(let i=1;i<sideStops.length;i++){
      const a=sideStops[i-1],b=sideStops[i],mid=(a+b)/2
      const out=[side,0,0],pane=shape.sideWindows.find(([lo,hi])=>mid>=lo&&mid<=hi)
      const pillar=mid>glassBreaks[0]&&mid<glassBreaks.at(-1)
      const wrap=[0,.075,.935,1]
      for(let j=0;j<wrap.length-1;j++){
        const f=wrap[j],g=wrap[j+1],isGlass=!!pane&&j===1
        const isBright=(j===0&&pillar&&shape.kind!=='avante')
        const finish=isGlass?'#2f3c43':isBright?chrome:pillar?black:color
        surface(mesh,[window(a,f,side),window(b,f,side),window(b,g,side),window(a,g,side)],
          out,finish,isGlass?2:isBright?6:pillar?0:1)
      }
    }
    for(let i=1;i<roofStops.length;i++){
      const a=roofStops[i-1],b=roofStops[i],mid=(a+b)/2
      const wind=(mid>=f0&&mid<=f1)||(mid>=r0&&mid<=r1)
      const xBands=wind?[0,.39,.78,.868,.912,1]:[0,.53,1]
      for(let j=1;j<xBands.length;j++){
        const x=side*xBands[j-1],u=side*xBands[j]
        const isGlass=wind&&j<=3
        const seal=wind&&j===4
        surface(mesh,[canopy(a,x),canopy(b,x),canopy(b,u),canopy(a,u)],up,
          isGlass?'#33444d':seal?black:color,isGlass?2:seal?0:1)
      }
    }
    // Trace panel gaps in short spans so they follow all the curvature of the doors.
    function sideLine(path,width,finish){
      for(let j=1;j<path.length;j++){
        const [a,h]=path[j-1],[b,k]=path[j]
        const d=Math.hypot((b-a)*half,k-h)
        const dt=(k-h)/d*width/half,dy=-(b-a)*half/d*width
        const steps=Math.max(1,Math.ceil(d/.14))
        for(let n=0;n<steps;n++){
          const point=(f,edge)=>flank(lerp(a,b,f)+dt*edge,lerp(h,k,f)+dy*edge,side,.012)
          surface(mesh,[point(n/steps,-1),point((n+1)/steps,-1),point((n+1)/steps,1),point(n/steps,1)],[side,0,0],finish)
        }
      }
    }
    const [first,middle,last]=shape.doors,hem=lower+.070
    const gap='#32383a'
    for(const t of [first,middle,last]){
      const [,lip]=sample(shape.shell,t)
      if(t===last){
        sideLine([[t,lip-.006],[t-.024,lip-.12],[t-.072,.605],[t-.114,.413],[t-.162,hem]],.005,gap)
      }else{
        sideLine([[t,lip-.006],[t+.006,lip-.17],[t+.017,hem+.047],[t+.030,hem]],.005,gap)
      }
    }
    sideLine([[first+.030,hem],[middle+.030,hem],[last-.162,hem]],.0045,gap)
    if(side<0){
      const t=shape.kind==='grandeur'?.718:.701
      const [,lip]=sample(shape.shell,t),h=lip-.085
      sideLine([[t-.036,h+.023],[t-.032,h+.052],[t+.028,h+.052],[t+.038,h+.033],
        [t+.038,h-.060],[t+.025,h-.077],[t-.029,h-.077],[t-.036,h-.059],[t-.036,h+.023]],.0045,gap)
    }
    for(const t of shape.handle){
      const [,lip]=sample(shape.shell,t)
      const [x,y,z]=flank(t,lip-.070,side,.018),flush=shape.kind==='grandeur'
      const outline=[[-.089,0],[-.070,-.023],[.055,-.024],[.084,-.008],[.081,.012],[.058,.023],[-.057,.022]]
      const grip=(ds,dh,offset)=>[x+side*offset,y+dh,z+ds]
      surface(mesh,outline.map(([u,v])=>grip(u,v,0)),[side,0,0],'#353b3d')
      surface(mesh,outline.map(([u,v])=>grip(u*.91,v*.65+.005,flush?.006:.017)),[side,0,0],flush?chrome:tint(color,1.12),flush?6:1)
    }
    // A tapered nose, a full curved upper cap and a dark bezel around the rear-facing mirror.
    const [x,y,z]=window(shape.mirror,.115,side)
    mesh.beam([x,y,z],[x+side*.104,y+.024,z+.035],.021,black)
    const mx=x+side*.162,my=y+.069,mz=z+.014
    const mirrorRing=(rx,ry,d)=>Array.from({length:8},(_,i)=>{
      const a=i*Math.PI/4,u=Math.cos(a),v=Math.sin(a)
      return [mx+side*rx*u,my+ry*v+.008*u,mz+d+.024*u]
    })
    const nose=mirrorRing(.045,.024,-.089),rim=mirrorRing(.112,.064,.005),back=mirrorRing(.104,.052,.065)
    for(let j=0;j<8;j++){
      const k=(j+1)%8,angle=(j+.5)*Math.PI/4,out=[side*Math.cos(angle),Math.sin(angle),0]
      surface(mesh,[nose[j],nose[k],rim[k],rim[j]],out, j>=4?black:color,j>=4?0:1)
      surface(mesh,[rim[j],rim[k],back[k],back[j]],out, j>=4?black:color,j>=4?0:1)
    }
    surface(mesh,nose,front,color,1)
    surface(mesh,back,rear,black)
    surface(mesh,mirrorRing(.085,.039,.070),rear,'#77909a',6)
    const stripe=[[.14,-.005],[-.82,.001],[-.70,.011],[.15,.004]]
    surface(mesh,stripe.map(([u,h])=>[mx+side*.069*u,my+h,mz-.085+u*.016]),front,drl,3)
    if(shape.kind==='avante'){
      // The large triangular pressings converge below the front door handle.
      const node=[.051,.503]
      for(const tip of [[-.421,.802],[.454,.917],[.374,.260]]){
        const [t,y]=tip,[u,v]=node
        const center=flank(u,v,side,.015)
        surface(mesh,[flank(t,y,side,.008),flank(u-.012,v-.055,side,.008),center],[side,0,0],tint(color,.86),1)
        surface(mesh,[flank(t,y,side,.008),center,flank(u+.012,v+.027,side,.008)],[side,0,0],tint(color,1.04),1)
      }
    }
    if(shape.kind==='grandeur'){
      const [a,b]=shape.sideWindows.at(-1)
      const strip=(t,f,u,g)=>mesh.beam(window(t,f,side,.006),window(u,g,side,.006),.009,chrome,6)
      strip(a,.07,a,.94);strip(b,.07,b,.94)
      strip(a,.94,b,.94);strip(a,.07,b,.07)
    }
    // Trace the actual folded corner from the rear facet onto the quarter panel.
    const [edgeX,low,high]=shape.kind==='avante'?[.957,.855,.875]:shape.kind==='sonata'?[.912,.891,.915]:[.98,.930,.947]
    const nearSide=(t,lo,hi)=>[flank(t,lo,side,.010),flank(t,hi,side,.010)]
    const rearLens=[end(1,side*edgeX,low,.023),end(1,side*edgeX,high,.023)]
    const lift=shape.kind==='grandeur'?.006:shape.kind==='avante'?.038:.044
    const corner=[rearLens,nearSide(.996,low,high),nearSide(.963,low+lift*.35,high+lift*.35),
      nearSide(.927,low+lift*.74,high+lift*.74),nearSide(.885,low+lift+.003,high+lift-.003)]
    for(let i=1;i<corner.length;i++){
      const [a,b]=corner[i-1],[c,d]=corner[i]
      surface(mesh,[a,c,d,b],[side,0,.4],red,4)
    }
  }
  // Raised centre stop lamp, rear defroster wires and a blade antenna.
  for(let i=0;i<6;i++){
    const t=lerp(r0,r1,.22+i*.110)
    for(const [a,b] of [[-.75,-.34],[-.34,0],[0,.34],[.34,.75]]){
      surface(mesh,[canopy(t,a,.002),canopy(t,b,.002),canopy(t+.0012,b,.002),canopy(t+.0012,a,.002)],up,'#3e484c')
    }
  }
  surface(mesh,[canopy(r0+.010,-.195,.003),canopy(r0+.010,.195,.003),canopy(r0+.026,.195,.003),canopy(r0+.026,-.195,.003)],up,'#a82e28',4)
  const stem=canopy(r0-.05,0,.002),tip=[stem[0],stem[1]+.052,stem[2]+.067],endFin=canopy(r0+.003,0,.003)
  for(const side of [-1,1])surface(mesh,[stem,[side*.026,stem[1],tip[2]],endFin,tip],[side,1,0],color,1)

  function fascia(dir,coords,depth,c,mat=0){
    surface(mesh,coords.map(([x,y])=>end(dir,x,y,depth)),dir<0?front:rear,c,mat)
  }
  // Subdivision follows the plan-view crown of the actual bumper, especially at its ends.
  function band(dir,sections,depth,c,mat=0){
    for(let i=1;i<sections.length;i++){
      const [a,lo,hi]=sections[i-1],[b,nlo,nhi]=sections[i]
      const height=Math.max(hi-lo,nhi-nlo)
      if(height<.12){
        fascia(dir,[[a,lo],[b,nlo],[b,nhi],[a,hi]],depth,c,mat)
      }else{
        // Span each bend of the bumper; an unsegmented tall decal cuts through its convex face.
        const rows=[Math.min(lo,nlo),...bumper(dir).map(r=>r[0]).filter(y=>y>Math.min(lo,nlo)&&y<Math.max(hi,nhi)),Math.max(hi,nhi)]
        for(let j=1;j<rows.length;j++){
          const fit=(y,min,max)=>Math.max(min,Math.min(max,y))
          const y=rows[j-1],z=rows[j]
          const p=fit(y,lo,hi),q=fit(y,nlo,nhi),r=fit(z,nlo,nhi),s=fit(z,lo,hi)
          const points=[[a,p],[b,q]]
          if(r>q)points.push([b,r])
          if(s>p)points.push([a,s])
          if(points.length>=3)fascia(dir,points,depth,c,mat)
        }
      }
    }
  }
  const mirrorSections=(rows,side)=>rows.map(([x,lo,hi])=>[side*x,lo,hi])
  const symmetric=(dir,rows,depth,c,mat=0)=>{
    for(const side of [-1,1])band(dir,mirrorSections(rows,side),depth,c,mat)
  }
  // Rear deck shut line drops down either side of the boot and turns across its bottom edge.
  const pocket=shape.kind==='avante'?.652:shape.kind==='sonata'?.681:.700
  symmetric(1,[[0,pocket-.013,pocket-.004],[.40,pocket-.013,pocket-.004],[.69,pocket-.005,pocket+.004],
    [.737,pocket+.011,pocket+.026],[.825,.808,.836]],.016,'#41484a')
  symmetric(1,[[0,pocket-.004,pocket+.004],[.40,pocket-.004,pocket+.004],[.69,pocket+.004,pocket+.013]],.014,tint(color,1.08),1)
  // A sculpted shoulder in the bumper shelters the plate, with a short shadow under the brow.
  symmetric(1,[[0,plates[2]+.076,plates[2]+.091],[.35,plates[2]+.076,plates[2]+.091],
    [.42,plates[2]+.064,plates[2]+.080],[.535,plates[2]+.019,plates[2]+.031]],.018,tint(color,.69),1)
  symmetric(1,[[.534,plates[2]+.018,plates[2]+.030],[.80,.488,.502],[.965,.467,.484]],.013,tint(color,.87),1)
  for(const side of [-1,1]){
    const hood=(t,f)=>{
      const row=cross(half*t,side),idx=f<.762?6:5
      const u=idx===6?(.762-f)/(.762-.475):(.935-f)/(.935-.762)
      return row[idx].map((value,k)=>lerp(value,row[idx+1][k],u)+(k===1?.004:0))
    }
    const crease=[[-.982,.79],[-.90,.79],[-.74,.835],[-.59,.882],[-.46,.91]]
    for(let i=1;i<crease.length;i++){
      const [t,f]=crease[i-1],[u,g]=crease[i]
      surface(mesh,[hood(t,f-.005),hood(u,g-.005),hood(u,g+.005),hood(t,f+.005)],up,tint(color,.51),1)
    }
    const foot=canopy(f0+.006,side*.14,.006),hinge=canopy(f0+.025,side*.43,.012)
    mesh.beam(foot,hinge,.006,'#272d30')
    mesh.beam(canopy(f0+.032,side*.105,.013),canopy(f0+.018,side*.755,.013),.007,'#252b2e')
  }
  if(shape.kind==='avante')avanteEnds(fascia,symmetric)
  if(shape.kind==='sonata')sonataEnds(fascia,symmetric)
  if(shape.kind==='grandeur')grandeurEnds(fascia,symmetric)
  for(const [dir,y,z] of [[-1,plates[0],plates[1]],[1,plates[2],plates[3]]]){
    mesh.box(0,y,z-dir*.015,.548,.132,.018,'#252b2e')
    mesh.box(0,y,z-dir*.0015,.520,.110,.003,'#eeede6')
  }
}

function avanteEnds(fascia,bands){
  // Split nose with a silver bridge between the separate swept headlamp units.
  bands(-1,[[0,.591,.685],[.35,.588,.683],[.52,.568,.671],[.67,.576,.644],[.86,.61,.640]],.008,black)
  bands(-1,[[0,.673,.684],[.35,.673,.684],[.49,.664,.677]],.013,chrome,6)
  bands(-1,[[0,.254,.493],[.34,.252,.489],[.62,.263,.487],[.82,.299,.535],[.92,.330,.557]],.008,black)
  for(let row=0;row<3;row++)for(let i=-10;i<=10;i++){
    const x=i*.070+(row%2)*.027,y=.284+row*.059+Math.abs(x)**3*.055
    fascia(-1,[[x-.032,y],[x+.014,y+.036],[x+.033,y+.036],[x-.003,y+.002]],.018,'#44494a')
  }
  bands(-1,[[.49,.642,.701],[.68,.607,.714],[.85,.604,.706],[.96,.648,.677]],.012,lens)
  bands(-1,[[.495,.679,.695],[.67,.695,.711],[.83,.685,.702],[.96,.657,.675]],.022,drl,3)
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const x=.637+i*.071
    fascia(-1,[[s*x,.638],[s*(x+.047),.634],[s*(x+.054),.659],[s*(x+.005),.666]],.020,'#c3d5d9',5)
  }
  bands(-1,[[0,.236,.25],[.4,.234,.249],[.7,.256,.271],[.89,.306,.318]],.013,'#636b6c',6)
  bands(1,[[0,.793,.856],[.45,.788,.861],[.71,.779,.890],[.94,.727,.885]],.011,'#47262b')
  bands(1,[[0,.821,.840],[.45,.821,.840],[.68,.831,.851],[.90,.865,.885],[.957,.855,.875]],.021,red,4)
  bands(1,[[.70,.816,.835],[.81,.756,.786],[.91,.709,.749],[.96,.747,.776]],.021,red,4)
  bands(1,[[0,.230,.319],[.39,.23,.313],[.69,.264,.365],[.90,.301,.407]],.013,'#282c2e')
  bands(1,[[.71,.365,.379],[.85,.390,.410],[.93,.410,.428]],.019,'#af3537',4)
}
function sonataEnds(fascia,bands){
  // Low fastback nose with an uninterrupted DRL above the recessed four-projector clusters.
  bands(-1,[[0,.689,.732],[.40,.687,.731],[.70,.681,.720],[.92,.671,.702],[.975,.663,.692]],.009,lens)
  bands(-1,[[0,.705,.725],[.40,.704,.724],[.70,.696,.715],[.92,.678,.698],[.975,.671,.689]],.018,drl,3)
  bands(-1,[[0,.260,.562],[.36,.258,.561],[.67,.271,.567],[.83,.312,.585],[.95,.384,.582]],.009,black)
  for(let row=0;row<5;row++){
    const y=.290+row*.047,edge=.67+row*.027
    bands(-1,[[0,y,y+.013],[.31,y,y+.013],[.58,y+.002,y+.015],[edge,y+.018,y+.031]],.017,'#50575a',6)
  }
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const x=.10+i*.121
      fascia(-1,[[s*x,.281],[s*(x+.018),.279],[s*(x+.092),.550],[s*(x+.063),.552]],.019,'#30383b')
    }
    for(let i=0;i<4;i++){
      const x=.697+i*.056,y=.568+i*.006
      fascia(-1,[[s*x,y],[s*(x+.039),y+.004],[s*(x+.042),y+.050],[s*(x+.006),y+.047]],.021,'#d0dce1',5)
    }
  }
  bands(-1,[[.68,.552,.637],[.80,.553,.649],[.93,.580,.653]],.012,'#21282b')
  bands(-1,[[.62,.285,.296],[.78,.309,.321],[.93,.368,.386]],.021,chrome,6)
  bands(1,[[0,.970,.991],[.35,.973,.994],[.67,.948,.972],[.88,.908,.937]],.013,'#26292c')
  bands(1,[[0,.818,.891],[.42,.818,.894],[.73,.817,.905],[.92,.761,.926]],.011,'#49272b')
  bands(1,[[0,.850,.874],[.42,.850,.874],[.72,.853,.878],[.915,.856,.883]],.021,red,4)
  bands(1,[[.855,.735,.908],[.885,.706,.927],[.912,.723,.916]],.022,red,4)
  bands(1,[[.57,.802,.814],[.71,.807,.822]],.019,'#bec9ca',6)
  bands(1,[[0,.229,.308],[.40,.230,.323],[.67,.257,.357],[.92,.303,.397]],.010,black)
  bands(1,[[.65,.339,.351],[.80,.355,.372],[.91,.372,.388]],.020,'#ac3235',4)
}
function grandeurEnds(fascia,bands){
  // Tall chrome-edged parametric grille. The subdued facets sit below a single horizon lamp.
  bands(-1,[[0,.256,.688],[.35,.256,.687],[.61,.261,.679],[.82,.286,.655],[.939,.337,.633]],.009,black)
  for(let row=0;row<6;row++)for(let j=-10;j<=10;j++){
    const x=.080*j+.040*(row%2),y=.286+.063*row
    if(Math.abs(x)>.76&&row===0)continue
    const s=.033
    fascia(-1,[[x-s,y+.021],[x,y+.045],[x+s,y+.021]],.018,(row+j)%3===0?'#878e90':'#626a6b',6)
    fascia(-1,[[x-s,y+.018],[x+s,y+.018],[x,y-.011]],.015,'#373e40')
  }
  bands(-1,[[.695,.419,.637],[.77,.418,.647],[.89,.463,.644]],.020,'#21282a')
  for(let row=0;row<3;row++)bands(-1,[[.715,.447+row*.067,.477+row*.067],
    [.775,.448+row*.067,.480+row*.067],[.86,.473+row*.055,.495+row*.055]],.025,'#c3d1d3',5)
  bands(-1,[[0,.758,.796],[.38,.757,.794],[.70,.752,.787],[.92,.741,.779],[.975,.741,.775]],.010,'#4b5154')
  bands(-1,[[0,.767,.787],[.38,.766,.786],[.70,.761,.780],[.92,.751,.770],[.975,.750,.767]],.021,drl,3)
  bands(-1,[[0,.240,.251],[.37,.240,.251],[.65,.247,.259],[.85,.282,.298],[.93,.314,.331]],.019,chrome,6)
  bands(1,[[0,.912,.958],[.37,.913,.960],[.65,.914,.961],[.92,.914,.963],[.98,.916,.958]],.011,'#46282c')
  bands(1,[[0,.928,.945],[.37,.929,.946],[.65,.930,.947],[.92,.931,.948],[.98,.930,.947]],.022,red,4)
  bands(1,[[0,.292,.339],[.4,.290,.341],[.70,.303,.351],[.93,.328,.389]],.010,black)
  bands(1,[[0,.324,.336],[.4,.324,.336],[.70,.337,.349],[.9,.366,.379]],.018,chrome,6)
  bands(1,[[.70,.362,.377],[.85,.373,.391],[.93,.382,.397]],.020,'#a83237',4)
}
function sedan(name,year,shape,spec,frontY,rearY,tuning,mass,hood){
  const plates=[frontY,-spec.length/2,rearY,spec.length/2]
  return {name,make:'현대',year,spec,plates,tuning,mass,hood,build:(mesh,color)=>carModel(mesh,shape,spec,color,plates)}
}
export const hyundaiSedans={
  avante:sedan('아반떼','2023 · CN7',avanteShape,{length:4.710,width:1.825,height:1.420,axleFront:1.425,axleRear:1.295,track:1.58,radius:.317},.478,.572,[47,5.8,1.03],1250,1.43),
  sonata:sedan('쏘나타 디 엣지','2023 · DN8',sonataShape,{length:4.910,width:1.860,height:1.445,axleFront:1.505,axleRear:1.335,track:1.62,radius:.334},.466,.538,[51,6.5,1],1475,1.46),
  grandeur:sedan('그랜저','2022 · GN7',grandeurShape,{length:5.035,width:1.880,height:1.460,axleFront:1.555,axleRear:1.340,track:1.63,radius:.352},.472,.549,[53,6.4,.98],1620,1.48)
}
