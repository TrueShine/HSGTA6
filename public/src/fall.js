import {clamp,damp} from './math.js'
import {specs} from './actors.js'
import {catchLoopFall} from './loop.js'

const gravity=9.81

function splash(p,f,x=p.x,z=p.z){
  f.mode='sinking';f.time=0;f.vy=0
  f.waterX=x;f.waterZ=z;f.waterY=p.w.height(x,z)
  p.y=f.waterY;p.shock=.17
  p.emit('splash')
}

// Check the proposed move before ordinary wall response. At a guardrail,
// use the component across the rail, so a fast car following a curve stays on it.
export function tryFall(p,next,dt,block='',roofEdge=false){
  if(p.fall||p.flight||p.demo||p.walking||dt<=0||block==='boundary'||block==='traffic')return false
  const dx=next.x-p.x,dz=next.z-p.z,step=Math.hypot(dx,dz)
  if(step<.00001)return false
  let vx=dx/dt,vz=dz/dt,vy=0,shore=null
  const w=p.w,ground=w.height(next.x,next.z),lift=p.lift||0
  const drop=p.y-ground
  if(!roofEdge){
    if(lift>1.65){
      if(block&&block!=='building')return false
      const deck=w.viaducts?.nearestDeck(p.x,p.z,.25,null,-1)
      if(!deck||Math.abs(deck.lift-lift)>2.5||drop<1.4)return false
      const span=deck.s,side=(p.z-span.az)*span.dx-(p.x-span.ax)*span.dz
      const outward=(vz*span.dx-vx*span.dz)*Math.sign(side)
      if(outward<6||!block&&w.viaducts.surface(next.x,next.z,lift,p.heading)>1.15)return false
      if(w.viaducts.surface(next.x+.35*vx,next.z+.35*vz,lift,p.heading)>1.15)return false
      if(w.hitBuilding?.(next.x,next.z,.7,p.y))return false
      vy=2.4
    }else if(block==='water'&&drop<1.25){
      // The bumper reaches the shoreline before the centre of a bus or car.
      // Find the first wet point in its path and carry the nose into the water.
      const reach=(specs[p.type]?.length??5)*.5+.5
      let distance=0
      while(distance<=reach&&!w.wet(next.x+dx/step*distance,next.z+dz/step*distance,0))distance+=.25
      if(distance>reach)return false
      const speed=Math.max(step/dt,distance*2.5)
      vx=dx/step*speed;vz=dz/step*speed
      shore={x:next.x+dx/step*distance,z:next.z+dz/step*distance}
    }else{
      if(block&&block!=='water'||drop<1.25)return false
      // A low approach still has an asphalt surface above the terrain DEM.
      // Measure the actual step to the next surface on the vehicle's level.
      const rise=w.viaducts?.surface(next.x,next.z,lift,p.heading)??0
      if(drop-rise<Math.max(1.25,step*.85))return false
    }
  }
  const f=p.fall={mode:'air',time:0,vx,vz,vy,waterY:0}
  p.x=next.x;p.z=next.z;p.drifting=false;p.skid=0;p.boosting=false
  p.driftLoad=0;p.driftDirection=0;p.throttle=0;p.braking=false
  if(shore)splash(p,f,shore.x,shore.z)
  return true
}

function stepFall(p,dt){
  const f=p.fall,w=p.w
  const from={x:p.x,y:p.y,z:p.z}
  f.time+=dt
  const x=p.x+f.vx*dt,z=p.z+f.vz*dt
  if(!w.inside||w.inside(x,z)){p.x=x;p.z=z}
  else{f.vx=0;f.vz=0;p.speed=0}
  if(f.mode==='sinking'){
    const drag=Math.exp(-2.1*dt)
    f.vx*=drag;f.vz*=drag;p.speed*=drag
    p.y=f.waterY-Math.min(3.5,.55*f.time+.55*f.time*f.time)
    p.pitch=damp(p.pitch||0,-.29,2,dt)
    p.roll=damp(p.roll||0,.12,1.3,dt)
    if(f.time>=2.7){
      p.fall=null;p.relocate(p.lastSafe,p.lastSafe?.heading)
      p.emit('recovered','안전한 도로로 복귀했습니다')
    }
    return
  }
  const previousY=p.y
  p.y+=f.vy*dt-.5*gravity*dt*dt;f.vy-=gravity*dt
  const ground=w.height(p.x,p.z)
  p.lift=Math.max(0,p.y-ground)
  if(catchLoopFall(p,from,specs[p.type])&&(p.flight||p.y>ground+.02))return
  if(Number.isFinite(f.pitchRate)){
    p.pitch+=f.pitchRate*dt
    f.pitchRate*=Math.exp(-.55*dt)
  }else p.pitch=damp(p.pitch||0,clamp(f.vy*.014,-.28,.08)*Math.sign(p.speed),2.5,dt)
  if(f.vy>0)return
  const deck=w.viaducts?.nearestDeck(p.x,p.z,0,null,-1)
  let rise=0
  if(deck&&ground+deck.lift<=previousY+.06)rise=w.viaducts.surface(p.x,p.z,deck.lift,p.heading)
  if(p.y>ground+rise)return
  if(w.wet?.(p.x,p.z,rise)){splash(p,f);return}
  p.fall=null;p.y=ground+rise;p.lift=rise;p.pitch=0;p.roll=0
  if(f.loop){
    // The car can be pointing upside down when it loses grip. Project its
    // landing velocity into the upright body axes before traction resumes.
    const s=Math.sin(p.heading),c=Math.cos(p.heading)
    p.speed=f.vx*s-f.vz*c;p.lateral=f.vx*c+f.vz*s
  }
  p.speed*=.78;p.lateral*=.65;p.shock=clamp(-f.vy*.015,.06,.35)
  p.emit('fallLand')
}

export function updateFall(p,dt){
  // Resolve a narrow deck or shore even on slower mobile frames.
  while(dt>1e-9&&p.fall){
    const step=Math.min(dt,1/60)
    stepFall(p,step);dt-=step
  }
}
