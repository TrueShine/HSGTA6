// First-series TA five-door hatch. Dimensions in metres, forward along -Z.
export const morningSpec=Object.freeze({
  length:3.595,width:1.595,height:1.485,axleFront:1.10,axleRear:1.285,track:1.4165,radius:.285
})

const shell=[
  // longitudinal station, half width, shoulder height, hood/deck centre
  [-1.7975,.625,.647,.713],[-1.69,.722,.702,.768],[-1.48,.780,.805,.837],
  [-1.15,.7975,.850,.875],[-.80,.788,.858,.877],[-.48,.783,.866,.884],
  [.05,.784,.897,.907],[.48,.786,.931,.943],[.92,.791,.962,.977],
  [1.29,.7975,.986,1.000],[1.55,.775,.981,.995],[1.7975,.670,.901,.919]
]
const roof=[
  // station, half-width at glass base, base height, roof edge half-width, roof edge height
  [-.910,.669,.873,.641,.892],[-.803,.696,.881,.638,.983],[-.538,.721,.891,.621,1.226],
  [-.292,.727,.903,.593,1.410],[-.141,.727,.913,.577,1.453],[.174,.728,.923,.579,1.460],
  [.627,.736,.945,.594,1.452],[1.012,.729,.963,.607,1.434],[1.247,.710,.970,.610,1.413],
  [1.378,.694,.974,.609,1.389],[1.493,.678,.974,.621,1.267],[1.675,.659,.951,.640,1.041],
  [1.715,.653,.940,.646,.976]
]
const blend=(a,b,t)=>a+(b-a)*t
function sample(rows,z) {
  let i=1
  while(i<rows.length-1 && z>rows[i][0])i++
  const a=rows[i-1],b=rows[i],t=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])))
  return a.slice(1).map((n,j)=>blend(n,b[j+1],t))
}
function patch(m,points,out,c,mat=0) {
  const [p,q,r]=points,a=q.map((v,i)=>v-p[i]),b=r.map((v,i)=>v-p[i])
  const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  if(n.reduce((sum,k,i)=>sum+k*out[i],0)<0)points.reverse()
  if(points.length===3)m.tri(...points,c,mat)
  else m.quad(...points,c,mat)
}
const round=(z,f)=>z-Math.sign(z)*.102*Math.max(0,(Math.abs(z)-1.42)/.3775)**2*Math.abs(f)**3

export function buildMorning(m,color='#f1f0eb') {
  const half=morningSpec.length/2, axles=[-morningSpec.axleFront,morningSpec.axleRear]
  const stations=new Set(shell.map(r=>r[0]))
  const radius=.339,hub=morningSpec.radius
  for(const axle of axles) {
    for(let i=0;i<=14;i++)stations.add(axle+radius*Math.cos(i*Math.PI/14))
    for(const sign of [-1,1])stations.add(axle+sign*(radius+.012))
  }
  const cuts=[...stations].sort((a,b)=>a-b)
  function side(z,sign) {
    const [w,h,top]=sample(shell,z)
    const d=Math.min(...axles.map(axle=>Math.abs(z-axle)))
    const lo=d<radius?hub+Math.sqrt(radius*radius-d*d):.183
    const arch=Math.max(0,Math.min(1,(lo-.183)/.30))
    return [[.895+.095*arch,lo],[.974+.02*arch,Math.max(lo+.010,.325)],
      [1,Math.max(lo+.02,h-.167)],[.989,h-.038],[.933,h],
      [.70,blend(h,top,.67)+.008],[.36,top+.010],[0,top+.005]]
      .map(([f,y])=>[sign*w*f,y,round(z,f)])
  }
  const glass='#2d404f',black='#20262b',metal='#a8b0b3'
  const glassSide=(z,u,sign,off=0)=>{
    const [b,h,w,y]=sample(roof,z)
    return [sign*(blend(b,w,u)+off),blend(h,y,u),z]
  }
  const crown=(z,f,up=0)=>{
    const [,,w,y]=sample(roof,z)
    return [f*w,y+.025*(1-f*f)+up,z]
  }
  const section=[...new Set([...roof.map(row=>row[0]),-.335,1.385,1.657])].sort((a,b)=>a-b)
  for(const s of [-1,1]) {
    for(let i=1;i<cuts.length;i++) {
      const a=side(cuts[i-1],s),b=side(cuts[i],s)
      for(let j=0;j<a.length-1;j++)patch(m,[a[j],b[j],b[j+1],a[j+1]],
        [s*(j<4?1:.12),j<3?.1:1,0],color,1)
    }
    for(const axle of axles) for(let i=0;i<16;i++) {
      const arc=(k,r,inset)=>{
        const a=k*Math.PI/16,z=axle+Math.cos(a)*r
        return [s*(sample(shell,z)[0]-inset),hub+Math.sin(a)*r,round(z,1)]
      }
      patch(m,[arc(i,radius,-.001),arc(i+1,radius,-.001),arc(i+1,radius+.021,.002),arc(i,radius+.021,.002)],
        [s,0,0],color,1)
      patch(m,[arc(i,radius,-.001),arc(i+1,radius,-.001),arc(i+1,radius,.102),arc(i,radius,.102)],
        [0,-Math.sin((i+.5)*Math.PI/16),-Math.cos((i+.5)*Math.PI/16)],'#24282a')
    }
    for(let i=1;i<section.length;i++) {
      const z=section[i-1],zz=section[i],middle=(z+zz)/2
      const glazed=(middle>-.841&&middle<-.335)||(middle>1.385&&middle<1.657)
      for(const [a,b] of [[0,.47],[.47,.916],[.916,.943],[.943,1]]) {
        const col=glazed?(a<.916?glass:a<.943?black:color):color
        patch(m,[crown(z,s*a),crown(zz,s*a),crown(zz,s*b),crown(z,s*b)],
          [0,1,0],col,col===glass?2:col===color?1:0)
      }
      patch(m,[glassSide(z,0,s),glassSide(zz,0,s),glassSide(zz,1,s),glassSide(z,1,s)],[s,0,0],color,1)
    }
    // The front and rear door windows are separate openings with a black centre pillar.
    const openings=[
      [[-.719,.28,.43],[-.52,.10,.81],[-.28,.07,.88],[-.12,.069,.90],[.104,.064,.897]],
      [[.155,.069,.899],[.60,.080,.899],[.90,.087,.879],[1.035,.106,.781],[1.144,.177,.48]]
    ]
    for(const window of openings) for(let i=1;i<window.length;i++) {
      const [z,l,h]=window[i-1],[zz,ll,hh]=window[i]
      for(const [a,b,c,d,edge] of [[l,ll,l+.025,ll+.025,1],[l+.025,ll+.025,h-.032,hh-.032,0],
        [h-.032,hh-.032,h,hh,1]]) {
        patch(m,[glassSide(z,a,s,.008),glassSide(zz,b,s,.008),glassSide(zz,d,s,.008),glassSide(z,c,s,.008)],
          [s,0,0],edge?black:glass,edge?0:2)
      }
    }
    const panelAt=(z,y,offset=.004)=>{
      const cross=side(z,s)
      for(let i=0;i<4;i++) {
        const a=cross[i],b=cross[i+1]
        if(y>=a[1]&&y<=b[1])return [blend(a[0],b[0],(y-a[1])/(b[1]-a[1]))+s*offset,y,z]
      }
      return [cross[4][0]+s*offset,y,z]
    }
    for(const seam of [[[-.735,.83],[-.695,.69],[-.647,.35],[-.562,.275],[.055,.275],[.085,.353],[.124,.884]],
      [[.055,.275],[.56,.287],[.652,.373],[.768,.602],[.975,.932]]]) {
      for(let j=1;j<seam.length;j++) {
        const [z,y]=seam[j-1],[zz,yy]=seam[j],dz=Math.abs(yy-y)>.06?.004:0,dy=dz?0:.004
        patch(m,[panelAt(z,y),panelAt(zz,yy),panelAt(zz+dz,yy+dy),panelAt(z+dz,y+dy)],[s,0,0],'#909394')
      }
    }
    for(const [z,y] of [[-.047,.818],[.808,.890]]) {
      patch(m,[panelAt(z,y,.011),panelAt(z+.119,y+.005,.012),panelAt(z+.114,y+.026,.012),
        panelAt(z+.014,y+.025,.011)],[s,0,0],metal,6)
    }
    m.box(s*.729,.957,-.654,.15,.034,.071,black)
    const mirror=[[.69,.949,-.737],[.836,.950,-.715],[.890,.978,-.651],[.863,1.007,-.578],[.718,1.004,-.580]]
    const mirrorAt=(i,dy)=>[s*mirror[i][0],mirror[i][1]+dy,mirror[i][2]]
    for(let i=1;i<mirror.length-1;i++)patch(m,[mirrorAt(0,.04),mirrorAt(i,.04),mirrorAt(i+1,.04)],[0,1,0],color,1)
    for(let i=0;i<mirror.length;i++) {
      const j=(i+1)%mirror.length
      patch(m,[mirrorAt(i,0),mirrorAt(j,0),mirrorAt(j,.04),mirrorAt(i,.04)],
        [s*(i===1?1:.1),0,i<2?-1:1],i===3?'#566976':color,i===3?2:1)
    }
  }
  m.box(0,.201,0,1.24,.075,3.01,'#252a2c')

  for(const dir of [-1,1]) {
    const width=sample(shell,dir*half)[0]
    const face=(x,y,offset=0)=>[x,y,round(dir*half,x/width)+dir*offset]
    for(const s of [-1,1]) {
      const outline=side(dir*half,s).map(v=>[Math.abs(v[0]),v[1]])
      outline.unshift([0,outline[0][1]])
      const edges=[...new Set([...outline.map(v=>v[0]),width*.18,width*.50,width*.81])].sort((a,b)=>a-b)
      const bounds=x=>{
        const levels=[]
        for(let i=1;i<outline.length;i++) {
          const [l,y]=outline[i-1],[r,h]=outline[i]
          if(x>=Math.min(l,r)&&x<=Math.max(l,r)&&l!==r)levels.push(blend(y,h,(x-l)/(r-l)))
        }
        return [Math.min(...levels),Math.max(...levels)]
      }
      for(let i=1;i<edges.length;i++) {
        const l=edges[i-1],r=edges[i],[low,high]=bounds(l),[lo,hi]=bounds(r)
        const pts=[face(s*l,low),face(s*r,lo)]
        if(hi-lo>1e-8)pts.push(face(s*r,hi))
        pts.push(face(s*l,high))
        patch(m,pts,[0,0,dir],color,1)
      }
      const fascia=(sections,c,mat,d)=>{
        for(let j=1;j<sections.length;j++) {
          const [x,l,h]=sections[j-1],[xx,ll,hh]=sections[j]
          patch(m,[face(s*x,l,d),face(s*xx,ll,d),face(s*xx,hh,d),face(s*x,h,d)],
            [0,0,dir],c,mat)
        }
      }
      if(dir<0) {
        // Narrow upper grille over a rounded, tall lower air intake.
        fascia([[0,.548,.611],[.159,.540,.621],[.299,.567,.623],[.32,.595,.616]],metal,6,.012)
        fascia([[0,.555,.603],[.157,.548,.611],[.288,.572,.614],[.311,.596,.610]],black,0,.017)
        fascia([[0,.260,.492],[.233,.266,.492],[.353,.288,.477],[.391,.434,.466]],black,0,.016)
        for(let i=0;i<3;i++) {
          const y=.286+i*.042
          fascia([[0,y,y+.008],[.253,y+.006,y+.013],[.315,y+.015,y+.021]],'#41494c',6,.020)
        }
        fascia([[.385,.560,.664],[.421,.554,.687],[.490,.577,.706],[.578,.596,.705],[.620,.646,.689]],
          '#45515a',6,.025)
        for(const [x,y,r] of [[.452,.624,.039],[.539,.657,.031]]) {
          const circle=(i,scale)=>face(s*(x+r*scale*Math.cos(i*Math.PI/5)),y+r*scale*Math.sin(i*Math.PI/5),.032)
          for(let i=0;i<10;i++)patch(m,[face(s*x,y,.035),circle(i,1),circle(i+1,1)],[0,0,-1],'#d7e3e8',5)
        }
        const sweep=[[.586,.628,.697,-1.715],[.685,.656,.747,-1.629],[.742,.718,.790,-1.511],[.756,.770,.797,-1.444]]
        for(let j=1;j<sweep.length;j++) {
          const [x,l,h,z]=sweep[j-1],[xx,ll,hh,zz]=sweep[j]
          patch(m,[[s*x,l,z],[s*xx,ll,zz],[s*xx,hh,zz],[s*x,h,z]],[s,.4,-1],'#afc3ce',2)
        }
        fascia([[.439,.309,.382],[.475,.305,.426],[.564,.321,.456],[.595,.349,.435]],
          black,0,.022)
        fascia([[.493,.338,.377],[.527,.333,.403],[.553,.356,.414]],'#cad8df',5,.028)
      } else {
        fascia([[0,.585,.591],[.33,.586,.594],[.48,.602,.610],[.568,.668,.674]],
          '#929496',0,.014)
        fascia([[0,.783,.796],[.10,.783,.796],[.13,.787,.793]],'#979b9b',6,.018)
        fascia([[0,.190,.255],[.369,.191,.260],[.558,.221,.283],[.633,.254,.271]],black,0,.015)
        fascia([[.516,.344,.447],[.538,.332,.479],[.591,.349,.491],[.607,.379,.474]],
          '#a52e32',0,.022)
        fascia([[.53,.439,.460],[.558,.447,.478],[.598,.449,.475]],'#ccd0c9',6,.027)
      }
    }
    const h=dir>0?.433:.411
    m.box(0,h,dir*(half+.026),.534,.124,.007,black)
    m.box(0,h,dir*(half+.029),.52,.11,.002,'#eff0e8')
  }

  // The tall, bowed lamps sit astride the hatch seam and wrap onto the rear quarter.
  for(const s of [-1,1]) {
    const lamp=[
      [.588,.701,1.771,.642,.707,1.745],[.573,.759,1.772,.697,.779,1.704],
      [.562,.863,1.755,.737,.908,1.626],[.553,.979,1.708,.752,1.042,1.543],
      [.570,1.077,1.631,.718,1.118,1.497],[.606,1.142,1.554,.651,1.153,1.505]
    ]
    const lens=(row,f,offset=0)=>[s*(blend(row[0],row[3],f)+offset),blend(row[1],row[4],f),
      blend(row[2],row[5],f)+.008+.027*Math.sin(f*Math.PI)]
    for(let i=1;i<lamp.length;i++)for(const [a,b] of [[0,.15],[.15,.39],[.39,.64],[.64,.88],[.88,1]]) {
      const lower=lamp[i-1],upper=lamp[i],clear=i===4&&a>=.15&&b<=.88
      const col=clear?'#d4ba81':a===0||b===1?'#88282c':a===.39?'#fb5040':'#c33232'
      patch(m,[lens(lower,a),lens(lower,b),lens(upper,b),lens(upper,a)],[s,0,1],col,clear?6:4)
    }
    patch(m,[crown(1.26,0,.014),crown(1.26,s*.95,.014),crown(1.38,s*.95,.031),crown(1.38,0,.032)],
      [0,1,.3],color,1)
  }
  const rearGlass=(z,f,h)=>crown(z,f,h)
  for(let i=0;i<4;i++) {
    const z=1.440+i*.044
    patch(m,[rearGlass(z,-.77,.003),rearGlass(z,.77,.003),rearGlass(z+.002,.77,.003),
      rearGlass(z+.002,-.77,.003)],[0,1,1],'#596368')
  }
  patch(m,[crown(1.604,-.02,.009),crown(1.607,.62,.010),crown(1.614,.62,.010),crown(1.617,-.02,.009)],
    [0,1,1],black)
  m.box(0,1.420,1.381,.242,.025,.022,'#d13b32',4)
}
