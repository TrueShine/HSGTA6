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
function propagate(distances,top){
  const queue=[...distances.keys()]
  for(let i=0;i<queue.length;i++){
    const node=queue[i],d=distances.get(node)
    for(const s of node.all){
      if(top.has(s)||s.tunnel||d+s.d>=RUN)continue
      const next=s.a===node?s.b:s.a
      if(d+s.d>=(distances.get(next)??Infinity))continue
      distances.set(next,d+s.d);queue.push(next)
    }
  }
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

export function approaches(w,ids,byRoad,rise){
  const top=new Set()
  for(const id of ids)for(const s of byRoad.get(id)){
    top.add(s)
    for(const n of [s.a,s.b]){
      if(!n.all.some(t=>t!==s&&ids.has(t.index)))link(s,n,ids,top)
    }
  }
  const high=new Map(),low=new Map(),locks=crossings(w,top)
  for(const s of top)for(const n of [s.a,s.b]){
    // Set the last part of a slip road level before its taper overlaps the main lanes.
    const taper=n.all.length>2&&n.all.filter(t=>top.has(t)).length>=2
    high.set(n,taper?-22:0)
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
  propagate(high,top);propagate(low,top)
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
    const knots=[RUN-a,s.d+b-RUN,-a,s.d+b]
    for(const [l,r] of ranges)knots.push(l-s.start,r-s.start)
    const height=t=>{
      const up=Math.min(a+t,b+s.d-t)
      if(up<=0)return rise
      if(up>=RUN)return 0
      let down=Math.min(lo+t,hi+s.d-t)
      for(const [l,r] of ranges)down=Math.min(down,Math.max(0,l-s.start-t,s.start+t-r))
      const run=Math.min(RUN,up+down),f=clamp(1-up/run,0,1)
      return rise*grade(f,run)
    }
    result.set(s,{height,knots:knots.filter(d=>d>.01&&d<s.d-.01)})
  }
  return result
}
