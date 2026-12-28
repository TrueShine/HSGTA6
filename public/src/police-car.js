// Original Hwasun patrol livery. The sedan keeps its shared wheel and plate mounts.
import {buildCar} from './vehicles.js'

const blue='#185695',white='#ffffff',gold='#e7b142',rubber='#293139'
const pale='#b6d0d6',red='#ec423f',cobalt='#315de8'

function lightbar(m){
  for(const side of [-1,1])m.box(side*.43,1.519,-.07,.09,.10,.22,rubber)
  const ring=(y,w,d)=>{
    const z=-.07,r=.076
    return [[-w+r,-d],[w-r,-d],[w,-d+r],[w,d-r],[w-r,d],[-w+r,d],[-w,d-r],[-w,-d+r]]
      .map(([x,v])=>[x,y,z+v])
  }
  const base=ring(1.554,.607,.147),rim=ring(1.583,.628,.16),top=ring(1.672,.604,.142)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    m.quad(base[j],base[i],rim[i],rim[j],rubber)
    m.quad(rim[j],rim[i],top[i],top[j],pale,6)
    if(i>0&&i<7)m.tri(top[0],top[j],top[i],'#c4d0d2',6)
  }
  for(const side of [-1,1]){
    const col=side<0?red:cobalt,mat=side<0?36:37
    for(const face of [-1,1])for(let i=0;i<4;i++){
      const x=side*(.154+i*.103),z=-.07+face*.16
      m.box(x,1.625,z,.086,.070,.024,col,mat)
    }
    m.box(side*.619,1.625,-.07,.021,.068,.12,col,mat)
    for(let i=0;i<3;i++)m.box(side*(.20+i*.14),1.673,-.07,.103,.012,.198,col,mat)
    // Shrouded rear-deck flashers, against the lower rear windscreen.
    m.box(side*.389,1.074,1.268,.24,.080,.068,rubber)
    m.box(side*.389,1.080,1.305,.205,.046,.013,col,mat)
  }
  m.box(0,1.472,.663,.073,.05,.092,rubber)
  m.beam([0,1.49,.67],[0,1.83,.78],.009,rubber)
}

export function buildPoliceCar(m,sign){
  const first=m.count
  buildCar(m,'#f1f3ef','sedan')
  // Locate the painted side at each decal vertex on the authored shell. This
  // keeps stripes on the shoulder across the wheel arches and tapered quarters.
  const shell=[]
  for(let i=first*6;i<m.count*6;i+=18){
    const a=[m.f[i],m.f[i+1],m.f[i+2]],b=[m.f[i+6],m.f[i+7],m.f[i+8]],c=[m.f[i+12],m.f[i+13],m.f[i+14]]
    if(Math.min(a[0],b[0],c[0])<.64||Math.max(a[1],b[1],c[1])>1.02)continue
    const det=(b[1]-a[1])*(c[2]-a[2])-(c[1]-a[1])*(b[2]-a[2])
    if(Math.abs(det)>.000001)shell.push({a,b,c,det})
  }
  const at=(side,z,y,offset=.007)=>{
    let x=.63
    for(const {a,b,c,det} of shell){
      const h=y-a[1],d=z-a[2]
      const u=(h*(c[2]-a[2])-d*(c[1]-a[1]))/det
      const v=(d*(b[1]-a[1])-h*(b[2]-a[2]))/det
      if(u>=-.0001&&v>=-.0001&&u+v<=1.0001)x=Math.max(x,a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]))
    }
    return [side*(x+offset),y,z]
  }
  const bands=[[-1.95,.699,.738],[-1.6,.703,.776],[-1.39,.732,.796],[-1.05,.638,.806],
    [-.82,.513,.809],[-.44,.488,.813],[0,.481,.830],[.48,.513,.842],[.83,.547,.860],
    [1.06,.663,.878],[1.37,.746,.894],[1.60,.728,.900],[1.88,.775,.869],[2.02,.800,.848]]
  for(const side of [-1,1]){
    const strip=(a,b,c,d,col)=>side<0?m.quad(a,b,c,d,col,1):m.quad(b,a,d,c,col,1)
    for(let i=1;i<bands.length;i++){
      const [z,l,h]=bands[i-1],[zz,ll,hh]=bands[i]
      strip(at(side,z,l),at(side,zz,ll),at(side,zz,hh),at(side,z,h),blue)
      strip(at(side,z,h),at(side,zz,hh),at(side,zz,hh+.021),at(side,z,h+.021),gold)
    }
    const label=(text,center,width,lo,hi)=>{
      const a=center+side*width/2,b=center-side*width/2
      sign(at(side,a,lo,.018),at(side,b,lo,.018),at(side,b,hi,.018),at(side,a,hi,.018),text,blue,white,true)
    }
    label('경찰',-.40,.57,.562,.766)
    label('POLICE',.42,.63,.595,.751)
  }
  // A shallow hood panel faces approaching traffic, above the rolled bonnet.
  const hood=(x,z,h=.891+(z+1.72)*.077)=>[x,h,z]
  sign(hood(.29,-1.955),hood(-.29,-1.955),hood(-.29,-1.675),hood(.29,-1.675),'경 찰','#f1f3ef',blue,true)
  for(const s of [-1,1]){
    const stripe=(x,w,paint)=>{
      const a=hood(s*x,-2.12,.864),b=hood(s*(x+w),-2.12,.864)
      const c=hood(s*(x+w+.118),-1.36,.918),d=hood(s*(x+.118),-1.36,.918)
      if(s<0)m.quad(a,b,c,d,paint,1)
      else m.quad(b,a,d,c,paint,1)
    }
    stripe(.318,.137,blue);stripe(.471,.025,gold)
    // Recessed grille warning lamps, wired to opposite flash phases.
    m.box(.34*s,.455,-2.362,.125,.036,.025,s<0?red:cobalt,s<0?36:37)
  }
  // The tail markings sit above the registration recess and between the lamp clusters.
  m.box(0,.74,2.351,.98,.109,.018,blue,1)
  m.box(0,.804,2.35,.98,.012,.018,gold,1)
  const p=(x,h)=>[x,h,2.364]
  sign(p(-.14,.695),p(.14,.695),p(.14,.784),p(-.14,.784),'112',blue,white,true)
  // A small fleet marking is visible from the elevated chase camera.
  const roof=(x,z)=>[x,1.535,z]
  sign(roof(-.15,.42),roof(.15,.42),roof(.15,.23),roof(-.15,.23),'07','#f1f3ef','#334552',true)
  lightbar(m)
}
