// QL launch body, in metres, with its front at negative Z.
import {tint} from './mesh.js'
import {buildSideMirror} from './suv-mirror.js'

export const sportageSpec=Object.freeze({
  axleFront:1.33,axleRear:1.34,track:1.612,radius:.35155,length:4.480,width:1.855
})
const endsAt=2.226,silver='#bbc3c6',trim='#343a3e',charcoal='#22282b'
const axes=[-sportageSpec.axleFront,sportageSpec.axleRear],well=.394
const sections=[
  // Half width, bonnet centre and fender line. The headlamps sit on the raised fenders.
  [-endsAt,.858,.873,.914],[-2.09,.891,.888,.989],[-1.84,.916,.986,1.060],
  [-1.41,.9275,1.048,1.086],[-.99,.915,1.050,1.065],[-.58,.906,1.066,1.074],
  [.13,.904,1.082,1.080],[.85,.917,1.123,1.103],[1.35,.9275,1.15,1.136],
  [1.77,.921,1.170,1.149],[2.05,.904,1.174,1.15],[endsAt,.873,1.151,1.126]
]
const roof=[
  // Belt width/height and roof width/height across each pillar.
  [-1.08,.823,1.057,.815,1.058],[-.91,.824,1.066,.776,1.190],[-.54,.836,1.073,.688,1.488],
  [-.36,.838,1.078,.670,1.555],[-.12,.84,1.086,.674,1.593],[.62,.837,1.110,.681,1.608],
  [1.11,.837,1.133,.683,1.583],[1.46,.825,1.153,.676,1.542],[1.64,.812,1.173,.682,1.496],
  [1.85,.800,1.179,.728,1.323],[2.03,.789,1.183,.775,1.191]
]
function lerp(a,b,t){return a+(b-a)*t}
function sample(rows,z){
  let j=1
  while(j<rows.length-1&&rows[j][0]<z)j++
  const a=rows[j-1],b=rows[j],t=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])))
  return a.slice(1).map((v,i)=>lerp(v,b[i+1],t))
}
function turn(z,x,w){
  let t=Math.max(0,(Math.abs(z)-1.60)/(endsAt-1.60))
  return z-Math.sign(z)*t*t*.194*Math.abs(x/w)**2.8
}
function patch(m,p,out,c,mat=0){
  const u=p[1].map((v,i)=>v-p[0][i]),v=p.at(-1).map((v,i)=>v-p[0][i])
  if((u[1]*v[2]-u[2]*v[1])*out[0]+(u[2]*v[0]-u[0]*v[2])*out[1]+(u[0]*v[1]-u[1]*v[0])*out[2]<0)p.reverse()
  if(p.length===4)m.quad(p[0],p[1],p[2],p[3],c,mat)
  else for(let i=1;i<p.length-1;i++)m.tri(p[0],p[i],p[i+1],c,mat)
}
function skin(m,paint){
  const stations=new Set(sections.map(a=>a[0]))
  for(const z of axes)for(let i=0;i<=15;i++){
    const t=z+well*Math.cos(i*Math.PI/15)
    stations.add(t);if(i===0||i===15)stations.add(t+Math.sign(t-z)*.002)
  }
  const ordered=Array.from(stations).sort((a,b)=>a-b)
  for(const s of [-1,1]){
    function cross(z){
      const [w,top,fender]=sample(sections,z),d=Math.min(...axes.map(a=>Math.abs(z-a)))
      const edge=d<=well?sportageSpec.radius+Math.sqrt(Math.max(0,well*well-d*d)):.218
      return [[.922+.07*Math.min(1,Math.max(0,(edge-.22)/.13)),edge],[.982,Math.max(edge+.018,.374)],
        [.991,Math.max(edge+.036,.70)],[1,fender-.114],[.982,fender-.035],[.92,fender],
        [.73,lerp(fender,top,.48)+.016],[.55,top+.008],[0,top]].map(([t,y])=>[s*t*w,y,turn(z,t*w,w)])
    }
    let old=cross(ordered[0])
    for(const z of ordered.slice(1)){
      const next=cross(z),colors=[trim,tint(paint,.957),paint,tint(paint,.97),paint,paint,tint(paint,.97),paint]
      for(let j=0;j<next.length-1;j++)patch(m,[old[j],next[j],next[j+1],old[j+1]],[s,j>=4?1:.04,0],colors[j],j?1:0)
      old=next
    }
    for(const axle of axes){
      const arc=(a,r,offset)=>{
        const z=axle+r*Math.cos(a),w=sample(sections,z)[0]
        return [s*(w+offset),sportageSpec.radius+r*Math.sin(a),z]
      }
      for(let i=0;i<15;i++){
        const a=i*Math.PI/15,b=(i+1)*Math.PI/15
        patch(m,[arc(a,well+.052,0),arc(b,well+.052,0),arc(b,well,.003),arc(a,well,.003)],[s,0,0],trim)
        patch(m,[arc(a,well,.003),arc(b,well,.003),arc(b,well,-.145),arc(a,well,-.145)],
          [0,-Math.sin((a+b)/2),-Math.cos((a+b)/2)],charcoal)
      }
    }
    const strip=(zy,color,mat=0,inset=0)=>patch(m,zy.map(([z,y])=>[s*(sample(sections,z)[0]+inset),y,z]),[s,0,0],color,mat)
    strip([[-.92,.303],[-.88,.231],[.86,.231],[.935,.318],[.81,.35],[-.845,.329]],trim)
    strip([[-.85,.266],[.84,.269],[.872,.292],[-.84,.286]],silver,6,.003)
    const seam=path=>{
      for(let i=1;i<path.length;i++){
        const [z,y]=path[i-1],[t,h]=path[i]
        strip([[z,y],[z+.007,y],[t+.007,h],[t,h]],'#525c62',0,.002)
      }
    }
    seam([[-.872,1.059],[-.913,.866],[-.879,.372]])
    seam([[.188,1.071],[.150,.725],[.169,.37]])
    seam([[1.298,1.115],[1.197,.828],[1.138,.765],[1.016,.678],[.922,.568],[.875,.423]])
    for(const z of [-.018,1.078]){
      const y=z>0?1.052:1.008
      strip([[z-.110,y],[z-.030,y-.024],[z+.097,y-.010],[z+.139,y+.021],[z+.018,y+.034],[z-.113,y+.026]],tint(paint,.72),1,.002)
      strip([[z-.112,y+.010],[z-.076,y+.034],[z+.108,y+.034],[z+.127,y+.018],[z+.092,y+.009]],silver,6,.010)
      strip([[z-.088,y+.016],[z+.075,y+.017],[z+.099,y+.027],[z-.076,y+.028]],tint(paint,1.05),1,.014)
    }
    // Tapered combination lamps wrap around the quarter panels.
    strip([[1.642,1.118],[1.693,1.136],[1.96,1.132],[2.046,1.113],[2.04,.985],[1.924,.996],[1.727,1.072]],'#572431',1,.006)
    for(let k=0;k<2;k++){
      const y=1.017+k*.046
      strip([[1.681+.086*(1-k),1.10+.017*k],[1.996,y],[2.039,y],[2.04,y+.019],[1.923,y+.030]],'#d13e43',4,.008)
    }
    strip([[1.989,.623],[2.018,.561],[2.098,.552],[2.10,.605]],'#a53629',1,-.009)
  }
  for(const dir of [-1,1]){
    const z=dir*endsAt,[w,top,lip]=sample(sections,z),P=(k,y)=>[w*k,y,turn(z,w*k,w)]
    for(const s of [-1,1]){
      const cuts=[0,.55,.73,.92,.982,1]
      const high=[top,top+.008,lerp(lip,top,.48)+.016,lip,lip-.035,lip-.114]
      for(let i=0;i+1<cuts.length;i++){
        const a=cuts[i],b=cuts[i+1]
        patch(m,[P(s*a,.229+.10*Math.max(0,(a-.92)/.08)),P(s*b,.229+.10*Math.max(0,(b-.92)/.08)),P(s*b,high[i+1]),P(s*a,high[i])],[0,0,dir],paint,1)
      }
    }
  }
  m.box(0,.224,0,1.32,.066,3.25,charcoal)
}
function cab(m,paint){
  const point=(s,z,f,off=0)=>{const [w,h,upper,top]=sample(roof,z);return [s*(lerp(w,upper,f)+off),lerp(h,top,f),z]}
  const crown=(z,u,off=0)=>{const [,,w,h]=sample(roof,z);return [u,h+.014*(1-(u/w)**2)+off,z]}
  for(let i=1;i<roof.length;i++){
    const a=roof[i-1][0],b=roof[i][0],wa=roof[i-1][3],wb=roof[i][3]
    for(const s of [-1,1]){
      patch(m,[point(s,a,0),point(s,b,0),point(s,b,1),point(s,a,1)],[s,.2,0],paint,1)
      patch(m,[crown(a,0),crown(a,s*wa),crown(b,s*wb),crown(b,0)],[0,1,0],paint,1)
    }
  }
  for(const s of [-1,1]){
    // Front and rear door glass share an upswept belt. The QL ends in
    // a short fixed quarter pane leaning forward at the lower corner.
    for(const [lowerLeft,upperLeft,upperRight,lowerRight] of [[-.954,-.326,.231,.144],[.224,.304,1.030,1.014],[1.031,1.046,1.401,1.311]]){
      const window=(l0,l1,r1,r0,lo,hi,v,c,mat)=>patch(m,[point(s,l0,lo,v),point(s,r0,lo,v),point(s,r1,hi,v),point(s,l1,hi,v)],[s,.25,0],c,mat)
      window(lowerLeft,upperLeft,upperRight,lowerRight,.075,.89,.006,silver,6)
      window(lowerLeft+.012,upperLeft+.008,upperRight-.007,lowerRight-.012,.102,.867,.010,charcoal,1)
      window(lowerLeft+.039,upperLeft+.030,upperRight-.025,lowerRight-.035,.135,.838,.015,lowerLeft<0?'#58737b':'#41535b',2)
    }
    for(const [a,b,c,d] of [[.092,.275,.341,.19],[.972,1.064,1.073,.986]]){
      patch(m,[point(s,a,.089,.021),point(s,b,.089,.021),point(s,c,.884,.021),point(s,d,.884,.021)],[s,.23,0],charcoal,1)
    }
    patch(m,[point(s,.183,.092,.023),point(s,.189,.092,.023),point(s,.269,.884,.023),point(s,.263,.884,.023)],[s,.25,0],'#080f18')
    m.beam([s*.621,1.59,-.31],[s*.636,1.625,-.16],.015,trim)
    m.beam([s*.636,1.625,-.16],[s*.648,1.628,.92],.017,silver,6)
    m.beam([s*.648,1.628,.92],[s*.644,1.59,1.22],.016,trim)
  }
  for(const [left,right,wa,wb] of [[-1.026,-.417,.775,.641],[1.62,1.985,.648,.73]]){
    const cuts=[left,...roof.map(r=>r[0]).filter(z=>z>left&&z<right),right]
    const width=z=>lerp(wa,wb,(z-left)/(right-left))
    for(let i=1;i<cuts.length;i++){
      const A=cuts[i-1],B=cuts[i]
      const a=A+(i===1?.017:0),b=B-(i===cuts.length-1?.021:0)
      for(const s of [-1,1]){
        patch(m,[crown(A,0,.005),crown(A,s*width(A),.005),crown(B,s*width(B),.005),crown(B,0,.005)],[0,.6,Math.sign(left)],charcoal)
        patch(m,[crown(a,0,.011),crown(a,s*(width(a)-.017),.011),crown(b,s*(width(b)-.017),.011),crown(b,0,.011)],[0,.6,Math.sign(left)],left<0?'#57717b':'#40545c',2)
      }
    }
  }
  for(const [a,b] of [[-.18,.44],[.465,1.02]]){
    patch(m,[crown(a,-.51,.016),crown(a,.51,.016),crown(b,.51,.016),crown(b,-.51,.016)],[0,1,0],'#354346',2)
  }
  patch(m,[[-.698,1.550,1.44],[.698,1.550,1.44],[.688,1.50,1.878],[-.688,1.50,1.878]],[0,1,0],paint,1)
  for(const s of [-1,1])patch(m,[[s*.698,1.55,1.44],[s*.687,1.50,1.88],[s*.68,1.414,1.713],[s*.68,1.479,1.608]],[s,0,0],paint,1)
  m.box(0,1.482,1.865,1.36,.033,.035,trim)
  m.box(0,1.482,1.886,.441,.014,.005,'#d7433d',4)
}

// Slice the graphic into narrow strips following the bumper's curvature.
// A single flat polygon would sink behind the shell at oblique viewpoints.
function curvedPatch(points,emit){
  const xs=points.map(p=>p[0]),lo=Math.min(...xs),hi=Math.max(...xs)
  if(hi-lo<.11){emit(points);return}
  function clip(poly,x,sign){
    const result=[]
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],d=(a[0]-x)*sign,e=(b[0]-x)*sign
      if(d>=0)result.push(a)
      if(d*e<0)result.push([x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])])
    }
    return result
  }
  const count=Math.ceil((hi-lo)/.10)
  for(let j=0;j<count;j++){
    // Retain the original end vertices. A rounded final bound generates
    // coincident intersections on the very tip of a tapered tail lamp.
    const left=j===0?lo:lo+(hi-lo)*j/count,right=j===count-1?hi:lo+(hi-lo)*(j+1)/count
    const strip=clip(clip(points,left,1),right,-1)
    if(strip.length>=3)emit(strip)
  }
}

function lampsAndBumpers(m,paint){
  for(const dir of [-1,1]){
    const z=dir*endsAt,w=sample(sections,z)[0],out=[0,0,dir]
    const p=(x,y,v)=>[x,y,turn(z,x,w)+v*dir]
    const face=(poly,c,mat=0,v=.006)=>curvedPatch(poly,part=>patch(m,part.map(([x,y])=>p(x,y,v)),out,c,mat))
    const rect=(x,y,a,b,c,mat,v)=>face([[x-a/2,y-b/2],[x+a/2,y-b/2],[x+a/2,y+b/2],[x-a/2,y+b/2]],c,mat,v)
    for(const s of [-1,1]){
      const side=(poly,c,mat=0,v=.006)=>face(poly.map(([x,y])=>[s*x,y]),c,mat,v)
      if(dir<0){
        // The centre pinches vertically at the middle, with the lamps completely detached.
        const grille=[[0,.812],[.125,.814],[.201,.849],[.504,.863],[.605,.846],[.645,.795],[.625,.723],[.529,.681],[.176,.672],[.102,.707],[0,.708]]
        side(grille,silver,6,.006)
        side(grille.map(([x,y])=>[x*.968,.764+(y-.764)*.824]),'#1d2427',0,.009)
        for(let row=0;row<3;row++)for(let i=0;i<7;i++){
          const x=.045+i*.082+(row%2)*.023,y=.734+row*.035
          side([[x-.024,y],[x,y+.014],[x+.021,y+.001],[x,y+.006]],'#646f70',6,.011)
        }
        const wellShape=[[.542,.627],[.716,.699],[.835,.680],[.875,.596],[.851,.406],[.773,.363],[.594,.385],[.520,.448]]
        side(wellShape,trim,0,.006)
        side(wellShape.map(([x,y])=>[.702+(x-.702)*.90,.531+(y-.531)*.89]),'#192225',0,.008)
        // Four recessed, rounded square projectors per side (optional launch lighting package).
        for(let row=0;row<2;row++)for(let col=0;col<2;col++){
          const cx=.622+col*.102,cy=.482+row*.097
          const cube=(rad,c,mat,off)=>side([[-.68,-1],[.68,-1],[1,-.68],[1,.64],[.64,1],[-.64,1],[-1,.63],[-1,-.63]].map(([x,y])=>[cx+x*rad,cy+y*rad]),c,mat,off)
          cube(.044,'#829194',6,.010);cube(.033,'#bfcdca',5,.012)
          side([[cx-.021,cy+.003],[cx+.019,cy+.003],[cx+.012,cy+.021],[cx-.011,cy+.022]],'#edf5ec',5,.013)
        }
        side([[0,.482],[.384,.480],[.502,.435],[.515,.355],[.463,.325],[0,.314]],charcoal,0,.007)
        for(let j=0;j<2;j++)side([[0,.36+j*.046],[.425,.365+j*.043],[.46,.373+j*.043],[0,.369+j*.046]],'#576166',0,.009)
        side([[0,.287],[.501,.303],[.545,.319],[.636,.301],[.493,.274],[0,.252]],silver,6,.009)
      }else{
        // Tail combination lamps straddle the hatch seam. The strip between
        // them is a chrome garnish, not an illuminated tail bar.
        side([[0,1.046],[.381,1.059],[.446,1.102],[.719,1.131],[.875,1.116],[.879,1.019],[.748,.974],[.480,.984],[.350,1.020],[0,1.024]],'#502b30',1,.007)
        side([[0,1.039],[.365,1.048],[.402,1.067],[.372,1.030],[0,1.020]],silver,6,.010)
        for(let j=0;j<2;j++){
          const y=1.006+j*.043
          side([[.427,y+.011],[.603,y+.040],[.803,y+.054],[.866,y+.045],[.837,y+.027],[.594,y+.019],[.438,y-.002]],'#c03e43',4,.010)
        }
        side([[.510,.986],[.541,.984],[.556,1.106],[.541,1.112]],'#5e353a',0,.011)
        side([[0,.538],[.418,.542],[.671,.571],[.827,.619],[.89,.643],[.886,.289],[.728,.262],[0,.257]],trim,0,.007)
        side([[.568,.552],[.814,.617],[.852,.594],[.824,.542],[.595,.506]],'#8e392e',1,.010)
        side([[.598,.547],[.768,.592],[.784,.574],[.618,.532]],'#d2874d',0,.012)
        side([[.787,.59],[.830,.59],[.82,.561],[.785,.554]],'#bec7bf',6,.013)
        side([[0,.264],[.646,.279],[.752,.33],[.646,.368],[.539,.343],[0,.327]],silver,6,.009)
        const pipe=[[.572,.352],[.737,.361],[.794,.396],[.770,.429],[.609,.417],[.558,.394]]
        side(pipe,silver,6,.010)
        side(pipe.map(([x,y])=>[.676+(x-.676)*.83,.39+(y-.39)*.66]),'#171e20',0,.012)
      }
    }
    // A neutral carrier accepts the game's separate registration-number mesh.
    const plateY=dir<0?.571:.756
    rect(0,plateY,.542,.128,'#596368',0,.010)
    rect(0,plateY,.520,.112,'#e1e4dd',0,.012)
    rect(-dir*.245,plateY,.019,.112,'#487d9f',0,.013)
  }

  // The lip wraps around the front bumper and the lens climbs the shoulder.
  // Each optic has its own forward-facing bezel, separate from the sloping lid.
  for(const s of [-1,1]){
    const rows=[
      [.487,.886,-2.206, .528,.957,-2.155],
      [.565,.868,-2.193, .642,1.043,-2.027],
      [.699,.902,-2.137, .779,1.091,-1.849],
      [.801,.949,-2.061, .865,1.099,-1.668],
      [.857,1.012,-1.924, .885,1.080,-1.702]
    ]
    const edge=(i,t,inset=0)=>{
      const [x,y,z,u,v,w]=rows[i]
      const depth=t<.72?t*.58*(v-y):lerp(.72*.58*(v-y),w-z,(t-.72)/.28)
      if(t===1&&inset)return [s*(u-.046),v-.075,w+.134]
      return [s*lerp(x,u,t),lerp(y,v,t)-inset,z+depth+inset*.6]
    }
    const forward=[s*.31,.57,-.83]
    for(let i=0;i+1<rows.length;i++){
      const strip=(a,b,c,mat=0)=>patch(m,[edge(i,a),edge(i+1,a),edge(i+1,b),edge(i,b)],forward,c,mat)
      strip(0,.043,chromeLamp,6);strip(.043,.72,'#222c35',1)
      strip(.72,.926,'#273344',1);strip(.926,1,'#def1f8',3)
      for(const t of [0,1])patch(m,[edge(i,t),edge(i+1,t),edge(i+1,t,.13),edge(i,t,.13)],
        [s*(t?-.45:.53),.62,t?1:-1],paint,1)
    }
    for(const i of [0,rows.length-1])patch(m,[edge(i,0),edge(i,1),edge(i,1,.13),edge(i,0,.13)],
      [s*(i?1:-1),.35,-.17],paint,1)
    // Follow the two facets of each sloping reflector so no lens floats
    // off the fender in profile or sinks into the bezel at its far edge.
    for(const j of [1,2]){
      const a=edge(j,.043),b=edge(j+1,.043),c=edge(j+1,.72),d=edge(j,.72)
      const ring=(k,h,color,mat)=>patch(m,Array.from({length:12},(_,i)=>{
        const angle=i*Math.PI/6,u=.5+.46*k*Math.cos(angle),v=.5+.47*k*Math.sin(angle)
        const point=a.map((x,i)=>u>=v?x+(b[i]-x)*u+(c[i]-b[i])*v:x+(d[i]-x)*v+(c[i]-d[i])*u)
        point[2]-=h
        return point
      }),forward,color,mat)
      ring(1,.004,chromeLamp,6);ring(.82,.006,'#394657',5);ring(.55,.010,'#dbeaff',5)
    }
    buildSideMirror(m,'sportage',s,paint)
  }
  m.beam([.13,1.276,1.955],[-.337,1.266,1.967],.010,charcoal)
}
const chromeLamp='#b6c1c1'

export function buildSportage(m,color='#8c969c'){
  skin(m,color)
  cab(m,color)
  lampsAndBumpers(m,color)
}
