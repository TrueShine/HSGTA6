import {bodies} from './bodies.js'

const walker={height:1.66,kg:78,width:.66,length:.66}
const body=s=>s.walking?walker:bodies[s.type]
const active=s=>s?.solid&&s.life!==undefined&&!s.flight&&!s.demo&&(s.walking||s.explosion===undefined)
const speed=s=>Math.min(s.walking?6.5:110,Math.hypot(s.speed||0,s.lateral||0))

// A segment starts afresh on respawn, a seat change or returning from a menu.
// A stale idle position remains hittable but cannot sweep across the map.
export function movement(prev,a,elapsed){
  if(!active(prev)||!active(a)||a.life!==prev.life||a.type!==prev.type||a.walking!==prev.walking)return null
  const dx=a.x-prev.x,dz=a.z-prev.z,d=Math.hypot(dx,dz)
  const v=Math.max(speed(a),speed(prev)),dt=Math.min(.4,Math.max(.1,elapsed/1000))
  if(d<.005||v<.05||d>.28+v*dt*1.55||Math.abs(a.y-prev.y)>2.4)return null
  // Use observed direction even while drifting or backing up.
  const scale=Math.min(v,d/Math.min(.12,Math.max(.055,elapsed/1000))*1.35)/d
  return {dx,dz,vx:dx*scale,vz:dz*scale,dt:Math.min(elapsed,400),dy:a.y-prev.y,dj:(a.jump||0)-(prev.jump||0)}
}
function axes(s){
  if(s.walking)return []
  const {width,length}=body(s),x=Math.sin(s.heading),z=-Math.cos(s.heading)
  return [[x,z,length/2],[-z,x,width/2]]
}
function radius(u,x,z){
  if(!u.length)return walker.width/2
  return Math.abs(u[0][0]*x+u[0][1]*z)*u[0][2]+Math.abs(u[1][0]*x+u[1][1]*z)*u[1][2]
}

// Circle sweep for shoulders, swept separating axes for vehicle bodies.
function sweep(x,z,dx,dz,u,v){
  if(!u.length&&!v.length){
    const d=Math.hypot(x,z),dot=x*dx+z*dz,len2=dx*dx+dz*dz
    if(dot<=0)return null
    const h=dot*dot-len2*(d*d-walker.width**2)
    if(h<0)return null
    const t=Math.max(0,(dot-Math.sqrt(h))/len2)
    if(t>1)return null
    const gap=Math.hypot(x-dx*t,z-dz*t)
    return {t,nx:(x-dx*t)/gap,nz:(z-dz*t)/gap,depth:Math.max(0,walker.width-d)}
  }
  let start=0,end=1,nx=0,nz=0,depth=Infinity
  for(const [ax,az] of [...u,...v]){
    const from=x*ax+z*az,move=dx*ax+dz*az,r=radius(u,ax,az)+radius(v,ax,az)
    if(!start&&r-Math.abs(from)<depth){
      depth=r-Math.abs(from);nx=from<0?-ax:ax;nz=from<0?-az:az
    }
    if(Math.abs(move)<1e-7){
      if(Math.abs(from)>r)return null
      continue
    }
    const side=Math.sign(move),enter=(from-side*r)/move
    if(enter>start){start=enter;nx=side*ax;nz=side*az}
    end=Math.min(end,(from+side*r)/move)
    if(start>end)return null
  }
  if(dx*nx+dz*nz<=0)return null
  return {t:start,nx,nz,depth:start?0:Math.max(0,depth)}
}

function normalSpeed(s,nx,nz){
  const x=Math.sin(s.heading),z=-Math.cos(s.heading)
  const along=(s.speed||0)*(x*nx+z*nz)+(s.lateral||0)*(x*nz-z*nx)
  return Math.max(-speed(s),Math.min(speed(s),along))
}
const round=n=>Math.round(n*1000)/1000
function message(a,b,x,z,nx,nz,rx,rz,closing,kick,launch=0){
  return {op:'bump',life:a.life,peerLife:b.life,walking:!!a.walking,otherWalking:!!b.walking,
    x:round(x),z:round(z),nx:round(nx),nz:round(nz),rx:round(rx),rz:round(rz),
    closing:round(closing),kick:round(kick),launch:round(launch)}
}
export function contact(prev,a,b,motion,otherAge,prior=null){
  if(!motion||!active(b))return null
  const {dx,dz,vx,vz,dt}=motion,x=b.x-prev.x,z=b.z-prev.z
  if(Math.abs(x)>12+Math.abs(dx)+Math.abs(prior?.dx||0)||Math.abs(z)>12+Math.abs(dz)+Math.abs(prior?.dz||0))return null
  // For two moving sockets, sweep only the time their recorded segments
  // share. The next packet covers the rest. Idle bodies stay at their anchor.
  let start=0,span=1,bSpan=0,tail=0
  const moving=prior?.dt>0&&dt>0&&otherAge<300&&speed(b)>.1
  if(moving){
    // Relative to this segment's end, either actor's packet can be newer.
    const lo=Math.max(-dt,-otherAge-prior.dt),hi=Math.min(0,-otherAge)
    if(hi<=lo)return null
    start=1+lo/dt;span=(hi-lo)/dt;bSpan=(hi-lo)/prior.dt;tail=(-otherAge-hi)/prior.dt
  }else if(otherAge<0)return null
  const mx=(prior?.dx||0)*bSpan,mz=(prior?.dz||0)*bSpan
  const endX=b.x-(prior?.dx||0)*tail,endZ=b.z-(prior?.dz||0)*tail
  const u=axes(a),v=axes(b)
  const hit=sweep(endX-prev.x-mx-dx*start,endZ-prev.z-mz-dz*start,dx*span-mx,dz*span-mz,u,v)
  if(!hit)return null
  const {nx,nz,depth}=hit,A=body(a),B=body(b)
  const at=start+hit.t*span,back=tail+bSpan*(1-hit.t)
  const floor=prev.y+motion.dy*at,otherFloor=b.y-(prior?.dy||0)*back
  const ay=floor+(prev.jump||0)+motion.dj*at,by=otherFloor+(b.jump||0)-(prior?.dj||0)*back
  if(Math.abs(floor-otherFloor)>2.4||ay>=by+B.height-.06||by>=ay+A.height-.06)return null
  const va=vx*nx+vz*nz,vb=moving?prior.vx*nx+prior.vz*nz:otherAge>400?0:normalSpeed(b,nx,nz)
  const closing=va-vb
  if(closing<.12)return null
  const ax=prev.x+dx*at,az=prev.z+dz*at,bx=endX-mx*(1-hit.t),bz=endZ-mz*(1-hit.t)
  const split=B.kg/(A.kg+B.kg)
  const first=(kick,launch=0,rx=0,rz=0)=>message(a,b,ax-nx*depth*split,az-nz*depth*split,-nx,-nz,rx,rz,closing,kick,launch)
  const second=(kick,launch=0,rx=0,rz=0)=>message(b,a,bx+nx*depth*(1-split),bz+nz*depth*(1-split),nx,nz,rx,rz,closing,kick,launch)
  if(a.walking&&b.walking){
    const shove=Math.min(5.6,.72+.53*closing)
    return {at,one:first(shove),two:second(shove)}
  }
  if(a.walking||b.walking){
    // Running into the side of a stationary car cannot launch a pedestrian.
    const car=Math.max(0,a.walking?-vb:va),hard=car>=3.4
    const launch=hard?Math.min(8.4,Math.max(1.65,car*.34)):0
    const shove=hard?Math.min(18,car*.9):Math.min(4,.9+closing*.65)
    const drag=hard?car*.045:0
    const foot=a.walking?first(shove,launch):second(shove,launch)
    // Deflect a struck walker off the nearer side of the bonnet.
    if(hard)foot.side=Math.sign((bz-az)*nx-(bx-ax)*nz)||1
    return a.walking?{at,one:foot,two:second(drag)}:{at,one:first(drag),two:foot}
  }
  // The midpoint of the bodies' shared width gives both drivers the same
  // lever arm and contact point. A glancing blow transfers some force to spin.
  const left=radius(u,-nz,nx),right=radius(v,-nz,nx),offset=(bz-az)*nx-(bx-ax)*nz
  const ra=(Math.max(-left,offset-right)+Math.min(left,offset+right))*.5,rb=ra-offset
  const arm=radius(u,nx,nz)-depth*.5
  const cx=ax+nx*arm-nz*ra,cz=az+nz*arm+nx*ra
  const restitution=.42*Math.min(1,closing/10)
  const impulse=(1+restitution)*closing/(1/A.kg+1/B.kg+ra*ra/bodies[a.type].inertia+rb*rb/bodies[b.type].inertia)
  return {at,one:first(impulse/A.kg,0,cx-ax,cz-az),two:second(impulse/B.kg,0,cx-bx,cz-bz)}
}
