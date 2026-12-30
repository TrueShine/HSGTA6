import {fitPanels,paintPanels} from './custom-panels.js'
import {glowColors} from './tuning.js'
export {buildCustomWheel,buildCustomCaliper} from './custom-wheels.js'

const carbon='#252c33',edge='#3c4850',shadow='#151a1e',alloy='#95a0a7'
const caches=new WeakMap()

// The underside is visible during manual flips. Only the airborne render
// pass needs suspension links, battery ribs and the exhaust heat shield.
export function buildUnderbody(m,spec,electric){
  const a=-spec.axleFront,b=spec.axleRear,mid=(a+b)*.5
  const width=spec.track*.82,span=b-a-spec.radius*2
  m.box(0,.131,mid,width,.056,span+.26,'#272e35')
  for(const axle of [a,b]){
    const inward=axle<0?1:-1
    m.box(0,.139,axle,width*.88,.072,.49,'#343c46')
    m.box(0,.093,axle+.19*inward,width*.87,.034,.062,'#666d72',6)
    for(const side of [-1,1]){
      const hub=[side*spec.track*.46,spec.radius*.62,axle]
      for(const end of [-1,1])m.beam(hub,[side*width*.26,.1,axle+end*.20],.035,'#939799',6)
    }
  }
  if(electric){
    m.box(0,.093,mid,width*.92,.046,span,'#4d555b',6)
    for(let i=-4;i<=4;i++)m.box(0,.066,mid+span*i/10,width*.87,.012,.036,'#252d34')
    m.box(-width*.41,.06,mid,.025,.015,span*.7,'#d48b3f')
  }else{
    m.box(0,.091,mid,.39,.015,span,'#747675',6)
    for(const sign of [-1,1]){
      const pipe=sign*.092
      m.beam([pipe,.077,a],[pipe,.077,b],.031,'#b09e81',6)
      m.box(pipe,.079,mid-.22,.108,.087,.39,'#9d998d',6)
      m.beam([pipe,.077,b],[sign*width*.24,.092,b+.25],.031,'#918c7c',6)
    }
    m.box(0,.106,b+.29,width*.72,.073,.25,'#838888',6)
  }
  for(const side of [-1,1])m.box(side*width*.46,.095,mid,.069,.048,span+.18,edge)
}

function face(m,points,color,material=0){
  for(let j=2;j<points.length;j++)m.tri(points[0],points[j-1],points[j],color,material)
}

// Stitch cross-sections, including both end caps. The outer bevel is a real
// surface so the blade keeps a machined edge in low light and during turns.
function loft(m,rows,colors){
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j]
    for(let i=0;i<a.length;i++){
      const k=(i+1)%a.length,[c,mat]=colors[i]
      m.quad(a[i],b[i],b[k],a[k],c,mat)
    }
  }
  face(m,rows[0],colors[0][0])
  face(m,rows.at(-1).slice().reverse(),colors[0][0])
}

function splitter(m,nodes,dir,spec,track){
  const rows=nodes.map(([x,y,z])=>{
    const u=Math.abs(x)/(spec.width*.5)
    const reach=(track?.101:.063)*(.85+.33*u)
    return [[x,y+.013,z-dir*.125],[x,y+.011,z+dir*(reach-.020)],
      [x,y+.002,z+dir*reach],[x,y-.026,z+dir*(reach-.008)],[x,y-.024,z-dir*.125]]
  })
  loft(m,rows,[[carbon,1],[edge,6],[track?'#52606a':alloy,6],[shadow,0],[shadow,0]])
}

function skirt(m,points,track){
  const rows=points.map(([x,y,z],j)=>{
    const s=Math.sign(x),end=j===0||j===points.length-1
    const reach=(track?.070:.046)*(end?.66:1)
    const height=y+(end?.042:.012)
    return [[x-s*.071,height+.046,z],[x+s*(reach-.028),height+.022,z],
      [x+s*reach,height+.011,z],[x+s*(reach-.007),height-.011,z],[x-s*.056,height-.013,z]]
  })
  loft(m,rows,[[carbon,1],[edge,6],['#56626b',6],[shadow,0],[shadow,0]])
}

function diffuser(m,profile,spec){
  splitter(m,profile.rear,1,spec,true)
  for(const i of [2,3,5,6]){
    const [x,y,z]=profile.rear[i],height=Math.min(.083,y*.47)
    const shape=[[y+.014,z-.185],[y+.019,z+.081],[y+.003,z+.105],
      [y-height,z+.091],[y-height+.02,z-.034]]
    const rows=[x-.008,x+.008].map(ax=>shape.map(([ay,az])=>[ax,ay,az]))
    loft(m,rows,[[carbon,1],[edge,6],[shadow,0],[edge,6],[shadow,0]])
  }
}

function canards(m,profile,spec){
  for(const i of [1,7]){
    const [x,y,z]=profile.front[i],s=Math.sign(x)
    const tip=[s*spec.width*.482,y+.148,z+.056]
    const top=[[x-s*.073,y+.075,z-.012],[x+s*.052,y+.083,z-.087],
      tip,[s*spec.width*.46,y+.126,z+.101]]
    loft(m,[top,top.map(([u,v,w])=>[u,v-.011,w])],
      [[carbon,1],[edge,6],[carbon,1],[shadow,0]])
  }
}

function rearWing(m,mount,spec){
  if(!mount)return
  const {roof,roots}=mount
  const z=roots[0][2],base=Math.max(roots[0][1],roots[1][1])
  const y=base+(roof?.070:.195),span=spec.width*(roof?.445:.472),chord=roof?.182:.231
  for(const [x,h,az] of roots){
    m.box(x,h+.007,az,.094,.026,.145,carbon,1)
    const pts=[[h+.013,az-.051],[h+.014,az+.042],[y-.009,az+.104],
      [y-.005,az+.026],[h+.057,az-.024]]
    loft(m,[x-.017,x+.017].map(u=>pts.map(([v,w])=>[u,v,w])),
      [[edge,6],[carbon,1],[edge,6],[carbon,1],[carbon,1]])
    for(const d of [-.050,.052])m.box(x+.03,h+.023,az+d,.008,.003,.008,alloy,6)
  }
  const lift=u=>y+.025*u*u
  const sweep=u=>z+.036+u*u*(roof?.06:.101)
  const rows=[-1,-.91,-.67,-.38,0,.38,.67,.91,1].map(u=>{
    const x=u*span,h=lift(u),p=sweep(u),d=chord*(1-.26*u*u)
    return [[x,h-.015,p-.22*d],[x,h+.009,p-.12*d],[x,h+.019,p+.26*d],
      [x,h+.028,p+.77*d],[x,h+.021,p+.81*d],[x,h-.007,p+.25*d]]
  })
  loft(m,rows,[[carbon,1],[edge,1],[carbon,1],[alloy,6],[shadow,0],[shadow,0]])
  if(!roof)for(const s of [-1,1]){
    const p=sweep(1),h=lift(1)
    const shape=[[h+.006,p-.056],[h+.042,p+.036],[h+.066,p+.151],
      [h+.045,p+.171],[h-.025,p+.156],[h-.035,p+.041]]
    loft(m,[s*span,s*(span+.010)].map(x=>shape.map(([v,w])=>[x,v,w])),
      [[edge,6],[edge,6],[carbon,1],[carbon,1],[shadow,0],[shadow,0]])
  }
}

function buildAero(m,p,spec,stage){
  const track=stage===2
  splitter(m,p.front,-1,spec,track)
  for(const side of p.sills)skirt(m,side,track)
  if(track){canards(m,p,spec);diffuser(m,p,spec);rearWing(m,p.mount,spec)}
}

function lights(m,profile,glow){
  const color=glowColors[glow]
  for(const side of profile.sills){
    const path=side.map(([x,y,z])=>[x-Math.sign(x)*.025,y+.006,z])
    for(let i=1;i<path.length;i++){
      const [a,b]=[path[i-1],path[i]]
      m.beam(a,b,.014,'#343b40')
      const lens=([x,y,z])=>[x+Math.sign(x)*.010,y-.008,z]
      m.beam(lens(a),lens(b),.008,color,3)
    }
  }
  for(const [nodes,dir] of [[profile.front,-1],[profile.rear,1]]){
    for(let i=3;i<=6;i++){
      const point=([x,y,z])=>[x,y-.001,z-dir*.030]
      m.beam(point(nodes[i-1]),point(nodes[i]),.010,color,3)
    }
  }
}

function cacheFor(actors){
  let cache=caches.get(actors)
  if(!cache){cache={profiles:new Map(),parts:new Set()};caches.set(actors,cache)}
  return cache
}
function chassis(cache,type,spec,buildShell){
  let fit=cache.profiles.get(type)
  if(fit)cache.profiles.delete(type)
  else{
    fit=fitPanels(type,spec,buildShell)
    if(cache.profiles.size>=8)cache.profiles.delete(cache.profiles.keys().next().value)
  }
  cache.profiles.set(type,fit)
  return fit
}

// Interior and exterior paint use the same set of clipped body panels.
// Add the foil before taking the small windscreen slice, never to the dash.
export function applyCabinWrap(actors,m,type,spec,style,buildShell){
  paintPanels(m,chassis(cacheFor(actors),type,spec,buildShell),spec,style)
}

// Appearance is stored on the actual actor; a parked vehicle, its owner, a
// passenger and a network peer can all submit the same set of parts.
export function drawCustomBody(actors,v,body,spec,dist,mods,buildShell){
  if(!mods||dist>115||!(mods.aero||mods.wrap||mods.glow))return
  const cache=cacheFor(actors)
  const submit=(part,choice,build,shadow)=>{
    if(!choice)return
    const key='custom-'+part+'-'+v.type+'-'+choice
    if(!cache.parts.delete(key)&&cache.parts.size>=72){
      const previous=cache.parts.values().next().value
      actors.r.dispose(actors.cache.get(previous))
      actors.cache.delete(previous);cache.parts.delete(previous)
    }
    cache.parts.add(key)
    const gpu=actors.geometry(key,m=>build(m,chassis(cache,v.type,spec,buildShell)))
    gpu.vehicle=true
    actors.r.push(gpu,body,shadow,0,v.damage)
  }
  submit('wrap',mods.wrap,(m,p)=>paintPanels(m,p,spec,mods.wrap),false)
  submit('aero',mods.aero,(m,p)=>buildAero(m,p,spec,mods.aero),dist<75)
  submit('glow',mods.glow,(m,p)=>lights(m,p,mods.glow),false)
}
