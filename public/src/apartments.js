// Named apartment footprints in Hwasun-eup. See docs/apartments.md.
// Coordinates are the footprint's bounds centre in game metres, then tower and floor count.
import {clamp, distance, inRing, ringsDistance} from './math.js'
import {tint} from './mesh.js'
import {roof} from './architecture.js'
import {HANYANG,hanyang} from './hanyang.js'

const MIR='미륭타운', YU3='유창허니문3차', YU2='유창허니문2차'
const BU2='화순부영2차', CHEONG='화순청전아파트', BU1='화순부영1차', BU3='화순부영3차'
const BU5='화순부영5차', BU6='화순부영6차', KUM='화순금호타운'
// In-game name and the centre of the 505 gable facing Gwangdeok-ro.
export const buyeong505={name:'하얀이집',building:'부영5차 505동',x:1152.2,z:-250.05}
export function nearBuyeong505(world,p){
  const d=distance(p,buyeong505)
  if(d<24)return true
  // Follow the 75 m footprint around the courtyard without including 506 next door.
  if(d>85)return false
  const b=world.hitBuilding(p.x,p.z,5)
  return b?.complex===BU5&&b.number===505
}

/** @type {[string,number[][]][]} */
const blocks=[
  [HANYANG,[[41.4,741.8,101,15],[-8.9,751.9,102,14],[-79.5,750.5,103,15],
    [-145.7,744.3,104,15],[-143.8,690.2,105,15],[-75.9,692.8,106,15],
    [-9.2,703.3,107,15],[42.5,689.8,108,15],[42.3,636.5,109,15],
    [-10.3,646.8,110,15],[-60.1,663.4,111,15]]],
  [MIR,[[1026.3,280,101,12],[1017.4,322.9,102,11],[1084.9,323.1,103,11]]],
  [YU3,[[1049.8,235.1,201,12],[1110.7,262,202,12]]],
  [BU2,[[1046,112.6,201,12],[1028.5,154.4,202,12],[1093.4,156.2,203,12],
    [1036,197.1,204,12],[1103,198.5,205,12]]],
  [CHEONG,[[1194.9,112.5,101,15],[1287.2,115.1,102,14],[1196.7,154.3,103,15],
    [1289,156.2,104,14],[1207.4,195.6,105,13],[1277.9,193.9,106,13]]],
  [YU2,[[1078.6,70.6,101,12],[1072.2,19.4,102,12]]],
  [BU1,[[1193.4,-19.9,101,15],[1292.2,-19.6,102,15],[1190.7,28.4,103,14],
    [1293.1,30.3,104,14],[1239.6,72.7,105,13],[1298.5,73.7,106,13]]],
  [BU3,[[1189.9,-194.8,301,15],[1271,-191.5,302,15],[1186.1,-143.4,303,15],
    [1278.7,-158.1,304,15],[1184.6,-94.3,305,15],[1272.7,-94.7,306,15]]],
  [BU5, [[1211.1,-345.8,501,14],[1283,-343.1,502,14],[1191.6,-296.2,503,14],
    [1282.8,-306.8,504,14],[1189.8,-249.4,505,14],[1281,-261.1,506,14]]],
  [BU6, [[986.6,-580.2,601,15],[1063.8,-579,602,15],[984.2,-527.8,603,15],
    [1077.2,-544.1,604,15],[994.6,-475.1,605,15],[1078.6,-490.2,606,15],
    [987.5,-406.2,607,15],[1063.8,-405.6,608,15]]],
  [KUM, [[995.3,-353.8,101,15],[1074.4,-352.2,102,15],[983,-305.2,103,15],
    [1079.9,-298.6,104,15],[984.6,-256.5,105,15],[1048.1,-254.8,106,15]]],
  ['서라4차', [[1401.2,-247.3,401,14],[1404.9,-296.7,402,15],[1369.9,-347.4,403,14],
    [1423.5,-346.4,404,14]]],
  ['힐스테이트 화순', [[307.8,-126.1,101,28],[283.4,-93.3,102,30],[219.7,-83.5,103,30],
    [150.2,-116.9,104,29],[183,-148.9,105,28],[234.1,-121.7,106,29]]],
  ['대성베르힐', [[-345.8,374.9,101,19],[-298.1,389,102,20],[-356.3,305.8,103,20],
    [-291.8,318.7,104,22]]],
  ['오성2차', [[-1873.8,946.9,101,15],[-1796.7,938.8,102,15]]],
  ['대광로제비앙1차', [[-246.8,478.2,101,15],[-256.1,522,102,15],[-304.6,515,103,15],
    [-300.4,480.2,104,13]]],
  ['청미래', [[-519.9,680,101,11],[-480.8,650.5,102,14]]],
  ['서라2차', [[485.9,-845.6,101,11],[494.8,-886.6,102,18]]],
  ['공간빌리지', [[453.1,-798.5,101,13],[450.5,-762.5,102,9],[435.3,-725.9,103,10]]],
  ['한국아델리움 더숲', [[410.2,-868.5,201,23],[380.1,-846.2,202,22],[358.6,-827.3,203,4]]],
  ['대광로제비앙2차', [[-231.4,655.5,201,20]]],
  ['흥용한고을', [[-489.4,504.2,101,11]]],
  ['유창허니문1차', [[93.3,-345.5,1,16]]],
  ['화순산이고운', [[193.7,750.6,101,15],[267,755.5,102,14],[193.4,703.5,103,15],
    [266.6,709.5,105,14],[195.3,656.6,106,15],[267.6,663.8,107,14],
    [260.9,618.9,108,15]]],
  ['화순삼일파라뷰 에듀시티', [[-1839,859.2,101,15],[-1782,840.1,102,15],[-1710.2,829.5,103,27],
    [-1641.8,808.5,104,25],[-1671.9,761.7,105,27],[-1718.5,775.2,106,27]]],
  ['화순광신프로그레스', [[-216.5,105.8,101,22],[-282.9,103.5,102,22],[-321.6,132.6,103,22],
    [-329.5,171,104,20],[-273.8,171.7,105,20],[-215.5,174.4,106,19],
    [-227.9,136,107,22]]],
  ['한국아델리움', [[-52.4,227.7,101,15],[-126.1,220.3,102,15],[-128.1,173.2,103,15],
    [-88.3,125.7,105,14],[-59,92,106,15]]],
  ['화순센텀모아엘가 트레뷰', [[184.7,402.7,101,32],[195.7,442.7,102,32],[239.9,434.4,103,32]]],
  ['힐스테이트 화순 2차', [[218.9,351.6,0,35],[267.9,376.6,0,37],[262.9,301.6,0,35]]]
]

export function towerProfile(b) {
  if(b.type!=='apt')return null
  for(const [complex,towers] of blocks)for(const [x,z,number,floors] of towers){
    if((b.x-x)**2+(b.z-z)**2<=2.25){
      return {name:number?complex+' '+number+'동':complex,floors,height:Math.round((floors*2.96+.9)*10)/10,complex,number}
    }
  }
  return null
}

const palette=(wall,base,accent,trim,ink='#344048')=>({wall,base,accent,trim,ink})
const styles={
  [MIR]:palette('#f3efe6','#e1d1bf','#d1ab7d','#998574','#353633'),
  [YU3]:palette('#f3f0e6','#e7c7a4','#f0d6ad','#c8b99e','#47453f'),
  [YU2]:palette('#f6f2e6','#c6b99f','#ecd29b','#caba98','#353940'),
  [CHEONG]:palette('#f4f2ed','#c3c1bd','#dd97a5','#d6d1c7','#24282e'),
  [BU2]:palette('#f1efe8','#dedacb','#f2d88c','#8f8172','#397096'),
  [BU1]:palette('#f6f4ed','#e5d7c6','#d5d997','#bd8e76','#687787'),
  [BU5]:palette('#eeede4','#ddd7ca','#d4bc99','#9b9286','#426478'),
  [BU6]:palette('#f1efe7','#dce1da','#9db3ac','#859891','#385e67'),
  [KUM]:palette('#eeebe4','#d9cfc0','#cbb49c','#998d82','#635343'),
  [BU3]:palette('#f0eee5','#dfd7c4','#e9c85c','#89786b','#4a7899')
}
const other=[
  palette('#eeeae1','#bdbdb6','#809fa7','#647787'),
  palette('#f4efe4','#c8b9a3','#c89e76','#88786b'),
  palette('#e9ebea','#b8c2c6','#7e99b3','#536780')
]

// Positive u runs to the viewer's right, v projects out from the surveyed wall.
// Limit all relief, including stair landings and entrance canopies, to the road clearance.
function facade(mesh,b,x,z,rx,rz,width) {
  const nx=-rz,nz=rx,scale=clamp(((b.clearance??.6)-.08)/1.34,.04,1)
  const p=(u,h,v=0)=>[x+rx*u+nx*v*scale,b.y+h,z+rz*u+nz*v*scale]
  const panel=(a,c,h,k,v,col,mat=0,columns=1,rows=1)=>{
    mesh.quad(p(a,h,v),p(c,h,v),p(c,k,v),p(a,k,v),col,mat,columns,rows)
  }
  const box=(u,h,v,w,t,d,col,mat=0)=>mesh.obox(...p(u,h,v),w,t,d*scale,rx,rz,col,mat)
  return {mesh,x,z,rx,rz,nx,nz,width,p,panel,box}
}

function miryungEast(f,b,label) {
  const {width:w,p,panel,box,mesh}=f,e=w/2,t=b.height/b.floors
  const chalk='#f3f1e9',blue='#9fb2bd',ink='#242831'
  panel(-e,e,0,b.height-.23,.025,chalk)
  // East gable as seen from Gwangdeok-ro in February 2025.
  for(let i=0;i<b.floors;i++){
    const y=i*t
    if(i<8||i===10)panel(-e,e,y+.08,y+t*.51,.041,blue)
    panel(-e,e,y+.005,y+.076,.055,'#7c929e')
    if(i===0)continue
    const side=i%2?1:-1,u=side*(e-.92),h=y+t*.41
    // Stagger the condenser racks along the two edges of the gable.
    box(u,h,.29,.865,.566,.437,'#e5e6e1')
    panel(u-.496,u+.496,h-.355,h-.276,.541,'#737d80')
    const fan=k=>p(u-.081+.196*Math.cos(k*Math.PI/4),h+.196*Math.sin(k*Math.PI/4),.515)
    for(let k=1;k<7;k++)mesh.tri(fan(0),fan(k),fan(k+1),'#5f6b6c')
    for(let k=-1;k<=1;k++)panel(u-.249,u+.086,h+k*.072,h+k*.072+.016,.523,'#adb7b7')
    const pipe=u+side*.483
    panel(pipe-.027,pipe+.027,y,h+.129,.092,'#e7e6dd')
  }
  label('미 륭 타 운',t*9.47,2.39,chalk,ink,w*.744)
  label(103,t*8.52,2.96,chalk,ink,w*.782)
}

function homePlaque(f,sign){
  const {box,p,panel,mesh}=f,blue='#214457',cream='#fff6dc',gold='#f1bb64'
  // A shallow metal frame and a pitched-roof motif matching the map marker.
  const y=4.95,x=-3.03,front=.36
  box(0,y,.12,8.8,2.42,.24,blue)
  const face=(u,h)=>p(u,y+h,front)
  sign(face(-2.14,-1.02),face(4.2,-1.02),face(4.2,1.02),face(-2.14,1.02),buyeong505.name,blue,cream,true)
  mesh.quad(face(x-.84,0),face(x,.63),face(x,.86),face(x-.84,.23),gold)
  mesh.quad(face(x,.63),face(x+.84,0),face(x+.84,.23),face(x,.86),gold)
  for(const d of [-1,1]){
    panel(x+d*.61-.085,x+d*.61+.085,y-.68,y+.06,front,cream)
    panel(-4.4,4.4,y+d*1.16-.05,y+d*1.16+.05,front,gold)
    panel(d*4.35-.05,d*4.35+.05,y-1.11,y+1.11,front,gold)
  }
  panel(x-.69,x+.69,y-.68,y-.51,front,cream)
  panel(x-.16,x+.16,y-.26,y+.06,front,gold)
}

function endWall(f,b,colors,sign) {
  const {width:w,p,panel}=f,{complex:c,number:n,height:H}=b
  const {wall,ink,base}=colors,edge=w/2
  const east=f.nx>.7,west=f.nx<-.7
  const stairs=(c===BU2&&n===203&&east)||(c===BU1&&(n===102||n===103)&&west)
    ||(c===BU3&&n===301&&west)
  const side=east?1:-1,stairWidth=stairs?Math.min(3.35,w*.36):0
  const center=-side*stairWidth/2,span=w-stairWidth
  const label=(s,y,h,bg=wall,fg=ink,width=span*.87)=>{
    const a=center-width/2,d=center+width/2
    sign(p(a,y-h/2,.106),p(d,y-h/2,.106),p(d,y+h/2,.106),p(a,y+h/2,.106),String(s),bg,fg,true)
  }
  const stripe=(y,h,col)=>panel(-edge,edge,y,y+h,.035,col)
  // A few shallow seams stay legible on the unglazed concrete gable.
  for(let i=1;i<b.floors;i++){
    const y=i*H/b.floors
    panel(-edge,edge,y,y+.048,.021,tint(wall,.83))
  }
  if(c===MIR&&n===103&&east){
    miryungEast(f,b,label)
  }else if(c===MIR){
    stripe(H*.70,H*.225,'#e2cab4')
    for(let i=0;i<4;i++){
      const a=-edge+.25
      panel(a,a+.55,H*(.7+i*.055),H*(.75+i*.055),.07,i%2?'#b8aa6d':'#bb915c')
    }
    label('미 륭 타 운',H*.824,2.5,'#e2cab4')
    label(n,H*.33,3.1)
  }else if(c===YU3){
    const half=w*.27
    if(n===202){
      for(const s of [-1,1]){
        const u=s*w*.33
        panel(u-w*.056,u+w*.056,.06,H-.32,.048,'#dfb774')
      }
    }else panel(-half,half,0,H*.565,.047,base)
    label('유 창',H-4.6,2.0)
    label('3차',H-6.8,1.9)
    label(n,H-9.2,2.15)
    label(n,H*.21,1.85,n===202?wall:base,n===202?ink:'#ffffff',half*1.82)
  }else if(c===YU2){
    stripe(0,H*.26,base)
    label(n===101?'유창허니문 2차':'유 창',H-4.2,2.25)
    label(n,H-6.7,2.2)
    label(n,H*.18,2.9,base)
  }else if(c===CHEONG){
    stripe(0,H*.145,base)
    label('청 전',H-4.3,2.5)
    label(n,H-6.9,2.45)
    label(n,H*.215,3)
  }else if(c===BU2&&n===204){
    stripe(0,H*.23,'#747878')
    stripe(H-7.2,3.65,'#7192ab')
    label('부 영',H-5.4,2.8,'#7192ab','#ffffff')
    label(n,H-9.1,2.4,wall,'#333537')
    label(n,H*.145,2.85,'#747878','#ffffff')
  }else if((c===BU2&&n===205&&east)||(c===BU3&&n===301&&west)){
    const gold='#b78533'
    for(const y of [H-6.25,H-3.3])panel(center-span*.36,center+span*.36,y,y+.12,.055,gold)
    label('사랑으로',H-4.72,2.38,wall,gold)
    label(n,H-7.8,2.3)
    label(n,H*.25,3.1)
  }else if(c){
    const name=c.replace(/^화순부영(\d+)차$/,'부영 $1차').replace('화순금호타운','금호타운')
    const nameHeight=Math.min(2.65,span*2.95/name.length,H*.13)
    stripe(0,H*.15,base)
    label(name,H*.81,nameHeight,wall,ink)
    if(n){
      label(n,H*.68,Math.min(2.65,H*.14),wall,ink,span*.62)
      label(n,H*.215,Math.min(2.8,H*.14),wall,ink,span*.64)
      if(c===BU5&&n===505)homePlaque(f,sign)
      else if(c===BU5&&west)label(name,H*.10,1.75,base,'#244152',span*.82)
    }
  }else if(n){
    label(n,H*.815,2.32)
    label(n,H*.245,2.65)
  }else{
    const a=-edge+w*.18
    panel(a,a+w*.16,0,H-.22,.043,colors.accent)
    panel(a+w*.17,a+w*.19,0,H-.22,.045,colors.trim)
  }
  if(stairs){
    // Alternating sloping flights and white return landings on the exposed gable.
    const u=side*(edge-stairWidth/2-.04),s=stairWidth*.49,t=H/b.floors
    panel(u-s,u+s,0,H-.25,.06,'#afb4b0')
    for(let i=0;i<b.floors;i++){
      const y=i*t
      f.box(u,y+.34,.61,stairWidth,.64,1.22,'#f4f1e9')
      const low=u-side*s,high=u+side*s
      f.panel(u-s,u+s,y+.72,y+t*.84,.14,'#707d81')
      f.box(high-side*.42,y+t*.56,.61,.84,.73,1.21,'#e2e0d7')
      f.mesh.quad(p(low,y+.02,1.235),p(high,y+t*.49,1.235),
        p(high,y+t*.49+.72,1.235),p(low,y+.74,1.235),'#f6f4ea')
    }
  }
}

// Split UV repeats at the packed vertex format's signed 16-bit limit.
function windows(f,H,floors,cols,body,mat) {
  const edge=f.width/2
  for(let k=0;k<floors;k+=30){
    const end=Math.min(k+30,floors)
    f.panel(-edge,edge,k*H/floors,end*H/floors,0,body,mat,cols,end-k)
  }
}

function balconies(f,b,colors,cols,panoramic) {
  const {mesh,width:w,p,panel,box}=f
  const {floors,height:H,complex:c}=b
  const t=H/floors,half=w*.5,span=w/cols
  const {wall,accent}=colors
  const shade=tint(wall,.66),frame=tint(wall,.93)
  const limited=!styles[c]&&b.ring.length>12
  for(let i=1;i<floors;i++){
    const y=i*t,lip=.23
    panel(-half,half,y-.045,y+.125,lip,frame)
    if(!limited){
      mesh.quad(p(-half,y-.045,0),p(half,y-.045,0),p(half,y-.045,lip),p(-half,y-.045,lip),shade)
      panel(-half,half,y+.945,y+1.005,.165,'#9ea9a6',6)
    }
  }
  // Upright frames between banks of glazed-in balconies.
  for(let i=1;i<cols;i++){
    const u=-half+span*i
    const feature=i%4===2
    const color=c===CHEONG||c===YU3||c===MIR?wall:accent
    const width=Math.min(span*.27,feature?.79:.20)
    if(feature)box(u,H*.5,.135,width,H-.23,.33,color)
    else if(!limited)panel(u-width/2,u+width/2,.18,H-.27,.145,wall)
  }
  if(!styles[c])return
  // Individual sliding panes, partly drawn blinds and painted spandrels. Keep the
  // uninterrupted rails continuous across the floor, even when the blinds differ.
  const glass=['#6e9294','#79959b','#859999','#b5c4bd','#567477']
  const margin=panoramic?.055:.101,foot=panoramic?.085:.23
  for(let j=0;j<floors;j++){
    const y=j*t
    for(let i=0;i<cols;i++){
      const seed=((i*23+j*19+i*j*11+b.number)%37+37)%37
      if(seed>=8)continue
      const left=-half+span*i
      const a=left+span*(seed%2?.528:margin)
      const d=left+span*(seed%2?1-margin:.47)
      panel(a,d,y+t*(seed<3?.49:foot),y+t*.764,.066,glass[seed%glass.length],6)
    }
  }
  if(c===YU3&&b.number===202){
    // The narrow transverse building has two apartment stacks flanking a central core.
    box(0,H/2,.26,1.94,H-.19,.55,wall)
    for(const s of [-1,1]){
      const u=s*.86,v=s*(half-.34)
      panel(u-.112,u+.112,.01,H-.29,.558,'#dfb774')
      panel(v-.287,v+.287,.01,H-.29,.338,'#dfb774')
    }
    panel(-.64,.64,.72,H-.41,.56,wall,10,1,floors)
  }else if(c===MIR||c===CHEONG){
    const a=c===MIR?'#ebc687':'#e3a5af'
    for(let i=1;i<cols-2;i+=6)for(let k=2;k<=5;k++){
      const y=(floors-k)*t,u=-half+i*span
      panel(u+.08,u+span*2-.08,y+.13,y+.52,.084,a)
    }
  }
  // A sparse pattern of condensers, dark grille and support shelf on the balcony rail.
  for(let i=1;i<cols;i+=3){
    const u=-half+span*(i-.27),k=1+((i*7+b.number)%Math.max(1,floors-2))
    const h=k*t+.63
    box(u,h,.35,.84,.53,.36,'#e0e2db')
    panel(u-.31,u+.14,h-.18,h+.18,.545,'#717d7b')
    panel(u-.46,u+.46,h-.34,h-.27,.553,'#858d8c')
  }
}

function liftRoom(f,b,u,color){
  const {rx,rz,nx,nz,mesh}=f
  const x=f.x+rx*u-nx*2.78,z=f.z+rz*u-nz*2.78
  if(!inRing(b.ring,x,z)||ringsDistance(b.ring,x,z)<2.65)return
  const top=b.y+b.height,h=b.complex?2.6:2.3
  mesh.obox(x,top+h/2,z,3.86,h,3.1,rx,rz,color)
  mesh.obox(x,top+h,z,4.04,.17,3.3,rx,rz,tint(color,.9))
  mesh.obox(x+nx*1.57,top+h*.61,z+nz*1.57,1.14,.55,.06,rx,rz,'#7a8989')
}

function accessSide(f,b,colors,cols,corridor) {
  const {width:w,panel,box}=f,{height:H,floors,complex:c}=b
  const {wall,accent}=colors
  const half=w*.5,t=H/floors,span=w/cols
  if(corridor){
    for(let j=1;j<floors;j++){
      panel(-half,half,j*t-.09,j*t+1.02,.1,wall)
      panel(-half,half,j*t+1.02,j*t+1.10,.14,'#939e9b',6)
      if(c===BU2){
        panel(-w*.30,-w*.19,j*t,j*t+1.02,.13,'#eac8b3')
        panel(-w*.045,w*.045,j*t,j*t+1.02,.13,'#e8d79a')
        panel(w*.19,w*.30,j*t,j*t+1.02,.13,'#eac8b3')
      }
    }
  }else if((c===CHEONG||c===MIR)&&cols>=6){
    // Match the window grid when changing the paint around individual bays.
    const bands=c===CHEONG?['#e9c5c6','#cc788d','#e6b0b7']:['#dfb976','#b6a773','#dfa961']
    for(let i=1;i<cols-2;i+=5){
      const a=-half+i*span
      for(let j=0;j<3;j++){
        const y=(floors-4-j)*t
        panel(a,a+2*span,y,y+t,.04,bands[j],10,2,1)
      }
    }
  }
  const count=clamp(Math.round(w/(corridor?32:18)),1,c?6:3)
  const bay=w/count
  for(let i=0;i<count;i++){
    const u=-half+(i+.5)*bay
    const width=Math.min(2.48,bay*.36)
    const color=c===BU2&&b.number===204?'#86a4bc':c===MIR?'#d3bda6':c===CHEONG?wall:accent
    box(u,H*.50,.31,width,H-.12,.65,color)
    panel(u-width*.26,u+width*.26,1.08,H-.5,.65,color,10,1,Math.min(30,floors))
    if(floors>=5)liftRoom(f,b,u,wall)
    // Recessed entry glazing, light-coloured lintel and weather canopy.
    if(c||i===0){
      panel(u-.94,u+.94,.025,2.41,.69,'#365158',2)
      panel(u-.035,u+.035,.025,2.41,.71,'#abb3ad')
      box(u,2.51,.67,Math.min(3.25,bay-.12),.24,1.32,tint(wall,.93))
    }
  }
}

export function apartment(mesh,sign,world,b,detail=true) {
  if(b.type!=='apt')return false
  const profile=b.complex?null:towerProfile(b)
  if(profile)b={...b,...profile}
  else if(!b.complex&&!b.number)b={...b,number:b.name?.match(/(?:^|\s)(\d{3})(?:동)?$/)?.[1]}
  const {height:H,floors,complex:c,number:n,ring}=b
  const colors=styles[c]||other[Math.abs(Math.floor(b.x/130)+Math.floor(b.z/150))%other.length]
  const {wall,base,trim}=colors,top=b.y+H
  const frames=[],points=[]
  let longest=0
  for(let i=0;i<ring.length;i+=2){
    const j=(i+2)%ring.length
    const ax=ring[i],az=ring[i+1],bx=ring[j],bz=ring[j+1]
    points.push([ax,top,az])
    const w=Math.hypot(ax-bx,az-bz)
    if(w<.08)continue
    const f=facade(mesh,b,(ax+bx)/2,(az+bz)/2,(ax-bx)/w,(az-bz)/w,w)
    longest=Math.max(longest,w)
    frames.push(f)
    const h=Math.min(world.height(ax,az),world.height(bx,bz),b.y)-1.6
    mesh.quad([bx,h,bz],[ax,h,az],[ax,b.y+.01,az],[bx,b.y+.01,bz],tint(base,.8))
  }
  roof(mesh,points,'#92a9a2')
  if(c===HANYANG){
    hanyang(mesh,sign,world,b,frames,detail)
    return true
  }
  const transverse=c===YU3&&n===202
  const corridor=c===BU1||c===BU3||c===BU5||c===BU6||(c===BU2&&n!==204)
  // The west-facing gables on Gwangdeok-ro are surveyed. On rotated and
  // stepped footprints, prefer outer walls opposite the long balcony fronts.
  const signedEnds=new Set()
  if(c&&!styles[c]){
    const axis=frames.reduce((a,b)=>a.width>b.width?a:b)
    for(const side of [-1,1]){
      let best=null,score=-Infinity
      for(const f of frames){
        if(f.width<5.7)continue
        const facing=side*(f.nx*axis.rx+f.nz*axis.rz)
        if(facing<.65)continue
        const outer=side*((f.x-b.x)*axis.rx+(f.z-b.z)*axis.rz)
        const value=outer+Math.min(14,f.width)*.3
        if(value>score){best=f;score=value}
      }
      if(best)signedEnds.add(best)
    }
    if(!signedEnds.size)signedEnds.add(axis)
  }
  for(const f of frames){
    const {width:w,nx,nz,panel}=f,edge=w*.5
    const gable=signedEnds.size?signedEnds.has(f):c?(transverse?Math.abs(nz)>.7:Math.abs(nx)>.7)&&w<16
      :w<15.4&&w<longest*.74
    const front=transverse?nx>.7:Math.abs(nz)>.56?nz>0:nx>0
    const plain=gable||w<3.4
    const panoramic=front&&(c===YU3||c===BU2||c===BU3||c===BU5||c===BU6)
    const width=panoramic?2.45:c===BU1?2.78:c===MIR?3.02:front?3.58:corridor?2.67:3.38
    const cols=clamp(Math.round(w/width),1,30)
    // Far tiles preserve height, roofline and the large colour divisions only.
    if(plain)panel(-edge,edge,0,H,0,wall)
    else windows(f,H,floors,cols,wall,panoramic?12:front?11:corridor?12:10)
    if(w<3.4)continue
    panel(-edge,edge,H-.31,H+.035,.052,trim)
    if(!detail){
      if(c&&!plain)panel(-w*.024,w*.024,0,H-.31,.08,colors.accent)
      continue
    }
    if(gable){
      if(w>=5.7&&(floors>=5||c))endWall(f,b,colors,sign)
    }else if(w>=10.5){
      if(front)balconies(f,b,colors,cols,panoramic)
      else accessSide(f,b,colors,cols,corridor)
    }
  }
  return true
}
