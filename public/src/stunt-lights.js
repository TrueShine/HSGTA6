// The service islands use the same local coordinates as the ramp and landing
// meshes: e points right, t points down the course, and y is world elevation.
import {parkPoint,stuntLanes} from './stunt-park.js'

const navy='#243740',alloy='#9aafb0',bronze='#c49968',white='#eef3e5',lens='#fff0cc'
const height=(w,t,e)=>{const p=parkPoint(t,e);return w.height(p.x,p.z)}
function towers(w){
  return stuntLanes.flatMap(lane=>{
    const side=lane.id===2?-1:1
    return [lane.start+8,lane.id===2?-46:-24,lane.target+2].map((t,stage)=>{
      const dir=stage===1?-side:side
      const foot=lane.e+dir*(stage===2&&lane.radius?19.1:12.3)
      const y=height(w,t,foot)
      return {lane,t,foot,dir,y,headE:foot-dir*3.4,headY:y+(stage===1?10.57:9.47),stage}
    })
  })
}
export function stuntLampHeads(world){
  const heads=towers(world).map(p=>({...parkPoint(p.t,p.headE),y:p.headY,power:p.stage===2?.92:1}))
  // The six grandstand towers built by buildParkFixtures each use one
  // representative source at the centre bank of their three inset lenses.
  for(const t of [-105,-38,85])for(const e of [-58.4,58.4]){
    const face=e-Math.sign(e)*(.27+.205*.32)
    heads.push({...parkPoint(t,face),y:height(world,t,e)+10.125,power:.9})
  }
  return heads
}

function tower(m,p){
  const {t,foot,dir,y,headE,headY,lane,stage}=p
  const inward=(d,h,along=0)=>[foot-dir*d,y+h,-t-along]
  const H=headY-y
  const box=(d,h,z,w,high,depth,color,mat=0)=>m.box(foot-dir*d,y+h,-t-z,w,high,depth,color,mat)
  // A swept open-web mast supports the bank, leaving the horizon open over
  // the road. Three forward-facing bars mark the start, two the lip, one the catch.
  box(0,.17,0,.78,.37,.99,'#84908c')
  for(const along of [-.28,.28]){
    m.beam(inward(0,.35,along),inward(.54,H-.53,along),.075,navy,6)
    m.beam(inward(.54,H-.53,along),inward(3.4,H+.29,along),.085,alloy,6)
    m.beam(inward(.37,H-2.02,along),inward(3.4,H+.29,along),.057,navy)
  }
  box(.22,2.05,-.31,.32,2.65,.11,navy)
  for(let j=0;j<3-stage;j++){
    const h=2.99-j*.48
    m.quad(inward(.085,h-.10,-.385),inward(.355,h-.10,-.385),
      inward(.355,h+.10,-.385),inward(.085,h+.10,-.385),lane.color,5)
  }
  const fixture=(d,h,a)=>[headE-dir*d,headY+h,-t-a]
  const face=(u,v,offset=0)=>fixture(u+v*.32,v,-.50-offset)
  m.quad(fixture(-1.15,.26,-.52),fixture(1.15,.26,-.52),fixture(1.15,.26,.48),fixture(-1.15,.26,.48),alloy,6)
  m.quad(face(-1.11,-.23),face(1.11,-.23),face(1.11,.24),face(-1.11,.24),navy)
  for(let i=-1;i<=1;i++){
    const a=i*.69
    m.quad(face(a-.285,-.178,.018),face(a+.285,-.178,.018),face(a+.285,.166,.018),face(a-.285,.166,.018),lens,5)
  }
  // Underside optics align the source to the actual lamp, visible from the racing line.
  const v=(d,a)=>fixture(d,-.014,a)
  m.quad(v(-.93,-.36),v(.93,-.36),v(.93,.36),v(-.93,.36),lens,5)
  m.beam(fixture(-1.17,.29,-.50),fixture(1.17,.29,-.50),.037,lane.color,5)
}

// Flush directional cat's eyes on the shoulders. Their broad plan and sloped
// forward face remain readable in rain without adding barriers to a racing line.
function marker(m,w,t,e,side,tint){
  const y=height(w,t,e)
  const p=(a,d,h)=>[e+side*d,y+h,-t-a]
  m.quad(p(-.72,-.33,.03),p(-.72,.33,.03),p(.70,.33,.07),p(.70,-.33,.07),navy)
  m.quad(p(-.64,-.27,.035),p(-.64,.27,.035),p(.24,.27,.21),p(.24,-.27,.21),alloy)
  m.tri(p(-.45,-.21,.077),p(-.45,.21,.077),p(.18,0,.207),tint,5)
  m.quad(p(.24,-.27,.21),p(.24,.27,.21),p(.66,.27,.071),p(.66,-.27,.071),navy)
}
function landing(m,w,lane){
  // Broken arcs carry the target silhouette past the hoop at night. The
  // cardinal break on the approach and paired runout ticks indicate travel.
  const r=lane.targetRadius
  const pt=(angle,rad,lift)=>{
    const t=lane.target+Math.cos(angle)*rad,e=lane.e+Math.sin(angle)*rad
    return [e,height(w,t,e)+lift,-t]
  }
  for(let i=0;i<28;i++){
    if(i===14||i===13)continue
    const a=i*Math.PI/14+.014,b=(i+.71)*Math.PI/14
    const inner=r+.88,outer=inner+(i%7===0?.51:.29)
    const quad=(lo,hi,lift,c,mat)=>m.quad(pt(a,lo,lift),pt(a,hi,lift),pt(b,hi,lift),pt(b,lo,lift),c,mat)
    quad(inner-.10,outer+.10,.052,navy,0)
    quad(inner,outer,.067,i%7===0?white:lane.color,5)
  }
}
export function buildStuntLights(m,world){
  for(const p of towers(world))tower(m,p)
  for(const lane of stuntLanes){
    for(const t of [lane.start+12,-91,-65,-53,lane.rampStart-4,lane.target+19,lane.target+27]){
      for(const side of [-1,1])marker(m,world,t,lane.e+side*9.8,side,lane.color)
    }
    if(lane.radius)landing(m,world,lane)
    for(const side of [-1,1]){
      const t=lane.rampStart-(lane.id===2?2.5:8),e=lane.e+side*10.9,y=height(world,t,e)
      const panel=(u,v)=>[e+u,y+v,-t]
      m.box(e,y+.51,-t,.12,1.13,.13,alloy)
      m.box(e,y+1.15,-t,1.40,.80,.11,navy)
      const p=(u,v)=>{const a=panel(u,v);a[2]+=.059;return a}
      for(const shift of [-.38,.18]){
        const d=u=>shift-side*u
        m.quad(p(d(-.16),1.42),p(d(.04),1.42),p(d(.29),1.15),p(d(.09),1.15),lane.color,5)
        m.quad(p(d(.09),1.15),p(d(.29),1.15),p(d(.04),.88),p(d(-.16),.88),white,5)
      }
      m.beam(p(-.67,1.53),p(.67,1.53),.022,bronze,6)
    }
  }
}
