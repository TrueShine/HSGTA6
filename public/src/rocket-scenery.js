import {ramp} from './rocket-pad.js'

const white='#e4e7e4',silver='#b3c0c5',steel='#7b898e',dark='#303b41',red='#ab3636'
const lamp='#dceeff',black='#20292e'
const bends=96,lipPanels=12,end=bends+lipPanels

function buildRamp(m,w,sign){
  const {x,z,radius,lip,width}=ramp,half=width/2
  const base=w.height(x,z)+.03
  // Extra depth goes outwards. The 0-depth strip is the same circular
  // contact surface the driving simulation follows through inversion.
  const at=(i,depth,across)=>{
    const angle=Math.min(i,bends)*Math.PI/bends
    const extension=Math.max(0,i-bends)*lip/lipPanels
    return [x-(radius+depth)*Math.sin(angle)+extension,
      base+radius-(radius+depth)*Math.cos(angle),z+across]
  }
  const beam=(i,j,d,e,a,b,r,col,mat=6)=>m.beam(at(i,d,a),at(j,e,b),r,col,mat)
  const ranges=[-half,-half+.10,-half+.34,-half+.41,-half+.46,
                 half-.46,half-.41,half-.34,half-.10,half]
  const skin=.22,back=1.18
  const toe=u=>[x+ramp.apron,w.height(x+ramp.apron,z+u)+.002,z+u]
  for(let j=0;j<ranges.length-1;j++){
    const a=ranges[j],b=ranges[j+1]
    m.quad(toe(a),at(0,0,a),at(0,0,b),toe(b),j===4?'#424b50':j===1||j===7?red:silver)
  }
  for(let i=0;i<end;i++){
    const slab=Math.floor(i/4)
    const grip=slab%2?'#444d52':'#41494e'
    const edge=slab%2?'#dddcd3':red
    const surface=[silver,edge,dark,lamp,grip,lamp,dark,edge,silver]
    for(let j=0;j<surface.length;j++){
      const a=ranges[j],b=ranges[j+1]
      const material=j===3||j===5?5:j===0||j===8?6:0
      m.quad(at(i,0,a),at(i+1,0,a),at(i+1,0,b),at(i,0,b),surface[j],material)
    }
    m.quad(at(i,skin,half),at(i+1,skin,half),at(i+1,skin,-half),at(i,skin,-half),
      slab%2?'#a0a9ad':'#b5bfc2',6)
    for(const side of [-1,1]){
      const a=side*half
      m.quad(at(i,0,a),at(i+1,0,a),at(i+1,skin,a),at(i,skin,a),silver,6)
      // The outer flange traces the silhouette even when the running face
      // is turned edge-on. Short gaps separate the recessed light strips.
      const rim=side*(half+.73)
      m.quad(at(i,back-.11,rim),at(i+1,back-.11,rim),
        at(i+1,back+.10,rim),at(i,back+.10,rim),white,6)
      if(i%12!==11){
        const lit=rim+side*.007
        m.quad(at(i,back-.047,lit),at(i+1,back-.047,lit),
          at(i+1,back+.003,lit),at(i,back+.003,lit),lamp,5)
      }
    }
  }
  // Flush guide chevrons follow the inversion round to the underside of the lip.
  for(const i of [12,33,54,75,96])for(const side of [-1,1]){
    m.quad(at(i,-.015,side*1.06),at(i+.53,-.015,side*1.06),
      at(i+2.65,-.015,side*.045),at(i+2.12,-.015,side*.045),'#acb5b5')
  }

  // A curved box truss supports both deck edges. Transoms and diagonals
  // carry loads across its underside as well as along the two exposed sides.
  for(const side of [-1,1]){
    const inner=side*(half+.10),outer=side*(half+.59)
    for(let i=0;i<end;i+=3){
      beam(i,i+3,skin,skin,inner,inner,.124,white)
      beam(i,i+3,back,back,outer,outer,.134,white)
    }
    for(let i=0;i<end;i+=6){
      beam(i,i,skin,back,inner,outer,.082,silver)
      if(i%12)beam(i,i+6,skin,back,inner,outer,.087,'#b7c3c6')
      else beam(i,i+6,back,skin,outer,inner,.087,'#b7c3c6')
      if(i%12===0){
        const a=at(i,back,outer)
        m.box(a[0],a[1],a[2],.27,.27,.33,'#c5ccce',6)
      }
    }
    beam(end,end,skin,back,inner,outer,.09,silver)
  }
  for(let i=0;i<=end;i+=6){
    beam(i,i,skin+.09,skin+.09,-half-.06,half+.06,.095,'#96a2a8')
    if(i<end&&i%12===0){
      beam(i,i+12,skin+.19,skin+.19,-half,0,.042,steel)
      beam(i,i+12,skin+.19,skin+.19,half,0,.042,steel)
    }
  }

  // Brace the curved cantilever from footings beyond the back of the C.
  // Longitudinal members and anchor bolts stay outside the running width.
  for(const side of [-1,1]){
    const outer=side*(half+1.05)
    const foot=(a)=>{
      const y=w.height(a,z+outer)
      m.box(a,y+.14,z+outer,1.55,.34,1.12,'#a1a9a8')
      m.box(a,y+.37,z+outer,1.02,.13,.71,steel,6)
      for(const ax of [-.38,.38])for(const az of [-.24,.24])
        m.box(a+ax,y+.455,z+outer+az,.072,.10,.072,'#d3d8d4',6)
      return [a,y+.44,z+outer]
    }
    const rear=foot(x-16.55),middle=foot(x-12.3),front=foot(x-5.4)
    const heel=at(49,back,side*(half+.59)),shoulder=at(71,back,side*(half+.59))
    m.beam(rear,heel,.21,white,6)
    m.beam(middle,heel,.15,silver,6)
    m.beam(rear,shoulder,.19,white,6)
    m.beam(middle,shoulder,.14,silver,6)
    m.beam(front,at(91,back,side*(half+.59)),.16,white,6)
    m.beam(front,middle,.085,steel,6)
    m.beam(middle,rear,.085,steel,6)
    // Bracing ties at load points on the far side of the shell.
    for(const [t,from] of [[28,middle],[40,rear],[61,rear],[79,front]])
      m.beam(from,at(t,back,side*(half+.59)),.069,'#98a5a8',6)
  }

  // Rigid end beam with a fascia readable from the takeoff lanes.
  const nose=x+lip,top=base+2*radius
  m.box(nose-.14,top+.64,z,.28,1.28,width+.36,dark)
  m.box(nose-.115,top+1.32,z,.23,.13,width+.45,white,6)
  m.box(nose+.012,top+1.16,z,.027,.045,width+.14,lamp,5)
  const face=(u,h)=>[nose+.018,top+h,z-u]
  sign(face(-2.73,.16),face(2.73,.16),face(2.73,1.06),face(-2.73,1.06),'ROADSTER',dark,'#f4f3ec')
  for(const s of [-1,1]){
    m.box(nose-.14,top+.59,z+s*(half-.33),.32,.77,.15,red,1)
    const a=side=>z+side*(half+.65),mid=nose-lip*.52
    m.box(mid,top+.70,a(s),lip*.92,.94,.08,dark)
    const p=(u,h)=>[mid+s*u,top+h,a(s)+s*.045]
    sign(p(-2.08,.37),p(2.08,.37),p(2.08,1.03),p(-2.08,1.03),'화순 · ROCKET',dark,white)
  }
}

function floodlight(m,w,x,z,side,high){
  const y=w.height(x,z),h=high?11.2:8.6
  m.box(x,y+.14,z,.52,.36,.52,'#9da7a5')
  m.box(x,y+.65,z,.38,.92,.38,black)
  m.box(x,y+.78,z,.39,.12,.39,red)
  const span=.115
  // Four narrow chords and triangular bracing make the silhouette read
  // as event rigging against the sky even in a long shot.
  for(const a of [-1,1])for(const b of [-1,1])
    m.beam([x+a*span,y+1.05,z+b*span],[x+a*span,y+h,z+b*span],.040,silver,6)
  const levels=Math.ceil((h-1.08)/1.15)
  for(let i=0;i<levels;i++){
    const lo=y+1.08+(h-1.08)*i/levels,hi=y+1.08+(h-1.08)*(i+1)/levels
    for(const a of [-1,1]){
      m.beam([x+a*span,lo,z-span],[x+a*span,hi,z+span],.018,steel,6)
      m.beam([x-span,lo,z+a*span],[x+span,hi,z+a*span],.018,steel,6)
    }
    m.box(x,lo,z,.30,.052,.30,'#8a979d',6)
  }
  m.box(x,y+h,z+.16*side,1.52,.12,.32,steel,6)
  // Tilt the louvers towards the track and ground. Each array has a hood
  // and a divided diffuser rather than a glowing pole or billboard.
  const lens=(u,v,out=0)=>[x+u,y+h+.16+v*.68-out*.73,z+side*(.28+v*.73+out*.68)]
  for(const dx of [-.39,.39]){
    m.box(x+dx,y+h+.36,z+.13*side,.66,.47,.33,dark)
    m.quad(lens(dx-.32,-.17),lens(dx+.32,-.17),lens(dx+.32,.35),lens(dx-.32,.35),black)
    for(const a of [-1,1])for(const b of [0,1]){
      const u=dx+a*.144,v=-.135+b*.22
      m.quad(lens(u-.126,v,.006),lens(u+.126,v,.006),lens(u+.126,v+.185,.006),lens(u-.126,v+.185,.006),'#eef4f1',3)
    }
    m.box(x+dx,y+h+.47,z+.40*side,.69,.06,.41,steel,6)
  }
}

export function buildRocketStage(m,w,sign){
  buildRamp(m,w,sign)
  for(const x of [-180,-139,-87,-50])for(const z of [965,1022])
    floodlight(m,w,x,z,z===965?1:-1,x===-139||x===-87)
}
