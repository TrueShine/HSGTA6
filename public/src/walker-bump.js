import {clamp,smooth} from './math.js'
import {placePedestrian} from './terrain.js'

export function shoveWalker(p,vx,vz,launch=0){
  if(!p.walking||p.fall||p.wreck||![vx,vz,launch].every(Number.isFinite))return false
  if(p.impact?.launched&&launch<=0)return false
  const speed=Math.hypot(vx,vz),scale=Math.min(1,22/(speed||1))
  launch=clamp(launch,0,8.4)
  if(!speed&&!launch)return false
  p.impact={vx:vx*scale,vz:vz*scale,age:0,air:0,tilt:0,
    side:Math.sign(vx*Math.cos(p.heading)+vz*Math.sin(p.heading))||1,
    duration:launch?2*launch/13.8+.32:clamp(.10+speed*.012,.11,.20),launched:launch>0}
  if(launch>0)p.vy=Math.max(p.vy||0,launch)
  p.speed=0;p.stride=0
  return true
}

export function walkImpact(p,dt){
  const h=p.impact
  if(!p.walking||!h)return false
  h.age+=dt
  const airborne=p.jump>0||p.vy>0
  const drag=h.launched&&airborne?.85:7
  const decay=Math.exp(-dt*drag),travel=(1-decay)/drag
  // A fast throw still checks for walls and parked cars throughout the step.
  const steps=Math.max(1,Math.ceil(travel*Math.hypot(h.vx,h.vz)/.18))
  for(let i=0;i<steps;i++){
    const x=p.x+h.vx*travel/steps,z=p.z+h.vz*travel/steps
    if(h.vx&&p.canStand(x,p.z))p.x=x
    else h.vx=0
    if(h.vz&&p.canStand(p.x,z))p.z=z
    else h.vz=0
  }
  h.vx*=decay;h.vz*=decay
  if(airborne){
    p.jump=Math.max(0,p.jump+p.vy*dt-6.9*dt*dt)
    p.vy-=13.8*dt
    if(!p.jump){p.vy=0;p.phase=0;p.emit('land')}
  }
  h.air=h.launched?smooth(0,.45,p.jump):0
  const recovery=h.launched?.30:.08
  h.tilt=-(h.launched?1.22:.15)*smooth(0,h.launched?.22:.045,h.age)*
    (1-smooth(h.duration-recovery,h.duration,h.age))
  if(h.age>=h.duration&&(!h.launched||!p.jump))p.impact=null
  return true
}

const shoulderWidth=.66
export function bumpPedestrian(p,v){
  if(!p.walking||p.fall||p.wreck||v.impact||p.impact?.launched)return false
  const dx=v.x-p.x,dz=v.z-p.z,distance=Math.hypot(dx,dz)
  if(distance>shoulderWidth+.12||Math.abs((p.y+p.jump)-(v.y+(v.jump||0)))>=1.55){
    v.shoulderContact=false
    return false
  }
  if(distance>=shoulderWidth)return false
  const nx=distance?dx/distance:Math.sin(p.heading),nz=distance?dz/distance:-Math.cos(p.heading)
  const overlap=shoulderWidth-distance
  const closing=(p.speed||0)*(nx*Math.sin(p.heading)-nz*Math.cos(p.heading))-
    (v.speed||0)*(nx*Math.sin(v.heading)-nz*Math.cos(v.heading))
  // Give the resident a small sidestep when the two walkers meet head on.
  const fresh=!v.shoulderContact
  const sidestep=fresh?clamp(closing*.024,0,.14):0
  const ahead=overlap*.55,side=v.dir||1
  const clear=(x,z)=>p.canStand(x,z)&&!p.traffic?.people?.some(q=>q!==v&&
    Math.abs((q.y||0)-v.y)<1.55&&Math.hypot(q.x-x,q.z-z)<.61)
  const nextX=v.x+nx*ahead-nz*sidestep*side,nextZ=v.z+nz*ahead+nx*sidestep*side
  if(clear(nextX,v.z))v.x=nextX
  if(clear(v.x,nextZ))v.z=nextZ
  if(v.s)v.t=clamp((v.x-v.s.ax)*v.s.dx+(v.z-v.s.az)*v.s.dz,0,v.s.d)
  placePedestrian(p.w,v)
  const remaining=Math.max(0,shoulderWidth-((v.x-p.x)*nx+(v.z-p.z)*nz))
  if(p.canStand(p.x-nx*remaining,p.z))p.x-=nx*remaining
  if(p.canStand(p.x,p.z-nz*remaining))p.z-=nz*remaining
  v.shoulderContact=true
  if(fresh&&closing>.2){
    const strength=clamp(.3+closing*.38,.45,2.6)
    shoveWalker(p,-nx*strength,-nz*strength)
  }
  return fresh
}
