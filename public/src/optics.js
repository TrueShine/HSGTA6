import {bindWindscreen,windscreenGLSL} from './windscreen.js'
import {smooth} from './math.js'
import {photoGLSL} from './photo-lens.js'

// The scene is antialiased before the lens pass. Keep the density and
// reflective-surface mask in the opaque alpha channel, leaving HUD text sharp.
const fullscreen=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`
const header=`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
uniform sampler2D uImage;
out vec4 frag;
`
const extract=header+`
uniform vec2 uPixel;
uniform sampler2D uDepth;
uniform vec3 uSun;
uniform float uNight;
vec3 source(vec2 at){
  vec4 c=texture(uImage,at);
  float hot=max(c.r,max(c.g,c.b));
  float emit=c.a<.255?c.a*4.1:0.;
  float white=smoothstep(.84,1.,hot);
  return c.rgb*min(1.,(white*(.19+.23*uNight)+emit*.94)*smoothstep(.30,.95,hot));
}
void main(){
  vec3 beams=.25*(source(uv-uPixel)+source(uv+uPixel)+source(uv+vec2(uPixel.x,-uPixel.y))+source(uv+vec2(-uPixel.x,uPixel.y)));
  float rays=0.;
  if(uSun.z>.001){
    vec2 d=uSun.xy-uv;
    float fade=1.-smoothstep(.04,.56,length(d));
    if(fade>.0){
      for(int i=0;i<13;i++){
        vec2 at=uv+d*(float(i)*.068);
        rays+=step(.999995,texture(uDepth,at).r)*(1.-float(i)*.045);
      }
      rays*=.104*fade*fade*uSun.z;
    }
  }
  frag=vec4(beams,rays);
}`

// Bilinear taps cover two adjacent texels. Widen the horizontal halation
// around point lights a little more than the vertical falloff.
const blur=header+`
uniform vec2 uStep;
void main(){
  vec4 col=texture(uImage,uv)*.171;
  col+=(texture(uImage,uv-1.43*uStep)+texture(uImage,uv+1.43*uStep))*.271;
  col+=(texture(uImage,uv-3.34*uStep)+texture(uImage,uv+3.34*uStep))*.111;
  col+=(texture(uImage,uv-5.25*uStep)+texture(uImage,uv+5.25*uStep))*.0325;
  frag=col;
}`

const develop=header+`
uniform sampler2D uDepth,uGlow,uNoise;
uniform vec2 uPixel,uSlope;
uniform vec3 uUp,uEye;
uniform vec3 uTravel;
uniform mat3 uWorld;
uniform float uNight,uRain,uAmber;
float linearZ(vec2 p){
  float d=textureLod(uDepth,p,0.).r;
  return .11/(1.-d*(1.-.11/9500.));
}
${windscreenGLSL}
${photoGLSL}
// Integrate a short, symmetric exposure along the actual direction of travel.
// Near cockpit parts, the central driving line and distant sky stay crisp.
vec3 exposure(vec3 scene,float z,float wet){
  if(uTravel.z==0.||z<2.1||z>92.)return scene;
  vec2 ndc=uv*2.-1.;
  float edge=smoothstep(.23,.91,max(abs(ndc.x),abs(ndc.y)*.72));
  if(edge<.015)return scene;
  vec2 motion=(ndc*uTravel.z-uTravel.xy/uSlope)*(.25*edge/z);
  float pixels=length(motion/uPixel);
  if(pixels<.55)return scene;
  motion*=min(1.,8.5/pixels);
  vec3 sum=vec3(0.);
  for(int i=0;i<3;i++){
    vec2 stepUV=motion*((float(i)+1.)/3.);
    sum+=textureLod(uImage,uv+stepUV,0.).rgb+textureLod(uImage,uv-stepUV,0.).rgb;
  }
  return mix(scene,sum/6.,.82*smoothstep(.55,3.2,pixels)*(wet>.33?.60:1.));
}
// Opposite taps cancel the slope of a planar wall or sloped road. Discard
// large discontinuities so a pole never throws a halo on the distant sky.
float pairShade(float z,vec2 span,float range){
  vec2 dz=z-vec2(linearZ(uv+span),linearZ(uv-span));
  vec2 weight=1.-smoothstep(vec2(.47),vec2(1.),abs(dz)/range);
  return max(0.,dot(weight,clamp(dz*(4./range),-.96,1.))-.068);
}
float occlusion(float z){
  if(z>88.)return 1.;
  float scale=clamp(.044/(uSlope.y*uPixel.y*z),1.25,15.);
  vec2 tap=uPixel*scale;
  float range=.39+z*.020;
  float ao=pairShade(z,vec2(tap.x,0.),range)+pairShade(z,vec2(0.,tap.y),range);
  ao+=pairShade(z,tap*vec2(1.52,1.52),range*1.66)+pairShade(z,tap*vec2(1.52,-1.52),range*1.66);
  ao+=pairShade(z,tap*vec2(-.51,.22),range*.53)+pairShade(z,tap*vec2(.22,.51),range*.53);
  return 1.-min(.39,.069*ao)*(1.-smoothstep(51.,88.,z));
}
vec2 project(vec3 p){
  return .5+.5*p.xy/(p.z*uSlope);
}
// Walk the reflected ray in view metres. Resolve only genuine intersections
// and feather the edges into the outdoor probe for off-screen buildings.
vec3 reflection(vec3 color,float z,float wet){
  vec3 ray=vec3((uv*2.-1.)*uSlope,1.);
  float slope=-dot(ray,uUp);
  if(slope<=.012||z>98.)return color;
  vec3 origin=ray*z;
  vec2 world=(uWorld*origin+uEye).xz;
  vec2 rough=textureLod(uNoise,world*vec2(.018,.087),0.).rg-.5;
  vec2 broad=textureLod(uNoise,world*.004,0.).gb-.5;
  float wetness=clamp((wet-.31)/.68,0.,1.);
  float ripple=(.044-.029*wetness)*(.62+.38*uRain);
  vec3 r=reflect(ray,uUp);
  r.xy+=(rough+vec2(.68,.28)*broad)*ripple;
  if(r.z<.05)return color;
  float t=.16+z*.013;
  vec2 at=uv;
  float confidence=0.;
  for(int i=0;i<17;i++){
    vec3 p=origin+r*t;
    at=project(p);
    if(max(abs(at.x-.5),abs(at.y-.5))>.499)break;
    float dz=p.z-linearZ(at);
    if(dz>=.006){
      float lo=max(0.,(t-.18)/1.365),hi=t;
      for(int j=0;j<4;j++){
        float mid=(hi+lo)*.5;
        vec3 q=origin+r*mid;
        if(q.z>linearZ(project(q)))hi=mid;else lo=mid;
      }
      p=origin+r*hi;
      at=project(p);
      float err=abs(p.z-linearZ(at));
      confidence=(1.-smoothstep(.35+.025*t,1.6+.09*t,err))*smoothstep(.10,.37,hi);
      break;
    }
    t=t*1.365+.18;
  }
  if(confidence<=0.)return color;
  confidence*=1.-smoothstep(.41,.499,max(abs(at.x-.5),abs(at.y-.5)));
  vec2 blurY=vec2(0.,uPixel.y*(1.12+3.4*(1.-wetness)));
  vec3 sampleColor=textureLod(uImage,at,0.).rgb;
  sampleColor=sampleColor*.54+.23*(textureLod(uImage,at-blurY,0.).rgb+textureLod(uImage,at+blurY,0.).rgb);
  vec3 lamps=textureLod(uGlow,at,0.).rgb;
  float shine=max(sampleColor.r,max(sampleColor.g,sampleColor.b));
  float grazing=pow(1.-min(1.,slope),2.);
  float strength=confidence*wetness*(.18+grazing*.58);
  vec3 tint=sampleColor*vec3(.87,.94,.995)+lamps*.72;
  return mix(color,tint,min(.67,strength))+tint*confidence*wetness*smoothstep(.45,.93,shine)*(.21+uNight*.34);
}
void main(){
  vec4 image=texture(uImage,uv);
  float z=linearZ(uv);
  vec3 color=exposure(image.rgb,z,image.a);
  if(image.a>.33)color=reflection(color,z,image.a);
  color=lensBlur(color,z);
  color*=occlusion(z);
  vec4 glow=texture(uGlow,uv);
  vec3 veil=glow.rgb*(.34+.46*uNight+.16*uRain);
  veil+=vec3(1.,.591,.264)*glow.a*(.092+.25*uAmber);
  color+=veil*(1.-color*.72);
  color=windshield(color,z);
  // A mild print curve, cooler shade and a warm highlight shoulder. Leave
  // plenty of separation at the dark end for road hazards after sunset.
  float grey=dot(color,vec3(.228,.683,.089));
  color=mix(vec3(grey),color,1.083+.05*uAmber);
  color+=color*(color-.46)*(1.-color)*(.64-.32*uNight);
  vec3 shadows=mix(vec3(.0,.011,.024),vec3(.008,.019,.031),uNight);
  color+=shadows*(1.-smoothstep(.10,.55,grey));
  color+=vec3(.023,.005,-.014)*smoothstep(.50,.96,grey)*(1.-uRain);
  vec2 d=uv-.5;
  color*=1.-smoothstep(.08,.54,dot(d,d))*.115;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  frag=vec4(printGrade(color)+(grain-.5)/255.,1.);
}`

// Match the depth and colour sample counts. A device with no compatible
// multisample combination can still render through a single-sample target.
export function sharedSamples(color,depth,pixels){
  const max=pixels>1800000?2:4
  return Math.max(0,...Array.from(color).filter(n=>n<=max&&depth.includes(n)))
}
export function shutter(p,view,enabled){
  const speed=p.speed||0
  if(!enabled||Math.abs(speed)<20||p.walking||p.fall||p.wreck)return [0,0,0]
  const k=.009*smooth(20,43,Math.abs(speed)),slip=p.lateral||0
  const s=Math.sin(p.heading),c=Math.cos(p.heading)
  const x=(s*speed+c*slip)*k,z=(-c*speed+s*slip)*k
  return [view[0]*x+view[8]*z,view[1]*x+view[9]*z,-view[2]*x-view[10]*z]
}
export class Optics{
  constructor(gl,program){
    this.gl=gl
    this.extract=program(gl,fullscreen,extract)
    this.blur=program(gl,fullscreen,blur)
    this.develop=program(gl,fullscreen,develop)
    this.samples=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)
    this.colorSamples=this.samples(gl.RGBA8);this.depthSamples=this.samples(gl.DEPTH_COMPONENT24)
    this.textures=[];this.frames=[];this.buffers=[]
  }
  clear(){
    const gl=this.gl
    for(const t of this.textures)gl.deleteTexture(t)
    for(const t of this.frames)gl.deleteFramebuffer(t)
    for(const t of this.buffers)gl.deleteRenderbuffer(t)
    this.textures.length=this.frames.length=this.buffers.length=0
    this.width=this.height=0
  }
  target(w,h,depth,samples=0){
    const gl=this.gl
    const frame=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
    this.frames.push(frame)
    const add=(where,format,filter)=>{
      if(samples){
        const b=gl.createRenderbuffer()
        this.buffers.push(b)
        gl.bindRenderbuffer(gl.RENDERBUFFER,b)
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,w,h)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,where,gl.RENDERBUFFER,b)
        gl.bindRenderbuffer(gl.RENDERBUFFER,null)
        return null
      }
      const t=gl.createTexture()
      this.textures.push(t)
      gl.bindTexture(gl.TEXTURE_2D,t)
      gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,where,gl.TEXTURE_2D,t,0)
      return t
    }
    const color=add(gl.COLOR_ATTACHMENT0,gl.RGBA8,gl.LINEAR)
    const z=depth?add(gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24,gl.NEAREST):null
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('화면 버퍼를 만들 수 없습니다.')
    return {frame,color,z,w,h}
  }
  resize(w,h,samples){
    this.clear()
    this.width=w;this.height=h
    this.scene=this.target(w,h,true)
    this.render=samples?this.target(w,h,true,samples):this.scene
    const width=Math.ceil(w/4),height=Math.ceil(h/4)
    this.bright=this.target(width,height,false)
    this.soft=this.target(width,height,false)
  }
  begin(w,h,active){
    const gl=this.gl
    if(!active||this.failed?.w===w&&this.failed.h===h){
      if(this.width)this.clear()
      if(!active)this.failed=null
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      return false
    }
    if(w!==this.width||h!==this.height){
      this.failed=null
      const samples=sharedSamples(this.colorSamples,this.depthSamples,w*h)
      try{
        this.resize(w,h,samples)
      }catch{
        try{this.resize(w,h,0)}
        catch{
          this.clear();this.failed={w,h}
          gl.bindFramebuffer(gl.FRAMEBUFFER,null)
          return false
        }
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.render.frame)
    return true
  }
  finish(view,b,a,eye,sun,light,grain,camera,player,time,motion){
    const gl=this.gl,w=this.width,h=this.height
    if(this.render!==this.scene){
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.render.frame)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.scene.frame)
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
    }
    gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null)
    const bind=(n,loc,texture)=>{
      gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(loc,n)
    }
    const pass=(shader,target,source)=>{
      gl.bindFramebuffer(gl.FRAMEBUFFER,target?.frame||null)
      gl.viewport(0,0,target?.w||w,target?.h||h)
      gl.useProgram(shader.p);bind(0,shader.u.uImage,source)
      return shader.u
    }
    const draw=()=>gl.drawArrays(gl.TRIANGLES,0,3)
    const axis=i=>view[i]*sun[0]+view[4+i]*sun[1]+view[8+i]*sun[2]
    let u=pass(this.extract,this.bright,this.scene.color)
    gl.uniform2f(u.uPixel,1/w,1/h);gl.uniform1f(u.uNight,light.night)
    const z=-axis(2),x=.5+axis(0)/Math.max(.001,2*b*z),y=.5+axis(1)/Math.max(.001,2*a*z)
    const visible=z>0&&x>0&&x<1&&y>0&&y<1
    gl.uniform3f(u.uSun,x,y,visible?(1-light.night)*(1-light.rain):0)
    bind(1,u.uDepth,this.scene.z)
    draw()
    u=pass(this.blur,this.soft,this.bright.color)
    gl.uniform2f(u.uStep,1.53/this.bright.w,0);draw()
    u=pass(this.blur,this.bright,this.soft.color)
    gl.uniform2f(u.uStep,0,1/this.soft.h);draw()
    u=pass(this.develop,null,this.scene.color)
    bind(1,u.uDepth,this.scene.z);bind(2,u.uGlow,this.bright.color);bind(3,u.uNoise,grain)
    gl.uniform2f(u.uPixel,1/w,1/h);gl.uniform2f(u.uSlope,b,a)
    gl.uniform3f(u.uUp,view[4],view[5],-view[6])
    gl.uniform3fv(u.uEye,eye)
    gl.uniform3fv(u.uTravel,shutter(player,view,motion))
    const lens=camera.lens
    if(lens){
      gl.uniform4f(u.uLens,lens.blur,lens.ev,lens.grade,lens.distance)
      gl.uniform2f(u.uAim,lens.point?.x??.5,lens.point?.y??.5)
    }else gl.uniform4f(u.uLens,0,0,0,0)
    bindWindscreen(gl,u,camera.seat,player.type,time)
    gl.uniformMatrix3fv(u.uWorld,false,[view[0],view[4],view[8],view[1],view[5],view[9],-view[2],-view[6],-view[10]])
    gl.uniform1f(u.uNight,light.night);gl.uniform1f(u.uAmber,light.amber);gl.uniform1f(u.uRain,light.rain)
    draw()
    gl.activeTexture(gl.TEXTURE0);gl.enable(gl.DEPTH_TEST)
  }
}
