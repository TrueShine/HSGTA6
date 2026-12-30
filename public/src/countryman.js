import {enamelBadge,hoodFold} from './crossover-trim.js'
// 2022 Countryman JCW ALL4, F60 LCI. Metres, front at -Z. See docs/countryman.md.
import {tint} from './mesh.js'

export const countrymanSpec=Object.freeze({
  axleFront:1.3145,axleRear:1.3555,track:1.566,radius:.3411,
  length:4.297,width:1.822,height:1.557
})

const {axleFront,axleRear,radius}=countrymanSpec
const axles=[-axleFront,axleRear]
const red='#d71926', black='#10151a', cladding='#262c30', metal='#9eabad'
const paint=1, glass=2, drl=3, brake=4, lamp=5, chrome=6
const mix=(a,b,t)=>a+(b-a)*t
const sides=[-1,1]
const front=[0,0,-1],back=[0,0,1],up=[0,1,0]

// Mirrored sections still need exterior normals for paint reflections and the night lights.
function face(m,points,out,col,mat=0){
  const [a,b,c]=points
  const u=b.map((v,i)=>v-a[i]),v=c.map((p,i)=>p-a[i])
  const dot=(u[1]*v[2]-u[2]*v[1])*out[0]+(u[2]*v[0]-u[0]*v[2])*out[1]+(u[0]*v[1]-u[1]*v[0])*out[2]
  if(dot<0)points.reverse()
  if(points.length===3)m.tri(...points,col,mat)
  else m.quad(...points,col,mat)
}
function sample(rows,z){
  let i=1
  while(i<rows.length-1&&rows[i][0]<z)i++
  const a=rows[i-1],b=rows[i],t=(z-a[0])/(b[0]-a[0])
  return a.slice(1).map((v,j)=>mix(v,b[j+1],t))
}

// Closed contours on the two curved ends. The first loop is the outermost bezel.
function inset(m,outline,out,center,bands){
  let previous
  for(const [size,depth,col,mat] of bands){
    const ring=outline.map(([x,y])=>center(x*size,y*size,depth))
    if(previous)for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length
      face(m,[previous[i],previous[j],ring[j],ring[i]],out,col,mat)
    }
    previous=ring
  }
  const [,,col,mat]=bands.at(-1)
  const mid=center(0,0,bands.at(-1)[1])
  for(let i=0;i<previous.length;i++)face(m,[mid,previous[i],previous[(i+1)%previous.length]],out,col,mat)
}
function oval(rx,ry,n=20,power=1){
  const round=t=>Math.sign(t)*Math.abs(t)**power
  return Array.from({length:n},(_,i)=>[rx*round(Math.cos(i*2*Math.PI/n)),ry*round(Math.sin(i*2*Math.PI/n))])
}

// z, half width before the wheel flares, shoulder height, bonnet or hatch crown.
const hull=[
  [-2.111,.815,.800,.838],[-1.988,.867,.870,.892],[-1.828,.884,.923,.944],
  [-1.59,.889,.965,.974],[-1.30,.892,.989,.987],[-1.085,.890,.984,1.014],
  [-.85,.881,.981,1.01],[-.18,.878,.989,1.008],[.57,.883,1.002,1.03],
  [1.17,.891,1.046,1.064],[1.45,.892,1.053,1.073],[1.83,.886,1.039,1.060],
  [2.016,.874,1.016,1.028],[2.108,.837,.989,1.012]
]
const wheelGap=.386
function roundEnd(x,z){
  const a=Math.max(0,(Math.abs(z)-1.765)/.345)
  return z-Math.sign(z)*.17*a*a*Math.pow(Math.abs(x)/.85,3.5)
}
function shell(z,s){
  const [w,h,top]=sample(hull,z)
  const d=Math.min(Math.abs(z+axleFront),Math.abs(z-axleRear))
  const foot=d<wheelGap?radius+Math.sqrt(wheelGap**2-d*d):.21
  const lip=Math.max(foot+.008,.312)
  const shape=[
    [w-.031,foot],[w-.006,lip],[w-.017,Math.max(lip+.021,.556)],
    [w,Math.max(lip+.074,h-.146)],[w-.008,h-.042],
    [w-.04,h],[w*.82,mix(h,top,.68)+.008],[w*.63,top+.009],
    [w*.34,top+.005],[0,top]
  ]
  return shape.map(([x,y])=>[s*x,y,roundEnd(x,z)])
}
function body(m,color){
  const stations=new Set(hull.map(a=>a[0]))
  for(const axle of axles){
    for(let i=0;i<=16;i++)stations.add(axle+wheelGap*Math.cos(i*Math.PI/16))
    for(const s of sides)stations.add(axle+s*(wheelGap-.0001))
  }
  const sections=[...stations].sort((a,b)=>a-b)
  for(const s of sides){
    const side=[s,0,0]
    const upper=sections.filter(z=>Math.abs(z)>1.765||hull.some(row=>row[0]===z))
    for(const {steps,start,end} of [{steps:sections,start:0,end:4},{steps:upper,start:4,end:9}]){
      let prev=shell(steps[0],s)
      for(const z of steps.slice(1)){
        const next=shell(z,s)
        for(let j=start;j<end;j++){
          const fill=j===0?cladding:j===1?tint(color,.89):color
          face(m,[prev[j],next[j],next[j+1],prev[j+1]],j<5?side:up,fill,j?paint:0)
        }
        prev=next
      }
    }
    const hood=[-2.10,-1.988,-1.828,-1.59,-1.30,-1.11].map(z=>shell(z,s)[6])
    hoodFold(m,hood,.009,tint(color,.70),tint(color,1.12))
    for(const end of sides){
      const z=end<0?sections[0]:sections.at(-1)
      const rim=shell(z,s)
      // Preserve the end curvature by joining the outer edge to a series of vertical strips.
      const strip=(j,a)=>[a*rim[j][0],rim[j][1],roundEnd(a*rim[j][0],z)]
      for(let j=0;j<5;j++)for(let q=0;q<8;q++){
        const u=q/8,v=(q+1)/8
        face(m,[strip(j,u),strip(j,v),strip(j+1,v),strip(j+1,u)],
          [0,0,end],j===0?cladding:color,j===0?0:paint)
      }
      const top=rim.slice(5)
      for(let k=0;k<top.length-1;k++){
        const a=top[k],b=top[k+1]
        const foot=p=>[p[0],top[0][1],p[2]]
        face(m,k?[a,b,foot(b),foot(a)]:[a,b,foot(b)],[0,0,end],color,paint)
      }
    }
    // The flares wrap around the tyre instead of painting a disc over it.
    for(const axle of axles){
      const edge=(i,r,x)=>[s*x,radius+r*Math.sin(i*Math.PI/16),axle-r*Math.cos(i*Math.PI/16)]
      for(let i=0;i<16;i++){
        const j=i+1
        face(m,[edge(i,.376,.906),edge(j,.376,.906),edge(j,.424,.911),edge(i,.424,.911)],side,cladding)
        face(m,[edge(i,.424,.911),edge(j,.424,.911),edge(j,.442,.863),edge(i,.442,.863)],
          [s,.4,0],'#343b3e')
        face(m,[edge(i,.376,.906),edge(j,.376,.906),edge(j,.376,.646),edge(i,.376,.646)],
          [0,-Math.sin((i+.5)*Math.PI/16),Math.cos((i+.5)*Math.PI/16)],black)
      }
      for(const d of sides)m.box(s*.886,.282,axle+d*.405,.042,.15,.057,cladding)
    }
    m.box(.883*s,.246,.026,.045,.119,1.863,cladding)
    m.box(.904*s,.254,.022,.012,.024,1.766,'#737f80',chrome)
    // Twin tapered bonnet stripes. Follow the same curved stations as the hood.
    const stripe=z=>{
      const [w,,h]=sample(hull,z)
      const x=.267+.113*(z+2.111)
      const point=dx=>[s*(x+dx),h+.011+.013*((x+dx)/w-.34),roundEnd(x+dx,z)]
      return [-.049,.049,.064,.078].map(point)
    }
    const runs=sections.filter(z=>z<=-1.085)
    for(let i=1;i<runs.length;i++){
      const a=stripe(runs[i-1]),b=stripe(runs[i])
      for(const j of [0,2])face(m,[a[j],a[j+1],b[j+1],b[j]],up,red,paint)
    }
  }
  m.box(0,.214,0,1.27,.098,3.925,black)
}

// z, belt half-width/height, upper half-width/height. Nearly upright rear quarter glass.
const cabin=[
  [-1.12,.80,.958,.773,.996],[-1.038,.827,.965,.767,1.067],
  [-.87,.83,.970,.738,1.273],[-.642,.828,.975,.699,1.458],
  [-.55,.827,.978,.708,1.487],[-.38,.826,.980,.713,1.497],
  [.136,.829,.99,.714,1.501],[.237,.83,.992,.714,1.501],
  [.941,.833,1.012,.71,1.497],[1.03,.833,1.02,.709,1.496],
  [1.35,.826,1.038,.701,1.486],[1.65,.817,1.044,.692,1.474],
  [1.78,.810,1.04,.687,1.467],[1.866,.796,1.016,.703,1.368],
  [1.97,.755,.992,.724,1.093],[1.998,.734,.973,.725,.996]
]
function greenhouse(m,color){
  const roof=(z,u,h=0)=>{
    const [,,w,y]=sample(cabin,z)
    return [w*u,y+.031*(1-u*u)+h,z]
  }
  for(const s of sides){
    const side=[s,0,0]
    const at=(z,t,d=0)=>{
      const [w,h,a,b]=sample(cabin,z)
      return [s*(mix(w,a,t)+d),mix(h,b,t),z]
    }
    for(let i=1;i<cabin.length;i++){
      const z=cabin[i-1][0],zz=cabin[i][0]
      const windshield=z>=-1.038&&zz<=-.642,rear=z>=1.78&&zz<=1.97
      const lid=z>=-.642&&zz<=1.78
      const sky=z>=-.38&&zz<=1.35
      for(const [a,b] of [[0,.48],[.48,.76],[.76,.92],[.92,1]]){
        const transparent=(windshield||rear)&&b<=.92||sky&&b<=.76&&z!==.136
        const col=transparent?(rear||sky?'#162431':'#334957'):lid?red:black
        face(m,[roof(z,s*a),roof(z,s*b),roof(zz,s*b),roof(zz,s*a)],up,col,transparent?glass:paint)
      }
      const ahead=z<-.87,behind=zz>1.78
      const pillar=ahead||behind||z===.136||z===.941||z===1.65
      const belt=(t,u,c,d,fill,material=0)=>
        face(m,[at(z,t),at(zz,u),at(zz,d),at(z,c)],side,fill,material)
      const lower=t=>t>=1.35?.135+(t-1.35)*.28:.095
      const lo=lower(z),ll=lower(zz),hi=z===-.87?.67:z===1.78?.71:.906
      const hh=zz===-.87?.67:zz===1.78?.71:.906
      const pillarColor=z===.941?color:black
      const bandColor=z<.136?'#314859':'#1c303e'
      belt(0,0,lo-.038,ll-.038,color,paint)
      belt(lo-.038,ll-.038,lo,ll,black)
      belt(lo,ll,hi,hh,pillar?pillarColor:bandColor,pillar?paint:glass)
      belt(hi,hh,1,1,lid?red:black,paint)
      if(!ahead)face(m,[at(z,lo-.032,.003),at(zz,ll-.032,.003),
        at(zz,ll-.012,.003),at(z,lo-.012,.003)],side,metal,chrome)
      if(lid){
        face(m,[at(z,.906,.002),at(zz,.906,.002),at(zz,.934,.002),at(z,.934,.002)],side,black)
      }
    }
    // Low roof rails and paired overhanging spoiler supports.
    for(const [z,zz] of [[-.458,-.27],[-.27,.91],[.91,1.46],[1.46,1.62]]){
      const point=t=>roof(t,s*.849,t===-.458||t===1.62?.004:.0365)
      m.beam(point(z),point(zz),.014,cladding,chrome)
    }
    m.beam(roof(1.67,s*.88,.004),[s*.64,1.52,1.929],.023,red,paint)
    const edge=(x,z,h)=>[s*x,h,z]
    const a=edge(0,1.705,1.504),b=edge(.684,1.705,1.475),c=edge(.674,1.946,1.504),d=edge(0,1.963,1.529)
    face(m,[a,b,c,d],up,red,paint)
    face(m,[d,c,edge(.674,1.94,1.475),edge(0,1.959,1.499)],back,red,paint)
    face(m,[b,c,edge(.674,1.94,1.475)],side,red,paint)
  }
  m.box(0,1.489,1.947,.508,.027,.033,black)
  m.box(0,1.488,1.966,.45,.015,.009,'#ed231c',brake)
  for(const s of sides){
    const fin=[[s*.024,1.501,1.437],[s*.009,1.557,1.524],[s*.007,1.546,1.558],[s*.024,1.496,1.6]]
    face(m,fin,[s,0,0],black)
  }
  m.beam([.034,1.077,1.998],[.431,1.123,1.986],.011,black)
  for(const s of sides)m.beam([s*.09,1.077,-1.044],[s*.57,1.077,-1.027],.011,black)
}

function flanks(m,color,s){
  const side=[s,0,0]
  const point=(z,y,offset=.005)=>{
    const rows=shell(z,s)
    let j=1
    while(j<5&&rows[j][1]<y)j++
    const a=rows[j-1],b=rows[j],t=Math.min(1,Math.max(0,(y-a[1])/(b[1]-a[1])))
    return [mix(a[0],b[0],t)+s*offset,y,mix(a[2],b[2],t)]
  }
  const line=(path,col,w=.003)=>{
    for(let i=1;i<path.length;i++){
      const [z,y]=path[i-1],[zz,yy]=path[i]
      const p=Math.abs(zz-z)<Math.abs(yy-y)?w:0,q=p?0:w
      face(m,[point(z,y),point(zz,yy),point(zz+p,yy+q),point(z+p,y+q)],side,col)
    }
  }
  const seam=tint(color,.47)
  line([[-.855,.972],[-.856,.838],[-.851,.565],[-.827,.354],[-.79,.322],[.795,.324],
    [.855,.364],[.885,.479],[.985,.664],[1.1,.783],[1.108,.909],[1.061,1.023]],seam,.005)
  line([[.188,.985],[.192,.861],[.188,.556],[.178,.325]],seam,.005)
  // Scalloped sill, two flush pulls and a slim red-trimmed front fender vent.
  line([[-.786,.485],[-.68,.441],[-.545,.406],[.565,.407],[.74,.459],[.81,.531]],tint(color,.72),.012)
  for(const [y,width] of [[.445,.025],[.505,.008]]){
    line([[-.764,y+.009],[-.61,y],[.18,y+.001],[.67,y+.012],[.754,y+.018]],red,width)
  }
  for(const z of [.046,.906]){
    const y=z<.1?.903:.925
    m.box(...point(z,y),.026,.041,.162,black,paint)
    m.box(...point(z,y+.01,.019),.01,.01,.126,metal,chrome)
  }
  const vent=(u,v,d)=>point(-.958+u,.836+v,d)
  inset(m,[[-.081,.015],[-.059,.063],[-.026,.089],[.05,.084],[.068,.036],
    [.059,-.086],[-.039,-.087]],side,vent,[[1,.004,black,0],[.87,.014,red,paint],[.75,.018,black,0]])
  m.box(...point(-.955,.791,.019),.013,.012,.079,metal,chrome)
  // Rounded red mirror housing with a dark lower lip and a separate rear lens.
  m.beam([s*.805,1.048,-.736],[s*.91,1.104,-.756],.025,black)
  const mirror=(u,v,d)=>[s*(.918+u),1.136+v,-.743+d+u*.25]
  const rim=oval(.0825,.063,16,.82)
  inset(m,rim,front,mirror,[[1,.032,black,0],[.997,.011,black,0],[.87,-.035,red,paint],[.50,-.068,red,paint]])
  inset(m,rim,back,mirror,[[1,.032,black,0],[.88,.038,black,0],[.82,.039,'#71909f',glass]])
}

// A narrow coloured bar divides the two honeycomb sections on the JCW face.
function nose(m){
  const point=(x,y,d)=>[x,y,roundEnd(x,-2.111)-d]
  const band=(shape,d,col,mat=0)=>face(m,shape.map(([x,y])=>point(x,y,d)),front,col,mat)
  const grille=[[-.31,.127],[.31,.127],[.38,.099],[.428,.048],[.487,-.079],[.479,-.116],
    [.408,-.143],[-.408,-.143],[-.479,-.116],[-.487,-.079],[-.428,.048],[-.38,.099]]
  inset(m,grille,front,(x,y,d)=>point(x,.696+y,d),
    [[1,.006,black,0],[.959,.023,'#1d2223',chrome],[.902,.023,black,paint],[.883,.014,'#0b0e11',0]])
  // Readable at bonnet height, without needing a separate texture.
  const hex=oval(.034,.0195,6)
  for(let row=0;row<4;row++){
    const y=.775-row*.0385
    for(let k=-7;k<=7;k++){
      const x=k*.064+row%2*.032
      if(Math.abs(x)>.294+row*.022)continue
      for(let j=0;j<6;j++){
        const a=hex[j],b=hex[(j+1)%6]
        const map=(v,f,d)=>point(x+v[0]*f,y+v[1]*f,d)
        face(m,[map(a,1,.018),map(b,1,.018),map(b,.86,.022),map(a,.86,.022)],front,j<3?'#4a565b':'#293239')
        if(j<3)face(m,[map(a,.86,.022),map(b,.86,.022),map(b,.81,.015),map(a,.81,.015)],front,'#1e282d')
      }
    }
  }
  for(let j=-4;j<4;j++){
    const a=j*.112,b=a+.112
    band([[a,.622],[b,.622],[b,.638],[a,.638]],.026,red,paint)
  }
  // The enamel grille tab sits on two separate raised satin bars.
  band([[-.305,.692],[-.157,.692],[-.149,.716],[-.298,.716]],.024,'#9ea9a9',chrome)
  band([[-.302,.696],[-.175,.696],[-.165,.712],[-.296,.712]],.026,'#a51527',paint)
  for(let k=0;k<3;k++){
    const x=-.267+k*.025
    band([[x,.7],[x+.009,.7],[x+.016,.709],[x+.006,.709]],.027,'#f0e8d6')
  }
  enamelBadge(m,(u,v,d)=>[u,.855-v*.439+d,-2.086-v],.109,.028,true)
  const base=[[-.389,.087],[.389,.087],[.349,-.053],[.307,-.082],[-.307,-.082],[-.349,-.053]]
  inset(m,base,front,(x,y,d)=>point(x,.34+y,d),[[1,.012,black,0],[.91,.019,'#393b39',0],[.865,.016,black,0]])
  for(let j=0;j<3;j++)m.box(0,.296+.043*j,-2.127,.665,.008,.008,'#454b50')
  for(const s of sides){
    const air=(x,y,d)=>point(s*(.596+x),.396+y,d)
    const vent=[[-.096,.111],[.119,.103],[.161,.059],[.166,-.081],[.13,-.135],
      [-.152,-.14],[-.197,-.09],[-.157,.052]]
    inset(m,vent,front,air,[[1,.005,black,0],[.9,.018,cladding,chrome],[.792,.012,black,0]])
    for(let i=0;i<3;i++){
      const y=.323+i*.055
      band([[s*(.46+.012*i),y],[s*.724,y+.003],[s*.724,y+.014],[s*(.46+.012*i),y+.011]],.025,'#39444b')
    }
    // Rounded LED surround, headlamp projector, and small horizontal signature.
    const eye=(x,y,d)=>point(s*(.64+x+.096*y),.756+y,d+.013-.33*Math.max(0,y-.058))
    inset(m,oval(.164,.133,24,.71),front,eye,
      [[1,.002,black,0],[.936,.016,black,paint],[.843,.021,'#344049',chrome],
       [.747,.022,'#e1f1ff',drl],[.684,.018,'#343936',0],[.65,.014,'#151f28',glass]])
    const bulb=(x,y,d)=>eye(x-.018,y+.015,d)
    inset(m,oval(.056,.05,16,.65),front,bulb,
      [[1,.017,black,0],[.869,.023,'#647786',chrome],[.681,.024,'#a5c1d0',lamp],[.50,.029,'#e1edf6',lamp]])
    face(m,[[.038,-.017],[.096,-.017],[.091,.002],[.041,.006]].map(([x,y])=>eye(x,y,.024)),front,'#d2e4ee',drl)
    for(let i=0;i<5;i++){
      const x=.042+i*.010
      face(m,[[x,-.038],[x+.004,-.036],[x+.004,-.024],[x,-.026]].map(([u,v])=>eye(u,v,.025)),front,'#a4aeb0',chrome)
    }
    for(let j=0;j<5;j++){
      const a=s*j*.154,b=a+s*.154
      band([[a,.202],[b,.202],[b,.237],[a,.237]],.017,cladding)
    }
  }
}

function tail(m,color){
  const point=(x,y,d)=>[x,y,roundEnd(x,2.108)+d]
  const patch=(shape,d,col,mat=0)=>face(m,shape.map(([x,y])=>point(x,y,d)),back,col,mat)
  for(const s of sides){
    // A pair of half flags. The vertical strokes sit on the inside edges of the lenses.
    const light=(x,y,d)=>point(s*(.656+x),.783+y,d)
    inset(m,oval(.13,.178,20,.53),back,light,
      [[1,.006,black,0],[.944,.017,black,paint],[.839,.021,'#631420',paint],[.782,.018,'#520c14',paint]])
    const stroke=(a,b,w,d,col,mat)=>{
      const n=Math.hypot(a[1]-b[1],b[0]-a[0])
      const x=(a[1]-b[1])*w/(n*2),y=(b[0]-a[0])*w/(n*2)
      face(m,[light(a[0]-x,a[1]-y,d),light(b[0]-x,b[1]-y,d),
        light(b[0]+x,b[1]+y,d),light(a[0]+x,a[1]+y,d)],back,col,mat)
    }
    for(let j=0;j<7;j++){
      const y=-.097+j*.032
      stroke([-.040,y],[.068,y+.010],.005,.020,'#873642',paint)
    }
    for(const k of sides)stroke([-.052,k*.019],[.081,k*.118],.017,.022,'#fc3327',brake)
    stroke([-.072,-.121],[-.072,.121],.017,.024,'#fc382a',brake)
    stroke([-.086,0],[.099,0],.03,.026,'#ff432e',brake)
    stroke([-.076,-.128],[.075,-.128],.018,.024,'#dfd3c8',chrome)
    // The lower diffuser carries a reflector and an open, bright 95 mm exhaust tip.
    for(let i=0;i<6;i++){
      const a=s*.127*i,b=a+s*.127
      patch([[a,.248],[b,.248],[b,.365],[a,.365]],.01,cladding)
      patch([[a,.366],[b,.366],[b,.384],[a,.384]],.014,tint(color,.76),paint)
    }
    patch([[s*.688,.405],[s*.759,.405],[s*.755,.574],[s*.678,.563]],.012,black)
    patch([[s*.702,.416],[s*.74,.42],[s*.742,.552],[s*.699,.552]],.017,'#a21920',brake)
    const tip=(x,y,d)=>point(.586*s+x,.288+y,d)
    inset(m,oval(.0475,.0475,14),back,tip,
      [[1,.014,black,0],[1,.064,'#687277',chrome],[.848,.065,'#c1c9cc',chrome],[.815,.048,'#07090c',0]])
    for(const x of [.143,.31])m.box(s*x,.269,2.047,.021,.086,.194,black)
    const edge=(x,y)=>[s*x,y]
    patch([edge(.486,.523),edge(.493,.53),edge(.562,.99),edge(.555,.99)],.011,tint(color,.44))
    for(let j=0;j<4;j++){
      const a=j*.122,b=a+.122
      patch([edge(a,.492),edge(b,.492),edge(b,.53),edge(a,.53)],.009,tint(color,.26))
      patch([edge(a,.486),edge(b,.486),edge(b,.494),edge(a,.494)],.01,tint(color,1.4),paint)
    }
  }
  enamelBadge(m,(u,v,d)=>point(u,.939+v,.013+d),.108,.026,true)
  // Rounded tailgate pull and a narrow daylight strip above the recessed plate.
  inset(m,oval(.35,.119,20,.51),back,(x,y,d)=>point(x,.737+y,d),
    [[1,.004,color,paint],[.94,.013,tint(color,.64),paint],[.896,.011,tint(color,.38),paint]])
  inset(m,oval(.347,.039,16,.53),back,(x,y,d)=>point(x,.851+y,d),
    [[1,.002,black,0],[.92,.025,black,paint],[.832,.022,cladding,chrome]])
  m.box(0,.827,2.137,.236,.009,.008,'#b7c2bf',chrome)
}

export function buildCountryman(m,color='#254b40'){
  body(m,color)
  greenhouse(m,color)
  for(const s of sides)flanks(m,color,s)
  nose(m)
  tail(m,color)
  // Keep these bare for the shared registration lettering pass.
  for(const dir of sides){
    const y=dir<0?.491:.735
    m.box(0,y,dir*2.124,.536,.126,.045,black)
    m.box(0,y,dir*2.1465,.52,.11,.004,'#e5e7dc')
  }
}
