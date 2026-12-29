// Contacts and compression vectors are stored in metres in the vehicle's own X/Z frame.
// The colour and depth programs deform identical vertices, including after the car rotates.
const dentUniforms = `
uniform highp int uDentCount;
uniform highp vec4 uDents[4];
`
const bodyDeformation = `
${dentUniforms}
vec3 deformBody(vec3 rest,out float wear){
  wear=0.;
  if(uDentCount==0)return rest;
  vec3 shift=vec3(0.);
  for(int i=0;i<4;i++){
    if(i>=uDentCount)break;
    vec4 hit=uDents[i];
    float force=min(length(hit.zw),.66);
    if(force<.001)continue;
    vec2 push=normalize(hit.zw),crosswise=vec2(-push.y,push.x);
    vec2 delta=rest.xz-hit.xy;
    float along=dot(delta,push),across=dot(delta,crosswise);
    float root=sqrt(force);
    vec2 radial=vec2(along/(.45+.81*root),across/(.54+1.30*root));
    float area=1.-smoothstep(.025,1.38,dot(radial,radial));
    if(area<=0.)continue;
    float vertical=1.-smoothstep(.72,2.05,abs(rest.y-.72));
    float shell=area*vertical;
    float ridge=sin(across*(8.4-2.1*root)+along*3.6);
    // Material displaced into the car buckles in small raised folds at the hood and belt.
    float fold=smoothstep(.30,1.02,rest.y)*(1.-smoothstep(1.55,2.60,rest.y));
    shift.xz+=push*force*shell*(.92+.08*ridge);
    shift.y+=force*shell*(fold*(.15+.19*ridge)-.055*(1.-fold));
    wear=max(wear,force*shell);
  }
  float amount=length(shift.xz);
  shift.xz*=min(1.,.83/max(.001,amount));
  return rest+vec3(shift.x,clamp(shift.y,-.21,.31),shift.z);
}
`

export const shadowVS = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uMatrix;
uniform mat4 uModel;
${bodyDeformation}
void main(){
  float wear;
  vec3 local=deformBody(aPos,wear);
  gl_Position=uMatrix*uModel*vec4(local,1.);
}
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
out highp vec4 vDamage;
${bodyDeformation}
void main(){
  float wear;
  vec3 local=deformBody(aPos,wear);
  vec4 pos=uModel*vec4(local,1.);
  vDamage=vec4(aPos,wear);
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
in highp vec4 vDamage;
${dentUniforms}
uniform sampler2D uAtlas,uGround,uGrain,uRoadDetail;
uniform highp samplerCube uStreet;
uniform vec3 uProbe;
uniform bool uVehicle;
uniform sampler2DShadow uDepth;
uniform vec3 uEye,uHorizon,uSky,uSun,uCar;
uniform vec2 uDir;
uniform vec4 uTile,uInkTile;
uniform vec4 uCarShape;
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

// The sky and road fill the directions left clear by the local scenery pass.
// Mip level approximates the width of a highlight on each kind of finish.
vec3 streetLight(vec3 r,float blur){
  vec3 offset=vPos-uProbe;
  vec3 ray=r+offset*(.065/(1.+.055*dot(offset,offset)));
  vec4 capture=textureLod(uStreet,ray,blur);
  float h=max(0.,r.y);
  vec3 sky=mix(uHorizon,uSky,1.-exp(-4.3*h));
  vec2 uv=r.xz/(h+.08)*.78+vec2(.008*uTime,6.);
  float clouds=.65*noise(uv)+.35*noise(uv*2.13);
  vec3 tint=mix(vec3(1.,.98,.95),vec3(1.,.71,.52),uAmber);
  tint=mix(tint,vec3(.18,.23,.36),uNight);
  sky=mix(sky,tint,smoothstep(.5,.80,clouds)*smoothstep(.02,.21,h)*.60);
  vec3 ground=mix(vec3(.115,.125,.14),vec3(.40,.43,.45),smoothstep(-.6,.10,r.y))*tint;
  vec3 outside=mix(ground,sky,smoothstep(-.025,.115,r.y));
  vec3 street=capture.rgb*tint;
  float local=1.-smoothstep(9.,40.,length(offset));
  return outside*(1.-local*capture.a)+local*street;
}

// Streaks stay fixed to the original piece of sheet metal as it is compressed.
float abradedPaint(vec3 rest,float wear){
  float strongest=0.;
  vec2 axis=vec2(1.,0.),origin=vec2(0.);
  for(int i=0;i<4;i++){
    if(i>=uDentCount)break;
    vec4 hit=uDents[i];float mag=length(hit.zw);
    vec2 diff=rest.xz-hit.xy;
    float influence=mag/(.13+dot(diff,diff));
    if(influence>strongest){strongest=influence;axis=hit.zw/max(.001,mag);origin=hit.xy;}
  }
  vec2 delta=rest.xz-origin;
  vec2 s=vec2(dot(delta,vec2(-axis.y,axis.x)),rest.y-.73+.18*dot(delta,axis));
  float seed=hash(origin*5.13);
  float line=(s.y+.105*s.x+.011*sin(s.x*16.+seed*31.))*36.;
  float row=floor(line);
  float center=.2+.60*hash(vec2(row,seed*17.));
  float band=abs(fract(line)-center);
  float aa=clamp(fwidth(line)*.34,.033,.28);
  float scratch=(1.-smoothstep(.022,.065+aa,band))*clamp(.50/max(.1,fwidth(line)),0.,1.);
  float broken=smoothstep(.28,.69,noise(vec2(s.x*10.+seed*37.,row*3.13)));
  float dentZone=smoothstep(.51,.79,noise(s*vec2(5.,14.)+seed*19.));
  return clamp((scratch*broken*.96+dentZone*.32)*smoothstep(.035,.44,wear),0.,1.);
}
void main(){
  int m=vMat;
  vec3 view=uEye-vPos;
  float dist=length(view);
  view/=max(.0001,dist);
  vec3 n=normalize(vNormal);
  if(!gl_FrontFacing)n=-n;
  if(uDentCount>0){
    vec3 geometric=cross(dFdx(vPos),dFdy(vPos));
    float norm2=dot(geometric,geometric);
    if(norm2>1.e-12){
      geometric*=inversesqrt(norm2);
      if(dot(geometric,n)<0.)geometric=-geometric;
      n=normalize(mix(n,geometric,smoothstep(.005,.20,vDamage.w)));
    }
  }
  vec3 refl=reflect(-view,n);
  float ndl=clamp(dot(n,uSun),0.,1.);
  float shadow=sunlight(ndl);
  float fres=pow(1.-clamp(dot(n,view),.0,1.),3.);
  vec3 c=vColor, emit=vec3(0.);
  float gloss=0.,spec=0.,ambient=1.;
  if(m==20){
    vec2 uv=(vPos.xz-uTile.xy)*uTile.z+vec2(uTile.w);
    vec4 g=texture(uGround,uv);
    if(g.a<.12)discard;
    vec2 fine=(vPos.xz-uInkTile.xy)*uInkTile.z;
    vec2 border=abs(fine-.5);
    float amount=1.-smoothstep(.395,.485,max(border.x,border.y));
    vec2 ddx=dFdx(fine),ddy=dFdy(fine);
    if(amount>0.){
      vec4 ink=textureGrad(uRoadDetail,fine,ddx,ddy);
      g.rgb=mix(g.rgb,ink.rgb,amount*ink.a);
    }
    c=g.rgb;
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
    if(uVehicle){
      float value=max(c.r,max(c.g,c.b));
      gloss=(.255-.114*value)+.48*fres+uRain*.055;
      spec=1.15;
      c*=.92+.10*n.y;
      ambient=.78+.25*smoothstep(.19,.76,vDamage.y);
    }else{
      gloss=.115+fres*.54;
      spec=1.05;
      c*=.89+.15*n.y;
    }
  } else if(m==44){
    // Clear laminated glass on the open cars, reflective at grazing angles.
    vec3 sky=streetLight(refl,1.2);
    outColor=vec4(mix(c*(.75-.53*uNight),sky,.66),.17+.43*fres+.06*uRain);
    return;
  } else if(m==43){
    // Copper-coated visor glass. Keep the sky coloured even at grazing angles.
    c*=vec3(.64,.54,.5);
    gloss=.37+fres*.55;spec=1.05;
  } else if(m==2) {
    c*=uVehicle?vec3(.30,.39,.44):vec3(.57);
    gloss=uVehicle?.34+fres*.52:.42+fres*.42;
    spec=.86;
  } else if(m==6){
    gloss=(uVehicle?.42:.28)+fres*.32;spec=.48;
  } else if(m==3 || m==4 || m==5){
    float strength=m==3?.85:(m==4?.21+uBrake*.92:.12+uNight*.96);
    if(uVehicle){
      if(m==4){strength=.26+uBrake*1.07+.56*uNight;c*=vec3(1.,.71,.68);}
      if(m==5)strength=.18+1.23*max(uNight,uRain*.65);
      gloss=.065;spec=.50;
    }
    emit=c*strength;
  } else if(m==7 || m==8 || m==9){
    c=texture(uAtlas,vUv/16.).rgb;
    if(m==9)c*=vColor;
    if(m!=9)emit=c*(m==8?.8:.08+.62*uNight);
    else if(uVehicle && vDamage.z>0.)emit=c*uNight*.52;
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
  } else if(m==36 || m==37){
    float phase=fract(uTime*1.65+(m==36?.5:0.));
    emit=c*(phase<.48?1.7:.1);
  } else if(m>=30 && m<=35) {
    float f=mod(uTime+(m>=33?8.:0.),16.);
    if(m>=33)m-=3;
    bool green=f<7.;
    bool yellow=f>=7. && f<8.;
    if((m==30&&f>=8.)||(m==31&&yellow)||(m==32&&green)){
      emit=m==30?vec3(1.,.074,.025):m==31?vec3(1.,.63,.015):vec3(.035,1.,.55);
    }
  } else if(m==18){
    // Facade UVs are metres. Filter the mortar and fade the courses at a distance.
    vec2 cell=vUv/vec2(.216,.083);
    vec2 pixel=fwidth(cell);
    float detail=1.-smoothstep(.30,.91,max(pixel.x,pixel.y));
    cell.x+=.5*mod(floor(cell.y),2.);
    vec2 edge=abs(fract(cell)-.5);
    vec2 aa=clamp(pixel*.5,vec2(.003),vec2(.28));
    vec2 border=vec2(.481,.456);
    vec2 joint=smoothstep(border-aa,border+aa,edge);
    c*=1.+(.2*hash(floor(cell))-.1)*detail;
    c=mix(c,vec3(.78,.72,.64),max(joint.x,joint.y)*detail*.61);
  } else if(m==15){
    c*=.82+.25*texture(uGrain,vPos.xz*.072).g;
    ndl=.28+.72*ndl;ambient=1.02;
  } else if(m==19){
    vec3 local=vDamage.xyz;
    float radial=length(local.yz);
    float grooves=abs(fract(local.x*23.+.5)-.5);
    float angle=atan(local.z,local.y)*10.+abs(local.x)*5.;
    float cuts=abs(fract(angle)-.5);
    float visible=1.-smoothstep(6.,16.,dist);
    float tread=(1.-smoothstep(.045,.135,min(grooves,cuts)))*smoothstep(.325,.34,radial);
    float band=1.-smoothstep(.001,.004,abs(radial-.26));
    c*=1.+visible*(.27*band-.58*tread);
    spec=.21;
    gloss=.035+uRain*.064;
  } else if(m==24){
    // Soft pool of light below the sills, reflected more strongly at night.
    vec2 q=abs(vUv-.5)*2.;
    vec2 d=q-vec2(.34,.51);
    float edge=length(max(d,0.))+min(max(d.x,d.y),0.);
    float a=(1.-smoothstep(.05,.46,edge))*(.46+.34*uNight+.09*uRain);
    outColor=vec4(c,a*(1.-smoothstep(38.,60.,dist)));
    return;
  } else if(m==22 || m==23){
    vec2 q=abs(vUv-.5)*2.;
    vec2 d=q-vec2(.49,.55);
    float edge=length(max(d,0.))+min(max(d.x,d.y),0.);
    float a=m==22?.79*(1.-smoothstep(.015,.43,edge)):.89*(1.-smoothstep(.19,.99,length(q)));
    outColor=vec4(.018,.021,.028,a);
    return;
  } else if(m==16) {
    // Soft contact shadow. Its geometry follows each vehicle's pitch.
    float a=1.-smoothstep(.23,.5,length((vUv-.5)*vec2(.9,1.)));
    outColor=vec4(.035,.04,.055,.69*a);
    return;
  } else if(m==17) {
    emit=c*(.63+.17*sin(uTime*3.));
  }
  if(uDentCount>0 && (m==0 || m==1 || m==6)){
    float wear=vDamage.w;
    float bare=abradedPaint(vDamage.xyz,wear);
    c=mix(c,c*vec3(.69,.70,.74),smoothstep(.045,.52,wear)*.45);
    c=mix(c,vec3(.55,.57,.57),bare*.90);
    gloss=mix(gloss,.12,bare);
    spec=mix(spec,.38,bare);
  }
  vec3 amb=mix(vec3(.60,.67,.77),vec3(.63,.57,.64),uAmber);
  amb=mix(amb,vec3(.19,.245,.37),uNight);
  vec3 direct=mix(vec3(.57,.505,.409),vec3(.78,.43,.26),uAmber);
  direct=mix(direct,vec3(.20,.22,.32),uNight);
  vec3 lit=c*(amb*ambient*(.91+.1*n.y)+direct*ndl*shadow);
  if(gloss>0.){
    if(uVehicle){
      float blur=m==2||m==43?.65:(m==1?1.25:1.6);
      vec3 env=streetLight(refl,blur);
      if(m==2)env*=vec3(.83,.93,1.);
      if(m==43)env*=mix(vec3(1.29,.84,.44),vec3(1.25,.99,.69),fres);
      lit=mix(lit,env*(.74+.26*shadow),gloss);
      float alignment=max(0.,dot(refl,uSun));
      float shine=.69*pow(alignment,430.)+.13*pow(alignment,34.);
      lit+=spec*shadow*shine*vec3(1.,.94,.82)*(1.-uNight*.9)*(1.-uRain*.84);
      if(m==1)lit*=.73+.27*smoothstep(.16,.69,vDamage.y);
    }else{
      lit=mix(lit,chrome(refl)*(.64+.36*shadow),gloss);
      lit+=spec*shadow*pow(max(.0,dot(refl,uSun)),m==20?24.:80.)*vec3(1.,.91,.76)*(1.-uNight*.8);
    }
  }
  if(uNight>.01 && m!=21){
    vec2 local=vPos.xz-uCar.xz;
    float ahead=dot(local,uDir);
    float side=abs(dot(local,vec2(-uDir.y,uDir.x)));
    float dy=abs(vPos.y-uCar.y);
    float forward=ahead-uCarShape.x;
    float lateral=abs(side-uCarShape.y);
    float head=smoothstep(-.10,1.45,forward)*(1.-smoothstep(8.,42.,forward));
    float spread=max(0.,forward);
    head*=1.-smoothstep(.42+spread*.16,1.16+spread*.27,lateral);
    head*=1.-smoothstep(1.7,4.8,dy);
    lit+=uNight*c*vec3(.94,.91,.75)*head*uLights;
    // A short pool under each rear lamp follows the actual bumper on wet
    // pavement, including raised roads. Keep it off the deck below a bridge.
    float behind=-ahead-uCarShape.x;
    if(!uVehicle && behind>-.09 && behind<5. && dy<.55 && n.y>.70){
      float stain=smoothstep(-.09,.18,behind)*exp(-behind*(1.28-uRain*.83));
      stain*=exp(-lateral*lateral*(5.-2.*uRain))*(1.-smoothstep(.18,.55,dy));
      vec3 tail=vec3(.24,.024,.013)*(.33+.98*uCarShape.z);
      tail+=vec3(.175,.18,.194)*uCarShape.w;
      lit+=tail*stain*uLights*(uNight+.64*uRain);
    }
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
