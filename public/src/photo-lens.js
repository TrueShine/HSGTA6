import {clamp} from './math.js'

// Camera settings are local to the shot. A negative distance asks the
// depth pass to focus on the exact pixel picked on the finished view.
export function lensFocus(camera,p,manual){
  if(manual)return -1
  const [x,y,z]=camera.eye,[tx,ty,tz]=camera.target
  const dx=tx-x,dy=ty-y,dz=tz-z
  const depth=(dx*(p.x-x)+dy*(p.y+(p.walking?1:.72)-y)+dz*(p.z-z))/Math.hypot(dx,dy,dz)
  return depth>1.4&&Number.isFinite(depth)?depth:-1
}
export function zoomLens(fov,zoom){
  return 2*Math.atan(Math.tan(fov*.5)/clamp(zoom,.75,2.5))
}
export const photoGLSL=`
uniform vec4 uLens;
uniform vec2 uAim;
// A fixed Vogel disc samples the actual scene rather than blurring a flat
// screenshot. Reject in-focus foreground at a distant silhouette.
vec3 lensBlur(vec3 c,float z){
  if(uLens.x<=0.)return c;
  float f=uLens.w<0.?linearZ(uAim):uLens.w;
  f=min(f,350.);
  float coc=smoothstep(.09,.91,abs(1.-f/z));
  float radius=coc*uLens.x*min(14.,.0125/uPixel.y);
  if(radius<.52)return c;
  vec3 sum=c*c;
  float weight=1.;
  vec2 angle=vec2(1.,0.);
  const mat2 turn=mat2(-.737369,.67549,-.67549,-.737369);
  for(int i=0;i<28;i++){
    angle=turn*angle;
    vec2 at=uv+uPixel*radius*angle*sqrt((float(i)+.5)/28.);
    float d=linearZ(at);
    float confidence=z>f?smoothstep(.05,.55,1.-f/d):1.;
    vec3 tap=textureLod(uImage,at,0.).rgb;
    float point=smoothstep(.70,.97,max(tap.r,max(tap.g,tap.b)));
    float w=confidence*(1.+2.2*point);
    sum+=tap*tap*w;
    weight+=w;
  }
  return mix(c,sqrt(sum/weight),smoothstep(.45,1.95,radius));
}
vec3 printGrade(vec3 color){
  if(uLens.y!=0.){
    float gain=exp2(uLens.y);
    color=color*gain/(1.+(gain-1.)*clamp(color,0.,1.));
  }
  if(uLens.z<.5)return color;
  float l=clamp(dot(color,vec3(.223,.695,.082)),0.,1.);
  float toe=1.-smoothstep(.03,.57,l);
  float high=smoothstep(.27,.96,l);
  if(uLens.z<1.5){
    // Cool shadow tint, restrained warm highlights.
    color=mix(vec3(l),color,.87)+toe*vec3(-.028,.040,.073)+high*vec3(.105,.023,-.061);
    return (color-.39)*1.10+.39;
  }
  if(uLens.z<2.5){
    return mix(vec3(l),color,.91)*vec3(1.067,.994,.878)+vec3(.039,.014,.012)+toe*vec3(.005,.006,.032);
  }
  float silver=l+(l-.50)*l*(1.-l)*.97;
  return vec3(silver)*vec3(.979,.998,1.02)+.024*toe;
}
`
