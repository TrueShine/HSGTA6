// The shower occupies a camera-sized window on an infinite, wind-sheared
// lattice. Turning the camera does not turn the rain or move a splash.
import {clamp} from './math.js'
import {isAircraft} from './fleet.js'
import {specs} from './actors.js'

const cellWidth=5,maxGrid=11,cellCount=maxGrid*maxGrid,wakeCount=32,wakeLife=.56
const vertexSource=`#version 300 es
precision highp float;
precision highp int;
uniform mat4 uMatrix;
uniform vec3 uEye,uRight,uUp,uDriver;
uniform vec4 uCar;
uniform vec4 uSites[${cellCount}],uWake[${wakeCount}],uFlow[${wakeCount}];
uniform vec2 uGroundBase;
uniform int uSide,uDensity,uImpactParts;
uniform float uTime,uRain,uNight,uRoof;
out mediump vec2 uv;
out mediump float alpha,noiseSeed,age;
flat out highp int kind;
const float cell=${cellWidth}.;
const vec2 wind=vec2(-.146,.063);
const vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(-1,1),
  vec2(-1,1),vec2(1,-1),vec2(1,1));
vec3 hash3(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yxx)*p.zyx);
}
vec2 slope(float code){
  return (vec2(mod(code,256.),mod(floor(code/256.),256.))-128.)/90.;
}
void main(){
  uv=corners[gl_VertexID%6];age=0.;alpha=0.;noiseSeed=0.;
  int index=gl_VertexID/6,n=uSide*uSide,streaks=n*uDensity,impacts=n*uImpactParts;
  kind=index<streaks?0:index<streaks+impacts?1:3;
  vec3 pos=vec3(0.);
  if(kind==0){
    int column=index/uDensity,lane=index%uDensity;
    bool heavy=lane%4==0;
    vec3 windNoise=hash3(vec3(float(lane),11.17,13.66));
    vec2 slant=wind*(heavy?.85:1.28)+vec2(windNoise.x-.5,windNoise.y-.5)*.058;
    vec2 tile=floor((uEye.xz-slant*uEye.y)/cell)+
      vec2(column%uSide-uSide/2,column/uSide-uSide/2);
    vec3 seed=hash3(vec3(tile,float(index%uDensity)+.41));
    vec3 extra=hash3(seed*137.71);
    float span=12.5+float(uSide)*.82;
    float phase=fract((seed.y*span-uTime*(9.+6.8*extra.y)-uEye.y)/span+.44);
    float altitude=uEye.y+(phase-.44)*span;
    pos=vec3((tile.x+seed.x)*cell+altitude*slant.x,altitude,(tile.y+seed.z)*cell+altitude*slant.y);
    float gust=sin(uTime*.95+pos.x*.31+pos.z*.12);
    pos.x+=gust*(heavy?.045:.104);
    ivec2 grid=ivec2(floor(pos.xz/cell)-uGroundBase);
    bool within=all(greaterThanEqual(grid,ivec2(0)))&&all(lessThan(grid,ivec2(uSide)));
    int site=clamp(grid.x+grid.y*uSide,0,n-1);
    vec4 surface=uSites[site];
    float ground=surface.y+dot(pos.xz-surface.xz,slope(surface.w));
    float dist=length(pos-uEye);
    float radius=float(uSide)*cell*.5;
    float envelope=(1.-smoothstep(radius*.60,radius*.94,length(pos.xz-uEye.xz)))*
      smoothstep(.01,.10,phase)*(1.-smoothstep(.88,.99,phase));
    vec3 axis=vec3(slant.x-gust*.018,1.,slant.y);
    vec2 projected=vec2(dot(axis,uRight),dot(axis,uUp));
    vec3 side=(uRight*projected.y-uUp*projected.x)/max(.001,length(projected));
    float lengthM=(heavy?.19+.29*extra.x:.072+.14*extra.x)*(.84+uRain*.22);
    float widthM=(heavy?.015+.010*extra.y:.006+.004*extra.y)+dist*(heavy?.00067:.00048);
    // Near-lens drops pass through a shorter part of the focal volume.
    // Limit their apparent length so they do not cover the road ahead.
    float focus=smoothstep(2.3,8.2,dist);
    pos+=axis*uv.y*lengthM*mix(.39,1.,focus)+side*uv.x*widthM*mix(.68,1.,focus);
    alpha=uRain*(heavy?.44+.32*extra.z:.25+.21*extra.z)*envelope*smoothstep(.95,3.05,dist)*
      smoothstep(ground+.012,ground+.14,pos.y)*float(within);
    // Keep the cabin and its windscreen clear, including long-wheelbase buses.
    vec2 d=pos.xz-uDriver.xz;
    vec2 local=vec2(dot(d,vec2(uCar.y,uCar.x)),dot(d,vec2(uCar.x,-uCar.y)));
    if(uCar.z>0.&&abs(local.x)<uCar.z&&abs(local.y)<uCar.w&&
       pos.y>=uDriver.y-.06&&pos.y<uDriver.y+uRoof)alpha=0.;
    float along=local.y;
    float beam=(1.-smoothstep(.68,1.,abs(local.x)/max(.1,1.3+along*.19)))*
      smoothstep(1.4,5.,along)*(1.-smoothstep(15.,27.,along))*
      (1.-smoothstep(1.2,2.8,abs(pos.y-uDriver.y-.55)))*step(.1,uCar.z);
    alpha=min(.91,alpha*(.88+beam*(.42+uNight*1.04)));
    noiseSeed=min(1.,extra.y*.83+beam*.41);
  }else if(kind==1){
    int k=index-streaks,i=k/uImpactParts,part=k%uImpactParts;
    vec4 surface=uSites[i];
    vec3 seed=hash3(vec3(floor(surface.xz/cell),7.+float(part/2)*93.17));
    float beats=uTime*(1.32+seed.y*1.39)+seed.z;
    age=fract(beats);
    vec3 jitter=hash3(vec3(seed.xy*87.,mod(floor(beats),1024.)));
    float roof=step(131072.,surface.w);
    vec2 delta=(jitter.xz-.5)*mix(1.67,.16,roof);
    vec2 grade=slope(surface.w);
    pos=surface.xyz+vec3(delta.x,dot(delta,grade)+.033,delta.y);
    float farFade=1.-smoothstep(float(uSide)*cell*.30,float(uSide)*cell*.5,length(pos-uEye));
    noiseSeed=jitter.y;
    float wetSurface=step(65536.,mod(surface.w,131072.));
    farFade*=1.-roof*step(uEye.y+.12,surface.y);
    if(part%2==0){
      float r=(.028+.125*sqrt(age))*(.75+jitter.y*.60);
      pos+=vec3(uv.x*r,dot(uv*r,grade),uv.y*r);
      alpha=(1.-smoothstep(.13,.84,age))*smoothstep(.005,.07,age)*uRain*farFade*.62*wetSurface;
    }else{
      kind=2;
      float a=6.28318*fract(seed.z+float(part)*.618+jitter.x);
      float t=age/.43;
      vec2 radial=vec2(cos(a),sin(a))*(.048+.14*t);
      pos+=vec3(radial.x,.018+max(0.,t*(1.-t))*(.27+jitter.y*.22),radial.y);
      pos+=uv.x*uRight*(.012+.003*jitter.y)+uv.y*uUp*(.016+.016*(1.-min(t,1.)));
      alpha=uRain*farFade*mix(.15,.58,wetSurface)*(1.-smoothstep(.32,1.,t))*smoothstep(0.,.05,age);
    }
  }else{
    int i=index-streaks-impacts;
    vec4 src=uWake[i],flow=uFlow[i];
    float t=max(0.,uTime-src.w);
    age=clamp(t/${wakeLife},0.,1.);
    noiseSeed=fract(float(i)*.618+src.w*.213);
    pos=src.xyz+flow.xyz*(1.-exp(-4.*t))*.25;
    pos.y+=.015+(.12+flow.w*.28)*sin(age*2.20);
    float r=(.12+.54*age)*(.79+.31*noiseSeed+flow.w*.56);
    pos+=uRight*uv.x*r+uUp*uv.y*r*(.63+.18*age);
    alpha=uRain*flow.w*(.55+.15*noiseSeed)*(1.-smoothstep(.09,1.,age));
  }
  gl_Position=uMatrix*vec4(pos,1.);
  alpha*=smoothstep(.45,1.45,gl_Position.w);
  if(alpha<.002)gl_Position=vec4(2.,2.,2.,1.);
}`
const fragmentSource=`#version 300 es
precision mediump float;
in vec2 uv;
in float alpha,noiseSeed,age;
flat in highp int kind;
uniform highp float uNight;
uniform float uAmber;
uniform sampler2D uGrain;
out vec4 color;
void main(){
  float mask;
  vec3 tint;
  if(kind==0){
    float width=.89-.25*abs(uv.y);
    mask=(1.-smoothstep(.20,width,abs(uv.x)))*(1.-smoothstep(.44,1.,abs(uv.y)));
    tint=mix(vec3(.72,.83,.88),vec3(.91,.95,.97),noiseSeed);
  }else if(kind==1){
    float d=length(uv),aa=clamp(fwidth(d),.035,.26);
    float trail=1.-smoothstep(.075,.095+aa,abs(d-.76));
    mask=trail*(.65+.35*uv.y);
    tint=vec3(.78,.91,.93);
  }else if(kind==2){
    mask=1.-smoothstep(.20,1.,dot(uv,uv));tint=vec3(.95,.98,1.);
  }else{
    vec2 offset=uv+noiseSeed*21.;
    vec2 swirl=texture(uGrain,offset*.024+age*.016).rg-.5;
    vec2 edge=uv+swirl*.38;
    float volume=1.-smoothstep(.01,1.,dot(edge,edge));
    mask=volume*volume*(.78+.54*texture(uGrain,offset*.066).g);
    tint=mix(vec3(.56,.68,.72),vec3(.83,.91,.92),.5+.44*uv.y);
  }
  tint*=mix(vec3(1.),vec3(.61,.74,.88),uNight)*mix(vec3(1.),vec3(1.,.92,.81),uAmber*.64);
  color=vec4(tint,alpha*mask);
}`

function surface(w,x,z){
  let y=w.height(x,z)
  if(w.viaducts)y+=w.viaducts.nearestDeck(x,z,0,null,-1)?.lift||0
  const roof=w.hitBuilding?.(x,z)
  return roof?Math.max(y,roof.y+roof.height):y
}
function hardSurface(w,x,z,y){
  if(y>w.height(x,z)+.20||w.wet?.(x,z)||w.isPracticePavement?.(x,z))return true
  const road=w.nearest?.(x,z,20)
  return !!road&&road.s.kind>0&&road.d<road.s.width*.5+.68
}
const packSlope=v=>clamp(Math.round(128+v*90),0,255)
function randomCell(x,z){
  let bits=Math.imul(x+1711,0x7feb352d)^Math.imul(z-1999,0x846ca68b)
  bits=Math.imul(bits^(bits>>>15),0x7feb352d)
  return (bits^(bits>>>16))>>>0
}

export class Rainfall{
  constructor(gl,program){
    this.gl=gl;this.program=program;this.shader=null;this.world=null
    this.sites=new Float32Array(cellCount*4)
    this.cache=new Float32Array(cellCount*4);this.keys=new Float64Array(cellCount).fill(NaN)
    this.source=new Float32Array(wakeCount*4);this.flow=new Float32Array(wakeCount*4)
    this.siteWorld=null;this.side=0;this.baseX=0;this.baseZ=0
    this.count=0;this.next=0;this.expires=-Infinity;this.lastTime=-Infinity
    this.lastX=0;this.lastY=0;this.lastZ=0;this.lastYaw=0;this.lastType=''
  }
  // Sample only new rows/columns as the camera crosses a lattice boundary.
  // Stable splash locations follow local grade or the top of a viaduct/roof.
  updateSites(w,eye,side){
    const half=side>>1,baseX=Math.floor(eye[0]/cellWidth)-half,baseZ=Math.floor(eye[2]/cellWidth)-half
    if(this.siteWorld!==w){this.keys.fill(NaN);this.side=0;this.siteWorld=w}
    if(side===this.side&&baseX===this.baseX&&baseZ===this.baseZ)return false
    this.side=side;this.baseX=baseX;this.baseZ=baseZ
    let target=0
    for(let z=baseZ;z<baseZ+side;z++)for(let x=baseX;x<baseX+side;x++){
      const index=((x%maxGrid+maxGrid)%maxGrid)+((z%maxGrid+maxGrid)%maxGrid)*maxGrid
      const offset=index*4,key=x*65536+z
      if(this.keys[index]!==key){
        const seed=randomCell(x,z)
        const xx=(x+.24+.52*(seed&65535)/65535)*cellWidth
        const zz=(z+.24+.52*(seed>>>16)/65535)*cellWidth
        let y=-12000,gx=0,gz=0,wet=false,roof=false
        if(w?.height){
          y=surface(w,xx,zz)
          // Do not carry a vertical kerb, building edge or bridge parapet
          // into the slope of a puddle.
          const dx=surface(w,xx+.43,zz)-y,dz=surface(w,xx,zz+.43)-y
          gx=Math.abs(dx)<.49?dx/.43:0
          gz=Math.abs(dz)<.49?dz/.43:0
          wet=hardSurface(w,xx,zz,y)
          roof=y>w.height(xx,zz)+.44
        }
        this.cache[offset]=xx;this.cache[offset+1]=y;this.cache[offset+2]=zz
        this.cache[offset+3]=packSlope(gx)+256*packSlope(gz)+(wet?65536:0)+(roof?131072:0)
        this.keys[index]=key
      }
      this.sites[target++]=this.cache[offset];this.sites[target++]=this.cache[offset+1]
      this.sites[target++]=this.cache[offset+2];this.sites[target++]=this.cache[offset+3]
    }
    return true
  }
  tyreSpray(w,p,time){
    const dt=time-this.lastTime,speed=Math.abs(p.speed||0),spec=specs[p.type]
    const moved=Math.hypot(p.x-this.lastX,p.z-this.lastZ)
    if(time>=this.expires||dt<0||moved>8+speed*Math.max(0,Math.min(.24,dt))*1.65)this.count=this.next=0
    if(!spec||speed<2.8||p.walking||p.fall||p.wreck||p.demo||p.flight||p.jump>.2||
      isAircraft(p.type)){
      this.lastTime=-Infinity;return
    }
    if(!Number.isFinite(dt)||dt<0||dt>.24||moved>8+speed*dt*1.65||this.lastType!==p.type){
      this.lastTime=time;this.lastType=p.type;this.lastYaw=p.heading
      this.lastX=p.x;this.lastY=p.y;this.lastZ=p.z;return
    }
    const interval=Math.max(.025,.70/speed),steps=Math.floor((dt+.000001)/interval)
    if(!steps)return
    const rear=spec.axleRear||1,half=(spec.rearTrack||spec.track)*.5
    const forward=Math.sign(p.speed),angle=Math.atan2(Math.sin(p.heading-this.lastYaw),Math.cos(p.heading-this.lastYaw))
    const power=clamp((speed-2.2)/20,.04,1)*(p.offroad?.64:1)
    for(let k=1;k<=steps;k++){
      const f=Math.min(1,k*interval/dt),yaw=this.lastYaw+angle*f
      const sn=Math.sin(yaw),cs=Math.cos(yaw)
      const x=this.lastX+(p.x-this.lastX)*f-sn*rear,z=this.lastZ+(p.z-this.lastZ)*f+cs*rear
      const carY=this.lastY+(p.y-this.lastY)*f,born=this.lastTime+k*interval
      for(let side=-1;side<=1;side+=2){
        const xx=x+side*cs*half,zz=z+side*sn*half
        const level=w?.height?w.height(xx,zz)+(w.viaducts?.surface(xx,zz,p.lift||0,yaw)||0):carY
        if(Math.abs(level-carY)>1.45)continue
        const i=this.next*4,variation=(this.next*.61803399)%1
        const outward=side*(.65+1.6*power+.72*variation)-clamp((p.lateral||0)*.125,-1.2,1.2)
        const back=forward*(1.25+2.1*power+1.05*variation)
        this.source[i]=xx;this.source[i+1]=level+.045;this.source[i+2]=zz;this.source[i+3]=born
        this.flow[i]=cs*outward-sn*back;this.flow[i+1]=.32+power*(.65+variation*.4)
        this.flow[i+2]=sn*outward+cs*back;this.flow[i+3]=power
        this.next=(this.next+1)%wakeCount;this.count=Math.min(this.count+1,wakeCount)
        this.expires=Math.max(this.expires,born+wakeLife)
      }
    }
    const f=Math.min(1,steps*interval/dt)
    this.lastX+=(p.x-this.lastX)*f;this.lastY+=(p.y-this.lastY)*f;this.lastZ+=(p.z-this.lastZ)*f
    this.lastYaw+=angle*f;this.lastTime+=steps*interval
  }
  draw(matrix,view,eye,player,time,light,quality,world=player.w||this.world){
    if(!(light.rain>.015)){
      this.count=this.next=0;this.lastTime=-Infinity;return 0
    }
    const tier=quality>=2?2:quality>0?1:0,side=7+tier*2,density=tier===2?32:tier===1?22:12
    const impacts=2*(tier+1),dirty=this.updateSites(world,eye,side)
    this.tyreSpray(world,player,time)
    const gl=this.gl
    this.shader??=this.program(gl,vertexSource,fragmentSource)
    const {p,u}=this.shader,rain=clamp(light.rain,0,1),spec=specs[player.type]
    gl.useProgram(p);gl.uniformMatrix4fv(u.uMatrix,false,matrix)
    gl.uniform3f(u.uRight,view[0],view[4],view[8]);gl.uniform3f(u.uUp,view[1],view[5],view[9])
    gl.uniform3f(u.uEye,eye[0],eye[1],eye[2]);gl.uniform3f(u.uDriver,player.x,player.y,player.z)
    const boxed=!player.walking&&spec&&player.type!=='bike'
    gl.uniform4f(u.uCar,Math.sin(player.heading),Math.cos(player.heading),boxed?spec.width*.52:0,boxed?spec.length*.50:0)
    gl.uniform1f(u.uRoof,boxed?(spec.height||1.68):0)
    gl.uniform2f(u.uGroundBase,this.baseX,this.baseZ);gl.uniform1i(u.uSide,side)
    gl.uniform1i(u.uDensity,density);gl.uniform1i(u.uImpactParts,impacts);gl.uniform1i(u.uGrain,1)
    gl.uniform1f(u.uTime,time);gl.uniform1f(u.uRain,rain)
    gl.uniform1f(u.uNight,light.night||0);gl.uniform1f(u.uAmber,light.amber||0)
    if(dirty)gl.uniform4fv(u['uSites[0]'],this.sites,0,side*side*4)
    if(this.count){
      gl.uniform4fv(u['uWake[0]'],this.source,0,this.count*4)
      gl.uniform4fv(u['uFlow[0]'],this.flow,0,this.count*4)
    }
    const quads=side*side*(density+impacts)+this.count
    gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,quads*6)
    return quads*2
  }
}
