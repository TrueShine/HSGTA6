// QL launch body, in metres, with its front at negative Z.
import {tint} from './mesh.js'

export const sportageSpec=Object.freeze({
  axleFront:1.33,axleRear:1.34,track:1.612,radius:.35155,length:4.480,width:1.855
})
const endsAt=2.226,silver='#bbc3c6',trim='#343a3e',charcoal='#22282b'
const axes=[-sportageSpec.axleFront,sportageSpec.axleRear],well=.394
const sections=[
  // Half width, bonnet centre and fender line. The headlamps sit on the raised fenders.
  [-endsAt,.858,.873,.914],[-2.09,.891,.888,.967],[-1.84,.916,.944,1.025],
  [-1.41,.9275,1.011,1.055],[-.99,.915,1.050,1.065],[-.58,.906,1.066,1.074],
  [.13,.904,1.082,1.080],[.85,.917,1.123,1.103],[1.35,.9275,1.15,1.136],
  [1.77,.921,1.170,1.149],[2.05,.904,1.174,1.15],[endsAt,.873,1.151,1.126]
]
const roof=[
  // Belt width/height and roof width/height across each pillar.
  [-1.08,.823,1.057,.815,1.058],[-.91,.824,1.066,.776,1.190],[-.54,.836,1.073,.688,1.488],
  [-.36,.838,1.078,.670,1.571],[-.12,.84,1.086,.674,1.602],[.62,.837,1.110,.681,1.614],
  [1.11,.837,1.133,.683,1.600],[1.46,.825,1.153,.676,1.566],[1.64,.812,1.173,.682,1.535],
  [1.85,.800,1.179,.728,1.345],[2.03,.789,1.183,.775,1.191]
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
      const next=cross(z),colors=[trim,tint(paint,.82),paint,tint(paint,.97),paint,paint,tint(paint,.97),paint]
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
    for(const [z,end] of [[-.88,-.84],[.14,.125],[1.0,.80]]){
      strip([[z,.996],[z+.010,.996],[end+.009,.377],[end,.377]],'#566268',0,.001)
    }
    for(const z of [-.005,.80]){
      strip([[z-.068,.980],[z-.043,1.016],[z+.090,1.016],[z+.096,.992]],tint(paint,.74),1,.002)
      strip([[z-.059,1.000],[z-.041,1.021],[z+.078,1.021],[z+.082,1.004]],silver,6,.005)
    }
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
    for(const [lowerLeft,upperLeft,upperRight,lowerRight] of [[-.885,-.37,.084,.14],[.19,.14,.780,.881],[.948,.841,1.358,1.63]]){
      const window=(l0,l1,r1,r0,lo,hi,v,c,mat)=>patch(m,[point(s,l0,lo,v),point(s,r0,lo,v),point(s,r1,hi,v),point(s,l1,hi,v)],[s,.25,0],c,mat)
      window(lowerLeft,upperLeft,upperRight,lowerRight,.075,.89,.006,silver,6)
      window(lowerLeft+.012,upperLeft+.008,upperRight-.007,lowerRight-.012,.102,.867,.010,charcoal,1)
      window(lowerLeft+.039,upperLeft+.030,upperRight-.025,lowerRight-.035,.135,.838,.015,lowerLeft<0?'#58737b':'#41535b',2)
    }
    patch(m,[point(s,.13,.13,.017),point(s,.194,.13,.017),point(s,.142,.88,.017),point(s,.08,.88,.017)],[s,.23,0],charcoal)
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
  patch(m,[[-.698,1.567,1.44],[.698,1.567,1.44],[.679,1.551,1.786],[-.679,1.551,1.786]],[0,1,0],paint,1)
  m.box(0,1.536,1.780,1.276,.033,.035,trim)
  m.box(0,1.536,1.799,.441,.014,.005,'#d7433d',4)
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
    const left=lo+(hi-lo)*j/count,right=lo+(hi-lo)*(j+1)/count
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

  // The high-set swept headlight lobes sit on the fenders rather than sharing
  // the grille's flat front plane. A raised lens stays visible from above.
  for(const s of [-1,1]){
    const lamp=(u,v,h=0)=>{
      const z=-2.192+.517*v+.047*u
      const x=s*lerp(lerp(.474,.712,v),lerp(.778,.893,v),u)
      const [,top,shoulder]=sample(sections,z)
      return [x,Math.max(top,shoulder)+.009+.018*(1-u)+.012*Math.sin(Math.PI*v)+.062*v+h,z]
    }
    const shell=[[.17,0],[.90,.12],[1,.48],[.89,.84],[.68,1],[.43,.85],[.05,.38],[0,.12]]
    const forward=[s*.25,.82,-.60]
    patch(m,shell.map(([u,v])=>lamp(u,v)),forward,silver,6)
    patch(m,shell.map(([u,v])=>lamp(.5+(u-.5)*.90,.5+(v-.5)*.91,.004)),forward,'#37464c',1)
    for(const [cu,cv,ru,rv] of [[.48,.38,.20,.135],[.55,.67,.16,.107]]){
      const ring=(scale,h,c,mat)=>patch(m,Array.from({length:12},(_,i)=>{
        const a=i*Math.PI/6;return lamp(cu+Math.cos(a)*ru*scale,cv+Math.sin(a)*rv*scale,h)
      }),forward,c,mat)
      ring(1,.007,chromeLamp,6);ring(.70,.009,'#9cb4b8',5);ring(.40,.011,'#dfece8',5)
    }
    patch(m,[[.105,.16],[.156,.12],[.444,.47],[.782,.85],[.747,.88],[.401,.52]].map(([u,v])=>lamp(u,v,.012)),forward,'#e5f2ef',3)
    // Slim side repeater and elongated mirror pod.
    m.beam([s*.804,1.150,-.722],[s*.943,1.201,-.684],.026,charcoal)
    const points=[[.919,-.779],[.963,-.808],[1.012,-.785],[1.032,-.712],[1.016,-.622],[.93,-.614]]
    const lower=points.map(([x,z])=>[s*x,1.193,z]),upper=points.map(([x,z])=>[s*(.97+(x-.97)*.88),1.256,z+.006])
    patch(m,upper,[0,1,0],paint,1)
    for(let i=0;i<points.length;i++){
      const j=(i+1)%points.length
      patch(m,[lower[i],lower[j],upper[j],upper[i]],[s*(points[i][0]-.97),0,points[i][1]+.71],i===4?'#7b9297':paint,i===4?2:1)
    }
    m.beam([s*.963,1.217,-.804],[s*1.012,1.217,-.78],.006,'#e8cc92',6)
  }
  m.beam([.13,1.276,1.955],[-.337,1.266,1.967],.010,charcoal)
}
const chromeLamp='#b6c1c1'

export function buildSportage(m,color='#8c969c'){
  skin(m,color)
  cab(m,color)
  lampsAndBumpers(m,color)
}
