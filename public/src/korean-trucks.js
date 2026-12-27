// Front faces -Z. The body is authored in metres and the renderer adds six road wheels.
import {tint} from './mesh.js'

const rubber='#202429',seam='#373d42',steel='#5d656a',alloy='#bdc7ca',glass='#304953'
const paint=1,windowMat=2,daylight=3,brake=4,headlight=5,metal=6
const mix=(a,b,t)=>a+(b-a)*t

function sample(rows,y){
  let i=1
  while(i<rows.length-1&&y>rows[i][0])i++
  const a=rows[i-1],b=rows[i],f=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])))
  return a.slice(1).map((v,k)=>mix(v,b[k+1],f))
}

// Nose setback, back-wall setback, half-width and glass corner radius at each height.
const bodies={
  porter:[
    [.22,.225,.075,.737,.118],[.31,.095,.032,.814,.127],[.414,.054,.018,.838,.161],
    [.57,.087,.011,.847,.170],[.68,.166,.010,.855,.164],[.86,.183,.010,.863,.185],
    [1.06,.226,.008,.858,.182],[1.222,.272,.01,.852,.173],[1.284,.318,.013,.847,.162],
    [1.53,.456,.021,.832,.139],[1.79,.604,.028,.811,.115],[1.882,.675,.037,.800,.109],
    [1.931,.749,.054,.778,.108],[1.96,.841,.092,.729,.13],[1.970,.932,.148,.639,.135]
  ],
  bongo:[
    [.22,.171,.074,.74,.109],[.31,.042,.036,.815,.131],[.42,.024,.016,.841,.153],
    [.55,.033,.010,.855,.163],[.69,.110,.009,.865,.152],[.87,.137,.009,.867,.165],
    [1.07,.191,.009,.864,.164],[1.198,.223,.011,.857,.165],[1.286,.319,.014,.851,.146],
    [1.51,.461,.017,.839,.123],[1.78,.615,.026,.818,.105],[1.901,.694,.032,.807,.092],
    [1.952,.758,.053,.784,.102],[1.984,.843,.087,.733,.115],[1.995,.944,.142,.647,.12]
  ]
}
const fractions=[-1,-.96,-.88,-.76,-.57,-.31,0,.31,.57,.76,.88,.96,1]

function cab(m,model,color,isPorter,back){
  const {spec}=model,shape=isPorter?bodies.porter:bodies.bongo
  const nose=-spec.length/2,axle=-spec.axleFront,R=spec.radius+.058
  const plane=(k,x,y,offset=0)=>{
    const [front,rear,w,r]=sample(shape,y),u=Math.min(1,Math.abs(x)/w)
    const z=k<0?nose+front+r*u**4:back-rear-.066*u**4
    return [x,y,z+k*offset]
  }
  function fascia(k,x1,x2,y1,y2,c,mat=0,offset=0){
    const levels=[y1,...shape.map(a=>a[0]).filter(y=>y>y1&&y<y2),y2]
    for(let j=1;j<levels.length;j++){
      const a=levels[j-1],b=levels[j]
      const n=Math.max(1,Math.ceil(Math.abs(x2-x1)/.13))
      for(let i=0;i<n;i++){
        const l=mix(x1,x2,i/n),r=mix(x1,x2,(i+1)/n)
        m.quad(plane(k,l,a,offset),plane(k,r,a,offset),plane(k,r,b,offset),plane(k,l,b,offset),c,mat)
      }
    }
  }
  for(const k of [-1,1])for(let j=1;j<shape.length;j++){
    const a=shape[j-1],b=shape[j]
    for(let i=1;i<fractions.length;i++){
      const x=fractions[i-1],xx=fractions[i]
      const mid=(a[0]+b[0])/2,lat=Math.abs((x+xx)/2)
      const windshield=k===-1&&mid>=1.284&&mid<(isPorter?1.882:1.901)
      const rearGlass=k===1&&mid>=1.286&&mid<1.79
      const glaze=windshield&&lat<.88||rearGlass&&lat<.76
      const rim=windshield&&lat<.96||rearGlass&&lat<.88
      const col=glaze?glass:rim?rubber:color
      m.quad(plane(k,x*a[3],a[0]),plane(k,xx*a[3],a[0]),plane(k,xx*b[3],b[0]),plane(k,x*b[3],b[0]),col,glaze?2:rim?0:1)
    }
  }
  const y=spec.height,w=shape.at(-1)[3]
  for(let i=1;i<fractions.length;i++){
    const a=fractions[i-1]*w,b=fractions[i]*w
    m.quad(plane(-1,a,y),plane(-1,b,y),plane(1,b,y),plane(1,a,y),color,paint)
  }
  for(const s of [-1,1]){
    const side=(y,z,out=0)=>[s*(sample(shape,y)[2]+out),y,z]
    const lower=[.22,...Array.from({length:15},(_,i)=>spec.radius+R*Math.sin(i/14*Math.PI/2))]
    const levels=[...new Set([...shape.map(a=>a[0]),...lower])].sort((a,b)=>a-b)
    const ends=y=>{
      const w=sample(shape,y)[2]
      return [plane(-1,s*w,y)[2],plane(1,s*w,y)[2]]
    }
    for(let i=1;i<levels.length;i++){
      const a=levels[i-1],b=levels[i]
      const [az,ar]=ends(a),[bz,br]=ends(b)
      if(a<spec.radius+R-1e-7){
        const cut=y=>Math.sqrt(Math.max(0,R*R-Math.max(0,y-spec.radius)**2))
        const da=cut(a),db=cut(b)
        m.quad(side(a,az),side(a,axle-da),side(b,axle-db),side(b,bz),color,paint)
        m.quad(side(a,axle+da),side(a,ar),side(b,br),side(b,axle+db),color,paint)
        for(const d of [-1,1]){
          const p=side(a,axle+d*da),q=side(b,axle+d*db)
          m.quad(p,q,[s*.56,b,q[2]],[s*.56,a,p[2]],rubber)
          m.tri([s*.56,a,p[2]],[s*.56,b,q[2]],[s*.56,spec.radius,axle],rubber)
        }
      }else{
        m.quad(side(a,az),side(a,ar),side(b,br),side(b,bz),color,paint)
      }
    }
    for(let i=0;i<18;i++){
      const arch=(j,r)=>side(spec.radius+r*Math.sin(j*Math.PI/18),axle+r*Math.cos(j*Math.PI/18),.006)
      m.quad(arch(i,R),arch(i+1,R),arch(i+1,R+.019),arch(i,R+.019),tint(color,.86),paint)
    }
    const edge=(u,y,out)=>{const [front,rear]=ends(y);return side(y,mix(front,rear,u),out)}
    // Painted B pillar separates the opening door from the fixed cab extension glass.
    const lowerB=isPorter?.722:.705,upperB=isPorter?.665:.645
    const windows=[[.072,lowerB-.025,upperB-.027,.062],[lowerB+.027,.946,.934,upperB+.037]]
    const bottom=isPorter?1.163:1.124,top=spec.height-.105
    for(const [l,r,rr,ll] of windows){
      const point=(u,v,out)=>edge(mix(mix(l,r,u),mix(ll,rr,u),v),mix(bottom+.036*(1-u),top,v),out)
      for(const [a,b] of [[0,.04],[.04,.91],[.91,1]]){
        for(const [v,vv] of [[0,.047],[.047,.94],[.94,1]]){
          const pane=a===.04&&v===.047
          m.quad(point(a,v,.005),point(b,v,.005),point(b,vv,.005),point(a,vv,.005),pane?glass:rubber,pane?windowMat:0)
        }
      }
    }
    const door=[edge(lowerB,.82,.007),edge(lowerB,1.18,.007),edge(upperB,top,.007)]
    m.beam(door[0],door[1],.005,seam);m.beam(door[1],door[2],.005,seam)
    m.beam(door[0],side(.37,axle+R+.054,.008),.005,seam)
    const leading=[edge(.038,1.159,.009),edge(.062,.88,.010),side(.58,axle-.364,.009)]
    m.beam(leading[0],leading[1],.0033,seam);m.beam(leading[1],leading[2],.0033,seam)
    const repeater=edge(.115,1.109,.012)
    m.box(repeater[0],repeater[1],repeater[2],.014,.040,.111,'#a6ada7',metal)
    m.box(repeater[0]+s*.009,repeater[1],repeater[2],.011,.027,.083,'#e8b25f')
    const handle=edge(lowerB-.08,1.062,.013)
    m.box(handle[0],handle[1],handle[2],.016,.053,.172,rubber)
    m.box(handle[0]+s*.01,handle[1]+.008,handle[2],.019,.025,.137,isPorter?seam:alloy)
    m.box(s*.816,.259,axle-R-.172,.083,.062,.302,rubber)
    for(let i=0;i<4;i++)m.box(s*.844,.292,axle-R-.26+i*.049,.057,.008,.012,steel)
    const foot=edge(.13,1.18,.006),mx=s*(spec.width/2+.115),mz=foot[2]-.019
    m.beam(foot,[mx-s*.033,1.259,mz],.022,rubber)
    // Rounded convex housing with a recessed rear-facing silver glass face.
    const p=(i,xr,yr,z)=>[mx+xr*Math.cos(i*Math.PI/6),1.373+yr*Math.sin(i*Math.PI/6),mz+z]
    for(let i=0;i<12;i++){
      m.quad(p(i,.070,.110,-.049),p(i+1,.070,.110,-.049),p(i+1,.094,.132,.013),p(i,.094,.132,.013),rubber)
      m.tri(p(i,.070,.110,-.049),p(i+1,.070,.110,-.049),[mx,1.373,mz-.064],rubber)
      m.quad(p(i,.094,.132,.013),p(i+1,.094,.132,.013),p(i+1,.076,.113,.028),p(i,.076,.113,.028),seam)
      m.tri(p(i,.076,.113,.028),p(i+1,.076,.113,.028),[mx,1.373,mz+.030],alloy,metal)
    }
    const wiper0=plane(-1,s*.146,1.292,.018),wiper1=plane(-1,s*.337,1.383,.018)
    m.beam(wiper0,wiper1,.009,rubber)
    m.beam(plane(-1,s*.168,1.376,.02),plane(-1,s*.611,1.393,.02),.009,rubber)
    // Raised rounded lamp canisters on Porter and four-light stacked pods on Bongo.
    const lamp=(x,y,rx,ry,c,mat,offset)=>{
      const level=[...new Set([y-ry,...Array.from({length:7},(_,i)=>y+ry*Math.sin((i+1)*Math.PI/8-Math.PI/2)),
        ...shape.map(row=>row[0]).filter(h=>h>y-ry+.0001&&h<y+ry-.0001),y+ry])].sort((a,b)=>a-b)
      const p=(h,t)=>plane(-1,s*(x+t*rx*Math.sqrt(Math.max(0,1-((h-y)/ry)**2))),h,offset)
      for(let i=1;i<level.length;i++){
        const a=level[i-1],b=level[i]
        if(i===1)m.tri(p(a,0),p(b,1),p(b,-1),c,mat)
        else if(i===level.length-1)m.tri(p(a,-1),p(a,1),p(b,0),c,mat)
        else m.quad(p(a,-1),p(a,1),p(b,1),p(b,-1),c,mat)
      }
    }
    if(isPorter){
      lamp(.637,.961,.135,.179,rubber,0,.016)
      lamp(.637,.961,.118,.156,alloy,metal,.022)
      lamp(.638,1.011,.092,.082,'#78858b',metal,.029)
      lamp(.639,1.009,.069,.064,'#c4d9df',headlight,.034)
      lamp(.634,.884,.074,.049,'#798286',metal,.029)
      lamp(.634,.883,.052,.033,'#d5dae1',headlight,.034)
      fascia(-1,s*.567,s*.663,.847,.858,'#e4eeed',daylight,.038)
      fascia(-1,s*.690,s*.753,.938,.975,'#e7a659',0,.029)
      lamp(.658,.474,.069,.045,rubber,0,.013)
      lamp(.656,.474,.046,.030,'#d9dfcf',headlight,.026)
    }else{
      fascia(-1,s*.494,s*.795,.803,1.138,rubber,0,.019)
      for(const h of [.883,1.033]){
        lamp(.635,h,.115,.068,alloy,metal,.031)
        lamp(.643,h,.079,.049,'#dee9e9',headlight,.041)
      }
      fascia(-1,s*.495,s*.526,.867,1.106,'#f2e7c9',daylight,.036)
      fascia(-1,s*.504,s*.730,.383,.439,rubber,0,.016)
      fascia(-1,s*.551,s*.692,.396,.428,'#e8ecdb',headlight,.029)
    }
  }
  fascia(-1,isPorter?-.40:-.466,isPorter?.40:.466,isPorter?.654:.72,isPorter?.757:.827,rubber,0,.009)
  for(const h of isPorter?[.681,.718]:[.749,.790]){
    fascia(-1,-.374,.374,h,h+.010,steel,metal,.019)
  }
  fascia(-1,-.48,.48,.325,.394,rubber,0,.012)
  for(const s of [-1,1]){
    const outline=[[0,1.184],[.32,1.183],[.53,1.205],[.729,1.218]]
    for(let i=1;i<outline.length;i++){
      const [x,y]=outline[i-1],[xx,yy]=outline[i]
      m.beam(plane(-1,s*x,y,.008),plane(-1,s*xx,yy,.008),.004,tint(color,.58))
    }
    fascia(-1,s*.015,s*.79,.591,.602,tint(color,.51),0,.008)
  }
  if(isPorter){
    m.box(0,.391,nose+.071,1.14,.089,.142,rubber)
    m.box(0,.441,nose+.051,1.10,.027,.075,steel,metal)
  }else{
    m.box(0,.361,nose+.052,1.18,.051,.104,tint(color,.78),paint)
  }
}

function runningGear(m,spec,deck){
  const {axleFront,axleRear}=spec,front=-axleFront,end=spec.length/2
  // Frame rails and crossmembers are visible beneath the empty drop-side bed.
  for(const s of [-1,1]){
    m.box(s*.378,.454,.148,.084,.171,spec.length-.674,'#33393b')
    m.box(s*.378,.541,.15,.107,.019,spec.length-.72,'#535a5c')
    m.box(s*.469,.351,axleRear,.084,.058,.38,seam)
    for(let i=0;i<3;i++){
      const half=.45-i*.075,y=.339-i*.018
      for(const d of [-1,1])m.beam([s*.472,y,axleRear],[s*.472,y+.067,axleRear+d*half],.019,steel)
    }
    for(const dz of [-.445,.445])m.box(s*.469,.433,axleRear+dz,.061,.102,.065,rubber)
    for(const axle of [front,axleRear]){
      const rr=axle===front?spec.radius:spec.rearRadius
      m.box(s*(axle===front?.742:.67),rr*.86,axle+rr+.082,axle===front?.202:.318,rr*1.15,.039,rubber)
    }
  }
  for(let i=0;i<7;i++)m.box(0,deck-.108,-.385+i*.437,1.56,.079,.057,steel)
  m.box(0,.329,front,1.29,.113,.12,seam)
  m.box(0,.300,axleRear,1.022,.092,.118,seam)
  m.box(0,.30,axleRear,.222,.169,.222,'#414749')
  m.beam([0,.37,-.833],[0,.305,axleRear-.043],.040,'#424649',metal)
  m.box(.506,.489,.204,.343,.285,.58,'#383d3c')
  m.box(.513,.536,.203,.354,.036,.596,'#777b79',metal)
  // Horizontal LPG cylinder alongside the chassis, with crimped domed ends.
  const p=(i,z,r)=>[-.539+Math.cos(i*Math.PI/8)*r,.449+Math.sin(i*Math.PI/8)*r,z]
  const stations=[[-.418,.044],[-.403,.106],[-.372,.148],[-.326,.173],[.527,.173],[.573,.148],[.606,.106],[.62,.044]]
  for(let j=1;j<stations.length;j++){
    const [a,ra]=stations[j-1],[b,rb]=stations[j]
    for(let i=0;i<16;i++)m.quad(p(i,a,ra),p(i+1,a,ra),p(i+1,b,rb),p(i,b,rb),'#4c5457',metal)
  }
  for(const z of [-.215,.371])for(let i=0;i<16;i++){
    m.quad(p(i,z-.020,.176),p(i+1,z-.020,.176),p(i+1,z+.020,.176),p(i,z+.020,.176),rubber)
  }
  m.box(0,.468,end-.174,1.66,.09,.149,steel)
}

function flatbed(m,spec,color,porter){
  const deck=porter?.780:.784,inner=1.630/2,end=spec.length/2
  const tail=end-(porter?.058:.044),front=tail-2.86
  const mid=(tail+front)/2,top=deck+.355
  const edge=tint(color,.78),pressed=tint(color,.88)
  m.box(0,deck-.041,mid,2*inner+.096,.082,2.94,tint(color,.77),paint)
  // Low pressed steel ribs stand proud of the floor, leaving an open load area.
  for(let i=-7;i<=7;i++){
    const x=i*.1046,l=2.835
    m.quad([x-.023,deck,mid-l/2],[x-.013,deck+.012,mid-l/2],[x-.013,deck+.012,mid+l/2],[x-.023,deck,mid+l/2],pressed,paint)
    m.quad([x-.013,deck+.012,mid-l/2],[x+.013,deck+.012,mid-l/2],[x+.013,deck+.012,mid+l/2],[x-.013,deck+.012,mid+l/2],color,paint)
    m.quad([x+.013,deck+.012,mid-l/2],[x+.023,deck,mid-l/2],[x+.023,deck,mid+l/2],[x+.013,deck+.012,mid+l/2],edge,paint)
  }
  for(const s of [-1,1]){
    const x=s*(inner+.018)
    m.box(x,(deck+top)/2,mid,.036,.355,2.936,color,paint)
    m.box(x,top-.004,mid,.055,.030,2.953,porter?rubber:edge,porter?0:1)
    m.box(x,deck+.011,mid,.056,.049,2.938,edge,paint)
    for(const y of [deck+.101,deck+.218]){
      for(let i=0;i<3;i++){
        const start=front+.119+i*.93,len=.756
        const face=(j,k)=>[x+s*(.019+(k===0?.002:.013)),y+(k===0?-.015:.008),start+j*len]
        m.quad(face(0,0),face(1,0),face(.974,1),face(.026,1),pressed,paint)
        m.quad(face(.026,1),face(.974,1),[x+s*.021,y+.027,start+.998*len],[x+s*.021,y+.027,start+.002*len],color,paint)
      }
    }
    const hinges=porter?[.12,.93,1.91,2.73]:[.18,.97,1.88,2.67]
    for(const dz of hinges){
      const z=front+dz
      m.box(x+s*.026,deck-.006,z,.039,.051,.104,steel,metal)
      m.box(x+s*.041,deck+.029,z,.020,.081,.070,edge,paint)
      m.beam([x+s*.015,deck-.035,z],[x+s*.016,deck-.093,z+.025],.011,'#343a3c')
    }
    for(const dz of [.041,2.819]){
      const z=front+dz
      m.box(x+s*.028,top-.095,z,.032,.137,.059,steel,metal)
      m.beam([x+s*.049,top-.114,z],[x+s*.052,top-.058,z+.067],.017,alloy,metal)
    }
    for(const dz of [.19,1.48,2.66])m.box(x+s*.034,deck-.041,front+dz,.012,.036,.09,'#f1943d')
  }
  for(const z of [front-.017,tail+.017]){
    m.box(0,deck+.1775,z,2*inner+.105,.355,.034,color,paint)
    m.box(0,top-.001,z,2*inner+.092,.031,.043,porter?seam:edge,porter?0:1)
  }
  for(const x of [-.553,0,.553]){
    const z=tail+.037
    m.box(x,deck+.106,z,.458,.033,.012,pressed,paint)
    m.box(x,deck+.205,z,.458,.033,.012,pressed,paint)
    m.box(x,deck+.002,z,.097,.067,.014,steel,metal)
  }
  // The rack shields the rear cab window while leaving the centre line of sight open.
  const rackZ=front-.057,rackH=porter?1.733:1.77
  for(const s of [-1,1]){
    m.box(s*.768,(top+rackH)/2,rackZ,.047,rackH-top,.039,color,paint)
    m.beam([s*.768,rackH,rackZ],[s*.687,rackH+.064,rackZ],.022,color,paint)
  }
  m.box(0,rackH+.064,rackZ,1.400,.043,.043,color,paint)
  for(const x of [-.51,-.253,0,.253,.51])m.box(x,(top+rackH)/2,rackZ,.020,rackH-top+.088,.025,color,paint)
  m.box(0,top+.30,rackZ,1.533,.022,.027,color,paint)
  for(const s of [-1,1]){
    const x=s*.631,z=end-.066,y=deck-.15
    m.box(x,y,z,.376,.146,.069,rubber)
    m.box(x+s*.098,y,z+.037,.125,.114,.015,'#e49132',0)
    m.box(x-s*.035,y,z+.038,.116,.115,.016,'#c32f35',brake)
    m.box(x-s*.132,y,z+.039,.063,.103,.015,'#d6d8c7',0)
    m.box(s*.704,.391,end-.049,.291,.072,.098,rubber)
    m.box(s*.47,.515,end-.066,.125,.037,.019,'#cd2c30',brake)
  }
}

function buildTruck(m,model,color,porter){
  const end=model.spec.length/2,deck=porter?.780:.784
  cab(m,model,color,porter,end-(porter?.058:.044)-2.86-.138)
  flatbed(m,model.spec,color,porter)
  runningGear(m,model.spec,deck)
  for(const i of [0,2]){
    const dir=i===0?-1:1,[y,z]=model.plates.slice(i,i+2)
    m.box(0,y,z-dir*.024,.557,.146,.041,rubber)
    const point=(x,h)=>[x*dir,y+h,z]
    m.quad(point(-.26,-.055),point(.26,-.055),point(.26,.055),point(-.26,.055),0xe1e3df)
  }
}

function truck(porter){
  const spec=Object.freeze({
    length:porter?5.155:5.115,width:1.740,height:porter?1.970:1.995,
    axleFront:porter?1.3375:1.339,axleRear:porter?1.3025:1.276,
    track:porter?1.485:1.49,radius:.348,rearRadius:.282,rearTrack:porter?1.478:1.498
  })
  const end=spec.length/2
  const model={
    name:porter?'포터 II':'봉고 III',make:porter?'현대':'기아',year:porter?'2026 · 슈퍼캡':'2026 · 킹캡',
    spec,plates:porter?[.541,-end+.065,.517,end-.018]:[.505,-end+.018,.518,end-.018],
    tuning:porter?[41,4.7,.91]:[40,4.8,.92],mass:1705,hood:porter?2.025:2.05,
    build:(mesh,color=porter?'#24435c':'#f2f0ea')=>buildTruck(mesh,model,color,porter)
  }
  return Object.freeze(model)
}
export const koreanTrucks=Object.freeze({porter:truck(true),bongo:truck(false)})
