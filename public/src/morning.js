// First-series TA five-door hatch. Dimensions in metres, forward along -Z.
import {projector} from './crossover-trim.js'
import {tint} from './mesh.js'
import {buildSideMirror} from './suv-mirror.js'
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
    // Flat upper door skins need no additional wheel-arch stations; retain the curved bumper sections.
    const upper=cuts.filter(z=>Math.abs(z)>1.42||shell.some(row=>row[0]===z))
    for(const {steps,start,end} of [{steps:cuts,start:0,end:3},{steps:upper,start:3,end:7}]){
      for(let i=1;i<steps.length;i++){
        const a=side(steps[i-1],s),b=side(steps[i],s)
        for(let j=start;j<end;j++)patch(m,[a[j],b[j],b[j+1],a[j+1]],
          [s*(j<4?1:.12),j<3?.1:1,0],color,1)
      }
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
        patch(m,[panelAt(z,y),panelAt(zz,yy),panelAt(zz+dz,yy+dy),panelAt(z+dz,y+dy)],[s,0,0],tint(color,.50))
      }
    }
    for(const [z,y] of [[-.047,.818],[.808,.890]]) {
      // The pull bridges a body-colour scallop instead of lying flush against the door.
      const pad=(u,v,d)=>panelAt(z+u,y+v,d)
      patch(m,[pad(-.016,.010,.007),pad(.008,-.016,.006),pad(.107,-.015,.006),pad(.138,.010,.007)],[s,0,0],tint(color,.64),1)
      patch(m,[pad(-.016,.010,.007),pad(.138,.010,.007),pad(.107,.036,.008),pad(.010,.036,.008)],[s,0,0],tint(color,.82),1)
      patch(m,[pad(0,.011,.017),pad(.122,.014,.017),pad(.111,.028,.023),pad(.017,.029,.023)],[s,0,0],color,1)
      patch(m,[pad(.017,.029,.023),pad(.111,.028,.023),pad(.100,.035,.010),pad(.027,.035,.010)],[s,1,0],metal,6)
    }
    buildSideMirror(m,'morning',s,color)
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
        fascia([[0,.560,.612],[.088,.546,.625],[.217,.557,.628],[.315,.584,.640],[.351,.610,.632]],'#929fa6',6,.013)
        fascia([[0,.566,.604],[.089,.553,.618],[.219,.564,.620],[.312,.590,.631],[.344,.613,.626]],'#252d32',0,.017)
        fascia([[0,.573,.580],[.106,.561,.568],[.224,.571,.577],[.310,.598,.604]],'#566168',6,.019)
        const intake=[[0,.238,.504],[.218,.246,.504],[.342,.267,.496],[.390,.321,.484],[.402,.43,.459]]
        fascia(intake,'#5b6263',0,.009)
        fascia([[0,.255,.493],[.221,.261,.493],[.335,.281,.484],[.379,.330,.474],[.387,.435,.452]],'#171b1e',0,.015)
        for(const x of [.075,.15,.225,.300,.345]){
          const base=.265+.04*(x/.345)**2
          fascia([[x,base,.474],[x+.006,base,.474]],'#394247',0,.018)
        }
        for(let i=0;i<4;i++){
          const y=.280+i*.048
          fascia([[0,y,y+.009],[.240,y+.005,y+.015],[.337,y+.016,y+.025]],'#525d63',6,.023)
          fascia([[0,y-.005,y],[.240,y,y+.005],[.337,y+.011,y+.016]],'#293137',0,.022)
        }
        // A broad faceted reflector and an inboard bulb sit inside a single swept headlamp shell.
        const cover=[[.348,.584,.617],[.377,.553,.653],[.452,.550,.684],[.531,.568,.697],[.584,.588,.696],[.619,.626,.679]]
        fascia(cover,'#39444d',0,.020)
        fascia([[.365,.589,.615],[.388,.566,.650],[.457,.564,.674],[.530,.580,.688],[.582,.603,.689],[.612,.633,.675]],'#84949e',6,.024)
        projector(m,(u,v,d)=>face(s*.442+u,.621+v,d),.052,.047,.031)
        fascia([[.507,.598,.646],[.527,.592,.660],[.556,.606,.666],[.574,.631,.654]],'#3f515f',2,.029)
        fascia([[.514,.610,.637],[.529,.603,.647],[.551,.614,.653],[.564,.631,.647]],'#a9b7be',6,.032)
        fascia([[.516,.614,.621],[.532,.608,.620],[.554,.620,.630]],'#e1e5d9',5,.034)
        fascia([[.568,.612,.623],[.582,.617,.636],[.602,.636,.649],[.611,.648,.651]],'#c69a55',1,.031)
        // The side of the lens follows the bonnet and fender surfaces, all the way to its tapered tip.
        const wing=[
          [-1.793,3.05,5.28],[-1.745,3.10,5.16],[-1.69,3.18,4.98],
          [-1.61,3.30,4.78],[-1.53,3.59,4.47],[-1.465,3.94,4.08]
        ]
        const skin=(row,t)=>{
          const [z,l,h]=row,section=side(z,s),v=blend(l,h,t),k=Math.floor(v),f=v-k
          const a=section[k],b=section[k+1]
          return [blend(a[0],b[0],f)+s*.0035,blend(a[1],b[1],f)+.0035,blend(a[2],b[2],f)-.001]
        }
        /** @type {Array<[number,number,string,number]>} */
        const bands=[[0,.10,'#374149',0],[.10,.27,'#89969e',6],[.27,.48,'#5f7786',2],
          [.48,.76,'#c0cbd0',6],[.76,.89,'#73828b',2],[.89,1,'#414b51',0]]
        for(let i=1;i<wing.length;i++)for(const [lo,hi,col,mat] of bands){
          const indicator=i>2&&lo===.27
          patch(m,[skin(wing[i-1],lo),skin(wing[i],lo),skin(wing[i],hi),skin(wing[i-1],hi)],[s,.8,-.4],indicator?'#c88c43':col,indicator?1:mat)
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
      const edge=a===0||b===1
      const col=clear?'#bd9c6a':edge?'#622530':a===.39?'#a53742':'#84303b'
      patch(m,[lens(lower,a),lens(lower,b),lens(upper,b),lens(upper,a)],[s,0,1],col,clear?6:1)
      if((i===2||i===3)&&!edge){
        const rib=(f,t)=>{
          const low=lens(lower,f,.002),high=lens(upper,f,.002)
          return [blend(low[0],high[0],t),blend(low[1],high[1],t),blend(low[2],high[2],t)+.003]
        }
        patch(m,[rib(a,.37),rib(b,.41),rib(b,.49),rib(a,.45)],[s,0,1],'#c75155',4)
      }
      if(a===.15||a===.64){
        const from=a+.026,to=from+.058
        const shine=(row,f)=>{
          const p=lens(row,f,.002)
          p[2]+=.003
          return p
        }
        patch(m,[shine(lower,from),shine(lower,to),shine(upper,to),shine(upper,from)],[s,0,1],clear?'#e6c18a':'#dc4949',clear?6:4)
      }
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
