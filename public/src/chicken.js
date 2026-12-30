// A fictional market cart and the marked 505 stop both sit along public roads.
import {clamp,distance} from './math.js'

export const chickenVehicle='rexton'
export const CHICKEN_MS=210000,CHICKEN_HOLD=1000,CHICKEN_RADIUS=6
const initialHeat=84,ambientHeat=24
export const chickenCart={x:296.66,z:93.81,heading:1.49864}
export const chickenRecipient={x:1144.3,z:-257,heading:-1.54,lift:0}
export const chickenStart={x:294.05,z:142.43,heading:-.072157,roadIndex:25,lift:0}
export function chickenGrid(slot=0){
  const gap=6.65*clamp(Math.floor(slot),0,9)
  return {...chickenStart,x:chickenStart.x-Math.sin(chickenStart.heading)*gap,z:chickenStart.z+Math.cos(chickenStart.heading)*gap}
}
export const chickenStops=[
  {name:'고인돌시장 별빛치킨',x:290.72,z:94.24,y:69.45,heading:-.072157,roadIndex:25,lift:0},
  {name:'하얀이집 · 부영5차 505동',x:1138.25,z:-261.82,y:83.03,heading:.02,roadIndex:28,lift:0}
]

// Include the cart's fixed body in the same barrier grid as other street fixtures.
const corners=[[-2.23,-.91],[2.23,-.91],[2.23,1.09],[-2.23,1.09]]
export const chickenCartSolid={height:3.1,ring:corners.flatMap(([u,v])=>[
  chickenCart.x+u*Math.cos(chickenCart.heading)-v*Math.sin(chickenCart.heading),
  chickenCart.z+u*Math.sin(chickenCart.heading)+v*Math.cos(chickenCart.heading)])}

export function createDelivery(now){
  return {phase:'pickup',started:now,pickedAt:null,endedAt:null,score:0,pieces:8,total:8,reason:'',
    hold:0,stoppedAt:null,previous:null,lastImpact:-Infinity,spill:null}
}
export function deliveryHeat(run,now){
  if(run.pickedAt==null)return initialHeat
  const seconds=Math.max(0,((run.endedAt??now)-run.pickedAt)/1000)
  return Math.round(ambientHeat+(initialHeat-ambientHeat)*Math.exp(-seconds/170))
}
export function deliveryTip(run,now){
  if(run.pickedAt==null||run.phase==='failed')return 0
  const warmth=clamp((deliveryHeat(run,now)-36)/(initialHeat-36),0,1)
  return Math.round(6000*warmth*run.pieces/run.total/50)*50
}
export function impactDelivery(run,p,now,strength){
  if(run?.phase!=='delivery'||!run.pieces||strength<4.5||!Number.isFinite(strength)||now-run.lastImpact<1050)return 0
  const lost=Math.min(run.pieces,1+(strength>=9.5?1:0)+(strength>=17?1:0))
  run.pieces-=lost;run.lastImpact=now
  run.spill={x:p.x,z:p.z,y:p.y+.99,heading:p.heading||0,at:now,lost}
  return lost
}
function fail(run,now,reason){
  run.phase='failed';run.reason=reason;run.endedAt=now;run.hold=0;run.score=0
  return 'failed'
}
function nearStop(p,t){
  return Math.abs(p.speed)<1.15&&Math.abs(p.lateral||0)<1.15&&Math.abs(p.lift||0)<2.4&&
    Math.abs(p.y-t.y)<3&&distance(p,t)<=CHICKEN_RADIUS
}
export function tickDelivery(run,p,now,paused=false){
  if(run.phase!=='pickup'&&run.phase!=='delivery')return ''
  if(now-run.started>=CHICKEN_MS)return fail(run,now,'배달 시간이 끝났어요')
  if(!run.pieces)return fail(run,now,'치킨이 모두 쏟아졌어요')
  if(p.type!==chickenVehicle||p.walking||p.riding||p.demo||p.flight||p.fall||p.wreck||p.roof)return fail(run,now,'배달차 운행이 중단됐어요')
  const prev=run.previous,dt=prev?Math.max(0,now-prev.at):0
  const speed=Math.hypot(p.speed||0,p.lateral||0)
  if(prev){
    const allowance=3+Math.min(dt/1000,1.25)*(Math.max(speed,prev.speed)+6)*1.5
    if(prev.life!==p.life||distance(prev,p)>allowance)return fail(run,now,'이동을 건너뛰어 배달을 종료했어요')
    const newDamage=(p.crush||0)-prev.crush
    if(newDamage>.009)impactDelivery(run,p,now,5+newDamage/.024)
    if(!run.pieces)return fail(run,now,'치킨이 모두 쏟아졌어요')
  }else if(distance(p,chickenStart)>75)return fail(run,now,'시장길 출발 위치를 벗어났어요')
  run.previous={x:p.x,z:p.z,speed,at:now,life:p.life,crush:p.crush||0}
  const stop=chickenStops[run.phase==='pickup'?0:1]
  if(paused||dt>1450||!nearStop(p,stop)){
    run.stoppedAt=null;run.hold=0
    return ''
  }
  run.stoppedAt??=now
  run.hold=clamp((now-run.stoppedAt)/CHICKEN_HOLD,0,1)
  if(run.hold<1)return ''
  run.hold=0;run.stoppedAt=null
  if(run.phase==='pickup'){
    run.pickedAt=now;run.phase='delivery'
    return 'pickup'
  }
  run.phase='finish';run.endedAt=now
  run.score=run.pieces*1500+deliveryTip(run,now)
  return 'finish'
}
