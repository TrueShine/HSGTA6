// Metres along the road network, not distance across nearby parallel lanes.
const RUN=124
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))

// A constant grade between two parabolic vertical curves. Shorten the curves
// on constrained approaches so their centre does not turn into a steep hump.
function grade(f,run){
  const ease=clamp((run-48)*.55/run,0,.27),t=Math.min(f,1-f)
  const h=(t<ease?t*t/(2*ease):t-ease/2)/(1-ease)
  return f<.5?h:1-h
}

// Return the station along the lower segment. Shared nodes are drivable
// intersections, even if one source way is tagged as a bridge.
export function crossing(a,b){
  if(a.index===b.index||b.kind===0||b.tunnel||a.a===b.a||a.a===b.b||a.b===b.a||a.b===b.b)return null
  const k=a.dx*b.dz-a.dz*b.dx
  if(Math.abs(k)<.045)return null
  const x=b.ax-a.ax,z=b.az-a.az,t=(x*b.dz-z*b.dx)/k,u=(x*a.dz-z*a.dx)/k
  return t<-.025||t>a.d+.025||u<-.025||u>b.d+.025?null:u
}

// A short piece of the same arterial linking two bridges stays at deck level.
// This only chooses the link. Every branch off the link gets its own approach.
function link(s,n,ids,top){
  const away=n===s.a?-1:1
  let dx=s.dx*away,dz=s.dz*away,d=0,prev=s
  const path=new Set()
  while(d<RUN*2){
    let best=null,score=-Infinity
    for(const t of n.all){
      if(t===prev||path.has(t)||t.tunnel||t.kind<2)continue
      const sign=t.a===n?1:-1,dot=(dx*t.dx+dz*t.dz)*sign
      const q=dot+(t.name===prev.name?.22:0)
      if(dot>.68&&q>score){best=t;score=q}
    }
    if(!best)return
    if(ids.has(best.index)){
      for(const part of path)top.add(part)
      return
    }
    const dir=best.a===n?1:-1
    path.add(best);d+=best.d
    dx=best.dx*dir;dz=best.dz*dir;n=dir>0?best.b:best.a;prev=best
  }
}

// The grade of a junction is shared even if traffic may only travel one way.
// The search is bounded to the part that can actually touch a ramp.
function propagate(distances,top,landings=null){
  const queue=[...distances.keys()]
  for(let i=0;i<queue.length;i++){
    const node=queue[i],d=distances.get(node)
    if(landings){
      if(d>80&&node.all.length>=4&&node.major>=4)landings.add(node)
      else if(d<=80)landings.delete(node)
      if(landings.has(node))continue
    }
    for(const s of node.all){
      if(top.has(s)||s.tunnel||d+s.d>=RUN)continue
      const next=s.a===node?s.b:s.a
      if(d+s.d>=(distances.get(next)??Infinity))continue
      distances.set(next,d+s.d);queue.push(next)
    }
  }
}

// A long bridge may end immediately before a street junction. Use the clear
// end of its own deck to descend, preserving full height over roads and rail.
function deckEnds(w,ids,byRoad,top){
  const landings=new Set()
  for(const id of ids){
    const parts=byRoad.get(id)
    if(parts.at(-1).start+parts.at(-1).d<RUN+14)continue
    for(const reverse of [false,true]){
      const n=reverse?parts.at(-1).b:parts[0].a
      if(!n.all.some(s=>!top.has(s)&&s.d<50&&(s.a===n?s.b:s.a).all.length>=4))continue
      const end=[]
      let length=0
      for(const s of reverse?[...parts].reverse():parts){
        if(length+s.d>RUN+14)break
        const x=(s.ax+s.bx)/2,z=(s.az+s.bz)/2,r=s.d/2+4
        if([...w.roads.near(x,z,r),...w.tracks.near(x,z,r)].some(t=>crossing(s,t)!==null))break
        end.push(s);length+=s.d
      }
      if(length<RUN-14)continue
      landings.add(n)
      for(const s of end)top.delete(s)
    }
  }
  return landings
}

// A service road passing *under* the bridge can be a short drive from the
// very same bridge. Keep the whole underpass at grade, including the shoulders.
function crossings(w,top){
  const intervals=new Map()
  for(const a of top){
    if(!a.bridge)continue
    for(const b of w.roads.near((a.ax+a.bx)/2,(a.az+a.bz)/2,a.d/2+4)){
      const u=crossing(a,b)
      if(u===null||top.has(b))continue
      const r=(a.width/2+1.8)/Math.abs(a.dx*b.dz-a.dz*b.dx)+b.width*.5
      if(!intervals.has(b.index))intervals.set(b.index,[])
      intervals.get(b.index).push([b.start+u-r,b.start+u+r])
    }
  }
  return intervals
}

// Some mapped tunnels are short box underpasses through a raised approach.
// Allow for the skew of both carriageways when cutting the two portal faces.
function underpasses(w,profiles){
  const cuts=new Map()
  for(const lower of w.segments){
    if(!lower.kind||!lower.tunnel)continue
    for(const s of w.roads.near((lower.ax+lower.bx)/2,(lower.az+lower.bz)/2,lower.d/2+4)){
      if(s.bridge||!profiles.has(s))continue
      const d=crossing(lower,s)
      if(d===null||profiles.get(s).height(d)<1.45)continue
      const sin=Math.abs(lower.dx*s.dz-lower.dz*s.dx),cos=Math.abs(lower.dx*s.dx+lower.dz*s.dz)
      const r=(lower.width/2+.85+cos*(s.width/2+.6))/sin
      if(!cuts.has(s.index))cuts.set(s.index,[])
      cuts.get(s.index).push([s.start+d-r,s.start+d+r])
    }
  }
  for(const [s,profile] of profiles)for(const [lo,hi] of cuts.get(s.index)??[]){
    const a=lo-s.start,b=hi-s.start,run=53
    if(a-run>=s.d||b+run<=0)continue
    const previous=profile.height
    profile.height=t=>Math.max(previous(t),5.45*grade(clamp(1-Math.max(a-t,t-b,0)/run,0,1),run))
    profile.knots.push(...[a-run,a,b,b+run].filter(t=>t>.01&&t<s.d-.01))
    profile.passages??=[]
    profile.passages.push([a,b])
  }
}

export function approaches(w,ids,byRoad,rise){
  const top=new Set()
  for(const id of ids)for(const s of byRoad.get(id)){
    top.add(s)
    for(const n of [s.a,s.b]){
      if(!n.all.some(t=>t!==s&&ids.has(t.index)))link(s,n,ids,top)
    }
  }
  const landings=deckEnds(w,ids,byRoad,top)
  // The Nonghyup forecourt joins Seoyang-ro and the service lane at grade.
  // Stop the generated bridge grades before either flared entrance.
  const apron=new Set()
  for(const s of w.segments){
    if(s.index===1130||s.index===1129&&Math.min(s.ax,s.bx)>-270){
      apron.add(s.a);apron.add(s.b)
    }
  }
  const high=new Map(),low=new Map(),locks=crossings(w,top)
  for(const s of top)for(const n of [s.a,s.b]){
    // Set the last part of a slip road level before its taper overlaps the main lanes.
    const taper=n.all.length>2&&n.all.filter(t=>top.has(t)).length>=2
    // Keep the eastern bridge shoulder over Beolgo-cheon at deck height
    // before the shorter descent to the market entrance.
    const shoulder=s.index===368&&s.start===0&&n===s.a
    high.set(n,taper?-22:shoulder?-4:0)
  }
  for(const s of w.segments){
    if(s.kind&&s.tunnel){low.set(s.a,0);low.set(s.b,0);continue}
    const ranges=locks.get(s.index)
    if(!ranges||!s.kind)continue
    for(const [n,d] of [[s.a,s.start],[s.b,s.start+s.d]]){
      const toGround=Math.min(...ranges.map(([a,b])=>Math.max(a-d,0,d-b)))
      if(toGround<RUN)low.set(n,Math.min(toGround,low.get(n)??Infinity))
    }
  }
  propagate(high,top,landings)
  for(const n of landings)low.set(n,n.all.length>=4?-12:0)
  for(const n of apron){high.delete(n);low.set(n,n.x< -265?-4:-6.5)}
  propagate(low,top)
  const result=new Map()
  for(const s of w.segments){
    if(!s.kind||s.tunnel)continue
    const a=high.get(s.a)??Infinity,b=high.get(s.b)??Infinity
    if(!Number.isFinite(Math.min(a,b)))continue
    if(top.has(s)){
      result.set(s,{height:()=>rise,knots:[]})
      continue
    }
    const lo=low.get(s.a)??Infinity,hi=low.get(s.b)??Infinity
    const ranges=locks.get(s.index)||[]
    const knots=[RUN-a,s.d+b-RUN,-a,s.d+b,-lo,s.d+hi]
    for(const [l,r] of ranges)knots.push(l-s.start,r-s.start)
    const height=t=>{
      const up=Math.min(a+t,b+s.d-t)
      if(up<=0)return rise
      if(up>=RUN)return 0
      let down=Math.min(lo+t,hi+s.d-t)
      for(const [l,r] of ranges)down=Math.min(down,Math.max(0,l-s.start-t,s.start+t-r))
      if(down<=0)return 0
      const run=Math.min(RUN,up+down),f=clamp(1-up/run,0,1)
      return rise*grade(f,run)
    }
    result.set(s,{height,knots:knots.filter(d=>d>.01&&d<s.d-.01)})
  }
  underpasses(w,result)
  return result
}
