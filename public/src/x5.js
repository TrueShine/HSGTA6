import {projector,enamelBadge,hoodFold} from './crossover-trim.js'
// 2024 X5 xDrive40i. Coordinates are metres, with the nose towards -Z.
import {tint} from './mesh.js'
import {buildSideMirror} from './suv-mirror.js'

export const x5Spec=Object.freeze({
  axleFront:1.565,axleRear:1.410,track:1.6875,radius:.3738,length:4.935,width:2.004
})

const halfLength=2.454,black='#202426',dark='#343b40',chrome='#c8cdd0',rubber='#222527'
const axles=[-x5Spec.axleFront,x5Spec.axleRear],archR=.420
const mix=(a,b,t)=>a+(b-a)*t
function panel(m,pts,out,c,mat=0){
  const [a,b,d]=[pts[0],pts[1],pts.at(-1)]
  const u=b.map((x,i)=>x-a[i]),v=d.map((x,i)=>x-a[i])
  const dot=(u[1]*v[2]-u[2]*v[1])*out[0]+(u[2]*v[0]-u[0]*v[2])*out[1]+(u[0]*v[1]-u[1]*v[0])*out[2]
  if(dot<0)pts.reverse()
  if(pts.length===4)m.quad(pts[0],pts[1],pts[2],pts[3],c,mat)
  else for(let i=1;i+1<pts.length;i++)m.tri(pts[0],pts[i],pts[i+1],c,mat)
}
function interpolate(rows,z){
  let i=1
  while(i<rows.length-1&&z>rows[i][0])i++
  const a=rows[i-1],b=rows[i],t=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])))
  return a.slice(1).map((value,k)=>mix(value,b[k+1],t))
}
const body=[
  // longitudinal station, half width, shoulder, crown, rocker level
  [-halfLength,.967,1.015,1.042,.273],[-2.30,.988,1.032,1.059,.266],[-2.06,1.0,1.059,1.088,.242],
  [-1.62,1.002,1.090,1.123,.237],[-1.12,.993,1.097,1.145,.218],[-.53,.982,1.106,1.146,.213],
  [.29,.982,1.108,1.159,.214],[.97,.997,1.131,1.183,.22],[1.40,1.002,1.151,1.199,.235],
  [1.88,.993,1.162,1.211,.248],[2.19,.981,1.173,1.205,.274],[halfLength,.948,1.141,1.177,.309]
]
function curvedZ(z,x,width){
  const end=Math.max(0,(Math.abs(z)-1.85)/(halfLength-1.85))
  return z-Math.sign(z)*.166*end*end*(Math.abs(x)/width)**3
}
function opening(z,lower){
  const dz=Math.min(...axles.map(axle=>Math.abs(z-axle)))
  return dz<archR?x5Spec.radius+Math.sqrt(Math.max(0,archR*archR-dz*dz)):lower
}

function shell(m,paint){
  const stations=body.map(r=>r[0])
  for(const axle of axles)for(let i=0;i<=16;i++){
    const z=axle+archR*Math.cos(i*Math.PI/16)
    stations.push(z)
    if(i===0||i===16)stations.push(z+Math.sign(z-axle)*.003,z-Math.sign(z-axle)*.003)
  }
  stations.sort((a,b)=>a-b)
  for(const s of [-1,1]){
    function section(z){
      const [w,lip,top,lo]=interpolate(body,z),base=opening(z,lo)
      const nearWheel=Math.min(1,Math.max(0,(base-lo)/.14))
      return [[w*(.922+.069*nearWheel),base],[w*(.960+.033*nearWheel),Math.max(base+.012,.38)],
        [w*.992,Math.max(.61,base+.022)],[w,lip-.135],[w*.988,lip-.045],
        [w*.949,lip],[w*.716,top+.007],[w*.54,top-.008],[0,top]]
        .map(([x,y])=>[s*x,y,curvedZ(z,x,w)])
    }
    // Only the lower three bands follow the wheel openings. Keep the end curvature on both.
    const upper=stations.filter(z=>Math.abs(z)>1.85||body.some(row=>row[0]===z))
    const cols=[rubber,tint(paint,.76),tint(paint,.92),paint,tint(paint,1.013),paint,tint(paint,.975),paint]
    for(const {steps,start,end} of [{steps:stations,start:0,end:3},{steps:upper,start:3,end:8}]){
      let last=section(steps[0])
      for(const z of steps.slice(1)){
        const next=section(z)
        for(let k=start;k<end;k++)panel(m,[last[k],next[k],next[k+1],last[k+1]],[s,k>3?1:.03,0],cols[k],k?1:0)
        last=next
      }
    }
    const folds=[-2.44,-2.30,-2.06,-1.62,-1.26].map(z=>{
      const [w,,top]=interpolate(body,z),f=.40+.29*(z+2.44)/1.18
      const y=f<.54?top-.008*f/.54:top-.008+.015*(f-.54)/.176
      return [s*w*f,y+.002,curvedZ(z,w*f,w)]
    })
    hoodFold(m,folds,.012,tint(paint,.83),tint(paint,1.06))
    for(const dir of [-1,1]){
      const z=dir*halfLength,[w,,top,lo]=interpolate(body,z),at=(u,h)=>[s*u*w,h,curvedZ(z,u*w,w)]
      // Vertical jamb at the outer edge and a curved bumper/bonnet transition.
      for(const [a,b] of [[0,.50],[.50,.72],[.72,.90],[.90,.948],[.948,.988]]){
        const topY=u=>top-.012*u-.045*Math.max(0,(u-.716)/.272)
        const bottomY=u=>lo+Math.max(0,(u-.92)/.07)*.19
        panel(m,[at(a,bottomY(a)),at(b,bottomY(b)),at(b,topY(b)),at(a,topY(a))],[0,0,dir],paint,1)
      }
    }
    for(const axle of axles){
      const arc=(a,r,inset)=>{
        const z=axle+r*Math.cos(a),[w]=interpolate(body,z)
        return [s*(w-inset),x5Spec.radius+r*Math.sin(a),z]
      }
      for(let i=0;i<16;i++){
        const a=i*Math.PI/16,b=(i+1)*Math.PI/16
        panel(m,[arc(a,archR+.043,-.002),arc(b,archR+.043,-.002),arc(b,archR,-.003),arc(a,archR,-.003)],[s,.02,0],'#414546')
        panel(m,[arc(a,archR,-.003),arc(b,archR,-.003),arc(b,archR,.14),arc(a,archR,.14)],
          [0,-Math.sin((a+b)/2),-Math.cos((a+b)/2)],'#252a2b')
      }
      // Dark fender returns extend to the bottoms of the wheel openings.
      for(const dir of [-1,1]){
        const z=axle+dir*archR,[w]=interpolate(body,z)
        panel(m,[[s*(w-.025),.259,z],[s*w,x5Spec.radius,z],[s*(w-.013),x5Spec.radius,z+dir*.038],[s*(w-.036),.26,z+dir*.047]],[s,0,0],dark)
      }
    }
    const corners=[[-1.12,.257],[-.98,.218],[.91,.225],[1.05,.275],[.91,.325],[-1.04,.32]]
    panel(m,corners.map(([z,y])=>[s*.966,y,z]),[s,0,0],dark)
    panel(m,[[-1.00,.258],[.86,.255],[.92,.277],[-1.02,.278]].map(([z,y])=>[s*.972,y,z]),[s,0,0],chrome,6)
  }
  m.box(0,.240,0,1.48,.055,3.75,rubber)
}

// A rising belt and a tapering C/D pillar keep the profile distinct from the coupe-like X6.
const cabin=[
  [-1.117,.872,1.135,.851,1.145],[-.95,.878,1.139,.794,1.321],[-.55,.894,1.146,.728,1.616],
  [-.37,.898,1.150,.730,1.688],[-.12,.902,1.155,.735,1.711],[.71,.903,1.174,.742,1.719],
  [1.39,.902,1.193,.738,1.699],[1.69,.891,1.202,.731,1.678],
  [1.93,.876,1.209,.757,1.54],[2.21,.85,1.216,.819,1.233]
]
function flankPoint(s,z,v,out=0){
  const [bottom,lo,top,hi]=interpolate(cabin,z)
  return [s*(mix(bottom,top,v)+out),mix(lo,hi,v),z]
}
function greenhouse(m,paint){
  for(const s of [-1,1]){
    for(let i=1;i<cabin.length;i++){
      const a=cabin[i-1][0],b=cabin[i][0]
      panel(m,[flankPoint(s,a,0),flankPoint(s,b,0),flankPoint(s,b,1),flankPoint(s,a,1)],[s,.2,0],paint,1)
      const roof=(z,t)=>{const [, ,w,h]=interpolate(cabin,z);return [s*w*t,h+.015*(1-t*t),z]}
      for(const [l,r] of [[0,.8],[.8,1]])panel(m,[roof(a,l),roof(a,r),roof(b,r),roof(b,l)],[0,1,0],paint,1)
    }
    // Offset trim, glass and uprights are laid onto the sloping cabin, including
    // the kink where the rear quarter window meets the D pillar.
    const bays=[[-.97,-.42,-.008,.03],[.085,.085,.77,.86],[.94,.89,1.63,1.96]]
    for(const [l0,l1,r1,r0] of bays){
      const q=(a,b,c,d,lo,hi,off)=>[flankPoint(s,a,lo,off),flankPoint(s,d,lo,off),flankPoint(s,c,hi,off),flankPoint(s,b,hi,off)]
      panel(m,q(l0,l1,r1,r0,.05,.92,.006),[s,.26,0],chrome,6)
      panel(m,q(l0+.016,l1+.015,r1-.014,r0-.015,.085,.88,.011),[s,.26,0],'#262e32')
      panel(m,q(l0+.038,l1+.036,r1-.031,r0-.031,.117,.85,.017),[s,.26,0],l0<0?'#536d77':'#414f55',2)
    }
    panel(m,[flankPoint(s,.023,.10,.018),flankPoint(s,.077,.10,.018),flankPoint(s,.077,.91,.016),flankPoint(s,-.001,.91,.016)],[s,.2,0],black,1)
    m.beam([s*.694,1.701,-.33],[s*.695,1.741,-.21],.016,dark)
    m.beam([s*.695,1.741,-.21],[s*.700,1.748,1.29],.017,chrome,6)
    m.beam([s*.700,1.748,1.29],[s*.708,1.69,1.51],.016,dark)
  }
  // Expansive raked windshield and tinted rear gate glass.
  /** @type {Array<[number,number,number,number,string]>} */
  const windshields=[[-1.053,-.426,.810,.689,'#58717e'],[1.73,2.15,.694,.784,'#3a4e58']]
  for(const [za,zb,wa,wb,c] of windshields){
    const p=(x,z,off)=>{const [,,w,h]=interpolate(cabin,z);return [x,h+.018*(1-(x/w)**2)+off,z]}
    const dir=za<0?-1:1,ends=[za,...cabin.map(c=>c[0]).filter(z=>z>za&&z<zb),zb]
    for(let k=0;k<ends.length-1;k++){
      const a=ends[k],b=ends[k+1],width=z=>mix(wa,wb,(z-za)/(zb-za))
      const ah=a+(k===0?.015:0),bh=b-(k===ends.length-2?.016:0)
      for(const side of [-1,1]){
        panel(m,[p(0,a,.007),p(side*width(a),a,.007),p(side*width(b),b,.007),p(0,b,.007)],[0,.5,dir],black)
        panel(m,[p(0,ah,.012),p(side*(width(ah)-.023),ah,.012),p(side*(width(bh)-.023),bh,.012),p(0,bh,.012)],[0,.5,dir],c,2)
      }
    }
  }
  for(const [a,b] of [[-.15,.56],[.60,1.32]]){
    const P=(u,z)=>[u,interpolate(cabin,z)[3]+.024,z]
    panel(m,[P(-.57,a),P(.57,a),P(.57,b),P(-.57,b)],[0,1,0],'#323c40',2)
  }
}

// Slice the graphic into narrow strips following the bumper's curvature.
// A single flat polygon would sink behind the shell at oblique viewpoints.
function curvedPatch(points,emit){
  const xs=points.map(p=>p[0]),lo=Math.min(...xs),hi=Math.max(...xs)
  if(hi-lo<.11){emit(points);return}
  function clip(poly,x,sign){
    const result=[]
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],d=(a[0]-x)*sign,e=(b[0]-x)*sign
      if(d>=0)result.push(a)
      if(d*e<0)result.push([x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])])
    }
    return result
  }
  const count=Math.ceil((hi-lo)/.10)
  for(let j=0;j<count;j++){
    const left=lo+(hi-lo)*j/count,right=lo+(hi-lo)*(j+1)/count
    const strip=clip(clip(points,left,1),right,-1)
    if(strip.length>=3)emit(strip)
  }
}

function ends(m,paint,dir){
  const z=dir*halfLength,[w]=interpolate(body,z),out=[0,0,dir]
  const p=(x,y,v)=>[x,y,curvedZ(z,x,w)+dir*v]
  const patch=(points,col,mat=0,v=.006)=>curvedPatch(points,part=>panel(m,part.map(([x,y])=>p(x,y,v)),out,col,mat))
  const stroke=(a,b,weight,col,mat,off)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
    const u=-dy*weight/(2*length),v=dx*weight/(2*length)
    patch([[a[0]-u,a[1]-v],[b[0]-u,b[1]-v],[b[0]+u,b[1]+v],[a[0]+u,a[1]+v]],col,mat,off)
  }
  for(const side of [-1,1]){
    const surface=(points,col,mat=0,v=.006)=>patch(points.map(([x,y])=>[side*x,y]),col,mat,v)
    const line=(a,b,weight,col,mat,v)=>stroke([side*a[0],a[1]],[side*b[0],b[1]],weight,col,mat,v)
    if(dir===-1){
      const kidney=[[.017,.979],[.054,1.012],[.403,1.012],[.487,.987],[.484,.945],[.425,.739],[.379,.698],[.093,.692],[.043,.720],[.021,.792]]
      surface(kidney,chrome,6,.008)
      const inner=kidney.map(([x,y])=>[.254+(x-.254)*.922,.85+(y-.85)*.875])
      surface(inner,'#171c20',0,.010)
      for(let j=0;j<inner.length;j++){
        const k=(j+1)%inner.length
        const vertex=(pt,d)=>p(side*pt[0],pt[1],d)
        panel(m,[vertex(kidney[j],.009),vertex(kidney[k],.009),vertex(inner[k],.014),vertex(inner[j],.014)],out,j<4?'#c2cbd0':'#66757b',6)
      }
      for(let i=0;i<8;i++){
        const x=.065+i*.049
        const low=.728+Math.max(0,i-6)*.065
        surface([[x,low],[x+.014,low],[x+.023,.982],[x+.006,.982]],i%2?'#88939b':'#a4aeb0',6,.012)
        line([x+.018,.976],[x+.013,low+.016],.005,'#555e62',0,.013)
      }
      // Thin double-chevron daytime signatures occupy the outer lamp assemblies.
      surface([[.484,.991],[.792,1.024],[.948,1.000],[.932,.920],[.695,.901],[.505,.909]],'#374046',1,.008)
      for(const x of [.55,.721]){
        surface([[x,.946],[x+.114,.960],[x+.091,.979],[x+.01,.974]],'#73858b',2,.010)
        line([x+.01,.974],[x+.072,.962],.014,'#e3f4f2',3,.012)
        line([x+.072,.962],[x+.091,1.003],.015,'#e3f4f2',3,.012)
        projector(m,(u,v,d)=>p(side*(x+.044)+u,.941+v,d),.035,.014,.016)
      }
      // Outer vertical air curtain and triangular lower opening.
      surface([[.687,.784],[.899,.878],[.966,.865],[.946,.534],[.904,.413],[.763,.402],[.667,.487]],'#31393f',0,.007)
      surface([[.780,.719],[.917,.802],[.926,.765],[.900,.496],[.834,.470]],'#151c20',0,.010)
      for(const y of [.566,.644,.722])line([.840,y-.021],[.907,y+.020],.014,'#69777b',6,.013)
      line([.732,.455],[.891,.464],.019,'#9ca8ad',6,.011)
      surface([[.0,.609],[.472,.612],[.615,.563],[.733,.404],[.536,.352],[0,.356]],'#242a2d',0,.009)
      for(let i=0;i<3;i++)line([.0,.401+i*.052],[.496+i*.030,.405+i*.052],.009,'#626c70',0,.011)
      surface([[0,.293],[.476,.299],[.722,.348],[.802,.385],[.530,.368],[0,.346]],chrome,6,.009)
    }else{
      surface([[.202,1.081],[.439,1.129],[.772,1.159],[.937,1.135],[.943,.965],[.746,.947],[.475,.979],[.203,1.014]],'#513537',1,.007)
      surface([[.237,1.073],[.469,1.11],[.797,1.126],[.907,1.111],[.897,1.000],[.748,.989],[.49,1.010],[.239,1.026]],'#39282d',1,.009)
      const red='#dd4144',edge='#a92b36'
      line([.241,1.049],[.486,1.086],.022,red,4,.011)
      line([.486,1.086],[.646,1.062],.028,red,4,.011)
      line([.646,1.062],[.761,1.114],.025,red,4,.011)
      line([.761,1.114],[.911,1.103],.022,red,4,.011)
      line([.471,1.022],[.625,1.054],.019,edge,4,.012)
      line([.625,1.054],[.764,1.011],.027,red,4,.012)
      line([.764,1.011],[.914,1.022],.019,red,4,.012)
      line([.277,1.019],[.386,1.033],.012,'#c6cdd0',6,.012)
      line([.66,.670],[.707,.958],.007,tint(paint,.42),0,.012)
      line([.0,.642],[.770,.646],.010,'#71787a',0,.008)
      surface([[.775,.674],[.898,.688],[.915,.725],[.794,.71]],'#a93c3e',4,.008)
      surface([[0,.326],[.777,.326],[.920,.400],[.905,.571],[.747,.548],[.47,.511],[0,.505]],dark,0,.007)
      surface([[0,.335],[.532,.340],[.636,.366],[.543,.402],[0,.409]],'#b9c1c3',6,.011)
      const exhaust=[[.580,.393],[.615,.466],[.822,.478],[.852,.449],[.819,.370],[.648,.367]]
      surface(exhaust,chrome,6,.011)
      surface(exhaust.map(([x,y])=>[.71+(x-.71)*.82,.418+(y-.418)*.64]),'#191d20',0,.013)
    }
  }
  if(dir===1){
    enamelBadge(m,(u,v,d)=>p(u,1.054+v,.009+d),.039,.039,false)
    // Slanted metal model lettering on the passenger side of the split tailgate.
    for(const path of [[[.473,.860],[.522,.908]],[[.490,.908],[.515,.860]],[[.583,.908],[.540,.908],[.534,.885],[.571,.885],[.568,.860],[.525,.860]]]){
      for(let i=1;i<path.length;i++)stroke(path[i-1],path[i],.008,'#b6c4c9',6,.013)
    }
  }
  else enamelBadge(m,(u,v,d)=>[u,1.051-v*.109+d,-2.409-v],.045,.042,false)
  // Neutral Korean-format plate carrier for the runtime registration overlay.
  const cy=dir===1?.833:.55,pw=.52,ph=.113
  const rect=(x,y,width,height,c,off)=>patch([[x-width/2,y-height/2],[x+width/2,y-height/2],[x+width/2,y+height/2],[x-width/2,y+height/2]],c,0,off)
  rect(0,cy,pw+.026,ph+.022,'#505657',.011)
  rect(0,cy,pw,ph,'#dce2da',.012)
  // Front-facing signs reverse lateral coordinates; both sides read from outside.
  rect(-dir*.243,cy,.021,ph,'#477da3',.013)

}

function sides(m,paint){
  for(const s of [-1,1]){
    const V=(z,y,extra)=>[s*(interpolate(body,z)[0]+extra),y,z]
    const shape=(points,col,mat=0,v=.002)=>panel(m,points.map(([z,y])=>V(z,y,v)),[s,0,0],col,mat)
    // Recessed breather with three horizontal metallic blades behind the front arch.
    shape([[-1.13,.642],[-1.10,.847],[-.967,.862],[-.803,.849],[-.992,.803]],dark)
    for(let i=0;i<3;i++)shape([[-1.055,.787+i*.022],[-.875,.815+i*.014],[-.853,.823+i*.014],[-1.052,.796+i*.022]],chrome,6,.005)
    for(const z of [-1.032,.064,.997]){
      const lean=z>.5?-.16:.046
      const pts=[[z,.994],[z+.012,.994],[z+lean+.010,.45],[z+lean,.445]]
      shape(pts,'#687074',0,.0005)
    }
    for(const z of [-.07,.88]){
      shape([[z-.093,1.009],[z-.064,1.037],[z+.082,1.038],[z+.101,1.025],[z+.069,1.005]],tint(paint,.69),1)
      shape([[z-.077,1.025],[z-.061,1.041],[z+.072,1.041],[z+.087,1.030]],chrome,6,.005)
    }
    buildSideMirror(m,'x5',s,paint)
  }
  // Gate spoiler, high-mounted stop strip, rear wiper and small shark-fin aerial.
  panel(m,[[-.763,1.694,1.64],[.763,1.694,1.64],[.747,1.655,1.92],[-.747,1.655,1.92]],[0,1,0],paint,1)
  panel(m,[[-.747,1.655,1.92],[.747,1.655,1.92],[.712,1.614,1.913],[-.712,1.614,1.913]],[0,0,1],dark)
  m.box(0,1.641,1.923,.654,.015,.008,'#bf393d',4)
  m.beam([.12,1.319,2.124],[-.406,1.310,2.138],.011,black)
  for(const s of [-1,1])panel(m,[[s*.032,1.711,1.04],[s*.023,1.755,1.23],[s*.028,1.716,1.30]],[s,0,0],paint,1)
}

export function buildX5(m,color='#f1f0eb'){
  shell(m,color)
  greenhouse(m,color)
  sides(m,color)
  ends(m,color,-1)
  ends(m,color,1)
}
