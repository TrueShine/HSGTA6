export const shadowVS = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uMatrix;
uniform mat4 uModel;
void main(){gl_Position=uMatrix*uModel*vec4(aPos,1.);}
`
export const shadowFS = `#version 300 es
precision highp float;
void main(){}
`

export const skyVS = `#version 300 es
out vec2 screen;
void main(){
  screen = vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
  gl_Position=vec4(screen,1.,1.);
}
`

const noise = `
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
`
export const skyFS = `#version 300 es
precision highp float;
in vec2 screen;
uniform mat3 uBasis;
uniform vec3 uSun,uHorizon,uSky;
uniform float uTime,uNight,uAmber;
out vec4 outColor;
${noise}
void main(){
  vec3 ray = normalize(uBasis*vec3(screen,1.));
  float h=max(.0,ray.y);
  float s=clamp(dot(ray,uSun),0.,1.);
  vec3 sky=mix(uHorizon,uSky,1.-exp(-4.3*h));
  vec3 shine=mix(vec3(1.,.94,.80),vec3(1.,.5,.22),uAmber);
  float light=.14*pow(s,6.)+.3*pow(s,96.)+.7*pow(s,900.);
  sky+=shine*light*(1.-.86*uNight);
  sky+=smoothstep(.99978,.99991,s)*vec3(1.,.97,.85);
  if(ray.y>.008) {
    vec2 p=ray.xz/(ray.y+.08)*.78+vec2(0.008*uTime,6.);
    float cloud=noise(p)*.52+noise(p*2.13)*.255+noise(p*4.37)*.136+noise(p*9.1)*.065+noise(p*17.3)*.025;
    float alpha=smoothstep(.49,.71,cloud)*smoothstep(.008,.17,h);
    vec3 cloudColor=mix(vec3(.985,.983,.955),vec3(1.,.76,.62),uAmber);
    cloudColor=mix(cloudColor,vec3(.14,.18,.29),uNight);
    cloudColor*=.93+smoothstep(.45,.65,cloud)*.12;
    sky=mix(sky,cloudColor,alpha*.84);
    float star=step(.998,hash(floor(ray.xz/(ray.y+.23)*380.)));
    sky+=star*vec3(.65,.72,.91)*uNight*smoothstep(.07,.48,h)*(1.-alpha);
  }
  outColor=vec4(sky,1.);
}
`

export const worldVS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aMat;
layout(location=3) in vec3 aColor;
layout(location=4) in vec2 aUv;
uniform mat4 uMatrix,uModel,uShadow;
out vec3 vPos,vNormal,vColor;
out vec2 vUv;
out vec3 vShadow;
flat out int vMat;
void main(){
  vec4 pos=uModel*vec4(aPos,1.);
  vPos=pos.xyz;
  vNormal=mat3(uModel)*aNormal;
  vColor=aColor.bgr;
  vUv=aUv/1024.;
  vMat=int(aMat+.5);
  vShadow=(uShadow*pos).xyz*.5+.5;
  gl_Position=uMatrix*pos;
}
`

export const worldFS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPos,vNormal,vColor,vShadow;
in vec2 vUv;
flat in int vMat;
uniform sampler2D uAtlas,uGround,uGrain;
uniform sampler2DShadow uDepth;
uniform vec3 uEye,uHorizon,uSky,uSun,uCar;
uniform vec2 uDir;
uniform vec4 uTile;
uniform float uNight,uTime,uAmber,uBrake,uLights,uShadows,uRain;
out vec4 outColor;
${noise}

float sunlight(float ndl) {
  vec3 p=vShadow;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  if(edge>.497 || p.z<0. || p.z>1. || uShadows<.1)return 1.;
  p.z-=max(.00012,.00043*(1.-ndl));
  vec2 h=vec2(.00033,-.00033);
  float f=texture(uDepth,p+vec3(h,0.))+texture(uDepth,p-vec3(h,0.))
         +texture(uDepth,p+vec3(h.xx,0.))+texture(uDepth,p-vec3(h.xx,0.));
  return mix(f*.25,1.,smoothstep(.42,.5,edge));
}

vec3 chrome(vec3 r) {
  float f=smoothstep(-.065,.18,r.y);
  vec3 env=mix(vec3(.12,.14,.17),mix(uHorizon,uSky,smoothstep(.15,.85,r.y)),f);
  float skyline=hash(floor(r.xz*12.))*.17;
  env*=1.-.42*(1.-smoothstep(skyline-.04,skyline+.04,r.y))*step(0.,r.y);
  return env;
}

void main(){
  int m=vMat;
  vec3 view=uEye-vPos;
  float dist=length(view);
  view/=max(.0001,dist);
  vec3 n=normalize(vNormal);
  if(!gl_FrontFacing)n=-n;
  vec3 refl=reflect(-view,n);
  float ndl=clamp(dot(n,uSun),0.,1.);
  float shadow=sunlight(ndl);
  float fres=pow(1.-clamp(dot(n,view),.0,1.),3.);
  vec3 c=vColor, emit=vec3(0.);
  float gloss=0.,spec=0.,ambient=1.;
  if(m==20){
    vec2 uv=(vPos.xz-uTile.xy)*uTile.z+vec2(uTile.w);
    vec4 g=texture(uGround,uv);
    c=g.rgb;
    if(g.a<.12)discard;
    float grain=texture(uGrain,vPos.xz*.125).r-.5;
    if(g.b>g.r+.18 && g.g>g.r+.1){
      float wave=texture(uGrain,vPos.xz*vec2(.03,.14)+uTime*.035).g;
      c=mix(c,uHorizon,.18+fres*.34+wave*.18);
      c+=.15*smoothstep(.67,.82,wave);
      gloss=.14;
    } else if (g.g<g.r+.05 && g.r<.63) {
      c+=grain*.095+(texture(uGrain,vPos.xz*.017).g-.5)*.048;
      c=mix(c,c*vec3(.63,.69,.74),uRain);
      gloss=.016+uRain*.22;
      spec=.04+uRain*.54;
    } else {
      c+=grain*.086;
      c*=.86+.26*texture(uGrain,vPos.xz*.013).g;
    }
  } else if(m==21){
    c*=.81+.33*texture(uGrain,vPos.xz*.003).g;
  } else if(m==1) {
    gloss=.115+fres*.54;
    spec=1.05;
    c*=.89+.15*n.y;
  } else if(m==2) {
    c*=.57;
    gloss=.42+fres*.42;
    spec=.86;
  } else if(m==6){
    gloss=.28+fres*.32;spec=.48;
  } else if(m==3 || m==4 || m==5){
    float strength=m==3?.85:(m==4?.21+uBrake*.92:.12+uNight*.96);
    emit=c*strength;
  } else if(m==7 || m==8){
    c=texture(uAtlas,vUv/16.).rgb;
    emit=c*(m==8?.8:.08+.62*uNight);
  } else if(m>=10 && m<=14) {
    vec2 f=fract(vUv);
    vec2 id=floor(vUv);
    float shade=hash(id+floor(vPos.xz*.04));
    bool flatWall=m==14;
    bool shop=m==12;
    float margin=shop?.027:(m==11?.08:.16);
    float bot=shop?.05:(m==11?.19:.24);
    bool glass=!flatWall && f.x>margin && f.x<1.-margin && f.y>bot && f.y<.82;
    c*=.92+.08*smoothstep(.0,.9,vUv.y);
    if(glass){
      float sid=hash(id);
      c=mix(vec3(.16,.25,.30),vec3(.46,.63,.68),.45*shade+.55*smoothstep(.0,.62,refl.y));
      c*=.76+.32*f.y;
      gloss=.13+fres*.19;
      if(sid>.64 || (shop && shade>.4))emit=vec3(.97,.68,.33)*uNight*(shop?.95:.83);
      if(abs(f.x-.5)<.015 || f.y>.79 || f.y<bot+.025 ||
          f.x<margin+.018 || f.x>1.-margin-.018 || (m==11 && abs(f.y-.41)<.018)){
        c=m==11?vec3(.70,.73,.72):vec3(.12,.16,.18);
        emit=vec3(0.);gloss=0.;
      }
      if(f.y>.69)c*=.76;
    } else if(!flatWall && f.y>.81 && f.y<.87 && f.x>margin-.035 && f.x<1.035-margin){
      c*=.67;
    }
    if(m==11 && f.y<.035)c*=.85;
    if(m==13 && f.y>.87)c*=.70;
    c*=.975+.05*texture(uGrain,vec2(vUv.x,vPos.y)*.22).g;
  } else if(m>=30 && m<=35) {
    float f=mod(uTime+(m>=33?8.:0.),16.);
    if(m>=33)m-=3;
    bool green=f<7.;
    bool yellow=f>=7. && f<8.;
    if((m==30&&f>=8.)||(m==31&&yellow)||(m==32&&green)){
      emit=m==30?vec3(1.,.074,.025):m==31?vec3(1.,.63,.015):vec3(.035,1.,.55);
    }
  } else if(m==15){
    c*=.82+.25*texture(uGrain,vPos.xz*.072).g;
    ndl=.28+.72*ndl;ambient=1.02;
  } else if(m==16) {
    // Soft contact shadow. Its geometry follows each vehicle's pitch.
    float a=1.-smoothstep(.23,.5,length((vUv-.5)*vec2(.9,1.)));
    outColor=vec4(.035,.04,.055,.69*a);
    return;
  } else if(m==17) {
    emit=c*(.63+.17*sin(uTime*3.));
  }
  vec3 amb=mix(vec3(.60,.67,.77),vec3(.63,.57,.64),uAmber);
  amb=mix(amb,vec3(.19,.245,.37),uNight);
  vec3 direct=mix(vec3(.57,.505,.409),vec3(.78,.43,.26),uAmber);
  direct=mix(direct,vec3(.20,.22,.32),uNight);
  vec3 lit=c*(amb*ambient*(.91+.1*n.y)+direct*ndl*shadow);
  if(gloss>0.){
    lit=mix(lit,chrome(refl)*(.64+.36*shadow),gloss);
    lit+=spec*shadow*pow(max(.0,dot(refl,uSun)),m==20?24.:80.)*vec3(1.,.91,.76)*(1.-uNight*.8);
  }
  if(uNight>.01 && m!=21){
    vec2 local=vPos.xz-uCar.xz;
    float ahead=dot(local,uDir);
    float side=abs(dot(local,vec2(-uDir.y,uDir.x)));
    float head=smoothstep(1.45,3.7,ahead)*(1.-smoothstep(8.,42.,ahead));
    head*=1.-smoothstep(1.+ahead*.21,2.+ahead*.28,side);
    head*=1.-smoothstep(1.7,4.8,abs(vPos.y-uCar.y));
    lit+=uNight*c*vec3(.94,.91,.75)*head*uLights;
    if(m==20){
      float street=texture(uGrain,vPos.xz*.007).g;
      lit+=uNight*c*vec3(.47,.37,.20)*smoothstep(.42,.69,street);
    }
  }
  lit+=emit;
  float fog=1.-exp(-dist*(m==21?.00047:.00062)*(1.+uRain*1.6));
  fog*=.91;
  vec3 fogColor=mix(uHorizon,uSky,.16);
  if(m==21)fogColor=mix(fogColor,vec3(.38,.56,.68)*(1.-uNight*.64),.53);
  lit=mix(lit,fogColor,fog);
  outColor=vec4(lit,1.);
}
`
