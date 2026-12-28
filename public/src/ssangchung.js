// Surveyed footprints on opposite sides of Ssangchung-ro at Hanyang Leeps.
import {roof} from './architecture.js'
import {clamp} from './math.js'

const row={
  address:'쌍충로 13-8',floors:1,height:4.5,wall:'#c6c0b6',
  units:[
    {name:'빛고을닭강정',end:.29,fascia:'#722f28',ink:'#fff2d9'},
    {name:'바다야',end:.60,fascia:'#304858',ink:'#faf5e9'},
    {name:'CU',end:1,fascia:'#f6f5ed',ink:'#643780',stripe:'#9ac446'}
  ]
}
const corner={
  address:'쌍충로 12-1',floors:2,height:7.8,wall:'#d1c8b9',
  units:[
    {name:'처갓집양념치킨',end:.48,fascia:'#a94439',ink:'#fff6df'},
    {name:'GS25',end:1,fascia:'#f5f6ef',ink:'#236a98',stripe:'#4fbfba'}
  ]
}

export function ssangchungProfile(b){
  const site=b.i===865?row:b.i===859?corner:null
  // World construction assigns building-register details after the footprint.
  return site&&(!b.address||b.address===site.address)?site:null
}

function storefront(mesh,sign,f,unit,l,r){
  const {p,block,panel}=f,mid=(l+r)/2,span=r-l
  const trim=unit.stripe?'#d5dbd7':'#434641',sill='#938e83'
  const door=l+Math.min(1.55,span*.20),doorWidth=1.06,doorR=door+doorWidth/2
  // The door is stepped back behind two narrow masonry returns and the display glass.
  block(mid,.17,.17,span-.04,.32,.34,sill)
  panel(l+.10,door-doorWidth/2,.30,2.89,.34,'#809aa0',2)
  panel(doorR,r-.10,.30,2.89,.34,'#809aa0',2)
  block(door,1.36,.15,doorWidth+.16,2.58,.15,'#383e40')
  panel(door-doorWidth/2,doorR,.14,2.61,.244,'#607d82',2)
  block(doorR-.14,1.18,.30,.045,.42,.08,'#cbd1cb',6)
  for(const x of [l+.06,door-doorWidth/2-.06,doorR+.06,r-.06]){
    block(x,1.53,.25,.12,2.83,.49,trim)
  }
  panel(l+.1,r-.1,2.56,2.62,.351,trim)
  const displayL=doorR+.13,displayR=r-.15,count=Math.max(2,Math.round((displayR-displayL)/1.65))
  for(let i=1;i<count;i++){
    const x=displayL+i*(displayR-displayL)/count
    panel(x-.027,x+.027,.30,2.85,.354,trim)
  }
  if(unit.stripe){
    for(const y of [.92,1.025])panel(l+.13,r-.13,y,y+.041,.366,unit.stripe)
    // Low goods shelving visible through the right-hand display panes.
    for(let k=0;k<2;k++){
      const y=.46+k*.25
      panel(displayL+.1,displayR-.08,y,y+.035,.36,'#d6cbb4')
      for(let j=0;j<5;j++){
        const x=displayL+.16+j*(displayR-displayL-.24)/5
        panel(x,x+.15,y+.038,y+.168,.362,['#bba463','#8caaa3','#aa7765'][(j+k)%3])
      }
    }
  }else{
    panel(displayL,displayR,.72,.91,.36,'#b59a76')
    const x=displayR-.61
    panel(x,displayR-.18,1.16,1.75,.36,'#ebe0c4')
    panel(x+.035,displayR-.21,1.58,1.70,.37,unit.fascia)
  }
  block(mid,3.22,.27,span-.055,.90,.55,unit.fascia)
  block(mid,2.78,.42,span-.055,.085,.83,'#696c66',6)
  if(unit.stripe)panel(l+.025,r-.025,2.80,2.93,.55,unit.stripe)
  const hw=Math.min(span*.44,unit.name.length*.37+.18),v=.56
  sign(p(mid-hw,2.96,v),p(mid+hw,2.96,v),p(mid+hw,3.57,v),p(mid-hw,3.57,v),
    unit.name,unit.fascia,unit.ink,true)
}

export function buildSsangchung(mesh,world,b,sign,detail=true){
  const site=ssangchungProfile(b)
  if(!site)return false
  const {height:H,wall}=site,ring=b.ring,top=b.y+H,points=[]
  const relief=clamp(((b.clearance??.8)-.08)/.88,.02,1)
  for(let i=0;i<ring.length;i+=2){
    const j=(i+2)%ring.length,x0=ring[i],x1=ring[j],z0=ring[i+1],z1=ring[j+1]
    const w=Math.hypot(x1-x0,z1-z0),rx=(x0-x1)/w,rz=(z0-z1)/w,nx=-rz,nz=rx
    const x=(x1+x0)/2,z=(z1+z0)/2,e=w/2
    const p=(u,h,v)=>[x+rx*u+nx*v*relief,b.y+h,z+rz*u+nz*v*relief]
    const panel=(l,r,low,high,v,col,mat=0)=>mesh.quad(p(l,low,v),p(r,low,v),p(r,high,v),p(l,high,v),col,mat)
    const block=(u,h,v,width,t,d,col,mat=0)=>mesh.obox(...p(u,h,v),width,t,d*relief,rx,rz,col,mat)
    // The long south face of 13-8 and the long north face of 12-1 overlook the same road.
    const front=w>16&&(site===row?nz>.94:nz<-.94)
    const floor=Math.min(world.height(x0,z0),world.height(x1,z1),b.y)-.55
    panel(-e,e,floor-b.y,.015,0,'#8e8a80')
    mesh.quad(p(-e,0,0),p(e,0,0),p(e,H,0),p(-e,H,0),wall,detail&&front?0:13,
      Math.max(1,Math.round(w/3.7)),site.floors)
    points.push([x0,top,z0])
    if(!detail)continue
    block(0,H-.065,0,w,.13,.16,'#737a77')
    if(!front)continue
    const frame={p,block,panel}
    let start=-e+.07
    for(const unit of site.units){
      const end=-e+.07+(w-.14)*unit.end
      storefront(mesh,sign,frame,unit,start,end)
      start=end
    }
    if(site.floors===2){
      block(0,4.10,.16,w,.20,.38,'#978f83')
      for(let k=0;k<5;k++){
        const a=-e+(k+.14)*w/5,c=-e+(k+.86)*w/5
        panel(a-.07,c+.07,4.69,6.91,.02,'#4f514d')
        panel(a,c,4.76,6.84,.034,'#778d92',2)
        panel((a+c)/2-.034,(a+c)/2+.034,4.76,6.84,.07,'#d2d3ca')
        panel(a,c,6.27,6.34,.073,'#c2c5bc')
        block((a+c)/2,4.68,.11,c-a+.19,.10,.28,'#a29b90')
      }
    }
  }
  roof(mesh,points,site===row?'#738886':'#828f89')
  return true
}
