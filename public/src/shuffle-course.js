// The city loop and the draw are shared verbatim by solo play and the room.
export const SHUFFLE_MS=240000,SHUFFLE_RADIUS=13
/** @type {[string,number,number,number,number,number][]} */
const course=[
  ['부영5차 앞',1139.3,-301,83.88,.017,28],
  ['대교로 동쪽',920.1,-384,79.96,4.736,756],
  ['대교로 중앙',671,-386.1,79.39,4.717,1756],
  ['대교로 서쪽',215.1,-376.94,78.09,4.732,7],
  ['자치샘로 초입',224.2,-316.58,76.40,2.054,19],
  ['자치샘로 내리막',523.5,-163.2,75.57,2.063,19],
  ['중앙로 직선',881.9,-48.2,72.92,1.590,51],
  ['광덕로 결승선',1136.4,-120,80.25,.014,28]
]
export const shuffleGates=course.map(([name,x,z,y,heading,roadIndex])=>({name,x,z,y,heading,roadIndex,lift:0}))
const start={x:1137.2,z:-172,y:81.15,heading:.015,lift:0,roadIndex:28}

function rowPosition(line,slot){
  const row=Math.floor(slot/2),side=slot%2===0?-1.75:1.75
  const back=row*13+(slot%2)*1.4
  const sin=Math.sin(line.heading),cos=Math.cos(line.heading)
  return {...line,x:line.x+side*cos-back*sin,z:line.z+side*sin+back*cos}
}
export function shuffleGrid(slot=0){return rowPosition(start,slot)}
export function shuffleRespawn(step,slot=0){
  // The last two rows at the roundabout exit follow its curved single carriageway.
  if(step===5&&slot>=6){
    const x=slot<8?190.0:178.7,z=slot<8?-338.62:-345.16
    return rowPosition({...shuffleGates[4],x,z,heading:2.095,roadIndex:1170},slot%2)
  }
  return rowPosition(step>0?shuffleGates[Math.min(step,shuffleGates.length)-1]:start,slot)
}

const groups=[
  ['morning','ray','casper'],['revuelto','aventador','sf90','gt3rs'],
  ['bus','semi'],['tank','apc'],['bike'],['porter','bongo','rexton'],
  ['ioniq5','taycan','nevera','cybertruck'],['m4','dawn','countryman','mclaren']
]
export function shuffleCars(seed){
  let state=seed>>>0
  function pick(n){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return Math.floor(state/4294967296*n)
  }
  const cars=groups.map(group=>group[pick(group.length)])
  for(let i=cars.length-1;i>0;i--){
    const j=pick(i+1),held=cars[i]
    cars[i]=cars[j];cars[j]=held
  }
  return cars
}

export function groundedRacer(p){
  return !!p&&!p.walking&&!p.roof&&!p.rooftop&&!p.riding&&!p.flight&&!p.wreck&&!p.fall&&!p.demo&&
    p.explosion==null&&p.solid!==false&&Math.abs(p.lift||0)<2.5
}
export function atShuffleGate(p,step,prev=null){
  const gate=shuffleGates[step]
  if(!gate||!groundedRacer(p))return false
  if(prev&&(!groundedRacer(prev)||prev.life!==p.life||Math.hypot(p.x-prev.x,p.z-prev.z)>90))return false
  if(Math.abs(p.y-gate.y)<=3.5&&Math.hypot(p.x-gate.x,p.z-gate.z)<=SHUFFLE_RADIUS)return true
  // A fast car can cross the entire gate between network samples.
  if(!prev)return false
  const dx=p.x-prev.x,dz=p.z-prev.z,squared=dx*dx+dz*dz
  if(squared<.01)return false
  const k=Math.max(0,Math.min(1,((gate.x-prev.x)*dx+(gate.z-prev.z)*dz)/squared))
  return Math.abs(prev.y+(p.y-prev.y)*k-gate.y)<=3.5&&
    Math.hypot(prev.x+k*dx-gate.x,prev.z+k*dz-gate.z)<=SHUFFLE_RADIUS
}
