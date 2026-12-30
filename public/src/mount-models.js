// Metres relative to the hooves. All muzzles face local -Z.
import {TAU} from './math.js'
import {orb} from './fair-models.js'
import {saddleHeight} from './mounts.js'

export const breeds={
  pig:{width:.316,hip:.54,leg:.100,front:-.38,rear:.43,track:.222,hoof:.057,
    coat:'#dea097',sock:'#d99b96',foot:'#745851',pad:'#598b88',trim:'#e2c88f',tail:[0,.733,.68]},
  cow:{width:.395,hip:.99,leg:.125,front:-.51,rear:.58,track:.277,hoof:.095,
    coat:'#f0e8d5',sock:'#eee6d4',foot:'#554a44',pad:'#9f4c44',trim:'#edc18a',tail:[0,1.26,.84]},
  horse:{width:.328,hip:1.105,leg:.113,front:-.55,rear:.60,track:.235,hoof:.105,
    coat:'#a45d3d',sock:'#e9d9ba',foot:'#544740',pad:'#345f70',trim:'#eed397',tail:[0,1.385,.85]}
}
const dark='#30272b',leather='#684332',gold='#bd9559'
const unit=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d)}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const ball=(m,x,y,z,rx,ry,rz,c,n=12)=>orb(m,x,y,z,rx,ry,rz,c,0,n,6)

// Oval sections along the spine, mane, horns and joints.
function tube(m,path,color,n=10,axis=[1,0,0]){
  let previous
  for(let j=0;j<path.length;j++){
    const p=path[j],a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)]
    const normal=unit(b.slice(0,3).map((v,k)=>v-a[k]))
    const v=unit(cross(normal,axis)),u=cross(v,normal)
    const ring=Array.from({length:n},(_,i)=>{
      const t=TAU*i/n,rx=Math.cos(t)*p[3],ry=Math.sin(t)*(p[4]??p[3])
      return normal.map((_,k)=>p[k]+rx*u[k]+ry*v[k])
    })
    const tint=Array.isArray(color)?color[Math.min(color.length-1,Math.max(0,j-1))]:color
    for(let i=0;i<n;i++){
      const k=(i+1)%n
      if(previous)m.quad(previous[i],previous[k],ring[k],ring[i],tint)
      else m.tri(p,ring[k],ring[i],tint)
      if(j===path.length-1)m.tri(p,ring[i],ring[k],tint)
    }
    previous=ring
  }
}
function line(m,path,r,c){
  for(let i=1;i<path.length;i++)m.beam(path[i-1],path[i],r,c)
}
const profiles={
  pig:[[-.65,.64,.13,.18],[-.54,.63,.24,.26],[-.34,.62,.316,.285],[-.09,.60,.332,.286],
    [.19,.60,.337,.287],[.43,.62,.32,.278],[.59,.64,.255,.23],[.69,.64,.155,.149],[.733,.64,.035,.052]],
  cow:[[-.85,1.11,.15,.226],[-.66,1.10,.279,.322],[-.46,1.075,.350,.358],[-.12,1.035,.391,.356],
    [.21,1.028,.405,.354],[.49,1.055,.393,.349],[.69,1.09,.347,.318],[.83,1.096,.240,.240],[.91,1.10,.065,.12]],
  horse:[[-.87,1.21,.16,.264],[-.67,1.20,.247,.342],[-.51,1.20,.302,.369],[-.23,1.16,.322,.357],
    [.04,1.15,.323,.36],[.30,1.17,.317,.345],[.55,1.21,.343,.337],[.72,1.23,.290,.28],[.86,1.24,.172,.188],[.90,1.26,.046,.09]]
}
function skin(rows,z,a,offset=0){
  let j=1
  while(j<rows.length-1&&z>rows[j][0])j++
  const lo=rows[j-1],hi=rows[j],t=Math.max(0,Math.min(1,(z-lo[0])/(hi[0]-lo[0])))
  const mix=k=>lo[k]+(hi[k]-lo[k])*t
  return [(mix(2)+offset)*Math.sin(a),mix(1)+(mix(3)+offset)*Math.cos(a),z]
}
function torso(m,kind){
  const rows=profiles[kind],n=16,c=breeds[kind].coat
  for(let j=1;j<rows.length;j++){
    for(let i=0;i<n;i++){
      const a=TAU*i/n,b=TAU*(i+1)/n,l=rows[j-1][0],r=rows[j][0]
      m.quad(skin(rows,l,a),skin(rows,r,a),skin(rows,r,b),skin(rows,l,b),c)
      if(j===1)m.tri([0,rows[0][1],l],skin(rows,l,a),skin(rows,l,b),c)
      if(j===rows.length-1)m.tri([0,rows[j][1],r],skin(rows,r,b),skin(rows,r,a),c)
    }
  }
  if(kind!=='cow')return
  // Broken-edged Holstein markings wrap over the rump and brisket.
  for(const [z,angle,rz,ra,seed] of [[.50,1.5,.31,1.23,1],[-.43,2.0,.29,.79,1.6],
    [.35,-1.61,.27,.96,.34],[-.42,-.98,.29,1.18,2],[-.03,-2.41,.145,.36,2.5],[.58,-.21,.15,.39,.9]]){
    const point=(t,f)=>{
      const r=f*(1+.11*Math.sin(t*3+seed)+.08*Math.sin(t*5-seed))
      return skin(rows,z+Math.cos(t)*rz*r,angle+Math.sin(t)*ra*r,.012)
    }
    const n=22
    for(let i=0;i<n;i++){
      const t=i*TAU/n,u=(i+1)*TAU/n
      m.tri(point(0,0),point(t,.42),point(u,.42),'#373635')
      for(const [a,b] of [[.42,.73],[.73,1]])m.quad(point(t,a),point(t,b),point(u,b),point(u,a),'#373635')
    }
  }
}
function ear(m,s,base,tip,width,color,pink){
  const [x,y,z]=base,[tx,ty,tz]=tip
  const start=[s*x,y,z],end=[s*tx,ty,tz]
  const left=[s*(x*.53+tx*.47-width),y*.52+ty*.48,z*.52+tz*.48]
  const right=[s*(x*.53+tx*.47+width),left[1]-.023,left[2]+.028]
  const back=[s*(.57*x+.43*tx),left[1]+.014,left[2]+.067]
  const face=[back[0],left[1],left[2]-.035]
  const rim=s===1?[start,left,end,right]:[start,right,end,left]
  for(let i=0;i<4;i++){
    m.tri(back,rim[i],rim[(i+1)%4],color)
    m.tri(face,rim[(i+1)%4],rim[i],color)
  }
  const inner=p=>p.map((v,i)=>v*.69+face[i]*.31-(i===2?.006:0))
  const [a,b,c,d]=rim.map(inner).reverse()
  m.quad(a,b,c,d,pink)
}
function eye(m,s,x,y,z){
  ball(m,s*x,y,z,.022,.029,.033,'#4e3b34',10)
  ball(m,s*(x+.012),y+.001,z-.006,.014,.021,.021,dark,8)
  ball(m,s*(x+.024),y+.010,z-.014,.004,.006,.005,'#e9e1ce',8)
}
function muzzle(m,y,z,rx,ry,color){
  ball(m,0,y,z,rx,ry,.073,color)
  for(const s of [-1,1])ball(m,s*rx*.49,y+.010,z-.061,rx*.14,ry*.28,.014,'#5f4440',10)
}
function pig(m){
  tube(m,[[0,.68,-.455,.263,.222],[0,.68,-.662,.236,.232],[0,.65,-.785,.190,.18],
    [0,.608,-.925,.142,.116],[0,.608,-1.022,.105,.074]],'#e1a49b',14)
  muzzle(m,.616,-1.027,.126,.086,'#ce827d')
  for(const s of [-1,1]){
    ear(m,s,[.122,.849,-.635],[.261,1.049,-.727],.082,'#dfa399','#c78280')
    eye(m,s,.184,.749,-.792)
    line(m,[[s*.142,.605,-.924],[s*.124,.680,-.929],[s*.048,.709,-.936],[0,.712,-.937]],.013,leather)
    line(m,[[s*.095,.559,-.985],[s*.121,.548,-.916],[s*.143,.558,-.867]],.006,'#ad7168')
  }
}
function cow(m){
  tube(m,[[0,1.09,-.46,.295,.307],[0,1.245,-.70,.236,.258],[0,1.406,-.955,.195,.188],
    [0,1.446,-1.123,.162,.157]],'#f0e7d3',14)
  tube(m,[[0,1.46,-.994,.182,.171],[0,1.452,-1.178,.221,.206],[0,1.386,-1.292,.188,.178],
    [0,1.278,-1.416,.159,.127],[0,1.254,-1.490,.155,.098]],'#eee6d2',14)
  muzzle(m,1.254,-1.495,.154,.1,'#b68d85')
  for(const s of [-1,1]){
    tube(m,[[s*.14,1.584,-1.08,.070],[s*.244,1.637,-1.074,.053],[s*.306,1.722,-1.06,.031],
      [s*.321,1.800,-1.074,.004]],['#a99a81','#d7c5a4','#7f7869'],8,[0,0,1])
    tube(m,[[s*.154,1.491,-1.041,.035,.04],[s*.238,1.507,-1.011,.071,.055],
      [s*.317,1.522,-.998,.079,.052],[s*.404,1.55,-1.012,.018,.025]],'#49403a',9,[0,0,1])
    ball(m,s*.294,1.519,-1.063,.072,.027,.012,'#ab8270',10)
    ball(m,s*.322,1.478,-1.048,.028,.041,.010,'#deac4e',8)
    if(s<0)ball(m,-.176,1.482,-1.244,.046,.072,.111,'#49403a')
    eye(m,s,s<0?.219:.194,1.468,-1.254)
  }
  for(const s of [-1,1])line(m,[[s*.035,1.488,-.797],[s*.188,1.362,-.798],
    [s*.235,1.235,-.810],[s*.110,1.073,-.822],[0,1.046,-.831]],.027,'#873e35')
  tube(m,[[0,1.049,-.831,.028,.025],[0,1.007,-.837,.045,.034],[0,.922,-.846,.080,.055]],gold,7)
  ball(m,0,.91,-.848,.027,.029,.026,'#614837',8)
}
function horse(m){
  tube(m,[[0,1.237,-.476,.292,.30],[0,1.421,-.625,.252,.272],[0,1.60,-.754,.190,.222],
    [0,1.769,-.886,.145,.179],[0,1.836,-.995,.127,.138]],'#a96341',14)
  tube(m,[[0,1.831,-.981,.146,.139],[0,1.819,-1.104,.168,.155],[0,1.740,-1.195,.146,.133],
    [0,1.650,-1.318,.118,.108],[0,1.573,-1.447,.099,.109],[0,1.550,-1.494,.087,.078]],'#ad6a49',14)
  ball(m,0,1.55,-1.461,.104,.089,.101,'#705143')
  tube(m,[[0,1.907,-1.087,.031,.022],[0,1.851,-1.176,.044,.023],[0,1.754,-1.291,.026,.020],
    [0,1.635,-1.437,.016,.017]],'#ead9b8',8)
  tube(m,[[.025,1.449,-.401,.049,.038],[.016,1.590,-.53,.077,.083],[.024,1.706,-.637,.083,.099],
    [.029,1.808,-.76,.059,.089],[.019,1.921,-.888,.063,.082],[.017,1.955,-1.02,.060,.05],
    [.031,1.924,-1.115,.067,.044],[.048,1.854,-1.163,.019,.011]],'#47352e',11)
  for(const s of [-1,1]){
    ear(m,s,[.080,1.904,-.974],[.122,2.101,-1.01],.043,'#9d6143','#d29d88')
    eye(m,s,.145,1.806,-1.166)
    ball(m,s*.073,1.553,-1.519,.025,.019,.019,'#443a35',8)
    line(m,[[s*.105,1.936,-1.004],[s*.163,1.819,-1.064],[s*.135,1.687,-1.239],[s*.101,1.565,-1.427]],.014,leather)
    ball(m,s*.118,1.59,-1.403,.014,.027,.026,gold,9)
    line(m,[[s*.103,1.572,-1.431],[s*.085,1.627,-1.440],[0,1.645,-1.447]],.016,leather)
  }
}
function saddle(m,kind){
  const s=breeds[kind],rows=profiles[kind],seat=saddleHeight(kind)
  // Cloth and saddle skirt drape over each animal's actual cross section.
  const sheet=(start,end,width,offset,color)=>{
    const pts=(i,j)=>skin(rows,start+(end-start)*i/8,-width+2*width*j/12,offset)
    for(let i=0;i<8;i++)for(let j=0;j<12;j++)m.quad(pts(i,j),pts(i+1,j),pts(i+1,j+1),pts(i,j+1),color)
  }
  sheet(-.27,.355,1.47,.019,s.trim)
  sheet(-.248,.333,1.40,.025,s.pad)
  sheet(-.177,.246,1.13,.034,'#77503b')
  ball(m,0,seat-.08,.025,.229,.082,.248,'#6d4936',14)
  for(const [z,rx,ry] of [[-.158,.194,.067],[.235,.216,.077]])
    ball(m,0,seat-.04,z,rx,ry,.053,'#81583e')
  const bottom=seat-.61
  for(const side of [-1,1]){
    const x=side*(s.width+.058)
    line(m,[[side*.19,seat-.07,0],[x,seat-.30,-.077],[x,bottom+.083,-.121]],.017,leather)
    line(m,[[x,bottom+.10,-.122],[x,bottom+.013,-.182],[x,bottom,-.070],[x,bottom+.10,-.122]],.013,gold)
  }
}
export function buildReins(m,kind,held){
  const s=breeds[kind],seat=saddleHeight(kind)
  const handY=seat+(held?.096:-.009),handZ=held?-.126:-.042
  for(const side of [-1,1]){
    const start=kind==='horse'?[side*.123,1.59,-1.399]:kind==='cow'?[side*.165,1.31,-1.412]:[side*.142,.642,-.925]
    const midY=(start[1]+handY)*.5,sideX=side*s.width
    line(m,[start,[sideX*.79,start[1]-.020,start[2]*.77],[sideX*.94,midY-.104,-.58],
      [sideX*.63,midY-.031,-.32],[side*.13,handY,handZ]],.009,leather)
    if(!held)line(m,[[side*.13,handY,handZ],[side*.146,seat-.055,.065],[0,seat-.02,.117]],.009,leather)
  }
}
const heads={pig,cow,horse}
export function buildAnimal(m,kind){
  torso(m,kind)
  heads[kind](m)
  saddle(m,kind)
}
export function buildTail(m,kind){
  if(kind==='pig'){
    const path=[[0,0,0,.031]]
    for(let i=0;i<=20;i++){
      const t=i/20,a=t*TAU*1.33,r=.061*(1-.51*t)
      path.push([Math.sin(a)*r,.007+Math.cos(a)*r-.036,.046+.115*t,.022-.012*t])
    }
    tube(m,path,'#d99288',8)
  }else if(kind==='cow'){
    tube(m,[[0,0,0,.046],[.014,-.155,.077,.038],[.019,-.404,.106,.028],[.031,-.69,.13,.019],
      [.032,-.786,.133,.032],[.039,-.879,.142,.038],[.052,-.955,.155,.009]],
      ['#e6ddc8','#e6ddc8','#e6ddc8','#554639','#3c3630','#3c3630'],8)
  }else{
    tube(m,[[0,0,0,.072,.084],[.017,-.083,.111,.099,.085],[.042,-.245,.20,.107,.088],
      [.063,-.492,.222,.096,.082],[.047,-.686,.254,.080,.069],[.037,-.864,.263,.058,.05],
      [.063,-.954,.246,.013,.014]],'#483832',11)
    // Separate overlapping locks give the hanging tail a tapered, uneven edge
    // from the follow camera, with a warm ridge where the stage lights catch it.
    tube(m,[[-.047,-.09,.123,.031,.024],[-.046,-.28,.255,.041,.030],
      [-.039,-.53,.287,.039,.027],[-.042,-.72,.285,.031,.022],[-.018,-.882,.307,.009,.007]],
      '#594238',7)
    tube(m,[[.056,-.14,.176,.034,.022],[.106,-.35,.258,.033,.023],
      [.101,-.58,.29,.031,.021],[.072,-.78,.32,.024,.018],[.088,-.935,.297,.006,.005]],
      '#654a3a',7)
    tube(m,[[.014,-.21,.242,.024,.018],[.027,-.44,.303,.024,.018],
      [.015,-.69,.319,.022,.015],[.009,-.91,.299,.012,.009],[.024,-.997,.283,.003,.004]],
      '#4c3830',7)
  }
}
export function buildLeg(m,kind,hind,lower,length){
  const s=breeds[kind],r=s.leg,h=length
  if(!lower){
    const solid=hind?s.coat:kind==='cow'?'#48403a':s.coat
    tube(m,[[0,.078,0,.98*r,1.26*r],[0,-h*.20,hind?-.045:.017,r*1.02,r*(hind?1.43:1.08)],
      [0,-h*.50,hind?-.061:.021,r*.81,r*.95],[0,-h*.77,hind?-.010:0,r*.62,r*.72],
      [0,-h,0,r*.53,r*.63],[0,-h-.022,0,r*.39,r*.42]],solid,10)
  }else{
    tube(m,[[0,.022,0,r*.53,r*.63],[0,-h*.10,hind?.018:0,r*.57,r*.65],
      [0,-h*.38,hind?.011:0,r*.39,r*.42],[0,-h*.76,0,r*.35,r*.40],[0,-h*.90,-.004,r*.41,r*.47],
      [0,-h,-.009,r*.39,r*.41]],[s.coat,s.coat,s.sock,s.sock,s.sock],9)
  }
}
export function buildHoof(m,kind){
  const s=breeds[kind],h=s.hoof,r=s.leg
  const toe=(x,width)=>tube(m,[[x,h*.34,0,width*.68,r*.50],[x,0,-h*.10,width*.86,r*.62],
    [x,-h*.82,-h*.33,width,r*.87],[x,-h*.98,-h*.36,width*.94,r*.85]],s.foot,9)
  if(kind==='horse')toe(0,r*.66)
  else for(const side of [-1,1])toe(side*r*.292,r*.28)
}
