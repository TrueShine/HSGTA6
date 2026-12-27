// Sedan and five-seat crossover with distinct body stations, glazing, lamps and trim.
import {makeCar,face,outline,oval,inset} from './british-grand.js'

const highland={
  shell:[[-1,.776,.582,.632],[-.93,.851,.617,.678],[-.83,.900,.687,.713],[-.71,.921,.747,.750],
    [-.61,.925,.775,.775],[-.49,.915,.793,.814],[-.33,.900,.808,.844],[-.14,.896,.817,.857],
    [.10,.902,.843,.866],[.29,.917,.884,.895],[.49,.924,.929,.929],[.65,.919,.961,.953],
    [.80,.894,.958,.975],[.94,.849,.918,.960],[1,.784,.878,.925]],
  cabin:[[-.462,.822,.750,.795],[-.409,.928,.722,.795],[-.278,1.123,.678,.797],[-.168,1.269,.631,.803],
    [-.065,1.374,.597,.806],[.071,1.434,.577,.807],[.169,1.440,.583,.810],
    [.283,1.415,.598,.810],[.445,1.318,.646,.804],[.586,1.172,.697,.799],
    [.713,1.035,.752,.794],[.784,.974,.779,.793]],
  frontCurve:.293,backCurve:.218,sideBase:.161,glassFront:[-.442,-.085],glassRear:[.283,.732],roofPanels:[[-.061,.093],[.105,.263]],
  bumperTrim:[.181,.241,.345,.423],bumperColor:'#292f33',
  noseRoll:[[.14,.105],[.25,.041],[.41,0],[.53,.017],[.64,.086],[.75,.114]],
  tailRoll:[[.15,.119],[.33,.033],[.48,0],[.67,.052],[.86,.069],[.96,.041]],
  windows:[[-.377,-.254,-.076,.061,.080,.079],[.094,.098,.105,.381,.431,.460],[.469,.439,.391,.409,.529,.625]],
  doors:[[-.373,-.391,-.342,.043,.087,.083],[.096,.101,.076,.400,.491,.484]],
  handles:[.038,.435],mirror:-.285,saloon:false,carbonRoof:false,flushHandles:true
}
const juniper={
  shell:[[-1,.833,.784,.796],[-.94,.892,.801,.839],[-.83,.939,.839,.870],[-.72,.955,.868,.900],
    [-.61,.960,.893,.922],[-.49,.952,.904,.954],[-.30,.941,.927,.972],[-.08,.944,.948,.977],
    [.13,.948,.975,.998],[.32,.952,1.014,1.028],[.53,.960,1.058,1.068],[.69,.952,1.098,1.122],
    [.85,.926,1.114,1.159],[.94,.892,1.095,1.147],[1,.835,1.060,1.124]],
  cabin:[[-.453,.946,.774,.827],[-.388,1.062,.747,.832],[-.261,1.276,.689,.840],
    [-.138,1.449,.644,.845],[-.018,1.567,.618,.846],[.098,1.624,.611,.850],
    [.236,1.615,.624,.853],[.376,1.573,.649,.852],[.502,1.491,.678,.850],
    [.618,1.390,.709,.847],[.725,1.277,.748,.843],[.824,1.192,.779,.841],[.895,1.146,.817,.842]],
  frontCurve:.250,backCurve:.192,sideBase:.186,glassFront:[-.434,-.100],glassRear:[.456,.819],roofPanels:[[-.080,.439]],
  bumperTrim:[.207,.278,.393,.475],bumperColor:'#353c40',
  noseRoll:[[.18,.098],[.33,.038],[.49,0],[.68,.028],[.78,.048],[.87,.089]],
  tailRoll:[[.18,.108],[.36,.052],[.58,0],[.80,.050],[.96,.079],[1.06,.024],[1.15,.041]],
  windows:[[-.374,-.249,-.073,.066,.097,.095],[.112,.113,.116,.407,.461,.492],[.505,.471,.417,.448,.581,.695]],
  doors:[[-.371,-.385,-.334,.060,.100,.102],[.114,.116,.084,.432,.505,.501]],
  handles:[.058,.438],mirror:-.285,saloon:false,carbonRoof:false,flushHandles:true,archCladding:true
}
const forward=[0,0,-1],back=[0,0,1],charcoal='#242b30',lens='#364751'
function trim(m,point,normal,path,base,fill,mat=0){
  const center=path.reduce(([x,y],[u,v])=>[x+u/path.length,y+v/path.length],[0,0])
  const shrink=k=>path.map(([u,v])=>[center[0]+(u-center[0])*k,center[1]+(v-center[1])*k])
  inset(m,point,normal,[[path,base,charcoal,0],[shrink(.95),base+.005,'#4a555c',0],[shrink(.87),base+.004,fill,mat]])
}
function cooledSill(m,body,isY){
  const front=(x,y,d)=>body(-1,x,y,d),rear=(x,y,d)=>body(1,x,y,d)
  const cy=isY?.311:.259,rx=isY?.677:.595,ry=isY?.068:.058
  const mouth=oval(0,cy,rx,ry,32,.48)
  trim(m,front,forward,mouth,.009,'#14181b')
  for(let j=0;j<3;j++){
    const y=cy+(j-1)*.018
    outline(m,[-.94,-.69,-.34,0,.34,.69,.94].map(u=>front(u*rx,y,.021)),.004,'#3a4146')
  }
  for(const side of [-1,1]){
    const panelZ=isY?-.410:-.409,panelY=isY?.896:.795
    const flank=(f,y,d)=>body.side(side,f,y,d)
    const camera=[[panelZ,panelY],[panelZ+.052,panelY-.011],[panelZ+.042,panelY-.046],[panelZ+.003,panelY-.040]]
    face(m,camera.map(([f,y])=>flank(f,y,.010)),[side,0,0],charcoal)
    face(m,oval(panelZ+.037,panelY-.024,.006,.010,12).map(([f,y])=>flank(f,y,.012)),[side,0,0],'#5e6a75',2)
    const seam=isY?[[.753,.87],[.691,.718],[.607,.649],[.428,.623],[.056,.614]]:
      [[.700,.774],[.631,.667],[.508,.620],[.318,.608],[.047,.608]]
    outline(m,seam.map(([x,y])=>rear(side*x,y,.014)),.0045,'#454b4e')
    const reflector=isY?[[.614,.424],[.786,.458]]:[[.663,.371],[.790,.400]]
    outline(m,reflector.map(([x,y])=>rear(side*x,y,.021)),.008,'#852737',4)
  }
}
function highlandEnds(m,body){
  cooledSill(m,body,false)
  const front=(x,y,d)=>body(-1,x,y,d),rear=(x,y,d)=>body(1,x,y,d)
  for(const side of [-1,1]){
    // The narrow LED extends up the front wing into a swept lens on the bonnet.
    const path=[[.477,.593],[.568,.637],[.716,.682],[.834,.696],[.852,.681],[.780,.645],[.603,.594],[.497,.581]]
    trim(m,front,forward,path.map(([x,y])=>[side*x,y]),.019,'#283841')
    outline(m,[[.501,.600],[.609,.645],[.749,.678],[.835,.686]].map(([x,y])=>front(side*x,y,.034)),.0075,'#dbeff4',3)
    for(let j=0;j<3;j++){
      const cx=.640+j*.058,cy=.633+j*.017
      const l=oval(side*cx,cy,.021,.012,12)
      trim(m,front,forward,l,.038,'#b4cbd3',5)
    }
    const lensTop=[[-.947,.737],[-.904,.819],[-.823,.932],[-.801,.944],[-.887,.932],[-.945,.869]]
    face(m,lensTop.map(([f,u])=>body.hood(f,side*u,.006)),[0,1,0],lens)
    outline(m,lensTop.slice(0,4).map(([f,u])=>body.hood(f,side*u,.013)),.006,'#daedf3',3)
    const taillight=[[.402,.795],[.512,.851],[.686,.869],[.827,.850],[.849,.815],[.830,.757],[.777,.728],[.680,.721]]
    outline(m,taillight.map(([x,y])=>rear(side*x,y,.023)),.020,'#53212a')
    outline(m,taillight.map(([x,y])=>rear(side*x,y,.044)),.011,'#d92a3f',4)
    outline(m,[[.637,.828],[.738,.835],[.789,.826]].map(([x,y])=>rear(side*x,y,.030)),.006,'#a2b5bd',6)
    const air=[[.673,.253],[.687,.340],[.712,.373],[.725,.383],[.717,.325],[.699,.271]]
    trim(m,front,forward,air.map(([x,y])=>[side*x,y]),.011,charcoal)
  }
}
function juniperEnds(m,body){
  cooledSill(m,body,true)
  const front=(x,y,d)=>body(-1,x,y,d),rear=(x,y,d)=>body(1,x,y,d)
  for(const side of [-1,1]){
    // Continuous upper running lamp with separate low-set main beam.
    const bar=[[0,.756],[.256,.759],[.529,.764],[.733,.775],[.841,.785]]
    for(let i=1;i<bar.length;i++){
      const [x,y]=bar[i-1],[u,v]=bar[i]
      const strip=(lo,hi,depth,color,mat)=>face(m,[front(side*x,y+lo,depth),front(side*u,v+lo,depth),
        front(side*u,v+hi,depth),front(side*x,y+hi,depth)],forward,color,mat)
      strip(-.017,.021,.015,'#35414b',0);strip(-.006,.007,.028,'#e1f0f4',3)
    }
    const lamp=[[.649,.554],[.709,.586],[.843,.612],[.872,.603],[.863,.529],[.779,.489],[.671,.496]]
    trim(m,front,forward,lamp.map(([x,y])=>[side*x,y]),.014,'#242d35')
    for(let i=0;i<2;i++){
      const cx=.734+i*.066,cy=.544+i*.014
      trim(m,front,forward,oval(side*cx,cy,.023,.014,16),.034,'#c1d4df',5)
    }
    const wing=body.side(side,-.938,.771,.016)
    outline(m,[front(side*.839,.785,.026),wing,body.side(side,-.885,.794,.017)],.007,'#cbe0e9',3)
    const light=[[0,1.014],[.264,1.014],[.485,1.011],[.667,1.007],[.799,.993]]
    for(let i=1;i<light.length;i++){
      const [x,y]=light[i-1],[u,v]=light[i]
      const strip=(lo,hi,depth,color,mat)=>face(m,[rear(side*x,y+lo,depth),rear(side*u,v+lo,depth),
        rear(side*u,v+hi,depth),rear(side*x,y+hi,depth)],back,color,mat)
      strip(-.065,.052,.026,'#262c31',0)
      strip(-.041,-.017,.037,'#71313b',0);strip(-.019,-.004,.039,'#d83243',4)
      strip(-.006,.017,.043,'#3a3336',0)
    }
    const reflect=body.side(side,.922,.978,.021)
    outline(m,[rear(side*.79,.979,.036),reflect,body.side(side,.856,.990,.018)],.012,'#bd3141',4)
  }
  const lip=[[-.80,1.081],[-.54,1.111],[-.27,1.126],[0,1.129],[.27,1.126],[.54,1.111],[.80,1.081]]
  outline(m,lip.map(([x,y])=>rear(x,y,.018)),.009,'#41474c')
}
export const teslaCars={
  model3:makeCar('모델 3','테슬라','2024 · 하이랜드',
    {length:4.720,width:1.850,height:1.440,axleFront:1.492,axleRear:1.383,track:1.584,radius:.336},
    highland,highlandEnds,[.404,.696],[59,8.9,1.05],1828,1.42),
  modely:makeCar('모델 Y','테슬라','2025 · 주니퍼',
    {length:4.790,width:1.920,height:1.624,axleFront:1.506,axleRear:1.384,track:1.636,radius:.360},
    juniper,juniperEnds,[.500,.780],[57,7.8,.98],1997,1.54)
}
