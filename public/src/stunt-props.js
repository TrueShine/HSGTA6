import {parkPoint,stuntLanes} from './stunt-park.js'

const steel='#63737b',metal='#a6b0aa',charcoal='#293438',concrete='#a6a59b',cream='#eee9d6'
const station={t:-4,e:-57.8,long:14,wide:5.2}
const lights=[-105,-38,85].flatMap(t=>[-58.4,58.4].map(e=>({t,e})))
const flags=[-116,-55,53,120].flatMap(t=>[-54.2,54.2].map(e=>({t,e})))
const bleachers=[29,43].flatMap(t=>[0,1,2,3].map(row=>({
  t,e:54.6+row*1.34,long:11,wide:1.34,high:.43+row*.48,row
})))

function footprint(t,e,long,wide,height){
  const ring=[]
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const p=parkPoint(t+a*long/2,e+b*wide/2)
    ring.push(p.x,p.z)
  }
  return {ring,height}
}
// Only the structures on the outer service strips block vehicles.
export const parkArtSolids=[
  footprint(station.t,station.e,station.long,station.wide,4.2),
  footprint(station.t-station.long/2+.12,station.e,.23,4.7,5.75),
  ...bleachers.map(b=>footprint(b.t,b.e,b.long,b.wide,b.high)),
  ...lights.flatMap(b=>[footprint(b.t,b.e,.76,.76,.24),footprint(b.t,b.e,.34,.34,9.9)]),
  ...flags.map(b=>footprint(b.t,b.e,.15,.15,4.8))
]

// Mesh coordinates are e, elevation and -t. The caller rotates the entire park once.
export function buildParkFixtures(m,world,sign){
  const elevation=(t,e)=>{const p=parkPoint(t,e);return world.height(p.x,p.z)}
  const point=(t,e,y)=>[e,y,-t]
  const box=(t,e,y,long,wide,high,color,mat=0)=>m.box(e,y,-t,wide,high,long,color,mat)
  const {t,e,long,wide}=station,y=elevation(t,e)
  box(t,e,y+.16,long+.12,wide+.1,.43,concrete)
  box(t,e,y+1.86,long,wide,3.34,'#ced2c5')
  box(t,e,y+.86,long+.02,wide+.04,.85,'#38454a')
  // Track-facing glass bay, separated panes and numbered timing mast.
  const face=e+wide/2
  for(let i=-2;i<=2;i++){
    box(t+i*2.34,face+.018,y+2.31,2.24,.065,1.63,'#41535c',2)
    box(t+i*2.34,face+.056,y+3.12,2.32,.09,.11,metal,6)
  }
  box(t,e,y+3.66,long+.42,wide+.45,.24,charcoal)
  box(t,e,y+4.02,long,wide,.46,'#23383b')
  const panel=(along,high)=>point(t+along,face+.026,y+high)
  sign(panel(-4.75,3.79),panel(4.75,3.79),panel(4.75,4.24),panel(-4.75,4.24),'HWASUN  MOTOR  CLUB','#23383b','#d3f7d4')
  const tower=t-long/2+.12
  box(tower,e,y+4.96,.23,4.7,1.58,'#1f2b30')
  const title=(across,high)=>point(tower-.121,e+across,y+high)
  sign(title(-2.26,4.37),title(2.26,4.37),title(2.26,5.54),title(-2.26,5.54),'STUNT','#25343b','#f2eedb')
  for(let i=0;i<3;i++)box(tower-.005,e+(i-1)*1.53,y+5.65,.26,1.49,.11,stuntLanes[i].color,3)
  for(const end of [-1,1]){
    box(t+end*(long*.5+.015),e,y+1.64,.08,1.46,2.46,steel)
    box(t+end*(long*.5+.068),e,y+1.98,.04,1.08,.69,'#323e46',2)
  }
  for(const b of bleachers){
    const y=elevation(b.t,b.e)
    box(b.t,b.e,y+b.high*.5-.015,b.long,b.wide,b.high+.03,'#69797d')
    box(b.t,b.e,y+b.high+.05,b.long,.98,.10,b.row%2?'#536170':'#77868a')
    box(b.t,b.e-b.wide*.46,y+b.high-.06,b.long,.055,.12,cream)
    for(let j=-3;j<=3;j++)box(b.t+j*1.37,b.e+.03,y+b.high+.16,.88,.55,.14,
      j===-3||j===3?'#c48659':'#67797e')
  }
  for(const {t,e} of lights){
    const y=elevation(t,e),side=Math.sign(e),h=9.9
    box(t,e,y+.10,.76,.76,.28,concrete)
    box(t,e,y+.54,.42,.42,.8,charcoal)
    box(t,e,y+.91,.43,.43,.19,'#f49c47')
    for(const dt of [-.12,.12])for(const de of [-.12,.12])
      m.beam(point(t+dt,e+de,y+.83),point(t+dt,e+de,y+h),.041,steel,6)
    for(let i=0;i<9;i++)for(const dt of [-.12,.12])
      m.beam(point(t+dt,e-.12,y+.91+i),point(t+dt,e+.12,y+1.87+i),.022,metal,6)
    box(t,e,y+h,2.3,.34,.21,charcoal)
    for(const dt of [-.76,0,.76]){
      const outer=e-side*.27
      box(t+dt,e,y+h+.28,.67,.43,.55,charcoal)
      const pixel=(x,v)=>point(t+dt+x,outer-side*v*.32,y+h+.02+v)
      for(const k of [-1,1]){
        const a=k*.147
        m.quad(pixel(a-.13,0),pixel(a+.13,0),pixel(a+.13,.41),pixel(a-.13,.41),'#fff0c6',5)
      }
      box(t+dt,outer,y+h+.52,.71,.43,.07,steel)
    }
  }
  for(let i=0;i<flags.length;i++){
    const {t,e}=flags[i],y=elevation(t,e),lane=stuntLanes[i%3],side=Math.sign(e)
    box(t,e,y+.08,.48,.48,.19,charcoal)
    m.beam(point(t,e,y),point(t,e,y+4.9),.063,metal,6)
    // Cut a scalloped trailing edge and a lighter hem into each fabric pennant.
    const cloth=(i,j)=>point(t+i*.28,e+side*(.08+.15*Math.sin(i*.84)),y+4.85-i*.028-j*(1.75-.16*i))
    for(let i=0;i<7;i++){
      m.quad(cloth(i,0),cloth(i+1,0),cloth(i+1,1),cloth(i,1),i<2?cream:lane.color)
      m.quad(cloth(i,.78),cloth(i+1,.61),cloth(i+1,.79),cloth(i,.96),charcoal)
    }
  }
}
