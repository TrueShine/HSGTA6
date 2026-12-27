// A span is selected only when a mapped grade-separated road actually crosses
// another carriageway or a surface railway. River-only bridges keep their old surface.
const RISE=8.2,RUN=124,STEP=7,CELL=64
const hwabo=index=>index===427||index===428
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a))
const key=(x,z)=>Math.floor(x/CELL)*32768+Math.floor(z/CELL)
function crosses(a,b){
  if(a.index===b.index||b.kind===0||b.tunnel)return false
  const k=a.dx*b.dz-a.dz*b.dx
  if(Math.abs(k)<.045)return false
  const x=b.ax-a.ax,z=b.az-a.az,t=(x*b.dz-z*b.dx)/k,u=(x*a.dz-z*a.dx)/k
  if(t<-.025||t>a.d+.025||u<-.025||u>b.d+.025)return false
  return !(a.a===b.a||a.a===b.b||a.b===b.a||a.b===b.b)
}
function eased(d){const t=clamp(1-d/RUN,0,1);return RISE*t*t*(3-2*t)}
function cellPut(map,obj,x0,z0,x1,z1){
  for(let x=Math.floor(x0/CELL);x<=Math.floor(x1/CELL);x++)for(let z=Math.floor(z0/CELL);z<=Math.floor(z1/CELL);z++){
    const k=x*32768+z
    if(!map.has(k))map.set(k,[])
    map.get(k).push(obj)
  }
}
export class Viaducts {
  constructor(world){
    this.world=world;this.ids=new Set();this.cells=new Map();this.spans=[];this.piers=[];this.footings=new Map()
    const byRoad=new Map(),ramps=new Map()
    for(const s of world.segments){
      if(!s.bridge||s.kind<4)continue
      if(!byRoad.has(s.index))byRoad.set(s.index,[])
      byRoad.get(s.index).push(s)
      if(this.ids.has(s.index))continue
      const x=(s.ax+s.bx)/2,z=(s.az+s.bz)/2,r=s.d/2+4
      if(world.roads.near(x,z,r).some(b=>crosses(s,b))||world.tracks.near(x,z,r).some(b=>crosses(s,b)))this.ids.add(s.index)
    }
    // A mapped bridge can split at a ramp, without each piece crossing another road.
    for(const id of this.ids)for(const s of byRoad.get(id)){
      for(const n of [s.a,s.b])for(const t of n.all){
        if(t.bridge&&byRoad.has(t.index)&&t.name===s.name&&Math.abs(s.dx*t.dx+s.dz*t.dz)>.72)this.ids.add(t.index)
      }
    }
    for(const id of this.ids){
      const parts=byRoad.get(id)
      for(const [s,n] of [[parts[0],parts[0].a],[parts.at(-1),parts.at(-1).b]]){
        if(n.all.some(t=>t!==s&&this.ids.has(t.index)))continue
        this.approach(ramps,s,n)
      }
    }
    const built=new Map()
    for(const s of world.segments){
      const bridge=this.ids.has(s.index),waves=ramps.get(s)
      if(!bridge&&!waves)continue
      const heightAt=t=>bridge?RISE:Math.max(...waves.map(([d,sign])=>eased(d+(sign>0?t:s.d-t))))
      const knots=new Set([0,s.d])
      for(let i=1,n=Math.ceil(s.d/STEP);i<n;i++)knots.add(s.d*i/n)
      for(const [d,sign] of waves||[])knots.add(clamp(sign>0?RUN-d:s.d-RUN+d,0,s.d))
      const distances=[...knots].sort((a,b)=>a-b)
      for(let i=1;i<distances.length;i++){
        const lo=distances[i-1],hi=distances[i],ha=heightAt(lo),hb=heightAt(hi)
        if(hi-lo<.01||Math.max(ha,hb)<.002)continue
        const ax=s.ax+lo*s.dx,az=s.az+lo*s.dz,bx=s.ax+hi*s.dx,bz=s.az+hi*s.dz
        const span={s,ax,az,bx,bz,dx:s.dx,dz:s.dz,d:hi-lo,ha,hb,half:s.width/2,along:s.start+lo,
          ya:world.height(ax,az)+ha,yb:world.height(bx,bz)+hb,
          na:[-s.dz,s.dx],nb:[-s.dz,s.dx],bridge}
        this.spans.push(span);const pad=span.half+2
        cellPut(this.cells,span,Math.min(ax,bx)-pad,Math.min(az,bz)-pad,Math.max(ax,bx)+pad,Math.max(az,bz)+pad)
        if(!built.has(s))built.set(s,[])
        built.get(s).push(span)
      }
    }
    // Matching mitres keep the top surface watertight at surveyed polyline bends.
    for(const [s,spans] of built)for(const [n,c,atStart] of [[s.a,spans[0],true],[s.b,spans.at(-1),false]]){
      const near=n.all.filter(t=>t!==s&&built.has(t)).sort((a,b)=>Math.abs(s.dx*b.dx+s.dz*b.dz)-Math.abs(s.dx*a.dx+s.dz*a.dz))[0]
      if(!near)continue
      const dot=s.dx*near.dx+s.dz*near.dz,sign=Math.sign(dot)
      if(Math.abs(dot)<.65)continue
      c[atStart?'na':'nb']=[(-s.dz-near.dz*sign)/(1+Math.abs(dot)),(s.dx+near.dx*sign)/(1+Math.abs(dot))]
    }
    // At abutments the road crown blends into the actual ground across the full width.
    for(const s of this.spans){
      function tilt(x,z,n,h){
        const w=s.half
        return (world.height(x+n[0]*w,z+n[1]*w)-world.height(x-n[0]*w,z-n[1]*w))/(2*w)*clamp(1-h/3,0,1)
      }
      s.ta=tilt(s.ax,s.az,s.na,s.ha);s.tb=tilt(s.bx,s.bz,s.nb,s.hb)
    }
    for(const id of this.ids){
      const parts=byRoad.get(id),len=parts.at(-1).start+parts.at(-1).d
      const n=Math.max(1,Math.round(len/30))
      for(let i=0;i<n;i++){
        const nominal=len*(i+.5)/n
        for(const off of [0,-4,4,-8,8,-12,12]){
          const t=nominal+off
          if(t<5||t>len-5)continue
          const s=parts.find(s=>t>=s.start&&t<=s.start+s.d)
          if(!s)continue
          const x=s.ax+(t-s.start)*s.dx,z=s.az+(t-s.start)*s.dz
          const spacing=hwabo(s.index)?s.width*.235:0
          const clear=({x,z})=>{
            if(world.roads.at(x,z).some(b=>{
              if(b.kind<1||this.ids.has(b.index))return false
              const t=clamp((x-b.ax)*b.dx+(z-b.az)*b.dz,0,b.d)
              return Math.hypot(x-b.ax-t*b.dx,z-b.az-t*b.dz)<b.width/2+2.35
            }))return false
            return !world.tracks.near(x,z,7).some(b=>{
              const a=clamp((x-b.ax)*b.dx+(z-b.az)*b.dz,0,b.d)
              return Math.hypot(x-b.ax-a*b.dx,z-b.az-a*b.dz)<4
            })
          }
          // The east carriageway parallels a lower service road. Shift the pair
          // under the same coping where the shoulder needs more horizontal clearance.
          let columns
          for(const shift of spacing?[0,-.9,.9,-1.75,1.75]:[0]){
            const candidates=(spacing?[-spacing+shift,spacing+shift]:[0]).map(u=>({x:x-s.dz*u,z:z+s.dx*u}))
            if(candidates.every(clear)){columns=candidates;break}
          }
          if(!columns)continue
          const pier={x,z,s,y:world.height(x,z),columns}
          this.piers.push(pier)
          for(const c of columns)cellPut(this.footings,c,c.x-4,c.z-4,c.x+4,c.z+4)
          break
        }
      }
    }
  }
  approach(ramps,s,n){
    let away=n===s.a?-1:1,dx=s.dx*away,dz=s.dz*away,d=0,prev=s
    const visited=new Set([s]),path=[]
    let connected=false
    while(d<2*RUN){
      const options=n.all.filter(t=>t!==prev&&!visited.has(t)&&!t.tunnel&&t.kind>=2)
        .map(t=>{const sign=t.a===n?1:-1;return {t,sign,dot:(dx*t.dx+dz*t.dz)*sign}})
        .filter(o=>o.dot>.68).sort((a,b)=>(b.dot+(b.t.name===prev.name?.22:0))-(a.dot+(a.t.name===prev.name?.22:0)))
      if(!options.length)break
      const {t,sign}=options[0]
      if(this.ids.has(t.index)){connected=true;break}
      path.push({t,sign,d});visited.add(t);d+=t.d
      dx=t.dx*sign;dz=t.dz*sign;n=sign>0?t.b:t.a;prev=t
    }
    // Between closely spaced structures the connecting embankment stays at deck grade.
    for(const entry of path){
      if(!connected&&entry.d>=RUN)break
      if(!ramps.has(entry.t))ramps.set(entry.t,[])
      ramps.get(entry.t).push([connected?-entry.t.d-1:entry.d,entry.sign])
    }
  }
  has(index){return this.ids.has(index)}
  nearestDeck(x,z,pad,heading,roadIndex){
    let best=null,score=Infinity
    for(const s of this.cells.get(key(x,z))||[]){
      if(roadIndex>=0&&s.s.index!==roadIndex)continue
      const lateral=(x-s.ax)*-s.dz+(z-s.az)*s.dx,distance=Math.abs(lateral)
      if(distance>s.half+pad)continue
      const along=(x-s.ax)*s.dx+(z-s.az)*s.dz
      const a=lateral*(s.na[0]*s.dx+s.na[1]*s.dz),b=s.d+lateral*(s.nb[0]*s.dx+s.nb[1]*s.dz)
      if(along<Math.min(a,b)-.05||along>Math.max(a,b)+.05||b-a<.001)continue
      if(heading!==null&&Math.abs(Math.sin(heading)*s.dx-Math.cos(heading)*s.dz)<.78)continue
      const q=distance+Math.max(a-along,along-b,0)*3
      if(q>=score)continue
      const f=clamp((along-a)/(b-a),0,1)
      const y=s.ya+(s.yb-s.ya)*f+lateral*(s.ta+(s.tb-s.ta)*f)
      best={s,distance,lift:Math.max(0,y-this.world.height(x,z))};score=q
    }
    return best
  }
  surface(x,z,refLift=0,heading=0,roadIndex=-1){
    const hit=this.nearestDeck(x,z,.12,refLift<0&&roadIndex<0?heading:null,roadIndex)
    if(!hit)return 0
    if(refLift<0&&roadIndex<0){
      const align=s=>Math.abs(Math.sin(heading)*s.dx-Math.cos(heading)*s.dz)
      const upper=align(hit.s),r=hit.s.half+6
      const lower=this.world.nearest(x,z,r,s=>s.kind>0&&!this.ids.has(s.index)&&align(s)>upper+.045)
      if(lower&&lower.d<=lower.s.width/2)return 0
    }
    if(roadIndex>=0||refLift<0)return hit.lift
    return Math.abs(hit.lift-refLift)<1.65?hit.lift:0
  }
  collision(x,z,r,lift=0){
    if(lift>1.15){
      const hit=this.nearestDeck(x,z,r+.40,null,-1)
      return !hit||Math.abs(hit.lift-lift)>2.5||hit.distance+r>hit.s.half-.06
    }
    const ramp=this.nearestDeck(x,z,r,null,-1)
    if(ramp&&!ramp.s.bridge&&ramp.lift-lift>1.45)return true
    return (this.footings.get(key(x,z))||[]).some(p=>Math.hypot(x-p.x,z-p.z)<.92+r)
  }
  build(mesh,bounds,detail=true){
    const owns=(x,z)=>x>=bounds.x0&&x<bounds.x1&&z>=bounds.z0&&z<bounds.z1
    const spans=new Set()
    for(let x=Math.floor(bounds.x0/CELL);x<=Math.floor(bounds.x1/CELL);x++)for(let z=Math.floor(bounds.z0/CELL);z<=Math.floor(bounds.z1/CELL);z++)
      for(const s of this.cells.get(x*32768+z)||[])spans.add(s)
    for(const s of spans){
      if(!owns((s.ax+s.bx)/2,(s.az+s.bz)/2))continue
      const point=(t,u,h)=>[s.ax+(s.bx-s.ax)*t+(s.na[0]+(s.nb[0]-s.na[0])*t)*u,
        s.ya+(s.yb-s.ya)*t+u*(s.ta+(s.tb-s.ta)*t)+h,s.az+(s.bz-s.az)*t+(s.na[1]+(s.nb[1]-s.na[1])*t)*u]
      const strip=(l,r,h,color,a=0,b=1)=>{
        if(l>r)[l,r]=[r,l]
        mesh.quad(point(a,l,h),point(a,r,h),point(b,r,h),point(b,l,h),color)
      }
      const w=s.half,base=.036
      strip(-w,w,base,'#696b6c')
      if(!s.s.one)strip(-.085,.085,base+.012,'#e4bd56')
      for(const side of [-1,1]){
        const u=side*w,offset=side*.16
        strip(u-offset*.4,u-offset*1.4,base+.012,side<0&&s.s.one?'#ecc551':'#e4e2d5')
        const h=Math.min(1,Math.max(s.ha,s.hb)/1.2)
        if(h<.10)continue
        if(hwabo(s.s.index)){hwaboEdge(mesh,s,point,strip,side,detail);continue}
        const inner=u+side*.05,outer=u+side*.36
        mesh.quad(point(0,outer,-.82*h),point(1,outer,-.82*h),point(1,outer,.26*h),point(0,outer,.26*h),'#999b92')
        strip(Math.min(inner,outer),Math.max(inner,outer),.26*h,'#c7c6b8')
        if(detail){
          mesh.beam(point(0,u+side*.21,.76*h),point(1,u+side*.21,.76*h),.048,'#a8b0ae',6)
          mesh.beam(point(0,u+side*.21,.48*h),point(1,u+side*.21,.48*h),.025,'#939d9d',6)
          mesh.beam(point(.50,u+side*.21,.25*h),point(.50,u+side*.21,.76*h),.047,'#929b99',6)
        }
      }
      if(s.bridge){
        mesh.quad(point(0,-w,-.80),point(1,-w,-.80),point(1,w,-.80),point(0,w,-.80),hwabo(s.s.index)?'#686d69':'#757b77')
        if(hwabo(s.s.index))hwaboGirders(mesh,s,point,detail)
        else if(detail)for(const u of [-w*.58,w*.58]){
          mesh.quad(point(0,u,-1.10),point(1,u,-1.10),point(1,u,-.78),point(0,u,-.78),'#636d69')
          strip(u-.13,u+.13,-1.10,'#68726c')
        }
      }else{
        for(const side of [-1,1]){
          const a=point(0,side*w,0),b=point(1,side*w,0),c=point(1,side*(w+.42),0),d=point(0,side*(w+.42),0)
          c[1]=this.world.height(c[0],c[2])-.10;d[1]=this.world.height(d[0],d[2])-.10
          mesh.quad(a,b,c,d,'#9c9d91')
        }
      }
      for(let lane=1;lane<s.s.lanes;lane++){
        if(!s.s.one&&lane===s.s.lanes/2)continue
        const u=-w+2*w*lane/s.s.lanes
        for(let mark=Math.floor(s.along/10)*10;mark<s.along+s.d;mark+=10){
          const a=clamp((mark-s.along)/s.d,0,1),b=clamp((mark+4-s.along)/s.d,0,1)
          if(b>a)strip(u-.075,u+.075,.055,'#e9e9df',a,b)
        }
      }
      if(detail&&s.bridge&&Math.floor(s.along/32)!==Math.floor((s.along+s.d)/32)){
        const t=(32*Math.ceil((s.along+.001)/32)-s.along)/s.d
        if(t>=0&&t<1)strip(-w,w,.061,'#525957',t,Math.min(1,t+.065/s.d))
      }
    }
    for(const p of this.piers)if(owns(p.x,p.z)){
      const {x,y,z,s}=p
      if(hwabo(s.index)){hwaboPier(mesh,p,detail);continue}
      mesh.obox(x,y+3.30,z,1.45,7.8,1.55,s.dx,s.dz,'#a8aaa0')
      mesh.obox(x,y+RISE-1.46,z,1.80,.85,s.width*.82,s.dx,s.dz,'#9a9f96')
      if(detail)mesh.obox(x,y+.17,z,1.83,.55,1.90,s.dx,s.dz,'#898f85')
    }
  }
}

// The Oseong-ro crossing has a concrete parapet and an outward-facing wire screen.
function hwaboEdge(m,s,point,strip,side,detail){
  const face=side*(s.half+.36),inner=side*(s.half+.03)
  const wall=(u,bottom,top,color,a=0,b=1)=>m.quad(point(a,u,bottom),point(b,u,bottom),point(b,u,top),point(a,u,top),color)
  wall(face,-.82,.78,'#c7c5b9')
  wall(inner,.02,.78,'#aead9f')
  strip(inner,face,.78,'#d7d4c7')
  if(side>0){
    const screen=face-.11,lip=screen-.18
    // Narrow ribbons form open lozenges. The top return bends towards the road.
    for(const [z,h] of [[screen,1.82],[lip,2.01]]){
      wall(z,h-.022,h+.022,'#8f9996')
    }
    const panels=Math.ceil(s.d/3)
    for(let i=0;i<panels;i++){
      const t=i/panels
      m.beam(point(t,screen,.78),point(t,screen,1.82),.036,'#959e98',6)
      m.beam(point(t,screen,1.82),point(t,lip,2.01),.032,'#959e98',6)
    }
    if(detail){
      wall(screen,1.29,1.31,'#9ea7a0')
      const cells=Math.max(1,Math.round(s.d/.58)),du=.017/s.d
      for(let i=0;i<cells;i++){
        const a=i/cells,b=(i+1)/cells,h=(a+b)/2
        for(const [l,r] of [[.80,1.80],[1.80,.80]]){
          m.quad(point(a,screen,l),point(a+du,screen,l),point(h+du,screen,r),point(h,screen,r),'#aab2aa')
          m.quad(point(h,screen,r),point(h+du,screen,r),point(b,screen,l),point(b-du,screen,l),'#aab2aa')
        }
      }
    }
    const lamp=(Math.ceil((s.along-12)/46)*46+12-s.along)/s.d
    if(lamp>=0&&lamp<1){
      m.beam(point(lamp,screen,.79),point(lamp,screen,6.55),.075,'#a7aca4',6)
      m.beam(point(lamp,screen,6.55),point(lamp,screen-1.62,6.9),.052,'#a7aca4',6)
      m.beam(point(lamp,screen-1.46,6.89),point(lamp,screen-2.18,6.86),.102,'#d4d8ca',6)
    }
  }
  if(detail){
    const seam=clamp(.04/s.d,.001,.08)
    wall(face+side*.009,-.81,.76,'#9d9f94',0,seam)
    const place=.30+.3*Math.sin(s.along*.7)
    wall(face+side*.012,-.58,.30,'#b8b8ab',place,Math.min(1,place+.075/s.d))
  }
}

function hwaboGirders(m,s,point,detail){
  for(const position of [-.76,-.25,.25,.76]){
    const u=s.half*position
    const face=(a,ha,b,hb,color)=>m.quad(point(0,a,ha),point(1,a,ha),point(1,b,hb),point(0,b,hb),color)
    face(u-.22,-1.45,u+.22,-1.45,'#777c75')
    face(u-.22,-1.45,u-.22,-1.29,'#979b90')
    face(u+.22,-1.45,u+.22,-1.29,'#979b90')
    if(detail){
      face(u-.22,-1.29,u-.08,-1.29,'#92978d')
      face(u+.08,-1.29,u+.22,-1.29,'#92978d')
    }
    for(const side of [-1,1]){
      face(u+side*.08,-1.29,u+side*.08,-.91,'#7d8279')
      face(u+side*.08,-.91,u+side*.24,-.79,'#95998e')
    }
  }
}

function hwaboPier(m,p,detail){
  const {x,y,z,s}=p,cap=y+RISE-1.45,w=s.width*.51
  for(const c of p.columns){
    const r=.74,top=cap-.42
    const at=(i,h)=>[c.x+r*Math.cos(i*Math.PI/4),h,c.z+r*Math.sin(i*Math.PI/4)]
    for(let i=0;i<8;i++)m.quad(at(i,y-.75),at(i,top),at(i+1,top),at(i+1,y-.75),'#bcbeb0')
    if(detail)m.obox(c.x,y+.08,c.z,1.55,.39,1.55,s.dx,s.dz,'#979c91')
  }
  const local=(u,h,v)=>[x-u*s.dz+v*s.dx,cap+h,z+u*s.dx+v*s.dz]
  const stations=[[-w,-.48],[-w*.51,-1.43],[w*.51,-1.43],[w,-.48]]
  for(let i=1;i<stations.length;i++){
    const [a,ha]=stations[i-1],[b,hb]=stations[i]
    for(const v of [-.93,.93])m.quad(local(a,ha,v),local(b,hb,v),local(b,0,v),local(a,0,v),'#c8c9bc')
    m.quad(local(a,ha,-.93),local(a,ha,.93),local(b,hb,.93),local(b,hb,-.93),'#9a9e92')
  }
  for(const u of [-w,w])m.quad(local(u,-.48,-.93),local(u,-.48,.93),local(u,0,.93),local(u,0,-.93),'#b9bbae')
  m.quad(local(-w,0,-.93),local(w,0,-.93),local(w,0,.93),local(-w,0,.93),'#cbccbe')
}
