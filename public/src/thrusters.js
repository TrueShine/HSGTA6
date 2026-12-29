import {clamp,pose} from './math.js'

// Body-space centres and discharge directions from the Roadster mesh.
const ports=[]
for(const z of [-1.96,1.99])for(const side of [-1,1])
  ports.push([side*.68,.152,z,side*.15,-.986,Math.sign(z)*.075,.078])
for(const x of [-.73,-.515,.515,.73])
  ports.push([x,.40,Math.abs(x)>.6?2.29:2.31,.035*Math.sign(x),0,.999,.069])

const jetSlots=ports.length,wakeSlots=48,slots=jetSlots+wakeSlots
const period=1/28,wakeLife=.68
const vertexSource=`#version 300 es
uniform mat4 uMatrix;
uniform vec4 uSource[${slots}],uFlow[${slots}];
uniform vec3 uRight,uUp;
uniform float uTime;
uniform int uClouds,uStride;
out mediump vec2 uv;
out mediump float opacity,seed,endOn;
flat out int jet;
const vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(-1,1),
  vec2(-1,1),vec2(1,-1),vec2(1,1));
void main(){
  int quad=gl_VertexID/6;
  jet=quad<uClouds?0:1;
  int i=jet==0?${jetSlots}+quad*uStride:quad-uClouds;
  vec4 src=uSource[i],flow=uFlow[i];
  uv=corners[gl_VertexID%6];
  vec3 pos=src.xyz;
  seed=fract(float(i+1)*.618034);
  endOn=0.;
  if(jet==1){
    float axial=uv.y*.5+.5;
    vec2 projectedAxis=vec2(dot(flow.xyz,uRight),dot(flow.xyz,uUp));
    float projected=length(projectedAxis);
    vec2 axis=projected>.001?projectedAxis/projected:vec2(0.,1.);
    vec3 side=uRight*axis.y-uUp*axis.x;
    float radius=flow.w+axial*(.11+.18*src.w);
    endOn=1.-smoothstep(.02,.32,projected/max(.001,length(flow.xyz)));
    pos+=axial*flow.xyz+side*uv.x*radius+(uRight*axis.x+uUp*axis.y)*uv.y*radius*endOn;
    opacity=.40+.54*src.w;
    seed=fract(seed+uTime*.87);
  }else{
    bool wash=flow.w<0.;
    float age=max(0.,uTime-src.w);
    float t=clamp(age/(wash?${wakeLife}:.39),0.,1.);
    pos+=flow.xyz*((1.-exp(-age*5.))*.2);
    pos.y+=t*t*(wash?.26:.16);
    float r=(wash?.24+.92*t:.12+.49*t)*(.78+.36*seed);
    pos+=r*(uRight*uv.x+uUp*uv.y*(wash?.51:.86));
    opacity=abs(flow.w)*(wash?.55:.38)*(1.-smoothstep(.06,1.,t));
    seed=fract(seed+src.w*.29);
  }
  gl_Position=uMatrix*vec4(pos,1.);
  opacity*=smoothstep(.30,1.6,gl_Position.w);
}`

const fragmentSource=`#version 300 es
precision mediump float;
in vec2 uv;
in float opacity,seed,endOn;
flat in highp int jet;
uniform sampler2D uGrain;
uniform float uNight,uAmber;
out vec4 color;
void main(){
  vec2 p=uv+seed*19.;
  float noise=texture(uGrain,p*.021).g-.5;
  float wisps=texture(uGrain,p*.074).g-.5;
  float mask;
  if(jet==1){
    float axial=uv.y*.5+.5;
    float radius=abs(uv.x+noise*.28*axial);
    float spine=(1.-smoothstep(.05,.59,radius))*(1.-axial);
    mask=(.43+.57*spine)*(1.-smoothstep(.22,1.,radius))*
      (1.-smoothstep(.12,1.,axial))*(.98+noise*.37+wisps*.18);
    mask=mix(mask,(1.-smoothstep(.03,1.,dot(uv,uv)))*.63,endOn);
  }else{
    vec2 edge=uv+vec2(noise,wisps)*.23;
    float coverage=1.-smoothstep(.01,1.,dot(edge,edge));
    mask=coverage*coverage*(.96+noise*.72+wisps*.29);
  }
  vec3 vapour=mix(vec3(.94,.97,.99),vec3(.53,.62,.73),uNight);
  vapour*=mix(vec3(1.),vec3(1.,.89,.76),uAmber*.65);
  color=vec4(vapour,mask*opacity);
}`

export class Thrusters {
  constructor(gl,program){
    this.gl=gl;this.program=program;this.shader=null
    this.source=new Float32Array(slots*4)
    this.flow=new Float32Array(slots*4)
    this.reset()
  }
  reset(){
    this.jets=0;this.count=0;this.next=0;this.sequence=0
    this.expires=-Infinity;this.sample=-Infinity;this.wasFlying=false
  }
  puff(x,y,z,vx,vy,vz,power,time){
    const i=(jetSlots+this.next)*4
    this.source[i]=x;this.source[i+1]=y;this.source[i+2]=z;this.source[i+3]=time
    this.flow[i]=vx;this.flow[i+1]=vy;this.flow[i+2]=vz;this.flow[i+3]=power
    this.next=(this.next+1)%wakeSlots
    this.count=Math.min(wakeSlots,this.count+1)
    this.expires=Math.max(this.expires,time+(power<0?wakeLife:.39))
  }
  update(p,model,time,warp=false){
    const flight=p.flight
    if(warp||p.type!=='roadster'||flight?.mode==='park'||p.walking||flight?.mode==='ramp'||flight?.mode==='loop'){this.reset();return}
    if(time>=this.expires)this.count=this.next=0
    const landing=this.wasFlying&&!flight
    this.wasFlying=!!flight
    const lift=flight?clamp(flight.thrust,0,1):0
    const aft=p.boosting?1:flight?clamp(p.throttle,0,1)*.60:0
    this.jets=0
    if(!landing&&Math.max(lift,aft)<.04){this.sample=-Infinity;return}
    if(!model){
      const pivot=flight?.56:0
      model=pose(p.x,p.y+pivot,p.z,p.heading,p.pitch||0,p.roll||0)
      model[12]-=model[4]*pivot;model[13]-=model[5]*pivot;model[14]-=model[6]*pivot
    }
    const m=model,floor=p.y-(flight?.height||0)
    const emit=time-this.sample>=period-.000001
    // The short dense stream follows the nozzle through a roll. Alternating
    // outlets shed individual clouds, which then drift in world space.
    for(let n=0;n<ports.length;n++){
      const belly=n<4,power=belly?lift:aft
      if(power<.04&&!(landing&&belly))continue
      const [x,y,z,dx,dy,dz,radius]=ports[n]
      const ox=m[12]+m[0]*x+m[4]*y+m[8]*z,oy=m[13]+m[1]*x+m[5]*y+m[9]*z
      const oz=m[14]+m[2]*x+m[6]*y+m[10]*z
      const vx=m[0]*dx+m[4]*dy+m[8]*dz,vy=m[1]*dx+m[5]*dy+m[9]*dz,vz=m[2]*dx+m[6]*dy+m[10]*dz
      const floorDistance=vy<-.1?Math.max(0,(floor-oy)/vy):Infinity
      const length=Math.min(floorDistance,(belly?1.75:2.4)*(.25+.75*power))
      if(power>=.04&&length>.01){
        const i=this.jets++*4
        this.source[i]=ox;this.source[i+1]=oy;this.source[i+2]=oz;this.source[i+3]=power
        this.flow[i]=vx*length;this.flow[i+1]=vy*length;this.flow[i+2]=vz*length;this.flow[i+3]=radius
      }
      if(!landing&&(!emit||n%4!==this.sequence%4))continue
      if(belly&&floorDistance<2.1){
        const spread=landing?7:4.8
        this.puff(ox+vx*floorDistance,floor+.12,oz+vz*floorDistance,
          (ox-m[12])*spread,1.4,(oz-m[14])*spread*.45,-(landing?.90:power),time)
      }else if(power>=.04){
        const wakeSpeed=belly?5:10
        this.puff(ox+vx*length,oy+vy*length,oz+vz*length,
          vx*wakeSpeed-m[8]*p.speed*.18,vy*wakeSpeed,vz*wakeSpeed-m[10]*p.speed*.18,power,time)
      }
    }
    if(emit){this.sample=time;this.sequence++}
  }
  draw(matrix,view,time,light,quality){
    const stride=quality?1:2,clouds=time<this.expires?Math.ceil(this.count/stride):0
    const quads=clouds+this.jets
    if(!quads)return 0
    const gl=this.gl
    this.shader??=this.program(gl,vertexSource,fragmentSource)
    const {p,u}=this.shader
    gl.useProgram(p);gl.uniformMatrix4fv(u.uMatrix,false,matrix)
    gl.uniform3f(u.uRight,view[0],view[4],view[8]);gl.uniform3f(u.uUp,view[1],view[5],view[9])
    gl.uniform1i(u.uClouds,clouds);gl.uniform1i(u.uStride,stride);gl.uniform1i(u.uGrain,1)
    gl.uniform1f(u.uTime,time);gl.uniform1f(u.uNight,light.night);gl.uniform1f(u.uAmber,light.amber)
    const floats=(clouds?jetSlots+this.count:this.jets)*4
    gl.uniform4fv(u['uSource[0]'],this.source,0,floats)
    gl.uniform4fv(u['uFlow[0]'],this.flow,0,floats)
    gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,quads*6)
    return quads*2
  }
}
