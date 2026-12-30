// Full-screen sky for the main view. The renderer also uses the horizon colour
// for distant terrain fog. Coordinates stay on the sky sphere as the camera turns.
export const atmosphere = `
const mat2 cloudTurn=mat2(.8,-.6,.6,.8);
vec2 airNoise(vec2 p){
  vec2 cell=floor(p),f=fract(p);
  return textureLod(uGrain,(cell+f*f*(3.-2.*f)+.5)/256.,0.).rb;
}
float airGrain(vec2 p){return airNoise(p).x;}
vec3 skyGlow(vec3 ray,float h,float sunDot){
  float altitude=1.-exp(-3.65*h);
  vec3 air=mix(uHorizon,uSky,altitude);
  float facing=max(sunDot,0.);
  float belt=exp(-19.*abs(h-.115));
  air+=vec3(.046,.008,.022)*belt*uAmber*(1.-facing);
  vec3 warm=mix(vec3(1.,.91,.69),vec3(1.,.51,.22),uAmber);
  float halo=.052*pow(facing,5.)+.140*pow(facing,38.)+.38*pow(facing,510.);
  float daylight=(1.-smoothstep(.16,.94,uNight))*(1.-uRain*.92);
  air=mix(air,warm,min(.94,halo*1.61)*daylight);
  float radius=mix(.0082,.0125,uAmber);
  float disc=1.-smoothstep(radius*.89,radius*1.08,length(ray-uSun));
  air=mix(air,vec3(1.,.973,.85),daylight*disc);
  return air;
}
vec3 nightSky(vec3 air,vec3 ray,float h,float sunDot){
  float night=smoothstep(.46,.98,uNight)*(1.-uRain);
  if(night<=0.)return air;
  // Stereographic star coordinates have no longitude seam at the poles.
  vec2 grid=ray.xz/(1.+h)*262.;
  vec2 id=floor(grid),seed=textureLod(uGrain,(id+.5)/256.,0.).rb;
  vec2 star=fract(grid)-mix(vec2(.17),vec2(.83),seed);
  float rare=hash(id+11.4),size=.042+.09*rare;
  float aa=clamp(max(fwidth(grid.x),fwidth(grid.y))*.55,.025,.32);
  float point=1.-smoothstep(max(0.,size-aa),size+aa,length(star));
  float twinkle=.86+.14*sin(6.283185*(rare+uTime/8.));
  air+=mix(vec3(.64,.78,1.),vec3(1.,.81,.68),seed.y)
       *point*twinkle*smoothstep(.969,.993,rare)*night*smoothstep(.045,.38,h);
  air+=vec3(.13,.17,.235)*pow(max(sunDot,0.),88.)*night;
  if(sunDot>.998){
    vec3 east=normalize(vec3(uSun.z,0.,-uSun.x)+vec3(.00001,0.,0.));
    vec3 up=cross(uSun,east);
    vec2 q=vec2(dot(ray,east),dot(ray,up))/.0175;
    float r=dot(q,q);
    float limb=1.-smoothstep(.91,1.07,r);
    float diffuse=max(0.,dot(vec3(q,sqrt(max(0.,1.-r))),vec3(-.44,.30,.845)));
    float maria=.85+.15*airGrain(q*2.8+vec2(76.,16.));
    air=mix(air,mix(vec3(.21,.26,.34),vec3(.93,.941,.93)*maria,sqrt(diffuse)),limb*night);
  }
  return air;
}
vec3 cloudShade(float light,float low,float forward){
  vec3 shadow=mix(vec3(.58,.70,.79),vec3(.63,.49,.57),uAmber);
  vec3 bright=mix(vec3(1.,.986,.93),vec3(1.,.72,.48),uAmber);
  bright=mix(bright,vec3(1.,.855,.63),uAmber*forward*.65);
  shadow=mix(shadow,vec3(.315,.37,.45),uRain);
  bright=mix(bright,vec3(.68,.72,.75),uRain);
  shadow=mix(shadow,vec3(.079,.105,.17),uNight);
  bright=mix(bright,vec3(.285,.32,.398),uNight);
  return mix(shadow,bright,clamp(light,0.,1.))*(1.-low*.055);
}
vec3 cloudCap(vec2 point,vec2 centre,vec2 size){
  vec2 q=(point-centre)/size;
  float f=1.-dot(q,q);
  return vec3(q.x*.68,q.y,sqrt(max(0.,f)))*smoothstep(-.15,.21,f);
}
vec3 distantBanks(vec3 air,vec3 ray,float h,vec2 wind,float forward){
  vec2 az=ray.xz/max(length(ray.xz),.001);
  float longitude=atan(az.y,az.x)*.159154943+.5;
  float coord=longitude*11.+wind.x*.022;
  float cell=floor(coord),x=fract(coord)-.5;
  vec2 seed=textureLod(uGrain,(vec2(mod(cell,11.)+84.,93.)+.5)/256.,0.).rb;
  vec2 lobes=textureLod(uGrain,(vec2(mod(cell,11.)+31.,16.)+.5)/256.,0.).rb;
  vec2 drift=az*17.+vec2(h*11.,h*19.)+wind*.22;
  vec2 puff=airNoise(drift);
  vec2 fray=airNoise(cloudTurn*drift*3.47+28.);
  vec2 fine=airNoise(drift*9.21+19.);
  vec2 grit=(puff-.5)*.95+(fray-.5)*.55+(fine-.5)*.20;
  float base=.048+.071*seed.y;
  float top=.070+.135*seed.x;
  float lean=(lobes.x-.5)*.30;
  vec2 p=vec2(x+grit.y*.092,h+grit.x*.080);
  vec3 a=cloudCap(p,vec2(-.204,base+top*(.05+.29*lobes.y)),vec2(.181+.06*seed.x,top*(.49+.31*lobes.x)));
  vec3 b=cloudCap(p,vec2(lean,base+top*(.19+.33*lobes.y)),vec2(.17+.06*lobes.x,top*(.66+.24*lobes.y)));
  vec3 c=cloudCap(p,vec2(.185,base+top*(.08+.23*seed.y)),vec2(.17+.05*lobes.y,top*(.49+.23*seed.y)));
  vec3 normal=normalize((a*a.z+b*b.z+c*c.z)+vec3(0.,0.,.0001));
  float depth=max(a.z,max(b.z,c.z));
  float upper=smoothstep(base-.012,base+top*.68,h+grit.x*.026);
  float sides=dot(uSun,vec3(-az.y,0.,az.x));
  float relief=.41+.49*normal.y+.49*sides*normal.x+.36*grit.x;
  float light=mix(.24+.25*fray.y,relief,upper);
  vec2 fb=vec2(x-.06,h-base-top*.18)/(vec2(.28,top*.65));
  light-=.11*exp(-2.3*dot(fb,fb))*(.6+.4*fray.y);
  float alpha=smoothstep(.028,.44,depth)*smoothstep(base-.034,base+.025,p.y);
  alpha*=(1.-smoothstep(.407,.491,abs(x)))*smoothstep(.026,.11,h);
  vec3 color=cloudShade(light,1.-upper,forward);
  return mix(air,mix(uHorizon,color,.74+.13*upper),alpha*(.74-.54*uRain));
}
// Three optical-depth samples through the cloud shelf. The highest sample
// travels furthest along the ray, so lit turrets rise behind a lower grey base.
vec3 cloudLayer(vec3 air,vec2 p,vec2 lightDir,float h,float cut,float level,float forward){
  vec2 q=cloudTurn*p*1.96+vec2(7.4,21.3)+level*vec2(.25,.49);
  vec2 l=cloudTurn*q*2.13+vec2(44.,8.6);
  float broad=airGrain(p),mid=airGrain(q),billow=airGrain(l);
  float edge=airGrain(cloudTurn*l*2.36+72.);
  float ridges=1.-abs(billow*2.-1.);
  float cloud=.535*broad+.254*mid+.122*billow+.089*edge;
  float limit=cut+level*.106;
  float density=smoothstep(limit-.046,limit+.112,cloud);
  if(density<.002)return air;
  float shadow=.72*airGrain(p+lightDir*.54)+.28*airGrain(q+cloudTurn*lightDir*1.06);
  float thickness=smoothstep(limit+.014,limit+.174,cloud);
  float lit=.46+.36*level+2.8*(cloud-shadow)-.18*thickness+.13*ridges+.09*(edge-.5);
  vec3 color=cloudShade(lit,thickness,forward);
  float lining=forward*forward*(1.-thickness)*(.25+.75*level);
  color=mix(color,mix(vec3(1.,.987,.92),vec3(1.,.85,.62),uAmber),lining*.55*(1.-uNight)*(1.-uRain));
  float alpha=density*(.66+.28*level)*smoothstep(.037,.19,h);
  return mix(air,mix(color,uHorizon,.38*(1.-smoothstep(.04,.24,h))),alpha);
}
vec3 skyRadiance(vec3 ray){
  float h=max(0.,ray.y),sunDot=dot(ray,uSun),forward=max(0.,sunDot);
  vec3 air=skyGlow(ray,h,sunDot);
  if(ray.y<=.001)return air;
  air=nightSky(air,ray,h,sunDot);
  // The game clock wraps every hour. This closed wind path has equal position
  // and velocity at that boundary, including during a change of weather.
  float phase=uTime*(6.28318530718/3600.);
  vec2 wind=vec2(sin(phase),1.-cos(phase)) * vec2(5.9,4.5);
  vec2 dome=ray.xz/(.115+h);
  vec2 stream=cloudTurn*dome*2.41+wind*.49;
  vec2 silk=stream*vec2(1.12,4.07)+(airNoise(stream*.57+23.)-.5)*1.62+vec2(21.5,53.);
  float wisps=.57*airGrain(silk)+.43*airGrain(silk*2.41+9.);
  float veil=smoothstep(.50,.83,wisps)*smoothstep(.024,.30,h)*(.13-.105*uRain);
  air=mix(air,mix(vec3(.93,.949,.951),vec3(.261,.296,.372),uNight),veil);
  if(h<.48)air=distantBanks(air,ray,h,wind,forward);
  if(uRain>.001&&h<.32){
    // Virga beneath the storm deck follows a separate wind current.
    vec2 drift=ray.xz/max(length(ray.xz),.001)*13.+wind*1.48;
    float curtains=.62*airGrain(drift)+.38*airGrain(drift*2.51+11.);
    float falling=smoothstep(.39,.75,curtains)*smoothstep(.007,.063,h)*(1.-smoothstep(.07,.31,h));
    air=mix(air,mix(uHorizon,mix(vec3(.38,.445,.53),vec3(.083,.126,.212),uNight),.65),falling*uRain*.42);
  }
  if(h<=.036)return air;
  vec2 warp=(airNoise(dome*.96+wind*.31+10.)-.5)*.77;
  vec2 base=wind+vec2(29.3,14.8)+warp;
  vec2 illumination=uSun.xz-ray.xz*(.35+uSun.y*.5);
  float cutoff=.485+.014*h-.143*uRain+smoothstep(.87,.999,forward)*(.058+.095*uNight)*(1.-uRain);
  air=cloudLayer(air,base+dome*2.17,illumination,h,cutoff,.89,forward);
  air=cloudLayer(air,base+dome*1.98,illumination,h,cutoff,.49,forward);
  return cloudLayer(air,base+dome*1.78,illumination,h,cutoff,.13,forward);
}
`
