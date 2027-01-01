import {jetfield,jetPoint,jetLanes,jetStructures} from './jetfield.js'
import {buildWindsock} from './airfield-models.js'
import {distance,pose} from './math.js'

const chalk='#eeeade',orange='#db7538',navy='#344555',cement='#b7bab2'
const entry=jetLanes.filter(l=>l.id==='entry')
// Project the access lane onto the western runway edge, including its oblique width.
function entryGap(){
  const {x,z,heading}=jetfield,c=Math.cos(heading),s=Math.sin(heading)
  for(const lane of entry){
    const pts=lane.points.map(([px,pz])=>[(px-x)*s-(pz-z)*c,(px-x)*c+(pz-z)*s])
    for(let i=1;i<pts.length;i++){
      const [t,e]=pts[i-1],dt=pts[i][0]-t,de=pts[i][1]-e
      if(Math.abs(de)<.001)continue
      const f=(-15-e)/de
      if(f<0||f>1)continue
      const middle=t+f*dt,reach=lane.width*.5*Math.hypot(dt,de)/Math.abs(de)+.4
      return [middle-reach,middle+reach]
    }
  }
  return [-110,-110]
}
const [entryStart,entryEnd]=entryGap()
const corners=[[-180,-17],[180,-17],[-180,83],[180,83]].map(([t,e])=>jetPoint(t,e))
const points=[...corners.map(p=>[p.x,p.z]),...entry.flatMap(l=>l.points)]
const margin=Math.max(2,...entry.map(l=>l.width/2+1))
const bounds=[Math.min(...points.map(p=>p[0]))-margin,Math.min(...points.map(p=>p[1]))-margin,
  Math.max(...points.map(p=>p[0]))+margin,Math.max(...points.map(p=>p[1]))+margin]
function visible(x,z,r){
  return x+r>=bounds[0]&&z+r>=bounds[1]&&x-r<=bounds[2]&&z-r<=bounds[3]
}
function line(g,points,color,width){
  g.beginPath();g.moveTo(...points[0])
  for(let i=1;i<points.length;i++)g.lineTo(...points[i])
  g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function base(g,map){
  g.lineCap='round';g.lineJoin='round'
  for(const l of entry)line(g,l.points,map?'#838d87':'#757977',l.width)
  g.lineCap='butt'
  g.translate(jetfield.x,jetfield.z);g.rotate(jetfield.heading)
  g.fillStyle=map?'#848b80':'#9b9b90';g.fillRect(16,48,66,118)
  g.fillStyle=map?'#46565c':'#717571';g.fillRect(-16.7,-180.5,33.4,361)
  g.fillStyle=map?'#4c5c64':'#494e50';g.fillRect(-16,-180,32,360)
}
function designator(h){
  const n=Math.round((h*180/Math.PI%360+360)%360/10)%36||36
  return String(n).padStart(2,'0')
}
// Stencil lettering stays centered and consistent on low-resolution terrain tiles.
const segments=[[0,0,3,0],[3,0,3,3.8],[3,3.8,3,7.6],[0,7.6,3,7.6],
  [0,3.8,0,7.6],[0,0,0,3.8],[0,3.8,3,3.8]]
const glyphs=['012345','12','01643','01623','5612','05623','056432','012','0123456','012356']
function threshold(g,number){
  g.fillStyle=chalk;g.fillRect(-14.6,177,29.2,.65)
  for(const sign of [-1,1]){
    for(let i=0;i<4;i++)g.fillRect(sign*(3.1+i*3)-.76,164,1.52,9.8)
    g.fillRect(sign*8.1-1.3,103,2.6,10)
  }
  for(let i=0;i<2;i++)for(const seg of glyphs[+number[i]]){
    const [ax,ay,bx,by]=segments[+seg],dx=i*5.4-4.2
    line(g,[[dx+ax,148+ay],[dx+bx,148+by]],chalk,.88)
  }
}
export function paintJetfield(g,x,z,r,detail){
  if(!visible(x,z,r))return
  g.save();base(g,false)
  if(detail){
    for(let e=17;e<82;e+=8)line(g,[[e,48],[e,166]],'#85877e',.1)
    for(let t=51;t<166;t+=8)line(g,[[16,t],[82,t]],'#85877e',.1)
    for(const e of [-11,-5,5,10])line(g,[[e,-180],[e,180]],'#424748',.1)
    for(const sign of [-1,1])for(let i=0;i<20;i++){
      const e=(1+(i*19%21)*.10)*(i%2?1:-1),t=sign*(91+(i*17%26))
      line(g,[[e,t],[e+.07,t-sign*(9+(i*7%16))]],'#3f4446',.12)
    }
  }
  g.fillStyle=chalk
  g.fillRect(-15,-178,.38,178-entryEnd);g.fillRect(-15,-entryStart,.38,178+entryStart)
  g.fillRect(14.62,-178,.38,226);g.fillRect(14.62,166,.38,12)
  for(let t=-134;t<137;t+=22)g.fillRect(-.23,t,.46,12)
  threshold(g,designator(jetfield.heading))
  g.save();g.rotate(Math.PI);threshold(g,designator(jetfield.heading+Math.PI));g.restore()
  for(const t of [80,146]){
    line(g,[[3,t+10],[6,t+6],[10,t+2.4],[14,t+.6],[18,t],[38,t],[41,t-.7],[43.7,t-2.7],[45,t-5.6],[45,t-12]],'#e6b958',.35)
    line(g,[[41,t-12],[49,t-12]],chalk,.32)
    for(const e of [21,22])line(g,[[e,t-4],[e,t+4]],'#eabd58',.26)
    if(detail){
      for(const e of [35,55])for(const y of [t-19,t+2]){
        const dx=e===35?2:-2,dy=y<t?2:-2
        line(g,[[e+dx,y],[e,y],[e,y+dy]],'#e1dec9',.21)
      }
    }
  }
  g.restore()
}
export function paintJetfieldMap(g,x,z,size,scale){
  if(scale<.03||!visible(x+size/2,z+size/2,size/2))return
  g.save();base(g,true)
  g.fillStyle='#e3e4d4'
  for(let t=-159;t<160;t+=33)g.fillRect(-1,t,2,16)
  if(scale>=.14){
    g.fillStyle='#51616c';g.fillRect(52.5,94,27,42);g.fillRect(61.2,60.2,9.6,9.6)
  }
  g.restore()
}

function hangar(m,sign){
  m.box(0,3.65,0,41.6,7.3,26.6,cement)
  // A shallow vaulted roof with standing seams and a solid gable at either end.
  const arch=x=>7.3+3.44*(1-(x/21)**2)
  for(let i=0;i<12;i++){
    const a=-21+3.5*i,b=a+3.5,ya=arch(a),yb=arch(b)
    m.quad([a,ya,13.5],[b,yb,13.5],[b,yb,-13.5],[a,ya,-13.5],i%2?'#73818a':'#788791',6)
    for(const z of [-13.4,13.4]){
      const p=[a,7.19,z],q=[b,7.19,z],r=[b,yb,z],s=[a,ya,z]
      if(z>0)m.quad(p,q,r,s,navy);else m.quad(q,p,s,r,navy)
    }
    if(i)m.box(a,ya+.045,0,.085,.09,27,'#8f9ba0')
    if(i===3||i===8){
      const x0=a+.5,x1=b-.5,y0=ya+(yb-ya)/7+.045,y1=yb-(yb-ya)/7+.045
      for(const z of [-10,-5,0,5])m.quad([x0,y0,z+3.6],[x1,y1,z+3.6],[x1,y1,z],[x0,y0,z],'#708e98',2)
    }
  }
  m.box(0,3.6,13.31,34,7.2,.11,'#263741')
  for(let i=0;i<8;i++){
    const x=-14.7+i*4.2
    m.box(x,3.53,13.38,4.07,6.94,.1,i%2?'#536571':'#4d5e6a')
    m.box(x,5.64,13.45,3.62,.6,.06,'#688d98',2)
    m.box(x,1.35,13.45,4.04,.2,.06,orange)
  }
  m.box(18.8,1.05,13.34,1.18,2.1,.12,navy)
  for(const side of [-1,1]){
    for(const z of [-10,-5,0,5,10]){
      m.box(side*20.83,3.5,z,.19,7,.38,'#9aaba8')
      m.box(side*20.84,5.35,z+1.9,.13,.85,3.2,'#658391',2)
    }
  }
  m.box(-11.5,8.17,13.43,8.1,1.62,.06,navy)
  sign([-15.45,7.4,13.48],[-7.55,7.4,13.48],[-7.55,8.94,13.48],[-15.45,8.94,13.48],'HS-21',navy,chalk)
  for(const x of [-18,0,18])m.box(x,7.1,13.42,.75,.16,.14,'#ffe3ac',5)
}
function tower(m){
  m.box(0,.24,0,7.4,.48,7.4,cement)
  m.box(0,4.55,0,4.2,8.45,4.2,'#a5ada8')
  m.box(0,4.7,2.12,1.02,8.1,.09,navy)
  m.box(0,8.55,0,9.6,.48,9.6,navy)
  // Four canted glass faces with spaced mullions anchor the observation cab.
  const corners=[[-1,1],[1,1],[1,-1],[-1,-1]]
  for(let i=0;i<4;i++){
    const [ax,az]=corners[i],[bx,bz]=corners[(i+1)%4]
    const a=[ax*3.36,8.78,az*3.36],b=[bx*3.36,8.78,bz*3.36]
    const c=[bx*4.07,11.55,bz*4.07],d=[ax*4.07,11.55,az*4.07]
    m.quad(a,b,c,d,'#739aa7',2)
    m.beam([ax*4.62,9.51,az*4.62],[bx*4.62,9.51,bz*4.62],.045,'#a3b0b1',6)
    for(const f of [0,.5]){
      const nx=(ax+(bx-ax)*f)*4.62,nz=(az+(bz-az)*f)*4.62
      m.box(nx,9.12,nz,.08,.8,.08,navy)
    }
    for(const f of [0,.333,.667]){
      const nx=ax+(bx-ax)*f,nz=az+(bz-az)*f
      m.beam([nx*3.4,8.78,nz*3.4],[nx*4.12,11.56,nz*4.12],.115,navy)
    }
  }
  m.box(0,11.7,0,8.7,.38,8.7,navy)
  m.box(0,11.96,0,8.25,.14,8.25,orange)
  m.box(0,12.94,0,.11,1.92,.11,'#bec5be')
  m.box(0,14.02,0,.23,.3,.23,'#ff714d',5)
}
function lights(m,w){
  function lamp(t,e,color,size=.32){
    const {x,z}=jetPoint(t,e),y=w.height(x,z)
    m.box(x,y+.10,z,size,.14,size,color,3)
  }
  function thresholdLamp(t,e,side){
    const {x,z}=jetPoint(t,e),y=w.height(x,z)
    const c=Math.cos(jetfield.heading),s=Math.sin(jetfield.heading)
    m.obox(x,y+.105,z,.48,.15,.15,c,s,'#64655d')
    for(const face of [-1,1]){
      const a=jetPoint(t+face*.078,e-.21),b=jetPoint(t+face*.078,e+.21)
      m.quad([a.x,y+.05,a.z],[b.x,y+.05,b.z],[b.x,y+.17,b.z],[a.x,y+.17,a.z],
        face===side?'#91f5a1':'#ff7869',3)
    }
  }
  for(const side of [-1,1]){
    for(let t=-168;t<=168;t+=16){
      const opening=side<0?t>=entryStart-1.5&&t<=entryEnd+1.5:t>=-166&&t<=-48
      if(!opening)lamp(t,side*16.5,'#fff4c8')
    }
    for(let e=-12;e<=12;e+=4)thresholdLamp(179*side,e,side)
    for(const t of [188,196,204])for(const e of [-1.7,0,1.7])lamp(side*t,e,'#ffe9bf',.4)
  }
  for(let t=-165;t<=-50;t+=16)lamp(t,81.4,'#619cfa')
}
export function drawJetfield(actors,p){
  if(distance(p,jetfield)>1150)return
  for(const {id,x,z,heading} of jetStructures){
    const mesh=actors.geometry('jetfield-'+id,m=>{
      if(id==='hangar')hangar(m,actors.atlas.writer(m))
      else if(id==='tower')tower(m)
      else buildWindsock(m)
    })
    actors.r.push(mesh,pose(x,actors.w.height(x,z)-.035,z,heading,0,0,id==='wind'?1.08:1))
  }
  actors.r.push(actors.geometry('jetfield-lights',m=>lights(m,actors.w)),undefined,false)
}
