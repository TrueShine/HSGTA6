import {plate} from './cockpit-trim.js'

const trim='#969ea1',dark='#141a1f',silver='#c5c5bb',shell='#2b3036'
const tau=2*Math.PI

// A gently driver-facing display. UVs follow a circular arc so the surface
// remains continuous between the embedded instruments and the navigator.
export function monitor(m,x,y,z,w,h,mat=48,bend=0,slant=0,frame='#343a40'){
  const count=bend?9:1
  // Centre-crop the 1.3:1 radar. A city block must keep the same proportions
  // on a tall tablet, a round centre stack and a panoramic display.
  const aspect=w/h/1.3
  const sx=mat===47?Math.min(.97,.9*aspect):1,sy=mat===47?sx/aspect:1
  const uv=u=>.5+(u-.5)*sx
  const p=(u,v,t=0)=>{
    const dx=(u-.5)*w,dy=(.5-v)*h
    return [x+dx,y+dy,z+t+dx*slant-dy*.135+dx*dx*bend]
  }
  for(let i=0;i<count;i++){
    const a=i/count,b=(i+1)/count
    m.quad(p(a,0),p(b,0),p(b,1),p(a,1),white,mat,uv(b),.5+sy*.5,uv(a),.5-sy*.5)
    for(const v of [0,1]){
      const k=v?1:-1,edge=v+k*.006/h
      m.quad(p(a,v),p(a,edge),p(b,edge),p(b,v),frame)
      m.quad(p(a,edge),p(a,edge,-.017),p(b,edge,-.017),p(b,edge),dark)
      if(!v)m.beam(p(a,edge),p(b,edge),.0012,'#81888b',6)
    }
  }
  for(const u of [0,1]){
    const end=u+(u?1:-1)*.006/w
    m.quad(p(u,0),p(u,1),p(end,1),p(end,0),frame)
    m.quad(p(end,0),p(end,1),p(end,1,-.017),p(end,0,-.017),shell)
  }
}
const white='#ffffff'
export function ring(m,x,y,z,r,inner,outer,mat,segments=36,stretch=1){
  const f=(angle,sheet,depth)=>[x+Math.sin(angle)*sheet*stretch,y+Math.cos(angle)*sheet,z+depth]
  for(let i=0;i<segments;i++){
    const a=i*tau/segments,b=(i+1)*tau/segments
    if(inner===0)m.tri(f(a,r,-.004),f(b,r,-.004),[x,y,z],outer,mat)
    else m.quad(f(a,r,-.004),f(b,r,-.004),f(b,inner,0),f(a,inner,0),outer,mat)
  }
}
function knob(m,x,y,z,r,col=dark){
  ring(m,x,y,z,r,r*.81,trim,6,20)
  ring(m,x,y,z+.001,r*.83,0,col,0,18)
  m.box(x,y+r*.63,z+.003,.0013,r*.32,.002,silver,5)
}
export function nozzle(m,x,y,z,w,h,style,metal=trim){
  if(style==='port'){
    const r=Math.min(w,h)*.51
    ring(m,x,y,z+.004,r,r*.89,metal,6)
    ring(m,x,y,z+.001,r*.89,r*.80,shell,6)
    ring(m,x,y,z-.003,r*.82,0,dark,0)
    for(let i=-2;i<=2;i++)m.box(x,y+i*r*.26,z,r*(1.57-i*i*.057),.003,.004,'#4c5053')
    m.box(x,y,z+.003,r*.58,.007,.004,metal,6)
    return
  }
  const hex=style==='hex',slats=style==='stack'?5:style==='blade'?2:3
  const cut=hex?h*.33:Math.min(h*.2,.008)
  plate(m,x,y,z,w,h,.02,cut,metal,metal,6)
  plate(m,x,y,z+.002,w-.007,h-.006,.003,cut,dark,dark)
  for(let i=0;i<slats;i++){
    const len=(i===slats-1||i===0)&&hex?w-cut*1.6:w-.016
    m.box(x,y+(i-(slats-1)*.5)*h/(slats+1),z+.003,len,.002,.003,'#4e5356')
  }
  m.box(x+w*.077,y,z+.005,Math.min(.042,w*.28),.007,.005,metal,6)
}
export function consoleBank(m,x,y,z,w,d){
  const c=d.accent,edge=d.inlay==='gold'?'#cbae7f':'#9e9f9e'
  plate(m,x,y,z,w,.060,.022,.014,'#484d4c','#1f2429')
  for(const side of [-1,1])knob(m,x+side*(w*.5-.031),y,z+.007,.023)
  for(let j=-2;j<=2;j++){
    const px=x+j*(w-.13)*.21
    m.box(px,y-.005,z+.005,(w-.13)*.18,.018,.011,'#43474a')
    m.box(px,y-.014,z+.012,(w-.13)*.18,.002,.003,edge,6)
    if(j!==0)m.box(px,y+.004,z+.011,.009,.002,.001,j===1?c:silver,5)
  }
  for(const [u,v,s,t] of [[-.006,-.004,0,.006],[0,.006,.006,-.004],[.006,-.004,-.006,-.004]])
    m.beam([x+u,y+v,z+.013],[x+s,y+t,z+.013],.0012,'#ff473e',50)
}
// Inlaid metal follows two overlapping mountain ridges. Keep the warm
// veneer between them visible and leave the left end for the clock.
export function ridgeInlay(m,z){
  const ridges=[
    [0,3,2,7,5,12,15,11,12,9,7,4,3,6,7,4,0],
    [0,2,5,3,1,3,5,4,7,10,9,11,14,10,8,3,2]
  ]
  for(const [j,heights] of ridges.entries()){
    const point=(i,k)=>[.67+i*.026,-.347+heights[i]*.004-j*.019+k,z+j*.001]
    for(let i=1;i<heights.length;i++){
      m.quad(point(i-1,0),point(i,0),point(i,.0023),point(i-1,.0023),j?'#c2b69d':'#e4bc76',6)
      m.quad(point(i-1,-.0048),point(i,-.0048),point(i,-.004),point(i-1,-.004),'#a7814f',6)
    }
  }
  ring(m,.928,-.290,z,.014,.011,'#ecc783',6,24)
}

export function clock(m,x,y,z,r){
  ring(m,x,y,z,r,r*.83,silver,6,32)
  // The hands are evaluated against the in-game time on this porcelain face.
  for(let i=0;i<36;i++){
    for(const a of [null,i*tau/36,(i+1)*tau/36]){
      const u=a==null?0:Math.sin(a),v=a==null?0:Math.cos(a)
      m.push([x+r*u*.84,y+r*v*.84,z],(58<<24)|0x007f0000,0xede7d4,u,v)
    }
  }
  for(let j=0;j<12;j++){
    const a=j*tau/12
    m.beam([x+Math.sin(a)*r*.66,y+Math.cos(a)*r*.66,z+.003],
      [x+Math.sin(a)*r*.78,y+Math.cos(a)*r*.78,z+.003],.00066,dark)
  }
}
