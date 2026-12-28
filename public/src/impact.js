// Short-lived rigid-body motion runs at the same substep as the player's car.
// Traffic owns lane following again once the vehicle has coasted back to it.
import {specs,rollWheels} from './actors.js'
import {placePedestrian} from './terrain.js'
import {bumpPedestrian,shoveWalker} from './walker-bump.js'
import {vehicleField} from './fleet.js'
import {touchesStone} from './hanyang-path.js'
import {clamp,closestSegment,distance,lerpAngle,smooth} from './math.js'

export const mass={compact:1010,sedan:1480,sport:1460,suv:1940,truck:2320,bus:11000,
  rexton:2110,x5:2260,sportage:1595,countryman:1650,morning:930,...vehicleField('mass')}
const inertia=v=>mass[v.type]*(specs[v.type].length**2+specs[v.type].width**2)/12
function axes(v){
  const x=Math.sin(v.heading),z=-Math.cos(v.heading),s=specs[v.type]
  return [[x,z,s.length/2],[-z,x,s.width/2]]
}
function velocity(v){
  if(v.impact)return [v.impact.vx,v.impact.vz]
  const [[x,z]]=axes(v),s=v.speed||0,l=v.lateral||0
  return [s*x-l*z,s*z+l*x]
}

function extent(axes,x,z){
  return Math.abs(axes[0][0]*x+axes[0][1]*z)*axes[0][2]+Math.abs(axes[1][0]*x+axes[1][1]*z)*axes[1][2]
}

// The minimum translation axis is the impact normal. The midpoint of the
// overlapping tangent intervals gives a lever arm for oblique impacts.
function contact(a,b,next){
  const u=axes({...next,type:a.type}),v=axes(b)
  const dx=b.x-next.x,dz=b.z-next.z
  let depth=Infinity,nx=0,nz=0
  for(const [x,z] of [...u,...v]){
    const d=x*dx+z*dz,overlap=extent(u,x,z)+extent(v,x,z)-Math.abs(d)
    if(overlap<depth){
      depth=overlap
      nx=d<0?-x:x;nz=d<0?-z:z
    }
  }
  const ar=extent(u,-nz,nx),br=extent(v,-nz,nx),offset=dz*nx-dx*nz
  const side=(Math.max(-ar,offset-br)+Math.min(ar,offset+br))*.5
  const length=extent(u,nx,nz)-depth*.5
  return {nx,nz,depth,x:next.x+length*nx-side*nz,z:next.z+length*nz+side*nx}
}

export function dent(v,x,z,nx,nz,strength){
  if(strength<2.25)return
  // The mesh stores only four dents, so repeat impacts on one already crushed
  // corner must still count. Parking bumps cannot start a fire.
  if(strength>5&&!v.wreck){
    v.crush=(v.crush||0)+Math.min(.66,(strength-5)*.024)
    if(v.crush>=.63)v.smoking=true
  }
  const c=Math.cos(v.heading),s=Math.sin(v.heading)
  const spec=specs[v.type],rx=x-v.x,rz=z-v.z
  const a=clamp(c*rx+s*rz,-spec.width/2,spec.width/2)
  const b=clamp(-s*rx+c*rz,-spec.length/2,spec.length/2)
  const amount=clamp((strength-1.45)*.045,.04,.66)
  const dx=(c*nx+s*nz)*amount,dz=(-s*nx+c*nz)*amount
  const d=v.damage??=[]
  for(let i=0;i<d.length;i+=4){
    if(Math.hypot(a-d[i],b-d[i+1])>.81)continue
    const vx=d[i+2]+dx,vz=d[i+3]+dz,k=Math.min(1,.66/Math.max(.001,Math.hypot(vx,vz)))
    d[i+2]=vx*k;d[i+3]=vz*k
    return
  }
  if(d.length===16){
    let smallest=0
    for(let i=4;i<16;i+=4)if(Math.hypot(d[i+2],d[i+3])<Math.hypot(d[smallest+2],d[smallest+3]))smallest=i
    if(Math.hypot(d[smallest+2],d[smallest+3])>amount)return
    d.splice(smallest,4)
  }
  d.push(a,b,dx,dz)
}

function spinUp(v,point,fx,fz){
  const [vx,vz]=velocity(v)
  const torque=((point.x-v.x)*fz-(point.z-v.z)*fx)/inertia(v)
  const spin=clamp((v.impact?.spin||v.spin||0)+torque,-3.7,3.7)
  return {vx:vx+fx/mass[v.type],vz:vz+fz/mass[v.type],spin,age:0}
}
function pushDriver(p,state){
  const s=Math.sin(p.heading),c=Math.cos(p.heading)
  p.speed=clamp(state.vx*s-state.vz*c,-22,62)
  p.lateral=clamp(state.vx*c+state.vz*s,-24,24)
  p.spin=state.spin
}
function flash(p,point,strength){
  p.shock=Math.max(p.shock||0,Math.min(1,strength*.072))
  if(strength<2.3||p.cooldown>0)return
  p.cooldown=.22
  p.emit('impact')
  p.shower={x:point.x,z:point.z,y:p.w.height(point.x,point.z)+(p.lift||0)+.62,age:0,size:Math.min(1,strength/14)}
}

// Both endpoints here are what the two people can see this frame. Sweep
// short substeps so slow rendering or interpolation cannot skip a side hit.
export function occupiedContact(p,b,from,prior){
  if(!from||!prior||p.life!==from.life||b.life!==prior.life||b.type!==prior.type||
    Math.abs(p.y-b.y)>2.35||Math.abs((p.lift||0)-(b.lift||0))>2.6)return null
  const ax=p.x-from.x,az=p.z-from.z,bx=b.x-prior.x,bz=b.z-prior.z
  const dx=ax-bx,dz=az-bz
  if(Math.abs(p.x-b.x)>12+Math.abs(dx)||Math.abs(p.z-b.z)>12+Math.abs(dz)||
    Math.hypot(ax,az)>14||Math.hypot(bx,bz)>18)return null
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.40))
  const still=b.solid===false||b.life===undefined
  const [vx,vz]=velocity(p),[wx,wz]=still?[0,0]:velocity(b)
  for(let i=1;i<=steps;i++){
    const t=i/steps
    const a={x:from.x+ax*t,z:from.z+az*t,heading:lerpAngle(from.heading,p.heading,t)}
    const other={x:prior.x+bx*t,z:prior.z+bz*t,heading:lerpAngle(prior.heading,b.heading,t),type:b.type}
    const {depth,x,z,nx,nz}=contact(p,other,a)
    if(depth<0)continue
    const gap=depth+(dx*nx+dz*nz)*(1-t)
    if(gap<0)return null
    const closing=(vx-wx)*nx+(vz-wz)*nz
    if(closing<=.01&&dx*nx+dz*nz<=.001)return null
    const ra=(x-a.x)*nz-(z-a.z)*nx,rb=(x-other.x)*nz-(z-other.z)*nx
    const compliance=1/mass[p.type]+ra*ra/inertia(p)+(still?0:1/mass[b.type]+rb*rb/inertia(b))
    const kick=Math.max(0,closing)*(1+.42*clamp(closing/10,0,1))/(mass[p.type]*compliance)
    return {t,gap,block:Math.max(0,Math.min(closing,vx*nx+vz*nz)),
      life:p.life,peerLife:b.life,walking:false,otherWalking:false,closing:Math.max(0,closing),kick,launch:0,
      nx:-nx,nz:-nz,x:p.x-gap*nx,z:p.z-gap*nz,rx:x-a.x,rz:z-a.z}
  }
  return null
}

// Contact can last longer than the sound / damage cooldown. Enforce the
// surface every frame while allowing tangential movement and backing away.
export function holdContact(p,hit){
  const {nx,nz,block,gap}=hit
  p.separate(nx,nz,gap+.012)
  if(block<=0)return
  const s=Math.sin(p.heading),c=Math.cos(p.heading)
  p.speed+=block*(nx*s-nz*c)
  p.lateral+=block*(nx*c+nz*s)
}

export function strikeVehicle(p,b,next){
  if(Math.abs((p.lift||0)-(b.lift||0))>=2.4)return
  const point=contact(p,b,next),{nx,nz,x,z}=point
  const [ax,az]=velocity(p),[bx,bz]=velocity(b)
  const approach=(ax-bx)*nx+(az-bz)*nz
  if(approach<=0)return
  const ra=(x-p.x)*nz-(z-p.z)*nx,rb=(x-b.x)*nz-(z-b.z)*nx
  const compliance=1/mass[p.type]+1/mass[b.type]+ra*ra/inertia(p)+rb*rb/inertia(b)
  const impulse=(1+.35*smooth(1,12,approach))*approach/compliance
  const friction=clamp(((az-bz)*nx-(ax-bx)*nz)*.14/compliance,-impulse*.23,impulse*.23)
  const fx=impulse*nx-friction*nz,fz=impulse*nz+friction*nx
  pushDriver(p,spinUp(p,point,-fx,-fz))
  b.impact=spinUp(b,point,fx,fz)
  b.braking=true;b.pass=null;b.speed=0
  dent(p,x,z,-nx,-nz,impulse/mass[p.type])
  dent(b,x,z,nx,nz,impulse/mass[b.type])
  flash(p,point,Math.max(approach*.65,impulse/mass[p.type]))
  p.pursuit?.report('car',approach/21)
}

// Cannon hits feed the same bounded slide, dent and ignition paths as crashes.
export function shellImpact(v,point,[dx,,dz]){
  const force=Math.min(21000,mass[v.type]*14)
  v.impact=spinUp(v,point,dx*force,dz*force)
  v.braking=true;v.pass=null;v.speed=0
  dent(v,point.x,point.z,dx,dz,32)
}

// The room sends a mirrored impulse to each driver. Apply it once to the
// owned body only. Its next ordinary movement update carries the result.
export function applyBump(p,m){
  if(!p||p.life!==m.life||p.walking!==m.walking||p.flight||p.fall||p.demo||p.wreck||p.impact?.launched)return false
  const {nx,nz,x,z,rx,rz,closing,kick,launch}=m
  if(![nx,nz,x,z,rx,rz,closing,kick,launch].every(Number.isFinite)||
    Math.abs(Math.hypot(nx,nz)-1)>.003||Math.hypot(rx,rz)>12||closing<0||closing>221||
    kick<0||kick>320||launch<0||launch>8.4||typeof m.otherWalking!=='boolean')return false
  const gap=(x-p.x)*nx+(z-p.z)*nz
  if(Math.hypot(x-p.x,z-p.z)>Math.min(35,3+.45*Math.hypot(p.speed,p.lateral||0)))return false
  if(p.walking){
    p.separate(nx,nz,Math.min(3,gap+.035))
    const side=launch&&Math.abs(m.side)===1?m.side*Math.min(5.6,kick*.4):0
    if(!shoveWalker(p,nx*kick-nz*side,nz*kick+nx*side,launch))return false
    p.shock=Math.max(p.shock,launch?.45:Math.min(.18,.03+kick*.022))
    p.emit(launch?'impact':'bump')
  }else if(m.otherWalking){
    if(!kick)return false
    p.speed*=.955;p.lateral*=.955
    p.shock=Math.max(p.shock,.13)
    p.pursuit?.report('person',kick/.495)
    if(p.cooldown<=0){p.emit('impact');p.cooldown=.21}
  }else{
    p.separate(nx,nz,Math.min(30,gap+.04))
    const [vx,vz]=velocity(p),approach=-vx*nx-vz*nz
    const point={x:p.x+rx,z:p.z+rz},force=kick*mass[p.type]
    pushDriver(p,spinUp(p,point,nx*force,nz*force))
    dent(p,point.x,point.z,nx,nz,kick)
    flash(p,point,Math.max(closing*.65,kick))
    if(approach>0)p.pursuit?.report('car',Math.min(closing,approach)/21)
  }
  return true
}

export function strikeWall(p,next){
  const [vx,vz]=velocity(p),v=Math.hypot(vx,vz)
  if(v<.5){p.speed=0;p.lateral=0;p.spin=0;return}
  const [[fx,fz,l],[,,half]]=axes(p)
  let nx=vx/v,nz=vz/v,point={x:p.x+nx*l,z:p.z+nz*l},best=Infinity
  // Find the physical edge, preserving the component parallel to a wall.
  for(const d of [l-half,0,half-l]){
    const cx=next.x+fx*d,cz=next.z+fz*d,b=p.w.hitBuilding(cx,cz,half+.15)
    if(!b)continue
    const ring=b.ring
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const q=closestSegment(cx,cz,ring[i],ring[i+1],ring[j],ring[j+1])
      if(q.d>=best||q.d<.001)continue
      const dx=(q.x-cx)/q.d,dz=(q.z-cz)/q.d
      if(vx*dx+vz*dz<=0)continue
      best=q.d;nx=dx;nz=dz;point=q
    }
  }
  const closing=Math.max(.1,vx*nx+vz*nz)
  const lever=(point.x-p.x)*nz-(point.z-p.z)*nx
  const j=closing*1.28/(1/mass[p.type]+lever*lever/inertia(p))
  const kick=spinUp(p,point,-nx*j,-nz*j)
  kick.vx*=.77;kick.vz*=.77
  pushDriver(p,kick)
  dent(p,point.x,point.z,-nx,-nz,closing)
  flash(p,point,closing)
}

function vehicleClear(w,v,x,z,heading) {
  const s=specs[v.type],d=s.length*.5-s.width*.44
  for(const k of [-1,-.5,0,.5,1]){
    const px=x+k*d*Math.sin(heading),pz=z-k*d*Math.cos(heading),r=s.width*.44
    if(w.blocked(px,pz,r,v.lift)||w.viaducts?.collision(px,pz,r,v.lift||0))return false
  }
  return true
}
function slide(p,v,dt,blocked){
  const h=v.impact
  if(!h)return
  h.age+=dt
  let x,z,yaw
  const glide=h.age<.85||Math.hypot(h.vx,h.vz)>.8
  if(glide){
    x=v.x+h.vx*dt;z=v.z+h.vz*dt;yaw=v.heading+h.spin*dt
    const damping=Math.exp(-dt*(v.type==='bus'?2.85:1.86))
    h.vx*=damping;h.vz*=damping;h.spin*=Math.exp(-dt*2.45)
    v.roll=clamp(h.spin*.055,-.18,.18)
    v.pitch=-Math.sin(h.age*16)*Math.exp(-h.age*4)*.07
  }else if(!v.path){
    v.speed=0;v.impact=null;v.braking=false;v.roll=0;v.pitch=0
    return
  }else{
    if(!h.goal){
      const snap=v.path.project(v.x,v.z,Math.max(0,v.at-26),v.at+50)
      const at=snap.pos<0?v.at:snap.pos
      h.goal={...v.path.sample(at),at}
    }
    const q=h.goal,d=distance(q,v)
    const t=Math.min(1,dt*3.8/(d||1))
    x=v.x+(q.x-v.x)*t;z=v.z+(q.z-v.z)*t;yaw=lerpAngle(v.heading,q.heading,Math.min(1,dt*4.1))
    if(d<.11&&Math.cos(yaw-q.heading)>.997){
      if(blocked(v,q.x,q.z,q.heading)||!vehicleClear(p.w,v,q.x,q.z,q.heading))return
      Object.assign(v,q,{speed:0,impact:null,hold:.25,roll:0,pitch:0,stuck:0})
      return
    }
  }
  const isBlocked=blocked(v,x,z,yaw)
  if(isBlocked||!vehicleClear(p.w,v,x,z,yaw)){
    if(glide){h.vx*=-.16;h.vz*=-.16;h.spin*=-.27}
    if(!glide&&h.age>4&&distance(p,v)>95&&vehicleClear(p.w,v,h.goal.x,h.goal.z,h.goal.heading)&&
      !blocked(v,h.goal.x,h.goal.z,h.goal.heading)){
      Object.assign(v,h.goal,{speed:0,impact:null,hold:.6,roll:0,pitch:0})
    }
    return
  }
  rollWheels(v,(x-v.x)*Math.sin(yaw)-(z-v.z)*Math.cos(yaw))
  v.x=x;v.z=z;v.heading=yaw;v.speed=glide?Math.hypot(h.vx,h.vz):0
}

function personHit(p,v){
  if(p.walking||v.impact||Math.abs((p.lift||0)-(v.lift||0))>=2.4)return
  const dx=v.x-p.x,dz=v.z-p.z,s=Math.sin(p.heading),c=Math.cos(p.heading),spec=specs[p.type]
  const fore=dx*s-dz*c,side=dx*c+dz*s
  if(Math.abs(fore)>spec.length*.5+.28||Math.abs(side)>spec.width*.5+.28)return
  const speed=Math.hypot(p.speed,p.lateral)
  if(speed<3.4||fore*p.speed+side*p.lateral<0)return
  const [vx,vz]=velocity(p)
  const drift=Math.sign(side||1)*Math.min(4.9,speed*.22)
  const k=Math.min(.8,18/speed)
  const launch=clamp(speed*.34,1.65,8.4)
  knockBack(v,vx*k+drift*c,vz*k+drift*s,launch,side)
  p.speed*=.955
  p.pursuit?.report('person',speed/11)
  p.shock=Math.max(p.shock,.13)
  if(p.cooldown<=0){p.emit('impact');p.cooldown=.21}
}
function knockBack(v,vx,vz,launch,side){
  v.impact={age:0,vx,vz,vy:launch,flight:launch*2/12.6,
    tilt:0,air:0,originalHeading:v.heading,side:Math.sign(side||1)}
  v.jump=0;v.stride=0
  v.heading=Math.atan2(vx,-vz)
}
// Resolve one hit at maximum extension. Online players only see the animation.
export function strikePedestrian(p,kick){
  const s=Math.sin(p.heading),c=Math.cos(p.heading)
  let target,side,nearest=kick?1.34:1.06
  for(const v of p.traffic?.people||[]){
    if(v.impact||Math.abs(v.y-p.y)>.65)continue
    const dx=v.x-p.x,dz=v.z-p.z,d=Math.hypot(dx,dz),across=dx*c+dz*s
    if(d>=nearest||dx*s-dz*c<.28||Math.abs(across)>.47)continue
    if(p.w.blocked(p.x+dx*.5,p.z+dz*.5,.12,p.lift))continue
    target=v;side=across;nearest=d
  }
  if(!target)return
  const force=kick?4.1:2.6
  knockBack(target,s*force,-c*force,kick?1.7:.92,side)
  p.emit('bump')
  p.pursuit?.report('person',.5)
}
function tumble(p,v,dt){
  const h=v.impact
  h.age+=dt
  h.vy-=12.6*dt
  v.jump=Math.max(0,v.jump+h.vy*dt)
  const x=v.x+h.vx*dt,z=v.z+h.vz*dt
  if(!p.w.blocked(x,z,.28,v.lift)&&!p.w.viaducts?.collision(x,z,.28,v.lift||0)){v.x=x;v.z=z}
  else {h.vx*=-.18;h.vz*=-.18}
  const k=Math.exp(-dt*(v.jump>0?.52:7.5))
  h.vx*=k;h.vz*=k
  h.air=smooth(0,.18,h.age)*(1-smooth(h.flight+.02,h.flight+.55,h.age))
  h.tilt=-1.48*smooth(0,Math.max(.3,h.flight*.80),h.age)*(1-smooth(h.flight+.52,h.flight+1.42,h.age))
  v.phase=(v.phase||0)+dt*4.5
  if(h.age>h.flight+1.48){
    v.impact=null;v.jump=0;v.stride=.5;v.heading=h.originalHeading
    if(v.s)v.t=clamp((v.x-v.s.ax)*v.s.dx+(v.z-v.s.az)*v.s.dz,0,v.s.d)
  }
}

export function restoreBody(v){
  v.smoking=false;v.crush=0;v.ignition=0;v.wreck=null;v.damage=[]
}

function combustion(p,v,dt){
  if(!v.smoking||v.fall||v.flight||v.demo)return
  if(v.wreck){
    v.wreck.age+=dt
    if(v.wreck.age<2.8)return
    restoreBody(v)
    if(v===p){
      p.relocate(p.lastSafe,p.lastSafe?.heading)
      p.emit('recovered','차량 교체 · 안전한 도로로 복귀했습니다')
    }else if(p.traffic?.cars?.includes(v))v.done=true
    return
  }
  if(!v.ignition&&v===p)p.emit('hint','차체 손상 · T 또는 차고에서 수리하세요')
  if(v.crush<1){v.ignition=-1;return}
  v.ignition=Math.max(v.ignition||0,0)+dt
  if(v.ignition<1.15)return
  explodeVehicle(p,v)
}
export function explodeVehicle(p,v){
  if(v.wreck)return
  v.smoking=true;v.crush=Math.max(1,v.crush||0)
  v.wreck={age:0};v.impact=null;v.speed=0;v.spin=0;v.lateral=0
  v.throttle=0;v.boosting=false;v.drifting=false;v.skid=0;v.siren=false
  if(v===p||distance(v,p)<74){
    p.shock=Math.max(p.shock,v===p?.85:.25)
    p.emit('explode',v===p?'차량 폭발 · 잠시 후 도로로 복귀합니다':undefined)
  }
}

export function tickImpacts(p,dt,overlap){
  p.shock*=Math.exp(-dt*6.7)
  combustion(p,p.walking?p.car||p:p,dt)
  if(p.shower&&(p.shower.age+=dt)>.72)p.shower=null
  const t=p.traffic
  if(!t)return
  const blocked=(car,x,z,heading)=>{
    const next={x,z,heading,type:car.type,lift:car.lift||0}
    const player=p.walking?p.car:p
    if(player&&Math.abs(next.lift-(player.lift||0))<2.4&&overlap(next,player,-.07))return true
    const hit=v=>v!==car&&Math.abs(next.lift-(v.lift||0))<2.4&&overlap(next,v,-.07)
    return t.near.some(hit)||t.parked.some(hit)
  }
  for(const list of [t.near,t.parked])for(const v of list){
    if(!v.wreck&&Math.abs(v.x+182)<12&&Math.abs(v.z-676)<11&&
      touchesStone(v.x,v.z,v.heading,v.lift||0,specs[v.type].width,specs[v.type].length))explodeVehicle(p,v)
    if(v.smoking)combustion(p,v,dt)
    if(!v.impact||v.wreck)continue
    slide(p,v,dt,blocked)
    v.lift=p.w.viaducts?.surface(v.x,v.z,v.lift??0,v.heading)||0
    v.y=p.w.height(v.x,v.z)+v.lift
  }
  for(const v of t.people||[]){
    if(v.impact){tumble(p,v,dt);placePedestrian(p.w,v)}
    else if(p.walking){
      if(bumpPedestrian(p,v)&&p.impact)p.emit('bump')
    }
    else if(Math.abs(v.x-p.x)<7&&Math.abs(v.z-p.z)<7)personHit(p,v)
  }
}
