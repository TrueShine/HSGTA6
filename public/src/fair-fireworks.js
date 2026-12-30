import {rng,smooth,TAU} from './math.js'

// The northern field frames the midway. A western satellite frames the coaster.
// The final three shells overlap,
// followed by a quiet interval before the next fairground cycle.
const period=36
const cues=[
  {at:0,x:972,z:1307,kind:'gold',height:57},
  {at:5.7,x:1046,z:1230,kind:'peony',height:55},
  {at:11.6,x:947,z:1301,kind:'willow',height:68},
  {at:17.25,x:669,z:1441,kind:'gold',height:51},
  {at:22.2,x:934,z:1314,kind:'peony',height:53},
  {at:22.85,x:1023,z:1304,kind:'gold',height:59},
  {at:23.22,x:978,z:1287,kind:'willow',height:77}
]
const gold=[0xffc65f,0xffda88,0xffae49,0xffe9a1]
const peony=[0xff4d89,0xf67c96,0x84ccff,0x89ffda]
const willow=[0xffdc8a,0xffbb64,0xe99949,0xffeea6]
const buffers=new WeakMap()
const ascent=1.65,capacity=3*96*10*6

// A listener must cross the expanding sound front. Don't play a backlog
// of distant bursts when returning from a pause or adopting a room clock.
export function fireworkAt(prev,time,listener,light){
  if(!listener||!light||!(time-prev>0&&time-prev<.25))return 0
  const level=Math.max(light.night,.87*light.amber)
  if(level<.34||Math.hypot(listener.x-984,listener.z-1310)>550)return 0
  let gain=0
  for(const cue of cues){
    const d=Math.hypot(cue.x+3.2-listener.x,cue.z-1.6-listener.z,cue.height)
    const heard=cue.at+ascent+d/343
    if(Math.floor((prev-heard)/period)<Math.floor((time-heard)/period)){
      gain=Math.max(gain,smooth(.34,.76,level)*(1-smooth(370,540,d))*110/(65+d))
    }
  }
  return gain
}

function strands(cue,id){
  const random=rng(27371+id*227),weeping=cue.kind==='willow',colored=cue.kind==='peony'
  const count=weeping?68:colored?84:90,colors=weeping?willow:colored?peony:gold
  const phase=random()*TAU,gravity=weeping?4.8:6.6,particles=[]
  for(let i=0;i<count;i++){
    // Separate a peony heart from the outer spherical corolla. The golden
    // angle distributes individual streamers evenly without rings of latitude.
    const heart=colored&&i>=60,index=heart?i-60:i,total=colored?(heart?24:60):count
    const lat=weeping?-.16+1.13*(index+.5)/total:1-2*(index+.5)/total
    const angle=phase+index*2.399963+(.5-random())*.095
    const radial=Math.sqrt(1-lat*lat),speed=(heart?13:weeping?18:colored?24.5:21)*(.87+.26*random())
    const shade=colored?(heart?2+(i%2):(Math.cos(angle+.42)>.05?0:1)):i%4
    particles.push({vx:Math.cos(angle)*radial*speed,vy:lat*speed,vz:Math.sin(angle)*radial*speed,
      life:(weeping?4.18:colored?2.15:2.73)*(.82+.27*random()),drag:weeping?.57:.43,gravity,
      thickness:(weeping?.128:colored?.245:.17)*(.84+.45*random()),trail:(weeping?1.56:colored?.57:.83)*(.72+.49*random()),
      phase:random()*TAU,color:colors[shade]})
  }
  return particles
}

function storage(actors){
  let state=buffers.get(actors.r)
  if(state)return state
  const data=new ArrayBuffer(capacity*24),bytes=new Uint8Array(data),gl=actors.r.gl
  const mesh=actors.r.upload({count:0,data:bytes.subarray(0,0)})
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vbo)
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW)
  state={mesh,bytes,coords:new Float32Array(data),packed:new Uint32Array(data),count:0,
    sites:cues.map((cue,i)=>({...cue,floor:actors.w.height(cue.x,cue.z),particles:strands(cue,i)})),
    a:new Float64Array(3),b:new Float64Array(3)}
  buffers.set(actors.r,state)
  return state
}

function tint(c,k,heat=0){
  const base=255*heat*k,gain=k*(1-heat)
  return Math.round((c>>16)*gain+base)<<16|Math.round(((c>>8)&255)*gain+base)<<8|Math.round((c&255)*gain+base)
}

function vertex(s,p,wx,wy,wz,scale,color){
  const i=s.count++*6
  s.coords[i]=p[0]+wx*scale;s.coords[i+1]=p[1]+wy*scale;s.coords[i+2]=p[2]+wz*scale
  // An upward normal and the existing steady emissive material feed the lens bloom.
  s.packed[i+3]=0x03007f00;s.packed[i+4]=color
}

// A tapered ribbon with independent ember colour at each end. Its centreline
// is the same in every client. Only its thin visible face turns to the viewer.
function ribbon(s,a,b,ra,rb,ca,cb){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
  let wx=dy*s.nz-dz*s.ny,wy=dz*s.nx-dx*s.nz,wz=dx*s.ny-dy*s.nx
  let norm=Math.hypot(wx,wy,wz)
  if(norm<.0001){wx=s.nz;wy=0;wz=-s.nx;norm=Math.hypot(wx,wz)||1}
  wx/=norm;wy/=norm;wz/=norm
  vertex(s,a,wx,wy,wz,-ra,ca);vertex(s,a,wx,wy,wz,ra,ca);vertex(s,b,wx,wy,wz,rb,cb)
  vertex(s,a,wx,wy,wz,-ra,ca);vertex(s,b,wx,wy,wz,rb,cb);vertex(s,b,wx,wy,wz,-rb,cb)
}

function rocket(p,s,t){
  const k=t/ascent
  p[0]=s.x+3.2*k*k;p[2]=s.z-1.6*k
  p[1]=s.floor+2.4+s.height*(1.43*k-.43*k*k)
}
function launch(s,site,t,light){
  let a=s.a,b=s.b
  rocket(a,site,Math.max(0,t-.24))
  for(let i=1;i<=6;i++){
    const k=i/6
    rocket(b,site,Math.max(0,t-.24*(1-k)))
    ribbon(s,a,b,.20*(1-k)+.075,.20*k+.035,tint(0xff964c,light*(.28+.65*k)),tint(0xfff3b0,light*k))
    const tmp=a;a=b;b=tmp
  }
}

function spark(p,s,star,t){
  // Linear air resistance slows horizontal travel. Gravity acts for the
  // full flight, bending long willow streamers into hanging branches.
  const travel=-Math.expm1(-star.drag*t)/star.drag
  p[0]=s.x+3.2+star.vx*travel+.6*t*t
  p[1]=s.floor+2.4+s.height+star.vy*travel-star.gravity*(t-travel)/star.drag
  p[2]=s.z-1.6+star.vz*travel+.13*t*t
}

function bloom(s,site,t,light,quality){
  const willow=site.kind==='willow',segments=quality?(willow?8:5):(willow?4:3)
  // A compact ignition pearl fills the instant between the lifting comet and
  // the expanding petals. Keep its glow local instead of flashing the sky.
  if(t<.31){
    const f=1-t/.31,core=tint(0xffdead,light*f,.64),rim=tint(0xffb356,light*f*.74)
    rocket(s.a,site,ascent)
    for(let j=0;j<6;j++){
      const a=j*TAU/6+.22,r=(.65+t*6)*(j%2?.7:1)
      s.b[0]=s.a[0]+Math.cos(a)*r;s.b[1]=s.a[1]+Math.sin(a)*r;s.b[2]=s.a[2]+.29*r*Math.cos(2*a)
      ribbon(s,s.a,s.b,.24*f,.02,core,rim)
    }
  }
  for(let i=0;i<site.particles.length;i+=quality?1:2){
    const star=site.particles[i]
    if(t>=star.life)continue
    const fade=1-smooth(star.life*.62,star.life,t)
    const warm=light*fade*(.94+.06*Math.sin(star.phase+t*5)),width=star.thickness*(.5+.5*fade)*(quality?1:1.18)
    const tail=Math.min(t,star.trail),start=t-tail
    if(tail<.004)continue
    let a=s.a,b=s.b,prevColor=tint(star.color,warm*.20),prevWidth=width*.35
    spark(a,site,star,start)
    for(let j=1;j<=segments;j++){
      const k=j/segments
      spark(b,site,star,start+tail*k)
      const color=tint(star.color,warm*(.20+.80*k),k*k*(willow?.28:.49))
      const radius=width*(.35+.87*k)
      ribbon(s,a,b,prevWidth,radius,prevColor,color)
      prevColor=color;prevWidth=radius
      const tmp=a;a=b;b=tmp
    }
    // Bright bead at the leading edge, with a warmer afterglow on the strand.
    b[0]=a[0];b[2]=a[2];b[1]=a[1]+width*2.8
    ribbon(s,a,b,width*1.38,width*.18,prevColor,tint(star.color,warm,.71))
  }
}

export function drawFireworks(actors,player,fairTime,light,quality=1){
  const level=Math.max(light.night,.87*light.amber)
  if(level<.34||!Number.isFinite(fairTime))return 0
  const d=Math.hypot(player.x-984,player.z-1310),range=quality?520:375
  if(d>=range)return 0
  const ms=period*1000,phase=((Math.round(fairTime*1000)%ms+ms)%ms)/1000
  const strength=smooth(.34,.76,level)*(1-.48*(light.rain||0))*(1-smooth(range-95,range,d))
  if(strength<.055)return 0
  let s
  for(let i=0;i<cues.length;i++){
    const age=phase-cues[i].at
    if(age<0||age>ascent+(cues[i].kind==='willow'?4.6:3))continue
    if(!s){s=storage(actors);s.count=0}
    const site=s.sites[i],dx=player.x-site.x,dy=(player.y??site.floor)-site.floor-site.height,dz=player.z-site.z
    const n=Math.hypot(dx,dy,dz)||1
    s.nx=dx/n;s.ny=dy/n;s.nz=dz/n
    if(age<ascent)launch(s,site,age,strength)
    else bloom(s,site,age-ascent,strength,quality)
  }
  if(!s?.count)return 0
  const gl=actors.r.gl
  gl.bindBuffer(gl.ARRAY_BUFFER,s.mesh.vbo)
  gl.bufferSubData(gl.ARRAY_BUFFER,0,s.bytes,0,s.count*24)
  s.mesh.count=s.count
  actors.r.push(s.mesh,undefined,false)
  return s.count/3
}
