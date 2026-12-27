// Original track-car bodywork in metres. Forward is -Z.
import {tint} from './mesh.js'

const carbon='#24292d',rubber='#121619',recess='#101316',glass='#34444e',led='#edfaff',tail='#df2637'
const up=[0,1,0],clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t
const span=(a,b,n)=>Array.from({length:n+1},(_,i)=>mix(a,b,i/n))
const sorted=a=>[...new Set(a.map(v=>Math.round(v*1e6)/1e6))].sort((a,b)=>a-b)
const ellipse=n=>Array.from({length:n},(_,i)=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)])

// The Hermite slopes keep the shoulders smooth where high fenders meet the low nose.
function profile(rows,t){
  let i=1
  while(i<rows.length-1&&t>rows[i][0])i++
  const a=rows[i-1],b=rows[i],p=rows[Math.max(0,i-2)],q=rows[Math.min(i+1,rows.length-1)]
  const width=b[0]-a[0],f=clamp((t-a[0])/width),f2=f*f,f3=f2*f
  return a.slice(1).map((v,j)=>{
    const n=j+1,slopeA=(b[n]-p[n])/(b[0]-p[0]),slopeB=(q[n]-v)/(q[0]-a[0])
    const h=(2*f3-3*f2+1)*v+(f3-2*f2+f)*width*slopeA+(3*f2-2*f3)*b[n]+(f3-f2)*width*slopeB
    return Math.min(Math.max(v,b[n]),Math.max(Math.min(v,b[n]),h))
  })
}
function face(m,pts,dir,color,mat=0){
  const [a,b]=pts,c=pts.at(-1),u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i])
  const dot=dir[0]*(u[1]*v[2]-u[2]*v[1])+dir[1]*(u[2]*v[0]-u[0]*v[2])+dir[2]*(u[0]*v[1]-u[1]*v[0])
  if(dot<0)pts.reverse()
  if(pts.length===4)m.quad(pts[0],pts[1],pts[2],pts[3],color,mat)
  else for(let j=1;j<pts.length-1;j++)m.tri(pts[0],pts[j],pts[j+1],color,mat)
}
function strip(m,rows,point,dir,color,mat=0){
  for(let i=1;i<rows.length;i++){
    const [a,b]=rows[i-1],[c,d]=rows[i]
    face(m,[point(...a),point(...b),point(...d),point(...c)],dir,color,mat)
  }
}
function line(m,points,r,color,mat=0){
  for(let i=1;i<points.length;i++)m.beam(points[i-1],points[i],r,color,mat)
}
function inset(m,contour,point,layers,dir){
  const rings=layers.map(l=>contour.map(([u,v])=>point(u*l[0],v*l[1],l[2])))
  for(let k=1;k<rings.length;k++){
    const a=rings[k-1],b=rings[k]
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      face(m,[a[i],a[j],b[j],b[i]],dir,layers[k-1][3],layers[k-1][4])
    }
  }
  const last=layers.at(-1)
  face(m,rings.at(-1),dir,last[3],last[4])
}

function makeBody(m,shape,color){
  const isRS=shape.style==='rs',{spec}=shape,half=spec.length/2-.024
  const paintAt=t=>shape.paintAt?.(t,color)??color
  const axles=[-spec.axleFront,spec.axleRear],well=spec.radius+.040
  const upper=(x,t,h=0)=>{
    const [width,deck,crown,shoulder]=profile(shape.shell,t),f=Math.abs(x)
    let ridge=f<.80?mix(deck,crown,Math.sin(f/.80*Math.PI/2)**3):mix(crown,shoulder,((f-.80)/.20)**1.7)
    ridge+=Math.max(0,foot(t)+.024-shoulder)*f**4
    if(shape.style==='gt'&&t>.10&&t<.68){
      const valley=Math.sin(Math.PI*(t-.10)/.58)*Math.exp(-(((f-.65)/.18)**2))
      ridge-=.120*valley
    }
    const corner=shape.endCurve[t>0?1:0]*Math.sign(t)*clamp((Math.abs(t)-.73)/.27)**2
    return [x*width,ridge+h,t*half-corner*f**2.7]
  }
  const foot=t=>{
    const gap=Math.min(...axles.map(a=>Math.abs(t*half-a)))
    return gap<=well+.000002?spec.radius+Math.sqrt(Math.max(0,well**2-gap**2)):shape.sill
  }
  const flank=(s,t,v,out=0)=>{
    const [x,h,z]=upper(s,t),lo=foot(t),arch=clamp((lo-shape.sill)/.17)
    const scale=mix(.907+.082*arch,1,v)+.038*Math.sin(Math.PI*v)
    return [x*scale+s*out,mix(lo,Math.max(h,lo+.024),v),z]
  }
  const sideAt=(s,t,y,out=0)=>{
    const [,top]=flank(s,t,1),bottom=foot(t)
    return flank(s,t,clamp((y-bottom)/(top-bottom)),out)
  }
  const stations=[...span(-1,1,24).filter(t=>axles.every(a=>Math.abs(t*half-a)>well)),...shape.shell.map(r=>r[0])]
  for(const axle of axles){
    for(const a of span(0,Math.PI,18))stations.push((axle+well*Math.cos(a))/half)
    for(const sign of [-1,1])stations.push((axle+sign*(well+.0015))/half)
  }
  const ts=sorted(stations),xs=[0,.27,.48,.64,.74,.80,.88,.953,1],vs=[0,.16,.44,.74,1]
  for(const s of [-1,1]){
    for(let i=1;i<ts.length;i++){
      const a=ts[i-1],b=ts[i],paint=paintAt((a+b)/2)
      for(let j=1;j<xs.length;j++){
        const l=xs[j-1]*s,r=xs[j]*s
        face(m,[upper(l,a),upper(r,a),upper(r,b),upper(l,b)],up,paint,1)
      }
      for(let j=1;j<vs.length;j++){
        const low=vs[j-1],high=vs[j]
        face(m,[flank(s,a,low),flank(s,b,low),flank(s,b,high),flank(s,a,high)],[s,.08,0],j===1?tint(paint,.87):paint,1)
      }
    }
    for(const axle of axles){
      const rim=(a,depth=0)=>{
        const t=(axle+well*Math.cos(a))/half,[x,,z]=flank(s,t,0)
        return [x-s*depth,spec.radius+well*Math.sin(a),z]
      }
      for(let i=0;i<18;i++){
        const a=i*Math.PI/18,b=(i+1)*Math.PI/18,mid=(a+b)/2
        face(m,[rim(a),rim(b),rim(b,.255),rim(a,.255)],[0,-Math.sin(mid),-Math.cos(mid)],rubber)
        face(m,[rim(a,.255),rim(b,.255),[s*(spec.track/2-.19),shape.sill,axle]],[s,0,0],'#16191c')
      }
    }
  }
  function end(dir,f,y,out=0){
    const [x,,z]=upper(f,dir)
    return [x,y,z+dir*(out-.068*(1-clamp((y-shape.sill)/.18)))]
  }
  for(const dir of [-1,1])for(const s of [-1,1]){
    const endPoint=(f,v)=>{
      const [x,,z]=flank(s,dir,v),top=upper(f*s,dir)[1]
      const p=end(dir,s*f,mix(shape.sill,top,v)),blend=clamp((f-.8)/.2)**8
      return [mix(p[0],x,blend),p[1],mix(p[2],z,blend)]
    }
    for(let i=1;i<xs.length;i++)for(let j=1;j<vs.length;j++){
      const a=xs[i-1],b=xs[i],lo=vs[j-1],hi=vs[j]
      face(m,[endPoint(a,lo),endPoint(b,lo),endPoint(b,hi),endPoint(a,hi)],[0,0,dir],j===1?carbon:paintAt(dir),j===1?0:1)
    }
  }
  m.box(0,shape.sill+.015,0,spec.track-.22,.044,spec.length-.68,carbon)
  function cabin(t,s,v,out=0){
    const [base,roof,high]=profile(shape.cabin,t)
    const width=profile(shape.shell,t)[0],baseY=upper(s*base/width,t)[1]+.005
    const x=mix(base,roof,v)+Math.sin(v*Math.PI)*.023
    return [s*(x+out),mix(baseY,high-.046,v),t*half]
  }
  function roof(t,s,v,offset=0){
    const [,width,h]=profile(shape.cabin,t)
    return [s*v*width,h-.046*v**2.8+offset,t*half]
  }
  const [windStart,windEnd,backStart,backEnd]=shape.glazing
  const lastSide=shape.sideEnd??(isRS?.625:backEnd-.063)
  const cabinStart=shape.cabin[0][0],cabinEnd=shape.cabin.at(-1)[0]
  const cabinTs=sorted([...span(cabinStart,cabinEnd,18),...shape.cabin.map(p=>p[0]),...shape.glazing,windEnd-.009,backStart+.01,shape.quarter,shape.quarter+.018])
  const roofBands=[0,.34,.58,.78,.96,1]
  for(const s of [-1,1])for(let i=1;i<cabinTs.length;i++){
    const a=cabinTs[i-1],b=cabinTs[i],t=(a+b)/2
    const wind=t>=windStart&&t<windEnd,rear=t>=backStart&&t<backEnd
    for(let j=1;j<roofBands.length;j++){
      const l=roofBands[j-1],r=roofBands[j]
      let fill=paintAt(t),mat=1
      if(wind||rear){fill=glass;mat=2}
      if((wind||rear)&&(r===1||t>windEnd-.009&&wind||t<backStart+.01&&rear)){fill=rubber;mat=0}
      if(shape.style==='720'&&t>=windEnd&&t<backStart&&l>.33&&r<=.96){fill='#2b3439';mat=2}
      face(m,[roof(a,s,l),roof(b,s,l),roof(b,s,r),roof(a,s,r)],up,fill,mat)
    }
    // A triangular side window follows the actual A and C pillar inclinations.
    const windowBands=row=>{
      const front=clamp((row-cabinStart-.023)/(windEnd-cabinStart+.025))
      const rear=clamp((lastSide-row)/(lastSide-(backStart+.033)))
      const aperture=.895*Math.min(front,rear)
      return [0,.052,.052+.44*aperture,.052+aperture,.063+aperture,1]
    }
    const bandA=windowBands(a),bandB=windowBands(b),open=windowBands(t)[3]>.053
    for(let j=1;j<bandA.length;j++){
      const glazed=open&&(j===2||j===3),pillar=t>=shape.quarter&&t<shape.quarter+.018
      const border=open&&(j===1||j===4||glazed&&pillar)
      const painted=shape.darkPillars||(shape.style==='720'&&t<=.325)?carbon:paintAt(t)
      const points=[cabin(a,s,bandA[j-1]),cabin(b,s,bandB[j-1]),cabin(b,s,bandB[j]),cabin(a,s,bandA[j])]
      if(bandA[j]===bandA[j-1])points.pop()
      if(bandB[j]===bandB[j-1])points.splice(2,1)
      if(points.length>=3)face(m,points,[s,.32,0],border?rubber:glazed?glass:painted,border?0:glazed?2:1)
    }
  }
  for(const t of [cabinStart,cabinEnd])for(const s of [-1,1]){
    face(m,[upper(0,t),cabin(t,s,0),cabin(t,s,1),roof(t,s,0)],[0,0,Math.sign(t)],paintAt(t),1)
  }
  for(const s of [-1,1]){
    const doors=shape.doors??[[[-.335,.720],[-.321,.590],[-.283,.340],[-.221,.255],[.115,.249],[.233,.291],[.286,.557],[.308,.735]]]
    for(const outline of doors)line(m,outline.map(([t,y])=>sideAt(s,t,y,.008)),.0045,'#35373a')
    const rocker=[[-.34,.148,.222],[-.21,.13,.194],[.12,.135,.177],[.346,.16,.268]]
    strip(m,rocker.map(([t,l,h])=>[[t,l],[t,h]]),(t,y)=>sideAt(s,t,y,.021),[s,0,0],carbon)
    const [x,y,z]=cabin(isRS?-.277:-.322,s,.14)
    m.beam([x,y,z],[x+s*.129,y+.055,z+.047],.018,carbon)
    const mirror=(u,v,d)=>[x+s*(.159+.110*u),y+.076+.051*v,z+.024+d+.023*u]
    inset(m,ellipse(12),mirror,[[.53,.57,-.079,color,1],[1,1,-.007,color,1],[.93,.91,.059,carbon,0],[.76,.73,.064,'#839ba4',6]],[0,0,1])
    for(const [t,h] of shape.handles??[[.188,isRS?.715:.640]]){
      const grip=sideAt(s,t,h,.012)
      m.beam([grip[0],grip[1],grip[2]-.055],[grip[0]+s*.005,grip[1]+.004,grip[2]+.055],.011,carbon)
    }
  }
  return {upper,end,flank,sideAt,cabin,roof}
}
function mountPlates(m,plates){
  for(const [i,dir] of [-1,1].entries()){
    const [y,z]=plates.slice(2*i,2*i+2)
    m.box(0,y,z-dir*.027,.542,.132,.051,rubber)
    face(m,[[-.260,y-.055,z],[.260,y-.055,z],[.260,y+.055,z],[-.260,y+.055,z]],[0,0,dir],'#eeede6')
  }
}
function exhaust(m,x,y,z,rx,ry){
  const mouth=(u,v,d)=>[x+u*rx,y+v*ry,z+d]
  inset(m,ellipse(22),mouth,[[1,1,-.047,'#575b5e',6],[.99,.99,0,'#9ba0a1',6],[.84,.82,.004,'#494b4c',6],[.76,.74,-.038,recess,0]],[0,0,1])
}
function foil(m,rows,base,skew=0){
  // Each station describes a closed, cambered airfoil section.
  const ring=([x,y,z,chord])=>[[x,y,z],[x,y+.017,z+chord*.22],[x,y+skew+.009,z+chord],
    [x,y+skew-.006,z+chord],[x,y-.014,z+chord*.17]]
  for(let i=1;i<rows.length;i++){
    const a=ring(rows[i-1]),b=ring(rows[i])
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length
      const normal=[[0,1,-1],[0,1,0],[0,0,1],[0,-1,0],[0,-1,-1]][j]
      face(m,[a[j],b[j],b[k],a[k]],normal,j===1?base:carbon)
    }
  }
  for(const [row,s] of [[rows[0],-1],[rows.at(-1),1]])face(m,ring(row),[s,0,0],carbon)
}
function fin(m,x,thickness,outline,color=carbon){
  for(const s of [-1,1])face(m,outline.map(([z,y])=>[x+s*thickness/2,y,z]),[s,0,0],color)
  for(let i=0;i<outline.length;i++){
    const [z,y]=outline[i],[w,h]=outline[(i+1)%outline.length]
    const a=x-thickness/2,b=x+thickness/2
    m.quad([a,y,z],[b,y,z],[b,h,w],[a,h,w],color)
  }
}
function diffuser(m,body){
  const {end}=body
  for(const s of [-1,1]){
    const p=(f,y)=>end(1,s*f,y,.023)
    strip(m,[[0,.146,.310],[.34,.14,.325],[.63,.152,.322],[.84,.190,.355],[.965,.222,.375]]
      .map(([x,l,h])=>[[x,l],[x,h]]),p,[0,0,1],carbon)
    for(const f of [.21,.43,.66]){
      const z=end(1,s*f,.23,.025)[2]
      fin(m,end(1,s*f,.23)[0],.013,[[z-.37,.137],[z-.15,.118],[z+.029,.111+f*.025],[z+.029,.278],[z-.22,.228]])
    }
    const stripRows=[[0,.119,.152],[.46,.126,.159],[.75,.156,.188],[.95,.200,.220]]
    strip(m,stripRows.map(([x,l,h])=>[[x,l],[x,h]]),p,[0,-.2,1],rubber)
  }
}
function frontIntake(m,end,side,centerX,centerY,rx,ry,outline){
  const p=(u,v,d)=>end(-1,side*(centerX+u*rx),centerY+v*ry,d)
  inset(m,outline,p,[[1,1,.019,carbon,0],[.89,.75,.023,'#363b3e',0],[.81,.64,.011,recess,0]],[0,.1,-1])
  for(let i=-2;i<=2;i++){
    const x=i*.28
    line(m,[p(x-.04,-.48,.021),p(x+.03,.47,.021)],.0042,'#4c5052')
  }
}
function model(make,name,year,shape,heights,tuning,mass,details){
  const {spec}=shape
  // The bracket stands clear of the front grille lattice and the rear mesh.
  const plateEnd=spec.length/2+.020,plates=[heights[0],-plateEnd,heights[1],plateEnd]
  return {make,name,year,spec,plates,tuning,mass,hood:spec.height-.04,
    build(m,color){
      const body=makeBody(m,shape,color)
      details(m,body,color)
      mountPlates(m,plates)
    }}
}

export {model,face,strip,line,inset,ellipse,span,exhaust,foil,fin,diffuser,frontIntake,carbon,rubber,recess,led,tail,up}
