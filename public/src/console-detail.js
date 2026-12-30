import {tint} from './mesh.js'
import {cabinInlays} from './road-cabin-instruments.js'

const coal='#191e22',black='#0d1115',silver='#b4b8b8',alloy='#747e84',key='#33393c'
const tau=Math.PI*2
const dialShift=new Set(['sorento','carnival','ev6'])
const column=new Set(['ev9','ioniq5','ioniq6','sonata','grandeur','santafe'])
const lever=new Set(['sedan','police','suv','sportage','rexton','compact','morning','avante','ray','casper','truck','porter','bongo','countryman','m4','m4c','gt3rs','continental','r8'])

// The tray and the controls use the same seat-local coordinates as the display.
// All surfaces are batched into the cached dash. The small R/D telltales use
// the live reverse-light input and require no changing geometry.
function strip(m,x,y,z,w,d,c,mat=0){
  m.quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],c,mat)
}
function telltales(m,x,y,z,accent){
  for(let j=0;j<4;j++){
    const a=z+.014*j
    const active=j===1||j===3,reverse=j===1?1:0
    m.quad([x-.005,y,a],[x-.005,y,a+.004],[x+.005,y,a+.004],[x+.005,y,a],
      active?accent:alloy,active?59:0,reverse,1,reverse,0)
  }
}
// A machined dial, with a scalloped side and an inset face.
function rotary(m,x,y,z,r,h,c=key,metal=silver,count=24){
  const p=(i,k,u)=>[x+r*k*Math.cos(i*tau/count),y+h*u,z+r*k*Math.sin(i*tau/count)]
  for(let i=0;i<count;i++){
    const j=i+1
    m.quad(p(i,1,0),p(i,1,.89),p(j,1,.89),p(j,1,0),i%2?metal:alloy,6)
    m.quad(p(i,1,.89),p(i,.85,1),p(j,.85,1),p(j,1,.89),metal,6)
    m.tri(p(i,0,1),p(j,.85,1),p(i,.85,1),c,0)
  }
}

// The openings cut through the deck. A square outer boundary lets the two
// liners meet the adjacent trim without leaving any flat discs on the top.
function cup(m,x,y,z,surface,mat){
  const p=(i,r,h)=>{
    const a=i*tau/16,dx=Math.cos(a),dz=Math.sin(a)
    const scale=r||.051/Math.max(Math.abs(dx),Math.abs(dz))
    return [x+dx*scale,y+h,z+dz*scale]
  }
  for(let i=0;i<16;i++){
    const band=(r,h,t,k,c,material=0)=>m.quad(p(i,r,h),p(i,t,k),p(i+1,t,k),p(i+1,r,h),c,material)
    band(0,0,.043,0,surface,mat)
    band(.043,0,.040,-.001,silver,6)
    band(.040,-.001,.035,-.046,i%4===0?key:coal)
    m.tri([x,y-.046,z],p(i+1,.035,-.046),p(i,.035,-.046),black)
    if(i%4===0)band(.037,-.014,.031,-.024,'#484d50')
  }
}

function keypad(m,x,y,z,n,step,accent,vertical=false){
  for(let i=0;i<n;i++){
    const a=(i-(n-1)*.5)*step,u=x+(vertical?0:a),v=z+(vertical?a:0)
    m.box(u,y+.003,v,vertical?.024:step-.003,.006,vertical?step-.003:.025,key)
    strip(m,u,y+.0063,v,.009,.003,i===1?accent:silver,50)
    strip(m,u,y+.0065,v+.008,.018,.0012,alloy,6)
  }
}

// Soft grip, boot pleats and a metal cap follow an oval stack of sections.
function handle(m,x,y,z,accent,short,mini){
  const lift=short?.086:.128
  const sections=short?
    [[0,.034,.046,0],[.3,.029,.039,.008],[.65,.029,.032,.013],[1,.027,.033,.008]]:
    [[0,.044,.067,0],[.27,.028,.046,.006],[.36,.017,.024,.010],[.60,.016,.021,.010],
      [.72,.028,.036,.008],[.89,.030,.038,.003],[.99,.023,.032,.002],[1,.020,.027,.002]]
  const p=(i,j)=>{
    const [h,w,d,u]=sections[j],a=i*tau/12
    const pleat=j===1&&i%2?.84:1
    return [x+w*Math.cos(a)*pleat,y+lift*h,z+u+d*Math.sin(a)*pleat]
  }
  const top=sections.length-1
  for(let i=0;i<12;i++){
    for(let j=0;j<top;j++){
      const chrome=short?j===0:j===2||j===6
      m.quad(p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j),chrome?silver:j<2?'#313436':coal,chrome?6:51)
    }
    m.tri([x,y+lift+.002,z+.003],p(i+1,top),p(i,top),key)
  }
  strip(m,x,y+lift+.0023,z,.020,.003,mini?'#e54b3b':accent,50)
  if(mini)strip(m,x,y+lift+.0023,z+.007,.017,.002,silver,6)
}

function gatedManual(m,x,y,z){
  m.box(x,y+.008,z,.138,.016,.14,silver,6)
  for(const side of [-1,0,1]){
    strip(m,x+.038*side,y+.0165,z,.012,.107,black)
    for(const end of [-1,1])strip(m,x+.038*side,y+.0165,z+.059*end,.007,.004,coal)
  }
  strip(m,x,y+.017,z,.084,.013,black)
  m.beam([x,y+.012,z],[x,y+.145,z],.007,silver,6)
  const point=(i,j)=>{
    const a=tau*i/16,b=Math.PI*(j/6-.5)
    return [x+.030*Math.cos(a)*Math.cos(b),y+.145+.030*Math.sin(b),z+.03*Math.sin(a)*Math.cos(b)]
  }
  for(let i=0;i<16;i++)for(let j=0;j<6;j++){
    if(j===0)m.tri(point(i,0),point(i,1),point(i+1,1),coal)
    else if(j===5)m.tri(point(i,5),point(i,6),point(i+1,5),coal)
    else m.quad(point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j),coal)
  }
  for(const s of [-1,0,1])strip(m,x+.008*s,y+.175,z,.0012,.019,silver)
  strip(m,x,y+.1751,z,.018,.0013,silver)
}

// Twin sloping charging bays, ending in a retaining lip rather than a handle.
function charger(m,x,y,z,slope){
  const pt=(u,t,h)=>[x+u,y+.008+slope*t+h,z-t*.141]
  m.quad(pt(-.109,0,0),pt(.109,0,0),pt(.109,1,0),pt(-.109,1,0),coal,51)
  for(const s of [-1,0,1])m.beam(pt(s*.100,0,.003),pt(s*.100,1,.003),.004,key)
  m.beam(pt(-.1,0,.003),pt(.1,0,.003),.006,alloy,6)
  for(const s of [-1,1]){
    const u=.05*s
    m.quad(pt(u+.004,.68,.001),pt(u-.011,.50,.001),pt(u+.001,.50,.001),pt(u-.003,.4,.001),'#939694')
    m.tri(pt(u+.011,.52,.001),pt(u-.004,.36,.001),pt(u-.008,.52,.001),'#939694')
  }
}

function launchCover(m,x,y,z){
  // Hinged red ignition guard above the starter and an inset reverse paddle.
  rotary(m,x,y,z,.034,.014,'#851d21',silver,16)
  const rail=[[-.033,-.046,.009],[-.040,.019,.027],[-.025,.045,.037],[.025,.045,.037],[.040,.019,.027],[.033,-.046,.009]]
  const p=(i,h)=>[x+rail[i][0],y+h+rail[i][2],z+rail[i][1]]
  for(let i=0;i<6;i++){
    const j=(i+1)%6
    m.quad(p(i,0),p(i,.008),p(j,.008),p(j,0),'#9f2021')
    m.tri([x,y+.043,z],p(i,.008),p(j,.008),'#d43a25',1)
  }
  m.box(x,y+.007,z+.091,.096,.014,.047,coal)
  m.beam([x-.038,y+.04,z+.083],[x+.038,y+.04,z+.083],.009,silver,6)
  for(const s of [-1,1]){
    m.beam([x+s*.037,y+.04,z+.083],[x+s*.037,y,z+.104],.005,alloy,6)
    keypad(m,x+s*.073,y,z+.02,5,.031,silver,true)
  }
}

function lid(m,x,y,hide){
  // Chamfered leather arm pad set back from the cup wells.
  const path=[[-.102,-.076],[-.119,-.058],[-.122,.194],[-.105,.214],
    [.105,.214],[.122,.194],[.119,-.058],[.102,-.076]]
  const p=(i,k,h)=>[x+path[i][0]*k,y+h,path[i][1]]
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    m.quad(p(i,1,-.061),p(j,1,-.061),p(j,1,.048),p(i,1,.048),tint(hide,.73),51)
    m.quad(p(i,1,.048),p(j,1,.048),p(j,.93,.064),p(i,.93,.064),hide,51)
    m.tri(p(i,.93,.064),p(j,.93,.064),[x,y+.068,.06],hide,51)
    m.beam(p(i,.91,.065),p(j,.91,.065),.0009,tint(hide,1.45))
  }
}

export function armrest(m,d,x){
  const {id,form,seat,accent}=d
  if(form==='coach'||form==='semi')return
  const manual=form==='retro',sport=form==='hex'||form==='wrap'||form==='horseshoe'
  const bmw=form==='curve'&&(d.gauges==='m'||d.gauges==='x')
  const mini=form==='oxford',wood=form==='gallery'||form==='heritage'
  const electric=form==='tablet'||form==='rocket'
  const [finish,material]=cabinInlays[d.inlay]
  const surface=wood||material===52?finish:'#2a3036',mat=wood||material===52?material:51
  // Drop the forward edge below the sightline to the lowest climate key.
  const y=manual?-.512:sport?-.486:-.462
  const front=sport?-.438:column.has(id)||electric?-.581:-.491
  const support=tint(seat,.71)
  m.box(x,y-.173,(front+.226)*.5,.256,.241,.226-front,support,51)
  m.box(x,y-.027,(front-.205)*.5,.246,.054,-front-.205,surface,mat)
  const ramp=(s,t)=>[x+s*.123,y-.213*t,front-(.638+front)*t]
  m.quad(ramp(-1,0),ramp(1,0),ramp(1,1),ramp(-1,1),coal,51)
  for(const side of [-1,1]){
    const u=x+side*.1125
    m.box(u,y-.026,-.142,.021,.052,.130,surface,mat)
    m.beam([x+side*.122,y,front],[x+side*.122,y,-.011],.0043,manual?coal:silver,6)
    m.tri(ramp(side,0),ramp(side,1),[x+side*.123,y-.213,front],support,51)
  }
  if(!sport&&!manual){
    strip(m,x,y,-.199,.204,.012,surface,mat)
    strip(m,x,y,-.085,.204,.012,surface,mat)
    for(const s of [-1,1])cup(m,x+s*.051,y,-.142,surface,mat)
  }else strip(m,x,y,-.139,.204,.132,surface,mat)
  lid(m,x,y,seat)
  if(manual){
    gatedManual(m,x,y,-.338)
    m.beam([x-.088,y,-.120],[x-.088,y+.036,-.294],.011,coal)
    return
  }
  if(electric||column.has(id)){
    charger(m,x,y,-.407,electric?.064:.024)
    m.box(x,y+.004,-.306,.213,.008,.199,electric?tint(seat,.80):finish,electric?51:material)
    m.box(x,y+.011,-.225,.186,.006,.006,silver,6)
    if(!electric){
      m.beam([.07,-.310,-.604],[.188,-.313,-.583],.014,coal)
      m.beam([.150,-.313,-.590],[.202,-.313,-.581],.018,alloy,6)
      m.box(.183,-.306,-.564,.023,.005,.002,accent,50)
    }
    return
  }
  if(sport){
    if(form==='hex')launchCover(m,x,y,-.374)
    else if(id==='sf90'){
      // Three metal selectors repeat the gate motif on a raised bridge.
      m.box(x,y+.011,-.325,.157,.022,.146,silver,6)
      for(const s of [-1,0,1]){
        m.box(x+s*.048,y+.022,-.325,.027,.003,.119,black)
        m.box(x+s*.048,y+.034,-.331,.022,.024,.049,alloy,6)
        strip(m,x+s*.048,y+.047,-.335,.015,.003,accent,50)
      }
    }else if(id==='r8'){
      handle(m,x-.014,y,-.369,accent,false,false)
      rotary(m,x-.014,y,-.213,.040,.025)
    }else{
      keypad(m,x,y,-.313,3,.048,accent)
      rotary(m,x,y,-.191,.036,.023,key,silver)
      for(const s of [-1,1])keypad(m,x+s*.083,y,-.228,4,.039,accent,true)
    }
    return
  }
  if(wood&&form==='gallery'){
    m.box(x,y+.003,-.443,.228,.007,.088,finish,material)
    strip(m,x,y+.009,-.414,.116,.004,silver,6)
    rotary(m,x,y,-.308,.047,.028,'#3f3532')
    for(const s of [-1,1])keypad(m,x+s*.068,y,-.309,3,.034,accent,true)
    return
  }
  m.box(x,y+.002,-.35,.199,.004,.261,coal)
  const offset=bmw||mini||d.id==='continental'?-.031:0
  if(lever.has(id)){
    handle(m,x+offset,y+.004,-.355,accent,false,mini)
    telltales(m,x+offset-.055,y+.005,-.386,accent)
  }else if(dialShift.has(id)){
    rotary(m,x-.024,y+.004,-.364,.044,.027,'#444d54',silver,32)
    rotary(m,x+.044,y+.004,-.275,.025,.015)
    telltales(m,x-.083,y+.005,-.393,accent)
  }else{
    handle(m,x-.025,y+.004,-.347,accent,true,false)
    telltales(m,x-.075,y+.005,-.375,accent)
  }
  if(bmw||mini||form==='heritage'){
    const color=bmw&&id!=='x5'?'#b42727':'#44494a'
    rotary(m,x+.050,y+.004,-.312,.037,.025,key)
    rotary(m,x+.050,y+.004,-.423,.018,.011,color,silver,16)
    keypad(m,x+.051,y+.004,-.374,3,.028,accent)
    strip(m,x+.05,y+.016,-.423,.017,.0026,silver,50)
  }else keypad(m,x+.078,y+.004,-.347,4,.038,accent,true)
  keypad(m,x-.035,y+.004,-.251,3,.035,accent)
}
