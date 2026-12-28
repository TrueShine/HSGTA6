// Original model of the 2026 Roadster Rocket show car. Distances are in game metres.
import {face,outline,oval,inset} from './british-grand.js'
import {clamp,mix} from './math.js'
import {tint} from './mesh.js'
export {buildRoadsterWheel} from './roadster-wheel.js'

const spec={length:4.70,width:2.02,height:1.12,axleFront:1.405,axleRear:1.395,
  track:1.69,rearTrack:1.72,radius:.344,rearRadius:.360}
const plates=[.334,-2.335,.573,2.323]
const up=[0,1,0],down=[0,-1,0],fore=[0,0,-1],aft=[0,0,1]
const black='#16191b',carbon='#2b3032',recess='#0b0e11',titanium='#9a998f'
const glass='#aa7949',seal='#292520',gold='#b18b54',ruby='#fd2338'
const axles=[[-spec.axleFront,spec.radius,.387],[spec.axleRear,spec.rearRadius,.406]]
// Half-width, centre height, fender crown and outer crease, along the car.
const shell=[
  [-2.315,.891,.462,.469,.431],[-2.205,.937,.475,.518,.460],[-1.98,.985,.505,.604,.524],
  [-1.74,1.000,.556,.713,.627],[-1.49,1.007,.603,.783,.707],[-1.29,1.001,.641,.798,.727],
  [-1.06,.993,.675,.787,.702],[-.83,.970,.698,.765,.687],[-.46,.955,.731,.758,.686],
  [-.04,.948,.767,.773,.706],[.38,.963,.802,.814,.746],[.78,.992,.813,.871,.786],
  [1.13,1.005,.815,.913,.826],[1.42,1.010,.823,.929,.849],[1.66,1.006,.830,.918,.848],
  [1.93,.990,.830,.896,.842],[2.13,.968,.820,.864,.824],[2.315,.927,.812,.829,.801]
]
function sample(rows,z){
  let i=1
  while(i<rows.length-1&&rows[i][0]<z)i++
  const a=rows[i-1],b=rows[i],t=clamp((z-a[0])/(b[0]-a[0]),0,1)
  return a.slice(1).map((v,j)=>mix(v,b[j+1],t))
}
function curveEnd(z,u){
  const k=clamp((Math.abs(z)-1.89)/.425,0,1)
  return z-Math.sign(z)*k*k*(z<0?.225:.135)*Math.abs(u)**2.5
}
function top(z,u,h=0){
  const [width,centre,crown,chine]=sample(shell,z),a=Math.abs(u)
  let y=sample([[0,centre],[.46,mix(centre,crown,.085)],[.68,mix(centre,crown,.62)],
    [.83,crown],[.91,mix(crown,chine,.16)],[.968,mix(crown,chine,.56)],[1,chine]],a)[0]
  y+=Math.max(0,lowerEdge(z)+.033-chine)*clamp((a-.75)/.25,0,1)**2
  return [u*width,y+h,curveEnd(z,u)]
}
function side(s,z,y,out=0){
  const [width,,,chine]=sample(shell,z)
  const cut=clamp((y-.13)/(chine-.13),0,1)
  const tuck=sample([[0,.14],[.19,.1],[.44,.052],[.69,.018],[.91,0],[1,0]],cut)[0]
  return [s*(width-tuck+out),y,curveEnd(z,1)]
}
function end(s,x,y,d=0){
  const z=s*2.315,width=sample(shell,z)[0]
  const rake=s<0?clamp((.435-y)/.32,0,1)*.097:clamp((.691-y)/.52,0,1)*.074
  const edge=clamp((Math.abs(x)/width-.80)/.20,0,1)**2
  const flank=side(Math.sign(x),z,y)
  return [mix(x,flank[0],edge),y,mix(curveEnd(z,x/width)-s*rake,flank[2],edge)+s*d]
}
function lowerEdge(z){
  for(const [axis,h,r] of axles){
    const dist=z-axis
    if(Math.abs(dist)<=r+1.e-8)return h+Math.sqrt(Math.max(0,r*r-dist*dist))
  }
  return .143
}
function outerShell(m,color){
  const sections=new Set(shell.map(row=>row[0]))
  for(const [axis,,r] of axles){
    for(let i=0;i<=22;i++)sections.add(axis+r*Math.cos(Math.PI*i/22))
    sections.add(axis-r-.002);sections.add(axis+r+.002)
  }
  const zs=[...sections].sort((a,b)=>a-b)
  const across=[0,.22,.46,.59,.68,.762,.83,.91,.968,1]
  const levels=[0,.19,.38,.63,.82,.94,1]
  for(const s of [-1,1]){
    const axis=[s,0,0]
    const section=z=>{
      const base=lowerEdge(z),edge=Math.max(base+.013,top(z,s)[1])
      return levels.map(t=>side(s,z,mix(base,edge,t)))
    }
    let prior=section(zs[0])
    for(let i=1;i<zs.length;i++){
      const z=zs[i],a=zs[i-1],row=section(z)
      for(let j=1;j<row.length;j++)
        face(m,[prior[j-1],row[j-1],row[j],prior[j]],axis,j===1&&lowerEdge(z)<.21?carbon:color,1)
      for(let j=1;j<across.length;j++){
        const u=s*across[j-1],v=s*across[j]
        face(m,[top(a,u),top(z,u),top(z,v),top(a,v)],up,color,1)
      }
      prior=row
    }
    for(const [axle,h,r] of axles){
      const rim=(a,k,d)=>side(s,axle+k*Math.cos(a),h+k*Math.sin(a),d)
      for(let j=1;j<=22;j++){
        const a=(j-1)*Math.PI/22,b=j*Math.PI/22
        const lipA=rim(a,r,.003),lipB=rim(b,r,.003)
        face(m,[rim(a,r+.027,.002),rim(b,r+.027,.002),lipB,lipA],axis,color,1)
        const innerA=[s*.68,lipA[1],lipA[2]],innerB=[s*.68,lipB[1],lipB[2]]
        face(m,[lipA,lipB,innerB,innerA],[0,-1,0],black)
        face(m,[innerA,innerB,[s*.68,.164,innerB[2]],[s*.68,.164,innerA[2]]],axis,recess)
      }
    }
    for(const dir of [-1,1]){
      const z=2.315*dir,w=sample(shell,z)[0]
      for(let j=1;j<across.length;j++){
        const u=s*across[j-1],v=s*across[j]
        for(const [lo,hi] of [[0,.28],[.28,.64],[.64,.87],[.87,1]]){
          const point=(f,k)=>end(dir,f*w,mix(.145,top(z,f)[1],k))
          face(m,[point(u,lo),point(v,lo),point(v,hi),point(u,hi)],
            [0,0,dir],lo===0?black:color,lo===0?0:1)
        }
      }
    }
  }
}
// Base width, roof-edge width and centre height of the copper-coated canopy.
const roof=[
  [-1.27,.683,.610,.679],[-1.12,.740,.634,.741],[-.89,.764,.637,.837],
  [-.63,.776,.629,.941],[-.390,.774,.615,1.034],[-.185,.770,.599,1.095],
  [.02,.765,.588,1.117],[.23,.751,.577,1.120],[.42,.729,.566,1.112],
  [.62,.707,.551,1.088],[.84,.664,.510,1.049],[1.03,.608,.449,1.008],
  [1.22,.534,.372,.966],[1.39,.446,.307,.920],[1.54,.335,.237,.866],
  [1.67,.255,.197,.838]
]
function roofTop(z,s,u,d=0){
  const [base,w,peak]=sample(roof,z)
  const blend=clamp(Math.min((z+1.27)/.24,(1.67-z)/.19),0,1)
  const x=s*u*mix(base,w,blend)
  const deck=top(z,x/sample(shell,z)[0])[1]+.003
  return [x,mix(deck,Math.max(deck,peak-.018*u*u-.034*u**5),blend)+d,z]
}
function roofSide(z,s,t,d=0){
  const [w]=sample(roof,z),base=top(z,w/sample(shell,z)[0])[1]+.003
  const [x,y]=roofTop(z,s,1)
  return [mix(s*w,x,t)+s*(.008*clamp((y-base)/.08,0,1)*Math.sin(t*Math.PI)+d),
    mix(base,y,t),z]
}
function cabin(m,color){
  const stations=roof.map(row=>row[0])
  for(const s of [-1,1]){
    const axis=[s,.35,0],across=[0,.30,.57,.76,.91,.974,1]
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i],z=(a+b)*.5
      for(let j=1;j<across.length;j++){
        const u=across[j-1],v=across[j],border=u>=.974
        face(m,[roofTop(a,s,u),roofTop(b,s,u),roofTop(b,s,v),roofTop(a,s,v)],up,
          border?seal:glass,border?0:43)
      }
      // Narrow side glass opens toward the roof between the front and rear sails.
      const bands=depth=>{
        const open=clamp((depth+1.23)/.68,0,1)*clamp((1.57-depth)/.52,0,1)
        return [0,.04,.04+.90*open,.058+.90*open,1]
      }
      const lo=bands(a),hi=bands(b)
      for(let j=1;j<lo.length;j++) {
        const pane=j===2&&z<1.54,sealBand=j===1||j===3
        const points=[roofSide(a,s,lo[j-1]),roofSide(b,s,hi[j-1]),roofSide(b,s,hi[j]),roofSide(a,s,lo[j])]
        const distinct=points.filter((p,k)=>Math.hypot(p[0]-points[(k+3)%4][0],
          p[1]-points[(k+3)%4][1],p[2]-points[(k+3)%4][2])>.000001)
        if(distinct.length>=3)face(m,distinct,axis,pane?glass:sealBand?seal:color,pane?43:sealBand?0:1)
      }
    }
    for(const z of [-.185,.62,1.54])
      outline(m,across.map(f=>roofTop(z,s,f,.002)),z===1.54?.0055:.0037,seal)
    outline(m,roof.slice(1,-1).map(([z])=>roofSide(z,s,.028,.002)),.0048,seal)
  }
}
function band(m,rows,point,normal,color,material=0){
  for(let i=1;i<rows.length;i++){
    const [x,lo,hi]=rows[i-1],[a,b,c]=rows[i]
    face(m,[point(x,lo),point(a,b),point(a,c),point(x,hi)],normal,color,material)
  }
}
function faceplate(m,dir,y,z){
  m.box(0,y,z-dir*.027,.546,.133,.052,black)
  face(m,[[-.259,y-.055,z],[.259,y-.055,z],[.259,y+.055,z],[-.259,y+.055,z]],
    [0,0,dir],'#e9ebe7')
}
function nozzle(m,point,normal,r){
  const cross=k=>oval(0,0,r*k,r*k,20)
  inset(m,point,normal,[[cross(1.32),-.034,black],[cross(1.20),-.012,'#444747',6],
    [cross(1.10),.004,gold,6],[cross(.98),.005,'#a39672',6],
    [cross(.86),-.005,'#51504b',6],[cross(.55),-.038,'#343538',6],[cross(.51),-.039,recess]])
}
function lightsAndAero(m,color){
  for(const s of [-1,1]){
    const front=(x,y,d)=>end(-1,s*x,y,d)
    const back=(x,y,d)=>end(1,s*x,y,d)
    const nose=point=>front(point[0],point[1],.029)
    // The DRL is one continuous narrow blade under the leading edge of the lid.
    const drl=[[0,.444],[.24,.445],[.47,.45],[.69,.452],[.80,.448],[.87,.435]]
    outline(m,drl.map(([x,y])=>front(x,y,.014)),.012,black)
    outline(m,drl.map(nose),.0055,'#e7f5ff',3)
    const lower=[[0,.152,.258],[.30,.15,.259],[.51,.154,.268],[.67,.172,.28],[.805,.201,.304],[.853,.237,.286]]
    band(m,lower,(x,y)=>front(x,y,.015),fore,carbon,1)
    outline(m,lower.map(([x,y])=>front(x,y,.040)),.010,black)
    const cover=[[.625,.318,.377],[.691,.320,.393],[.778,.336,.411],[.834,.367,.420]]
    band(m,cover,(x,y)=>front(x,y,.018),fore,recess)
    for(const x of [.704,.749]){
      const lamp=(u,v,d)=>front(x+u*.017,.356+v*.009,.021+d)
      inset(m,lamp,fore,[[oval(0,0,1,1,12),0,'#465052',6],[oval(0,0,.76,.78,12),.007,'#bdcad0',5]])
    }
    const noseSeam=[[-2.27,.85],[-2.13,.84],[-1.93,.815],[-1.70,.772],[-1.47,.741],[-1.26,.722]]
    outline(m,noseSeam.map(([z,u])=>top(z,s*u,.0025)),.003,'#565952')
    const inlet=(u,v,d)=>front(.407+u,.30+v,.018+d)
    nozzle(m,inlet,fore,.050)
    const lineY=x=>.768+.021*(x/.9)**2
    const tailX=[0,.19,.37,.55,.72,.82,.889,.918]
    const tailPoint=(x,h,d)=>back(x,lineY(x)+h,d)
    band(m,tailX.map(x=>[x,-.031,.019]),(x,h)=>tailPoint(x,h,.011),aft,'#241b1e',1)
    outline(m,tailX.map(x=>tailPoint(x,.001,.023)),.009,ruby,4)
    outline(m,tailX.map(x=>tailPoint(x,.014,.018)),.003,'#e85354',4)
    // Dark rear valance, gas outlets and diffuser strakes.
    const valance=[[0,.157,.514],[.25,.152,.503],[.43,.167,.495],[.62,.175,.506],[.78,.203,.533],[.874,.251,.552],[.895,.292,.496]]
    const diffuser=(x,y)=>{
      const point=back(x,y,.019)
      const swell=clamp((x-.20)/.19,0,1)*clamp((.90-x)/.10,0,1)
      point[2]=mix(point[2],2.273-.018*x*x,swell)
      return point
    }
    band(m,valance,diffuser,aft,carbon,1)
    for(let i=1;i<valance.length;i++){
      const a=valance[i-1],b=valance[i]
      for(const k of [1,2])
        face(m,[back(a[0],a[k],.017),back(b[0],b[k],.017),
          diffuser(b[0],b[k]),diffuser(a[0],a[k])],k===2?up:down,carbon,1)
    }
    outline(m,valance.map(([x,,y])=>back(x,y,.025)),.004,titanium,6)
    for(const x of [.515,.73]){
      const z=x<.6?2.31:2.29
      nozzle(m,(u,v,d)=>[s*x+u,.4+v,z+d],aft,.066)
    }
    for(const x of [.20,.41,.76]){
      const z=back(x,.182,.028)[2]
      face(m,[[s*x,.137,z-.40],[s*x,.118,z-.045],[s*x,.132,z+.018],[s*x,.233,z+.002],
        [s*x,.216,z-.31]],[s,0,0],black)
      m.beam([s*x,.122,z-.055],[s*x,.135,z+.017],.006,carbon)
    }
    // The folded active wing follows the rear deck from shoulder to shoulder.
    const wingRows=[0,.25,.48,.68,.80,.90,.956]
    const seam=u=>1.825+.194*u*u
    for(let i=1;i<wingRows.length;i++){
      const l=wingRows[i-1],r=wingRows[i]
      face(m,[top(seam(l),s*l,.007),top(seam(r),s*r,.007),
        top(2.292,s*r,.015),top(2.292,s*l,.015)],up,color,1)
    }
    outline(m,wingRows.map(u=>top(seam(u),s*u,.008)),.004,black)
    outline(m,[top(seam(.956),s*.956,.007),top(2.292,s*.956,.017)],.004,black)
    outline(m,wingRows.map(u=>top(2.30,s*u,.01)),.006,titanium,6)
  }
  faceplate(m,-1,plates[0],plates[1]);faceplate(m,1,plates[2],plates[3])
}
function flankDetails(m,s,color){
  const left=[s,0,0],at=(z,y,d=.008)=>side(s,z,y,d)
  const door=[[-.92,.698],[-.971,.635],[-.886,.444],[-.722,.302],[-.56,.275],
    [.04,.274],[.482,.297],[.69,.416],[.693,.639],[.566,.751]]
  outline(m,door.map(([z,y])=>at(z,y)),.0036,'#454643')
  outline(m,[...door.slice(-1).map(([z,y])=>at(z,y)),top(.493,s*.905,.003),roofSide(.46,s,.01,.002)],.0036,'#454643')
  const sill=[[-.996,.170,.207],[-.77,.155,.225],[-.30,.148,.219],[.26,.149,.223],[.63,.161,.26],[.934,.183,.297]]
  band(m,sill,(z,y)=>at(z,y,.018),left,carbon,1)
  outline(m,sill.map(([z,y])=>at(z,y,.027)),.008,black)
  // The repeater and the two side-view camera lenses share one narrow winglet.
  const blade=[[-.99,.596,.631],[-.93,.601,.65],[-.783,.616,.659],[-.644,.64,.661]]
  band(m,blade,(z,y)=>at(z,y,.033),left,black,1)
  outline(m,blade.map(([z,,y])=>at(z,y,.033)),.006,titanium,6)
  outline(m,[at(-.978,.618,.038),at(-.919,.63,.04)],.004,'#eab25c',5)
  for(const z of [-.872,-.825]){
    const lens=(u,v,d)=>at(z+u,.636+v,.037+d)
    inset(m,lens,left,[[oval(0,0,.014,.013,12),0,titanium,6],[oval(0,0,.010,.010,12),.004,'#192428',2]])
  }
  const grip=[at(.33,.712,.009),at(.44,.717,.009)]
  outline(m,grip,.0055,black)
  const sideStart=top(-1.04,s*.91,.002)
  outline(m,[sideStart,at(-.95,.698,.002)],.0027,tint(color,.70),1)
}
function underbody(m){
  const zs=[-2.303,-2.12,-1.799,-1.793,-1.017,-1.009,-.68,.67,.985,.990,1.802,1.806,2.10,2.298]
  const widthAt=z=>axles.some(([axis,,r])=>Math.abs(z-axis)<r+.004)?.684:side(1,z,.144)[0]
  for(let i=1;i<zs.length;i++){
    const a=zs[i-1],b=zs[i],wa=widthAt(a),wb=widthAt(b)
    for(const s of [-1,1]){
      face(m,[[0,.174,a],[s*wa,.161,curveEnd(a,1)],[s*wb,.161,curveEnd(b,1)],[0,.174,b]],down,carbon)
      if(wa>.70&&wb>.70)face(m,[[s*wa,.161,curveEnd(a,1)],side(s,a,.143),
        side(s,b,.143),[s*wb,.161,curveEnd(b,1)]],[s,-1,0],black)
    }
  }
  for(const s of [-1,1]){
    for(const z of [-1.96,1.99]){
      nozzle(m,(u,v,d)=>[s*.68+u,.152-d,z+v],down,.088)
    }
    outline(m,[[s*.593,.159,-1.47],[s*.63,.159,-1.05],[s*.636,.154,-.48],[s*.633,.154,.52],[s*.59,.156,1.57]],.008,'#525652')
    for(const z of [-1.17,-.65,.72,1.31])
      m.box(s*.46,.162,z,.032,.012,.032,titanium,6)
  }
  // Recessed fan blades, separate hubs and thin guards are visible during the roll.
  for(const z of [-.61,.63]){
    const fan=(u,v,d)=>[u,.137-d,z+v]
    const loop=r=>oval(0,0,r,r,36)
    inset(m,fan,down,[[loop(.393),-.008,'#4a4f50',6],[loop(.379),.004,titanium,6],
      [loop(.365),.007,black],[loop(.345),-.006,recess]])
    for(let i=0;i<11;i++){
      const a=i*2*Math.PI/11
      const blade=(turn,r,h)=>fan(r*Math.cos(a+turn),r*Math.sin(a+turn),h)
      face(m,[blade(.03,.077,.003),blade(.25,.249,.006),blade(.46,.337,.005),
        blade(.82,.314,0),blade(.46,.201,0),blade(.27,.08,0)],down,'#4c5152',6)
    }
    for(let i=0;i<9;i++){
      const a=i*2*Math.PI/9
      m.beam(fan(.086*Math.cos(a),.086*Math.sin(a),.012),
        fan(.357*Math.cos(a),.357*Math.sin(a),.012),.0045,'#62645e',6)
    }
    inset(m,fan,down,[[loop(.096),.008,carbon],[loop(.077),.019,'#8f9290',6],[loop(.043),.024,'#545955',6]])
  }
}
export const roadster={name:'로드스터 로켓',make:'테슬라',year:'2026 · Rocket',spec,plates,
  tuning:[102.8,13.8,1.17],mass:1780,hood:1.07,
  build(m,color='#eeefeb'){
    outerShell(m,color);cabin(m,color)
    for(const side of [-1,1])flankDetails(m,side,color)
    lightsAndAero(m,color);underbody(m)
  }
}

// Local origin is the rear deck at (0, .83, 2.05). The retracting spars
// disappear inside the car as the wing returns to its flush position.
export function buildRoadsterWing(m,color='#eeefeb'){
  const offset=p=>[p[0],p[1]-.83,p[2]-2.05]
  const sections=[-.956,-.89,-.75,-.53,-.29,0,.29,.53,.75,.89,.956]
  const ring=u=>{
    const fore=1.825+.194*u*u,rear=2.295
    return [[fore,-.007],[fore+.018,.007],[mix(fore,rear,.32),.020],[rear,.010],
      [rear,-.008],[mix(fore,rear,.42),-.025],[fore+.016,-.015]].map(([z,y])=>offset(top(z,u,y)))
  }
  /** @type {Array<[number,number,number[],string,number?]>} */
  const panels=[[0,1,[0,.2,-1],color,1],[1,2,up,color,1],[2,3,up,color,1],
    [3,4,aft,carbon,1],[4,5,down,carbon],[5,6,down,carbon],[6,0,fore,black]]
  let previous=ring(sections[0])
  face(m,previous.slice(),[-1,0,0],titanium,6)
  for(const u of sections.slice(1)){
    const row=ring(u)
    for(const [a,b,d,col,mat] of panels)
      face(m,[previous[a],row[a],row[b],previous[b]],d,col,mat)
    previous=row
  }
  face(m,previous.slice(),[1,0,0],titanium,6)
  for(const s of [-1,1]){
    const x=s*.54
    m.beam([x,-.375,-.042],[x,-.147,-.011],.028,carbon)
    m.beam([x,-.156,-.012],[x,-.012,.009],.018,titanium,6)
    m.beam([x,-.286,.034],[x,-.015,.073],.012,'#555957',6)
    m.box(x,-.017,.042,.14,.032,.156,black)
  }
}
