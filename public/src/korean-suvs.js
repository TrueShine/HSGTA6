// Original metre-scale bodywork. X points right, Y up and the nose faces -Z.
// Wheel rotation and registration lettering are shared with the traffic renderer.
import {tint} from './mesh.js'

const paint=1, glass=2, drl=3, stop=4, headlight=5, metal=6
const rubber='#202428', moulding='#34393c', satin='#a3a9a9', polished='#c4cbd0'
const housing='#252e33', lens='#e3f0ec', tail='#cc3036'
const clamp=value=>Math.max(0,Math.min(1,value))
const mix=(a,b,f)=>a+(b-a)*f

const noseDepth=[[.17,.135],[.325,.050],[.45,.006],[.61,.004],[.79,.022],[.98,.033],[1.15,.040]]
const rearDepth=[[.17,.160],[.325,.065],[.415,.009],[.51,.004],[.59,.051],[.69,.064],[.81,.055],[.94,.038],[1.16,.065]]

// Sample the belt, bonnet and deck independently of the cabin and wheel arches.
// Station rows run from front to back as fractions of the half length.
const shapes={
  santafe:{
    shell:[[-1,.88,.984,1.016],[-.92,.978,1.008,1.04],[-.70,1,1.044,1.065],[-.37,.981,1.068,1.086],
      [.15,.980,1.086,1.10],[.63,1,1.095,1.109],[.90,.985,1.103,1.113],[1,.931,1.079,1.095]],
    cabin:[[-.468, .012],[-.401,.23],[-.265,.85],[-.213,.989],[-.12,1],[.59,1],[.829,.99],[.894,.943],[.932,.49],[.96,.02]],
    sideWindows:[[-.423,-.233,.026,.020],[.060,.055,.522,.525],[.565,.564,.907,.856]],
    doors:[-.420,.043,.543],handles:[-.055,.438],wrap:.141,skirt:.222,arch:.045,archPower:3.25,clad:.070,
    roofDrop:.045,roofWidth:.84,rails:[-.245,.871],face:santaFeFaces
  },
  sorento:{
    shell:[[-1,.85,.851,.893],[-.94,.957,.924,.942],[-.73,1,.99,1.008],[-.40,.981,1.023,1.041],
      [.17,.978,1.037,1.058],[.59,1,1.095,1.116],[.86,.985,1.129,1.143],[1,.897,1.096,1.119]],
    cabin:[[-.458,.004],[-.405,.20],[-.266,.75],[-.171,.962],[-.072,1],[.46,.998],[.657,.961],[.753,.921],[.840,.626],[.945,.018]],
    sideWindows:[[-.406,-.160,.086,.104],[.122,.133,.530,.554],[.566,.593,.876,.766]],
    doors:[-.403,.113,.548],handles:[.013,.443],wrap:.196,skirt:.213,arch:.044,archPower:2,clad:.052,
    roofDrop:.028,roofWidth:.80,rails:[-.157,.735],face:sorentoFaces
  },
  carnival:{
    shell:[[-1,.878,.935,.967],[-.91,.967,.964,.986],[-.7,.993,1.006,1.022],[-.4,.993,1.022,1.034],
      [.19,.998,1.036,1.047],[.64,1,1.048,1.064],[.895,.99,1.067,1.080],[1,.926,1.043,1.068]],
    cabin:[[-.519,.010],[-.454,.256],[-.294,.810],[-.216,.967],[-.11,1],[.62,.997],[.82,.971],[.89,.939],[.935,.629],[.98,.025]],
    sideWindows:[[-.453,-.241,-.027,-.031],[.011,.012,.443,.505],[.573,.528,.927,.866]],
    doors:[-.442,-.009,.487],handles:[-.071,.049],wrap:.168,skirt:.200,arch:.036,archPower:2,clad:.035,
    roofDrop:.039,roofWidth:.839,rails:[-.208,.855],face:carnivalFaces
  }
}

function sample(rows,z){
  let i=1
  while(i<rows.length-1&&z>rows[i][0])i++
  const a=rows[i-1],b=rows[i],f=clamp((z-a[0])/(b[0]-a[0]))
  return a.slice(1).map((v,k)=>mix(v,b[k+1],f))
}

// Correct mirrored parts and non-planar quads against the intended outside face.
function panel(m,points,outward,color,material=0){
  const a=points[0],b=points[1],d=points.at(-1)
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2]
  if((uy*vz-uz*vy)*outward[0]+(uz*vx-ux*vz)*outward[1]+(ux*vy-uy*vx)*outward[2]<0)points.reverse()
  if(points.length===4)m.quad(...points,color,material)
  else for(let i=1;i+1<points.length;i++)m.tri(points[0],points[i],points[i+1],color,material)
}

function shellGeometry(m,g,color){
  const {spec,shape,half,section,skinZ,archAt}=g
  const stations=new Set(shape.shell.map(row=>row[0]*half))
  const axles=[-spec.axleFront,spec.axleRear],well=spec.radius+shape.arch
  for(const axle of axles){
    for(let i=0;i<=14;i++)stations.add(axle+well*Math.cos(Math.PI*i/14))
    for(const side of [-1,1])stations.add(axle+side*(well+.012))
  }
  const ordered=[...stations].sort((a,b)=>a-b)
  const shellColors=[rubber,moulding,tint(color,.83),tint(color,.95),color,color,tint(color,.99),color]
  for(const side of [-1,1]){
    function cross(z){
      const [w,belt,top]=section(z),bottom=archAt(z)
      const cladTop=Math.min(belt-.052,bottom+shape.clad)
      const crest=Math.max(cladTop+.015,belt-.12)
      return [[.917,bottom],[.991,bottom+.002],[1,cladTop],[.988,mix(cladTop,crest,.51)],[1,crest],
        [.979,belt-.018],[.93,belt],[.67,top+.009],[0,top]]
        .map(([j,y])=>[side*w*j,y,skinZ(z,j,y)])
    }
    let prev=cross(ordered[0])
    for(const z of ordered.slice(1)){
      const next=cross(z)
      for(let i=0;i<4;i++)panel(m,[prev[i],next[i],next[i+1],prev[i+1]],[side,i>4?1:.03,0],shellColors[i],i<2?0:paint)
      prev=next
    }
    // The wheel cutouts only change the lower fenders. Keep long flat shoulder
    // and hood panels independent of the finer wheel-arch subdivision.
    prev=cross(ordered[0])
    for(const [u] of shape.shell.slice(1)){
      const next=cross(u*half)
      for(let i=4;i<8;i++)panel(m,[prev[i],next[i],next[i+1],prev[i+1]],[side,i>4?1:.03,0],shellColors[i],paint)
      prev=next
    }
    for(const axle of axles){
      const points=ordered.filter(z=>Math.abs(z-axle)<=well+.013)
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],wa=section(a)[0],wb=section(b)[0]
        panel(m,[[side*wa*.917,archAt(a),a],[side*wb*.917,archAt(b),b],[side*(wb-.19),archAt(b),b],
          [side*(wa-.19),archAt(a),a]],[0,-1,0],'#1d2023')
      }
    }
    // The grille, plate carrier and rear lamps follow this same curved end skin.
    for(const dir of [-1,1]){
      const z=dir*half,[w,belt,top]=section(z)
      const edge=cross(z).slice(1,7).map(([x,y,depth])=>[y,Math.abs(x),depth])
      const levels=[...new Set([...edge.map(row=>row[0]),.325,.415,.51,.59,.69,.81,.94]
        .filter(y=>y>=edge[0][0]&&y<=belt))].sort((a,b)=>a-b)
      const bottom=(factor,y)=>{
        const [boundary,edgeDepth]=sample(edge,y),u=factor*boundary/w
        const correction=edgeDepth-skinZ(z,boundary/w,y)
        return [side*w*u,y,skinZ(z,u,y)+factor**4*correction]
      }
      for(const [u,v] of [[0,.37],[.37,.60],[.60,.78],[.78,.90],[.90,1]]){
        for(let j=1;j<levels.length;j++){
          const a=levels[j-1],b=levels[j],under=b<=.325
          panel(m,[bottom(u,a),bottom(v,a),bottom(v,b),bottom(u,b)],[0,0,dir],
            under?moulding:color,under?0:paint)
        }
        const cap=f=>{
          const x=.93*f,y=x<.67?mix(top,top+.009,x/.67):mix(top+.009,belt,(x-.67)/.26)
          return [side*w*x,y,skinZ(z,x,y)]
        }
        const crown=[bottom(u,belt),bottom(v,belt)]
        if(v<1)crown.push(cap(v))
        crown.push(cap(u))
        panel(m,crown,[0,0,dir],color,paint)
      }
    }
  }
  m.box(0,shape.skirt+.015,0,spec.track-.33,.077,spec.length-.42,'#25292a')
}

// Windows, pillars and their rubber edging share vertices. Trimming this single
// skin avoids intersections on the sharply raked front and rear quarter windows.
function sideGlazing(m,g,side,color){
  const {glassPoint,shape}=g,rows=shape.cabin.map(r=>r[0])
  const outer=rows.at(-1),cuts=[0,.043,.952,1]
  const isVan=shape===shapes.carnival
  const boundaries=v=>[rows[0],...shape.sideWindows.flatMap(([a,b,c,d])=>[mix(a,b,v),mix(c,d,v)]),outer]
  for(let j=1;j<cuts.length;j++){
    const low=cuts[j-1],high=cuts[j],lower=boundaries(low),upper=boundaries(high)
    for(let i=0;i+1<lower.length;i++){
      const pane=i%2===1,frame=i>0&&i<lower.length-2
      const metalPillar=isVan&&i===4
      const mat=pane?(j===2?glass:0):metalPillar?metal:frame?0:paint
      const col=pane?(mat===glass?(i===1?'#45585d':'#314348'):rubber):metalPillar?satin:frame?rubber:color
      const at=(z,v)=>glassPoint(side,z,v)
      for(let k=1;k<rows.length;k++){
        const clampTo=(x,a,b)=>Math.max(a,Math.min(b,x))
        const a=clampTo(rows[k-1],lower[i],lower[i+1]),b=clampTo(rows[k],lower[i],lower[i+1])
        const c=clampTo(rows[k],upper[i],upper[i+1]),d=clampTo(rows[k-1],upper[i],upper[i+1])
        if(b-a<1e-8&&c-d<1e-8)continue
        const points=[]
        points.push(at(a,low))
        if(b-a>1e-8)points.push(at(b,low))
        points.push(at(c,high))
        if(c-d>1e-8)points.push(at(d,high))
        panel(m,points,[side,.15,0],col,mat)
      }
    }
  }
  if(isVan)for(let i=0;i<7;i++){
    const v=.14+i*.102,low=boundaries(v),a=low[4],b=low[5]
    m.beam(glassPoint(side,mix(a,b,.20),v,.003),glassPoint(side,mix(a,b,.80),v+.027,.003),.0033,'#858b8c',metal)
  }
}

function wingMirror(m,s,w,belt,z,color){
  m.beam([s*(w-.03),belt+.06,z],[s*(w+.067),belt+.126,z+.014],.020,rubber)
  const centerX=w+.105,centerY=belt+.139,ring=(dz,rx,ry,lift)=>{
    const octagon=[[-.78,-.80],[.55,-1],[1,-.35],[.94,.46],[.62,.88],[-.46,1],[-1,.52],[-1,-.27]]
    return octagon.map(([x,y])=>[s*(centerX+x*rx),centerY+lift+y*ry,z+dz])
  }
  const tip=ring(-.059,.034,.019,.002),rim=ring(-.005,.083,.043,.005)
  const back=ring(.068,.083,.041,0),glassEdge=ring(.070,.071,.030,0)
  panel(m,tip,[0,0,-1],color,paint)
  for(let j=0;j<8;j++){
    const k=(j+1)%8,dir=[s*(rim[j][0]*s-centerX),rim[j][1]-centerY,0],lower=j===0||j===1||j===7
    panel(m,[tip[j],tip[k],rim[k],rim[j]],dir,lower?moulding:color,lower?0:paint)
    panel(m,[rim[j],rim[k],back[k],back[j]],dir,lower?rubber:color,lower?0:paint)
    panel(m,[back[j],back[k],glassEdge[k],glassEdge[j]],[0,0,1],rubber)
  }
  panel(m,glassEdge,[0,0,1],'#788e94',metal)
}

function cabinGeometry(m,g,color){
  const {shape,spec,half,section,glassPoint}=g
  const rows=shape.cabin.map(row=>row[0])
  const frontRoof=rows[3],backRoof=rows.at(-3)
  for(const side of [-1,1]){
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i],wind=b<=frontRoof,rear=a>=backRoof
      // The roof crowns between the rails. Windshield mullions stay painted.
      const crown=(station,u)=>{
        const p=glassPoint(side,station,1),height=sample(shape.cabin,station)[0]
        return [p[0]*u,p[1]+.026*height*(1-u*u),p[2]]
      }
      for(const [lo,hi] of [[0,.67],[.67,.935],[.935,1]]){
        const glassPane=(wind||rear)&&hi<=.935
        const c=glassPane?(wind?'#495b60':'#344449'):color
        panel(m,[crown(a,lo),crown(b,lo),crown(b,hi),crown(a,hi)],[side*.1,1,wind?-1:rear?1:0],c,glassPane?glass:paint)
      }
    }
    sideGlazing(m,g,side,color)
    // Door cuts follow the swollen rear quarters. Raising them at the arch keeps the tyre open.
    for(const station of shape.doors){
      const offset=station*half,top=section(offset)[1],low=g.archAt(offset)+shape.clad+.018,w=section(offset)[0]
      const p=(v,h,x)=>[side*(w*x+.012),h,offset+v]
      const lip=top-.136
      m.beam(p(.035,low,.991),p(.003,lip,.999),.006,'#333839')
      m.beam(p(.003,lip,.999),p(0,top-.021,.98),.005,'#34393a')
    }
    for(const s of shape.handles){
      const z=s*half,[w,belt]=section(z),x=side*(w+.012),h=belt-.108
      m.box(x,h,z,.028,.040,.146,'#343a3c')
      m.box(x+side*.013,h+.006,z-.005,.025,.024,.140,tint(color,1.18),paint)
    }
    const mirrorZ=(shape.sideWindows[0][0]+.082)*half,[w,belt]=section(mirrorZ)
    wingMirror(m,side,w,belt,mirrorZ,color)
    const rail=shape.rails,railY=spec.height-.015
    const points=[[rail[0],railY-.072],[rail[0]+.05,railY-.005],[rail[1]-.075,railY],[rail[1],railY-.065]]
    for(let i=1;i<points.length;i++){
      const at=point=>[side*spec.width*.337,point[1],point[0]*half]
      m.beam(at(points[i-1]),at(points[i]),.015,moulding,metal)
    }
    for(const z of [rail[0]+.058,rail[1]-.083])m.box(side*spec.width*.337,railY-.037,z*half,.049,.066,.118,moulding)
    // Side sill strip and the line of the window reveal provide long highlights.
    const sillA=-spec.axleFront+spec.radius+.14,sillB=spec.axleRear-spec.radius-.14
    m.beam([side*(spec.width*.488),shape.skirt+.083,sillA],[side*(spec.width*.488),shape.skirt+.083,sillB],.013,satin,metal)
    for(const [a,,b] of shape.sideWindows){
      const p=glassPoint(side,a,.022,.014),q=glassPoint(side,b,.022,.014)
      m.beam(p,q,.005,moulding)
    }
  }
  const tailTop=glassPoint(1,backRoof,1)[1]
  for(const side of [-1,1]){
    const root=(x,y,dz)=>[side*spec.width*x,tailTop+y,backRoof*half+dz]
    const tip=.137
    panel(m,[root(0,.030,-.046),root(.374,.025,-.046),root(.361,.008,.077),root(0,.018,tip)],[0,1,0],color,paint)
    panel(m,[root(0,.018,tip),root(.361,.008,.077),root(.352,-.019,.075),root(0,-.012,tip+.001)],[0,0,1],color,paint)
    panel(m,[root(0,-.012,tip+.001),root(.352,-.019,.075),root(.369,-.009,-.035),root(0,-.006,-.035)],[0,-1,0],rubber)
  }
  m.box(0,tailTop+.002,backRoof*half+.138,.265,.013,.007,'#c32b30',stop)
  // Wiper blades lie on the front pane, one on the rear pane.
  const onPane=(s,fraction)=>{
    const p=glassPoint(1,s,1)
    return [fraction*p[0],p[1]+.026*sample(shape.cabin,s)[0]*(1-fraction*fraction)+.009,p[2]]
  }
  m.beam(onPane(rows[0]+.035,-.81),onPane(rows[0]+.056,-.04),.007,rubber)
  m.beam(onPane(rows[0]+.031,-.10),onPane(rows[0]+.054,.74),.007,rubber)
  m.beam(onPane(rows.at(-1)-.046,-.03),onPane(rows.at(-1)-.053,.54),.008,rubber)
}

// Fascia ornaments are in metres and follow the bumper's plan-view curvature.
// Splitting wide horizontal panels at the centre stops trim cutting into the corners.
function faceTools(m,g,dir){
  const {half,section,skinZ}=g,end=half*dir,w=section(end)[0]
  const at=(x,y,out=.006)=>[x,y,dir*Math.min(half+.003,dir*skinZ(end,Math.abs(x)/w,y)+out)]
  const poly=(points,finish,mat=0,push=.006)=>panel(m,points.map(([x,y])=>at(x,y,push)),[0,0,dir],finish,mat)
  const band=(x0,x1,y0,y1,finish,mat=0,push=.012)=>{
    const steps=Math.max(1,Math.ceil(Math.abs(x1-x0)/.18))
    for(let i=0;i<steps;i++){
      const x=mix(x0,x1,i/steps),y=mix(x0,x1,(i+1)/steps)
      poly([[x,y0],[y,y0],[y,y1],[x,y1]],finish,mat,push)
    }
  }
  const line=(points,r,finish,mat=0,push=.022)=>{
    for(let i=1;i<points.length;i++){
      const [x0,y0]=points[i-1],[x1,y1]=points[i],steps=Math.max(1,Math.ceil(Math.abs(x1-x0)/.14))
      for(let j=0;j<steps;j++){
        const pt=f=>at(mix(x0,x1,f),mix(y0,y1,f),push)
        if(mat===drl||mat===stop||mat===paint){
          const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy),ox=-dy*r/d,oy=dx*r/d
          const x=mix(x0,x1,j/steps),y=mix(y0,y1,j/steps),X=mix(x0,x1,(j+1)/steps),Y=mix(y0,y1,(j+1)/steps)
          poly([[x-ox,y-oy],[X-ox,Y-oy],[X+ox,Y+oy],[x+ox,y+oy]],finish,mat,push)
        } else m.beam(pt(j/steps),pt((j+1)/steps),r,finish,mat)
      }
    }
  }
  return {poly,band,line}
}

function lowerBumper(f,c,base,width,bright=true){
  f.band(-width,width,base,base+.115,rubber,0,.010)
  f.band(-width*.88,width*.88,base+.038,base+.061,'#555e63',metal,.018)
  if(bright)f.line([[-width-.067,base+.014],[-width+.06,base-.018],[width-.06,base-.018],[width+.067,base+.014]],.013,satin,metal)
  for(const side of [-1,1]){
    const u=side*(width+.094)
    f.poly([[u-.04,base-.009],[u+.04,base+.01],[u+.038,base+.116],[u-.04,base+.112]],c,paint,.010)
  }
}

function plateMount(m,entry,g){
  for(const [i,dir] of [[0,-1],[2,1]]){
    const y=entry.plates[i],z=entry.plates[i+1]
    const face=g.skinZ(dir*g.half,0,y),depth=Math.abs(z-face)+.004
    m.box(0,y,z-dir*(depth/2+.003),.55,.132,depth,'#24292b')
    m.box(0,y,z-dir*.002,.520,.110,.004,'#e1e3df',0)
  }
}

function santaFeFaces(m,g,color){
  const nose=faceTools(m,g,-1),hatch=faceTools(m,g,1)
  nose.band(-.774,.774,.717,.985,housing,0,.014)
  nose.band(-.463,.463,.765,.949,'#181e21',0,.018)
  for(let row=0;row<3;row++)for(let i=-8;i<=8;i++){
    const x=i*.052,y=.791+row*.057
    nose.poly([[x-.020,y-.010],[x+.016,y-.010],[x+.022,y+.009],[x-.015,y+.009]],row===2?'#556066':'#394247',metal,.023)
  }
  nose.band(-.509,.509,.928,.954,lens,drl,.029)
  for(const s of [-1,1]){
    const outer=s*.772,inner=s*.523
    nose.band(s*.803,s*.494,.741,.998,'#161c1f',0,.021)
    for(const x of [outer,inner])nose.band(x-.021,x+.021,.785,.972,lens,drl,.029)
    nose.band(inner,outer,.864,.894,lens,drl,.029)
    for(const x of [s*.594,s*.698])nose.band(x-.025,x+.025,.806,.839,'#c5e0e6',headlight,.031)
    nose.poly([[s*.82,.428],[s*.645,.405],[s*.610,.53],[s*.643,.685],[s*.822,.706]],rubber,0,.023)
    for(const x of [s*.71,s*.776])nose.band(x-.018,x+.018,.499,.568,'#bbcccf',headlight,.031)
    hatch.band(s*.808,s*.416,.622,.785,'#482526',0,.021)
    for(const x of [s*.767,s*.462])hatch.band(x-.017,x+.017,.634,.771,tail,stop,.033)
    hatch.band(s*.462,s*.767,.691,.720,tail,stop,.033)
    hatch.band(s*.645,s*.722,.645,.660,'#e1dfd5',headlight,.032)
    hatch.band(s*.65,s*.828,.399,.426,'#983635',0,.021)
  }
  hatch.band(-.414,.414,.645,.759,'#303436',0,.012)
  hatch.line([[-.77,.838],[-.53,.852],[.53,.852],[.77,.838]],.008,tint(color,.61),paint,.019)
  lowerBumper(nose,color,.346,.558)
  lowerBumper(hatch,color,.310,.634)
}

// Small recessed facets give the two Kia grilles different rhythms at close range.
function kiaGrille(f,van){
  const bottom=van?.554:.560,top=van?.952:.846
  const width=van?.758:.769,cols=van?16:19,rows=van?5:4
  f.band(-width,width,bottom,top,rubber,0,.013)
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const dx=width*1.9/cols,dy=(top-bottom)*.90/rows
    const x=(i-(cols-1)/2+(j%2? .21:-.21))*dx,y=bottom+.039+j*dy
    if(!van&&Math.abs(x)>.68&&j===0)continue
    const corners=van?[[x-dx*.36,y],[x,y+dy*.45],[x+dx*.36,y],[x,y-dy*.32]]:
      [[x-dx*.37,y],[x+dx*.08,y+dy*.28],[x+dx*.37,y+dy*.24],[x+dx*.05,y-dy*.08]]
    f.poly(corners,van?'#545e60':'#616c70',metal,.021)
    if(van)f.poly([corners[0],corners[1],corners[2],[x,y+.010]],'#738080',metal,.023)
  }
  f.line([[-width,top-.017],[-width*.62,top],[width*.62,top],[width,top-.017]],.010,satin,metal,.023)
}

function sorentoFaces(m,g,color){
  const nose=faceTools(m,g,-1),hatch=faceTools(m,g,1)
  kiaGrille(nose,false)
  for(const s of [-1,1]){
    nose.poly([[s*.806,.584],[s*.711,.554],[s*.674,.705],[s*.679,.875],[s*.804,.865]],housing,0,.018)
    nose.line([[s*.351,.849],[s*.559,.856],[s*.616,.883],[s*.805,.874],[s*.790,.585]],.015,lens,drl,.037)
    for(let j=0;j<3;j++)nose.band(s*.714,s*.760,.609+j*.078,.652+j*.078,'#d8e6eb',headlight,.032)
    nose.poly([[s*.70,.358],[s*.81,.382],[s*.813,.531],[s*.757,.511]],rubber,0,.015)
    hatch.band(s*.475,s*.785,.811,1.087,'#502d31',0,.018)
    for(const x of [s*.536,s*.727]){
      hatch.line([[x-s*.034,.831],[x-s*.024,1.002],[x+s*.016,1.055]],.024,tail,stop,.030)
      hatch.line([[x+s*.034,.841],[x+s*.047,1.023],[x+s*.034,1.051]],.011,'#ed5552',stop,.031)
    }
    hatch.line([[s*.489,1.068],[s*.643,1.073],[s*.801,1.093]],.013,tail,stop,.030)
    hatch.band(s*.70,s*.807,.450,.477,'#a33c39',0,.020)
  }
  hatch.line([[-.78,.763],[-.539,.718],[-.338,.715],[.338,.715],[.539,.718],[.78,.763]],.007,tint(color,.6),paint)
  lowerBumper(nose,color,.326,.621)
  lowerBumper(hatch,color,.308,.639)
}

function carnivalFaces(m,g,color){
  const nose=faceTools(m,g,-1),hatch=faceTools(m,g,1)
  kiaGrille(nose,true)
  for(const s of [-1,1]){
    nose.poly([[s*.853,.895],[s*.721,.926],[s*.717,.707],[s*.744,.504],[s*.855,.488]],housing,0,.018)
    nose.line([[s*.405,.932],[s*.597,.927],[s*.664,.945],[s*.830,.918],[s*.829,.513]],.015,lens,drl,.037)
    nose.line([[s*.830,.772],[s*.775,.728],[s*.738,.728]],.011,lens,drl,.038)
    for(let j=0;j<4;j++)nose.band(s*.748,s*.801,.544+j*.083,.585+j*.083,'#d9e5e8',headlight,.033)
    hatch.poly([[s*.852,1.022],[s*.671,1.038],[s*.702,.995],[s*.777,.944],[s*.773,.731],[s*.846,.724]],'#572d32',0,.020)
    hatch.line([[s*.07,1.016],[s*.620,1.016],[s*.689,1.036],[s*.822,1.017],[s*.822,.744]],.013,tail,stop,.036)
    hatch.line([[s*.822,.949],[s*.757,.903],[s*.716,.902]],.012,tail,stop,.036)
    hatch.band(s*.690,s*.852,.392,.416,'#ad3439',0,.021)
  }
  hatch.band(-.67,.67,.978,1.050,'#3d3034',0,.017)
  hatch.band(-.10,.10,1.004,1.028,tail,stop,.030)
  lowerBumper(nose,color,.292,.641)
  lowerBumper(hatch,color,.273,.693)
}

function liftgate(m,g,key,color){
  const f=faceTools(m,g,1),{shape}=g,y=key==='santafe'?.565:.495,side=.82
  const c=tint(color,.57)
  for(const s of [-1,1]){
    const path=[[s*(side-.010),1.015],[s*(side+.009),.900],[s*(side+.001),.715],[s*(side-.029),y+.080],
      [s*(side-.072),y+.025],[s*(side-.148),y]]
    f.line(path,.005,c,paint,.013)
    f.line([[s*(side-.145),y],[s*.32,y-.012],[0,y-.012]],.005,c,paint,.013)
  }
  // Lower garnish follows the rolled bumper shoulder and runs under the hatch.
  f.band(-.585,.585,shape.skirt+.134,shape.skirt+.158,moulding,0,.013)
}

function specialTrim(m,g,key){
  const {half,shape,section,glassPoint,curvedZ}=g
  for(const side of [-1,1]){
    if(key==='carnival'){
      const track=(z,dy=0)=>[side*(section(z*half)[0]*.993+.015),section(z*half)[1]-.080+dy,z*half]
      for(const [a,b] of [[.482,.65],[.65,.79],[.79,.858]]){
        m.beam(track(a),track(b),.013,rubber)
        m.beam(track(a,.009),track(b,.009),.0048,satin,metal)
      }
    }
    if(key==='sorento'){
      const p=(z,h)=>glassPoint(side,z,h,.014)
      panel(m,[p(.515,.022),p(.607,.022),p(.632,.135),p(.605,.120)],[side,0,0],satin,metal)
    }
    if(key==='santafe'){
      const pad=(z,f)=>glassPoint(side,z,f,.018)
      panel(m,[pad(.859,.342),pad(.909,.342),pad(.909,.427),pad(.859,.427)],[side,0,0],rubber)
      m.beam(pad(.867,.362),pad(.899,.362),.006,satin,metal)
    }
    // Hood shut line ends and door-sill break follow the fender sections.
    const outline=[-.974,-.91,-.75,-.53,shape.cabin[0][0]]
    for(let i=1;i<outline.length;i++){
      const at=z=>{
        const [width,belt,top]=section(z*half)
        return [side*width*.73,mix(top+.009,belt,.20)+.003,curvedZ(z*half,.73)]
      }
      m.beam(at(outline[i-1]),at(outline[i]),.004,'#383e40')
    }
    // Wrap the outer lamp lens around the rear quarter so it reads in profile.
    const rearZ=half*.996,z0=curvedZ(rearZ,.983),x=section(rearZ)[0]*.972
    const y=key==='santafe'?.715:key==='sorento'?1.062:1.014
    panel(m,[[side*(x+.006),y-.018,z0],[side*(x+.016),y-.014,z0-.085],
      [side*(x+.031),y+.008,z0-.162],[side*(x+.006),y+.018,z0]],[side,0,.1],'#a52b34',stop)
  }
}

function buildBody(m,entry,key,color){
  const spec=entry.spec,shape=shapes[key],half=spec.length*.5-.004
  const section=z=>{
    const [width,belt,top]=sample(shape.shell,z/half)
    return [width*spec.width/2,belt,top]
  }
  const curvedZ=(z,u)=>z-Math.sign(z)*shape.wrap*clamp((Math.abs(z)/half-.68)/.32)**2*Math.abs(u)**3
  const skinZ=(z,u,y)=>curvedZ(z,u)-Math.sign(z)*clamp((Math.abs(z)/half-.72)/.28)**2*sample(z<0?noseDepth:rearDepth,y)[0]
  const well=spec.radius+shape.arch
  const archAt=z=>{
    const d=Math.min(Math.abs(z+spec.axleFront),Math.abs(z-spec.axleRear))
    if(d>well+1e-7)return shape.skirt
    const h=well*Math.max(0,1-(d/well)**shape.archPower)**(1/shape.archPower)
    return Math.max(shape.skirt,spec.radius+h)
  }
  const glassPoint=(side,station,v,out=0)=>{
    const rise=sample(shape.cabin,station)[0],z=station*half,[w,,top]=section(z)
    const base=top-.014
    const maxY=spec.height-shape.roofDrop-.026
    const topWidth=mix(w*.921,spec.width/2*shape.roofWidth,rise)
    return [side*(mix(w*.925,topWidth,v)+out),base+(maxY-base)*rise*v,curvedZ(z,mix(.925,shape.roofWidth,v))]
  }
  const g={spec,shape,half,section,curvedZ,skinZ,glassPoint,archAt}
  shellGeometry(m,g,color)
  cabinGeometry(m,g,color)
  shape.face(m,g,color)
  liftgate(m,g,key,color)
  specialTrim(m,g,key)
  plateMount(m,entry,g)
}

function vehicle(key,name,make,year,spec,plateHeights,tuning,mass,hood){
  const end=spec.length*.5
  const entry={name,make,year,spec:Object.freeze(spec),plates:[plateHeights[0],-end+.004+sample(noseDepth,plateHeights[0])[0]-.010,
      plateHeights[1],end-.004-sample(rearDepth,plateHeights[1])[0]+.010],tuning,mass,hood,
    build:(mesh,color='#717d81')=>buildBody(mesh,entry,key,color)}
  return Object.freeze(entry)
}

export const koreanSuvs=Object.freeze({
  santafe:vehicle('santafe','싼타페','현대','2024 · MX5',{
    length:4.830,width:1.900,height:1.770,axleFront:1.448,axleRear:1.367,track:1.651,radius:.3696
  },[.572,.484],[51,6.6,.95],1860,1.80),
  sorento:vehicle('sorento','쏘렌토','기아','2024 · MQ4',{
    length:4.815,width:1.900,height:1.700,axleFront:1.444,axleRear:1.371,track:1.642,radius:.36875
  },[.504,.791],[52,6.7,.98],1785,1.76),
  carnival:vehicle('carnival','카니발','기아','2024 · KA4',{
    length:5.155,width:1.995,height:1.775,axleFront:1.643,axleRear:1.447,track:1.741,radius:.37055
  },[.467,.717],[49,5.9,.91],2115,1.79)
})
