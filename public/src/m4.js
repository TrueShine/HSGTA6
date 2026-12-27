// Original G82 Competition coupe, in metres. The longitudinal axis points aft.
// Korean-market envelope and wheelbase, separate front/rear tyre sizes.
import {face,outline,oval,inset} from './british-grand.js'
import {tint} from './mesh.js'
import {clamp,mix} from './math.js'

const spec={length:4.795,width:1.885,height:1.400,axleFront:1.5325,axleRear:1.3225,
  track:1.617,rearTrack:1.605,radius:.33755,rearRadius:.3395}
const plates=[.425,-2.393,.687,2.312]
const upper=[0,1,0],fore=[0,0,-1],aft=[0,0,1]
const black='#101318',joint='#17191c',carbon='#25282c',smoke='#222834',alloy='#a8b1b9'
const beam='#e6f5ff',laser='#ff2434',ink='#080b0f',blue='#188bd9'
const mixRow=(rows,t)=>{
  let i=1
  while(i<rows.length-1&&rows[i][0]<t)i++
  const a=rows[i-1],b=rows[i],u=clamp((t-a[0])/(b[0]-a[0]),0,1)
  return a.slice(1).map((v,j)=>mix(v,b[j+1],u))
}
// Longitudinal stations: half-width, upper character line, cowl / boot height.
const skin=[[-2.358,.854,.725,.751],[-2.29,.884,.743,.778],[-2.18,.911,.766,.804],
  [-2.05,.922,.789,.839],[-1.89,.933,.817,.873],[-1.715,.940,.837,.895],
  [-1.53,.941,.847,.911],[-1.36,.934,.845,.924],[-1.17,.921,.840,.934],
  [-1.00,.907,.837,.943],[-.83,.899,.834,.945],[-.59,.894,.834,.949],
  [-.24,.892,.840,.954],[.09,.894,.848,.963],[.39,.901,.859,.975],
  [.64,.917,.872,.992],[.85,.933,.886,1.010],[1.09,.940,.899,1.026],
  [1.31,.9425,.911,1.034],[1.54,.940,.918,1.035],[1.74,.935,.919,1.026],
  [1.98,.921,.912,1.015],[2.14,.900,.901,1.008],[2.275,.878,.885,1.001],[2.35,.847,.871,.993]]
const ends=[skin[0][0],skin.at(-1)[0]]
const wells=[[-spec.axleFront,spec.radius,.383],[spec.axleRear,spec.rearRadius,.385]]
const nose=[[.12,.036],[.18,.019],[.28,.010],[.42,0],[.52,.003],[.60,.015],[.74,.052],[.90,.095]]
const tail=[[.12,.075],[.25,.045],[.34,.018],[.45,0],[.53,.01],[.58,.041],[.64,.076],[.76,.078],[.84,.074],[1,.103]]
function setback(dir,x,y){
  const q=Math.abs(x)/.94
  return mixRow(dir<0?nose:tail,y)[0]+(dir<0?.128:.095)*q*q+(dir<0?.186:.164)*q**5
}
const end=(dir,x,y,d=0)=>[x,y,ends[dir<0?0:1]-dir*(setback(dir,x,y)-d)]
function bodyPoint(x,y,z){
  const dir=Math.sign(z),k=clamp((Math.abs(z)-1.95)/(Math.abs(ends[z<0?0:1])-1.95),0,1)
  return [x,y,z-dir*k*k*setback(dir,x,y)]
}
function flank(sign,z,y,d=0){
  const [w,belt]=mixRow(skin,z)
  const t=clamp((y-.14)/(belt-.14),0,1)
  const mid=clamp(Math.min((z+1.23)/.42,(1.13-z)/.45),0,1)
  const [tuck,dent]=mixRow([[0,.076,.006],[.094,.046,.009],[.17,.034,.012],[.26,.027,.028],
    [.42,.018,.035],[.72,.006,.016],[.86,.002,.004],[.94,0,0],[1,.003,0]],t)
  return bodyPoint(sign*(w-tuck-dent*mid+d),y,z)
}
function bonnet(z,u,d=0){
  const [w,belt,crown]=mixRow(skin,z),r=Math.abs(u)
  const main=mixRow([[0,crown],[.38,crown-.002],[.61,crown-.008],[.79,crown-.017],
    [.876,crown-.028],[.953,mix(crown,belt,.46)],[1,belt]],r)[0]
  const length=clamp(Math.min((-z-1)/.23,(z+2.345)/.17),0,1)
  const channel=.16+clamp((z+2.35)/1.36,0,1)*.12
  const fold=mixRow([[-1,0],[-.12,0],[-.039,-.019],[.025,-.019],[.071,.011],[.21,0],[1,0]],r-channel)[0]
  return bodyPoint(u*(w-.003),main+length*fold+d,z)
}
function shell(m,color){
  const sections=new Set(skin.map(row=>row[0]))
  for(const [z,,r] of wells){
    for(let j=0;j<=20;j++)sections.add(z+r*Math.cos(Math.PI*j/20))
    sections.add(z-r-.006);sections.add(z+r+.006)
  }
  const rows=[...sections].sort((a,b)=>a-b)
  const heights=[0,.058,.126,.185,.274,.419,.615,.763,.873,.95,1]
  const across=[0,.09,.15,.20,.27,.33,.38,.48,.61,.71,.79,.83,.876,.921,.953,.983,1]
  for(const s of [-1,1]){
    const side=[s,0,0]
    const band=z=>{
      let base=.143
      for(const [axle,h,r] of wells){
        const dx=z-axle
        if(Math.abs(dx)<r+1e-7)base=h+Math.sqrt(Math.max(0,r*r-dx*dx))
      }
      return heights.map(t=>flank(s,z,mix(base,mixRow(skin,z)[1],t)))
    }
    let prev=band(rows[0])
    for(const z of rows.slice(1)){
      const row=band(z)
      for(let i=1;i<row.length;i++)face(m,[prev[i-1],row[i-1],row[i],prev[i]],side,color,1)
      prev=row
    }
    for(const [axle,h,r] of wells){
      const arc=(a,k,d)=>flank(s,axle+k*Math.cos(a),h+k*Math.sin(a),d)
      let previous
      for(let j=0;j<=20;j++){
        const a=j*Math.PI/20
        const p=arc(a,r+.043,.001),q=arc(a,r+.018,.008),lip=arc(a,r,.004)
        const inner=[s*.64,lip[1],lip[2]],low=[s*.64,.148,lip[2]]
        const stack=[p,q,lip,inner,low]
        if(previous)for(let k=0;k<4;k++)face(m,[previous[k],stack[k],stack[k+1],previous[k+1]],k===2?[0,-1,0]:side,
          k<2?color:k===2?'#26282a':'#151719',k<2?1:0)
        previous=stack
      }
    }
    for(let i=1;i<skin.length;i++){
      const a=skin[i-1][0],b=skin[i][0]
      for(let j=1;j<across.length;j++){
        const u=s*across[j-1],v=s*across[j]
        face(m,[bonnet(a,u),bonnet(a,v),bonnet(b,v),bonnet(b,u)],upper,color,1)
      }
    }
    for(const dir of [-1,1]){
      const z=ends[dir<0?0:1],belt=mixRow(skin,z)[1]
      const section=u=>heights.map(t=>{
        const y=mix(.143,bonnet(z,u)[1],t)
        return end(dir,u*flank(1,z,Math.min(y,belt))[0],y)
      })
      let last=section(0)
      for(const u of across.slice(1)){
        const row=section(u*s)
        for(let j=1;j<row.length;j++){
          const panel=[last[j-1],row[j-1],row[j],last[j]]
          face(m,panel,[0,0,dir],color,1)
        }
        last=row
      }
    }
  }
  m.box(0,.153,0,1.28,.049,4.36,black)
}

// Roof crown and shoulder width along the windscreen, roof and backlight.
const roof=[[-1.065,.942,.795],[-.995,.983,.781],[-.81,1.088,.752],[-.61,1.202,.717],
  [-.38,1.309,.676],[-.277,1.349,.653],[-.205,1.37,.641],[-.08,1.387,.632],
  [.19,1.40,.627],[.37,1.398,.627],[.54,1.389,.631],[.74,1.365,.643],
  [.853,1.344,.654],[.97,1.318,.668],[1.14,1.264,.685],[1.31,1.202,.703],
  [1.55,1.11,.729],[1.70,1.065,.743],[1.82,1.024,.752]]
function canopy(z,u,d=0){
  const [peak,w]=mixRow(roof,z),[,,crown]=mixRow(skin,z)
  const f=clamp((peak-crown)/.155,0,1),r=Math.abs(u)
  const rib=clamp(Math.min((z+.22)/.19,(.88-z)/.22),0,1)*.006*Math.sin(r*6.4)**2
  const base=bonnet(z,u*.889)
  return [mix(base[0],w*u,f),peak-mix(crown-base[1],.058*r**2.5,f)-rib+d,z]
}
function sideGlass(s,z,t,out=0){
  const a=bonnet(z,s*.889),b=canopy(z,s)
  return [mix(a[0],b[0],t)+s*(out+.012*Math.sin(t*Math.PI)),mix(a[1],b[1],t),z]
}
function cabin(m,color){
  const glass='#2b3a4c'
  const uvals=[0,.16,.31,.48,.62,.76,.86,.908,.93,.953,1]
  for(const s of [-1,1]){
    const side=[s,0,0]
    for(let i=1;i<roof.length;i++){
      const a=roof[i-1][0],b=roof[i][0],mid=(a+b)*.5
      const window=(mid<-.277&&mid>-.995)||(mid>.853&&mid<1.70)
      for(let j=1;j<uvals.length;j++){
        const l=uvals[j-1],r=uvals[j],u=l*s,v=r*s
        const glassPane=window&&r<=.908
        const roofPanel=!window&&mid>=-.277&&mid<=.853&&r<=.93
        const seal=window&&l>=.908&&r<=.93
        const paint=glassPane?glass:seal?black:roofPanel?'#20242a':color
        face(m,[canopy(a,u),canopy(a,v),canopy(b,v),canopy(b,u)],upper,paint,glassPane?2:seal?0:1)
      }
      const steps=[0,.28,.62,1]
      for(let j=1;j<steps.length;j++){
        const l=steps[j-1],r=steps[j]
        face(m,[sideGlass(s,a,l),sideGlass(s,b,l),sideGlass(s,b,r),sideGlass(s,a,r)],side,color,1)
      }
    }
    // Split a single long coupé window at the black B pillar. A low, forward
    // notch in the quarter light forms the return at the foot of the C pillar.
    const panes=[[-.83,.23,.38],[-.72,.116,.62],[-.58,.082,.738],[-.38,.061,.826],
      [-.23,.057,.864],[-.06,.054,.88],[.20,.054,.885],[.39,.054,.877],[.436,.056,.873],
      [.508,.060,.866],[.736,.067,.844],[.922,.083,.802],[1.066,.112,.752],
      [1.158,.154,.697],[1.242,.313,.63],[1.302,.446,.548]]
    const p=(row,h,d)=>sideGlass(s,row[0],mix(row[1],row[2],h),d)
    for(let i=1;i<panes.length;i++){
      const a=panes[i-1],b=panes[i],pillar=i===8||i===9
      for(const [lo,hi] of [[0,.5],[.5,1]]){
        face(m,[p(a,lo,.009),p(b,lo,.009),p(b,hi,.009),p(a,hi,.009)],side,pillar?black:glass,pillar?1:2)
      }
    }
    outline(m,panes.map(row=>p(row,0,.013)).concat(panes.slice().reverse().map(row=>p(row,1,.013))),.011,black,1,true)
    outline(m,panes.slice(0,-3).map(row=>p(row,0,.021)),.0032,'#6f7880',6)
    outline(m,roof.filter(r=>r[0]>=-.277&&r[0]<=.853).map(r=>canopy(r[0],s*.95,.002)),.005,joint)
    for(const z of [-.995,-.277,.853,1.7])
      outline(m,uvals.slice(0,9).map(r=>canopy(z,r*s,.004)),.006,black)
    for(let i=0;i<9;i++){
      const z=.967+i*.081
      outline(m,[0,.32,.65,.849].map(t=>canopy(z,s*t,.002)),.00125,'#604339')
    }
    face(m,[canopy(.884,0,.003),canopy(.884,s*.245,.003),canopy(.911,s*.244,.003),canopy(.911,0,.003)],upper,laser,4)
    // The A-pillar mounting blade and swept double arms carry the dark mirror.
    m.beam([s*.79,.946,-.777],[s*.932,1.016,-.709],.026,black,1)
    m.beam([s*.775,1.033,-.658],[s*.929,1.077,-.695],.012,black,1)
    const rim=oval(.974,1.049,.116,.057,12,.71)
    const mirror=(u,v,d)=>[s*u,v,-.654+d+(u-.964)*.22]
    inset(m,mirror,aft,[[rim,0,black,1],[oval(.976,1.048,.098,.044,12,.72),.005,black,1],
      [oval(.976,1.048,.095,.041,12,.7),.006,'#879aa8',2]])
    inset(m,mirror,fore,[[rim,0,black,1],[oval(.976,1.05,.106,.055,12,.77),-.072,black,1],
      [oval(.978,1.05,.078,.028,12,.82),-.113,carbon,1]])
    m.beam(mirror(.968,1.038,-.114),mirror(1.071,1.04,-.083),.004,alloy,6)
    face(m,[[s*.018,1.386,.53],[s*.01,1.464,.695],[s*.036,1.374,.757]],side,color,1)
  }
  face(m,[[-.018,1.386,.53],[.018,1.386,.53],[.01,1.464,.695],[-.01,1.464,.695]],fore,color,1)
  face(m,[[-.036,1.374,.757],[.036,1.374,.757],[.01,1.464,.695],[-.01,1.464,.695]],aft,color,1)
}

function flankDetails(m,s,color){
  const side=[s,0,0],point=(z,h,d=.007)=>flank(s,z,h,d)
  const door=[[-.84,.831],[-.927,.712],[-.93,.54],[-.929,.347],[-.912,.267],[-.855,.235],[-.462,.228],
    [.035,.227],[.48,.229],[.579,.257],[.59,.32],[.549,.532],[.511,.76],[.496,.859]]
  const edge=(z,u)=>bonnet(z,s*u,.004)
  outline(m,[edge(-.774,.889),edge(-.795,.948),...door.map(([z,y])=>point(z,y)),edge(.477,.954),edge(.459,.889)],.0031,joint)
  const gill=[[-1.135,.75],[-.956,.78],[-.971,.64],[-1.115,.379],[-1.083,.621]]
  face(m,gill.map(([z,h])=>point(z,h,.015)),side,ink)
  face(m,[point(-1.111,.724,.025),point(-.96,.753,.025),point(-.976,.723,.028),point(-1.09,.698,.025)],side,carbon,6)
  for(let i=0;i<3;i++){
    const z=-1.062+.016*i
    face(m,[point(z,.74,.031),point(z+.014,.742,.031),point(z-.001,.719,.031),point(z-.015,.717,.031)],side,[blue,'#234799',laser][i])
  }
  const contour=[[-1.14,.156,.024],[-1.062,.238,.044],[-.749,.198,.059],[-.26,.191,.068],
    [.26,.189,.07],[.713,.201,.058],[.904,.255,.039],[.936,.17,.031]]
  for(let i=1;i<contour.length;i++){
    const [z,h,d]=contour[i-1],[v,k,e]=contour[i]
    face(m,[point(z,h),point(v,k),point(v,.169,e),point(z,.169,d)],side,tint(color,.86),1)
    face(m,[point(z,.169,d),point(v,.169,e),point(v,.118,e-.004),point(z,.118,d-.004)],side,black,1)
  }
  inset(m,point,side,[[oval(.323,.762,.109,.038,16,.8),.005,color,1],
    [oval(.323,.762,.094,.027,16,.82),.009,tint(color,.53),1]])
  m.obox(s*.908,.775,.32,.038,.032,.166,1,0,color,1)
  m.box(s*.929,.774,.367,.002,.015,.029,joint)
  outline(m,[edge(-2.357,.795),...skin.filter(([z])=>z>-2.357&&z<-1.0).map(([z])=>edge(z,.795)),edge(-1,.886)],.0023,joint)
  if(s===1)outline(m,oval(1.65,.828,.104,.067,22,.54).map(([z,y])=>point(z,y,.006)),.003,joint,0,true)
}

// Narrow strips follow the wrap of the bumpers. A flat lamp or grille inset
// would either bury one end in the paint or hang away from the other.
function band(m,point,dir,rows,d,color,mat=0){
  for(let i=1;i<rows.length;i++){
    const [x,y,t]=rows[i-1],[a,b,c]=rows[i]
    const n=Math.ceil(Math.max(t-y,c-b)/.09)
    for(let j=0;j<n;j++){
      const v=j/n,w=(j+1)/n
      face(m,[point(x,mix(y,t,v),d),point(a,mix(b,c,v),d),
        point(a,mix(b,c,w),d),point(x,mix(y,t,w),d)],dir,color,mat)
    }
  }
}
function licence(m,dir,y,z){
  m.box(0,y,z-.017*dir,.545,.133,.032,black)
  face(m,[[-.261,y-.056,z],[.261,y-.056,z],[.261,y+.056,z],[-.261,y+.056,z]],[0,0,dir],'#f0efea')
}
function badge(m,dir,y,z,tilt=0){
  const axis=[0,tilt,dir],p=(a,b,d)=>[a,y+b+tilt*d,z+dir*(d-tilt*b)]
  inset(m,p,axis,[[oval(0,0,.048,.048),0,black],[oval(0,0,.045,.045),.003,alloy,6],
    [oval(0,0,.041,.041),.004,black],[oval(0,0,.029,.029),.0046,'#edf0ea']])
  for(const k of [0,Math.PI]){
    const points=[p(0,0,.005)]
    for(let j=0;j<=6;j++)points.push(p(Math.cos(k+j*Math.PI/12)*.029,Math.sin(k+j*Math.PI/12)*.029,.005))
    face(m,points,axis,blue)
  }
}
function emblem(m,dir,x,y){
  const p=(u,v,d=.024)=>end(dir,x+dir*u,y+v,d)
  for(let i=0;i<3;i++){
    const a=i*.014
    face(m,[p(a,0),p(a+.012,0),p(a+.025,.028),p(a+.013,.028)],[0,0,dir],[blue,'#26439d',laser][i])
  }
  for(const row of [[[.044,0],[.057,.028],[.065,.028],[.064,.005],[.077,.028],[.085,.028],[.077,0]],
    [[.109,0],[.117,.028],[.111,.028],[.088,.009],[.122,.009]]])
    outline(m,row.map(([u,v])=>p(u,v)),.0032,'#bfc5c6',6)
}
function front(m,color){
  for(const s of [-1,1]){
    const p=(x,y,d=.01)=>end(-1,s*x,y,d)
    const strip=(rows,d,c,mat=0)=>band(m,p,fore,rows,d,c,mat)
    const line=(rows,r,d,c,mat=0)=>outline(m,rows.map(([x,y])=>p(x,y,d)),r,c,mat)
    // Two tall, separate kidneys. Each louvre has a bright upper facet, a
    // dark front and small recessed vertical vanes behind it.
    const grille=[[.012,.215,.646],[.028,.185,.684],[.081,.171,.703],[.16,.179,.707],
      [.277,.192,.702],[.332,.221,.693],[.359,.326,.677],[.381,.537,.657],[.392,.577,.635]]
    const edges=grille.map(([x,a,b])=>[x,a]).concat(grille.slice().reverse().map(([x,a,b])=>[x,b]))
    strip(grille,.013,ink)
    outline(m,edges.map(([x,y])=>p(x,y,.022)),.009,black,1,true)
    for(let i=0;i<8;i++){
      const x=.05+i*.039,bot=.194+.045*(x/.34)**2
      line([[x,bot],[x,.42],[x,.54],[x,.674]],.0025,.017,'#1d2023')
    }
    for(let i=0;i<9;i++){
      const y=.218+i*.054,limit=mixRow([[.218,.298],[.27,.337],[.422,.354],[.59,.378],[.655,.355]],y)[0]
      const w=[.028,.11,.21,limit]
      strip(w.map(x=>[x,y-.007+x*.028,y+.009+x*.028]),.023,'#33363c',1)
      strip(w.map(x=>[x,y+.009+x*.028,y+.012+x*.028]),.026,'#55595c',6)
    }
    // Outboard air curtains taper up to the lens. A painted blade separates
    // the two openings above a dark projecting chin spoiler.
    strip([[.358,.196,.227],[.398,.19,.423],[.44,.194,.493],[.54,.202,.477],
      [.66,.215,.447],[.735,.225,.42],[.79,.25,.358],[.805,.277,.297]],.016,black)
    for(let i=0;i<4;i++){
      const y=.237+i*.047
      line([[.409,y],[.524,y+.004],[.641,y+.009],[.754-i*.02,y+.013]],.005,.027,'#343940',6)
    }
    strip([[.575,.51,.528],[.69,.45,.53],[.752,.37,.557],[.803,.304,.578],[.829,.429,.558]],.024,joint,1)
    line([[.434,.498],[.56,.482],[.66,.454],[.736,.407],[.794,.318]],.013,.035,tint(color,1.14),1)
    strip([[0,.11,.162],[.2,.113,.156],[.38,.122,.161],[.56,.13,.168],[.72,.132,.189],[.813,.159,.228]],.034,black,1)
    line([[0,.116],[.18,.119],[.38,.124],[.55,.13],[.73,.143],[.818,.166]],.009,.044,carbon,6)
    const eye=[[.391,.596,.635],[.426,.57,.664],[.51,.559,.686],[.60,.564,.698],[.70,.578,.714],
      [.767,.602,.726],[.809,.636,.727],[.844,.691,.718]]
    strip(eye,.016,ink)
    strip(eye.slice(1,-1).map(([x,y,t])=>[x,y+.01,t-.012]),.02,smoke,2)
    for(const [x,y] of [[.488,.616],[.65,.636]]){
      inset(m,p,fore,[[oval(x,y,.05,.037,14),.023,black],[oval(x,y,.041,.031,14),.028,'#637583',6],
        [oval(x,y,.035,.028,14),.029,'#25313c',2],[oval(x,y,.021,.013,14),.032,'#59697b',5]])
      line([[x+.026,y-.036],[x+.063,y+.04],[x+.103,y+.042]],.0074,.032,beam,3)
      line([[x+.023,y-.032],[x+.018,y-.019]],.004,.032,beam,3)
    }
    line([[.427,.662],[.532,.681],[.653,.699],[.75,.712],[.826,.716]],.005,.026,'#778993',6)
  }
  badge(m,-1,.735,-2.326,.64)
  emblem(m,-1,-.218,.560)
  licence(m,-1,plates[0],plates[1])
}

function rear(m){
  for(const s of [-1,1]){
    const p=(x,y,d=.01)=>end(1,s*x,y,d)
    const strip=(rows,d,c,mat=0)=>band(m,p,aft,rows,d,c,mat)
    const line=(rows,r,d,c,mat=0)=>outline(m,rows.map(([x,y])=>p(x,y,d)),r,c,mat)
    // The dark lip follows the double curvature of the boot lid.
    const lip=[0,.18,.39,.51,.63,.73,.807]
    const at=x=>bonnet(2.313,s*x/.86,.014)
    for(let i=1;i<lip.length;i++){
      const a=at(lip[i-1]),b=at(lip[i])
      const top=v=>[v[0],v[1]+.034-.027*v[0]**2,v[2]+.047]
      face(m,[a,b,top(b),top(a)],upper,carbon,1)
      face(m,[top(a),top(b),p(lip[i],b[1]-.017,.006),p(lip[i-1],a[1]-.017,.006)],aft,black,1)
    }
    line([[0,.557],[.22,.557],[.367,.561],[.493,.576],[.58,.62],[.603,.687],[.593,.854],[.584,.942]],.0035,.013,joint)
    const housings=[[.232,.799,.836],[.291,.765,.85],[.404,.746,.856],[.489,.738,.86],[.593,.705,.866],
      [.676,.684,.872],[.747,.708,.873],[.804,.748,.866],[.838,.794,.855]]
    strip(housings,.017,'#270e18',1)
    strip(housings.slice(1).map(([x,a,b])=>[x,a+.012,b-.012]),.021,'#4a1421',2)
    line([[.25,.82],[.374,.826],[.501,.833],[.61,.837],[.727,.838],[.834,.829]],.009,.035,laser,4)
    // Three raked filaments loop back into a single continuous red blade.
    for(let j=0;j<3;j++){
      const x=.383+j*.114,y=.775-j*.016
      line([[x-.088,y+.013],[x-.048,y],[x+.003,y-.003],[x+.062,.808-j*.004],[x+.097,.827]],
        .006,.033+j*.001,laser,4)
    }
    line([[.604,.725],[.67,.713],[.733,.729],[.79,.772],[.81,.806],[.77,.809],[.708,.752]],.008,.036,laser,4)
    line([[.653,.763],[.719,.777],[.759,.802]],.006,.033,'#d5ced2',5)
    line([[.563,.704],[.559,.791],[.552,.859]],.003,.038,black)
    strip([[.735,.278,.315],[.766,.27,.533],[.808,.287,.565],[.83,.31,.508]],.02,black,1)
    line([[.779,.315],[.787,.452],[.795,.543]],.008,.025,'#a71925',4)
    const low=[[0,.112,.349],[.179,.115,.358],[.289,.121,.381],[.423,.126,.391],
      [.55,.143,.35],[.643,.137,.248],[.767,.158,.217],[.81,.177,.198]]
    strip(low,.021,carbon,1)
    strip(low.slice(0,-1).map(([x,y,t])=>[x,y+.014,t-.032]),.026,ink)
    line(low.map(([x,,t])=>[x,t]),.009,.028,black,1)
    for(const x of [.068,.192,.557]){
      const a=p(x,.286,.032),b=p(x,.122,.06)
      m.beam(a,b,.012,carbon,6)
      m.box(a[0],.131,b[2]-.112,.025,.075,.245,carbon,1)
    }
    // Four inset pipes. Lip, bore and heat-darkened rear wall are separate.
    for(const x of [.301,.426]){
      const z=x<.4?2.38:2.355
      const pipe=(u,v,d)=>[s*u,v,z+d]
      const ring=r=>oval(x,.236,r,r,20)
      inset(m,pipe,aft,[[ring(.058),-.10,black],[ring(.058),0,'#444a52',6],
        [ring(.054),.006,alloy,6],[ring(.047),.006,'#686e75',6],[ring(.045),-.002,'#17191a'],
        [ring(.044),-.041,ink]])
    }
  }
  badge(m,1,.858,2.286,.10)
  emblem(m,1,.37,.889)
  licence(m,1,plates[2],plates[3])
}

export const m4={name:'M4 컴페티션',make:'BMW',year:'2025 · G82',spec,plates,
  tuning:[69.44,9.45,1.10],mass:1920,hood:1.32,
  build(m,color){
    shell(m,color);cabin(m,color)
    for(const s of [-1,1])flankDetails(m,s,color)
    front(m,color);rear(m)
  }}
