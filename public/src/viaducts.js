// A span is selected only when a mapped grade-separated road actually crosses
// another carriageway or a surface railway. River-only bridges keep their old surface.
import {approaches,crossing} from './approaches.js'
import {practiceBridgeSpans} from './practice-bridge.js'
const RISE=8.2,STEP=7,CELL=64
const hwabo=index=>index===427||index===428
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a))
const key=(x,z)=>Math.floor(x/CELL)*32768+Math.floor(z/CELL)
function cellPut(map,obj,x0,z0,x1,z1){
  for(let x=Math.floor(x0/CELL);x<=Math.floor(x1/CELL);x++)for(let z=Math.floor(z0/CELL);z<=Math.floor(z1/CELL);z++){
    const k=x*32768+z
    if(!map.has(k))map.set(k,[])
    map.get(k).push(obj)
  }
}
const fullEdge=[[0,1,false]]
const levelTolerance=1.65
function spanPoint(s,t,u,h=0){
  const a=u*(1-t)*s.wa/s.half,b=u*t*s.wb/s.half
  return [s.ax+(s.bx-s.ax)*t+a*s.na[0]+b*s.nb[0],
    s.ya+(s.yb-s.ya)*t+a*s.ta+b*s.tb+h,s.az+(s.bz-s.az)*t+a*s.na[1]+b*s.nb[1]]
}

// Mesh.quad uses the AC diagonal. Store its two barycentric transforms once,
// after all merges have adjusted the span corners and crossfall.
function deckTriangle(a,b,c){
  const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2]
  const det=ux*vz-uz*vx
  if(Math.abs(det)<1e-8)return null
  return {x:a[0],z:a[2],y:a[1],uX:vz/det,uZ:-vx/det,vX:-uz/det,vZ:ux/det,du:b[1]-a[1],dv:c[1]-a[1]}
}
function triangleHeight(p,x,z){
  if(!p)return -Infinity
  const dx=x-p.x,dz=z-p.z,u=dx*p.uX+dz*p.uZ,v=dx*p.vX+dz*p.vZ
  return u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8?p.y+u*p.du+v*p.dv:-Infinity
}

// Where every continuing lane is narrower, join the two cross-sections at
// the wider end and taper each arm. Ordinary slip roads keep their own width.
function taperWidths(world,built){
  for(const n of world.graph){
    if(n.all.length<2||!n.all.every(s=>s.one&&built.has(s)))continue
    const main=n.all.reduce((a,b)=>a.width>b.width?a:b)
    if(n.all.some(s=>s!==main&&s.width>=main.width))continue
    const spans=built.get(main),normal=main.a===n?spans[0].na:spans.at(-1).nb
    for(const s of n.all){
      if(s===main)continue
      const dot=-s.dz*normal[0]+s.dx*normal[1],run=Math.min(20,s.d)
      if(dot<.75||dot*main.width<=s.width)continue
      for(const part of built.get(s))for(const end of ['a','b']){
        const d=Math.hypot(n.x-part[end+'x'],n.z-part[end+'z'])
        if(d>=run)continue
        part['w'+end]+=(dot*main.width-s.width)*.5*(1-d/run)
        if(d<.01)part['n'+end]=[normal[0]/dot,normal[1]/dot]
      }
    }
  }
}

// A narrow side street must meet the whole surface of a wide road, including
// its outside lanes. Match the through road's grade and crossfall, then taper
// the correction back into the side street beyond the carriageway.
function fitCrossStreets(v,built){
  for(const n of v.world.graph){
    if(n.all.length<3)continue
    const main=n.all.reduce((a,b)=>a.width>b.width?a:b)
    if(!built.has(main)||!n.all.some(s=>s!==main&&s.index===main.index))continue
    const edge=main.width/2+1
    const height=(x,z)=>{
      const deck=v.nearestDeck(x,z,2*edge,null,main.index)
      return deck?v.world.height(x,z)+deck.lift:null
    }
    for(const branch of n.all){
      if(branch.width>main.width*.65||Math.abs(main.dx*branch.dx+main.dz*branch.dz)>.65)continue
      for(const part of v.world.roads.near(n.x,n.z,24)){
        if(part.index!==branch.index)continue
        for(const s of built.get(part)??[])for(const end of ['a','b']){
          const x=s[end+'x'],z=s[end+'z'],normal=s['n'+end]
          const gap=Math.max(0,Math.hypot(x-n.x,z-n.z)-edge)
          if(gap>=14)continue
          const y=height(x,z),left=height(x-normal[0],z-normal[1]),right=height(x+normal[0],z+normal[1])
          if(y===null||left===null||right===null)continue
          const weight=(1-gap/14)*edge/(edge+gap)
          s['y'+end]+=weight*(y-s['y'+end])
          s['t'+end]+=weight*((right-left)/2-s['t'+end])
          s['h'+end]=Math.max(0,s['y'+end]-v.world.height(x,z))
        }
      }
    }
  }
}

// At a fork only the outside perimeter needs a wall. Split the edges once
// during map loading so both levels of detail use identical openings.
function openJunctions(v,built){
  const joins=new Map()
  for(const n of v.world.graph){
    if(n.all.length<3)continue
    const ids=new Set(n.all.filter(s=>built.has(s)).map(s=>s.index))
    if(ids.size<2)continue
    for(const s of v.world.roads.near(n.x,n.z,50)){
      if(!ids.has(s.index)||!built.has(s))continue
      for(const span of built.get(s)){
        if(Math.hypot(span.ax-n.x,span.az-n.z)>55)continue
        if(!joins.has(span))joins.set(span,new Set())
        for(const id of ids)if(id!==s.index)joins.get(span).add(id)
      }
    }
  }
  for(const [s,roads] of joins)for(const side of [-1,1]){
    const count=Math.ceil(s.d/.12),parts=[]
    for(let i=0;i<count;i++){
      // Intersect the rail centrelines so the two outer edges meet even at a shallow angle.
      const [x,y,z]=spanPoint(s,(i+.5)/count,side*(s.half+.21))
      let open=false
      for(const id of roads){
        const other=v.nearestDeck(x,z,.21,null,id)
        if(other&&Math.abs(v.world.height(x,z)+other.lift-y)<1.4){open=true;break}
      }
      if(parts.at(-1)?.[2]===open)parts.at(-1)[1]=(i+1)/count
      else parts.push([i/count,(i+1)/count,open])
    }
    if(parts.length>1||parts[0][2]){
      s.edges??={}
      s.edges[side]=parts
    }
  }
}

// A source way may extend far past a ramp. Only its exposed portions belong
// on the ground texture, including any level road between two raised sections.
function groundSections(world,built){
  const affected=new Set([...built.keys()].map(s=>s.index)),parts=new Map()
  for(const s of world.segments){
    if(!affected.has(s.index))continue
    const pieces=[]
    let start=0
    const add=end=>{
      if(end-start<.01)return
      const ax=s.ax+start*s.dx,az=s.az+start*s.dz,bx=s.ax+end*s.dx,bz=s.az+end*s.dz
      pieces.push({...s,ax,az,bx,bz,d:end-start,path:[ax,az,bx,bz]})
    }
    for(const span of built.get(s)??[]){
      if(Math.min(span.ha,span.hb)<.12)continue
      add(span.along-s.start)
      start=span.along-s.start+span.d
    }
    add(s.d)
    parts.set(s,pieces)
  }
  return parts
}
export class Viaducts {
  constructor(world){
    this.world=world;this.ids=new Set();this.cells=new Map();this.spans=[];this.piers=[];this.footings=new Map()
    const byRoad=new Map()
    for(const s of world.segments){
      if(!s.bridge||s.kind<4)continue
      if(!byRoad.has(s.index))byRoad.set(s.index,[])
      byRoad.get(s.index).push(s)
      if(this.ids.has(s.index))continue
      const x=(s.ax+s.bx)/2,z=(s.az+s.bz)/2,r=s.d/2+4
      if(world.roads.near(x,z,r).some(b=>crossing(s,b)!==null)||world.tracks.near(x,z,r).some(b=>crossing(s,b)!==null))this.ids.add(s.index)
    }
    // A mapped bridge can split at a ramp, without each piece crossing another road.
    for(const id of this.ids)for(const s of byRoad.get(id)){
      for(const n of [s.a,s.b])for(const t of n.all){
        if(t.bridge&&byRoad.has(t.index)&&t.name===s.name&&Math.abs(s.dx*t.dx+s.dz*t.dz)>.72)this.ids.add(t.index)
      }
    }
    const profiles=approaches(world,this.ids,byRoad,RISE)
    const built=new Map()
    for(const [s,profile] of profiles){
      const bridge=this.ids.has(s.index),heightAt=profile.height
      const knots=new Set([0,s.d,...profile.knots])
      for(let i=1,n=Math.ceil(s.d/STEP);i<n;i++)knots.add(s.d*i/n)
      const distances=[...knots].sort((a,b)=>a-b)
      for(let i=1;i<distances.length;i++){
        const lo=distances[i-1],hi=distances[i],ha=heightAt(lo),hb=heightAt(hi)
        if(hi-lo<.01||Math.max(ha,hb)<.002)continue
        const ax=s.ax+lo*s.dx,az=s.az+lo*s.dz,bx=s.ax+hi*s.dx,bz=s.az+hi*s.dz
        const passage=profile.passages?.find(([a,b])=>(lo+hi)/2>=a&&(lo+hi)/2<=b)
        const span={s,ax,az,bx,bz,dx:s.dx,dz:s.dz,d:hi-lo,ha,hb,half:s.width/2,wa:s.width/2,wb:s.width/2,along:s.start+lo,
          ya:world.height(ax,az)+ha,yb:world.height(bx,bz)+hb,
          na:[-s.dz,s.dx],nb:[-s.dz,s.dx],bridge:(bridge&&Math.max(ha,hb)>1.35)||!!passage,passage}
        this.spans.push(span)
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
    taperWidths(world,built)
    const surfaces=this.spans.concat(practiceBridgeSpans(world))
    // At abutments the road crown blends into the actual ground across the full width.
    for(const s of surfaces){
      const pad=Math.max(s.wa,s.wb)+2
      cellPut(this.cells,s,Math.min(s.ax,s.bx)-pad,Math.min(s.az,s.bz)-pad,Math.max(s.ax,s.bx)+pad,Math.max(s.az,s.bz)+pad)
      function tilt(x,z,n,h){
        const w=s.half
        return (world.height(x+n[0]*w,z+n[1]*w)-world.height(x-n[0]*w,z-n[1]*w))/(2*w)*clamp(1-h/3,0,1)
      }
      s.ta=tilt(s.ax,s.az,s.na,s.ha);s.tb=tilt(s.bx,s.bz,s.nb,s.hb)
    }
    fitCrossStreets(this,built)
    for(const s of surfaces){
      const a=spanPoint(s,0,-s.half),b=spanPoint(s,0,s.half),c=spanPoint(s,1,s.half),d=spanPoint(s,1,-s.half)
      s.topA=deckTriangle(a,b,c);s.topB=deckTriangle(a,c,d)
    }
    openJunctions(this,built)
    this.groundSections=groundSections(world,built)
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
          const rise=profiles.get(s)?.height(t-s.start)??0
          if(rise<1.55)continue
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
          const pier={x,z,s,y:world.height(x,z),columns,rise}
          this.piers.push(pier)
          for(const c of columns)cellPut(this.footings,c,c.x-4,c.z-4,c.x+4,c.z+4)
          break
        }
      }
    }
  }
  has(index){return this.ids.has(index)}
  nearestDeck(x,z,pad,heading,roadIndex,projected=false){
    let best=null,score=Infinity
    for(const s of this.cells.get(key(x,z))||[]){
      if(roadIndex>=0&&s.s.index!==roadIndex)continue
      const lateral=(x-s.ax)*-s.dz+(z-s.az)*s.dx,distance=Math.abs(lateral)
      if(distance>Math.max(s.wa,s.wb)+pad)continue
      const along=(x-s.ax)*s.dx+(z-s.az)*s.dz
      const ka=s.na[0]*s.dx+s.na[1]*s.dz,kb=s.nb[0]*s.dx+s.nb[1]*s.dz
      const a=lateral*ka,b=s.d+lateral*kb
      // Map placement offsets the surveyed centreline before the mitre cut.
      // Keep its layer in the small triangular overlap with the adjoining way.
      if(b-a<.001)continue
      if((along<a-.05||along>b+.05)&&!(projected&&along>=-.01&&along<=s.d+.01))continue
      if(heading!==null&&Math.abs(Math.sin(heading)*s.dx-Math.cos(heading)*s.dz)<.78)continue
      let half=s.wa
      if(s.wa!==s.wb){
        const side=Math.sign(lateral),start=side*s.wa*ka,end=s.d+side*s.wb*kb
        half+=(s.wb-s.wa)*clamp((along-start)/Math.max(.001,end-start),0,1)
        if(distance>half+pad)continue
      }
      // Prefer the carriageway with the most pavement beneath both wheels.
      // The centreline of a narrow slip road often crosses the outer through lane.
      const q=distance-half+Math.max(a-along,along-b,0)*3
      if(q>=score)continue
      const f=clamp((along-a)/(b-a),0,1)
      const y=s.ya+(s.yb-s.ya)*f+lateral*(s.ta+(s.tb-s.ta)*f)
      best={s,distance,lift:Math.max(0,y-this.world.height(x,z))};score=q
    }
    return best
  }
  surface(x,z,refLift=0,heading=0,roadIndex=-1){
    const hit=this.nearestDeck(x,z,.12,refLift<0&&roadIndex<0?heading:null,roadIndex,roadIndex>=0)
    if(!hit)return 0
    if(refLift<0&&roadIndex<0){
      const align=s=>Math.abs(Math.sin(heading)*s.dx-Math.cos(heading)*s.dz)
      const upper=align(hit.s),r=hit.s.half+6
      const lower=this.world.nearest(x,z,r,s=>s.kind>0&&!this.ids.has(s.index)&&align(s)>upper+.045)
      if(lower&&lower.d<=lower.s.width/2&&!this.nearestDeck(x,z,.12,null,lower.s.index))return 0
    }
    if(roadIndex<0&&refLift>=0&&Math.abs(hit.lift-refLift)>=levelTolerance)return 0
    const ground=this.world.height(x,z),reference=ground+hit.lift
    let top=-Infinity
    // Slip roads and main lanes overlap at merges. A wheel or foot rests on
    // the uppermost visible triangle of its own level, including across ways.
    for(const span of this.cells.get(key(x,z))){
      const y=Math.max(triangleHeight(span.topA,x,z),triangleHeight(span.topB,x,z))
      if(y>top&&Math.abs(y-reference)<levelTolerance)top=y
    }
    return top===-Infinity?hit.lift:Math.max(0,top-ground)
  }
  collision(x,z,r,lift=0){
    if(lift>1.15){
      const hit=this.nearestDeck(x,z,-r-.06,null,-1)
      return !hit||Math.abs(hit.lift-lift)>2.5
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
      const point=(t,u,h)=>spanPoint(s,t,u,h)
      const strip=(l,r,h,color,a=0,b=1)=>{
        if(l>r)[l,r]=[r,l]
        mesh.quad(point(a,l,h),point(a,r,h),point(b,r,h),point(b,l,h),color)
      }
      const w=s.half,base=.036
      const dashes=(u,space,length,start=0,end=1)=>{
        for(let mark=Math.floor(s.along/space)*space;mark<s.along+s.d;mark+=space){
          const a=Math.max(start,(mark-s.along)/s.d),b=Math.min(end,(mark+length-s.along)/s.d)
          if(b>a)strip(u-.075,u+.075,.055,'#e9e9df',a,b)
        }
      }
      strip(-w,w,base,'#696b6c')
      if(!s.s.one)strip(-.085,.085,base+.012,'#e4bd56')
      for(const side of [-1,1])for(const [a,b,open] of s.edges?.[side]??fullEdge){
        const u=side*w,offset=side*.16
        if(open){
          if(s.s.one&&s.s.lanes>1)dashes(u-offset,4,1.85,a,b)
          continue
        }
        strip(u-offset*.4,u-offset*1.4,base+.012,side<0&&s.s.one?'#ecc551':'#e4e2d5',a,b)
        if(!s.bridge){
          const c=point(b,side*(w+.42),0),d=point(a,side*(w+.42),0)
          c[1]=this.world.height(c[0],c[2])-.10;d[1]=this.world.height(d[0],d[2])-.10
          mesh.quad(point(a,u,0),point(b,u,0),c,d,'#9c9d91')
        }
        const h=Math.min(1,Math.max(s.ha,s.hb)/1.2)
        if(h<.10)continue
        if(hwabo(s.s.index)){hwaboEdge(mesh,s,point,strip,side,detail);continue}
        const inner=u+side*.05,outer=u+side*.36,mid=(a+b)/2
        mesh.quad(point(a,outer,-.82*h),point(b,outer,-.82*h),point(b,outer,.26*h),point(a,outer,.26*h),'#999b92')
        strip(inner,outer,.26*h,'#c7c6b8',a,b)
        if(detail){
          mesh.beam(point(a,u+side*.21,.76*h),point(b,u+side*.21,.76*h),.048,'#a8b0ae',6)
          mesh.beam(point(a,u+side*.21,.48*h),point(b,u+side*.21,.48*h),.025,'#939d9d',6)
          mesh.beam(point(mid,u+side*.21,.25*h),point(mid,u+side*.21,.76*h),.047,'#929b99',6)
        }
      }
      if(s.passage)underpass(mesh,this.world,s,point,detail)
      else if(s.bridge){
        mesh.quad(point(0,-w,-.80),point(1,-w,-.80),point(1,w,-.80),point(0,w,-.80),hwabo(s.s.index)?'#686d69':'#757b77')
        if(hwabo(s.s.index))hwaboGirders(mesh,s,point,detail)
        else if(detail)for(const u of [-w*.58,w*.58]){
          mesh.quad(point(0,u,-1.10),point(1,u,-1.10),point(1,u,-.78),point(0,u,-.78),'#636d69')
          strip(u-.13,u+.13,-1.10,'#68726c')
        }
      }
      for(let lane=1;lane<s.s.lanes;lane++){
        if(!s.s.one&&lane===s.s.lanes/2)continue
        dashes(-w+2*w*lane/s.s.lanes,10,4)
      }
      if(detail&&s.bridge&&Math.floor(s.along/32)!==Math.floor((s.along+s.d)/32)){
        const t=(32*Math.ceil((s.along+.001)/32)-s.along)/s.d
        if(t>=0&&t<1)strip(-w,w,.061,'#525957',t,Math.min(1,t+.065/s.d))
      }
    }
    for(const p of this.piers)if(owns(p.x,p.z)){
      const {x,y,z,s}=p
      if(hwabo(s.index)){hwaboPier(mesh,p,detail);continue}
      mesh.obox(x,y+p.rise/2-.8,z,1.45,p.rise-.4,1.55,s.dx,s.dz,'#a8aaa0')
      mesh.obox(x,y+p.rise-1.46,z,1.80,.85,s.width*.82,s.dx,s.dz,'#9a9f96')
      if(detail)mesh.obox(x,y+.17,z,1.83,.55,1.90,s.dx,s.dz,'#898f85')
    }
  }
}

function underpass(mesh,world,s,point,detail){
  const [lo,hi]=s.passage,offset=s.along-s.s.start,w=s.half
  mesh.quad(point(0,-w,-.55),point(1,-w,-.55),point(1,w,-.55),point(0,w,-.55),'#6b706d')
  for(const side of [-1,1]){
    const u=side*w
    mesh.quad(point(0,u,-.55),point(1,u,-.55),point(1,u,.02),point(0,u,.02),'#b8b9ae')
  }
  if(detail&&s.d>4)mesh.beam(point(.5,-.8,-.63),point(.5,.8,-.63),.062,'#fff6d0',6)
  for(const t of [0,1]){
    if(Math.abs(offset+t*s.d-(t?hi:lo))>.011)continue
    const foot=side=>{
      const p=point(t,side*(w+.42),0)
      p[1]=world.height(p[0],p[2])-.10
      return p
    }
    mesh.quad(point(t,-w,0),point(t,w,0),foot(1),foot(-1),'#8b8f89')
    if(!detail)continue
    for(const side of [-1,1]){
      const [x,y,z]=foot(side),dir=t?1:-1
      const board=(d,h)=>[x+s.dx*d*dir,y+h,z+s.dz*d*dir]
      mesh.quad(board(.04,.35),board(.41,.35),board(.41,2.45),board(.04,2.45),'#2f3534')
      for(let h=.35;h<2.2;h+=.43){
        const a=board(.04,h+.19),b=board(.41,h)
        for(const p of [a,b]){p[0]-=s.dz*side*.012;p[2]+=s.dx*side*.012}
        mesh.quad(a,b,[b[0],b[1]+.2,b[2]],[a[0],a[1]+.2,a[2]],'#ffd146')
      }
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
