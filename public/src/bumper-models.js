// The tyre is also the collision envelope. The body fits inside that circle.
import {TAU} from './math.js'
import {tint} from './mesh.js'
import {steeringHub} from './people.js'

export const bumperColors=['#ed614d','#31bcae','#ffbc40','#657ae7','#e879ad',
  '#92c84c','#55aede','#ab7bdc','#f19043','#4d8696']
export const bumperSeat=[0,.54,.26]
const rubber='#283039',tread='#404855',vinyl='#253848',cream='#ffedc4',alloy='#bac8cd'
const at=(angle,r,y)=>[Math.sin(angle)*r,y,Math.cos(angle)*r]
function tyre(m){
  const bands=[[.06,.87,rubber],[.09,.98,rubber],[.145,1.036,tread],
    [.21,1.06,rubber],[.265,1.052,tread],[.33,1.017,rubber],[.366,.95,tread],[.37,.82,rubber]]
  for(let i=0;i<32;i++){
    const a=i*TAU/32,b=(i+1)*TAU/32
    for(let j=1;j<bands.length;j++){
      const [y,r]=bands[j-1],[top,outer,color]=bands[j]
      m.quad(at(a,r,y),at(b,r,y),at(b,outer,top),at(a,outer,top),color)
    }
    const edge=(f,y,r)=>at(a+(b-a)*f,r+.002,y)
    m.quad(edge(.12,.15,1.039),edge(.22,.15,1.039),edge(.53,.21,1.058),edge(.44,.21,1.058),'#515965')
  }
}

// Cross-sections follow the outside shoulder and open into a continuous seat well.
const shell=[
  [-.965,.08,.43,.46,0],[-.91,.30,.48,.54,0],[-.78,.53,.55,.62,0],
  [-.55,.685,.57,.655,0],[-.37,.735,.56,.66,.315],[-.18,.75,.55,.65,.425],
  [.12,.745,.55,.66,.436],[.37,.69,.57,.68,.425],[.56,.61,.61,.73,.373],
  [.70,.493,.615,.73,0],[.83,.30,.57,.67,0],[.90,.08,.49,.55,0]]
function body(m,color){
  const point=(section,side,k)=>{
    const [z,w,outer,top,gap]=section
    const outline=[[w*.91,.33],[w,.4],[w,outer],[w*.82,top],[gap,top+.008],[gap,.398]]
    return [side*outline[k][0],outline[k][1],z]
  }
  const palette=[tint(color,.66),color,color,tint(color,1.06),vinyl]
  for(let i=1;i<shell.length;i++){
    const a=shell[i-1],b=shell[i]
    for(const side of [-1,1])for(let k=0;k<5;k++){
      if(k===4&&!a[4]&&!b[4])continue
      const points=[point(a,side,k),point(b,side,k),point(b,side,k+1),point(a,side,k+1)]
      if(side===1)points.reverse()
      m.quad(points[0],points[1],points[2],points[3],palette[k],k===4?0:1)
    }
  }
  for(const end of [shell[0],shell.at(-1)]){
    const left=point(end,-1,0),right=point(end,1,0),topLeft=point(end,-1,3),topRight=point(end,1,3)
    if(end[0]<0)m.quad(right,left,topLeft,topRight,color,1)
    else m.quad(left,right,topRight,topLeft,color,1)
  }
  m.box(0,.382,.08,.89,.047,1.23,'#405463')
  for(const s of [-1,1]){
    const stripe=[[0,.673,-.545],[s*.30,.64,-.755],[s*.035,.647,-.737]]
    if(s<0)stripe.reverse()
    m.tri(stripe[0],stripe[1],stripe[2],cream)
    m.beam([s*.23,.522,-.873],[s*.467,.567,-.752],.022,alloy,6)
    m.beam([s*.24,.526,-.883],[s*.471,.571,-.760],.013,'#ffeba3',5)
    m.beam([s*.37,.482,-.834],[s*.66,.51,-.542],.014,cream)
    m.beam([s*.746,.501,-.18],[s*.742,.505,.15],.01,cream)
    m.beam([s*.457,.58,.722],[s*.29,.56,.83],.025,rubber)
    m.beam([s*.447,.583,.731],[s*.29,.563,.838],.014,'#ff785c',5)
  }
  const side=.27
  m.beam([side,.645,.777],[side+.018,1.59,.808],.013,alloy,6)
  m.beam([side+.018,1.59,.808],[side+.02,1.77,.818],.021,cream,5)
  const flag=[[side+.018,1.58,.81],[side+.02,1.74,.82],[side+.27,1.65,.845]]
  m.tri(flag[0],flag[1],flag[2],color);m.tri(flag[2],flag[1],flag[0],color)
}
export function bumperCar(m,slot){
  const color=bumperColors[slot]
  tyre(m);body(m,color)
  const [x,y,z]=bumperSeat
  m.box(x,y-.087,z-.068,.59,.135,.51,vinyl)
  m.box(x,y+.099,z+.185,.595,.370,.10,vinyl)
  m.box(x,y+.27,z+.209,.51,.073,.099,'#425767')
  for(const side of [-1,1]){
    m.beam([side*.293,y-.04,z-.25],[side*.294,y+.02,z+.19],.047,'#4c5c66')
    m.beam([side*.255,y+.265,z+.148],[side*.267,y-.026,z+.114],.012,cream)
  }
  for(let i=-2;i<=2;i++)m.box(i*.071,y+.098,z+.125,.008,.235,.014,'#3a4d59')
  const hub=[x+steeringHub[0],y+steeringHub[1],z+steeringHub[2]]
  const rim=a=>[hub[0]+Math.cos(a)*.135,hub[1]+Math.sin(a)*.135,hub[2]-Math.sin(a)*.035]
  m.beam(hub,[0,.56,-.35],.042,alloy,6)
  for(let i=0;i<20;i++)m.beam(rim(i*TAU/20),rim((i+1)*TAU/20),.015,rubber)
  for(const a of [0,Math.PI,1.5*Math.PI])m.beam(hub,rim(a),.013,alloy,6)
  m.box(hub[0],hub[1],hub[2]+.012,.077,.060,.035,color,1)
  m.box(0,.657,-.354,.51,.065,.053,vinyl)
  for(let i=0;i<4;i++)m.box(-.16+i*.043,.66,-.325,.027,.014,.006,i%2?cream:color,3)
  m.box(.13,.66,-.325,.089,.016,.006,'#62d9bd',3)
  const numerals=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
  const segments={a:[0,.042],b:[.027,.021],c:[.027,-.021],d:[0,-.042],
    e:[-.027,-.021],f:[-.027,.021],g:[0,0]}
  m.box(0,.5,.9,.207,.131,.035,vinyl)
  const number=String(slot+1).padStart(2,'0')
  for(let i=0;i<2;i++)for(const segment of numerals[Number(number[i])]){
    const [sx,sy]=segments[segment],horizontal='adg'.includes(segment)
    m.box((i-.5)*.079+sx,.50+sy,.921,horizontal?.048:.009,horizontal?.009:.036,.004,cream,3)
  }
}
// The pulse expands beyond the tyre when two cars bounce apart.
export function bumperPulse(m){
  for(let i=0;i<18;i++){
    const a=i*TAU/18,b=a+TAU*.038
    m.quad(at(a,1.09,.025),at(b,1.09,.025),at(b,1.02,.025),at(a,1.02,.025),
      i%3?'#ffd17e':'#fff2b4',5)
    if(i%3===0){
      const mid=(a+b)/2
      m.tri(at(mid-.031,1.08,.027),at(mid,1.21,.027),at(mid+.031,1.08,.027),'#ffe8a2',5)
      // The floor ring passes below the bonnet in the driver's view.
      m.tri(at(mid-.02,1.01,.32),at(mid+.035,1.01,.33),at(mid+.045,1.13,.61),'#ffd58e',5)
      m.tri(at(mid+.08,1.16,.65),at(mid+.10,1.16,.65),at(mid+.12,1.22,.77),'#fff3b3',5)
    }
  }
}
