import {nearCourse,coursePoint,skidpad,practicePillars} from './practice.js'

const charcoal='#242e37',silver='#b6c1c3',white='#f1f1e7',red='#cc3230',orange='#f66229'
function gate(m,w,sign,detail){
  const x=-71,z=947,y=w.height(x,z)
  for(const [a,b] of practicePillars){
    const ground=w.height(a,b)
    m.box(a,ground+.4,b,.84,1.1,.84,charcoal)
    for(const side of [-1,1]){
      m.box(a+side*.29,y+3.35,b,.17,6.5,.36,silver,6)
      if(detail)for(let i=0;i<7;i++){
        const u=i%2?.29:-.29
        m.beam([a+u,y+.83+i*.66,b],[a-u,y+1.49+i*.66,b],.056,silver,6)
      }
    }
    m.box(a,y+1.65,b,.78,1.88,.78,red)
    for(let k=0;k<3;k++)m.box(a,y+1.09+k*.38,b,.8,.17,.8,white)
  }
  m.box(x,y+6.12,z,.91,1.45,17.92,charcoal)
  m.box(x,y+6.92,z,1.01,.16,17.98,red)
  m.box(x,y+5.37,z,.97,.087,17.98,silver,6)
  for(const side of [-1,1]){
    const a=x+side*.468
    const p=(d,h)=>[a,y+h,z-d*side]
    sign(p(-3.35,5.47),p(3.35,5.47),p(3.35,6.78),p(-3.35,6.78),'화순 드라이브',charcoal,white)
    for(const f of [-1,1]){
      const k=5.05*f
      sign(p(k-1.5,5.72),p(k+1.5,5.72),p(k+1.5,6.53),p(k-1.5,6.53),'CIRCUIT',charcoal,'#fdc76b')
      for(let i=0;i<6;i++)for(let j=0;j<4;j++)if((i+j)%2===0)
        m.box(a,y+5.63+j*.325,z+f*(6.96+i*.325),.013,.33,.33,white)
    }
  }
  if(!detail)return
  for(let i=-2;i<=2;i++){
    const b=z+i*.58
    m.box(x,y+4.95,b,.64,.82,.5,charcoal)
    for(const h of [4.77,5.11])m.box(x-.327,y+h,b,.059,.25,.25,h>5?'#632222':'#44e688',h>5?0:3)
  }
}
function cone(m,x,y,z){
  m.box(x,y+.035,z,.42,.085,.42,'#2c3031')
  const point=(i,r,h)=>[x+r*Math.cos(i*Math.PI/3),y+h,z+r*Math.sin(i*Math.PI/3)]
  for(let j=0;j<6;j++){
    for(const [a,b,ra,rb,c] of [[.07,.31,.165,.096,orange],[.31,.43,.096,.069,white],[.43,.58,.069,.026,orange]])
      m.quad(point(j+1,ra,a),point(j,ra,a),point(j,rb,b),point(j+1,rb,b),c)
  }
}
function panel(m,w,sign,x,z,rx,rz,text,bg,width=4.4){
  const y=w.height(x,z)
  for(const k of [-.37,.37])m.box(x+k*width*rx,y+.91,z+k*width*rz,.095,2.24,.095,silver,6)
  m.obox(x,y+1.74,z,width+.14,1.17,.143,rx,rz,white)
  const p=(offset,h)=>[x+offset*rx-.12*rz,y+h,z+offset*rz+.12*rx]
  sign(p(-width/2,1.21),p(width/2,1.21),p(width/2,2.27),p(-width/2,2.27),text,bg,white)
}
export function buildPractice(m,w,sign,box,detail){
  const {x0,x1,z0,z1}=box
  if(!nearCourse((x0+x1)/2,(z0+z1)/2,(x1-x0)/2))return
  const inside=(x,z)=>x>=x0&&x<x1&&z>=z0&&z<z1
  if(inside(-71,947))gate(m,w,sign,detail)
  for(const p of w.practiceWalls)if(inside(p.x,p.z)){
    const y=w.height(p.x,p.z),color=p.red?red:white
    m.obox(p.x,y+.25,p.z,p.length+.045,.73,.69,p.dx,p.dz,color)
    if(detail)m.obox(p.x,y+.73,p.z,p.length+.025,.24,.4,p.dx,p.dz,color)
  }
  if(!detail)return
  for(const [x,z,rx,rz,label,color] of [
    [-8,785,-1,0,'운전연습장 →',charcoal],[-112,800,0,-1,'강변 서킷 ↰',charcoal],
    [-120,956,-1,0,'← 강변 서킷',charcoal],[-174,1057,0,-1,'드리프트 ↗',charcoal],
    [-250,1034,-1,0,'원형 연습장',charcoal],[-153,934,0,1,'↰ 연결교',charcoal],
    [-57,818,1,0,'굴절 연습',charcoal]
  ])if(inside(x,z))panel(m,w,sign,x,z,rx,rz,label,color)
  // Freestanding markers, with space to follow either side of the slalom.
  for(let i=0;i<5;i++){
    const x=-47-i*10,z=825+(i%2?-.82:.82)
    if(inside(x,z))cone(m,x,w.height(x,z),z)
  }
  for(let i=0;i<24;i++){
    const t=Math.PI*i/12
    if(Math.abs(t-Math.PI/2)<.16)continue
    const x=skidpad.x+(skidpad.radius+.78)*Math.cos(t),z=skidpad.z+(skidpad.radius+.78)*Math.sin(t)
    if(inside(x,z))cone(m,x,w.height(x,z),z)
  }
  for(const d of [24,48,72,96,120,144,288,312,336,360,480,504,528,576,600,624,840,864,888,1008,1032,1056,1080,1104,1128]){
    const p=coursePoint(d,-9.35)
    if(!inside(p.x,p.z))continue
    const clear=w.nearest(p.x,p.z,6)
    if(clear&&clear.d<clear.s.width/2+2.2)continue
    cone(m,p.x,w.height(p.x,p.z),p.z)
  }
  for(const [d,side] of [[185,-1],[208,-1],[234,-1],[329,1],[354,1],[735,-1],[768,-1],[935,-1],[958,-1],[1053,-1],[1116,1]]){
    const p=coursePoint(d,side*11.2)
    if(inside(p.x,p.z)&&!w.nearest(p.x,p.z,4.2))
      panel(m,w,sign,p.x,p.z,-p.dz,p.dx,side<0?'❯  ❯  ❯':'❮  ❮  ❮',red,3.75)
  }
}
