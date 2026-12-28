// Distances are measured from the first endpoint of each surveyed segment.
// Follow the actual junction graph so a road on a bridge never cuts paint below.
const plans=new WeakMap()
const direction=(s,n)=>n===s.a?1:-1
const dot=(a,b)=>a.dx*b.dx+a.dz*b.dz
const cross=(a,b)=>a.dx*b.dz-a.dz*b.dx

function bestContinuation(n,s){
  const facing=direction(s,n)
  let best=null,bestScore=.62
  for(const t of n.all){
    if(t===s)continue
    if(s.circle!==t.circle)continue
    const straight=-dot(s,t)*facing*direction(t,n)
    if(straight<.54)continue
    const score=straight+(t.index===s.index?.38:t.name&&t.name===s.name?.1:0)
    if(score>bestScore){best=t;bestScore=score}
  }
  return best
}
function continuation(n,s){
  const next=bestContinuation(n,s)
  return next&&bestContinuation(n,next)===s?next:null
}

// Traverse a single continuous approach. This carries a setback over every
// short OSM sampling segment, even when the crossing lies at a way boundary.
function along(s,forward,start,end,visit){
  while(s&&end>0){
    if(start<s.d)visit(s,forward,Math.max(start,0),Math.min(end,s.d))
    start-=s.d;end-=s.d
    if(end<=0)return
    const n=forward?s.b:s.a
    s=continuation(n,s)
    forward=s?.a===n
  }
}
function addCut(plan,s,band,a,b){
  if(b-a<=.001)return
  let bands=plan.cuts.get(s)
  if(!bands){bands=[[],[],[]];plan.cuts.set(s,bands)}
  bands[band+1].push([a,b])
}
function cutArm(plan,n,s,side,start,end){
  along(s,s.a===n,start,end,(arm,forward,a,b)=>{
    addCut(plan,arm,forward?side:-side,forward?a:arm.d-b,forward?b:arm.d-a)
  })
}

// Intersect the painted strip with the mouth of the other arm. The half-road
// test preserves the far kerb of a T junction and the back of a driveway.
function junctionCuts(plan,n){
  const publicArms=n.all.filter(s=>s.kind>=2&&!(s.flags&16)).length
  for(const s of n.all){
    if(s.kind<2||s.circle)continue
    const through=continuation(n,s),forward=direction(s,n)
    for(const t of n.all){
      if(t===s||t===through||t.kind===0)continue
      const sign=forward*direction(t,n),sin=cross(s,t)*sign,cos=dot(s,t)*sign
      if(Math.abs(sin)<.035)continue
      for(const side of [-1,0,1]){
        if(!side&&through&&publicArms<3&&!t.circle)continue
        const offset=side*(s.width/2+.45),half=t.width/2+(side?1.45:.75)
        const center=offset*cos/sin,radius=half/Math.abs(sin)
        let a=Math.max(0,center-radius),b=Math.min(43,center+radius)
        // The cross street only extends OUT from the node.
        if(Math.abs(cos)>.001){
          const bound=(-.25-offset*sin)/cos
          if(cos>0)a=Math.max(a,bound);else b=Math.min(b,bound)
        }else if(offset*sin<-.25)continue
        if(b>a)cutArm(plan,n,s,side,a,b)
      }
    }
  }
}

// Arms of roundabouts and channelised junctions often connect at different
// map nodes even though their paved widths overlap. Gather only roads reached
// through this junction, so a nearby parallel flyover keeps its own markings.
function connectedArms(n){
  const arms=new Set(),queue=[[n,0]],seen=new Map([[n,0]])
  for(let i=0;i<queue.length;i++){
    const [node,d]=queue[i]
    for(const s of node.all){
      arms.add(s)
      const next=s.a===node?s.b:s.a,at=d+s.d
      if(at<32&&at<(seen.get(next)??Infinity)){seen.set(next,at);queue.push([next,at])}
    }
  }
  return arms
}
function clipAxis(range,start,slope,min,max){
  if(Math.abs(slope)<.00001)return start>=min&&start<=max
  const a=(min-start)/slope,b=(max-start)/slope
  range[0]=Math.max(range[0],Math.min(a,b));range[1]=Math.min(range[1],Math.max(a,b))
  return range[1]>range[0]
}
function channelCuts(plan,w,n){
  const arms=connectedArms(n)
  for(const s of arms){
    if(s.kind<2||s.circle||s.flags&16&&s.kind<=3)continue
    const near=(n.x-s.ax)*s.dx+(n.z-s.az)*s.dz
    const adjacentA=continuation(s.a,s),adjacentB=continuation(s.b,s)
    for(const t of arms){
      if(t.index===s.index||t===adjacentA||t===adjacentB)continue
      const cos=dot(s,t),sin=cross(t,s)
      if(t.name&&t.name===s.name&&Math.abs(cos)>.70&&t.lanes===s.lanes)continue
      for(const pavement of w.viaducts.groundSections.get(t)??[t]){
        for(const side of [-1,0,1]){
          if(side===0&&!t.circle&&(t.kind<s.kind||t.flags&16||t.width<s.width*.75))continue
          const offset=side*(s.width/2+.35),dx=s.ax-s.dz*offset-pavement.ax,dz=s.az+s.dx*offset-pavement.az
          const range=[Math.max(0,near-32),Math.min(s.d,near+32)]
          const half=t.width/2+(side?.90:.4)
          if(clipAxis(range,dx*t.dx+dz*t.dz,cos,0,pavement.d)&&
              clipAxis(range,t.dx*dz-t.dz*dx,sin,-half,half))addCut(plan,s,side,range[0],range[1])
        }
      }
    }
  }
}

function nearestOn(s,x,z){
  const t=Math.max(0,Math.min(s.d,(x-s.ax)*s.dx+(z-s.az)*s.dz))
  return {x:s.ax+t*s.dx,z:s.az+t*s.dz,t}
}
function nearPoint(s,t,offset){
  let forward=offset>0,at=(forward?t:s.d-t)+Math.abs(offset)
  while(at>s.d){
    at-=s.d
    const node=forward?s.b:s.a
    s=continuation(node,s)
    if(!s)return node
    forward=s.a===node
  }
  const from=forward?at:s.d-at
  return {x:s.ax+s.dx*from,z:s.az+s.dz*from}
}
function addCrossing(plan,w,source,s,point,approach=0){
  const {x,z,t}=point
  if(s.circle||s.flags&16||w.viaducts.surface(x,z,-1,s.angle,s.index)>.20)return
  if(plan.allCrossings.some(c=>Math.abs(dot(c.s,s))>.83&&Math.hypot(c.x-x,c.z-z)<6.5))return
  const back=nearPoint(s,t,-3.8),front=nearPoint(s,t,3.8)
  const dx=front.x-back.x,dz=front.z-back.z
  const angle=Math.hypot(dx,dz)>1?Math.atan2(dz,dx):Math.atan2(s.dz,s.dx)
  const item={s,x,z,angle,approach}
  const list=plan.crossings.get(source)||[]
  list.push(item);plan.crossings.set(source,list);plan.allCrossings.push(item)
  // Keep the stop bars and the whole zebra clear, including either approach
  // when a crossing is exactly at a segment endpoint.
  const clearance=4.25+s.width*.5*Math.abs(s.dx*Math.sin(angle)-s.dz*Math.cos(angle))
  for(const [forward,at] of [[true,t],[false,s.d-t]]){
    along(s,forward,at,at+clearance,(leg,pos,a,b)=>addCut(plan,leg,0,pos?a:leg.d-b,pos?b:leg.d-a))
  }
}
function crossings(plan,w){
  // Surveyed crossings take priority over markings inferred at large junctions.
  for(const p of w.crossings||[]){
    const s=p.s,point=nearestOn(s,p.x,p.z)
    if(Math.hypot(point.x-p.x,point.z-p.z)>=s.width/2+3)continue
    const nearby=w.props.near(point.x,point.z,18).filter(n=>n.large&&n.all.some(a=>a.index===s.index))
      .map(n=>({n,d:Math.hypot(n.x-point.x,n.z-point.z)})).sort((a,b)=>a.d-b.d)[0]
    const ahead=nearby?(nearby.n.x-point.x)*s.dx+(nearby.n.z-point.z)*s.dz:0
    addCrossing(plan,w,p,s,point,Math.abs(ahead)>2?Math.sign(ahead):0)
  }
  for(const n of w.junctions||[]){
    if(!n.large)continue
    for(const s of n.all){
      if(s.kind<3||s.one||s.d<n.rad+5)continue
      const sign=direction(s,n),d=n.rad+4
      const p=nearestOn(s,n.x+sign*d*s.dx,n.z+sign*d*s.dz)
      if(!plan.allCrossings.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<9))addCrossing(plan,w,n,s,p,-sign)
    }
  }
}
export function roadMarkings(w){
  const saved=plans.get(w)
  if(saved)return saved
  const plan={cuts:new WeakMap(),crossings:new WeakMap(),allCrossings:[]}
  for(const n of w.junctions||[]){
    junctionCuts(plan,n)
    if(n.all.some(s=>s.circle||s.flags&16))channelCuts(plan,w,n)
  }
  crossings(plan,w)
  for(const s of w.segments||[]){
    const bands=plan.cuts.get(s)
    if(!bands)continue
    for(let band=0;band<3;band++){
      const merged=[]
      for(const range of bands[band].sort((a,b)=>a[0]-b[0])){
        const last=merged.at(-1)
        if(last&&range[0]<=last[1]+(band===1?4:1.1))last[1]=Math.max(last[1],range[1])
        else merged.push(range)
      }
      bands[band]=merged
    }
  }
  plans.set(w,plan)
  return plan
}
function sourceSegment(s){
  if(s.a.all.includes(s))return s
  return s.a.all.find(t=>t.index===s.index&&t.b===s.b)||s
}
// Edge strips meet at the intersection of their offset lines on a continuous
// bend. Direction flips at way boundaries are handled in world coordinates.
function mitre(s,n){
  const t=continuation(n,s)
  if(!t||Math.abs(t.width-s.width)>.35)return 0
  const orient=-direction(s,n)*direction(t,n)
  return cross(t,s)*orient/(1+dot(s,t)*orient)
}
export function paintRuns(plan,s,side){
  const source=sourceSegment(s)
  const base=(s.ax-source.ax)*s.dx+(s.az-source.az)*s.dz
  const end=base+s.d,offset=side*(s.width/2-.17),cuts=plan.cuts.get(source)?.[side+1]||[]
  const atStart=base<.002,atEnd=Math.abs(end-source.d)<.002
  let start=base+(atStart&&side&&cuts[0]?.[0]!==0?mitre(source,source.a)*offset:0)
  const stop=end+(atEnd&&side&&cuts.at(-1)?.[1]!==source.d?mitre(source,source.b)*offset:0),runs=[]
  for(const [a,b] of cuts){
    if(b<=start)continue
    if(a>=stop)break
    if(a-start>.02)runs.push([start-base,a-base])
    start=Math.max(start,b)
  }
  if(stop-start>.02)runs.push([start-base,stop-base])
  return runs
}

export function paintCrossing(g,{x,z,s,angle,approach}){
  const width=s.width-.4
  g.save();g.translate(x,z);g.rotate(angle)
  g.fillStyle='#f0f0e7'
  const count=Math.floor(width/.87)
  for(let i=0;i<count;i++)g.fillRect(-1.86,(i-count/2)*.87+.11,3.72,.51)
  if(s.one){
    if(approach>=0)g.fillRect(-3.75,-width*.5,.28,width)
  }else{
    if(approach>=0)g.fillRect(-3.75,.07,.28,width*.5-.1)
    if(approach<=0)g.fillRect(3.45,-width*.5,.28,width*.5-.1)
  }
  g.restore()
}
