import {atmosphere} from './atmosphere.js'
import {localLighting} from './streetlights.js'
import {shopInterior} from './shop-interior.js'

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
uniform float uTime,uNight,uAmber,uRain;
uniform sampler2D uGrain;
out vec4 outColor;
${noise}
${atmosphere}
void main(){
  vec3 ray=normalize(uBasis*vec3(screen,1.));
  outColor=vec4(skyRadiance(ray),0.);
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

import {automotiveFinish} from './automotive-finish.js'
import {tyreSurface} from './tyre-surface.js'
export const worldFS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPos,vNormal,vColor,vShadow;
in vec2 vUv;
flat in int vMat;
in highp vec4 vDamage;
${dentUniforms}
uniform sampler2D uAtlas,uGround,uGrain,uRoadDetail;
uniform sampler2D uMirror,uDashboard,uInstruments;
uniform vec3 uScreens;
uniform highp samplerCube uStreet;
uniform vec3 uProbe;
uniform bool uVehicle,uDistrict,uCoat,uCabin;
uniform sampler2DShadow uDepth;
uniform vec3 uEye,uHorizon,uSky,uSun,uCar;
uniform vec2 uDir;
uniform vec4 uTile,uInkTile;
uniform vec4 uCarShape;
uniform float uNight,uTime,uAmber,uBrake,uLights,uShadows,uRain,uGhost;
out vec4 outColor;
${noise}

${localLighting}
${shopInterior}
float sunlight(float ndl) {
  vec3 p=vShadow;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  if(edge>.497 || p.z<0. || p.z>1. || uShadows<.1)return 1.;
  float texel=1./float(textureSize(uDepth,0).x);
  p.z-=texel*max(.156,.63*(1.-ndl));
  vec2 h=vec2(.91,-.39)*texel,k=vec2(-h.y,h.x);
  float f=texture(uDepth,p+vec3(h,0.))+texture(uDepth,p-vec3(h,0.))
         +texture(uDepth,p+vec3(k,0.))+texture(uDepth,p-vec3(k,0.));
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
  tint=mix(tint,vec3(.20,.28,.42),uNight);
  tint*=mix(vec3(1.),vec3(.72,.78,.86),uRain);
  sky=mix(sky,tint,smoothstep(.5,.80,clouds)*smoothstep(.02,.21,h)*.60);
  vec3 ground=mix(vec3(.115,.125,.14),vec3(.40,.43,.45),smoothstep(-.6,.10,r.y))*tint;
  vec3 outside=mix(ground,sky,smoothstep(-.025,.115,r.y));
  vec3 street=capture.rgb;
  float local=1.-smoothstep(9.,40.,length(offset));
  return outside*(1.-local*capture.a)+local*street;
}

${automotiveFinish}
${tyreSurface}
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
  if(m==59){
    float onLamp=1.-step(.5,abs(uCarShape.w-vUv.x));
    outColor=vec4(mix(vec3(.15,.18,.19),vColor,onLamp),.15*onLamp);
    return;
  }
  if(m==58){
    vec2 angle=vec2(.104719755,.008726646)*uScreens.z;
    vec2 dx=sin(angle),dy=cos(angle);
    vec2 t=clamp(vUv.x*dx+vUv.y*dy,vec2(-.112),vec2(.728,.515));
    vec2 dist=vec2(length(vUv-t.x*vec2(dx.x,dy.x)),length(vUv-t.y*vec2(dx.y,dy.y)));
    float aa=max(fwidth(vUv.x),fwidth(vUv.y))*.5;
    float hand=min(dist.x-.036,dist.y-.052);
    vec3 face=mix(vec3(.91,.88,.79),vec3(.19,.17,.14),1.-smoothstep(-aa,aa,hand));
    face=mix(face,vec3(.75,.57,.31),1.-smoothstep(.09-aa,.09+aa,length(vUv)));
    outColor=vec4(face*(.92-.29*uNight),.018);return;
  }
  if(m==48){
    vec3 dial=texture(uInstruments,vUv).rgb;
    float edge=smoothstep(.37,.53,abs(vUv.y-.48))*.034;
    outColor=vec4(dial+vec3(edge),.062*max(dial.r,max(dial.g,dial.b)));
    return;
  }
  if(m==46||m==49){
    vec2 uv=m==46?vec2(.5+(vUv.x-.5)*.5701,vUv.y):vUv;
    vec3 rear=uScreens.x>.5?texture(uMirror,uv).rgb:vec3(.22,.30,.34);
    float reflection=.026+.053*max(0.,vUv.y-.25);
    outColor=vec4(rear*vec3(.87,.935,1.)+vec3(reflection),0.);
    return;
  }
  if(m==47){
    vec2 at=uCabin?vUv+vec2(0.,.04):(vUv-.5)*vec2(1.,.73)+vec2(.5,.53);
    vec3 nav=uScreens.y>.5?texture(uDashboard,at).rgb:vec3(.063,.119,.144);
    outColor=vec4(nav*1.21+vec3(.023,.04,.05),0.);
    return;
  }
  vec3 view=uEye-vPos;
  float dist=length(view);
  view/=max(.0001,dist);
  vec3 n=normalize(vNormal);
  if(!gl_FrontFacing)n=-n;
  if(uGhost>0.){
    float edge=pow(1.-abs(dot(view,n)),2.);
    float shade=.26+.54*max(n.y,0.)+.22*dot(vColor,vec3(.23,.62,.15));
    float band=1.-smoothstep(.012,.047,abs(fract(vPos.y*.93-uTime*.22)-.5));
    vec3 base=mix(vec3(.026,.39,.63),vec3(.22,.97,.98),shade);
    vec3 rim=vec3(.64,1.,1.);
    outColor=vec4(mix(base,rim,edge+.16*band),uGhost*(.33+.50*edge+.09*band));
    return;
  }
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
  float gloss=0.,spec=0.,ambient=1.,wet=0.;
  bool water=false;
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
    vec2 aggregate=texture(uGrain,vPos.xz*.125).rg-.5;
    float grain=aggregate.x;
    if(g.b>g.r+.18 && g.g>g.r+.1){
      water=true;
      vec2 wave=texture(uGrain,vPos.xz*vec2(.011,.059)+uTime*vec2(-.006,.023)).gb-.5;
      wave+=.6*(texture(uGrain,vPos.zx*vec2(.017,.041)+uTime*vec2(.008,-.018)).rg-.5);
      n=normalize(n+vec3(wave.x*.21,0.,wave.y*.16));
      refl=reflect(-view,n);
      c=mix(vec3(.055,.275,.316),vec3(.21,.47,.53),.53+.48*wave.x);
      wet=.84;
      gloss=.26+fres*.50;
      spec=1.32;
    } else if (g.g<g.r+.052 && g.r<.64) {
      vec2 patches=texture(uGrain,vPos.xz*.0037).rg;
      float grit=texture(uGrain,vPos.xz*.020).g-.5;
      c+=grain*.11+aggregate.y*.052+grit*.065+(patches.g-.5)*.025;
      // Smooth depressions fill first. Gravel between them remains rough.
      float pan=dot(patches,vec2(.21,.79))+.18*grit;
      float pool=smoothstep(.47,.68,pan);
      wet=uRain*(.295+.68*pool);
      wet*=1.-smoothstep(48.,124.,dist);
      c*=mix(vec3(.93,.947,.964),vec3(.42,.47,.51),uRain*(.84+.15*pool));
      gloss=.012+wet*(.084+.235*fres);
      spec=.045+wet*.49;
    } else {
      c+=grain*.086;
      float pasture=smoothstep(.018,.084,g.g-g.r);
      if(g.r>.62&&g.g>.60&&abs(g.b-g.r)<.13)wet=uRain*.24;
      float grass=texture(uGrain,vPos.xz*.013).g;
      c*=(.87+.24*grass)*mix(vec3(1.),vec3(.88,.99,.895),pasture);
      c*=1.-.18*uRain;
    }
  } else if(m==21){
    c*=.81+.33*texture(uGrain,vPos.xz*.003).g;
  } else if(m==1) {
    if(uVehicle||uCabin){
      float value=max(c.r,max(c.g,c.b));
      gloss=(.254-.122*value)+.53*fres+uRain*.076;
      if(uCoat||uCabin){
        float flake=texture(uGrain,trimCoord(vDamage.xyz)*2.56).r-.5;
        c*=.985+.102*flake;
        gloss+=.031+.062*pow(fres,.6);
        if(uRain>.065&&dist<10.)gloss+=.15*waterBeads(trimCoord(vDamage.xyz))*uRain;
      }
      spec=1.15;
      c*=.90+.15*n.y;
      if(uVehicle)ambient=.78+.25*smoothstep(.19,.76,vDamage.y);
    }else{
      gloss=.115+fres*.54;
      spec=1.05;
      c*=.89+.15*n.y;
    }
  } else if(m==62){
    c=texture(uAtlas,vUv/16.).rgb;
    gloss=.116+fres*.43;spec=.42;
  } else if(m==60){
    // Crossed yarns along the actual sleeve. Fade to the average colour
    // as the fabric recedes and the weave becomes smaller than a pixel.
    vec3 p=vDamage.xyz;
    vec2 uv=vec2(p.x-p.z*.67,p.y);
    vec2 weave=mat2(.8,.6,-.6,.8)*uv*415.;
    float clarity=1.-smoothstep(.32,.98,length(fwidth(weave)));
    float thread=sin(weave.x*6.283)*cos(weave.y*6.283);
    float fibre=texture(uGrain,uv*4.33).r-.5;
    c*=.966+.121*fibre+thread*clarity*.062;
    c+=vec3(.040,.041,.044)*fres;
    gloss=.012+.044*fres;spec=.027;
  } else if(m==61){
    vec2 uv=trimCoord(vDamage.xyz);
    c*=vec3(1.024,.99,.971)*(.973+.070*texture(uGrain,uv*4.1).g);
    c+=vec3(.055,.023,.015)*fres;
    ndl=clamp(.18+.82*dot(n,uSun),0.,1.);
    spec=.054;gloss=.018+.026*fres;
  } else if(m==50){
    emit=c*(.58+.55*uNight);gloss=.12;
  } else if(m>=51&&m<=53){
    trimFinish(m,vDamage.xyz,fres,c,gloss,spec);
  } else if(m==54||m==55){
    outColor=laminate(m,refl,vDamage.xyz,fres,dist);return;
  } else if(m==57){
    tyreFinish(vUv,dist,fres,uRain,c,gloss,spec);
  } else if(m==56){
    float r=length(vDamage.yz);
    float ring=sin(r*3592.)*.075+sin(r*1124.)*.038;
    c*=1.+ring*(1.-smoothstep(.0007,.0044,fwidth(r)));
    gloss=.169+fres*.17;spec=.34;
  } else if(m==45){
    shopWindow(n,view,c,emit,gloss);spec=.33;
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
    c*=uVehicle?vec3(.24,.31,.37):vec3(.61);
    gloss=uVehicle?.31+fres*.55:.37+fres*.42;
    spec=.86;
  } else if(m==6){
    gloss=(uVehicle?.42:.28)+fres*.32;spec=.48;
  } else if(m==3 || m==4 || m==5){
    float strength=m==3?.85:(m==4?.21+uBrake*.92:.12+uNight*.96);
    if(uVehicle){
      if(uCoat){
        vec2 lens=trimCoord(vDamage.xyz)*vec2(111.,175.);
        vec2 aa=1.-smoothstep(vec2(.19),vec2(.62),fwidth(lens));
        c*=1.+dot(aa*cos(lens*6.283),vec2(.059,.081));
      }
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
    // Keep one interior per bay, anchored in the building UVs rather than
    // slicing a window at an arbitrary world-grid boundary.
    float face=dot(floor(n.xz*7.+.5),vec2(17.,23.));
    float shade=hash(id+face+floor(dot(vPos.xz,n.xz)*.5));
    bool flatWall=m==14;
    bool shop=m==12;
    float margin=shop?.027:(m==11?.08:.16);
    float bot=shop?.05:(m==11?.19:.24);
    bool glass=!flatWall && f.x>margin && f.x<1.-margin && f.y>bot && f.y<.82;
    c*=.92+.08*smoothstep(.0,.9,vUv.y);
    if(glass){
      float sid=hash(id+vec2(39.,11.)+face);
      float angle=dot(view.xz,vec2(n.z,-n.x));
      vec2 room=f+vec2(angle,-view.y)*.205;
      float blind=1.-smoothstep(.015,.041,abs(f.x-.5)-.2-.21*sid);
      float curtain=.55+.45*blind;
      float sill=1.-.44*smoothstep(.66,.826,room.y);
      float depth=.60+.40*smoothstep(.008,.13,min(room.x-margin,1.-margin-room.x));
      c=mix(vec3(.091,.164,.22),vec3(.43,.617,.73),.35*shade+.65*smoothstep(.02,.62,refl.y));
      c*=(.74+.28*f.y)*sill*depth;
      gloss=.10+fres*.31;
      if(shade>.62 || (shop && sid>.29)){
        vec3 lamp=mix(vec3(1.,.607,.281),vec3(1.,.87,.632),sid);
        if(sid<.145)lamp=vec3(.633,.81,.966);
        float interior=sill*curtain*depth*(.74+sid*.25);
        if(room.y<.37&&room.x>.20&&room.x<.38+sid*.32)interior*=.41;
        emit=lamp*interior*max(uNight,uAmber*.35)*(shop?1.14:.97);
      }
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
    vec2 wall=vec2(dot(vPos.xz,vec2(n.z,-n.x)),vPos.y);
    vec2 plaster=texture(uGrain,wall*vec2(.043,.011)).rg-.5;
    c*=.989+.052*plaster.x+.069*plaster.y;
    if(!glass)c*=.85+.15*smoothstep(0.,.56,vUv.y);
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
    vec2 leaf=texture(uGrain,(vPos.xz+vPos.y*.52)*.067).rg;
    c*=.78+.20*leaf.g+.20*leaf.r;
    c*=mix(vec3(.73,.84,.92),vec3(1.17,1.08,.89),n.y*.5+.5);
    ndl=.20+.80*ndl;ambient=1.;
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
    float a=m==22?.84*(1.-smoothstep(.035,.48,edge)):.93*(1.-smoothstep(.19,.99,length(q)));
    outColor=vec4(.018,.021,.028,a*(m==23?1.-uBrake:1.));
    return;
  } else if(m==16) {
    // Soft contact shadow. Its geometry follows each vehicle's pitch.
    float a=1.-smoothstep(.23,.5,length((vUv-.5)*vec2(.9,1.)));
    outColor=vec4(.035,.04,.055,.69*a*(1.-uBrake));
    return;
  } else if(m==17) {
    emit=c*(.63+.17*sin(uTime*3.));
  }
  if(uDistrict&&dist<82.&&abs(n.y)<.67&&(m==0||m==14||(m>=10&&m<=13&&gloss==0.))){
    // World-anchored render and wind-driven rain on masonry, without baking
    // a repeating stain into every copy of an apartment facade.
    vec2 wall=vec2(dot(vPos.xz,vec2(n.z,-n.x)),vPos.y);
    vec2 streak=texture(uGrain,wall*vec2(.018,.0011)).rg-.5;
    float plaster=texture(uGrain,wall*.235).b-.5;
    float runOff=smoothstep(.045,.33,streak.g+.21*streak.x);
    float strength=1.-smoothstep(36.,82.,dist);
    c*=1.+strength*(.104*plaster+.063*streak.x-(.044+.096*uRain)*runOff);
  }
  if(uDentCount>0 && (m==0 || m==1 || m==6)){
    float wear=vDamage.w;
    float bare=abradedPaint(vDamage.xyz,wear);
    c=mix(c,c*vec3(.69,.70,.74),smoothstep(.045,.52,wear)*.45);
    c=mix(c,vec3(.55,.57,.57),bare*.90);
    gloss=mix(gloss,.12,bare);
    spec=mix(spec,.38,bare);
  }
  vec3 amb=mix(vec3(.58,.685,.80),vec3(.60,.544,.634),uAmber);
  amb=mix(amb,vec3(.205,.266,.398),uNight);
  vec3 direct=mix(vec3(.72,.605,.441),vec3(1.03,.51,.22),uAmber);
  direct=mix(direct,vec3(.128,.154,.241),uNight);
  direct*=1.-.68*uRain;
  amb+=vec3(.062,.063,.05)*uRain*(1.-uNight);
  vec3 bounce=vec3(.112,.084,.058)*max(0.,.50-n.y)*(1.-uNight);
  // Broad light from the windscreen. The dash overhang shades the
  // footwell and the driver's arms lie inside the roof's penumbra.
  bool inside=uCabin&&!uVehicle&&m!=1;
  if(inside){
    float shelter=smoothstep(.25,.68,view.y*dist);
    float rim=mix(.29,1.,smoothstep(.48,1.12,dist));
    direct*=rim*(1.-.73*shelter);
    ambient*=.94-.37*shelter;
    amb+=vec3(.018,.033,.052)*(1.-shelter)*uNight;
    gloss*=m==6?.89:.78;
    if(m==0&&dist<.61)c*=1.+.055*(texture(uGrain,trimCoord(vDamage.xyz)*3.8).r-.5);
  }
  vec3 lit=c*(amb*ambient*(.83+.18*n.y)+bounce+direct*ndl*shadow);
  if(gloss>0.){
    if(uVehicle||(uCabin&&m==1)){
      float blur=m==2||m==43?.65:(m==1?(uCoat||uCabin?.76:1.25):1.6);
      vec3 env=streetLight(refl,blur);
      if(m==2)env*=vec3(.83,.93,1.);
      if(m==43)env*=mix(vec3(1.29,.84,.44),vec3(1.25,.99,.69),fres);
      lit=mix(lit,env*(.78+.22*shadow),gloss);
      float alignment=max(0.,dot(refl,uSun));
      float shine=.69*pow(alignment,430.)+.13*pow(alignment,34.);
      if((uCoat||uCabin)&&m==1){
        float flip=pow(1.-abs(dot(view,n)),2.);
        lit+=c*(1.-uNight)*(.044+.139*flip)+vec3(.126,.157,.194)*pow(max(0.,refl.y),4.)*(1.-uNight);
      }
      lit+=spec*shadow*shine*vec3(1.,.94,.82)*(1.-uNight*.9)*(1.-uRain*.84);
      if(m==1){
        if(uVehicle)lit*=.73+.27*smoothstep(.16,.69,vDamage.y);
        lit+=vec3(.095,.126,.172)*pow(fres,1.9)*(1.-uNight*.5);
      }
    }else{
      vec3 environment=chrome(refl);
      if(inside){
        float window=smoothstep(-.71,.18,refl.y);
        environment*=.39+.46*window;
        environment+=vec3(.13,.145,.15)*pow(max(0.,dot(refl,view)),19.)*(1.-uNight);
      }
      if(m==20&&wet>.01&&dist<54.)environment=streetLight(refl,water?1.2:3.);
      lit=mix(lit,environment*(.68+.32*shadow),gloss);
      float specular=pow(max(.0,dot(refl,uSun)),water?165.:m==20?26.:80.);
      lit+=spec*shadow*specular*vec3(1.,.91,.76)*(1.-uNight*.8)*(1.-.85*uRain);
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
    float throwFade=(.63+.29*exp(-lateral*lateral/(.35+.025*spread*spread)))*(1.-.51*smoothstep(3.,22.,spread));
    lit+=max(uNight,uRain*.48)*min(c,vec3(.64))*vec3(.974,.99,1.)*head*uLights*throwFade;
    // A short pool under each rear lamp follows the actual bumper on wet
    // pavement, including raised roads. Keep it off the deck below a bridge.
    float behind=-ahead-uCarShape.x;
    if(!uVehicle && behind>-.09 && behind<5. && dy<.55 && n.y>.70){
      float stain=smoothstep(-.09,.18,behind)*exp(-behind*(1.28-uRain*.83));
      stain*=exp(-lateral*lateral*(5.-2.*uRain))*(1.-smoothstep(.18,.55,dy));
      vec3 tail=vec3(.33,.021,.009)*(.45+1.21*uCarShape.z);
      tail+=vec3(.175,.18,.194)*uCarShape.w;
      lit+=tail*stain*uLights*(uNight+.64*uRain);
    }
    if(dist<135.)lit+=lightsAt(c,n,view,refl,wet,gloss)*max(uNight,max(.57*uRain,.31*uAmber))*(1.-smoothstep(99.,135.,dist));
  }
  lit+=emit;
  float fog=1.-exp(-dist*(m==21?.00058:.00121)*(1.+uRain*1.8+uAmber*.46));
  fog*=.91;
  vec3 fogColor=mix(uHorizon,uSky,.154);
  float forward=pow(max(0.,dot(-view,uSun)),8.);
  fogColor+=vec3(.24,.115,.034)*forward*uAmber;
  if(m==21)fogColor=mix(fogColor,vec3(.38,.56,.68)*(1.-uNight*.64),.43-.33*uAmber);
  lit=mix(lit,fogColor,fog);
  // Opaque RGB goes straight to the canvas on low power. The offscreen
  // pass uses alpha to distinguish light sources and reflecting surfaces.
  float energy=max(emit.r,max(emit.b,emit.g));
  outColor=vec4(lit,wet>.04?.31+wet*.68:min(.24,energy*.194));
}
`
