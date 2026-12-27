// Original AX1 gasoline body. X spans the axles, Y points up, the bonnet faces -Z.
import {tint} from './mesh.js'

const spec={length:3.595,width:1.595,height:1.605,axleFront:1.108,axleRear:1.292,track:1.392,radius:.30815}
const half=spec.length/2, plates=[.391,-half,.458,half]
const trim='#21272a',dark='#11191d',graphite='#3c4446',satin='#afb7b7',lens='#283f49'
const red='#db3739',white='#e8fbff'
const mix=(a,b,k)=>a+(b-a)*k
const curve=(rows,z)=>{
  let i=1
  while(i<rows.length-1&&rows[i][0]<z)i++
  const a=rows[i-1],b=rows[i],k=Math.min(1,Math.max(0,(z-a[0])/(b[0]-a[0])))
  return a.slice(1).map((v,j)=>mix(v,b[j+1],k))
}
// Station, half width, shoulder height and top crown.
const stations=[
  [-half,.726,.795,.831],[-1.68,.769,.84,.861],[-1.45,.789,.876,.91],[-1.12,.7975,.903,.94],
  [-.79,.78,.906,.956],[-.32,.778,.914,.963],[.21,.778,.93,.967],[.69,.782,.957,.98],
  [1.14,.7975,.975,.999],[1.39,.794,.988,1.008],[1.65,.775,.977,.992],[half,.741,.94,.965]
]
const sides=[-1,1], axles=[-spec.axleFront,spec.axleRear]
const well=spec.radius+.045
function arc(z){
  const dz=Math.min(...axles.map(a=>Math.abs(z-a)))
  return dz<=well+.000001?spec.radius+Math.sqrt(Math.max(0,well*well-dz*dz)):.178
}
function edge(z,y,x){
  const start=z<0?1.41:1.60
  const k=Math.max(0,(Math.abs(z)-start)/(half-start))
  const corner=z>0?.081:.139,under=z>0?.035:.071
  const wrap=k<.5?k*k*1.5:k*1.25-.25
  return z-Math.sign(z)*wrap*(.025+corner*(Math.abs(x)/.7975)**3+under*Math.max(0,.49-y)/.31)
}
function section(z,s){
  const [w,h,top]=curve(stations,z),a=arc(z)
  return [[.886,a],[.986,a+.002],[1,a+.065],[.974,a+.086],[.971,mix(a+.086,h-.087,.53)],
    [.999,h-.087],[.986,h-.027],[.935,h],[.73,top-.009],[0,top]].map(([frac,y])=>{
    const x=s*w*frac
    return [x,y,edge(z,y,x)]
  })
}
function shell(m,col){
  const cuts=new Set(stations.map(r=>r[0]))
  for(const axle of axles){
    for(let i=0;i<=13;i++)cuts.add(axle+well*Math.cos(i*Math.PI/13))
    for(const side of sides)cuts.add(axle+side*(well+.001))
  }
  const rings=[...cuts].sort((a,b)=>a-b)
  const fills=[dark,trim,graphite,col,tint(col,.94),col,col,col,col]
  for(const s of sides){
    let last=section(rings[0],s)
    for(const z of rings.slice(1)){
      const next=section(z,s)
      for(let j=0;j<5;j++)m.quad(last[j],next[j],next[j+1],last[j+1],fills[j],j<3?0:1)
      last=next
    }
    last=section(stations[0][0],s)
    for(const [z] of stations.slice(1)){
      const next=section(z,s)
      for(let j=5;j<9;j++)m.quad(last[j],next[j],next[j+1],last[j+1],fills[j],1)
      last=next
    }
    for(const axle of axles){
      const samples=rings.filter(z=>Math.abs(z-axle)<well+.002)
      for(let i=1;i<samples.length;i++){
        const a=section(samples[i-1],s)[0],b=section(samples[i],s)[0]
        const p=[s*.566,a[1],a[2]],q=[s*.566,b[1],b[2]]
        m.quad(a,b,q,p,dark);m.tri(p,q,[s*.566,spec.radius-.02,axle],dark)
      }
    }
    for(const seam of [[[-.734,.33],[-.795,.68],[-.768,.89]],[[.104,.29],[.146,.61],[.116,.914]],[[.766,.30],[.83,.65],[.986,.95]]]){
      const coords=[]
      for(let j=1;j<seam.length;j++){
        const [z1,y1]=seam[j-1],[z2,y2]=seam[j]
        const levels=[y1,y2]
        for(let n=1;n<4;n++)levels.push(mix(y1,y2,n/4))
        // Include each fold across the upper door so the reveal stays on the metal.
        for(const [idx,p] of section((z1+z2)*.5,s).entries()){
          if(idx>2&&idx<8&&p[1]>y1&&p[1]<y2)levels.push(p[1])
        }
        for(const y of [...new Set(levels)].sort((a,b)=>a-b)){
          if(coords.length&&Math.abs(y-coords.at(-1)[1])<.001)continue
          const z=mix(z1,z2,(y-y1)/(y2-y1)),cut=section(z,s)
          let i=2
          while(i<7&&cut[i+1][1]<y)i++
          const a=cut[i],b=cut[i+1],k=Math.max(0,Math.min(1,(y-a[1])/(b[1]-a[1])))
          coords.push([mix(a[0],b[0],k)+s*.006,y,mix(a[2],b[2],k)])
        }
      }
      for(let i=1;i<coords.length;i++){
        const a=coords[i-1],b=coords[i]
        m.quad([a[0],a[1],a[2]-.004], [b[0],b[1],b[2]-.004],
          [b[0],b[1],b[2]+.004], [a[0],a[1],a[2]+.004], '#394142')
      }
    }
    // Bonnet shut line runs from the upper lamp to the base of the A-pillar.
    const bonnetEdge=(z,f)=>{
      const cut=section(z,s),a=cut[7],b=cut[8]
      return [mix(a[0],b[0],f),mix(a[1],b[1],f)+.004,mix(a[2],b[2],f)]
    }
    let prev=bonnetEdge(-half,.40)
    for(const z of [-1.68,-1.45,-1.12,-.94,-.812]){
      const next=bonnetEdge(z,mix(.40,.13,(z+half)/(half-.812)))
      m.quad(prev,next,[next[0]-s*.006,next[1]+.001,next[2]],[prev[0]-s*.006,prev[1]+.001,prev[2]],'#4a4d49')
      prev=next
    }
    m.box(s*.770,.832,-.070,.021,.040,.14,dark)
    m.box(s*.783,.838,-.067,.018,.022,.133,tint(col,.83),1)
  }
  m.box(0,.26,.01,1.105,.147,3.13,dark)
}

// A continuous six-sided glasshouse follows the short bonnet and tall rear hatch.
// Front and rear glazing wrap around the crown. The C-pillar handle sits in its own recess.
const cabin=[
  [-.812,.012,.724],[-.738,.087,.718],[-.61,.243,.703],[-.386,.494,.67],[-.304,.552,.654],
  [-.19,.594,.639],[.13,.607,.633],[.37,.606,.633],[.91,.578,.638],[1.156,.561,.633],
  [1.394,.522,.629],[1.497,.484,.632],[1.558,.408,.652],[1.635,.057,.679],[1.644,.014,.683]
]
function cabinPoint(s,z,h){
  const [w,belt]=curve(stations,z),[rise,topW]=curve(cabin,z)
  const low=[s*w*.932,belt,edge(z,belt,w*.932)]
  const upper=[s*topW,belt+rise,edge(z,belt+rise,topW)]
  return [mix(low[0],upper[0],h),mix(low[1],upper[1],h),mix(low[2],upper[2],h)]
}
function roof(s,z,v){
  const a=cabinPoint(s,z,1)
  // Preserve the outer rollover while flattening most of the roof panel.
  const f=Math.min(1,curve(cabin,z)[0]*8)
  return [a[0]*v,a[1]+(.018*f+.008)*(1-v*v),mix(z,a[2],v*v)]
}
function canopy(m,col){
  const zs=[...new Set([...cabin.map(r=>r[0]),-.685,-.302,-.218,.108,.180,.76,1.085,1.251,1.401,1.523,1.615])].sort((a,b)=>a-b)
  const cross=[0,.49,.87,.94,1],heights=[0,.052,.84,.927,1]
  for(const s of sides){
    for(let i=1;i<zs.length;i++){
      const a=zs[i-1],b=zs[i],mid=(a+b)/2
      const screen=(mid>-.738&&mid<-.302)||(mid>1.523&&mid<1.615)
      for(let j=1;j<cross.length;j++){
        const u=cross[j-1],v=cross[j],glazing=screen&&u<.87
        m.quad(roof(s,a,u),roof(s,b,u),roof(s,b,v),roof(s,a,v),
          glazing?lens:screen&&v<=.94?dark:col,glazing?2:screen&&v<=.94?0:1)
      }
      const window=(mid>-.685&&mid<.108)||(mid>.18&&mid<1.085)||(mid>1.251&&mid<1.401)
      const pillar=mid<-.685||mid>1.401
      for(let j=1;j<heights.length;j++){
        const lo=heights[j-1],hi=heights[j],glass=window&&j===2
        const paint=pillar||j===4
        m.quad(cabinPoint(s,a,lo),cabinPoint(s,b,lo),cabinPoint(s,b,hi),cabinPoint(s,a,hi),
          glass?lens:paint?col:dark,glass?2:paint?1:0)
      }
    }
    // The upright rear door pull is concealed in the black C-pillar.
    const patch=(z,h,d)=>{const p=cabinPoint(s,z,h);p[0]+=s*d;return p}
    m.quad(patch(1.115,.33,.006),patch(1.218,.33,.006),patch(1.218,.79,.006),patch(1.115,.79,.006),trim)
    m.beam(patch(1.194,.41,.018),patch(1.194,.72,.018),.012,'#697172',6)
    const mirrorBase=cabinPoint(s,-.60,.14)
    m.beam(mirrorBase,[s*.806,.996,-.565],.023,trim)
    const slice=(a,k,z)=>[s*(.831+Math.cos(a)*.090*k),1.018+Math.sin(a)*.052*k,z]
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6,c=i<6?col:trim
      m.quad(slice(a,.38,-.667),slice(b,.38,-.667),slice(b,1,-.6),slice(a,1,-.6),c,i<6?1:0)
      m.tri(slice(a,.38,-.667),slice(b,.38,-.667),[s*.831,1.018,-.675],c,i<6?1:0)
      m.quad(slice(a,1,-.6),slice(b,1,-.6),slice(b,.86,-.559),slice(a,.86,-.559),trim)
      m.tri(slice(a,.86,-.559),slice(b,.86,-.559),[s*.831,1.018,-.560],'#a9b9c1',6)
    }
    const rail=[[s*.523,1.538,-.275],[s*.526,1.583,-.125],[s*.525,1.59,.14],[s*.526,1.59,.87],[s*.523,1.566,1.228],[s*.516,1.527,1.36]]
    for(let i=1;i<rail.length;i++)m.beam(rail[i-1],rail[i],.015,trim)
    for(const z of [-.11,.60,1.21]){
      const y=roof(s,z,.81)[1]
      m.box(s*.524,(y+1.583)/2,z,.052,Math.abs(1.583-y)+.002,.094,trim)
    }
  }
}

function ends(m,col){
  const point=(k,x,y,d=0)=>[x,y,edge(k*half,y,x)+k*d]
  const band=(k,x1,x2,b,t,d,color,mat=0)=>{
    const n=Math.max(1,Math.ceil(Math.abs(x2-x1)/.089))
    for(let i=0;i<n;i++){
      const x=mix(x1,x2,i/n),xx=mix(x1,x2,(i+1)/n)
      m.quad(point(k,x,b,d),point(k,xx,b,d),point(k,xx,t,d),point(k,x,t,d),color,mat)
    }
  }
  // Each annulus has a recessed projector, a reflector bowl and a separate light guide.
  const circle=(k,x,y,radii,colors,materials,depths)=>{
    const segments=20
    const p=(i,r,d)=>point(k,x+r*Math.cos(i*2*Math.PI/segments),y+r*Math.sin(i*2*Math.PI/segments),d)
    for(let j=1;j<radii.length;j++)for(let i=0;i<segments;i++){
      const a=p(i,radii[j-1],depths[j-1]),b=p(i+1,radii[j-1],depths[j-1])
      if(radii[j]===0)m.tri(a,b,p(0,0,depths[j]),colors[j-1],materials[j-1])
      else m.quad(a,b,p(i+1,radii[j],depths[j]),p(i,radii[j],depths[j]),colors[j-1],materials[j-1])
    }
  }
  for(const k of sides){
    const rim=section(k*half,1)
    const yRows=[1,2,3,4,5,6,7]
    const divisions=[-1,-.89,-.73,-.50,0,.50,.73,.89,1]
    for(let j=1;j<yRows.length;j++)for(let i=1;i<divisions.length;i++){
      const low=rim[yRows[j-1]],high=rim[yRows[j]],u=divisions[i-1],v=divisions[i]
      m.quad(point(k,low[0]*u,low[1]),point(k,low[0]*v,low[1]),
        point(k,high[0]*v,high[1]),point(k,high[0]*u,high[1]),j<3?trim:col,j<3?0:1)
    }
    for(const s of sides)for(let j=8;j<10;j++){
      const a=rim[j-1],b=rim[j]
      if(b[0]===0)m.tri(point(k,a[0]*s,a[1]),point(k,0,b[1]),point(k,0,a[1]),col,1)
      else m.quad(point(k,a[0]*s,a[1]),point(k,b[0]*s,b[1]),point(k,0,b[1]),point(k,0,a[1]),col,1)
    }
    const py=k<0?plates[0]:plates[2]
    m.box(0,py,k*(half-.019),.551,.14,.03,trim)
    m.box(0,py,k*(half-.006),.52,.11,.012,'#e1e3df')
  }
  band(-1,-.694,.694,.451,.703,.009,trim)
  band(-1,-.443,.443,.463,.689,.012,'#333c3f')
  // The triangular openings form a bright metal lattice across the petrol model's grille.
  for(let row=0;row<3;row++)for(let col=-4;col<=4;col++){
    const x=col*.086+(row%2)*.039,y=.475+row*.068
    const p=(dx,dy,d)=>point(-1,x+dx,y+dy,d)
    m.tri(p(-.040,.055,.018),p(.040,.055,.018),p(0,0,.018),'#acb2b1',6)
    m.tri(p(-.024,.046,.020),p(.024,.046,.020),p(0,.015,.020),trim)
  }
  band(-1,-.512,.512,.216,.298,.014,satin,6)
  band(-1,-.464,.464,.270,.329,.017,dark)
  band(1,-.692,.692,.762,.925,.010,'#251e24')
  band(1,-.53,.53,.223,.279,.016,satin,6)
  for(const s of sides){
    const a=s*.554
    circle(-1,a,.574,[.149,.141,.129,.113,.088,.062,.043,0],[trim,'#697476',white,'#263235',satin,'#4c626f','#becfd5'],[0,6,3,0,6,2,5],[.014,.024,.023,.024,.018,.026,.024,.036])
    band(-1,s*.399,s*.703,.744,.790,.011,dark)
    band(-1,s*.455,s*.692,.760,.777,.018,'#d0dde1',5)
    band(-1,s*.399,s*.443,.757,.775,.019,'#dca35b')
    for(let row=0;row<2;row++)for(let j=0;j<5;j++){
      const x=s*(.267+j*.085),y=.783+row*.062
      const p=(dx,dy)=>point(1,x+s*dx,y+dy,.019)
      m.tri(p(-.038,.047),p(.038,.047),p(.011,-.003),red,4)
      m.tri(p(-.033,.044),p(.028,.044),p(.013,.026),'#f0574c',4)
    }
    circle(1,s*.580,.493,[.107,.094,.078,.065,0],[trim,'#797d7f','#a33236','#954747'],[0,6,4,4],[.012,.023,.022,.020,.023])
    const lip=(x,y)=>point(1,s*x,y,.006)
    m.beam(lip(.50,.348),lip(.432,.31),.004,'#434744')
    m.beam(lip(.432,.31),lip(0,.31),.004,'#434744')
  }
  band(1,-.16,.16,.605,.625,.013,'#434a49')
  // Wipers follow the glazing rather than the world horizontal plane.
  m.beam(roof(1,-.698,.76),roof(1,-.66,.12),.0055,dark)
  m.beam(roof(-1,-.698,.61),roof(-1,-.662,.13),.0055,dark)
  m.beam(roof(-1,1.586,.46),roof(1,1.589,.35),.007,trim)
}

export const casper={
  name:'캐스퍼',make:'현대',year:'2024 · AX1',spec,plates,hood:1.62,mass:1020,tuning:[38,4.95,1.05],
  build(m,color='#7e8772'){shell(m,color);canopy(m,color);ends(m,color)}
}
