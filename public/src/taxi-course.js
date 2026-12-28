// One shared itinerary keeps the fares and stop tests identical in solo and online play.
// Even stops pick up a passenger. Only the matching odd stop pays the fare.
export const TAXI_MS=180000,TAXI_HOLD=1000,TAXI_RADIUS=13
/** @type {[string,number,number,number,number,number][]} */
const itinerary=[
  ['광덕로 아파트 앞',1131.2,137,72.51,0,0],
  ['화순우체국',980.1,-49.7,75.10,-1.55,4800],
  ['중앙로',875.1,-51.6,72.86,-1.55,0],
  ['화순 고인돌시장',286.3,57.2,69.38,3.07,5800],
  ['시장길',295.5,184.4,69.74,3.07,0],
  ['화순시외버스터미널',317.5,406.6,68.08,3.04,3800],
  ['충의로',208.6,476.2,61.95,-1.6,0],
  ['화순 한양립스',-30.7,775.5,52.41,-1.56,5300],
  ['화순농협 서부지점',-216,822,51.54,0,0],
  ['화순군청',574.6,-472,82.78,0,9200],
  ['진각로',583.5,-297.7,77.52,.39,0],
  ['화순부영5차',1135.8,-294.1,83.71,.02,6200]
]
const stops=itinerary.map(([name,x,z,y,heading,fare])=>({name,x,z,y,heading,fare,lift:0}))
export const taxiTarget=step=>stops[step%stops.length]

export function atTaxiStop(p,step){
  const t=taxiTarget(step)
  return !!p&&p.type==='sport'&&p.taxi===true&&!p.walking&&!p.flight&&!p.fall&&!p.demo&&!p.wreck&&
    p.explosion==null&&p.solid!==false&&Math.abs(p.speed)<=1.4&&Math.abs(p.lateral||0)<=1.4&&
    Math.abs(p.y-t.y)<=3.5&&Math.abs(p.lift||0)<2.5&&Math.hypot(p.x-t.x,p.z-t.z)<=TAXI_RADIUS
}

export function taxiStep(run,state,now){
  if(!atTaxiStop(state,run.step)){run.waiting=null;return false}
  run.waiting??=now
  if(now-run.waiting<TAXI_HOLD)return false
  run.score+=taxiTarget(run.step).fare
  run.step++;run.waiting=null
  return true
}
