import {projector,enamelBadge,hoodFold} from './crossover-trim.js'
import {tint} from './mesh.js'
// Korean regular-bed double cab, in metres. The front of the truck is -Z.
import {buildSideMirror} from './suv-mirror.js'
export const rextonSpec=Object.freeze({
  length:5.095,width:1.950,height:1.870,axleFront:1.6575,axleRear:1.4425,track:1.640,radius:.3755
})

const mix=(a,b,t)=>a+(b-a)*t
const black='#22272b', chrome='#b5bdc0', windowTint='#30424e', floor='#343a3c'
function panel(m,points,normal,color,mat=0) {
  const [a,b,c]=points
  const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i])
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  if(n.reduce((sum,x,i)=>sum+x*normal[i],0)<0)points.reverse()
  if(points.length===3)m.tri(...points,color,mat)
  else m.quad(...points,color,mat)
}
function profile(rows,z) {
  let i=1
  while(i<rows.length-1&&z>rows[i][0])i++
  const a=rows[i-1],b=rows[i],t=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])))
  return a.slice(1).map((x,i)=>mix(x,b[i+1],t))
}

const body=[
  // station, section half-width, swage line, top, lower edge
  [-2.5475,.839,.965,1.093,.423],[-2.435,.913,1.035,1.147,.389],[-2.16,.953,1.081,1.175,.371],
  [-1.67,.975,1.114,1.201,.353],[-1.22,.956,1.112,1.192,.343],[-.86,.948,1.112,1.190,.341],
  [-.20,.946,1.133,1.198,.341],[.42,.951,1.149,1.208,.341],[.925,.961,1.157,1.212,.348],
  [1.032,.957,1.163,1.213,.354],[1.08,.958,1.164,1.217,.357],[1.47,.975,1.182,1.224,.357],
  [2.16,.966,1.183,1.226,.371],[2.44,.946,1.180,1.221,.385],[2.5475,.900,1.169,1.202,.401]
]
const cabin=[
  // z, base width/height, roof edge width/height
  [-1.29,.841,1.191,.822,1.197],[-1.15,.859,1.196,.807,1.331],[-.88,.868,1.201,.780,1.582],
  [-.691,.870,1.207,.752,1.744],[-.57,.873,1.211,.749,1.783],[-.27,.876,1.216,.752,1.794],
  [.16,.879,1.221,.752,1.798],[.57,.880,1.230,.754,1.789],[.787,.875,1.233,.755,1.771],
  [.870,.872,1.235,.759,1.726],[.944,.865,1.231,.785,1.414],[.983,.856,1.224,.823,1.245]
]
const H=rextonSpec.length/2
const bend=(z,f)=>z-Math.sign(z)*.110*Math.max(0,(Math.abs(z)-2.00)/(H-2.00))**2*Math.abs(f)**3
const axles=[-rextonSpec.axleFront,rextonSpec.axleRear],hub=rextonSpec.radius,archR=.440

export function buildRexton(m,color='#545b63') {
  const ring=(z,s)=>{
    const [w,swage,h,foot]=profile(body,z),d=Math.min(...axles.map(a=>Math.abs(a-z)))
    const base=d<archR?hub+Math.sqrt(archR**2-d**2):foot
    const lip=Math.min(1,Math.max(0,(base-foot)/.28))
    return [[.909+.082*lip,base],[.967+.025*lip,Math.max(base+.012,.526)],
      [1,Math.max(base+.027,swage-.183)],[.994,swage-.048],[.962,swage],
      [.858,h-.014],[.704,h+.008],[.36,h+.018],[0,h+.021]]
      .map(([f,y])=>[s*w*f,y,bend(z,f)])
  }
  const shellStations=new Set(body.map(a=>a[0]))
  for(const axle of axles) {
    for(let i=0;i<=18;i++)shellStations.add(axle+archR*Math.cos(i*Math.PI/18))
    for(const sign of [-1,1])shellStations.add(axle+sign*(archR+.013))
  }
  const stations=[...shellStations].sort((a,b)=>a-b)
  const upper=stations.filter(z=>Math.abs(z)>2||body.some(row=>row[0]===z))
  const sideWindow=(z,f,s,off=0)=>{
    const [w,h,ww,hh]=profile(cabin,z)
    return [s*(mix(w,ww,f)+off),mix(h,hh,f),z]
  }
  const top=(z,f,off=0)=>{
    const [,,w,h]=profile(cabin,z)
    return [w*f,h+.030*(1-f*f)+off,z]
  }
  for(const s of [-1,1]) {
    for(const {steps,start,end} of [{steps:stations,start:0,end:2},{steps:upper,start:2,end:8}]) {
      for(let i=1;i<steps.length;i++) {
        const z=steps[i-1],zz=steps[i],a=ring(z,s),b=ring(zz,s)
        // The load bed is open. Only the lower bands contour around the wheel wells.
        const bands=z>=1.032?Math.min(end,5):end
        for(let j=start;j<bands;j++)panel(m,[a[j],b[j],b[j+1],a[j+1]],
          [s*(j<5?1:.15),j<3?.08:1,0],j===0?black:color,j===0?0:1)
      }
    }
    hoodFold(m,[-2.53,-2.435,-2.16,-1.67,-1.29].map(z=>ring(z,s)[6]),.020,tint(color,.74),tint(color,1.09))
    for(const axle of axles)for(let i=0;i<22;i++) {
      const arc=(n,r,inset)=>{
        const a=n*Math.PI/22,z=axle+Math.cos(a)*r
        return [s*(profile(body,z)[0]-inset),hub+Math.sin(a)*r,bend(z,1)]
      }
      panel(m,[arc(i,archR,.000),arc(i+1,archR,.000),arc(i+1,archR+.056,.003),
        arc(i,archR+.056,.003)],[s,0,0],'#32373a')
      panel(m,[arc(i,archR,0),arc(i+1,archR,0),arc(i+1,archR,.148),arc(i,archR,.148)],
        [0,-Math.sin((i+.5)*Math.PI/22),-Math.cos((i+.5)*Math.PI/22)],black)
    }
    const rr=[...new Set([...cabin.map(r=>r[0]),-1.248,-.681,.851,.948])].sort((a,b)=>a-b)
    for(let i=1;i<rr.length;i++) {
      const z=rr[i-1],zz=rr[i],mid=(z+zz)/2,glass=mid>-1.248&&mid<-.681 || mid>.851&&mid<.948
      for(const [a,b] of [[0,.5],[.5,.900],[.900,.929],[.929,1]]) {
        const c=glass?(a<.900?windowTint:a<.929?black:color):color
        panel(m,[top(z,s*a),top(zz,s*a),top(zz,s*b),top(z,s*b)],[0,1,0],c,c===windowTint?2:c===color?1:0)
      }
      panel(m,[sideWindow(z,0,s),sideWindow(zz,0,s),sideWindow(zz,1,s),sideWindow(z,1,s)],
        [s,0,0],color,1)
    }
    const windows=[
      [[-1.086,.210,.346],[-.881,.072,.794],[-.659,.056,.878],[-.443,.059,.889],[-.142,.060,.897]],
      [[-.072,.061,.897],[.335,.065,.903],[.630,.076,.885],[.748,.096,.834],[.797,.160,.602]]
    ]
    for(const part of windows)for(let i=1;i<part.length;i++) {
      const [z,l,h]=part[i-1],[zz,ll,hh]=part[i]
      for(const [a,b,c,d,edge] of [[l,ll,l+.021,ll+.021,1],[l+.021,ll+.021,h-.027,hh-.027,0],
        [h-.027,hh-.027,h,hh,1]]) {
        panel(m,[sideWindow(z,a,s,.008),sideWindow(zz,b,s,.008),sideWindow(zz,d,s,.008),
          sideWindow(z,c,s,.008)],[s,0,0],edge?black:windowTint,edge?0:2)
      }
    }
    const side=(z,y,off=.004)=>{
      const sec=ring(z,s)
      for(let i=0;i<5;i++) {
        const a=sec[i],b=sec[i+1]
        if(y>=a[1]&&y<=b[1])return [mix(a[0],b[0],(y-a[1])/(b[1]-a[1]))+s*off,y,z]
      }
      return [sec[4][0]+s*off,y,z]
    }
    for(const seam of [[[-1.134,1.115],[-1.153,.897],[-1.093,.611],[-1.025,.482],[-.969,.449],
      [-.119,.445],[-.086,.496],[-.094,1.145]],[[-.119,.445],[.492,.451],[.619,.494],[.676,.704],
      [.756,.923],[.826,1.157]],[[1.028,1.202],[1.024,.977],[1.017,.798]]]) {
      for(let i=1;i<seam.length;i++) {
        const [z,y]=seam[i-1],[zz,yy]=seam[i],h=Math.abs(y-yy)<.055?.005:0,d=h?0:.005
        panel(m,[side(z,y),side(zz,yy),side(zz+d,yy+h),side(z+d,y+h)],[s,0,0],'#303539')
      }
    }
    if(s<0){
      const lip=[[1.805,.997],[1.805,1.096],[1.829,1.116],[2.012,1.119],[2.032,1.102],[2.034,.991],[2.013,.973],[1.833,.973]]
      for(let i=0;i<lip.length;i++){
        const [z,y]=lip[i],[zz,yy]=lip[(i+1)%lip.length]
        const inset=(v,h)=>side(1.92+(v-1.92)*.94,1.045+(h-1.045)*.92,.004)
        panel(m,[side(z,y,.004),side(zz,yy,.004),inset(zz,yy),inset(z,y)],[s,0,0],tint(color,.44))
      }
    }
    // A metallic grip sits above a body-colour handle pocket on each door.
    for(const [z,y] of [[-.328,1.067],[.560,1.099]]) {
      panel(m,[side(z-.012,y-.014,.005),side(z+.177,y-.008,.005),side(z+.158,y+.043,.005),side(z+.008,y+.047,.005)],[s,0,0],tint(color,.61),1)
      panel(m,[side(z,y,.014),side(z+.172,y+.003,.014),side(z+.150,y+.032,.014),
        side(z+.014,y+.035,.014)],[s,0,0],chrome,6)
    }
    m.box(s*.922,.337,-.129,.122,.058,1.914,black)
    m.box(s*.975,.353,-.129,.023,.023,1.880,'#737b7e',6)
    buildSideMirror(m,'rexton',s,color)
    // Raised roof rails, integrated feet and rear mudflaps.
    for(const z of [-.482,.511])m.box(s*.679,1.800,z,.052,.049,.119,black)
    m.box(s*.679,1.823,.020,.045,.034,1.133,'#676d70',6)
    m.box(s*.838,.384,1.934,.170,.260,.027,black)
  }
  m.box(0,.288,-.210,1.37,.146,4.22,'#282e32')
  // Bed liner, ribbed bed floor, boxed wheel tubs, rails and independent tailgate.
  const deckStart=1.052,deckEnd=2.449
  m.box(0,.690,(deckStart+deckEnd)/2,1.697,.074,deckEnd-deckStart,floor)
  for(let i=-11;i<=11;i++)m.box(i*.071,.734,1.761,.023,.018,1.335,'#4a5050')
  m.box(0,.974,deckStart,1.692,.484,.077,floor)
  for(const s of [-1,1]) {
    for(let i=1;i<upper.length;i++) {
      const z=upper[i-1],zz=upper[i]
      if(z<1.032)continue
      const a=ring(z,s)[5],b=ring(zz,s)[5]
      const inA=[a[0]-s*.040,a[1]+.016,a[2]],inB=[b[0]-s*.040,b[1]+.016,b[2]]
      panel(m,[a,b,inB,inA],[0,1,0],black)
      panel(m,[inA,inB,[inB[0],.722,inB[2]],[inA[0],.722,inA[2]]],[-s,0,0],floor)
    }
    m.box(s*.734,.792,1.459,.176,.167,.718,'#414748')
    m.box(s*.734,.882,1.459,.155,.023,.653,'#555959')
    for(const z of [1.141,2.329])m.box(s*.762,.835,z,.027,.050,.047,'#929a99',6)
  }
  m.box(0,.964,2.462,1.658,.479,.088,floor)
  m.box(0,1.206,2.463,1.683,.028,.091,black)

  for(const dir of [-1,1]) {
    const w=profile(body,dir*H)[0],face=(x,y,d=0)=>[x,y,bend(dir*H,x/w)+dir*d]
    for(const s of [-1,1]) {
      const edge=ring(dir*H,s).map(([x,y])=>[Math.abs(x),y])
      edge.unshift([0,edge[0][1]])
      const slices=[...new Set([...edge.map(p=>p[0]),w*.18,w*.51])].sort((a,b)=>a-b)
      const cap=x=>{
        const yy=[]
        for(let j=1;j<edge.length;j++) {
          const [a,y]=edge[j-1],[b,h]=edge[j]
          if(a!==b && x>=Math.min(a,b) && x<=Math.max(a,b))yy.push(mix(y,h,(x-a)/(b-a)))
        }
        return [Math.min(...yy),Math.max(...yy)]
      }
      for(let i=1;i<slices.length;i++) {
        const a=slices[i-1],b=slices[i],[al,ah]=cap(a),[bl,bh]=cap(b)
        const pts=[face(s*a,al),face(s*b,bl)]
        if(bh-bl>1e-8)pts.push(face(s*b,bh))
        pts.push(face(s*a,ah))
        panel(m,pts,[0,0,dir],color,1)
      }
      const strip=(rows,c,mat,d)=>{
        for(let i=1;i<rows.length;i++) {
          const [a,l,h]=rows[i-1],[b,ll,hh]=rows[i]
          panel(m,[face(s*a,l,d),face(s*b,ll,d),face(s*b,hh,d),face(s*a,h,d)],[0,0,dir],c,mat)
        }
      }
      if(dir<0) {
        strip([[0,.433,1.055],[.29,.433,1.058],[.484,.459,1.063],[.586,.485,.961],[.578,.494,.539]],
          '#151d22',0,.014)
        // Dark vertical radiator vanes stay behind the bright transverse bars.
        for(let i=0;i<7;i++){
          const x=.036+i*.070
          strip([[x,.489,1.032],[x+.009,.489,1.032]],'#384249',0,.017)
        }
        for(const [y,l] of [[.553,.570],[.677,.565],[.797,.550],[.911,.505],[1.025,.474]]) {
          strip([[0,y,y+.034],[l*.62,y+.003,y+.036],[l,y+.014,y+.047]],chrome,6,.021)
          strip([[0,y-.009,y],[l*.62,y-.005,y+.002],[l,y+.005,y+.013]],'#54616a',6,.022)
        }
        strip([[.448,.943,1.041],[.580,.953,1.061],[.731,.978,1.074],[.826,.995,1.056]],
          '#26343d',2,.024)
        for(const x of [.527,.626,.726]) {
          const y=.980+(x-.527)*.14
          projector(m,(u,v,d)=>face(s*(x+.023)+u,y+.026+v,d),.040,.025,.032)
        }
        strip([[.498,.945,.957],[.630,.955,.967],[.802,.981,.994]],'#e1edf0',5,.033)
        strip([[.631,.510,.777],[.696,.512,.824],[.773,.545,.842],[.798,.582,.827]],black,0,.022)
        for(let i=0;i<4;i++) {
          const y=.570+i*.056
          strip([[.681,y-.009,y+.037],[.750,y-.004,y+.042]],'#47545c',6,.026)
          strip([[.694,y,y+.024],[.736,y+.004,y+.029]],'#d9e8ed',5,.032)
        }
        strip([[0,.389,.448],[.36,.389,.449],[.61,.415,.473],[.78,.460,.498]],'#60696c',6,.020)
      } else {
        strip([[0,.403,.616],[.378,.403,.616],[.583,.418,.645],[.807,.442,.643],[.877,.502,.621]],
          black,0,.019)
        strip([[0,.400,.431],[.379,.401,.431],[.666,.428,.462],[.827,.452,.487]],'#778084',6,.023)
        strip([[0,.657,.669],[.48,.657,.669],[.705,.673,.687]],'#333a3f',0,.017)
        strip([[.697,.727,1.115],[.75,.701,1.138],[.828,.706,1.147],[.89,.753,1.140]],'#60242b',1,.021)
        for(const [y,h] of [[.738,.819],[.855,.949],[1.020,1.118]]) {
          strip([[.733,y+.013,h-.007],[.764,y,h],[.836,y+.001,h+.005],[.877,y+.021,h+.008]],
            '#8b2936',1,.027)
          strip([[.737,y+.016,y+.036],[.765,y+.007,y+.025],[.834,y+.008,y+.026],[.875,y+.025,y+.044]],'#e43d40',4,.030)
          strip([[.746,h-.019,h-.005],[.773,h-.013,h],[.842,h-.010,h+.003]],'#b7353e',4,.030)
        }
        strip([[.739,.953,.981],[.764,.947,.986],[.839,.948,.993],[.872,.957,.994]],'#d7d5c6',6,.031)
        const sideLens=[[w+.004,2.454],[.958,2.367],[.972,2.252]]
        for(let i=1;i<sideLens.length;i++) {
          const [x,z]=sideLens[i-1],[xx,zz]=sideLens[i]
          panel(m,[[s*x,.747,z],[s*xx,.805,zz],[s*xx,1.14,zz],[s*x,1.146,z]],[s,0,.4],'#682936',1)
          for(const y of [.823,.933,1.057]){
            panel(m,[[s*(x+.002),y,z],[s*(xx+.002),y+.014,zz],[s*(xx+.002),y+.027,zz],[s*(x+.002),y+.017,z]],[s,0,.4],'#db4246',4)
          }
        }
        for(let i=0;i<9;i++){
          const x=.379+i*.038,y=.556+(x-.379)*.094
          strip([[x,y,y+.011],[x+.023,y+.001,y+.012]],'#586066',0,.023)
        }
        strip([[.655,.529,.552],[.792,.541,.575],[.843,.557,.580]],'#ac3531',0,.030)
      }
    }
    if(dir<0)enamelBadge(m,(u,v,d)=>face(u,.862+v,.023+d),.132,.040,true)
    const h=dir>0?.535:.587
    m.box(0,h,dir*(H+.026),.534,.124,.007,black)
    m.box(0,h,dir*(H+.029),.520,.110,.002,'#eff0e8')
  }
  m.box(0,1.110,2.560,.282,.075,.021,black)
  m.box(0,1.121,2.571,.188,.020,.005,chrome,6)
  tailgateLettering(m)
  const tip=[0,1.870,.645],nose=[0,1.817,.518],tail=[0,1.803,.767]
  for(const s of [-1,1]) {
    const shoulder=[s*.033,1.815,.647]
    panel(m,[nose,shoulder,tip],[s,.4,-1],color,1)
    panel(m,[tip,shoulder,tail],[s,.4,1],color,1)
  }
}

// Straight industrial lettering constructed from simple strokes, independently of the marque artwork.
function tailgateLettering(m) {
  const glyphs=[
    [[[0,0],[0,1],[.69,1],[.88,.81],[.87,.59],[.69,.48],[0,.48]],[[.46,.48],[.94,0]]],
    [[[.92,1],[0,1],[0,0],[.92,0]],[[0,.50],[.70,.50]]],
    [[[0,1],[.94,0]],[[.95,1],[0,0]]],
    [[[0,1],[1,1]],[[.50,1],[.50,0]]],
    [[[.19,0],[0,.18],[0,.81],[.19,1],[.74,1],[.94,.81],[.94,.18],[.74,0],[.19,0]]],
    [[[0,0],[0,1],[.93,0],[.93,1]]]
  ]
  for(let k=0;k<glyphs.length;k++)for(const stroke of glyphs[k])for(let j=1;j<stroke.length;j++) {
    const [a,b]=stroke[j-1],[c,d]=stroke[j],x=-.578+k*.202
    const dx=(c-a)*.142,dy=(d-b)*.132,r=.0090/Math.hypot(dx,dy)
    const point=(u,v,side)=>{
      const xx=x+u*.142-side*dy*r
      return [xx,.840+v*.132+side*dx*r,bend(H,xx/.900)+.021]
    }
    panel(m,[point(a,b,-1),point(c,d,-1),point(c,d,1),point(a,b,1)],[0,0,1],'#b6bec1',6)
  }
}
