import {multiply,pose} from './math.js'
import {tint} from './mesh.js'
import {buildSeatedDriver,outfits,steeringHub} from './people.js'
import {drawDriverArms,convertibleRearSeats} from './convertibles.js'
import {designFor,openYoke} from './cabin-design.js'
import {cabinInlays,roadInstruments} from './road-cabin-instruments.js'
import {cabinFit} from './seat-fit.js'
export {cabinFit} from './seat-fit.js'

const rubber='#252a2d',alloy='#a3a9a8',black='#343a3d',buckle='#a74536'
const leather=51,carbon=52,timber=53
// Both camera views use the same model-specific leather and decorative insert.
function cabinPalette(design,style){
  const {seat,accent,inlay}=design
  const stitched=['bucket','bolster','mini'].includes(style)
  const contrast=style==='lounge'?1.16:style==='electric'?1.08:1.14
  return [seat,tint(seat,contrast),stitched?tint(accent,.77):tint(seat,1.44),...cabinInlays[inlay]]
}

// A seat's local axes follow the same recline and scale as the hips and steering hub.
function seatFrame(x,y,z,scale,rake){
  const c=Math.cos(rake),s=Math.sin(rake)
  return (u,h,d)=>[x+u*scale,y+(h*c-d*s)*scale,z+(h*s+d*c)*scale]
}
function stitch(m,start,end,width,color){
  const d=end.map((v,i)=>v-start[i]),length=Math.hypot(...d)
  if(!length)return
  // Flush thread catches the light without standing up like piping.
  const normal=[d[1]/length*width,-d[0]/length*width,0]
  m.quad(start.map((v,i)=>v-normal[i]),end.map((v,i)=>v-normal[i]),
    end.map((v,i)=>v+normal[i]),start.map((v,i)=>v+normal[i]),color)
}
// Closed chamfered sections keep the seed cloth, head restraints and cushions
// convex in both directions, including at the top and bottom edge.
function pad(m,at,levels,cover,edge){
  const sides=[[-.71,-1],[.71,-1],[1,-.69],[1,.66],[.71,1],[-.71,1],[-1,.66],[-1,-.69]]
  let old
  for(let j=0;j<levels.length;j++){
    const [h,d,w,r]=levels[j],ring=sides.map(([x,z])=>at(w*x,h,d+r*z))
    for(let i=0;i<8;i++){
      const k=(i+1)%8
      if(old)m.quad(old[i],ring[i],ring[k],old[k],j===1?edge:cover,leather)
      if(j===0||j===levels.length-1)m.tri(at(0,h,d),ring[i],ring[k],j?cover:edge,leather)
    }
    old=ring
  }
}
function seatBack(m,at,style,palette,design){
  const [cover,insert,thread]=palette,racing=style==='bucket',shaped=racing||style==='bolster'
  const {form}=design,slim=form==='tablet'||form==='pixel'||form==='bow',formal=form==='gallery'||form==='heritage'
  const height=shaped?.739:formal?.58:slim?.551:.568,width=form==='oxford'?.212:formal?.234:.225
  const U=[-1,-.81,-.58,-.18,0,.18,.58,.81,1],V=[0,.21,.49,.65,.735,.84,1]
  const point=(u,v,back=false)=>{
    const upper=shaped&&v>.65?(v-.65)/.35:0
    const taper=shaped?1-(form==='hex'?.40:.47)*upper:slim?.91+.09*Math.sin(Math.PI*v)-.09*v:
      formal?.96+.04*Math.sin(Math.PI*v):.92+.1*Math.sin(Math.PI*v)
    const x=u*width*taper
    const along=.132+v*(shaped?.192:.152)
    const wing=Math.max(0,(Math.abs(u)-.50)/.5)*(.054+.039*Math.sin(v*Math.PI))
    const z=back?along+.079-.036*u*u:along-wing+.010*(1-u*u)
    return at(x,-.038+v*height,z)
  }
  const opening=(u,v)=>racing&&v===.65&&(u===-.58||u===.18)
  for(let j=1;j<V.length;j++){
    const v=V[j-1],vv=V[j]
    for(let i=1;i<U.length;i++){
      const u=U[i-1],uu=U[i]
      if(opening(u,v)){
        // Twin harness slots are through-holes with a contrasting sewn hem.
        const corners=[[u,v],[uu,v],[uu,vv],[u,vv]]
        for(let n=0;n<4;n++){
          const [x,y]=corners[n],[a,b]=corners[(n+1)%4]
          m.quad(point(x,y),point(a,b),point(a,b,true),point(x,y,true),rubber)
          stitch(m,point(x,y),point(a,b),.0021,thread)
        }
        continue
      }
      const flank=Math.abs((u+uu)*.5)>.60
      m.quad(point(u,v),point(uu,v),point(uu,vv),point(u,vv),flank?cover:insert,leather)
      // A continuous aft shell gives bucket seats their slim carbon back.
      m.quad(point(u,v,true),point(u,vv,true),point(uu,vv,true),point(uu,v,true),
        shaped?tint(cover,.68):cover,shaped?carbon:leather)
      if(j===1)m.quad(point(u,v),point(u,v,true),point(uu,v,true),point(uu,v),cover,leather)
      if(j===V.length-1)m.quad(point(u,vv),point(uu,vv),point(uu,vv,true),point(u,vv,true),cover,leather)
      if(i===1||i===U.length-1){
        const t=i===1?-1:1
        m.quad(point(t,v),point(t,v,true),point(t,vv,true),point(t,vv),cover,leather)
      }
    }
    for(const sign of [-1,1]){
      const pt=value=>atPoint(point(sign*.62,value),-.001)
      stitch(m,pt(v),pt(vv),.0019,thread)
    }
  }
  // Quilting, tailored cloth checks and horizontal cooling channels have
  // different stitch routes on the bolstered centre panel.
  const line=(u,v,x,y,color=thread,thickness=.0014)=>{
    stitch(m,atPoint(point(u,v),-.002),atPoint(point(x,y),-.002),thickness,color)
  }
  if(style==='lounge'){
    for(let row=0;row<3;row++)for(let col=0;col<3;col++){
      const u=-.51+col*.34,v=.15+row*.17
      line(u,v+.085,u+.17,v+.17);line(u+.17,v+.17,u+.34,v+.085)
      line(u+.34,v+.085,u+.17,v);line(u+.17,v,u,v+.085)
    }
  }else if(style==='mini'){
    for(const u of [-.38,.18,.24])line(u,.10,u,.77,tint(insert,.62),.0037)
    for(const v of [.25,.32,.50,.56,.73])line(-.55,v,.55,v,v===.32?thread:tint(insert,.72),.0037)
  }else{
    for(let row=0;row<(shaped?5:3);row++){
      const v=.16+row*(shaped?.08:.16)
      line(-.51,v+.018,0,v,tint(insert,.78),.0026)
      line(0,v,.51,v+.018,tint(insert,.78),.0026)
    }
  }
  if(shaped)return
  const bottom=height-.018,top=height+(formal?.157:slim?.192:.178)
  for(const sign of [-1,1])m.beam(at(sign*.055,bottom,.266),at(sign*.055,top-.044,.273),.006,alloy,6)
  const broad=formal?1.14:form==='oxford'?.86:1,narrow=slim?.68:form==='oxford'?.7:.82
  pad(m,at,[[bottom+.025,.265,.093*broad,.042],[bottom+.056,.271,.122*broad,.061],
    [top-.034,.285,.120*broad,.061],[top,.285,.120*broad*narrow,.043]],cover,tint(cover,.81))
}
const atPoint=(p,forward)=>[p[0],p[1],p[2]+forward]

function frontSeat(m,at,fit,palette,design){
  const [cover,insert,thread]=palette
  pad(m,at,[[-.160,-.085,.196,.211],[-.097,-.096,.234,.247],
    [-.042,-.073,.215,.235]],insert,cover)
  for(const s of [-1,1]){
    const edge=(u,h,d)=>at(s*.177+u,h,d)
    pad(m,edge,[[-.09,-.075,.041,.217],[-.017,-.087,.051,.206],[.004,.000,.033,.115]],
      cover,tint(cover,.85))
    stitch(m,at(s*.143,-.039,-.279),at(s*.151,-.021,.033),.0020,thread)
  }
  seatBack(m,at,fit.style,palette,design)
  m.beam(at(.203,-.094,.066),at(.217,.020,.035),.013,rubber)
  m.beam(at(.217,.020,.035),at(.217,.033,.033),.013,buckle)
}
function rearBench(m,fit,palette,design){
  const {halfWidth:w,back,x,y,z,style}=fit
  const pos=Math.min(back-.29,z+.91),low=style==='bolster'||style==='lounge'&&fit.type==='dbs'
  const seatY=low?y-.043:y+.010
  const at=seatFrame(0,seatY,pos,1,.04)
  const [cover,insert,thread]=palette
  pad(m,at,[[-.125,-.018,w*.79,.19],[-.052,-.03,w*.90,.244],[-.014,-.01,w*.85,.215]],insert,cover)
  const h=low?.382:.476,headWidth=design.form==='gallery'?1.14:design.form==='oxford'?.86:1
  const capWidth=design.form==='tablet'||design.form==='pixel'?.069:.087
  pad(m,at,[[-.037,.134,w*.86,.049],[.14,.159,w*.90,.063],[h-.037,.238,w*.86,.059],
    [h,.249,w*.77,.045]],cover,insert)
  for(const sign of [-1,1]){
    const sx=sign*x*.94,head=(u,up,deep)=>at(sx+u,up,deep)
    for(const side of [-1,1]){
      stitch(m,head(side*.142,.027,.088),head(side*.132,h-.048,.167),.0028,thread)
      m.beam(head(side*.052,h-.024,.234),head(side*.052,h+.077,.260),.006,alloy,6)
    }
    pad(m,head,[[h+.022,.246,.093,.042],[h+.047,.248,.120*headWidth,.060],
      [h+.123,.256,.116*headWidth,.057],[h+.153,.260,capWidth*headWidth,.038]],cover,insert)
  }
  if(fit.rows===3){
    const row=seatFrame(0,y-.086,Math.min(back-.24,pos+.73),1,.025)
    pad(m,row,[[-.07,0,w*.71,.157],[.015,0,w*.80,.181]],insert,cover)
    pad(m,row,[[0,.106,w*.75,.045],[.40,.160,w*.74,.048]],cover,insert)
    for(const s of [-1,1])pad(m,(u,h,d)=>row(s*x*.83+u,h,d),[
      [.39,.168,.091,.040],[.422,.170,.110,.050],[.523,.184,.088,.043]],cover,insert)
  }
}
function transitSeats(m,fit,palette,firstPerson=false){
  const [cover,insert,thread]=palette
  // Preserve the two passenger-door step wells and a continuous aisle.
  for(const z of [-2.72,-1.89,-1.04,-.21,.63,1.50,2.33,3.18,4.01]){
    for(const sign of [-1,1]){
      if(sign===1&&((z>.3&&z<2.07)||(firstPerson&&z===fit.passengerZ)))continue
      const x=sign*.763,base=fit.y-.013
      const a=seatFrame(x,base,z,1,0)
      m.box(x,base-.083,z-.062,.482,.100,.392,cover)
      pad(m,a,[[-.055,.123,.207,.052],[.270,.160,.224,.056],[.435,.180,.184,.039]],insert,cover)
      m.beam(a(-.141,.436,.181),a(.141,.436,.181),.010,thread,6)
    }
  }
  for(const sign of [-1,1]){
    const x=sign*.523
    m.beam([x,2.499,-3.25],[x,2.499,4.69],.013,'#b8af77',6)
    for(const z of [-2.88,-.18,2.31,4.60])m.beam([x,.608,z],[x,2.60,z],.012,'#b2a26d',6)
  }
  m.box(.80,.762,.91,.46,.52,1.01,'#434c50')
}
function doorsAndFloor(m,fit,palette,design){
  const {halfWidth:w,front,back,x,y,z,style}=fit
  const floor=style==='transit'?.554:style==='tractor'?1.04:Math.max(.151,y-.329)
  const length=back-front,top=style==='transit'?1.298:style==='tractor'?1.580:y+.282,seatMid=(front+back)*.5
  m.box(0,floor-.015,seatMid,w*1.90,.042,length,rubber)
  m.box(0,(top+floor)*.5,back-.038,w*1.80,top-floor,.048,black)
  for(const sign of [-1,1]){
    // The sill and door-top pad taper into the pillars at either end.
    const stations=[[front,w*.891,top-.109],[front+length*.15,w*.975,top-.028],
      [seatMid,w*.987,top],[back-length*.16,w*.962,top+.012],[back,w*.885,top-.084]]
    for(let i=1;i<stations.length;i++){
      const [[a,wa,ha],[b,wb,hb]]=stations.slice(i-1,i+1)
      const p=(width,height,depth)=>[sign*width,height,depth]
      m.quad(p(wa,floor,a),p(wa,ha,a),p(wb,hb,b),p(wb,floor,b),tint(palette[0],.75))
      m.quad(p(wa,ha,a),p(wa-.036,ha-.013,a),p(wb-.036,hb-.013,b),p(wb,hb,b),palette[0],leather)
    }
    m.box(sign*(w-.024),top-.098,z+.016,.042,.056,.77,palette[3],style==='lounge'?timber:0)
    m.beam([sign*(w-.032),top-.084,z-.217],[sign*(w-.064),top-.073,z-.100],.009,alloy,6)
    m.box(sign*(w-.050),top-.182,z+.017,.093,.062,.433,palette[0],leather)
    if(style!=='transit'&&style!=='tractor'){
      const low=[sign*(w-.025),top-.300,z+.23],high=[sign*(w-.094),top+.207,z+.299]
      m.quad([low[0],low[1],low[2]-.020],[high[0],high[1],high[2]-.020],
        [high[0],high[1],high[2]+.020],[low[0],low[1],low[2]+.020],'#3e4140')
      const [bx,by,bz]=high
      m.box(bx+sign*.003,by+.013,bz,.018,.046,.073,'#454a49')
      m.beam([bx-sign*.014,by-.005,bz-.027],[bx-sign*.014,by-.005,bz+.027],.004,alloy,6)
      m.box(low[0],low[1]+.017,low[2],.022,.042,.056,'#41484a')
    }
  }
  if(!['transit','tractor','utility'].includes(style)){
    const consoleY=y+.037
    pad(m,(u,h,d)=>[u,h,d],[[floor,z-.14,Math.min(.115,x*.33),.39],
      [consoleY,z-.14,Math.min(.112,x*.32),.37]],palette[0],rubber)
    m.box(0,consoleY+.031,z+.02,.206,.054,.243,palette[1],leather)
    m.box(0,consoleY+.010,z-.36,.165,.018,.203,'#363c3e')
    if(['classic','retro','work','five','mini','oxford'].includes(design.form)){
      m.box(-.03,consoleY+.043,z-.372,.045,.066,.063,alloy,6)
    }else if(design.form==='gallery'||design.form==='heritage'||design.gauges==='x'){
      m.box(0,consoleY+.024,z-.353,.118,.018,.132,palette[3],palette[4])
      m.box(0,consoleY+.038,z-.349,.037,.019,.041,alloy,6)
    }
  }
}
function dashboard(m,fit,palette,design){
  const {x,y,z,scale,rake,front,halfWidth:w,style,type}=fit
  const driver=seatFrame(-x,y,z,scale,rake)
  const hub=driver(...steeringHub),faceZ=Math.max(front+.222,hub[2]-.099)
  const top=Math.min(y+.461,hub[1]+.12)
  const form=design.form,main=form==='gallery'||form==='heritage'?'#493b35':form==='pixel'?'#6a7071':form==='retro'?'#424448':'#353b42'
  const sections=[[front+.080,top-.146],[faceZ-.105,top+.018],[faceZ-.033,top+.007],
    [faceZ,top-.028],[faceZ+.012,top-.085],[faceZ-.015,top-.173],[faceZ-.098,top-.235]]
  for(let j=1;j<sections.length;j++){
    const [[z0,y0],[z1,y1]]=sections.slice(j-1,j+1)
    for(let i=0;i<6;i++){
      const vertex=(k,h,d)=>{
        const u=k/3-1
        // Outboard ends curve under the A-pillars. A constant-width rectangular
        // dashboard would emerge through the base of a coupe's windscreen.
        const edge=Math.abs(u)**2
        return [w*.924*u,h+.017*(1-edge)-.098*edge,d+.046*(1-edge)+.063*edge]
      }
      m.quad(vertex(i,y0,z0),vertex(i,y1,z1),vertex(i+1,y1,z1),vertex(i+1,y0,z0),
        j<4?main:j===4?palette[3]:tint(palette[0],.85),j===4?palette[4]:leather)
    }
  }
  for(const sign of [-1,1])m.box(sign*w*.77,top-.075,faceZ+.035,.18,.031,.014,'#23292b')
  m.beam(hub,[hub[0],top-.092,faceZ],.038,black)
  roadInstruments(m,fit,design,top,faceZ)
}
const passiveMirrors=new Set(['f40','morning','compact','truck','porter','bongo','bus'])
function headerTrim(m,fit,palette){
  const {type,style,mirror}=fit,{x,y,z,lean,visorZ,visorY}=mirror
  const bus=type==='bus',tractor=type==='semi',sport=style==='bucket'||style==='bolster'
  const length=bus?.166:tractor?.133:sport?.106:.123,h=bus?.052:sport?.029:.036
  const sensor=!passiveMirrors.has(type),padW=sensor?.052:.028
  // Place the adhesive shoe against the inside of the inclined glass.
  // Its camera points forwards. The back of the mirror housing faces the road.
  const glass=(u,v,d)=>[x+u,y+v,z+v*lean+d]
  const gasket=[[-.65,-1],[.65,-1],[1,-.63],[.86,.76],[.55,1],[-.55,1],[-.86,.76],[-1,-.63]]
  const shoe=gasket.map(([u,v])=>glass(u*padW,v*.026,.010))
  const caseBack=gasket.map(([u,v])=>glass(u*padW*.75,v*.019,.036))
  for(let i=0;i<shoe.length;i++){
    const j=(i+1)%shoe.length
    m.tri(glass(0,0,.010),shoe[i],shoe[j],rubber)
    m.quad(shoe[i],caseBack[i],caseBack[j],shoe[j],'#414749')
    m.tri(glass(0,0,.036),caseBack[j],caseBack[i],black)
  }
  if(sensor){
    const lens=(a,r)=>glass(Math.cos(a)*r,Math.sin(a)*r, .009)
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,b=(i+1)*Math.PI/5
      m.quad(lens(a,.009),lens(a,.006),lens(b,.006),lens(b,.009),'#626d70',6)
      m.tri(glass(0,0,.008),lens(a,.006),lens(b,.006),'#243444',2)
    }
  }
  const cy=y-(bus?.139:sport?.041:.066),cz=z+(bus?.15:.094)
  m.beam(glass(0,-.003,.031),[x,cy+.024,cz-.054],.011,black)
  m.beam([x,cy+.024,cz-.055],[x,cy+.005,cz-.020],.011,'#484d4d')
  const perimeter=[[-.87,-1],[.85,-.95],[1,-.55],[1,.51],[.88,.91],
    [.29,1],[-.81,.99],[-1,.68],[-1,-.48]]
  // Ball joint faces the driver's seat. Different depth at the two ends
  // keeps a genuine specular edge even when the vehicle is seen broadside.
  const yaw=tractor?.19:.13
  const face=(u,v,d)=>[x+u*length,cy+v*h,cz+u*length*yaw+v*h*.14+d]
  const shell=perimeter.map(([u,v])=>face(u*.88,v*.80,-.028))
  const edge=perimeter.map(([u,v])=>face(u,v,-.007))
  const bevel=perimeter.map(([u,v])=>face(u*.975,v*.93,.001))
  const pane=perimeter.map(([u,v])=>face(u*.932,v*.837,.0015))
  for(let i=0;i<pane.length;i++){
    const j=(i+1)%pane.length
    m.tri(face(0,0,-.032),shell[i],shell[j],'#424848')
    m.quad(shell[i],edge[i],edge[j],shell[j],rubber)
    m.quad(edge[i],bevel[i],bevel[j],edge[j],'#555c5b')
    m.quad(bevel[i],pane[i],pane[j],bevel[j],sensor?'#626d70':rubber)
    m.tri(face(0,0,.002),pane[j],pane[i],'#9cacb1',6)
  }
  if(!sensor)m.box(x,cy-h-.005,cz-.002,.034,.010,.012,rubber)
  const fabric=style==='lounge'?tint(palette[1],.94):sport?'#424648':'#848881'
  const centers=bus?[-.71]:tractor?[0]:[-fit.x,fit.x]
  const width=bus?.34:tractor?.25:sport?.12:.162
  for(const sx of centers){
    // Visors stow flat against the roof. The inner clip and pivot remain visible.
    const v=(u,d,up)=>[sx+u*width,visorY-.034+d*.061+up,visorZ+d]
    const plan=[[-.92,-.044],[.86,-.044],[1,-.027],[1,.054],[.87,.069],
      [-.88,.069],[-1,.053],[-1,-.031]]
    for(let i=0;i<plan.length;i++){
      const [a,b]=plan[i],[c,d]=plan[(i+1)%plan.length]
      m.tri(v(0,0,0),v(c,d,0),v(a,b,0),fabric)
      m.quad(v(a,b,0),v(c,d,0),v(c,d,.013),v(a,b,.013),tint(fabric,.85))
    }
    const s=Math.sign(sx)||1
    m.beam(v(s*.86,-.03,-.002),v(s*.86,-.037,.027),.006,alloy,6)
    m.beam(v(-s*.69,-.03,-.005),v(-s*.69,-.036,.021),.006,black)
  }
}
// Reuse the side bolsters, head restraint and stitch pattern at eye level.
// Open cars have their own exterior tub but share a seat family inside.
export function cabinSeating(type){
  return cabinFit(type)||{...cabinFit(({dawn:'phantom',m4c:'m4',cabrio:'gt3rs'})[type]),rows:2}
}

// Rear view uses the same cushions and head restraints as the exterior.
// Move the already fitted bench into eye space once when changing models.
export function cabinRearSeats(m,design,fit){
  if(design.id!==fit.type)return convertibleRearSeats(m,design.id)
  const start=m.count*6,palette=cabinPalette(design,fit.style)
  if(fit.style==='transit')transitSeats(m,fit,palette,true)
  else if(fit.rows>1)rearBench(m,fit,palette,design)
  const y=fit.y+fit.scale*.716,z=fit.z+fit.scale*(.104+.72*fit.rake)
  for(let i=start;i<m.count*6;i+=6){
    m.f[i]+=fit.x;m.f[i+1]-=y;m.f[i+2]-=z
  }
}

export function cabinPassenger(m,design,width){
  const type=design.id,fit=cabinSeating(type)
  const scale=fit.scale,rake=fit.rake
  const x=fit.type===type?fit.passengerX+fit.x:width*.42
  const y=-.716*scale,z=fit.passengerZ-fit.z-scale*(.104+.72*rake)
  const palette=cabinPalette(design,fit.style)
  frontSeat(m,seatFrame(x,y,z,scale,rake),fit,palette,design)
  return pose(x,y,z,0,rake,0,scale)
}

export function buildRoadCabin(m,type){
  const fit=cabinFit(type)
  if(!fit)return
  const design=designFor(type),palette=cabinPalette(design,fit.style)
  doorsAndFloor(m,fit,palette,design)
  dashboard(m,fit,palette,design)
  headerTrim(m,fit,palette)
  const at=(x,z)=>seatFrame(x,fit.y,z,fit.scale,fit.rake)
  frontSeat(m,at(-fit.x,fit.z),fit,palette,design)
  if(fit.style==='transit')transitSeats(m,fit,palette)
  else{
    frontSeat(m,at(fit.passengerX,fit.passengerZ),fit,palette,design)
    if(fit.rows>1)rearBench(m,fit,palette,design)
  }
}
function rim(m,style){
  const r=.132,n=36,rad=.012,facets=6,open=style==='yoke'
  const path=Array.from({length:n},(_,i)=>{
    const a=open?.64-i*(Math.PI+1.28)/(n-1):i*2*Math.PI/n
    let x=r*Math.cos(a),y=r*Math.sin(a)
    if(open){x*=.99;y=Math.max(-r*.74,y)}
    if(style==='bucket'||style==='bolster')y=Math.max(-r*.85,y)
    return [x,y,-.26*y]
  })
  const at=(i,j)=>{
    const p=path[i],before=path[open?Math.max(0,i-1):(i+n-1)%n],after=path[open?Math.min(n-1,i+1):(i+1)%n]
    const dx=after[0]-before[0],dy=after[1]-before[1],a=j*Math.PI*2/facets
    const radius=rad/Math.hypot(dx,dy)*Math.cos(a)
    return [p[0]+dy*radius,p[1]-dx*radius,p[2]+rad*Math.sin(a)]
  }
  for(let i=0;i<n-(open?1:0);i++)for(let j=0;j<facets;j++)m.quad(at(i,j),at((i+1)%n,j),
    at((i+1)%n,j+1),at(i,j+1),style==='lounge'&&path[i][1]>.052?'#715642':'#34383a',
    style==='lounge'&&path[i][1]>.052?timber:leather)
  if(open)for(const i of [0,n-1]){
    for(let j=0;j<facets;j++)m.tri(path[i],at(i,j),at(i,j+1),black,leather)
    m.beam(path[i],[path[i][0]*.92,path[i][1]*.82,path[i][2]+.005],.012,black,leather)
  }
  for(const s of [-1,1]){
    m.beam([s*.029,.010,.008],[s*.123,.016,-.002],.015,black)
    m.beam([s*.047,-.002,.018],[s*.108,.003,.011],.004,alloy,6)
    if(style==='lounge'||style==='utility')m.beam([s*.024,-.023,.008],[s*.077,-.102,.023],.009,alloy,6)
  }
  if(!['lounge','utility','yoke','electric'].includes(style))
    m.beam([0,-.009,.009],[0,-.114,.022],.010,alloy,6)
  m.box(0,0,.011,.102,.066,.028,black,leather)
  m.box(0,.002,.026,.032,.008,.003,alloy,6)
}
const validOutfit=id=>Number.isInteger(id)&&outfits[id]?id:0
export function drawRoadCabin(actors,body,v,dist,occupied){
  const type=v.patrol?'police':v.type,fit=cabinFit(type)
  if(!fit)return
  const push=(mesh,model,shadow=false,damage=undefined)=>actors.r.push(mesh,model,shadow,0,damage)
  push(actors.geometry('road-cabin-'+type,m=>buildRoadCabin(m,type)),body,dist<20,v.damage)
  const seat=(x,z)=>multiply(body,pose(x,fit.y,z,0,fit.rake,0,fit.scale))
  const hips=seat(-fit.x,fit.z),hub=multiply(hips,pose(steeringHub[0],steeringHub[1],steeringHub[2]))
  const style=openYoke(type)?'yoke':fit.style,rake=Math.atan(.26)
  const turn=-(v.steer||0)*2.38
  const wheel=multiply(pose(0,0,0,0,-rake,turn),pose(0,0,0,0,rake))
  push(actors.geometry('exterior-rim-'+style,m=>rim(m,style)),multiply(hub,wheel))
  if(!occupied)return
  const outfit=validOutfit(v.outfit)
  push(actors.geometry('seated-driver-'+outfit,m=>buildSeatedDriver(m,outfit)),hips,dist<24)
  drawDriverArms(actors,hub,v.outfit==null||v.outfit===outfit?v:{steer:v.steer,outfit},dist)
  if(v.passenger){
    const id=validOutfit(v.passengerOutfit)
    push(actors.geometry('passenger-'+id,m=>buildSeatedDriver(m,id,true)),seat(fit.passengerX,fit.passengerZ),dist<24)
  }
}
