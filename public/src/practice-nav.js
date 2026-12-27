import {practiceLanes,practiceIndices,skidpad} from './practice.js'

const names={bridge:'연습장 연결교',circuit:'강변 연습 서킷',access:'운전연습장 진입로',north:'정문 앞 연습 코스',entry:'강변 서킷 진입로',drift:'드리프트 연습장',return:'연결교 복귀로'}

// Keep private navigation independent of the graph used by buses and moving traffic.
export function buildPracticeGraph(grid,addLine){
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
  for(const lane of practiceLanes){
    const road={index:practiceIndices[lane.id],name:names[lane.id],practice:true,kind:2,width:lane.width,lanes:2,one:false}
    const segments=addLine(grid,lane.points.flat(),road,32)
    for(const s of segments){
      s.a=node(s.ax,s.az);s.b=node(s.bx,s.bz)
      s.a.edges.push({to:s.b,s});s.b.edges.push({to:s.a,s})
    }
    if(lane.id==='access'){
      const s=segments[0]
      gate={x:s.ax,z:s.az,s,t:0,d:0}
    }
  }
  return {graph,gate}
}

export function onSkidpad(x,z){
  return (x-skidpad.x)**2+(z-skidpad.z)**2<=skidpad.radius**2
}
