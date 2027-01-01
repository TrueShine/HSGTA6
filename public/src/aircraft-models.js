// Metres in the vehicle frame, nose along -Z. The rotating parts have local pivots.
import {mix,multiply,pose,TAU} from './math.js'
import {tint} from './mesh.js'
import {fighter,drawFighterParts} from './fighter.js'

const dark='#263139',rubber='#1c2327',metal='#a8b7ba',ivory='#eeeae0',orange='#ef9643'
const heliHull=[[-3.09,1.03,.10,.10],[-2.92,1.13,.49,.41],[-2.63,1.24,.76,.62],
 [-2.24,1.35,.95,.75],[-1.62,1.44,1.02,.84],[-.92,1.48,1.025,.86],[-.25,1.48,1.01,.87],
 [.55,1.47,.96,.83],[1.18,1.51,.81,.68],[1.67,1.58,.58,.51],[2.05,1.59,.34,.34],
 [2.45,1.58,.24,.22],[3.65,1.63,.185,.185],[4.82,1.73,.13,.14],[5.34,1.81,.085,.10]]
const planeHull=[[-3.45,1.33,.14,.16],[-3.30,1.31,.43,.43],[-3.08,1.32,.60,.50],
 [-2.58,1.32,.635,.53],[-1.95,1.30,.66,.54],[-1.68,1.33,.66,.59],[-1.40,1.40,.665,.68],
 [-1.00,1.48,.68,.73],[-.55,1.48,.68,.75],[.08,1.49,.68,.75],[.64,1.46,.64,.69],
 [1.02,1.43,.57,.60],[1.48,1.36,.46,.41],[2.10,1.30,.37,.32],[3.05,1.26,.233,.23],
 [3.84,1.30,.128,.148],[4.21,1.33,.067,.084]]

function skin(rows,z,angle,offset=0){
 let i=1
 while(i<rows.length-1&&z>rows[i][0])i++
 const a=rows[i-1],b=rows[i],k=(z-a[0])/(b[0]-a[0])
 return [(mix(a[2],b[2],k)+offset)*Math.sin(angle),mix(a[1],b[1],k)+(mix(a[3],b[3],k)+offset)*Math.cos(angle),z]
}
function surface(m,rows,z0,z1,a0,a1,offset,color,mat,cols){
 const stations=[z0,...rows.map(r=>r[0]).filter(z=>z>z0&&z<z1),z1]
 for(let i=1;i<stations.length;i++)for(let j=0;j<cols;j++){
  const z=stations[i-1],zz=stations[i],a=mix(a0,a1,j/cols),b=mix(a0,a1,(j+1)/cols)
  m.quad(skin(rows,z,a,offset),skin(rows,zz,a,offset),skin(rows,zz,b,offset),skin(rows,z,b,offset),color,mat)
 }
}
function hull(m,rows,color){
 surface(m,rows,rows[0][0],rows.at(-1)[0],0,TAU,0,color,1,32)
 for(const i of [0,rows.length-1]){
  const [z,y]=rows[i]
  for(let j=0;j<32;j++){
   const a=skin(rows,z,j*TAU/32),b=skin(rows,z,(j+1)*TAU/32)
   m.tri([0,y,z],i?b:a,i?a:b,color,1)
  }
 }
}
function glazing(m,rows,s,z0,z1,u,v){
 const a=s<0?-v:u,b=s<0?-u:v
 surface(m,rows,z0,z1,a,b,.014,'#243840',0,10)
 surface(m,rows,z0+.036,z1-.036,a+.036,b-.036,.024,'#536f80',2,10)
}
function stripe(m,rows,start,angle,slope,width,color){
 const zs=rows.slice(start).map(r=>r[0])
 for(const s of [-1,1])for(let i=1;i<zs.length;i++){
  const a=zs[i-1],b=zs[i]
  const edge=(z,d)=>skin(rows,z,s*(angle-Math.max(0,z-.55)*slope)+d,.014)
  m.quad(edge(a,-width),edge(b,-width),edge(b,width),edge(a,width),color,1)
 }
}
// Closed rings give the wing, fin and blades a leading edge, camber and thickness.
function loft(m,rings,colors,mat=1){
 const n=rings[0].length,mid=rings.flat().reduce((a,p)=>a.map((v,i)=>v+p[i]/(n*rings.length)),[0,0,0])
 function outward(a,b,c){
  const u=b.map((v,i)=>v-a[i]),v=c.map((x,i)=>x-a[i])
  return (u[1]*v[2]-u[2]*v[1])*(a[0]-mid[0])+(u[2]*v[0]-u[0]*v[2])*(a[1]-mid[1])+
   (u[0]*v[1]-u[1]*v[0])*(a[2]-mid[2])>=0
 }
 for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){
  const k=(j+1)%n,a=rings[i-1][j],b=rings[i][j],c=rings[i][k],d=rings[i-1][k],col=colors[j%colors.length]
  if(outward(a,b,c))m.quad(a,b,c,d,col,mat)
  else m.quad(d,c,b,a,col,mat)
 }
 for(const cap of [rings[0],rings.at(-1)])for(let j=1;j<n-1;j++){
  const a=cap[0],b=cap[j],c=cap[j+1]
  if(outward(a,b,c))m.tri(a,b,c,colors[0],mat)
  else m.tri(c,b,a,colors[0],mat)
 }
}
const foil=(x,y,z,c,h)=>[[x,y,z],[x,y+h*.8,z+c*.13],[x,y+h,z+c*.34],
 [x,y+h*.21,z+c*.83],[x,y-.012,z+c],[x,y-h*.31,z+c*.3]]
const fin=(m,rows,color)=>loft(m,rows.map(([y,a,b,w])=>[[-w,y,a],[w,y,a],[w,y,b],[-w,y,b]]),[metal,color,dark,color])

function helicopterBody(m,color){
 hull(m,heliHull,color)
 for(const s of [-1,1]){
  glazing(m,heliHull,s,-2.91,-1.55,.024,1.72)
  glazing(m,heliHull,s,-1.51,-.37,.63,1.76)
  glazing(m,heliHull,s,-.29,.66,.69,1.75)
  for(const z of [-.47,.50]){
   const [x,y]=skin(heliHull,z,s*1.86,.042)
   m.box(x,y,z,.048,.053,.18,dark)
   m.box(x+s*.021,y+.005,z,.02,.021,.13,metal,6)
  }
  // The sills, lower door seams and hinges continue below the windows.
  for(const [z0,z1] of [[-1.50,-.38],[-.28,.63]]){
   const seam=[[z1,1.76],[z1+.012,2.18],[z1-.15,2.39],[z0+.16,2.42],[z0+.02,2.27],[z0,1.76]]
   for(let i=1;i<seam.length;i++){
    const at=p=>skin(heliHull,p[0],s*p[1],.021)
    m.beam(at(seam[i-1]),at(seam[i]),.009,dark)
   }
   const [x,y]=skin(heliHull,z0,s*1.87,.035)
   m.box(x,y,z0,.035,.055,.105,metal,6)
  }
  const x=s*1.048,skid=[[-2.13,.34],[-1.98,.18],[-1.72,.067],[1.5,.067],[1.82,.15]]
  for(let i=1;i<skid.length;i++)m.beam([x,skid[i-1][1],skid[i-1][0]],[x,skid[i][1],skid[i][0]],.065,dark,6)
  for(const z of [-1.10,.88]){
   m.beam([s*.56,.81,z-.13],[x,.20,z],.053,metal,6)
   m.beam([x,.21,z],[x,.09,z+.10],.045,dark)
  }
  m.beam([x,.38,-1.23],[x,.38,-.11],.038,metal,6)
  for(const z of [-1.15,-.20])m.beam([s*.76,.64,z],[x,.38,z],.037,dark)
  m.box(s*.62,2.11,.68,.25,.21,.57,dark)
  for(let i=0;i<7;i++)m.box(s*.75,2.12,.44+i*.075,.027,.15,.02,metal,6)
  m.beam([s*.74,1.02,-2.46],[s*.44,1.42,-2.75],.012,dark)
  m.box(s*.91,1.43,.70,.08,.055,.11,s<0?'#f04a45':'#5dd1a2',3)
  loft(m,[foil(s*.05,1.67,3.70,.62,.075),foil(s*1.02,1.70,3.95,.42,.038)],[color,ivory,color])
  m.box(s*.90,1.72,4.11,.13,.03,.29,orange)
 }
 stripe(m,heliHull,2,2.22,.19,.105,ivory)
 stripe(m,heliHull,2,2.40,.19,.036,orange)
 const cowling=[[-.92,2.21,.24,.17],[-.68,2.28,.48,.29],[.13,2.35,.53,.33],[.83,2.30,.49,.29],[1.30,2.20,.30,.18]]
 hull(m,cowling,tint(color,.82))
 m.box(0,2.24,1.31,.54,.23,.07,metal,6)
 m.box(0,2.24,1.35,.43,.17,.015,dark)
 m.beam([0,2.54,-.25],[0,2.99,-.25],.079,metal,6)
 m.box(0,2.78,-.25,.39,.07,.35,dark)
 for(const s of [-1,1])m.beam([s*.135,2.76,-.19],[s*.19,2.99,-.28],.018,metal,6)
 fin(m,[[1.68,4.74,5.45,.1],[2.62,5.03,5.58,.072],[2.95,5.17,5.60,.045]],color)
 m.beam([0,1.83,5.12],[0,2.17,5.20],.10,tint(color,.75),1)
 m.beam([0,2.17,5.20],[-.18,2.17,5.2],.067,metal,6)
 m.beam([0,.77,-1.90],[0,.52,-1.97],.013,dark)
}
function wheel(m,x,y,z,r,w){
 const rings=[[-.5,.67],[-.4,.94],[-.21,1],[.21,1],[.4,.94],[.5,.67]]
 const at=(a,k,n)=>[x+a*w,y+r*k*Math.cos(n*TAU/24),z+r*k*Math.sin(n*TAU/24)]
 for(let j=0;j<24;j++){
  for(let i=1;i<rings.length;i++){
   const [a,k]=rings[i-1],[b,l]=rings[i]
   m.quad(at(a,k,j),at(a,k,j+1),at(b,l,j+1),at(b,l,j),rubber)
  }
  for(const s of [-1,1]){
   const n=s<0?j+1:j,q=s<0?j:j+1
   m.quad(at(s*.5,.67,n),at(s*.5,.67,q),at(s*.5,.46,q),at(s*.5,.46,n),rubber)
   m.tri([x+s*w/2,y,z],at(s*.5,.46,n),at(s*.5,.46,q),metal,6)
  }
 }
}
function planeBody(m,color){
 hull(m,planeHull,color)
 for(const s of [-1,1]){
  glazing(m,planeHull,s,-1.72,-.95,.015,1.36)
  glazing(m,planeHull,s,-.92,.08,.58,1.58)
  glazing(m,planeHull,s,.15,.83,.61,1.54)
  m.beam(skin(planeHull,.12,s*1.77,.031),skin(planeHull,-.08,s*1.77,.031),.021,metal,6)
  m.beam([s*.48,.90,-.28],[s*2.79,2.18,-.23],.043,ivory)
  m.beam([s*.49,.9,.08],[s*2.79,2.17,-.15],.034,metal,6)
  m.beam([s*.49,.87,.36],[s*1.10,.35,.47],.049,metal,6)
  wheel(m,s*1.09,.26,.49,.26,.18)
  m.box(s*.78,.57,-.22,.37,.055,.26,dark)
  const heights=[[.04,2.16,-1.02,1.65,.135],[1.28,2.17,-1,1.64,.133],[3.25,2.26,-.90,1.55,.12],
   [4.68,2.34,-.76,1.34,.104],[5.12,2.37,-.66,1.12,.09],[5.35,2.37,-.51,.86,.064]]
  loft(m,heights.map(([x,y,z,c,h])=>foil(s*x,y,z,c,h)),[ivory,color,color,color,tint(color,.75),ivory])
  for(let j=1;j<heights.length;j++){
   const part=v=>[v[0]*s,v[1]+v[4]*.24+.006,v[2]+v[3]*.81]
   m.beam(part(heights[j-1]),part(heights[j]),.008,dark)
  }
  // A pair of wingtip bands makes the upper surface readable when banking.
  for(const [start,end,c] of [[4.14,4.24,ivory],[4.34,4.44,'#29424d']]){
   const curve=x=>{
    const t=(x-3.25)/(4.68-3.25)
    return foil(s*x,mix(2.26,2.34,t)+.006,mix(-.90,-.76,t),mix(1.55,1.34,t),mix(.12,.104,t))
   }
   const a=curve(start),b=curve(end)
   for(let j=0;j<4;j++){
    if(s>0)m.quad(a[j],a[j+1],b[j+1],b[j],c,1)
    else m.quad(b[j],b[j+1],a[j+1],a[j],c,1)
   }
  }
  m.box(s*5.28,2.40,-.15,.10,.062,.24,s<0?'#ef4a43':'#5bd1a3',3)
  loft(m,[foil(s*.06,1.4,2.94,1.17,.087),foil(s*.64,1.42,3.10,1.03,.07),foil(s*1.77,1.46,3.54,.64,.048)],
   [ivory,color,color,tint(color,.78)])
  m.beam([s*.46,.865,-2.55],[s*.46,.70,-2.36],.054,'#514c46',6)
  m.box(s*.32,1.28,-3.30,.25,.15,.05,rubber)
  m.box(s*.45,1.08,-3.16,.10,.08,.1,ivory,3)
 }
 m.beam([0,.96,-2.20],[0,.44,-2.19],.049,metal,6)
 for(const s of [-1,1])m.beam([0,.49,-2.19],[s*.083,.22,-2.24],.026,dark)
 wheel(m,0,.211,-2.24,.211,.13)
 fin(m,[[1.29,2.79,4.21,.09],[1.52,2.86,4.23,.082],[2.38,3.46,4.23,.061],[2.75,3.74,4.18,.041]],color)
 for(const s of [-1,1]){
  m.beam([s*.076,1.62,3.96],[s*.047,2.72,4.02],.010,dark)
  m.beam([s*.055,2.52,3.65],[s*.055,2.52,4.18],.026,orange)
 }
 m.box(0,2.77,3.96,.072,.082,.102,'#f24f42',3)
 stripe(m,planeHull,1,1.90,.20,.09,'#29424d')
 stripe(m,planeHull,1,2.065,.20,.028,orange)
 m.beam([0,2.21,.30],[0,2.52,.47],.013,dark)
 m.beam([-.26,2.20,.61],[-.26,2.40,.70],.011,metal,6)
}
function mainRotor(m){
 for(let k=0;k<3;k++){
  const angle=k*TAU/3
  const p=(r,h,t)=>[Math.sin(angle)*r+Math.cos(angle)*t,h,Math.cos(angle)*r-Math.sin(angle)*t]
  const stations=[[.18,-.032,.056,0],[.50,-.028,.104,0],[.91,.019,.151,0],[3.40,.07,.157,.025],[4.82,.056,.138,.055],[5.06,.041,.092,.10]]
  const ring=([r,h,w,t])=>[p(r,h+.032,t-w*.75),p(r,h+.039,t+w*.15),p(r,h+.007,t+w),p(r,h-.018,t+w*.83),p(r,h-.018,t-w*.75)]
  const blade=stations.map(ring)
  loft(m,blade.slice(0,-1),[dark,'#525b5e',dark,rubber,metal],0)
  loft(m,blade.slice(-2),[orange,ivory,orange,orange,orange],0)
  m.beam(p(.07,-.033,0),p(.46,-.033,0),.047,metal,6)
  m.beam(p(.15,-.04,.11),p(.45,-.015,.08),.019,metal,6)
 }
 m.box(0,0,0,.31,.13,.31,dark)
}
function tailRotor(m){
 for(const s of [-1,1]){
  const ring=(r,w,h)=>[[-.012,r*s,w],[-.014,r*s,-w],[.018,r*s,-w+h],[.02,r*s,w+h]]
  loft(m,[ring(.06,.029,0),ring(.22,.072,.015),ring(.75,.060,.032)],[dark,metal],0)
  loft(m,[ring(.75,.060,.032),ring(.82,.052,.035)],['#e44f42',ivory],0)
 }
 m.box(0,0,0,.11,.14,.14,metal,6)
}
function propeller(m){
 for(const s of [-1,1]){
  const blade=(r,c,sweep,pitch)=>[[-c*.59+sweep,r*s,pitch],[c*.41+sweep,r*s,-pitch],
   [c*.40+sweep,r*s,-pitch+.019],[-c*.56+sweep,r*s,pitch+.021]]
  const b=[blade(.07,.065,0,.045),blade(.25,.12,s*.03,.05),blade(.5,.145,s*.045,.04),blade(.88,.09,s*.071,.02),blade(.98,.052,s*.078,.012)]
  loft(m,b.slice(0,-1),[dark,metal,dark,metal],0)
  loft(m,b.slice(-2),[ivory,orange,ivory,orange],0)
 }
 hull(m,[[-.30,0,.026,.026],[-.26,0,.11,.11],[-.14,0,.192,.192],[.015,0,.212,.212]],metal)
}
export const aircraft={
 fighter,
 helicopter:{name:'헬리콥터',make:'특수',year:'경량 · 단발 터빈',span:10.12,eye:[-.38,1.76,-.86],
  spec:{width:2.22,length:9.60,height:3.12,axleFront:1.65,axleRear:1.35,track:2.096,radius:.078},
  tuning:[59,5.8,.85],mass:1490,hood:1.76,plates:[1,-3.03,1.8,5.34],build:helicopterBody},
 plane:{name:'경비행기',make:'특수',year:'단발 · 고익기',span:10.70,eye:[-.34,1.53,-.54],
  spec:{width:2.40,length:8.20,height:2.75,axleFront:2.24,axleRear:.49,track:2.18,radius:.26},
  tuning:[68,4.2,.87],mass:1100,hood:1.53,plates:[1.23,-3.31,1.33,4.21],build:planeBody}
}
export function drawAircraftParts(actors,v,body,dist,occupied=true){
 if(v.type==='fighter')return drawFighterParts(actors,v,body,dist,occupied)
 const angle=v.wheel||0
 const part=(key,build,frame)=>actors.r.push(actors.geometry(key,build,key),multiply(body,frame),dist<100)
 if(v.type==='helicopter'){
  part('helicopter-main-rotor',mainRotor,pose(0,3.04,-.25,angle))
  part('helicopter-tail-rotor',tailRotor,pose(-.18,2.17,5.2,0,angle*5))
 }else if(v.type==='plane')part('plane-propeller',propeller,pose(0,1.33,-3.48,0,0,angle))
}
