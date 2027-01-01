import {clamp,damp,mix,pose,smooth,TAU} from './math.js'
import {rollWheels,specs,vehicleFrame} from './actors.js'
import {roofAt} from './rooftops.js'
import {jetSpawn,linedUp} from './jetfield.js'
import {isAircraft,specialFleet} from './fleet.js'
import {pad} from './rocket-pad.js'

export const takeoffSpeed=type=>type==='fighter'?36:type==='plane'?21:0
export const takeoffHint=type=>'가속을 유지하세요 · '+Math.round(takeoffSpeed(type)*3.6)+' km/h에서 이륙'
export const airStart=type=>type==='fighter'?jetSpawn:({x:pad.start,z:type==='plane'?pad.sprint:986,heading:-Math.PI/2,lift:0})

// Free flight is an arcade mode. The separately staged wall and kickflip
// runs use a fixed course, while here all positions live in the regular world.
const approach=(v,target,step)=>v+clamp(target-v,-step,step)
const clearance=4.8
const ceiling=type=>type==='fighter'?260:150
function surface(w,x,z){
  const deck=w.viaducts?.nearestDeck(x,z,.05,null,-1)
  return deck?w.viaducts.surface(x,z,deck.lift):0
}
function hint(p,message){
  if(p.cooldown>0)return
  p.cooldown=1.6;p.emit('hint',message)
}

export function toggleFlight(p,flip=false){
  const aircraft=isAircraft(p.type),run=takeoffSpeed(p.type),jet=p.type==='fighter'
  if(p.walking||(!aircraft&&p.type!=='roadster')||p.demo||p.fall||p.wreck||aircraft&&flip)return
  const f=p.flight
  if(f){
    if(f.flip>0||f.mode==='stunt')return
    if(flip){
      if(f.height<3||f.mode==='landing'){hint(p,'고도를 3m 이상 확보하세요');return}
      f.flip=1.5;p.emit('kickflip')
    }else{
      f.mode=f.mode==='landing'?'cruise':'landing'
      if(f.mode==='cruise')f.target=clamp(f.height,clearance,ceiling(p.type))
    }
    return
  }
  if(run&&p.speed<run){
    if(jet&&(p.takeoffRoll||p.speed>=0&&linedUp(p))){
      p.takeoffRoll=!p.takeoffRoll;p.departed=false
      p.emit('hint',p.takeoffRoll?'이륙 가속 중 · 제동하면 취소됩니다':'이륙 가속 취소')
      return
    }
    hint(p,takeoffHint(p.type));return
  }
  const overhead=p.w.viaducts?.nearestDeck(p.x,p.z,2.55,null,-1)
  if(overhead&&overhead.lift>p.lift+1.45){hint(p,'고가 아래입니다 · 트인 곳에서 이륙하세요');return}
  const cruise=jet?64:32
  const target=p.roof?Math.min(ceiling(p.type),Math.max(cruise,p.lift+12)):cruise
  p.takeoffRoll=false;p.departed=true
  p.flight={time:0,height:0,vy:jet?9:run?3:aircraft?6:16,target,mode:flip?'stunt':'cruise',flip:0,thrust:1,
    spin:0,launchY:p.y,turn:0}
  p.roof=null
  p.drifting=false;p.driftLoad=0;p.driftDirection=0;p.driftAge=2
  p.skid=0;p.offroad=false;p.boosting=false;p.spin=0;p.lateral=0;p.pitch=0;p.roll=0
  p.emit('liftoff')
}

// The centreline covers the retractable gear and fuselage only. Probe
// the swept panels in the same banked frame as the visible aircraft.
const wingStations=[[2.08,1.54,.65,1.22],[2.28,1.54,3.22,1.35],[3.49,1.60,2.63,1.08],
  [3.68,1.61,3.60,.92],[4.75,1.70,3.62,.72]]
export function fighterWingHit(w,jet){
  const m=vehicleFrame(w,jet)
  for(const sign of [-1,1])for(const [span,h,d,r] of wingStations){
    const u=span*sign
    const x=m[12]+m[0]*u+m[4]*h+m[8]*d
    const y=m[13]+m[1]*u+m[5]*h+m[9]*d
    const z=m[14]+m[2]*u+m[6]*h+m[10]*d
    const block=w.hitBuilding(x,z,r,y)
    if(block)return block
  }
  return null
}

function landingClear(p,lift,collisions,roof){
  if(!roof&&p.hitAt(p.x,p.z,p.heading,lift))return false
  if(!p.traffic)return true
  const here={x:p.x,z:p.z,lift,heading:p.heading,type:p.type}
  for(const group of [p.traffic.near,p.traffic.parked]){
    if(group?.some(v=>collisions(here,v,.42)))return false
  }
  return !p.traffic.people?.some(v=>Math.abs(lift-(v.lift||0))<2.4&&Math.hypot(p.x-v.x,p.z-v.z)<3.2)
}
function touchdown(p,lift,roof){
  p.roof=roof;p.departed=true
  if(takeoffSpeed(p.type))p.speed=clamp(p.speed,0,p.type==='fighter'?22:15)
  p.flight=null;p.lift=lift;p.y=p.w.height(p.x,p.z)+lift
  p.roll=0;p.pitch=0;p.steer=0;p.lateral=0;p.spin=0;p.shock=.07
  if(!roof)p.lastSafe={x:p.x,z:p.z,heading:p.heading,lift}
  p.emit('touchdown',roof?'옥상 착륙 · 정차 후 하차 가능':undefined)
}

// Sweep both ends of the car. Approaching a tall building or the side of
// a bridge arrests forward motion while the altitude controller climbs.
function advance(p,f,dt){
  const w=p.w,angle=p.heading+f.turn*dt,s=Math.sin(angle),c=Math.cos(angle)
  const x=p.x+(s*p.speed+c*p.lateral)*dt,z=p.z+(-c*p.speed+s*p.lateral)*dt
  const spec=specs[p.type],radius=spec.width*.51,span=spec.length*.5-radius
  const wing=p.type==='fighter'&&fighterWingHit(w,{type:p.type,x,z,heading:angle,y:p.y,pitch:p.pitch,roll:p.roll,flight:f})
  for(const d of [-span,0,span]){
    const a=x+s*d,b=z-c*d
    const outside=!w.inside(a,b),block=wing||w.hitBuilding(a,b,radius,p.y+.015)
    const rise=surface(w,a,b),ground=w.height(a,b)
    if(!outside&&!block&&(!rise||ground+rise<p.y+1.55))continue
    if(!outside){
      f.target=clamp(Math.max(f.target,block?block.y+block.height-ground+5:rise+5),clearance,ceiling(p.type))
      if(f.mode==='landing')f.mode='cruise'
    }
    if(Math.abs(p.speed)>4){
      p.shock=.13
      hint(p,outside?'화순읍 경계입니다':'진로에 장애물 · 고도를 높이세요')
    }
    // A fixed-wing aircraft always has forward thrust. Leave room for
    // steering back into the map even if its nose touched the boundary.
    if(outside&&p.type==='fighter')p.heading=angle
    p.speed=0;p.lateral=0
    return
  }
  p.heading=angle;p.x=x;p.z=z
}

export function fly(p,input,dt,collisions){
  const f=p.flight,w=p.w
  f.time+=dt
  const stunt=f.mode==='stunt',landing=f.mode==='landing'
  const gas=landing||input.footBrake?0:input.forward
  p.throttle=Math.abs(gas);p.braking=landing||input.footBrake||p.speed*gas<0
  const jet=p.type==='fighter',plane=!!takeoffSpeed(p.type),heli=p.type==='helicopter'
  if(plane&&gas<0){p.braking=true;p.throttle=0}
  const target=jet?(landing?21:p.braking?33:gas>0?57+gas*(specialFleet.fighter.tuning[0]-57):57):
    plane?(landing?14:p.braking?19:gas>0?34+gas*34:31):gas*(gas>0?(heli?59:83):heli?13:16)
  const accel=jet?(p.braking?27:16):plane?(p.braking?10:7):heli?14:p.braking?38:stunt?3:gas?21:12
  p.speed=approach(p.speed,target,accel*dt)
  const v=Math.abs(p.speed)
  p.steer=damp(p.steer,input.turn,7,dt)
  f.turn=damp(f.turn,p.steer*(jet?1.37:plane?.86:heli?1.42:stunt?.48:1.32)/(1+v*(jet?.009:.014)),6,dt)
  p.lateral=damp(p.lateral,-p.speed*f.turn*.19,5,dt)
  advance(p,f,dt)
  const ground=w.height(p.x,p.z)
  let roof=landing&&w.homes?roofAt(w,p.x,p.z,p.heading,specs[p.type]):null
  if(roof&&p.y<roof.y+roof.height-.01)roof=null
  const lift=roof?roof.y+roof.height-ground:surface(w,p.x,p.z),floor=ground+lift
  let nextY=0,bank=0
  if(stunt){
    const u=Math.min(1,f.time/2.35)
    const arc=4*u*(1-u)
    nextY=mix(f.launchY,floor,u)+10.2*arc*(1-.88*smooth(.8,1,u))
    f.vy=(nextY-p.y)/dt
    bank=TAU*smooth(.075,.92,u)
    p.pitch=.105*Math.sin(TAU*u)
    if(u===1)f.mode='landing'
  }else{
    if(!landing){
      const climb=Number(!!input.sprint)-Number(!!input.brake)
      f.target=clamp(f.target+climb*dt*(jet?51:27),clearance,ceiling(p.type))
    }
    let targetY=landing?floor:Math.max(ground+f.target,floor+clearance)
    if(jet){
      // Start climbing before the nose reaches a mountain. The actual wheels
      // still use the local ground for landing, including on the runway.
      if(!landing){
        const dx=Math.sin(p.heading)*v,dz=-Math.cos(p.heading)*v
        for(const seconds of [.45,1,1.7]){
          const h=w.height(p.x+dx*seconds,p.z+dz*seconds)
          targetY=Math.max(targetY,h+f.target-25*seconds)
        }
      }else targetY=Math.max(targetY,ground+Math.max(0,v-24)*.27)
    }
    const desired=clamp((targetY-p.y)*(jet?2.15:3.5),jet?-23:plane?-7:heli?-11:-21,jet?44:plane?10:heli?13:30)
    f.vy=approach(f.vy,desired,dt*64)
    nextY=p.y+f.vy*dt
    const pitch=plane?Math.atan2(f.vy,Math.max(18,p.speed))+.046:heli?-.16*p.throttle*Math.sign(gas):f.vy*.009-.045*p.throttle
    p.pitch=damp(p.pitch,clamp(pitch,-.23,.31),5,dt)
    if(f.flip>0){
      f.flip=Math.max(0,f.flip-dt)
      bank=TAU*smooth(0,1,1-f.flip/1.5)
    }
  }
  // A flat, fully supported roof is a landing surface. The sides, gables,
  // elevated fittings and non-building barriers remain obstructions.
  const lowY=Math.min(p.y,nextY)
  const block=w.hitBuilding(p.x,p.z,2.3,lowY-.45)||(jet&&fighterWingHit(w,{
    type:p.type,x:p.x,z:p.z,heading:p.heading,y:lowY,pitch:p.pitch,roll:p.roll,flight:f
  }))
  if(block&&block!==roof&&nextY<block.y+block.height+.65){
    nextY=Math.max(nextY,Math.min(p.y,block.y+block.height+.65));f.vy=Math.max(0,f.vy)
    if(f.mode==='landing'){
      f.mode='cruise';f.target=Math.min(ceiling(p.type),Math.max(clearance,nextY-ground+3))
      hint(p,'옥상 가장자리와 구조물을 피해서 착륙하세요')
    }
  }
  if(f.mode==='landing'&&nextY-floor<3.9&&!landingClear(p,lift,collisions,roof)){
    f.mode='cruise';f.target=Math.max(6,lift+6);f.vy=4;nextY=Math.max(nextY,p.y)
    hint(p,'착륙할 공간이 부족합니다 · 위치를 옮겨 주세요')
  }
  if(f.mode==='landing'&&nextY<=floor+.075){
    touchdown(p,lift,roof);return
  }
  // The clearance floor must be lower than the contact threshold. Otherwise
  // the damped descent can hover a few centimetres up forever at high FPS.
  // A rising mountain can overtake a fast aircraft's climb rate. Preserve
  // clearance once airborne, without snapping up on takeoff or on approach.
  const minimum=(plane||heli)&&!landing?Math.min(clearance,f.height):0
  p.y=Math.max(nextY,floor+Math.max(.025,minimum))
  p.lift=p.y-ground;f.height=p.y-floor
  f.spin=damp(f.spin,-f.turn*(jet?1.33*smooth(1,14,f.height):clamp(v*.024,.15,.53)),6,dt)
  p.roll=bank+f.spin
  f.thrust=clamp(.36+Math.max(0,f.vy)*.018+Math.abs(f.turn)*.16+
    (f.flip>0?.28:0)+.58*(1-smooth(0,4,f.height)),.27,1)
  p.boost=clamp(p.boost+dt*.08,0,1)
  rollWheels(p,p.speed*Math.exp(-2.3*f.time)*dt)
}

// An on-board camera needs the car's local up vector even at 90° pitch.
// A world-up look-at would be singular there and flip the horizon.
export function rocketCamera(c,p,yaw,aspect){
  const m=pose(p.x,p.y+.605,p.z,yaw,p.pitch,p.roll)
  const up=c.viewUp=[m[4],m[5],m[6]]
  c.eye=up.map((v,i)=>m[12+i]+v*.54-m[8+i]*1.72)
  c.target=up.map((v,i)=>c.eye[i]-m[8+i]*14-v*(.85+c.up*8))
  c.fx=-m[8];c.fz=-m[10]
  c.fov=1.17+clamp(1.2-aspect,0,1)*.22
}

export function flyingCamera(c,p,dt,aspect){
  const f=p.flight,angle=c.yaw+(c.rear?Math.PI:0)
  const fx=c.fx=Math.sin(angle),fz=c.fz=-Math.cos(angle)
  const high=c.mode===1,portrait=clamp(1.2-aspect,0,1)
  const d=(p.type==='fighter'?(high?31:22):isAircraft(p.type)?(high?21:14.9):high?14.5:8.8)*(1+portrait*.45)
  const pitch=c.up+(high?.61:.29)
  const y=p.y+(p.type==='fighter'?1.55:.65)
  if(c.mode===2)return rocketCamera(c,p,angle,aspect)
  let gap=d
  for(let a=.65;a<d;a+=.55){
    if(c.w.hitBuilding(p.x-fx*a,p.z-fz*a,.28,y+pitch*a)){gap=Math.max(.68,a-.52);break}
  }
  c.camDist=gap<c.camDist?gap:damp(c.camDist,gap,7,dt)
  const x=p.x-fx*c.camDist,z=p.z-fz*c.camDist
  const rise=Math.min(2.7,f.height*.06)
  c.eye=[x,Math.max(y+c.camDist*pitch+rise,c.w.height(x,z)+.65),z]
  c.target=[p.x+fx*3,y-.28-rise*.4,p.z+fz*3]
  c.fov=1.02+portrait*.23+Math.min(.115,Math.abs(p.speed)*.002)
}
