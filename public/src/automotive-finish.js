// Surface frequencies use model metres. Filter grooves close to a pixel wide
// so that brushed rings, weave and grain stay attached as the camera moves.
export const automotiveFinish=`
vec2 trimCoord(vec3 p) {
  vec3 local=abs(cross(dFdx(p),dFdy(p)));
  if(local.y>max(local.x,local.z))return p.xz;
  return local.x>local.z?p.zy:p.xy;
}
void trimFinish(int m,vec3 p,float fres,inout vec3 c,out float gloss,out float spec){
  vec2 uv=trimCoord(p);
  if(m==51){
    vec2 g=texture(uGrain,uv*1.47).rg-.5;
    float crease=texture(uGrain,uv*.278).g-.5;
    c*=1.+g.x*.156+g.y*.138+crease*.075;
    gloss=(.018+.065*fres)*(1.+g.x*.8);spec=.066;
  }else if(m==52){
    vec2 q=mat2(.866,.5,-.5,.866)*uv*254.;
    float fade=1.-smoothstep(.46,1.28,length(fwidth(q)));
    float weft=step(1.,mod(floor(q.x)+floor(q.y),2.));
    float s=mix(q.x,q.y,weft);
    float fibre=sin(3.14159265*fract(s));
    c*=.94+(.09*(weft-.5)+.39*(fibre-.56))*fade;
    gloss=.091+.155*fres+.057*fade*weft;spec=.25;
  }else{
    vec2 q=uv*vec2(3.2,22.);
    q.y+=noise(q*.47)*.89+noise(q*1.84)*.23;
    float grain=noise(q*vec2(1.,8.))-.5;
    float bands=sin(q.y*7.)*sin(q.y*16.+q.x);
    c*=1.+.31*grain+.17*bands*(1.-smoothstep(0.,.28,fwidth(q.y)));
    gloss=.101+fres*.149;spec=.23;
  }
}
float waterBeads(vec2 uv){
  vec2 grid=uv*vec2(122.,90.);
  vec2 cell=floor(grid),pt=fract(grid)-.5;
  float seed=hash(cell);
  pt+=(vec2(seed,hash(cell+5.31))-.5)*.58;
  float rad=.047+.115*seed;
  float d=length(pt)/rad;
  return (1.-smoothstep(.32,1.12,d))*(pt.y/rad+.31)*(1.-smoothstep(.32,.98,length(fwidth(grid))));
}
vec4 laminate(int m,vec3 refl,vec3 p,float fres,float dist){
  vec3 scene=streetLight(refl,.52);
  bool copper=m==55;
  vec3 tint=copper?vec3(.44,.235,.103):vec3(.061,.119,.134);
  vec3 film=copper?vec3(1.15,.77,.44):vec3(.86,.97,1.);
  bool rear=vUv.x>1.5;
  float z=rear?vUv.x-2.:vUv.x;
  float h=vUv.y;
  float edge=clamp(sqrt(fres)*1.32,0.,1.);
  float privacy=smoothstep(.44,.68,z);
  float visor=smoothstep(.73,1.,h);
  float border=smoothstep(.970,1.,h)+1.-smoothstep(.001,.028,h);
  float shade=(copper?.336:.246)+edge*.42+.034*uRain+.155*privacy+.114*visor+.17*border;
  tint*=1.-.32*privacy;
  vec3 col=mix(tint*(1.-uNight*.68),scene*film,.47+.39*edge);
  col*=1.-.33*visor-.23*border;
  if(rear&&dist<11.){
    float line=p.y*29.;
    float width=max(.013,fwidth(line)*.42);
    float heat=(1.-smoothstep(.016,.016+width,abs(fract(line)-.5)))*min(1.,.038/width);
    heat*=1.-smoothstep(.22,.70,width);
    col+=vec3(.13,.069,.023)*heat;
    shade+=.138*heat;
  }
  float glint=pow(max(0.,dot(uSun,refl)),365.);
  col+=vec3(1.,.92,.83)*glint*(1.-uNight)*(1.-uRain)*1.6;
  if(uRain>.03&&dist<12.){
    float beads=waterBeads(trimCoord(p));
    col+=vec3(.35,.43,.55)*beads*uRain;
    shade+=beads*.27*uRain;
  }
  return vec4(col,clamp(shade,.12,.95));
}
`
