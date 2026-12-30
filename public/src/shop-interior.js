// Integer UV bands carry the room type and bay number. Fractional UVs locate
// the front pane so the room and its nearer furnishings move at different rates.
export function shopGlass(mesh,p,l,r,bottom,top,depth,tint,family,seed=0,bays=1){
  if(r-l<.06||top-bottom<.06)return
  const id=Math.abs(Math.floor(seed))%16,n=Math.min(12,Math.max(1,Math.round(bays)))
  mesh.quad(p(l,bottom,depth),p(r,bottom,depth),p(r,top,depth),p(l,top,depth),tint,45,
    id+n-.002,family+.998,id+.002,family+.002)
}
// Four narrow returns recess the glass behind a sill and lintel. This adds
// depth at grazing angles without extending furniture onto the footpath.
export function windowReveal(m,p,l,r,low,high,back,lip){
  m.quad(p(l,low,lip),p(l,low,back),p(l,high,back),p(l,high,lip),'#736e63')
  m.quad(p(r,low,back),p(r,low,lip),p(r,high,lip),p(r,high,back),'#89877b')
  m.quad(p(l,low,lip),p(r,low,lip),p(r,low,back),p(l,low,back),'#bcb8a8',6)
  m.quad(p(l,high,back),p(r,high,back),p(r,high,lip),p(l,high,lip),'#504f47')
}
export function roomFamily(kind){
  if(['dining','grill','pub','cafe','chicken'].includes(kind))return 0
  if(['health','property','office','salon'].includes(kind))return 2
  return 1
}
export const shopInterior=`
float shopRect(vec2 p,vec2 a,vec2 b,float aa){
  vec2 s=smoothstep(a-aa,a+aa,p)*(1.-smoothstep(b-aa,b+aa,p));
  return s.x*s.y;
}
void shopWindow(vec3 n,vec3 view,inout vec3 c,inout vec3 emit,inout float gloss){
  vec2 pane=fract(vUv);
  float bay=floor(vUv.x),family=floor(vUv.y);
  // A single ray-box intersection finds the first visible wall. Angled views
  // see the returns and the floor, while a head-on view reaches the back wall.
  float facing=clamp(dot(n,view),.025,1.);
  vec2 right=vec2(n.z,-n.x);
  vec2 slope=-vec2(dot(view.xz,right),view.y)*vec2(1.04,1.34)/facing;
  vec2 toward=step(vec2(0.),slope);
  vec2 times=abs(toward-pane)/max(abs(slope),vec2(.0001));
  float t=min(1.,min(times.x,times.y));
  vec3 at=vec3(pane+slope*t,t);
  float seed=hash(vec2(bay+2.7,family+.31));
  float aa=clamp(max(fwidth(vUv.x),fwidth(vUv.y))*.58,.002,.055);
  bool dining=family<.5,retail=family>.5&&family<1.5,upper=family>2.5;
  vec3 plaster=mix(vec3(.64,.59,.50),c,.26);
  float cool=retail?.46:upper?.35:family>1.5?.58:.08;
  vec3 lamp=mix(vec3(1.,.705,.428),vec3(.83,.923,.908),cool+seed*.14);
  vec3 timber=mix(vec3(.264,.159,.108),vec3(.42,.305,.217),seed);
  float lightSource=0.;
  vec3 room;
  if(times.y<t+.0002&&times.y<.9999){
    if(slope.y>0.){
      room=mix(plaster,vec3(.81,.802,.724),.54);
      vec2 ceiling=at.xz;
      float strip=shopRect(ceiling,vec2(.17,.43),vec2(.83,.51),aa)
                +shopRect(ceiling,vec2(.24,.84),vec2(.76,.88),aa);
      lightSource=strip*.91;
      room=mix(room,lamp,strip);
    }else{
      vec2 tile=at.xz*vec2(5.,7.);
      vec2 line=smoothstep(vec2(.023),vec2(.06)+aa,abs(fract(tile)-.5));
      float floorTint=hash(floor(tile)+bay);
      room=mix(vec3(.33,.312,.273),vec3(.482,.448,.374)*(.93+.14*floorTint),line.x*line.y);
    }
  }else{
    bool back=t>.9998;
    vec2 wall=back?at.xy:vec2(at.z,at.y);
    room=plaster*(back?.91:.74+.19*(1.-at.z));
    float dado=1.-smoothstep(.28-aa,.28+aa,wall.y);
    room=mix(room,dining?timber:plaster*.62,dado);
    if(back&&!upper){
      if(dining){
        vec2 menu=vec2(fract(wall.x*3.),wall.y);
        float board=shopRect(menu,vec2(.09,.56),vec2(.91,.82),aa);
        float rows=shopRect(menu,vec2(.18,.61),vec2(.69,.642),aa)
                 +shopRect(menu,vec2(.18,.72),vec2(.80,.76),aa);
        room=mix(room,vec3(.263,.265,.218),board*.9);
        room=mix(room,lamp*.95,rows);
        lightSource+=.16*rows;
      }else if(retail){
        vec2 rack=vec2(fract(wall.x*6.+seed),fract(wall.y*3.8));
        float shelf=shopRect(wall,vec2(.035,.17),vec2(.965,.767),aa);
        float item=shopRect(rack,vec2(.12,.092),vec2(.77,.66),min(aa*3.,.12));
        float pack=hash(vec2(floor(wall.x*6.+seed)+bay,floor(wall.y*3.8)));
        vec3 goods=mix(vec3(.684,.382,.253),vec3(.331,.527,.484),pack);
        room=mix(room,goods,item*shelf);
        room=mix(room,vec3(.74,.689,.564),shelf*(1.-smoothstep(.08,.16,rack.y)));
      }else{
        float frame=shopRect(wall,vec2(.24,.49),vec2(.77,.81),aa);
        float print=shopRect(wall,vec2(.262,.514),vec2(.749,.784),aa);
        room=mix(room,timber,frame);
        room=mix(room,mix(vec3(.83,.803,.685),vec3(.546,.65,.600),smoothstep(.56,.71,wall.y)),print);
      }
    }
    if(!back){
      float recess=shopRect(wall,vec2(.19,.38),vec2(.68,.79),aa);
      float inner=shopRect(wall,vec2(.22,.413),vec2(.65,.758),aa);
      room=mix(room,timber,recess);
      room=mix(room,mix(plaster,vec3(.37,.54,.52),.46),inner);
      float slats=(1.-smoothstep(.10,.17,fract(wall.x*26.)))*dado;
      room*=1.-.15*slats;
      float sconce=shopRect(wall,vec2(.07,.69),vec2(.098,.827),aa);
      lightSource+=sconce*.85;
    }
    float strip=shopRect(wall,vec2(.14,.894),vec2(.85,.912),aa);
    lightSource+=strip*(upper?.22:.69);
    float wash=exp(-3.9*length((wall-vec2(.51,.87))*vec2(1.,1.28)));
    float skirting=shopRect(wall,vec2(0.,.006),vec2(1.,.043),aa);
    room=mix(room,timber*.72,skirting);
    room=room*(.78+.28*wash)+lamp*wash*.091;
  }
  // Furniture stands in front of the back wall but behind the physical
  // display pieces and the mullions drawn in the street mesh.
  const float depth=.41;
  vec2 nearPane=pane+slope*depth;
  if(t>depth&&!upper){
    nearPane.x=mix(nearPane.x,1.-nearPane.x,step(.5,seed));
    float top=shopRect(nearPane,vec2(.14,.30),vec2(.78,.345),aa);
    float legs=shopRect(nearPane,vec2(.20,.08),vec2(.244,.30),aa)
              +shopRect(nearPane,vec2(.685,.08),vec2(.73,.30),aa);
    if(dining){
      float chair=shopRect(nearPane,vec2(.072,.14),vec2(.135,.37),aa)
                 +shopRect(nearPane,vec2(.796,.14),vec2(.861,.37),aa);
      room=mix(room,timber*.72,clamp(chair+legs,0.,1.));
      room=mix(room,vec3(.749,.585,.412),top);
      float cup=shopRect(nearPane,vec2(.44,.344),vec2(.476,.398),aa);
      room=mix(room,vec3(.85,.826,.733),cup);
    }else{
      float counter=shopRect(nearPane,vec2(.17,.10),vec2(.765,.31),aa);
      room=mix(room,retail?timber:vec3(.34,.415,.391),counter);
      room=mix(room,plaster*1.08,top);
    }
  }
  if(upper){
    float end=.50+.38*seed;
    float blind=shopRect(pane,vec2(.011,end),vec2(.989,.985),aa);
    float slat=.79+.19*smoothstep(.19,.67,fract(pane.y*13.));
    room=mix(room,plaster*slat,blind*.86);
    lightSource*=1.-blind*.84;
  }
  float operating=upper?smoothstep(.34,.45,seed):.86+.14*seed;
  float inward=.89+.11*(1.-t);
  c=room*inward;
  emit=room*lamp*(.17+.76*uNight+.12*uRain)*operating;
  emit+=lamp*lightSource*(.45+.57*uNight)*operating;
  gloss=.066+.265*pow(1.-facing,3.)+.052*uRain;
}
`
