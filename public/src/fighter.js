// HS-21 is the Hwasun mountain flying club's fictional two-engine display jet.
// All dimensions are in metres, with the nose pointing towards local −Z.
import {clamp,mix,multiply,pose,smooth,TAU} from './math.js'
import {tint} from './mesh.js'

const orange='#fd7736',ivory='#e2dfcd',slate='#60737e',ink='#273741',rubber='#242a2e'
const titanium='#9ba3a1',hotMetal='#756968'
const nose=-7.8,nozzleZ=7.4,exhaustX=.73,exhaustY=1.58
const eye=[0,2.25,-3.23]
const spec={width:3,length:15.2,height:4.05,axleFront:4.12,axleRear:1.28,track:3.08,radius:.35}

function panel(m,a,b,c,d,out,color,material=0){
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
  if((uy*vz-uz*vy)*out[0]+(uz*vx-ux*vz)*out[1]+(ux*vy-uy*vx)*out[2]>=0)
    m.quad(a,b,c,d,color,material)
  else m.quad(d,c,b,a,color,material)
}

// Front and rear rings have corresponding vertices. Their sections may be
// sheared (intake lips) or angular (the chines along the nose).
function shell(m,rings,color,material=1,cap=true){
  const count=rings[0].length
  const centre=ring=>ring.reduce((p,q)=>p.map((n,k)=>n+q[k]/count),[0,0,0])
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i],mid=centre(a)
    for(let k=0;k<count;k++){
      const j=(k+1)%count,out=a[k].map((v,axis)=>(v+a[j][axis])*.5-mid[axis])
      const col=typeof color==='function'?color(i,k):color
      panel(m,a[k],a[j],b[j],b[k],out,col,material)
    }
  }
  if(cap)for(const [i,s] of [[0,-1],[rings.length-1,1]]){
    const ring=rings[i],mid=centre(ring)
    for(let j=0;j<count;j++){
      const a=ring[j],b=ring[(j+1)%count]
      const sign=(a[0]-mid[0])*(b[1]-mid[1])-(a[1]-mid[1])*(b[0]-mid[0])
      const col=typeof color==='function'?color(Math.max(1,i),j):color
      if(sign*s>0)m.tri(mid,a,b,col,material)
      else m.tri(mid,b,a,col,material)
    }
  }
}

const chines=[[0,1],[.53,.93],[.85,.56],[1,.07],[.87,-.56],[.48,-.96],
  [0,-1],[-.48,-.96],[-.87,-.56],[-1,.07],[-.85,.56],[-.53,.93]]
const hullSections=[
  [nose,1.49,.019,.019],[-7.27,1.52,.14,.12],[-6.45,1.54,.33,.235],[-5.64,1.53,.50,.307],
  [-4.81,1.50,.63,.354],[-4.10,1.45,.72,.361],[-3.00,1.43,.80,.365],[-2.03,1.46,.92,.38],
  [-1.40,1.55,1.18,.511],[-.23,1.59,1.38,.57],[1.84,1.57,1.34,.519],
  [3.81,1.56,1.13,.421],[5.36,1.58,.72,.33],[6.69,1.59,.23,.245],[7.15,1.59,.066,.12]
]
function fuselage(m,paint){
  const rings=hullSections.map(([z,y,w,h])=>chines.map(([x,v])=>[w*x,y+h*v,z]))
  shell(m,rings,(i,k)=>{
    if(i<4)return i===1?'#a0abae':i===2?'#56646a':'#5c696f'
    if(k>=4&&k<=7)return tint(paint,.76)
    return k===1||k===10?tint(paint,1.12):paint
  })
  // Radome seam, anti-glare panel and maintenance markings around the rim.
  for(const [index,hue] of [[3,'#363e43'],[4,tint(paint,1.10)]]){
    const [z,y,w,h]=hullSections[index]
    for(let k=0;k<chines.length;k++){
      const p=(i,d)=>[chines[i][0]*(w+.002),y+chines[i][1]*(h+.002),z+d]
      const j=(k+1)%chines.length
      panel(m,p(k,0),p(j,0),p(j,.023),p(k,.023),[chines[k][0],chines[k][1],0],hue)
    }
  }
  m.quad([-.027,1.785,-6.43],[-.31,1.832,-5.64],[.31,1.832,-5.64],[.027,1.785,-6.43],ink)
  m.quad([-.31,1.832,-5.64],[-.40,1.841,-4.68],[.40,1.841,-4.68],[.31,1.832,-5.64],ink)
}

// The lifting surfaces have a rounded leading edge, a
// broad upper face and a thin trailing edge. Fin sections use the same foil
// profile in the canted vertical plane.
const foilProfile=[[0,0],[.049,.64],[.18,1],[.73,.57],[1,.05],[.98,-.15],[.25,-.72],[.046,-.39]]
function foil(m,sections,at,colors){
  const rings=sections.map(row=>foilProfile.map(([t,h])=>at(row,t,h)))
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i]
    const base=at(sections[i],.5,0),crest=at(sections[i],.5,1)
    const thickness=crest.map((x,k)=>x-base[k])
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length
      const upper=foilProfile[k][0]>foilProfile[j][0]
      const out=upper?thickness:thickness.map(n=>-n)
      panel(m,a[j],a[k],b[k],b[j],out,colors(i,j))
    }
  }
  // Only the tip is visible; the inner station lives inside the airframe.
  const tip=rings.at(-1),col=colors(rings.length-1,2)
  const a=tip[0],b=tip[1],c=tip[2],inner=rings.at(-2)[0]
  const u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]),d=a.map((x,k)=>x-inner[k])
  const outward=(u[1]*v[2]-u[2]*v[1])*d[0]+(u[2]*v[0]-u[0]*v[2])*d[1]+(u[0]*v[1]-u[1]*v[0])*d[2]>0
  for(let j=1;j<tip.length-1;j++){
    if(outward)m.tri(a,tip[j],tip[j+1],col)
    else m.tri(a,tip[j+1],tip[j],col)
  }
}

const wingRows=[
  [.83,1.58,-2.32,5.31,.215],[1.58,1.67,-1.46,4.93,.147],[2.70,1.70,.20,4.63,.108],
  [4.56,1.75,2.45,4.33,.068],[4.71,1.76,2.64,4.30,.061],[5.07,1.77,3.07,4.20,.052],
  [5.40,1.78,3.56,4.08,.039]
]
const finRows=[
  [1.00,1.77,2.11,6.38,.098],[1.20,2.35,2.89,6.34,.085],[1.71,3.50,4.37,6.10,.055],
  [1.84,3.80,4.76,6.06,.044],[1.92,3.98,4.96,5.99,.035],[1.95,4.05,5.13,5.95,.029]
]
const surfaceAt=(s,[x,y,z,back,thick],t,h)=>[s*x,y+thick*h,mix(z,back,t)]
const finAt=(s,[x,y,z,back,thick],t,h)=>[s*(x+thick*h),y,mix(z,back,t)]
function sampleRows(rows,u,axis=0){
  let k=1
  while(k<rows.length-1&&rows[k][axis]<u)k++
  const a=rows[k-1],b=rows[k],t=clamp((u-a[axis])/(b[axis]-a[axis]),0,1)
  return a.map((x,i)=>mix(x,b[i],t))
}
function upper(t){
  for(let j=1;j<=4;j++){
    const a=foilProfile[j-1],b=foilProfile[j]
    if(t<=b[0])return mix(a[1],b[1],(t-a[0])/(b[0]-a[0]))
  }
  return .05
}
function wingTop(s,x,t,offset=.006){
  const row=sampleRows(wingRows,x),p=surfaceAt(s,row,t,upper(t))
  p[1]+=offset
  return p
}
function wingAndFin(m,s,paint){
  foil(m,wingRows,(row,t,h)=>surfaceAt(s,row,t,h),(i,j)=>{
    if(i===4)return j<5?ivory:'#a9ac9e'
    if(i>=5&&j<5)return i===6?'#fc7a3b':orange
    if(j>4)return tint(paint,.73)
    return j<2?tint(paint,1.13):paint
  })
  for(const t of [.18,.756,.779])for(let i=1;i<wingRows.length;i++){
    const a=wingRows[i-1][0],b=wingRows[i][0]
    panel(m,wingTop(s,a,t),wingTop(s,b,t),wingTop(s,b,t+.006),wingTop(s,a,t+.006),[0,1,0],i>=5?'#ae582f':slate)
  }
  // A white twin-chevron and orange summit identify the Hwasun display team.
  const row=sampleRows(wingRows,3.26),zc=mix(row[2],row[3],.51)
  const map=([u,v],lift=.012)=>{
    const x=3.26+u,z=zc+v,r=sampleRows(wingRows,x)
    return wingTop(s,x,(z-r[2])/(r[3]-r[2]),lift)
  }
  const rim=(i,r,lift)=>map([r*Math.sin(i*TAU/24),.05+r*Math.cos(i*TAU/24)],lift)
  for(let i=0;i<24;i++){
    const a=rim(i,.475,.009),b=rim(i+1,.475,.009),c=map([0,.05],.009)
    m.tri(c,s>0?a:b,s>0?b:a,'#405869')
    panel(m,rim(i,.47,.010),rim(i+1,.47,.010),rim(i+1,.443,.010),rim(i,.443,.010),[0,1,0],ivory)
  }
  for(const [shift,col] of [[-.11,ivory],[.10,ivory],[.31,orange]]){
    const strip=[[0,-.23],[-.30,.15],[-.22,.15],[0,-.12],[.22,.15],[.30,.15]]
    const p=strip.map(([x,v])=>map([x,v+Number(shift)]))
    panel(m,p[0],p[1],p[2],p[3],[0,1,0],col)
    panel(m,p[0],p[3],p[4],p[5],[0,1,0],col)
  }
  foil(m,finRows,(row,t,h)=>finAt(s,row,t,h),(i,j)=>{
    if(i>=4)return i===4?ivory:orange
    return j<=1?tint(paint,.67):tint(paint,j<=4?.89:.73)
  })
  const finPoint=(z,y,out=.013)=>{
    const row=sampleRows(finRows,y,1),t=(z-row[2])/(row[3]-row[2])
    const p=finAt(s,row,t,upper(clamp(t,0,1)));p[0]+=s*out
    return p
  }
  const rudder=(y0,y1,t)=>{
    const a=sampleRows(finRows,y0,1),b=sampleRows(finRows,y1,1)
    const za=mix(a[2],a[3],t),zb=mix(b[2],b[3],t)
    panel(m,finPoint(za,y0),finPoint(zb,y1),finPoint(zb+.016,y1),finPoint(za+.016,y0),[s,0,0],ink)
  }
  rudder(2.24,3.93,.79)
  // Block stencil H S 2 1, facing the reader on either side.
  const glyphs=[
    ['1001','1001','1111','1001','1001'],['1111','1000','1111','0001','1111'],
    ['1111','0001','1111','1000','1111'],['0110','0010','0010','0010','0111']
  ]
  const step=.050
  for(let g=0;g<glyphs.length;g++)for(let i=0;i<5;i++){
    const pattern=glyphs[g][i]
    for(let j=0;j<4;j++)if(pattern[j]==='1'){
      const z=4.94-s*(g*5+j-9)*step,y=3.15-i*step
      panel(m,finPoint(z,y),finPoint(z-s*step,y),finPoint(z-s*step,y-step),finPoint(z,y-step),[s,0,0],ivory)
    }
  }
  m.box(s*5.34,1.815,3.77,.095,.047,.265,s<0?'#f53f36':'#68f4ae',3)
  m.box(s*5.31,1.807,4.055,.073,.039,.047,'#e6fff1',3)
}

function intake(m,s,paint){
  // The opening is genuinely recessed. The inner walls converge on a dark
  // compressor face behind the beveled lip rather than a black surface decal.
  const section=[[.35,1.64,-2.55],[.73,2.00,-2.72],[1.41,1.86,-2.35],[1.55,1.59,-2.16],
    [1.32,1.20,-2.30],[.65,1.22,-2.52]]
  const front=section.map(([x,y,z])=>[s*x,y,z])
  const sectionAt=(scale,dz,dy=0)=>front.map(([x,y,z])=>[s*.99+(x-s*.99)*scale,1.63+(y-1.63)*scale+dy,z+dz])
  const lip=sectionAt(.91,.035),throat=sectionAt(.69,.46,-.007)
  for(let i=0;i<front.length;i++){
    const j=(i+1)%front.length
    panel(m,front[i],front[j],lip[j],lip[i],[s*.15,.1,-1],tint(paint,1.15),1)
    panel(m,lip[i],lip[j],throat[j],throat[i],[-s*(front[i][0]*s-.99),1.63-front[i][1],-.3],i<3?'#58636a':'#363f45')
  }
  for(let i=1;i<throat.length-1;i++)m.tri(throat[0],throat[i],throat[i+1],'#182126')
  const fairing=front.map(([x,y,z])=>[x*1.01,y+.03,z+.83])
  const rear=front.map(([x,y,z])=>[x*.97,y+.12,z+3.20])
  shell(m,[front,fairing,rear],(i,k)=>tint(paint,k===1?1.11:k===2?.95:.82),1,false)
  for(let j=0;j<4;j++){
    const z=-1.22+j*.11
    m.beam([s*1.419,1.871,z],[s*1.479,1.78,z+.02],.009,ink)
  }
}

function nacelle(m,s,paint){
  const sections=[[-.88,1.56,.48,.42],[.38,1.58,.67,.52],[2.35,1.63,.70,.55],[4.62,1.63,.66,.46],
    [5.94,1.60,.56,.46],[6.32,exhaustY,.54,.47],[6.52,exhaustY,.535,.46]]
  const ring=([z,y,rx,ry])=>Array.from({length:20},(_,i)=>{
    const a=i*TAU/20
    return [s*exhaustX+rx*Math.sin(a),y+ry*Math.cos(a),z]
  })
  shell(m,sections.map(ring),(i,k)=>i>=6?hotMetal:k<5||k>15?tint(paint,1.05):tint(paint,.85),1,false)
  const at=(a,r,z)=>[s*exhaustX+Math.sin(a)*r,exhaustY+Math.cos(a)*r*.91,z]
  for(let i=0;i<20;i++){
    const a=i*TAU/20,b=(i+1)*TAU/20
    const out=[Math.sin((a+b)/2),Math.cos((a+b)/2),.23]
    panel(m,at(a,.541,6.51),at(b,.541,6.51),at(b,.565,6.70),at(a,.565,6.70),out,i%2?titanium:'#8b8480',6)
    panel(m,at(a,.566,6.70),at(b,.566,6.70),at(b,.458,nozzleZ),at(a,.458,nozzleZ),out,i%2?hotMetal:'#5c6265',6)
    panel(m,at(a,.567,6.72),at(a+.096,.563,6.72),at(a+.132,.468,7.34),at(a+.083,.472,7.32),out,i%3?'#959491':'#778086',6)
    panel(m,at(a,.458,nozzleZ),at(b,.458,nozzleZ),at(b,.398,nozzleZ-.018),at(a,.398,nozzleZ-.018),[0,0,1],titanium,6)
    panel(m,at(a,.398,7.382),at(b,.398,7.382),at(b,.327,7.04),at(a,.327,7.04),[0,0,1],'#493d40')
    m.tri([s*exhaustX,exhaustY,7.016],at(b,.327,7.04),at(a,.327,7.04),'#492e30')
  }
  // Ventilation grilles and walkway stripes sit just above the curving spine.
  for(let j=0;j<8;j++){
    const z=2.74+j*.136
    m.beam([s*.61,2.165-(z-2.35)*.042,z],[s*.86,2.165-(z-2.35)*.042,z+.036],.015,ink)
  }
  m.beam([s*.76,2.168,2.69],[s*.87,2.085,4.42],.017,tint(paint,.66))
}

const glazingRows=[
  [-4.84,1.825,.08,.055],[-4.55,1.82,.312,.25],[-4.04,1.80,.505,.573],[-3.59,1.795,.594,.776],
  [-3.12,1.79,.618,.829],[-2.67,1.795,.608,.816],[-2.23,1.81,.551,.698],
  [-1.82,1.86,.44,.487],[-1.46,1.948,.25,.218],[-1.28,2.055,.074,.057]
]
function canopyPoint(row,angle,margin=0){
  const [z,y,w,h]=row
  return [(w+margin)*Math.sin(angle),y+(h+margin)*Math.cos(angle),z]
}
function canopyFrame(m,paint){
  for(const s of [-1,1])for(let j=1;j<glazingRows.length;j++){
    const a=glazingRows[j-1],b=glazingRows[j]
    const glassAt=(row,angle,margin=0)=>canopyPoint(row,s*angle,margin)
    panel(m,glassAt(a,1.414,.009),glassAt(b,1.414,.009),glassAt(b,1.566,.012),glassAt(a,1.566,.012),
      [s,.28,0],ink)
    m.beam(glassAt(a,1.564,.01),glassAt(b,1.564,.01),.019,tint(paint,1.08))
    // Gold flash on the upper windshield framing.
    if(j<=3)m.beam(glassAt(a,1.37,.012),glassAt(b,1.37,.012),.009,'#bc9c72',6)
  }
  for(const [i,width] of [[2,.016],[7,.027]])for(let j=0;j<20;j++){
    const a=(j/20-.5)*Math.PI,b=((j+1)/20-.5)*Math.PI
    m.beam(canopyPoint(glazingRows[i],a,.010),canopyPoint(glazingRows[i],b,.010),width,'#384752')
  }
  // Coaming, high-backed seat, headrest and a small tinted HUD combiner.
  m.box(0,1.86,-2.84,.57,.22,.50,'#383f39')
  m.box(0,2.00,-2.92,.57,.35,.18,'#343b3b')
  m.box(0,2.237,-2.9,.32,.19,.18,ink)
  m.box(0,1.875,-3.92,.69,.14,.25,'#202a31')
  panel(m,[-.135,1.97,-4.01],[.135,1.97,-4.01],[.125,2.15,-3.97],[-.125,2.15,-3.97],
    [0,0,1],'#8cb9b3',2)
  for(const s of [-1,1]){
    m.beam([s*.325,1.805,-3.6],[s*.325,1.85,-3.08],.043,ink)
    m.beam([s*.247,2.09,-2.996],[s*.153,1.88,-3.043],.027,'#b7ad88')
  }
}
function canopyGlass(m){
  const n=18
  for(let i=1;i<glazingRows.length;i++)for(let j=0;j<n;j++){
    const a=(j/n-.5)*Math.PI,b=((j+1)/n-.5)*Math.PI
    const path=(i,t)=>canopyPoint(glazingRows[i],t)
    panel(m,path(i-1,a),path(i,a),path(i,b),path(i-1,b),[Math.sin((a+b)/2),Math.cos((a+b)/2),0],
      i<4?'#b8c4bf':'#a8b1b1',44)
  }
}

function pilot(m){
  const head=(z,y,xr,yr)=>Array.from({length:16},(_,i)=>[xr*Math.sin(i*TAU/16),y+yr*Math.cos(i*TAU/16),z])
  m.box(0,2.01,-3.16,.43,.32,.27,'#606b58')
  for(const s of [-1,1]){
    m.beam([s*.19,2.105,-3.17],[s*.23,1.94,-3.33],.056,'#6b755f')
    m.beam([s*.23,1.94,-3.33],[s*.134,1.98,-3.48],.043,'#667560')
    m.beam([s*.109,2.14,-3.296],[s*.145,1.91,-3.297],.020,'#b8ac86')
  }
  shell(m,[head(-3.405,2.276,.067,.07),head(-3.352,2.279,.122,.128),
    head(-3.226,2.281,.145,.146),head(-3.12,2.274,.104,.12),head(-3.075,2.276,.045,.052)],'#b2b9af')
  const visor=(a,v)=>[.147*Math.sin(a),2.245+v*.082,-3.246-.172*Math.cos(a)-v*.005]
  for(let i=0;i<10;i++){
    const a=(i/10-.5)*2.62,b=((i+1)/10-.5)*2.62
    panel(m,visor(a,0),visor(b,0),visor(b,1),visor(a,1),[Math.sin((a+b)/2),0,-Math.cos((a+b)/2)],'#334a53',6)
  }
  m.box(0,2.218,-3.369,.091,.061,.069,'#525b57')
}

export function buildFighterAirframe(m,paint='#748995',includeStabilators=true){
  fuselage(m,paint)
  for(const s of [-1,1]){
    wingAndFin(m,s,paint)
    if(includeStabilators)stabilator(m,s,true)
    intake(m,s,paint)
    nacelle(m,s,paint)
    // Landing-gear door outlines remain on the underside after retraction.
    m.box(s*1.16,1.22,1.35,.46,.040,1.35,tint(paint,.70))
    m.box(s*.10,1.067,-3.94,.155,.034,1.02,tint(paint,.72))
    m.box(s*1.84,1.804,.93,.035,.013,.72,ivory)
  }
}
function fighterBody(m,paint='#748995'){
  buildFighterAirframe(m,paint,false)
  canopyFrame(m,paint)
}
export const fighter={name:'전투기',make:'특수',year:'HS-21 · 쌍발 제트',span:10.8,eye,spec,
  tuning:[132,13.8,.70],mass:13200,hood:eye[1],plates:[1.49,-7.76,1.58,7.13],build:fighterBody}

const tailPivot=[1.16,1.75,4.8]
function stabilator(m,s,bodySpace=false){
  const stations=[[.0,0,-.85,1.52,.081],[.79,.045,-.53,1.64,.071],
    [2.08,.088,.57,2.06,.048],[2.43,.096,1.10,1.99,.033]]
  // Coordinates use the hinge as origin so the two sides can bank independently.
  const point=(r,t,h)=>{
    const p=surfaceAt(s,r,t,h)
    return bodySpace?[p[0]+s*tailPivot[0],p[1]+tailPivot[1],p[2]+tailPivot[2]]:p
  }
  foil(m,stations,point,(i,j)=>j<=1?'#8b9ca4':i===3&&j===2?'#87959b':j>4?'#586873':'#758692')
}

const gearHeight=1.32,noseHeight=1.25
// Rounded tyre shoulder, inset metal wheel and hub cap.
function tyre(m,x,y,z,r,w){
  const n=20
  const at=(i,s,rad)=>[x+s,y+rad*Math.cos(TAU*i/n),z+rad*Math.sin(TAU*i/n)]
  const rings=[[-w*.50,r*.49],[-w*.49,r*.78],[-w*.38,r*.96],[-w*.24,r],[w*.24,r],[w*.38,r*.96],[w*.49,r*.78],[w*.5,r*.49]]
  for(let i=0;i<n;i++){
    const j=i+1,angle=TAU*(i+.5)/n
    for(let k=1;k<rings.length;k++){
      const [a,h]=rings[k-1],[b,t]=rings[k]
      const direction=[Math.sign(a+b)*(k<=2||k>=6?.7:.15),Math.cos(angle),Math.sin(angle)]
      panel(m,at(i,a,h),at(j,a,h),at(j,b,t),at(i,b,t),direction,k===4?'#292e31':rubber)
    }
    for(const s of [-1,1]){
      const out=[s,0,0],p=at(i,s*w*.5,r*.49),q=at(j,s*w*.5,r*.49)
      panel(m,p,q,at(j,s*w*.48,r*.22),at(i,s*w*.48,r*.22),out,i%3?'#939b99':ink,6)
      const a=at(i,s*w*.48,r*.22),b=at(j,s*w*.48,r*.22)
      m.tri([x+s*w*.51,y,z],s>0?a:b,s>0?b:a,titanium,6)
    }
  }
}
function gearLeg(m,s){
  const noseLeg=s===0
  const x=noseLeg?0:s*.20,y=noseLeg?.265-noseHeight:spec.radius-gearHeight,z=noseLeg?.09:.23
  // Telescopic strut with a separate polished piston, scissor link, hoses,
  // fork and tyre. Wheel contact lies at the same height as the taxi solver.
  m.beam([0,.0,0],[x*.46,y*.55,z*.43],.093,'#b3bbb9',6)
  m.beam([x*.46,y*.55,z*.43],[x*.76,y+.08,z],.049,titanium,6)
  m.beam([x*.79-.075,y+.15,z],[x*.84-.075,y,z],.028,'#7e898b',6)
  m.beam([x*.79+.075,y+.15,z],[x*.84+.075,y,z],.028,'#7e898b',6)
  m.beam([-.056,-.21,0],[-.092,y*.67,-.13],.019,ink)
  m.beam([-.092,y*.67,-.13],[x*.8-.08,y+.12,z],.018,ink)
  m.beam([x*.23,-.16,.08],[x*.48,-.43,.19],.030,'#899497')
  m.beam([x*.48,-.43,.19],[x*.72,y+.12,.02],.023,titanium,6)
  tyre(m,x,y,z,noseLeg?.265:spec.radius,noseLeg?.172:.248)
  if(noseLeg){
    m.box(0,-.37,-.105,.158,.153,.083,ink)
    m.box(0,-.368,-.151,.121,.113,.015,'#f0f4dd',5)
  }else{
    m.beam([-s*.04,-.08,.58],[x*.60,-.45,.16],.038,titanium,6)
    m.box(s*.092,-.24,-.018,.075,.51,.51,'#849298')
  }
}

function exhaustCore(m){
  // A recessed, hot ceramic ring under the nozzle petals.
  const point=(s,a,r,z)=>[s*exhaustX+r*Math.sin(a),exhaustY+r*Math.cos(a)*.91,z]
  for(const s of [-1,1])for(let i=0;i<20;i++){
    const a=i*TAU/20,b=(i+1)*TAU/20
    panel(m,point(s,a,.323,.02),point(s,b,.323,.02),point(s,b,.224,.03),point(s,a,.224,.03),
      [0,0,1],i%2?'#ffc27e':'#ff9869',3)
    m.tri(point(s,0,0,.031),point(s,b,.224,.03),point(s,a,.224,.03),'#eed6a6',3)
  }
}

function jetWake(m){
  // Three intersecting soft light cards keep the brief plume visible while banking.
  // The shared light material feathers the edges in UV space and fades at distance.
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const a=i*Math.PI/3,point=(radius,z)=>[s*exhaustX+radius*Math.cos(a),exhaustY+radius*Math.sin(a),z]
    m.quad(point(-.47,0),point(.47,0),point(.10,1),point(-.10,1),'#9ca7eb',24)
    m.quad(point(-.34,.025),point(.34,.025),point(.21,.46),point(-.21,.46),'#f7c3a0',24)
  }
}

export function drawFighterParts(actors,v,body,dist,occupied){
  const geometry=(key,builder)=>actors.geometry('fighter-'+key,builder,'fighter-'+key)
  const part=(key,builder,transform,shadow=true)=>actors.r.push(geometry(key,builder),multiply(body,transform),shadow&&dist<110)
  // Render the clear bubble after its opaque seat, pilot and canopy bows.
  const glass=geometry('canopy',canopyGlass)
  actors.r.contacts.push({model:body,mesh:glass,glazing:true,damage:v.damage})
  if(occupied&&dist<100)actors.r.push(geometry('pilot',pilot),body,dist<55)
  const height=v.flight?(v.flight.height??v.lift??0):0
  const fold=smooth(3,21,height)
  if(fold<.997){
    for(const s of [-1,0,1]){
      const x=s*(spec.track/2-.20),y=s?gearHeight:noseHeight,z=s?spec.axleRear-.23:-spec.axleFront-.09
      const matrix=pose(x,y,z,0,s?-.23*fold:-1.47*fold,s*-1.41*fold)
      part('gear-'+s,m=>gearLeg(m,s),matrix)
    }
  }
  for(const s of [-1,1]){
    const angle=clamp((v.pitch||0)*-.52+s*(v.roll||0)*.29,-.25,.25)
    part('stabilator-'+s,m=>stabilator(m,s),pose(s*tailPivot[0],tailPivot[1],tailPivot[2],0,angle))
  }
  const speed=Math.abs(v.speed||0),power=v.throttle??smooth(28,100,speed)
  if(!occupied||v.braking||v.flight?.mode==='landing'||power<=.35||speed<6||dist>150)return
  const flame=pose(0,0,nozzleZ-.35)
  flame[10]=.41+power*1.16+smooth(51,132,speed)*.77
  part('hot-core',exhaustCore,pose(0,0,nozzleZ-.35),false)
  if(dist<60)actors.r.contacts.push({mesh:geometry('exhaust',jetWake),model:multiply(body,flame),glazing:true})
}
