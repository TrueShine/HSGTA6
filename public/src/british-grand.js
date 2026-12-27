// Original bodies in metres. The front is -Z. Wheels and registration lettering are instanced separately.
import {tint} from './mesh.js'
import {dbsShape,blackSeriesShape,trackEnds} from './long-hood.js'

const paint=1,glass=2,daylight=3,stop=4,projector=5,metal=6
const chrome='#b9c4ca',bright='#e1e8e9',gunmetal='#545e66',rubber='#15191c',red='#cb233c'
const mix=(a,b,t)=>a+(b-a)*t
const clamp=t=>Math.min(1,Math.max(0,t))
function sample(rows,z){
  let i=1
  while(i<rows.length-1&&rows[i][0]<z)i++
  const a=rows[i-1],b=rows[i],t=clamp((z-a[0])/(b[0]-a[0]))
  return a.slice(1).map((v,j)=>mix(v,b[j+1],t))
}
export function face(m,points,dir,color,mat=0){
  const [a,b]=points,c=points.at(-1)
  const u=b.map((v,i)=>v-a[i]),v=c.map((x,i)=>x-a[i])
  const dot=(u[1]*v[2]-u[2]*v[1])*dir[0]+(u[2]*v[0]-u[0]*v[2])*dir[1]+(u[0]*v[1]-u[1]*v[0])*dir[2]
  if(dot<0)points.reverse()
  if(points.length===4)m.quad(points[0],points[1],points[2],points[3],color,mat)
  else for(let i=1;i<points.length-1;i++)m.tri(points[0],points[i],points[i+1],color,mat)
}
export function outline(m,points,r,color,mat=0,closed=false){
  for(let j=1;j<points.length;j++)m.beam(points[j-1],points[j],r,color,mat)
  if(closed)m.beam(points.at(-1),points[0],r,color,mat)
}
function ring(m,outer,inner,dir,color,mat){
  for(let i=0;i<outer.length;i++){
    const j=(i+1)%outer.length
    face(m,[outer[i],outer[j],inner[j],inner[i]],dir,color,mat)
  }
}
export function oval(cx,cy,rx,ry,n=24,power=1){
  return Array.from({length:n},(_,i)=>{
    const angle=2*Math.PI*i/n
    const curve=v=>Math.sign(v)*Math.abs(v)**power
    return [cx+rx*curve(Math.cos(angle)),cy+ry*curve(Math.sin(angle))]
  })
}
export function inset(m,point,dir,paths){
  let previous
  for(const [shape,offset,color,mat] of paths){
    const path=shape.map(([x,y])=>point(x,y,offset))
    if(previous)ring(m,previous,path,dir,color,mat)
    previous=path
  }
  const [, ,lastColor,lastMat]=paths.at(-1)
  face(m,previous,dir,lastColor,lastMat)
}

// Rows are fractional longitudinal position, half-width, shoulder height and deck centre height.
const phantom={
  shell:[[-1,.931,.885,1.005],[-.94,.967,.906,1.021],[-.80,.989,.945,1.044],
    [-.68,1.006,.958,1.053],[-.50,1.004,.972,1.061],[-.33,.985,.984,1.073],
    [-.15,.976,.989,1.059],[.08,.975,1.003,1.045],[.30,.988,1.023,1.056],
    [.50,1.004,1.038,1.065],[.67,1.009,1.044,1.079],[.81,.995,1.034,1.079],
    [.93,.967,.977,1.034],[1,.907,.922,1.006]],
  // Cabin rows specify centre height, roof-edge width and waist width.
  cabin:[[-.345,1.065,.850,.862],[-.312,1.125,.828,.863],[-.180,1.501,.728,.865],
    [-.132,1.595,.704,.868],[-.071,1.637,.688,.871],[.05,1.646,.693,.873],
    [.32,1.641,.699,.881],[.43,1.626,.706,.886],[.52,1.577,.718,.888],
    [.594,1.475,.742,.889],[.72,1.205,.805,.886],[.781,1.072,.858,.875]],
  frontCurve:.155,backCurve:.197,sideBase:.204,glassFront:[-.321,-.129],glassRear:[.491,.737],
  windows:[[-.281,-.181,-.082,.096,.096,.082],[.112,.112,.158,.421,.486,.484]],
  doors:[[-.308,-.299,-.278,.088,.094,.093],[.104,.102,.121,.471,.523,.533]],
  handles:[.059,.139],mirror:-.235,saloon:true
}
const continental={
  shell:[[-1,.843,.716,.753],[-.92,.930,.759,.784],[-.811,.966,.820,.808],[-.70,.978,.862,.826],
    [-.62,.981,.877,.839],[-.49,.963,.865,.855],[-.33,.941,.846,.884],[-.17,.926,.829,.903],
    [.02,.917,.826,.895],[.18,.934,.867,.895],[.34,.967,.931,.914],[.52,.983,.985,.935],
    [.66,.977,.987,.949],[.80,.961,.938,.960],[.91,.927,.881,.938],[1,.858,.835,.902]],
  cabin:[[-.374,.877,.785,.816],[-.335,.952,.768,.820],[-.171,1.257,.671,.826],
    [-.085,1.356,.647,.828],[.035,1.397,.637,.832],[.123,1.405,.642,.838],[.234,1.390,.651,.842],
    [.334,1.362,.665,.846],[.436,1.303,.688,.849],[.562,1.175,.730,.854],[.702,.996,.790,.844],[.783,.949,.818,.832]],
  frontCurve:.285,backCurve:.251,sideBase:.169,glassFront:[-.350,-.080],glassRear:[.325,.715],
  windows:[[-.305,-.208,-.041,.219,.261,.253],[.273,.277,.313,.427,.584,.560]],
  doors:[[-.314,-.322,-.274,.232,.288,.260]],handles:[.206],mirror:-.255,saloon:false
}

function sculptBody(m,c,s,col){
  const half=s.length*.5-.035,axles=[-s.axleFront,s.axleRear]
  const upper=c.saloon?'#8b9397':c.carbonRoof?'#252b30':col
  const well=s.radius+.045
  const silhouette=(z)=>sample(c.shell,z/half)
  function tipZ(z,x,y){
    const dir=Math.sign(z),fraction=Math.abs(z)/half
    const intensity=clamp((fraction-.69)/.31)**2
    const curve=dir<0?c.frontCurve:c.backCurve
    const roll=dir<0?c.noseRoll:c.tailRoll
    const undercut=roll?sample(roll,y)[0]:clamp((.38-y)/.19)*.055
    return z-dir*intensity*(curve*(Math.abs(x)/(s.width/2))**2.8+undercut)
  }
  const arch=z=>{
    const d=Math.min(...axles.map(a=>Math.abs(z-a)))
    return d<=well+1e-8?s.radius+Math.sqrt(Math.max(0,well*well-d*d)):c.sideBase
  }
  function sideX(z,y){
    const [width,shoulder]=silhouette(z)
    const h=clamp((y-c.sideBase)/(shoulder-c.sideBase))
    const center=Math.exp(-((z/half/.52)**4))
    const relief=sample([[0,.080],[.12,.050],[.27,.031],[.49,.018],[.72,.009],[.86,.004],[1,0]],h)[0]
    const sculpt=sample([[0,.011],[.15,0],[.28,.008],[.52,.041],[.81,.013],[.90,0],[1,0]],h)[0]
    return width-relief-sculpt*center*(c.saloon?.48:1)-Math.max(0,y-shoulder)*.40
  }
  const sidePt=(side,z,y,out=0)=>{const x=side*(sideX(z,y)+out);return [x,y,tipZ(z,x,y)]}
  const topY=(z,u)=>{
    const [,shoulder,deck]=silhouette(z)
    const f=Math.abs(u)
    return sample([[0,deck],[.45,deck-.003],[.62,deck-.014],[.77,mix(deck,shoulder,.46)+.010],
      [.90,shoulder+.009],[1,shoulder]],f)[0]
  }
  function topPt(z,u){
    const [w]=silhouette(z),x=u*w,y=topY(z,u)
    return [x,y,tipZ(z,x,y)]
  }
  const fractions=[-1,-.9,-.77,-.62,-.45,-.23,0,.23,.45,.62,.77,.9,1]
  const stations=new Set(c.shell.map(r=>r[0]*half))
  if(c.bumperTrim)for(const f of [-.965,-.905,.827,.885,.965])stations.add(f*half)
  const sideTrim=z=>{
    const k=Math.abs(z/half),start=z<0?.905:.827
    const corner=c.bumperTrim[z<0?1:3]
    return mix(c.sideBase,corner,clamp((k-start)/(1-start))**.72)
  }
  for(const axle of axles){
    for(let i=0;i<=16;i++)stations.add(axle+well*Math.cos(i*Math.PI/16))
    stations.add(axle-well-.004);stations.add(axle+well+.004)
  }
  const zs=[...stations].sort((a,b)=>a-b)
  // Wheel arch subdivisions belong to the flank. The bonnet follows its own, coarser stations.
  const decks=c.shell.flatMap(([f],i)=>i>0&&Math.abs(f)>.72?[(f+c.shell[i-1][0])*half*.5,f*half]:[f*half])
  for(let i=1;i<decks.length;i++){
    const a=decks[i-1],b=decks[i]
    for(let k=1;k<fractions.length;k++){
      const lo=fractions[k-1],hi=fractions[k]
      const twoTone=c.saloon&&Math.max(Math.abs(lo),Math.abs(hi))<=.62&&(b<=-.29*half||a>.68*half)
      face(m,[topPt(a,lo),topPt(a,hi),topPt(b,hi),topPt(b,lo)],[0,1,0],twoTone?upper:col,paint)
    }
  }
  const sectionLevels=(lower,split,top)=>[lower,split,...[.14,.37,.65,.84,.94].map(t=>mix(split,top,t)),top]
  for(let i=1;i<zs.length;i++){
    const a=zs[i-1],b=zs[i]
    for(const side of [-1,1]){
      const band=(z)=>{
        const lower=arch(z),[,shoulder]=silhouette(z)
        const split=c.bumperTrim?Math.max(lower+.001,sideTrim(z)):mix(lower,shoulder,.12)
        return sectionLevels(lower,split,shoulder).map(y=>sidePt(side,z,y))
      }
      const front=band(a),rear=band(b)
      for(let j=1;j<front.length;j++){
        const trim=c.bumperTrim&&j===1&&Math.max(sideTrim(a),sideTrim(b))>c.sideBase+.002
        face(m,[front[j-1],rear[j-1],rear[j],front[j]],[side,0,0],trim?c.bumperColor:col,trim?0:paint)
      }
    }
  }
  for(const dir of [-1,1]){
    const z=dir*half
    // The cap, bonnet and flanks share their edge vertices, including the bumper material break.
    const cap=fractions.map(u=>{
      const top=topY(z,u),i=dir<0?0:2
      const split=c.bumperTrim?mix(c.bumperTrim[i],c.bumperTrim[i+1],Math.abs(u)**2.65):mix(c.sideBase,top,.12)
      return sectionLevels(c.sideBase,split,top).map((y,row)=>{
        if(row===7)return topPt(z,u)
        const x=u*sideX(z,y)
        return [x,y,tipZ(z,x,y)]
      })
    })
    for(let i=1;i<cap.length;i++)for(let row=1;row<cap[i].length;row++){
      const trim=c.bumperTrim&&row===1
      face(m,[cap[i-1][row-1],cap[i][row-1],cap[i][row],cap[i-1][row]],[0,0,dir],trim?c.bumperColor:col,trim?0:paint)
    }
  }
  m.box(0,c.sideBase+.016,0,s.track-.28,.032,s.length-.36,'#212426')
  for(const side of [-1,1])for(const axle of axles){
    const lip=[],inner=[],back=[]
    const crest=(rad,a)=>[axle+rad*Math.cos(a),s.radius+rad*Math.sin(a)]
    for(let i=0;i<=16;i++){
      const a=i*Math.PI/16,[z,y]=crest(well,a),[zo,yo]=crest(well+.020,a)
      lip.push(sidePt(side,zo,yo,.002));inner.push(sidePt(side,z,y,.005))
      back.push([side*(s.track/2-.168),y,z])
    }
    for(let i=1;i<lip.length;i++){
      face(m,[lip[i-1],inner[i-1],inner[i],lip[i]],[side,0,0],c.archCladding?'#33393d':col,c.archCladding?0:paint)
      face(m,[inner[i-1],back[i-1],back[i],inner[i]],[0,-1,0],'#202427')
      face(m,[back[i-1],back[i],[back[i][0],.21,back[i][2]],[back[i-1][0],.21,back[i-1][2]]],[side,0,0],'#171b1e')
    }
  }
  // The pillars, glass and thin polished reveal follow the same curved roof/waist surface.
  function roof(z,u,offset=0){
    const [height,width]=sample(c.cabin,z),x=u*width
    return [x,height-.038*Math.abs(u)**2.5+offset,z*half]
  }
  function cabinSide(side,z,v,out=0){
    const [height,edge,waist]=sample(c.cabin,z),[,shoulder]=silhouette(z*half)
    const y=mix(shoulder+.005,height-.038,v)
    return [side*(mix(waist,edge,v)+.012*Math.sin(v*Math.PI)+out),y,z*half]
  }
  const glazed=[c.glassFront,c.glassRear,...(c.roofPanels||[])]
  const roofRows=[...new Set([...c.cabin.map(r=>r[0]),...glazed.flat()])].sort((a,b)=>a-b)
  const roofWidths=[-1,-.952,-.898,-.5,0,.5,.898,.952,1]
  for(let i=1;i<roofRows.length;i++){
    const a=roofRows[i-1],b=roofRows[i]
    const windshield=glazed.some(([lo,hi])=>a>=lo&&b<=hi)
    for(let j=1;j<roofWidths.length;j++){
      const l=roofWidths[j-1],r=roofWidths[j],edge=Math.max(Math.abs(l),Math.abs(r))
      const mat=windshield&&edge<=.898?glass:windshield&&edge<=.952?0:paint
      face(m,[roof(a,l),roof(a,r),roof(b,r),roof(b,l)],[0,1,0],mat===glass?'#30404a':mat===0?rubber:upper,mat)
    }
    for(const side of [-1,1]){
      for(const [v,w] of [[0,.16],[.16,.49],[.49,.80],[.80,1]])
        face(m,[cabinSide(side,a,v),cabinSide(side,b,v),cabinSide(side,b,w),cabinSide(side,a,w)],[side,0,0],col,paint)
    }
  }
  for(const side of [-1,1]){
    if(c.flushHandles){
      const first=c.windows[0],last=c.windows.at(-1)
      const bandPt=(t,v)=>{
        const l=sample([[0,first[0]],[.56,first[1]],[1,first[2]]],v)[0]
        const r=sample([[0,last[5]],[.56,last[4]],[1,last[3]]],v)[0]
        return cabinSide(side,mix(l,r,t),mix(.055,.94,v),.004)
      }
      for(let j=0;j<16;j++)for(let k=0;k<3;k++)
        face(m,[bandPt(j/16,k/3),bandPt((j+1)/16,k/3),bandPt((j+1)/16,(k+1)/3),bandPt(j/16,(k+1)/3)],[side,0,0],rubber)
    }
    for(const vertices of c.windows){
      const [bl,ml,tl,tr,mr,br]=vertices
      // Each vertical strip follows the cabin profile, including the quarter-light taper.
      const windowPoint=(t,v,out)=>{
        const left=sample([[0,bl],[.56,ml],[1,tl]],v)[0],right=sample([[0,br],[.56,mr],[1,tr]],v)[0]
        return cabinSide(side,mix(left,right,t),mix(.055,.94,v),out)
      }
      for(let i=0;i<9;i++)for(let j=0;j<3;j++){
        const a=i/9,b=(i+1)/9,v=j/3,w=(j+1)/3
        face(m,[windowPoint(a,v,.010),windowPoint(b,v,.010),windowPoint(b,w,.010),windowPoint(a,w,.010)],[side,0,0],'#293a43',glass)
      }
      for(const v of [0,1]){
        const path=Array.from({length:10},(_,i)=>windowPoint(i/9,v,.015))
        outline(m,path,c.saloon?.010:.008,c.saloon?chrome:gunmetal,metal)
      }
      for(const t of [0,1])outline(m,[0,.25,.56,.8,1].map(v=>windowPoint(t,v,.015)),.008,rubber)
    }
    const flank=(f,y,d=.004)=>sidePt(side,f*half,y,d)
    for(const [f0,f1,f2,r2,r1,r0] of c.doors){
      const belt=f=>silhouette(f*half)[1]
      outline(m,[flank(f0,belt(f0)),flank(f1,.73),flank(f2,.32),flank(f2+.020,.285),
        flank(r2-.020,.285),flank(r2,.31),flank(r1,.68),flank(r0,belt(r0))],.0045,'#34393b')
    }
    for(const f of c.handles){
      const y=silhouette(f*half)[1]-.071
      const a=flank(f-.030,y+.003,c.flushHandles?.004:.017),b=flank(f+.030,y+.006,c.flushHandles?.004:.017)
      outline(m,[a,b],c.flushHandles?.007:.014,rubber)
      if(!c.flushHandles)outline(m,[a.map((v,i)=>i===1?v+.009:v),b.map((v,i)=>i===1?v+.009:v)],.010,chrome,metal)
    }
    const rocker=Array.from({length:9},(_,i)=>flank(mix((-s.axleFront+well+.04)/half,(s.axleRear-well-.04)/half,i/8),.251,.003))
    outline(m,rocker,c.saloon?.009:.014,c.saloon?chrome:gunmetal,metal)
    const x=s.width/2-.006,z=c.mirror*half,y=cabinSide(side,c.mirror,.32)[1]+.040
    m.beam(cabinSide(side,c.mirror,.15),[side*(x+.022),y,z+.015],.025,gunmetal,metal)
    const cap=(t,dx,dy)=>oval(0,0,.091*dx,.053*dy,12,.76).map(([u,v])=>[side*(x+.048+u),y+.019+v,z+t])
    const capRows=[cap(-.097,.17,.19),cap(-.066,.79,.81),cap(-.012,1,1),cap(.064,.92,.88),cap(.074,.85,.73)]
    for(let k=1;k<capRows.length;k++)ring(m,capRows[k-1],capRows[k],[0,1,0],k===4?rubber:col,k===4?0:paint)
    face(m,capRows[4],[0,0,1],'#83959e',metal)
  }
  // Raised bonnet creases continue into the shoulders above the headlamps.
  for(const side of [-1,1]){
    const path=[-.952,-.86,-.71,-.56,-.44,-.36].map((f,i)=>topPt(f*half,side*(c.saloon?.52+i*.009:.70-i*.028)))
    if(!c.flushHandles)outline(m,path,c.saloon?.005:.008,c.saloon?chrome:tint(col,.86),c.saloon?metal:paint)
  }
  // A swept lamp can extend beyond the bumper face and onto the bonnet or wing.
  // Find the actual body surface along its longitudinal ray so the outer tip stays attached.
  function end(dir,x,y,d=0){
    let z=dir*half
    if(Math.abs(x)>s.width*.24){
      const clearance=k=>{
        const station=dir*half*k,[width]=silhouette(station)
        return Math.min(sideX(station,y)-Math.abs(x),topY(station,Math.min(1,Math.abs(x)/width))-y)
      }
      if(clearance(1)<0){
        let inboard=1
        while(inboard>.56&&clearance(inboard)<0)inboard-=.025
        if(clearance(inboard)>=0){
          let outboard=inboard+.025
          for(let i=0;i<8;i++){
            const k=(inboard+outboard)*.5
            if(clearance(k)>=0)inboard=k;else outboard=k
          }
          z=dir*half*inboard
          const wrap=clamp((1-inboard)/.046)
          return [x+Math.sign(x)*d*.83*wrap,y+d*.66*wrap,tipZ(z,x,y)+dir*d*(1-.36*wrap)]
        }
      }
    }
    return [x,y,tipZ(z,x,y)+dir*d]
  }
  return Object.assign(end,{hood:(f,u,d=0)=>{const p=topPt(f*half,u);p[1]+=d;return p},side:(sign,f,y,d=0)=>sidePt(sign,f*half,y,d)})
}
function phantomDetails(m,body,col){
  const front=(x,y,d=0)=>body(-1,x,y,d),rear=(x,y,d=0)=>body(1,x,y,d)
  const fw=[0,0,-1],rw=[0,0,1]
  const grille=(w,b,t)=>[[-w+.019,b],[-w,b+.026],[-w,t-.018],[-w+.039,t],[0,t+.011],[w-.039,t],[w,t-.018],[w,b+.026],[w-.019,b]]
  inset(m,front,fw,[[grille(.418,.386,1.017),.040,gunmetal,metal],[grille(.403,.400,1.000),.055,bright,metal],
    [grille(.379,.410,.963),.048,chrome,metal],[grille(.365,.420,.949),.022,rubber,0]])
  // Folded blades show alternating bright and dark surfaces at a three-quarter angle.
  for(let i=-9;i<=9;i++){
    const x=i*.0388,y=.426,top=.946+.005*(1-Math.abs(i)/9)
    face(m,[front(x-.007,y,.028),front(x,y,.041),front(x,top,.041),front(x-.007,top,.028)],fw,'#303b43')
    face(m,[front(x,y,.041),front(x+.007,y,.033),front(x+.007,top,.033),front(x,top,.041)],fw,'#d6dedf',metal)
  }
  outline(m,[front(-.377,.969,.053),front(0,.977,.054),front(.377,.969,.053)],.006,'#e1eee9',daylight)
  // Original swept fin on a plinth above the grille.
  const mount=front(0,1.027,-.011)[2]
  m.box(0,1.030,mount,.052,.016,.078,chrome,metal)
  m.beam([0,1.034,mount+.010],[0,1.112,mount-.023],.009,bright,metal)
  for(const side of [-1,1])face(m,[[0,1.070,mount],[side*.036,1.102,mount+.053],[side*.017,1.100,mount+.019],[0,1.092,mount-.010]],[side,1,0],chrome,metal)
  for(const side of [-1,1]){
    const head=(cx,cy,rx,ry)=>oval(side*cx,cy,rx,ry,20,.35)
    inset(m,front,fw,[[head(.684,.819,.213,.087),.018,gunmetal,metal],
      [head(.684,.819,.209,.083),.024,chrome,metal],[head(.684,.819,.193,.070),.021,'#202d33',0]])
    outline(m,[[.492,.845],[.514,.864],[.707,.866],[.851,.860],[.874,.851]].map(([x,y])=>front(side*x,y,.035)),.007,'#e3f7ff',daylight)
    for(let j=0;j<2;j++){
      const cx=.624+j*.113
      inset(m,front,fw,[[head(cx,.808,.044,.036),.032,'#28333a',0],
        [head(cx,.808,.039,.029),.039,'#90a4b0',metal],[head(cx,.810,.027,.022),.036,'#a5c2d2',projector]])
    }
    for(let i=0;i<9;i++){
      const x=.513+.039*i,y=.840+Math.sin(i*2)*.005
      face(m,[front(side*(x-.0035),y,.032),front(side*x,y+.004,.032),front(side*(x+.0035),y,.032),front(side*x,y-.004,.032)],fw,bright,projector)
    }
    const vent=(rx,ry)=>oval(side*.653,.451,rx,ry,24,.45)
    inset(m,front,fw,[[vent(.196,.052),.014,gunmetal,metal],[vent(.186,.044),.020,chrome,metal],[vent(.179,.038),.017,rubber,0]])
    outline(m,[.492,.660,.806].map(x=>front(side*x,.450,.023)),.005,gunmetal,metal)
    outline(m,[.448,.624,.801,.889].map(x=>front(side*x,.604+x*.012,.022)),.004,'#414b50')
    outline(m,[.447,.538,.722,.872].map(x=>front(side*x,.332+x*.025,.015)),.010,chrome,metal)
  }
  outline(m,[[-.781,.906],[-.67,.959],[-.46,.966],[0,.968],[.46,.966],[.67,.959],[.781,.906]]
    .map(([x,y])=>rear(x,y,.010)),.011,chrome,metal)
  outline(m,[[-.668,.925],[-.612,.758],[-.554,.690],[0,.656],[.554,.690],[.612,.758],[.668,.925]]
    .map(([x,y])=>rear(x,y,.011)),.0045,'#353a3a')
  for(const side of [-1,1]){
    const tail=(rx,ry)=>oval(side*.775,.776,rx,ry,24,.46)
    inset(m,rear,rw,[[tail(.096,.160),.018,gunmetal,metal],[tail(.092,.155),.028,chrome,metal],
      [tail(.082,.146),.024,'#67242e',0],[tail(.069,.132),.032,red,stop],
      [tail(.050,.110),.031,'#72232d',0],[tail(.038,.089),.029,'#ba2637',stop]])
    outline(m,[rear(side*.763,.701,.038),rear(side*.790,.701,.038)],.009,'#c4d6d8',metal)
    const outlet=(rx,ry)=>oval(side*.681,.307,rx,ry,20,.60)
    inset(m,rear,rw,[[outlet(.107,.041),.020,gunmetal,metal],[outlet(.098,.036),.035,chrome,metal],[outlet(.089,.029),.027,rubber,0]])
    outline(m,[.04,.38,.64,.87].map(x=>rear(side*x,.412+Math.max(0,x-.60)*.13,.013)),.008,chrome,metal)
  }
}
function continentalDetails(m,body,col){
  const front=(x,y,d=0)=>body(-1,x,y,d),rear=(x,y,d=0)=>body(1,x,y,d)
  const fw=[0,0,-1],rw=[0,0,1]
  // Clip intersecting polished wire diagonals to each opening.
  function lattice(point,cx,cy,rx,ry,spacing,depth,radius){
    const boundary=(x,y)=>(Math.abs((x-cx)/rx)**4+Math.abs((y-cy)/ry)**4<=1)
    for(const slope of [-.97,.97]){
      for(let intercept=cy-ry-rx;intercept<=cy+ry+rx;intercept+=spacing){
        let low=Infinity,high=-Infinity
        for(let j=0;j<=120;j++){
          const x=cx+rx*(j/60-1)
          if(boundary(x,slope*(x-cx)+intercept)){low=Math.min(low,x);high=Math.max(high,x)}
        }
        if(high-low>.012){
          const wire=(high-low>.32?[low,mix(low,high,.5),high]:[low,high]).map(x=>point(x,slope*(x-cx)+intercept,depth))
          outline(m,wire,radius,slope>0?'#939fa5':'#555e64',metal)
        }
      }
    }
  }
  const grille=(w,h)=>oval(0,.566,w,h,32,.50)
  inset(m,front,fw,[[grille(.425,.183),.020,gunmetal,metal],[grille(.413,.177),.044,chrome,metal],
    [grille(.397,.165),.037,gunmetal,metal],[grille(.389,.155),.018,rubber,0]])
  lattice(front,0,.566,.382,.150,.046,.030,.004)
  const lower=(w,h)=>oval(0,.297,w,h,32,.56)
  inset(m,front,fw,[[lower(.425,.065),.016,tint(col,.76),paint],[lower(.409,.057),.023,gunmetal,metal],
    [lower(.397,.050),.017,rubber,0]])
  lattice(front,0,.297,.392,.047,.070,.024,.003)
  for(const side of [-1,1]){
    const intake=(rx,ry)=>oval(side*.646,.335,rx,ry,28,.59)
    inset(m,front,fw,[[intake(.173,.090),.015,tint(col,.78),paint],[intake(.164,.081),.025,gunmetal,metal],
      [intake(.152,.070),.018,rubber,0]])
    lattice(front,side*.646,.335,.149,.067,.059,.027,.003)
    const lamp=(x,y,rx,ry,small)=>{
      const cx=side*x,cy=y
      const loop=(r)=>oval(cx,cy,rx*r,ry*r,22)
      const baseZ=front(cx,cy,0)[2]-.020
      const lampFace=(u,v,d)=>[u,v,baseZ+side*(u-cx)*(small?.78:.42)+(v-cy)*.26-d]
      // Rigid oval lenses seat in a painted fairing that meets the curved wing.
      const outside=loop(1.10).map(([u,v])=>front(u,v,.010)),rim=loop(1).map(([u,v])=>lampFace(u,v,.029))
      ring(m,outside,rim,fw,col,paint)
      inset(m,lampFace,fw,[[loop(1),.029,gunmetal,metal],[loop(.95),.043,'#b9c5cb',metal],
        [loop(.88),.044,'#83939e',metal],[loop(.79),.047,'#d4eaf1',daylight],
        [loop(.70),.040,'#52616b',0],[loop(.52),.048,'#cad7dc',metal],
        [loop(.43),.055,small?'#c0cdd3':'#a8c0ce',projector]])
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8
        const p=(r,t,d)=>lampFace(cx+rx*r*Math.cos(t),cy+ry*r*Math.sin(t),d)
        face(m,[p(.52,a-.12,.046),p(.71,a,.047),p(.54,a+.12,.046)],fw,i%2?'#aab5bd':'#6b7c88',metal)
      }
    }
    lamp(.573,.667,.134,.113,false);lamp(.792,.684,.088,.079,true)
    const tail=(k)=>oval(side*.653,.719,.166*k,.060*k,24)
    inset(m,rear,rw,[[tail(1.00),.020,'#3a3238',0],[tail(.96),.030,'#722335',0],
      [tail(.83),.039,'#e83345',stop],[tail(.63),.042,'#e63846',stop],[tail(.55),.034,'#672432',0],
      [tail(.36),.035,'#8e3440',0]])
    const tip=(k)=>oval(side*.683,.277,.145*k,.052*k,24)
    inset(m,rear,rw,[[tip(1),.025,gunmetal,metal],[tip(.94),.042,bright,metal],[tip(.80),.039,chrome,metal],[tip(.73),.031,rubber,0]])
    outline(m,[[.458,.747],[.438,.700],[.402,.644],[.339,.604],[.267,.591],[.010,.590]]
      .map(([x,y])=>rear(side*x,y,.014)),.004,'#34393c')
    outline(m,[[.405,.369],[.546,.385],[.714,.410],[.829,.438]]
      .map(([x,y])=>rear(side*x,y,.020)),.007,'#a33640',stop)
    const splitter=[[.021,.218],[.287,.220],[.438,.244],[.535,.248],[.682,.238],[.788,.255],[.879,.304]]
    const lip=(u,y,d)=>front(side*u,y,d)
    for(let j=1;j<splitter.length;j++){
      const [a,ay]=splitter[j-1],[b,by]=splitter[j]
      face(m,[lip(a,ay,.019),lip(b,by,.019),lip(b,by-.025,.042),lip(a,ay-.025,.042)],fw,tint(col,.73),paint)
    }
    outline(m,splitter.map(([x,y])=>lip(x,y-.019,.041)),.007,gunmetal,metal)
    outline(m,[[.393,.553],[.472,.550],[.535,.555],[.605,.586],[.680,.624]].map(([x,y])=>rear(side*x,y,.018)),.006,'#43484a')
    const sx=.948,y=.735,z=-.972
    const vent=(r)=>oval(0,0,.148*r,.044*r,20,.66).map(([u,v])=>[side*(sx+.008*r),y+v,z+u])
    ring(m,vent(1),vent(.80),[side,0,0],chrome,metal)
    face(m,vent(.80),[side,0,0],rubber)
    outline(m,[[side*(sx+.013),y,z-.120],[side*(sx+.013),y,z+.121]],.005,gunmetal,metal)
  }
  const boot=[[-.741,.853],[-.542,.875],[-.24,.883],[0,.885],[.24,.883],[.542,.875],[.741,.853]]
  outline(m,boot.map(([x,y])=>rear(x,y,.023)),.014,tint(col,.74),paint)
  outline(m,boot.map(([x,y])=>rear(x,y-.016,.023)),.004,'#343b3d')
  for(const side of [-1,1]){
    const seamA=body.side(side,.905,.850,.007),seamB=body.side(side,.977,.815,.009)
    outline(m,[seamA,seamB,rear(side*.816,.821,.023),rear(side*.752,.847,.024)],.006,'#414649')
    const stripe=[[.052,.369],[.360,.369],[.542,.376],[.745,.395],[.870,.423]]
    outline(m,stripe.map(([x,y])=>rear(side*x,y,.020)),.008,gunmetal,metal)
  }
}
export function makeCar(name,make,year,spec,shape,ends,plateY,tuning,mass,hood){
  const mount=(dir,y,roll)=>{
    const half=spec.length*.5-.035
    if(roll)return dir*(half-sample(roll,y)[0]+.018)
    return dir*(half+(dir<0?.052:.035))
  }
  const plates=[plateY[0],mount(-1,plateY[0],shape.noseRoll),plateY[1],mount(1,plateY[1],shape.tailRoll)]
  return {name,make,year,spec,plates,tuning,mass,hood,build:(m,color)=>{
    const body=sculptBody(m,shape,spec,color)
    ends(m,body,color)
    for(const [dir,y,z] of [[-1,plates[0],plates[1]],[1,plates[2],plates[3]]]){
      const bracketDepth=shape.flushHandles?.021:.055
      m.box(0,y,z-dir*(bracketDepth/2+.001),.540,.132,bracketDepth,rubber)
      const point=(x,h)=>[x,h,z]
      face(m,[point(-.260,y-.055),point(.260,y-.055),point(.260,y+.055),point(-.260,y+.055)],
        [0,0,dir],'#eeede6')
    }
  }}
}
export const britishGrand={
  phantom:makeCar('팬텀','롤스로이스','2022 · 시리즈 II',
    {length:5.762,width:2.018,height:1.646,axleFront:1.968,axleRear:1.584,track:1.697,radius:.395},
    phantom,phantomDetails,[.359,.595],[61,6.15,.89],2560,1.60),
  continental:makeCar('컨티넨탈 GT 스피드','벤틀리','2021 · W12',
    {length:4.850,width:1.966,height:1.405,axleFront:1.541,axleRear:1.310,track:1.677,radius:.376},
    continental,continentalDetails,[.395,.500],[72,9.35,1.13],2273,1.42),
  dbs:makeCar('DBS 슈퍼레제라','애스턴마틴','2018 · V12',
    {length:4.712,width:1.968,height:1.280,axleFront:1.474,axleRear:1.331,track:1.655,radius:.359},
    dbsShape,(m,body,col)=>trackEnds(m,body,col,false,{face,outline,inset,oval,sample}),[.399,.523],[77,10.75,1.10],1693,1.30),
  amggt:makeCar('GT 블랙 시리즈','메르세데스-AMG','2020 · C190',
    {length:4.604,width:2.023,height:1.280,axleFront:1.394,axleRear:1.241,track:1.694,radius:.363},
    blackSeriesShape,(m,body,col)=>trackEnds(m,body,col,true,{face,outline,inset,oval,sample}),[.382,.531],[77,11.50,1.20],1615,1.30)
}
