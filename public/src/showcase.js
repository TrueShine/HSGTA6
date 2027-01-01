import {clamp} from './math.js'
import {dragonRide,dragonHighlight} from './dragon.js'
import {coursePoint} from './practice.js'

// These are alternate starts in the same world. A location picked from
// either map restores free driving without changing the chosen weather.
export const starts=[
  {id:'drive',name:'자유 주행',place:'gwang',icon:'wheel'},
  {id:'lap',name:'서킷',place:'practice',icon:'flag',title:'한양립스 서킷',detail:'타임어택 · 고스트',hint:'한 바퀴를 완주하면 다음 도전부터 내 최고 기록과 겨룹니다'},
  {id:'fighter',name:'전투기',place:'fighter',icon:'fighter',title:'HS-21 전투기',detail:'북서 전투기 기지 · 산악 비행'},
  {id:'bumper',name:'범퍼카',place:'fair',icon:'bumper',title:'별빛 범퍼카',detail:'직접 운전 · 최대 10명',hint:'혼자 출발하면 AI 3대와 연습할 수 있어요'},
  {id:'ranch',name:'목장',place:'fair',icon:'horse',title:'별빛 목장',detail:'말 · 소 · 돼지',hint:'입구에서 타고 싶은 동물을 고르세요'},
  {id:'dragon',name:'청룡열차',place:'fair',icon:'coaster',title:'청룡열차',detail:'360° 수직 루프',hint:'앞자리에서 직접 360° 회전을 경험해 보세요'},
  {id:'stunt',name:'스턴트',place:'stunt',icon:'stunt',title:'스턴트 파크',detail:'점프 · 회전 · 정밀 착지'}
]

export function orbitView(p,yaw,distance,high,aim,fov){
  const fx=Math.sin(yaw),fz=-Math.cos(yaw)
  return {fx,fz,eye:[p.x-fx*distance,p.y+high,p.z-fz*distance],target:[p.x,p.y+aim,p.z],fov}
}

// A preview owns copies of each actor. No motor input, mission time or
// online occupancy changes while looking around.
export function previewAttraction(id,p,w,arena,t,aspect,drag=0){
  const narrow=clamp(1.44-aspect,0,.74)
  const swing=Math.sin(t*.19)*.22+drag
  if(id==='lap'){
    const d=15+t*16
    const road=(u,side)=>{
      const q=coursePoint(u,side),a=coursePoint(u-5),b=coursePoint(u+5)
      const heading=Math.atan2(b.x-a.x,a.z-b.z)
      return {x:q.x,z:q.z,y:w.height(q.x,q.z),heading,lift:0,wheel:d/.34,speed:16}
    }
    Object.assign(p,road(d,.92))
    // A staged rival in the menu, separate from the player's saved lap.
    const ghost={...road(d+7.6+2.8*Math.sin(t*.81),-1.28),type:'m4'}
    const behind=road(d-10,0)
    const yaw=Math.atan2(p.x-behind.x,behind.z-p.z)+.42+swing
    return {ghost,view:orbitView(p,yaw,7.2+narrow*2.2,2.36,1.02,.93+narrow*.19)}
  }
  if(id==='bumper'){
    const {x,y,z}=arena
    Object.assign(p,{x,y,z,heading:0,walking:true})
    const cars=[{x:x-.4,z:z+.15,heading:2.66,slot:0,outfit:p.outfit},
      {x:x+2.38,z:z-1.12,heading:3.42,slot:1,outfit:4},
      {x:x-3.52,z:z-3.1,heading:2.25,slot:3,outfit:2}]
    return {cars,view:orbitView(p,-.13+swing,5.35+narrow*1.65,1.97+.19*Math.sin(t*.47),1.04,1.04+narrow*.16)}
  }
  if(id==='ranch'){
    const x=1015,z=1496
    Object.assign(p,{x,z,y:w.height(x,z),heading:0,walking:true})
    return {view:orbitView(p,Math.PI+swing*.48,Math.max(8.7,12/aspect),2.03,1.4,
      2*Math.atan(10.3/Math.max(12,8.7*aspect)))}
  }
  if(id==='dragon'){
    // A slowed, full train ride, starting immediately before the first loop.
    const time=(dragonHighlight('loop')+3.6+t*.47)%dragonRide.duration
    Object.assign(p,dragonRide.seat(w,time,0),{walking:true})
    const active={id:'dragon',ride:dragonRide,start:1,slot:0,outfit:p.outfit,firstPerson:false}
    return {active,time:time+1,view:dragonRide.camera(w,time,0,false,aspect)}
  }
  return null
}
