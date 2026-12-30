import {park,parkPoint,stuntLanes,rampHeight,rampWidth,bridgeGates} from './stunt-park.js'
import {buildParkFixtures} from './stunt-props.js'
import {buildStuntLights} from './stunt-lights.js'
export {stuntLampHeads} from './stunt-lights.js'
import {pose,TAU} from './math.js'
export {parkArtSolids} from './stunt-props.js'
export {paintStuntPark,paintStuntMap} from './stunt-paint.js'

const dark='#303b41',silver='#a9b5b5',steel='#61717b',white='#e9e9df'
const ground=(world,t,e)=>{const q=parkPoint(t,e);return world.height(q.x,q.z)}
const levelAt=(world,l,t,s)=>ground(world,t,l.e+s)+rampHeight(l,t,s)

// Keep the upper skin aligned to the tyre surface including lateral camber.
function buildDeck(m,world,l){
  const at=(t,s,offset=0)=>[l.e+s,levelAt(world,l,t,s)+offset,-t]
  const edge=(t,side,offset=0)=>at(t,rampWidth(l,t)*side,offset)
  const strip=(t,u,a,b,color,offset=0,mat=0)=>{
    const w=rampWidth(l,t),v=rampWidth(l,u)
    const lo=Math.min(a,b),hi=Math.max(a,b)
    m.quad(at(t,lo*w,offset),at(t,hi*w,offset),at(u,hi*v,offset),at(u,lo*v,offset),color,mat)
  }
  const bridge=l.id===2
  const n=Math.ceil((l.lip-l.rampStart)/1.45),step=(l.lip-l.rampStart)/n
  const bands=[[-1,-.91,'#626f76'],[-.91,-.53,'#515c61'],[-.53,-.29,'#596368'],
    [-.29,.29,'#505b60'],[.29,.53,'#596368'],[.53,.91,'#515c61'],[.91,1,'#626f76']]
  for(let i=0;i<n;i++){
    const t=l.rampStart+i*step,u=i===n-1?l.lip:t+step
    for(const [a,b,color] of bands)strip(t,u,a,b,color,.026)
    for(const side of [-1,1]){
      const color=Math.floor(i*step/(bridge?4.5:2.8))%3===2?white:l.color
      strip(t,u,.947*side,.993*side,color,.046)
      m.quad(edge(t,side,.012),edge(u,side,.012),edge(u,side,-.20),edge(t,side,-.20),dark)
      m.beam(edge(t,side,-.12),edge(u,side,-.12),.055,steel,6)
    }
    if(i%5===2)strip(t,t+.075,-.91,.91,'#344149',.034)
    if(bridge&&i%4===1)strip(t,t+.7,-.027,.027,l.color,.048)
    if(i%4===0&&rampHeight(l,t)>.56){
      m.beam(edge(t,-1,-.25),edge(t,1,-.25),.115,steel,6)
    }
  }
  for(const f of [.26,.51,.74]){
    const t=l.rampStart+(bridge?28:l.lip-l.rampStart)*f
    for(const side of [-1,1]){
      const s=side*rampWidth(l,t)*.53,inner=side*.05
      m.quad(at(t,s,.049),at(t+.53,s,.049),at(t+2.11,inner,.049),at(t+1.58,inner,.049),l.color,3)
    }
  }
  if(!bridge){
    const back=l.lip,face=(s,d)=>at(back,s,-d)
    strip(back-.36,back,-.91,.91,white,.035)
    m.quad(face(-l.halfWidth,0),face(l.halfWidth,0),face(l.halfWidth,.47),face(-l.halfWidth,.47),dark)
    for(let s=-l.halfWidth+.3;s<l.halfWidth-.6;s+=.90){
      const stripe=(x,d)=>{const p=face(x,d);p[2]-=.012;return p}
      m.quad(stripe(s,.14),stripe(s+.52,.14),stripe(s+.35,.34),stripe(s-.17,.34),'#ddb47c')
    }
  }
  // Open trusses leave the space under the deck visible from the side.
  const rows=bridge?[-57,-48,-38,-27,-15,-3,9,21,33,44,55,65]:[-35,-29,-23,l.lip]
  for(const side of [-1,1]){
    let previous
    for(const t of rows){
      const across=side*(rampWidth(l,t)-.20),top=at(t,across,-.22),y=ground(world,t,l.e+across)
      if(top[1]-y<.36)continue
      const foot=[top[0],y+.20,-t]
      m.box(foot[0],y+.07,-t,.67,.24,.81,'#a2a39a')
      m.beam(foot,top,.10,steel,6)
      if(previous){
        m.beam(previous.top,top,.102,steel,6)
        m.beam(previous.foot,foot,.080,steel,6)
        m.beam(previous.foot,top,.072,silver,6)
        if(!bridge)m.beam(previous.top,foot,.048,steel,6)
      }
      previous={foot,top}
    }
  }
}

function checkpointRing(m,l){
  const r=l.radius,p=(i,r,z)=>[Math.cos(i*TAU/80)*r,Math.sin(i*TAU/80)*r,z]
  function band(i,inside,outside,z,color,mat){
    m.quad(p(i,inside,z),p(i,outside,z),p(i+1,outside,z),p(i+1,inside,z),color,mat)
  }
  for(let i=0;i<80;i++){
    const bracket=i%20===19,bezel=i%4===3
    band(i,r,r+.67,0,dark,0)
    band(i,r+.026,r+.14,.012,bracket?white:l.color,3)
    band(i,r+.18,r+.54,.02,bracket?white:bezel?steel:l.color,bracket||i%10===0?5:bezel?0:3)
    band(i,r+.57,r+.67,.018,silver,6)
    band(i,r,r+.67,-.40,bracket?silver:dark,0)
    band(i,r+.12,r+.49,-.415,l.color,3)
    m.quad(p(i,r,0),p(i+1,r,0),p(i+1,r,-.40),p(i,r,-.40),steel,6)
    m.quad(p(i,r+.67,0),p(i,r+.67,-.40),p(i+1,r+.67,-.40),p(i+1,r+.67,0),dark)
    if(l.id===0&&i%10<5)band(i,r+.85,r+.95,-.19,l.color,3)
    if(l.id===1){
      // Curving arrows mark the roll lane even when both jump gates overlap on screen.
      const segment=i%40
      if(segment>=4&&segment<23)band(i,r+1.00,r+1.22,.03,l.color,3)
      if(segment===23)m.tri(p(i,r+.69,.032),p(i,r+1.55,.032),p(i+1.5,r+1.12,.032),white,3)
    }
  }
}

function bridgeGuides(m,w,l){
  const point=(t,e,y)=>[l.e+e,y,-t]
  for(const t of bridgeGates){
    const base=levelAt(w,l,t,0),span=rampWidth(l,t)+1.2
    for(const side of [-1,1]){
      const x=span*side
      // Five discontinuous light bars mark the checkpoint beyond the road edge.
      const path=[[x,1.04],[x,2.75],[x,3.9],[x-side*.86,4.76],[side*.47,4.76]]
      for(let i=1;i<path.length;i++){
        const [a,ay]=path[i-1],[b,by]=path[i]
        m.beam(point(t,a,base+ay+.06),point(t,b,base+by-.02),.114,dark)
        m.beam(point(t-.111,a,base+ay+.08),point(t-.111,b,base+by-.06),.068,l.color,3)
      }
      m.box(l.e+x,base+.70,-t,.18,.18,.18,white,3)
    }
  }
}

export function drawStuntPark(actors,player,time=0){
  if(Math.hypot(player.x-park.x,player.z-park.z)>520)return
  const {r,w,atlas}=actors,local=pose(park.x,0,park.z,park.heading)
  r.push(actors.geometry('stunt-park-decks',m=>{
    for(const l of stuntLanes)buildDeck(m,w,l)
    bridgeGuides(m,w,stuntLanes[2])
  }),local)
  r.push(actors.geometry('stunt-park-service',m=>{
    buildParkFixtures(m,w,atlas.writer(m));buildStuntLights(m,w)
  }),local)
  for(const l of stuntLanes){
    if(!l.radius)continue
    const p=parkPoint(l.ring,l.e)
    const y=w.height(p.x,p.z)+l.ringHeight
    r.push(actors.geometry('stunt-hoop-'+l.key,m=>checkpointRing(m,l)),pose(p.x,y,p.z,park.heading),false)
  }
}
