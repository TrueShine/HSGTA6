// Local metre coordinates, +Z south. These lanes are only in the game. Keep
// shared junctions explicit so that a crossing in plan never creates a turn.
import {practiceBridge} from './practice-bridge.js'
export const practiceIndices={bridge:practiceBridge.index,circuit:1000001,access:1000002,north:1000003,entry:1000004,drift:1000005,return:1000006}
export const practiceStart={x:-80,z:947,heading:Math.PI/2,roadIndex:practiceIndices.circuit,lift:0}
export const practicePillars=[[-71,938.55,.84,.84,6.8],[-71,955.45,.84,.84,6.8]]
export const skidpad={x:-240,z:979,radius:48}
export const driftStart={x:skidpad.x,z:skidpad.z+24,heading:0,roadIndex:practiceIndices.drift,lift:0}
const {x,start,end,width}=practiceBridge

// Subdivide the cubic turns once, for ground paint, map, scenery and navigation.
function curve(first,...pieces){
  const points=[first]
  for(const line of pieces){
    if(line.length===2){points.push(line);continue}
    const [x,z]=points.at(-1),[a,b,c,d,e,f]=line
    const n=Math.ceil((Math.hypot(a-x,b-z)+Math.hypot(c-a,d-b)+Math.hypot(e-c,f-d))/4)
    for(let i=1;i<=n;i++){
      const t=i/n,s=1-t
      points.push([s*s*s*x+3*t*s*s*a+3*t*t*s*c+t*t*t*e,s*s*s*z+3*t*s*s*b+3*t*t*s*d+t*t*t*f])
    }
  }
  return points
}

export const practiceLanes=[
  {id:'access',width:9,points:curve([-.6,775.78],[-.6,788.1],[-1,794,-9,793,-16,793],[-43,793],[-89,793],[-109,793],[-115,793,x,798,x,start])},
  {id:'north',width:10,points:curve([-43,793],[-35,793,-30,799,-30,808],[-30,818,-37,825,-47,825],[-87,825],
    [-96,825,-104,818,-104,809],[-104,800,-98,793,-89,793])},
  {id:'bridge',width,points:[[x,start],[x,end]]},
  {id:'entry',width,points:curve([x,end],[x,938,-111,947,-100,947])},
  {id:'return',width,points:curve([-147,947],[-131,947,x,938,x,end])},
  {id:'circuit',width:13,points:curve([-100,947],[-80,947],[71,947],
    [112,947,121,977,88,998],[57,1018,26,983,-8,998],
    [-35,1010,-40,1042,-88,1051],[-174,1067],[-227,1077,-252,1110,-303,1105],
    [-345,1101,-382,1074,-378,1038],[-374,1009,-339,1003,-337,969],
    [-335,939,-366,925,-346,899],[-327,874,-277,883,-236,892],
    [-188,903,-183,947,-147,947],[-100,947])},
  {id:'drift',width:11,points:curve([-174,1067],[-209,1073,-240,1052,-240,1013],[skidpad.x,skidpad.z])}
]

// Walk in metres rather than by curve vertex count. +side is the driver's right.
export const circuit=practiceLanes.find(lane=>lane.id==='circuit').points
export const circuitLength=circuit.slice(1).reduce((sum,[x,z],i)=>
  sum+Math.hypot(x-circuit[i][0],z-circuit[i][1]),0)
export function coursePoint(metres,side=0){
  let d=(metres%circuitLength+circuitLength)%circuitLength
  for(let i=1;i<circuit.length;i++){
    const [x,z]=circuit[i-1],[a,b]=circuit[i],length=Math.hypot(a-x,b-z)
    if(d<=length||i===circuit.length-1){
      const dx=(a-x)/length,dz=(b-z)/length
      return {x:x+d*dx-side*dz,z:z+d*dz+side*dx,dx,dz,heading:Math.atan2(dx,-dz)}
    }
    d-=length
  }
}
export function nearCourse(x,z,r=0){
  return x+r>=-399&&x-r<=132&&z+r>=774&&z-r<=1124
}

// Use the same endpoints and widths for collision and for the plastic walls.
// A short central difference keeps the offset edge continuous through turns.
function verge(d){
  const p=coursePoint(d),a=coursePoint(d-3),b=coursePoint(d+3)
  const length=Math.hypot(b.x-a.x,b.z-a.z)
  return {x:p.x+(b.z-a.z)*9.35/length,z:p.z-(b.x-a.x)*9.35/length}
}
export function practiceWalls(world){
  const walls=[]
  for(const [start,stop] of [[159,264],[375,456],[645,816],[897,990]]){
    let a=verge(start)
    for(let d=start+3;d<=stop;d+=3){
      const b=verge(d),x=(a.x+b.x)*.5,z=(a.z+b.z)*.5
      const length=Math.hypot(b.x-a.x,b.z-a.z)
      const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
      const road=world.nearest(x,z,8)
      if(!road||road.d>road.s.width*.5+length*.5+1.18){
        const corner=(p,t)=>[p.x-dz*t,p.z+dx*t]
        const ring=[...corner(a,-.345),...corner(b,-.345),...corner(b,.345),...corner(a,.345)]
        walls.push({x,z,dx,dz,length,ring,red:d%6===0})
      }
      a=b
    }
  }
  return walls
}

export function courseMission(){
  const names=['출발 직선 구간','동쪽 헤어핀','S자 진입','S자 탈출','원형 연습장 분기점','하천 굽잇길',
    '남쪽 굽잇길','벌고천 코너','서쪽 시케인','북쪽 헤어핀','한양립스 방면','마지막 코너','결승선']
  const targets=names.map((name,i)=>{
    const p=coursePoint(29+(i+1)*circuitLength/names.length)
    return {...p,name,roadIndex:practiceStart.roadIndex,lift:0}
  })
  return {id:'practice',title:'한양립스 서킷',kind:'타임어택',
    desc:'체커기 아래에서 출발해 붉고 흰 연석을 따라 시계 방향으로 한 바퀴를 달리세요. 굽은 구간은 미리 감속하세요.',
    start:practiceStart,targets,goal:90}
}
