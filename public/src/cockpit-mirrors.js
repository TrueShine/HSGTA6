import {plate} from './cockpit-trim.js'
import {tint} from './mesh.js'

const graphite='#20262b',rubber='#151a1d',satin='#7e8587'

// A single rear camera supplies the central field and the two outer fields.
// Assign UVs across a convex fan so rounded corners share the same view.
function mirrorFace(m,point,edge,mat,uv){
  const centre=[0,0]
  for(let i=0;i<edge.length;i++){
    const a=edge[i],b=edge[(i+1)%edge.length]
    const normal=(mat<<24)|0x007f0000
    for(const q of [centre,a,b]){
      const [u,v]=q
      m.push(point(u,v),normal,0xffffff,...uv(u,v))
    }
  }
}
const oval=Array.from({length:24},(_,i)=>{
  const a=2*Math.PI*i/24
  return [Math.cos(a),Math.sin(a)]
})
const soft=[[-1,-.45],[-.93,-.76],[-.73,-.93],[-.29,-1],[.63,-.95],[.89,-.8],[.99,-.46],
  [1,.28],[.92,.61],[.66,.87],[.21,1],[-.27,.96],[-.68,.81],[-.91,.55],[-1,.23]]
const wedge=[[-1,-.48],[-.92,-.83],[-.62,-.94],[.09,-.95],[.69,-.84],[.9,-.64],[1,-.12],
  [.97,.30],[.8,.60],[.42,.87],[-.23,.95],[-.66,.84],[-.93,.46],[-1,.09]]
const square=[[-1,-.64],[-.96,-.84],[-.85,-.97],[-.57,-1],[.73,-1],[.91,-.94],[.99,-.75],
  [1,.68],[.96,.88],[.82,.98],[.17,1],[-.78,.98],[-.94,.89],[-1,.70]]

export function sideGlass(m,side,paint,kind,d,sill){
  const s=Math.sign(side),coach=kind==='bus',work=d.form==='work',large=coach||work
  const jcw=d.form==='oxford',low=kind==='track'||kind==='m4'||kind==='roadster'
  const wide=kind==='suv'||d.form==='gallery'||kind==='truck'
  const edges=jcw?oval:wide||large||d.id==='cybertruck'?square:low?wedge:soft
  const w=large?.11:wide?.106:jcw?.087:.098,h=large?.132:wide?.068:jcw?.080:low?.048:.059
  const x=side+s*(coach?.164:large?.122:.076),z=coach?-.739:work?-.897:low?-.794:-.762
  const y=large?-.068:low?-.117:wide?-.120:-.133
  // Each pane faces in towards the driver's eye. Rotate the cap with the
  // glass, or the passenger sees the back of the housing on a right glance.
  const aim=s>0?.55:.285,ca=Math.cos(aim),sa=Math.sin(aim)
  const p=(u,v,k=1,depth=0)=>[x+s*(w*u*k*ca-depth*sa),y+h*v*k+.008*u,z+w*u*k*sa+depth*ca]
  const cap=jcw?'#a8322a':d.id==='m4'||d.id==='m4c'||d.inlay==='carbon'||large?'#242a30':paint
  // Door sail and hinge. The outer body wraps around the glass on all sides.
  const a=[side,sill-.022,z+.122],b=[side,sill-.022,z-.094],c=[side,sill+.094,z-.022]
  m.tri(a,b,c,graphite)
  m.beam(a,c,.009,'#464c51')
  const foot=[side+s*.002,sill+.031,z+.033]
  m.beam(foot,p(-.41,-.65,1,-.041),large?.024:.019,graphite)
  m.beam([side,sill+.042,z-.029],p(-.50,-.40,1,-.044),.013,'#4b5155')
  if(large)m.beam([side,.151,z],p(-.45,.85,1,-.036),.013,graphite)
  for(let i=0;i<edges.length;i++){
    const [u,v]=edges[i],[a,b]=edges[(i+1)%edges.length]
    for(const [k,h,l,t,color,mat] of [
      [.72,-.081,1.04,-.027,v<-.55?graphite:cap,1],
      [1.04,-.027,1,.001,v<-.55?graphite:cap,1],
      [1,.001,.982,.004,graphite,0],[.982,.004,.951,.004,'#434749',0],[.951,.004,.901,-.003,rubber,0]
    ])m.quad(p(u,v,k,h),p(a,b,k,h),p(a,b,l,t),p(u,v,l,t),color,mat)
  }
  mirrorFace(m,(u,v)=>p(u,v,.909,-.002),edges,49,(u,v)=>[.50+s*(.185+u*(large?.060:.107)),.447+.394*v])
}

const rim=[[-1,-.53],[-.977,-.81],[-.916,-.98],[-.84,-1],[.84,-1],[.913,-.971],[.977,-.81],
  [1,-.52],[1,.52],[.978,.819],[.921,.971],[.862,1],[-.841,1],[-.918,.974],[-.978,.8],[-1,.52]]
export function rearGlass(m,d,kind,roof,nose,top){
  const retro=['retro','mini','classic','work'].includes(d.form)
  const coach=kind==='bus',thin=['tablet','pixel','rocket','curve','wrap'].includes(d.form)
  const depth=coach?.74:kind==='track'||kind==='roadster'?.532:.565
  const x=coach?.349:.241,y=coach?.220:.162
  const w=coach?.146:retro?.096:thin?.113:.106,h=coach?.043:thin?.029:.033
  const mount=y+.116,base=top-.155
  const glass=nose+.04+(-.4-nose-.04)*(mount-base)/(roof-base)
  const p=(u,v,k=1,l=0)=>[x+w*u*k,y+h*v*k,-depth+w*u*.173+h*v*.105+l]
  // Tapered rain/light sensor shroud ending at a ball joint. Older mirrors
  // retain the simple stalk and mechanical anti-glare lever.
  if(!retro){
    const z=nose+.04+(-.4-nose-.04)*(y+.041-base)/(roof-base)
    const a=[x-.062,mount+.028,glass+.042],b=[x+.062,mount+.028,glass+.042]
    const c=[x+.042,y+.026,z+.013],e=[x-.042,y+.026,z+.013]
    m.quad(a,b,c,e,graphite)
    m.quad(a,e,[e[0],e[1],z+.058],[a[0],a[1],a[2]+.023],rubber)
    for(let i=0;i<4;i++)m.beam([x-.026,mount-.02-i*.007,glass+.019-i*.007],[x+.026,mount-.02-i*.007,glass+.019-i*.007],.0012,'#33383c')
  }
  plate(m,x,y+.052,-depth-.038,.049,.033,.021,.009,graphite)
  m.beam([x,mount,glass+.026],[x,y+.062,-depth-.031],.014,'#24292d')
  m.beam([x,y+.065,-depth-.030],p(0,.32,1,-.016),.012,'#353b40')
  for(let i=0;i<rim.length;i++){
    const [u,v]=rim[i],[a,b]=rim[(i+1)%rim.length]
    m.tri(p(0,0,1,-.035),p(a,b,.89,-.024),p(u,v,.89,-.024),rubber)
    m.quad(p(u,v,.89,-.024),p(a,b,.89,-.024),p(a,b,1),p(u,v,1),graphite)
    m.quad(p(u,v,1),p(a,b,1),p(a,b,.978,.002),p(u,v,.978,.002),thin?satin:'#4c5154',6)
    m.quad(p(u,v,.978,.002),p(a,b,.978,.002),p(a,b,thin?.942:.882,.002),p(u,v,thin?.942:.882,.002),rubber)
  }
  mirrorFace(m,(u,v)=>p(u,v,thin?.948:.888,.0016),rim,46,(u,v)=>[.5+u*.5,.5+v*.5])
  if(retro)plate(m,x,y-h-.003,-depth+.003,.029,.010,.013,.003,graphite)
  else{
    m.box(x,y-h-.002,-depth,.040,.006,.012,rubber)
    m.box(x+.009,y-h-.002,-depth+.0065,.0026,.0018,.0004,'#65b890',50)
    m.box(x-.004,y-h-.001,-depth+.007,.011,.0017,.001,tint(satin,.8))
  }
}
