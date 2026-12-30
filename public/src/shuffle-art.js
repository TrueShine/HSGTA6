import {shuffleGates,SHUFFLE_RADIUS} from './shuffle-course.js'
import {distance,pose} from './math.js'

// Each arch is a race marker only. Keep its pillars beyond both traffic lanes.
// Gradient chevrons on the pavement point towards the same side as the sign.
export function buildRaceGate(m,sign,index){
  const finish=index===shuffleGates.length-1
  const accent=finish?'#ffca54':'#44efe6',navy='#102633',white='#fffbe9'
  const half=SHUFFLE_RADIUS*.69
  for(const d of [-1,1]){
    const x=half*d
    m.box(x,2.9,0,.29,5.8,.42,navy)
    m.box(x,2.9,.24,.145,5.8,.06,accent,3)
    m.beam([x,5.78,0],[x-d,6.74,0],.22,navy)
    m.beam([x,5.78,.24],[x-d,6.74,.24],.08,accent,3)
    for(let i=0;i<4;i++){
      const y=1.25+i*.94
      m.beam([x+d*.85,y-.48,.27],[x-d*.38,y,.27],.12,i===3?white:accent,3)
      m.beam([x-d*.38,y,.27],[x+d*.85,y+.48,.27],.12,i===3?white:accent,3)
    }
    for(let i=0;i<3;i++){
      const z=2+i*3
      m.quad([d*2.2,.082,z+1],[0,.082,z],[0,.082,z-.5],[d*2.2,.082,z+.5],accent,5)
    }
  }
  m.box(0,6.74,0,(half-1)*2+.25,.48,.45,navy)
  m.box(0,6.8,.25,(half-1)*2,.12,.02,accent,3)
  m.box(0,6.67,.25,6.36,1.6,.16,navy)
  const label=finish?'FINISH':String(index+1).padStart(2,'0')+' / '+String(shuffleGates.length).padStart(2,'0')
  sign([-3,6,.36],[3,6,.36],[3,7.34,.36],[-3,7.34,.36],label,navy,white)
  for(let j=0;j<2;j++)for(let i=0;i<40;i++){
    const w=half/20,l=-half+i*w,z=j*w
    m.quad([l,.08,z],[l,.08,z+w],[l+w,.08,z+w],[l+w,.08,z],(i+j)%2?navy:finish?white:accent,5)
  }
}
export function drawRaceGate(a,p,index){
  const gate=shuffleGates[index]
  if(!gate||distance(gate,p)>260)return
  const {x,z,heading}=gate,s=Math.sin(heading),c=Math.cos(heading)
  const y=(u,v)=>a.w.height(x+u*c-v*s,z+u*s+v*c)
  const frame=pose(x,y(0,0)+.12,z,heading,Math.atan((y(0,-6)-y(0,6))/12),Math.atan((y(7,0)-y(-7,0))/14))
  const mesh=a.geometry('shuffle-gate-'+index,m=>buildRaceGate(m,a.atlas.writer(m,true),index))
  a.r.push(mesh,frame,false)
}
