// Seat-local cockpits. The world is visible through the hatch or over the handlebars.
import {groundSpecials} from './special-ground.js'
import {tint} from './mesh.js'
import {TAU} from './math.js'
import {ridingClothes} from './people.js'

const black='#252b2a',rubber='#353a37',enamel='#687061',silver='#aeb3a6',marks='#e0e3ba',iron='#646e67'
function dial(m,x,y,z,r){
  const point=(a,rad,depth)=>[x+Math.sin(a)*rad,y+Math.cos(a)*rad,z+depth]
  for(let i=0;i<32;i++){
    const a=i*TAU/32,b=(i+1)*TAU/32
    m.quad(point(a,r,0),point(b,r,0),point(b,r*.86,.003),point(a,r*.86,.003),silver)
    m.tri([x,y,z+.003],point(a,r*.86,.003),point(b,r*.86,.003),'#17201e')
  }
  for(let j=0;j<=10;j++){
    const a=(j/10-.5)*4.65
    m.beam(point(a,r*.74,.006),point(a,r*(j%2?.64:.54),.006),r*.022,marks)
  }
  m.beam(point(0,0,.008),point(-.94,r*.64,.008),r*.028,'#e9aa6a',3)
}
function rim(m,armor,color){
  const top=armor?-.28:-.23,inner=armor?.55:.43,side=armor?.39:.33,front=armor?.58:.49
  const p=(a,w,d,y)=>[Math.sin(a)*w,y,Math.cos(a)*d],floor=-1.16
  for(let i=0;i<32;i++){
    const a=i*TAU/32,b=(i+1)*TAU/32
    m.quad(p(a,inner,front,top),p(b,inner,front,top),p(b,inner+.07,front+.07,top-.009),p(a,inner+.07,front+.07,top-.009),tint(color,1.16))
    m.quad(p(a,inner,front,top),p(a,inner,front,top-.048),p(b,inner,front,top-.048),p(b,inner,front,top),black)
    m.quad(p(a,inner,front,top-.048),p(a,side,front,floor),p(b,side,front,floor),p(b,inner,front,top-.048),armor?'#5a6459':'#495246')
    m.tri([0,floor,0],p(b,side,front,floor),p(a,side,front,floor),rubber)
    const edge=t=>{
      const sx=Math.sin(t),sz=Math.cos(t)
      const reach=Math.min((sx>0?2.05:1.04)/Math.max(.001,Math.abs(sx)),(sz>0?3.42:1.74)/Math.max(.001,Math.abs(sz)))
      return [sx*reach,top-.062-.12*Math.max(-sz,0),sz*reach]
    }
    m.quad(p(a,inner+.07,front+.07,top-.009),p(b,inner+.07,front+.07,top-.009),edge(b),edge(a),color)
    if(i%4===0){
      const bolt=p(a,inner+.032,front+.032,top+.003)
      m.box(bolt[0],bolt[1],bolt[2],.022,.015,.022,silver)
    }
  }
  for(let i=-3;i<=3;i++)m.box(i*.078,floor+.018,-.016,.021,.029,.65,'#444c42')
  m.box(-.15,-1.019,-.34,.124,.050,.15,black);m.box(.15,-.983,-.34,.118,.06,.151,black)
  m.box(0,-.83,.20,.48,.15,.39,'#474c41');m.box(0,-.66,.386,.48,.38,.075,'#44493d')
  const z=-front+.03
  m.box(0,-.424,z,.51,.235,.077,black)
  for(const [x,r] of [[-.12,.060],[.023,.072],[.155,.043]])dial(m,x,-.397,z+.043,r)
  for(const x of [-.175,-.095,-.015,.065,.145])m.box(x,-.494,z+.043,.029,.015,.018,'#89946e')
  for(const s of [-1,1]){
    m.box(s*.30,-.625,-.25,.081,.298,.11,enamel)
    m.beam([s*.307,-.641,-.195],[s*.270,-.471,-.119],.015,iron)
    m.beam([s*.270,-.503,-.145],[s*.270,-.434,-.095],.026,rubber)
  }
}
function tankCab(m,color){
  rim(m,false,color)
  for(const x of [-.49,.21,.58])m.box(x,-.238,-.92,.231,.109,.136,black)
  m.box(-.49,-.22,-.84,.179,.045,.012,'#819a99',2)
  for(const s of [-1,1]){
    m.beam([s*.70,-.26,-1.11],[s*.70,-.20,-1.10],.017,iron)
    m.beam([s*.70,-.20,-1.10],[s*.70,-.21,-1.45],.017,iron)
    m.box(s*.91,-.42,-1.59,.26,.13,.13,tint(color,.9))
  }
  // The driver's open hatch is offset to port, beside the fixed turret.
  m.box(.48,.10,2.08,2.10,.68,1.58,tint(color,.9))
  m.beam([.48,.39,1.58],[.48,.40,-2.84],.091,tint(color,.86))
}
function carrierCab(m,color){
  rim(m,true,color)
  for(const s of [-1,1]){
    const lo=[s*.69,-.31,-.81],hi=[s*.55,.31,-.49]
    m.beam(lo,hi,.031,iron)
    m.beam(hi,[s*.72,.30,.60],.032,iron)
    m.beam([s*.72,.30,.60],[s*.78,-.29,.76],.032,iron)
    m.box(s*.90,-.30,-.97,.21,.068,.16,tint(color,.88))
  }
  m.beam([-.55,.31,-.49],[.55,.31,-.49],.032,iron)
  m.box(0,.342,-.47,1.18,.042,.11,color)
  m.box(.98,-.23,.40,.55,.10,.75,tint(color,.89))
  for(let i=0;i<9;i++)m.box(.98,-.170,.12+i*.061,.49,.018,.019,iron)
  m.box(0,-.57,-.43,.15,.14,.072,black)
  const p=a=>[.19*Math.sin(a),-.485+.19*Math.cos(a),-.32-.015*Math.cos(a)]
  for(let i=0;i<28;i++)m.beam(p(i*TAU/28),p((i+1)*TAU/28),.014,black)
  for(const a of [-1.43,1.43,3.14])m.beam([0,-.485,-.32],p(a),.013,iron)
  m.box(0,-.485,-.31,.085,.056,.035,rubber)
}
function bikeCab(m,color,outfit){
  const {forearm,pants}=ridingClothes(outfit)
  const initial=m.count,[x,y,z]=groundSpecials.bike.eye
  groundSpecials.bike.build(m,color)
  // Keep nose, mirrors, fairings and tank identical to the exterior model.
  for(let i=initial*6;i<m.count*6;i+=6){m.f[i]-=x;m.f[i+1]-=y;m.f[i+2]-=z}
  // Instrument shroud wraps back into the painted fairing and fork crown.
  for(const s of [-1,1]){
    const p=(x,y,z)=>[s*x,y,z]
    m.quad(p(0,-.287,-.692),p(.133,-.308,-.645),p(.16,-.495,-.520),p(0,-.51,-.50),rubber)
    m.quad(p(.133,-.308,-.645),p(.195,-.430,-.550),p(.22,-.587,-.458),p(.16,-.495,-.520),color,1)
    m.beam(p(.056,-.385,-.632),p(.116,-.488,-.47),.016,iron)
    m.beam(p(.118,-.383,-.644),p(.283,-.322,-.568),.009,black)
    m.box(s*.314,-.31,-.566,.117,.063,.030,black)
    m.box(s*.314,-.31,-.550,.100,.050,.004,'#849ba2',2)
  }
  m.box(0,-.350,-.652,.232,.096,.047,black)
  m.box(.037,-.344,-.626,.107,.056,.010,'#173234')
  dial(m,-.068,-.349,-.620,.036)
  for(let i=0;i<6;i++)m.box(.008+i*.014,-.330,-.618,.009,.004,.003,'#98b7a8',3)
  for(const s of [-1,1]){
    m.beam([s*.035,-.525,-.47],[s*.167,-.435,-.442],.021,silver)
    m.beam([s*.167,-.435,-.442],[s*.285,-.432,-.385],.025,black)
    m.beam([s*.16,-.429,-.471],[s*.288,-.424,-.434],.009,silver)
    m.box(s*.171,-.419,-.422,.043,.030,.034,black)
    m.box(s*.177,-.403,-.416,.019,.006,.013,'#b73f36')
    m.beam([s*.275,-.403,-.372],[s*.221,-.396,-.420],.029,'#252e32')
    m.beam([s*.228,-.437,-.357],[s*.274,-.54,-.123],.042,forearm)
    m.beam([s*.127,-.595,.220],[s*.212,-.743,-.075],.075,pants)
    m.box(s*.205,-.901,.023,.098,.07,.21,'#22292d')
  }
  m.box(0,-.617,-.19,.064,.009,.061,silver)
}
export function buildGroundCockpit(mesh,type,color,outfit=0){
  if(type==='tank')tankCab(mesh,color)
  else if(type==='apc')carrierCab(mesh,color)
  else if(type==='bike')bikeCab(mesh,color,outfit)
}
