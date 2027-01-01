import {practiceLanes,practiceIndices,skidpad} from './practice.js'
import {jetLanes} from './jetfield.js'
import {trainingLanes} from './airfield.js'
import {parkRoads} from './stunt-park.js'
import {fairRoads} from './fair.js'

const names={bridge:'연습장 연결교',circuit:'강변 연습 서킷',access:'운전연습장 진입로',north:'정문 앞 연습 코스',entry:'강변 서킷 진입로',drift:'드리프트 연습장',return:'연결교 복귀로'}

// The two training lots replace the farm tracks inside them. Cut at the
// perimeter junctions before grading roads or building the Seoyang-ro ramps.
// Keep the source indices intact for saved locations and bus routes.
export function outsidePracticeLots(index,path){
  if(index===355&&path[12]===110.7&&path[13]===1019.7)return path.slice(12)
  // The short remaining spur would pull the perimeter lane up into a ramp.
  if(index===357&&path[6]===-286.2&&path[7]===859.2)return null
  if(index===977&&path.at(-4)===-401.2&&path.at(-3)===1066.7)return path.slice(0,-2)
  if(index===358&&path[0]===-59.5&&path[1]===885)return null
  if(index===534&&path[0]===-.6&&path[1]===788.1)return null
  return path
}

// Keep private navigation independent of the graph used by buses and moving traffic.
export function buildPracticeGraph(grid,addLine,site='circuit'){
  const lanes=site==='jetfield'?jetLanes:site==='airfield'?trainingLanes:site==='park'?parkRoads:site==='fair'?fairRoads:practiceLanes
  const graph=[],junctions=new Map()
  const node=(x,z)=>{
    const key=x+','+z
    if(!junctions.has(key)){
      const n={x,z,index:graph.length,edges:[]}
      graph.push(n);junctions.set(key,n)
    }
    return junctions.get(key)
  }
  let gate
  for(const lane of lanes){
    const road={index:lane.index??practiceIndices[lane.id],name:lane.name??names[lane.id],practice:true,site,kind:2,width:lane.width,lanes:2,one:false}
    const segments=addLine(grid,lane.points.flat(),road,32)
    for(const s of segments){
      s.a=node(s.ax,s.az);s.b=node(s.bx,s.bz)
      s.a.edges.push({to:s.b,s});s.b.edges.push({to:s.a,s})
    }
    if(lane.id===(site==='circuit'?'access':'entry')){
      const s=segments[0]
      gate={x:s.ax,z:s.az,s,t:0,d:0}
    }
  }
  return {graph,gate}
}

export function onSkidpad(x,z){
  return (x-skidpad.x)**2+(z-skidpad.z)**2<=skidpad.radius**2
}
