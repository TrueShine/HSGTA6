// The cockpit and camera use the same driver-eye frame, including body roll and pitch.
import {specs} from './actors.js'
import {cabinProfile,cabinSides} from './cockpit-trim.js'
import {isSpecial} from './fleet.js'

const seatAxes=new Float32Array(9)
export function bindWindscreen(gl,u,seat,type,time){
  if(!seat||!Object.hasOwn(specs,type)||isSpecial(type)){
    gl.uniform4f(u.uGlassShape,0,0,0,0)
    return
  }
  const spec=specs[type],kind=cabinProfile(type,spec.height)
  const low=kind==='track'||kind==='m4'||kind==='roadster',bus=kind==='bus'
  // The feet and heads of the two A-pillars in cockpit-trim.tub.
  const [left,right]=cabinSides(type,spec.width)
  gl.uniform3f(u.uGlassEdges,-left,right-left,type==='sport'?0:1)
  gl.uniform4f(u.uGlassShape,spec.width,low?-.410:-.425,bus?.67:low?.34:.47,
    (bus?-1.12:low?-1.27:-1.16)+.04)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)seatAxes[3*i+j]=seat[4*i+j]
  gl.uniformMatrix3fv(u.uGlassSeat,false,seatAxes)
  gl.uniform4f(u.uGlassOriginTime,seat[12],seat[13],seat[14],time)
}

export const windscreenGLSL=`
uniform vec4 uGlassShape,uGlassOriginTime;
uniform mat3 uGlassSeat;
uniform vec3 uGlassEdges;
vec3 glassHash(vec2 tile){
  vec3 h=fract(vec3(tile.xyx)*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yxz+33.33);
  return fract((h.xxy+h.yzz)*h.zyx);
}
// Moving rubber and two crossing times for the most recent pass over this bead.
vec3 glassWiper(vec2 p,float radius,float arc,float phase,float pixel){
  float home=.08,travel=.34,cycle=2.35;
  float swing=clamp(1.-abs(phase/travel-1.),0.,1.);
  float angle=home+arc*(.5-.5*cos(3.141593*swing));
  vec2 direction=vec2(cos(angle),sin(angle));
  float along=dot(p,direction),crosswise=dot(p,vec2(-direction.y,direction.x));
  float arm=length(vec2(along-clamp(along,0.,radius*.64),crosswise));
  float blade=length(vec2(along-clamp(along,radius*.31,radius),crosswise));
  float rubber=max(1.-smoothstep(.005,.006+pixel,arm),1.-smoothstep(.009,.010+pixel,blade));
  float ridge=(1.-smoothstep(.0015,.0023+pixel,abs(crosswise-.006)))*
              smoothstep(radius*.34,radius*.38,along)*(1.-smoothstep(radius*.95,radius,along));
  float theta=(atan(p.y,p.x)-home)/arc,r=length(p);
  float sector=smoothstep(.0,.025,theta)*(1.-smoothstep(.975,1.,theta))*
               smoothstep(radius*.29,radius*.33,r)*(1.-smoothstep(radius*.97,radius*1.01,r));
  float outward=acos(clamp(1.-2.*theta,-1.,1.))*travel/3.141593;
  float elapsed=cycle*min(fract(phase-outward),fract(phase-(2.*travel-outward)));
  return vec3(sector*(1.-smoothstep(.07,1.58,elapsed)),rubber,ridge);
}
// One fixed patch of glass carries each bead. Water gains volume, slips a few
// millimetres down the pane, then fresh beads form at different rates.
vec3 glassBeads(vec2 p,vec2 density,float time,float wet,float pixel){
  vec2 cell=p*density;
  vec3 seed=glassHash(floor(cell));
  float age=fract(time*(.10+seed.y*.17)+seed.x*8.);
  float radius=(.042+.128*seed.y)*smoothstep(.01,.38,age)*(1.-smoothstep(.84,1.,age));
  vec2 centre=.24+.52*seed.xz;
  centre.y-=.17*smoothstep(.52,.85,age)*seed.y;
  vec2 d=(fract(cell)-centre)*vec2(1.,.89);
  float edge=pixel*density.x*.64,dist=length(d);
  float mask=(1.-smoothstep(max(0.,radius-edge),radius+edge,dist))*
             smoothstep(.018,.052,radius)*smoothstep(.02,.50,wet);
  return vec3(d/max(radius,.022)*mask,mask);
}
// Project a faint reflection of the real dashboard back onto the glass.
// The plane and eye both rotate with the car. No screen-fixed decal, no
// extra world draw, and offscreen samples simply fall back to clear glass.
vec3 windscreenFilm(vec3 c,vec3 hit,vec3 ray,vec3 eye,float rake,float v,float edge,vec2 p,float pixel){
  float visor=smoothstep(.635,.965,v);
  float border=1.-smoothstep(.022,.05,edge);
  float dots=1.-smoothstep(.008,.021,abs(edge-.052));
  vec2 lattice=fract(p*162.)-.5;
  float frit=dots*(1.-smoothstep(.13,.32,length(lattice)))*(1.-smoothstep(.0015,.0046,pixel));
  c*=mix(vec3(.978,.997,.998),vec3(.66,.79,.82),visor*(1.-uNight*.54));
  c=mix(c,vec3(.062,.075,.083),clamp(frit*.79+border*.93,0.,1.));
  if(v<.53&&v>.036){
    vec3 bounce=reflect(ray,normalize(vec3(0.,-rake,1.)));
    vec3 source=hit+max(0.,hit.y+.344)/max(.01,-bounce.y)*bounce;
    vec3 frame=(uGlassSeat*(source-eye))*uWorld;
    if(frame.z>.18&&source.z<-.52&&source.z>-1.22){
      vec2 at=.5+.5*frame.xy/(frame.z*uSlope);
      float inset=min(min(at.x,1.-at.x),min(at.y,1.-at.y));
      if(inset>0.&&linearZ(at)<1.75){
        vec3 detail=textureLod(uImage,at,0.).rgb;
        float veil=smoothstep(.0,.074,inset)*(1.-smoothstep(.32,.53,v));
        c+=detail*(.065+.018*uNight)*veil*(1.-c);
      }
    }
  }
  return c;
}
vec3 windshield(vec3 color,float z){
  if(uGlassShape.x<=0.||(uRain<.015&&uGlassEdges.z<.5))return color;
  vec3 ray=(uWorld*vec3((uv*2.-1.)*uSlope,1.))*uGlassSeat;
  vec3 origin=(uEye-uGlassOriginTime.xyz)*uGlassSeat;
  float bottom=uGlassShape.y,roof=uGlassShape.z,nose=uGlassShape.w;
  float rake=(-.40-nose)/(roof-bottom);
  float denominator=ray.z-rake*ray.y;
  if(ray.z>=-.015||denominator>=-.025)return color;
  float depth=(nose+rake*(origin.y-bottom)-origin.z)/denominator;
  if(depth<=.02||z<=depth+.008)return color;
  vec3 hit=origin+depth*ray;
  float v=(hit.y-bottom)/(roof-bottom),taper=1.-.08*v;
  float x=hit.x/taper+uGlassEdges.x,span=uGlassEdges.y;
  if(v<=0.||v>=1.||x<=.028||x>=span-.028)return color;
  float height=length(vec2(roof-bottom,-.40-nose));
  // Use coordinates on the sloping glass itself, measured from its lower left.
  vec2 p=vec2(hit.x+uGlassEdges.x,v*height);
  float pixel=max(.00045,max(fwidth(p.x),fwidth(p.y))*.59);
  if(uGlassEdges.z>.5){
    float edge=min(min(x,span-x),min(v,1.-v)*height);
    color=windscreenFilm(color,hit,ray,origin,rake,v,edge,p,pixel);
  }
  if(uRain<.015)return color;
  float time=uGlassOriginTime.w,phase=fract(time/2.35);
  vec3 driver=glassWiper(p-vec2(span*.113,-.013),min(span*.50,height*.95),1.78,phase,pixel);
  vec3 passenger=glassWiper(p-vec2(span*.544,-.010),min(span*.435,height*.87),1.52,phase,pixel);
  float wiped=max(driver.x,passenger.x),wet=uRain*(1.-.965*wiped);
  vec3 beads=glassBeads(p,vec2(21.,25.),time,wet,pixel);
  beads+=.49*glassBeads(p+vec2(.127,.093),vec2(41.,47.),time*.81,wet,pixel);
  float cover=min(beads.z,1.);
  if(cover>.008){
    vec2 shift=beads.xy*min(vec2(.004),uPixel*3.2);
    vec2 at=clamp(uv+shift,vec2(.001),vec2(.999));
    if(linearZ(at)>depth+.01)
      color+=(textureLod(uImage,at,0.).rgb-textureLod(uImage,uv,0.).rgb)*.63;
    color*=1.-.102*cover;
    float glint=clamp(dot(beads.xy,vec2(-.47,.88)),0.,1.);
    color+=vec3(.61,.75,.86)*glint*(.15-.068*uNight);
  }
  // A faint water film catches bright skies immediately behind the two blades.
  color+=vec3(.004,.006,.008)*wiped*uRain;
  float rainOn=smoothstep(.015,.15,uRain);
  float blade=max(driver.y,passenger.y),ridge=max(driver.z,passenger.z);
  vec3 rubber=mix(vec3(.051,.059,.063),vec3(.020,.026,.032),uNight);
  return mix(color,rubber+ridge*(.094-.048*uNight),blade*.96*rainOn);
}
`
