import {specs} from './actors.js'
import {clamp,mix,smooth,wrap} from './math.js'
import {offPavement} from './terrain.js'

// Each wheel sample leaves an expanding cloud and a few heavier grains.
// Keep both in world space so steering never swings the old trail around.
const capacity=96,life=1.05
const vertexSource=`#version 300 es
uniform mat4 uMatrix;
uniform vec4 uOrigin[${capacity}],uFlow[${capacity}];
uniform vec3 uRight,uUp;
uniform float uTime;
uniform int uParts;
out mediump vec2 uv;
out mediump vec3 tint;
out mediump float opacity,seed,height;
flat out int grit;
const vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(-1,1),
  vec2(-1,1),vec2(1,-1),vec2(1,1));
void main(){
  int quad=gl_VertexID/6,i=quad/uParts;
  grit=quad%uParts;
  vec4 origin=uOrigin[i],flow=uFlow[i];
  float t=max(0.,uTime-origin.w),power=flow.z;
  seed=fract(float(i+1)*.618034+origin.w*.21+float(grit)*.382);
  uv=corners[gl_VertexID%6];
  vec3 pos=origin.xyz;
  vec2 size;
  if(grit==0){
    float age=t/flow.w;
    float roll=1.-exp(-11.*t);
    pos.xz+=flow.xy*roll*.82;
    pos.y+=.12+roll*(.16+.27*seed)+age*(.22+.38*power);
    float radius=(.36+roll*(.42+.64*power)+age*.54)*(.84+.32*seed);
    size=vec2(radius,radius*(.74+seed*.18));
    tint=mix(vec3(.53,.32,.15),vec3(.99,.86,.66),.27+.43*seed+.34*age+.3*uv.y);
    opacity=power*(.72-.45*roll)*(1.-smoothstep(.24,1.,age));
    seed+=age*.17;
  }else{
    // A short ballistic arc, separate from the fine airborne dust.
    float speed=1.1+power*2.4+2.6*fract(seed*7.17);
    pos.xz+=(flow.xy*(4.+6.*seed)+vec2(fract(seed*3.4),fract(seed*8.3))*8.-4.)*t;
    pos.y+=t*(speed-4.905*t);
    size=vec2(.009+.016*seed,.007+.013*seed);
    tint=mix(vec3(.27,.16,.075),vec3(.68,.48,.28),seed);
    opacity=power*(1.-smoothstep(.15,.36,t));
  }
  pos+=uv.x*uRight*size.x+uv.y*uUp*size.y;
  height=pos.y-origin.y;
  gl_Position=uMatrix*vec4(pos,1.);
  opacity*=smoothstep(.35,1.8,gl_Position.w);
  if(opacity<.003)gl_Position=vec4(2.,2.,2.,1.);
}`
const fragmentSource=`#version 300 es
precision mediump float;
in vec2 uv;
in vec3 tint;
in float opacity,seed,height;
flat in highp int grit;
uniform sampler2D uGrain;
uniform float uNight,uAmber,uRain;
out vec4 color;
void main(){
  float alpha=opacity;
  vec3 soil=tint;
  if(grit==0){
    vec2 p=uv+vec2(seed,seed*.6)*28.;
    vec2 swirl=texture(uGrain,p*.015).rg-.5;
    float powder=texture(uGrain,p*.052).g-.5;
    vec2 edge=uv+swirl*.32;
    float falloff=1.-smoothstep(.025,1.,dot(edge,edge));
    alpha*=smoothstep(-.045,.19,height)*falloff*falloff;
    alpha*=(.93+swirl.y*.72+powder*.54)*(1.-.9*uRain);
    soil+=swirl.y*.1+powder*.075;
  }else alpha*=1.-smoothstep(.42,1.,dot(uv,uv));
  soil*=mix(vec3(1.),vec3(1.04,.81,.67),uAmber);
  soil*=mix(vec3(1.),vec3(.38,.44,.59),uNight)*(1.-.35*uRain);
  color=vec4(soil,alpha);
}`

export class TyreDust {
  constructor(gl,program){
    this.gl=gl;this.program=program
    this.origin=new Float32Array(capacity*4)
    this.flow=new Float32Array(capacity*4)
    this.count=0;this.next=0;this.expires=-Infinity
    this.last=null;this.shader=null
  }
  update(w,p,time,warp=false){
    if(warp||time>=this.expires)this.count=this.next=0
    const speed=Math.abs(p.speed)
    if(warp||p.walking||p.flight||p.demo||speed<=1.8||p.lift>.1){this.last=null;return}
    const last=this.last,dt=last?time-last.time:0
    if(!last||last.type!==p.type||dt>.24||Math.hypot(p.x-last.x,p.z-last.z)>12){
      this.last={x:p.x,z:p.z,heading:p.heading,time,type:p.type}
      return
    }
    // Interpolate between frames at high speed, including on slower phones.
    const interval=Math.max(.0095,.4/speed),steps=Math.floor(dt/interval)
    if(!steps)return
    const power=smooth(1.8,6,speed)*Math.min(1,.31+.68*smooth(4,32,speed)+.35*p.skid)
    const spec=specs[p.type],half=(spec.rearTrack||spec.track)*.5
    const turn=wrap(p.heading-last.heading),lifetime=Math.min(life,interval*capacity*.5)
    for(let step=1;step<=steps;step++){
      const f=step*interval/dt,angle=last.heading+turn*f,c=Math.cos(angle),s=Math.sin(angle)
      const x=mix(last.x,p.x,f)-s*spec.axleRear,z=mix(last.z,p.z,f)+c*spec.axleRear
      const born=last.time+step*interval
      for(let side=-1;side<=1;side+=2){
        const px=x+side*c*half,pz=z+side*s*half
        if(!offPavement(w,{x:px,z:pz,lift:0}))continue
        const i=this.next*4,seed=((this.next+1)*.618034+born*.21)%1
        const outward=side*(.18+seed*.57+power*.48)-clamp(p.lateral*.06,-.74,.74)
        const back=Math.sign(p.speed)*(.48+power*.72+seed*.33)
        this.origin[i]=px;this.origin[i+1]=w.height(px,pz)+.045;this.origin[i+2]=pz
        this.origin[i+3]=born
        this.flow[i]=c*outward-s*back;this.flow[i+1]=s*outward+c*back
        this.flow[i+2]=power;this.flow[i+3]=lifetime
        this.expires=Math.max(this.expires,born+lifetime)
        this.next=(this.next+1)%capacity
        this.count=Math.min(capacity,this.count+1)
      }
    }
    const f=steps*interval/dt
    last.x=mix(last.x,p.x,f);last.z=mix(last.z,p.z,f)
    last.heading+=turn*f;last.time+=steps*interval
  }
  draw(matrix,view,time,light,quality){
    if(!this.count||time>=this.expires)return 0
    const gl=this.gl,parts=quality?4:1
    this.shader??=this.program(gl,vertexSource,fragmentSource)
    const {p,u}=this.shader
    gl.useProgram(p);gl.uniformMatrix4fv(u.uMatrix,false,matrix)
    gl.uniform3f(u.uRight,view[0],view[4],view[8]);gl.uniform3f(u.uUp,view[1],view[5],view[9])
    gl.uniform1i(u.uGrain,1);gl.uniform1i(u.uParts,parts)
    gl.uniform1f(u.uTime,time);gl.uniform1f(u.uNight,light.night)
    gl.uniform1f(u.uAmber,light.amber);gl.uniform1f(u.uRain,light.rain)
    gl.uniform4fv(u['uOrigin[0]'],this.origin,0,this.count*4)
    gl.uniform4fv(u['uFlow[0]'],this.flow,0,this.count*4)
    gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,this.count*parts*6)
    return this.count*parts*2
  }
}
