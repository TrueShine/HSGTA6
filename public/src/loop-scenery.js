// The contact surface is sampled from the same curve as both vehicle axles.
// Steelwork and fascia sit radially outside it, including over the ceiling.
import {loop,loopPoint,loopLength as arc} from './loop-track.js'
import {loopFeet,loopGates} from './rocket-pad.js'

const {segments,skin}=loop
const asphalt='#41494c',orange='#ec682d',amber='#ffb441',chalk='#eeeee4'
const iron='#384951',galvanized='#a4b2b4',concrete='#b1b2a3',marker='#ffe2a0'

export function buildLoop(m,w,sign){
  const half=loop.width/2
  const at=(i,across,depth=0)=>loopPoint(w,i/segments*arc,across,depth)
  const p=(d,across,depth=0)=>loopPoint(w,d,across,depth)
  const sections=[-loop.apron,-loop.apron*.5,...Array.from({length:segments+1},(_,i)=>arc*i/segments),arc+loop.apron*.5,arc+loop.apron]
  for(let i=0;i<sections.length-1;i++){
    const s=sections[i],t=sections[i+1]
    const strip=(left,right,color,mat=0)=>m.quad(p(s,left),p(t,left),p(t,right),p(s,right),color,mat)
    strip(-half+.47,half-.47,asphalt)
    for(const side of [-1,1]){
      const edge=(a,b,color,mat=0)=>strip(Math.min(side*a,side*b),Math.max(side*a,side*b),color,mat)
      // Flush amber guides wrap over the crown, with regular gaps for a visual speed cue.
      if(i%7!==6){
        const a=side*2.69-.069,b=side*2.69+.069
        m.quad(p(s,a,-.021),p(t,a,-.021),p(t,b,-.021),p(s,b,-.021),amber,5)
      }
      edge(half-.47,half-.35,chalk)
      edge(half-.35,half-.08,Math.floor((t+s)/4)%2?orange:chalk)
      edge(half-.08,half,iron,6)
      const u=side*half
      const face=[p(s,u),p(t,u),p(t,u,skin),p(s,u,skin)]
      if(side<0)face.reverse()
      m.quad(face[0],face[1],face[2],face[3],galvanized,6)
    }
    m.quad(p(s,half,skin),p(t,half,skin),p(t,-half,skin),p(s,-half,skin),i%7===0?'#849295':'#79898d',6)
  }

  for(const side of [-1,1]){
    const edge=side*(half+.13),rim=side*(half+.47)
    for(let i=0;i<segments;i+=2){
      // A broad continuous orange outer flange reads clearly from the side.
      const face=[at(i,rim,.85),at(i+2,rim,.85),at(i+2,rim,1.37),at(i,rim,1.37)]
      if(side<0)face.reverse()
      m.quad(face[0],face[1],face[2],face[3],i%28<6?amber:orange)
      m.beam(at(i,edge,skin),at(i+2,edge,skin),.13,iron,6)
    }
    for(let i=0;i<segments;i+=4){
      m.beam(at(i,rim,1.22),at(i+4,rim,1.22),.16,orange)
      const reverse=i%8===0
      m.beam(at(i,reverse?edge:rim,reverse?skin:1.22),at(i+4,reverse?rim:edge,reverse?1.22:skin),.09,galvanized,6)
      if(i%8===0){
        m.beam(at(i,edge,skin),at(i,rim,1.22),.10,iron,6)
        m.beam(at(i,side*(half-.24),-.016),at(i+1,side*(half-.24),-.016),.045,marker,5)
      }
    }
  }
  for(let i=0;i<segments;i+=4){
    m.beam(at(i,-half-.10,.35),at(i,half+.10,.35),.14,iron,6)
    if(i%8===0)m.beam(at(i,-half,.49),at(i+4,half,.49),.066,galvanized,6)
  }
  // Paint follows the inside of the ring all the way across its ceiling.
  for(let i=7;i<segments;i+=14)for(const side of [-1,1]){
    const up=i<segments/2?1:-1
    const a=at(i,side*1.12,-.023),b=at(i+up*.55,side*1.12,-.023)
    const c=at(i+up*1.88,0,-.023),d=at(i+up*1.33,0,-.023)
    if(side*up>0)m.quad(a,d,c,b,chalk)
    else m.quad(a,b,c,d,chalk)
  }

  for(const [x,z] of loopFeet){
    const side=z<loop.z?-1:1,y=w.height(x,z)
    m.box(x,y+.16,z,1.44,.39,1.35,concrete)
    m.box(x,y+.39,z,1.05,.10,.98,iron,6)
    for(const dx of [-.40,.40])for(const dz of [-.37,.37])
      m.box(x+dx,y+.49,z+dz,.10,.14,.10,galvanized,6)
    const left=x<loop.x
    const foot=[x,y+.41,z],low=at(left?20:92,side*(half+.46),1.15),high=at(left?37:75,side*(half+.46),1.15)
    m.beam(foot,low,.22,iron,6)
    m.beam(foot,high,.20,iron,6)
    for(const t of [.28,.54,.79]){
      const brace=end=>foot.map((v,k)=>v+(end[k]-v)*t)
      m.beam(brace(low),brace(high),.09,galvanized,6)
    }
  }

  for(const gate of loopGates)buildGate(m,w,sign,gate)
}

function buildGate(m,w,sign,{x:gx,z:gz,width,side:direction}){
  const floor=w.height(gx,gz),top=floor+6.60
  for(const side of [-1,1]){
    const z=gz+side*width/2,y=w.height(gx,z)
    m.box(gx,y+.20,z,1,.46,1,concrete)
    m.box(gx,(y+top)/2,z,.33,top-y,.33,iron,6)
    for(const h of [.74,1.06])m.box(gx,y+h,z,.36,.14,.36,orange)
  }
  m.box(gx,top,gz,.45,.34,width+.40,iron,6)
  m.box(gx,top-.57,gz,.25,1.30,6.22,'#1d323a')
  m.box(gx+.15*direction,top+.025,gz,.08,.09,6.36,orange)
  const face=(u,h)=>[gx+.139*direction,top+h,gz-u*direction]
  sign(face(-2.99,-1.13),face(2.99,-1.13),face(2.99,-.055),face(-2.99,-.055),direction===1?'360° 수직 루프':'360° 역방향 루프','#1d323a',chalk)
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const u=side*(3.47+i*.24)
    m.quad(face(u-.07,-.63),face(u+.07,-.63),face(u+.07,-.43),face(u-.07,-.43),marker,5)
  }
}
