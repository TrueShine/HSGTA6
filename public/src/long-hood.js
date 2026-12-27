// Profiles of the front-engined performance coupés. Stations are fractions of half-length.
export const dbsShape={
  shell:[[-1,.805,.632,.689],[-.93,.903,.691,.722],[-.83,.957,.777,.739],[-.70,.979,.810,.765],
    [-.61,.983,.839,.778],[-.48,.961,.820,.802],[-.33,.918,.773,.827],[-.18,.908,.765,.843],
    [.03,.905,.786,.849],[.22,.944,.829,.853],[.37,.978,.890,.870],[.54,.984,.940,.913],
    [.67,.975,.933,.926],[.80,.938,.884,.908],[.93,.885,.824,.880],[1,.797,.784,.864]],
  cabin:[[-.339,.839,.782,.818],[-.289,.938,.746,.821],[-.14,1.156,.656,.822],
    [-.044,1.248,.619,.824],[.066,1.280,.610,.828],[.169,1.278,.612,.837],[.284,1.256,.629,.839],
    [.428,1.174,.666,.839],[.554,1.086,.705,.837],[.658,.990,.754,.832],[.76,.921,.796,.818]],
  frontCurve:.299,backCurve:.251,sideBase:.154,glassFront:[-.316,-.055],glassRear:[.266,.705],
  windows:[[-.278,-.195,-.034,.188,.255,.239],[.271,.269,.297,.370,.526,.503]],
  doors:[[-.288,-.302,-.258,.224,.278,.245]],handles:[.196],mirror:-.215,saloon:false,carbonRoof:true
}
export const blackSeriesShape={
  shell:[[-1,.878,.627,.708],[-.91,.953,.682,.729],[-.81,.992,.761,.750],[-.69,1.008,.820,.769],
    [-.58,1.011,.829,.788],[-.43,.979,.797,.800],[-.27,.934,.762,.818],[-.09,.929,.772,.831],
    [.13,.938,.802,.841],[.31,.970,.863,.859],[.48,1.003,.915,.879],
    [.65,1.007,.932,.882],[.82,.974,.897,.865],[.93,.935,.855,.844],[1,.858,.813,.829]],
  cabin:[[-.178,.825,.778,.834],[-.116,.936,.742,.839],[.019,1.149,.641,.845],
    [.102,1.244,.612,.845],[.186,1.280,.611,.849],[.271,1.272,.620,.855],[.384,1.232,.647,.855],
    [.498,1.153,.686,.856],[.612,1.032,.747,.858],[.732,.915,.794,.857],[.813,.865,.822,.844]],
  frontCurve:.275,backCurve:.256,sideBase:.142,glassFront:[-.155,.084],glassRear:[.298,.731],
  windows:[[-.129,-.053,.095,.278,.334,.334],[.355,.347,.373,.418,.524,.540]],
  doors:[[-.14,-.164,-.133,.293,.358,.338]],handles:[.289],mirror:-.062,saloon:false,carbonRoof:true
}

export function trackEnds(m,body,col,isAMG,{face,outline,inset,oval,sample}){
  const front=(x,y,d=0)=>body(-1,x,y,d),rear=(x,y,d=0)=>body(1,x,y,d)
  const fw=[0,0,-1],rw=[0,0,1],carbon='#242a2e',edge='#424b50',rubber='#15191c'
  function opening(point,dir,path,depth=0){
    const [cx,cy]=path.reduce(([a,b],[x,y])=>[a+x/path.length,b+y/path.length],[0,0])
    const loop=f=>path.map(([x,y])=>[cx+(x-cx)*f,cy+(y-cy)*f])
    inset(m,point,dir,[[loop(1),depth+.012,col,1],[loop(.964),depth+.034,edge,6],
      [loop(.915),depth+.021,carbon,0],[loop(.89),depth+.013,rubber,0]])
  }
  const shape=isAMG?[[-.691,.339],[-.683,.419],[-.532,.646],[-.390,.708],[0,.725],[.390,.708],
    [.532,.646],[.683,.419],[.691,.339],[.606,.270],[0,.253],[-.606,.270]]:
    [[-.696,.468],[-.658,.557],[-.501,.638],[-.256,.665],[0,.668],[.256,.665],[.501,.638],
    [.658,.557],[.696,.468],[.591,.299],[.479,.240],[0,.224],[-.479,.240],[-.591,.299]]
  opening(front,fw,shape,.008)
  if(isAMG){
    for(let i=-8;i<=8;i++){
      const x=i*.074,high=sample([[0,.703],[.344,.683],[.470,.650],[.56,.549],[.60,.482]],Math.abs(x))[0]
      const low=.282+.042*(Math.abs(i)/8)**3
      outline(m,[front(x*.98,low,.043),front(x,.452,.048),front(x*.97,high,.041)],.0075,'#bfc9ca',6)
    }
  }else{
    const band=y=>sample([[.256,.420],[.307,.535],[.400,.596],[.476,.616],[.533,.578],[.589,.475],[.630,.315]],y)[0]
    for(let j=0;j<7;j++)for(let i=-9;i<=9;i++){
      const y=.281+j*.052,x=i*.064+(j%2)*.032
      if(Math.abs(x)+.030>band(y))continue
      face(m,[[x-.031,y],[x,y+.024],[x+.031,y],[x,y+.014]].map(([a,b])=>front(a,b,.033)),fw,j%2?'#626c70':'#515b60',6)
      face(m,[[x-.031,y],[x,y-.024],[x+.031,y],[x,y-.015]].map(([a,b])=>front(a,b,.029)),fw,'#363e43',6)
    }
  }
  for(const side of [-1,1]){
    const mirror=list=>list.map(([x,y])=>[side*x,y])
    const hoodShape=isAMG?[[-.742,.38],[-.726,.525],[-.393,.502],[-.300,.275],[-.348,.232],[-.606,.291]]:
      [[-.693,.405],[-.669,.495],[-.515,.458],[-.439,.377],[-.462,.341]]
    const hoodPt=(f,u,y)=>body.hood(f,side*u,y),patch=(v,off)=>v.map(([f,u])=>hoodPt(f,u,off))
    face(m,patch(hoodShape,.010),[0,1,0],rubber);outline(m,patch(hoodShape,.012),.006,edge,6,true)
    if(isAMG){
      for(let j=0;j<4;j++){
        const f=-.671+j*.067
        outline(m,[hoodPt(f,.34,.019),hoodPt(f+.018,.463,.018)],.010,carbon)
      }
      for(let j=0;j<5;j++){
        const f=-.669+j*.034,pts=patch([[f,.836],[f+.013,.944],[f+.027,.947],[f+.013,.834]],.011)
        face(m,pts,[0,1,0],rubber);outline(m,[pts[2],pts[3]],.007,col,1)
      }
    }else for(let j=0;j<3;j++)outline(m,[hoodPt(-.615+j*.048,.396,.018),hoodPt(-.602+j*.048,.449,.019)],.005,edge,6)
    const head=isAMG?[[.523,.660],[.606,.732],[.814,.756],[.884,.730],[.864,.662],[.740,.625],[.605,.627]]:
      [[.501,.662],[.595,.702],[.778,.742],[.856,.739],[.858,.700],[.765,.661],[.580,.628]]
    opening(front,fw,mirror(head),.018)
    const led=isAMG?[[.560,.659],[.612,.709],[.814,.730],[.854,.706]]:
      [[.542,.657],[.612,.684],[.766,.714],[.832,.716],[.819,.696]]
    outline(m,mirror(led).map(([x,y])=>front(x,y,.059)),.008,'#e2f3f7',3)
    for(let j=0;j<(isAMG?3:2);j++){
      const cx=.644+.065*j,cy=.659+j*.010,l=k=>oval(side*cx,cy,.024*k,.014*k,12)
      inset(m,front,fw,[[l(1.2),.053,'#4e5960',6],[l(1),.061,'#bcc9d0',6],[l(.73),.060,'#b3d2df',5]])
    }
    const intake=isAMG?[[.695,.304],[.744,.456],[.895,.499],[.907,.356],[.828,.279]]:
      [[.662,.299],[.716,.429],[.857,.521],[.865,.379],[.817,.300]]
    opening(front,fw,mirror(intake),.016)
    const splitter=isAMG?[[.007,.179],[.377,.167],[.681,.178],[.914,.216]]:[[.009,.167],[.402,.168],[.675,.189],[.870,.241]]
    outline(m,mirror(splitter).map(([x,y])=>front(x,y,.042)),.020,carbon)
    if(isAMG)outline(m,mirror([[.733,.378],[.869,.393],[.944,.430]]).map(([x,y])=>front(x,y,.040)),.011,carbon)
    const vent=isAMG?[[-.408,.713],[-.158,.714],[-.205,.646],[-.388,.555]]:[[-.424,.726],[-.178,.776],[-.213,.701],[-.379,.613],[-.400,.625]]
    const onDoor=(v,off)=>v.map(([f,y])=>body.side(side,f,y,off))
    face(m,onDoor(vent,.007),[side,0,0],rubber);outline(m,onDoor(vent,.010),.009,edge,6,true)
    outline(m,onDoor([vent[0],vent[1]],.020),.011,isAMG?'#525d65':'#bac5c8',6)
    outline(m,onDoor([[-.43,.188],[-.390,.202],[.135,.194],[.290,.237],[.346,.245]],.014),.018,carbon)
    const ribbon=isAMG?[[.356,.735],[.452,.750],[.674,.761],[.811,.754],[.870,.733]]:
      [[.06,.770],[.236,.772],[.457,.787],[.650,.803],[.783,.808],[.841,.795]]
    outline(m,mirror(ribbon).map(([x,y])=>rear(x,y,.019)),isAMG?.032:.022,'#4f232d')
    outline(m,mirror(ribbon).map(([x,y])=>rear(x,y,.047)),isAMG?.013:.010,'#eb2d43',4)
    if(isAMG)outline(m,mirror([[.50,.742],[.723,.747],[.808,.739]]).map(([x,y])=>rear(x,y,.048)),.007,'#b72034',4)
    for(let j=0;j<2;j++){
      const x=(isAMG?.626:.578)+j*(isAMG?.133:.139),y=isAMG?.319:.310,tube=k=>oval(side*x,y,.064*k,.054*k,20)
      inset(m,rear,rw,[[tube(1),.040,'#546169',6],[tube(.93),.060,'#bcc7c9',6],[tube(.77),.054,carbon,0],[tube(.70),.045,rubber,0]])
    }
  }
  const valance=[[-.855,.416],[-.76,.469],[-.507,.443],[-.370,.380],[0,.353],[.370,.380],[.507,.443],[.76,.469],[.855,.416]]
  for(let i=1;i<valance.length;i++){
    const [x0,y0]=valance[i-1],[x1,y1]=valance[i]
    const point=(u,v)=>{
      const x=x0+(x1-x0)*u,upper=y0+(y1-y0)*u,lower=.190+.063*(Math.abs(x)/.855)**3
      return rear(x,lower+(upper-lower)*v,.026)
    }
    for(let j=0;j<3;j++)for(let k=0;k<5;k++)face(m,[point(j/3,k/5),point((j+1)/3,k/5),
      point((j+1)/3,(k+1)/5),point(j/3,(k+1)/5)],rw,carbon)
  }
  for(let j=-3;j<=3;j++){
    const x=j*.115
    face(m,[rear(x-.010,.186,.058),rear(x+.010,.186,.058),rear(x+.010,.338,.031),rear(x-.010,.338,.031)],rw,edge)
  }
  if(isAMG)wing(m,face,outline)
  else outline(m,[[-.78,.79],[-.51,.852],[0,.886],[.51,.852],[.78,.79]].map(([x,y])=>rear(x,y,.025)),.013,carbon)
}
function wing(m,face,outline){
  const skin='#292f33',edge='#50585a'
  // Two separately cambered foils and their gooseneck mounts leave daylight through the structure.
  const panel=(y,z,span,chord,lift)=>{
    const nodes=[-1,-.83,-.45,0,.45,.83,1]
    const point=(u,t,h)=>[u*span,y+lift*Math.abs(u)**2+t*.018+h,z+t*chord-Math.abs(u)**1.8*.094]
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i]
      for(const [l,r,h1,h2] of [[0,.25,0,.021],[.25,1,.021,.004]])
        face(m,[point(a,l,h1),point(b,l,h1),point(b,r,h2),point(a,r,h2)],[0,1,0],skin)
      face(m,[point(a,0,-.006),point(b,0,-.006),point(b,1,-.003),point(a,1,-.003)],[0,-1,0],skin)
      outline(m,[point(a,1,.002),point(b,1,.002)],.006,edge)
    }
  }
  panel(1.003,1.934,.824,.174,.040);panel(1.167,1.971,.938,.258,.042)
  for(const sign of [-1,1]){
    const base=[sign*.403,.846,1.460],elbow=[sign*.428,1.208,1.827],joint=[sign*.455,1.200,2.060]
    m.beam(base,elbow,.028,skin);m.beam(elbow,joint,.023,skin)
    m.beam([sign*.421,.866,1.615],[sign*.428,1.034,1.972],.018,skin)
    const plate=[[1.838,1.007],[1.870,1.177],[1.988,1.255],[2.191,1.245],[2.221,1.072],[2.174,1.018]]
    const outer=plate.map(([z,y])=>[sign*.937,y,z]),inner=plate.map(([z,y])=>[sign*.925,y,z])
    face(m,[...outer],[sign,0,0],skin);face(m,[...inner],[-sign,0,0],skin)
    for(let i=0;i<outer.length;i++){
      const j=(i+1)%outer.length
      face(m,[outer[i],outer[j],inner[j],inner[i]],[0,1,0],edge,6)
    }
  }
}
