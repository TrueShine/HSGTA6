import {smooth} from './math.js'

// The fixtures live with their district meshes. Look a little ahead of the
// camera when budgeting lights so a distant source never displaces a near one.
export const lampLimit=10,beamLimit=4
const byDistance=(a,b)=>a.distance-b.distance
export class StreetLights{
  constructor(){
    this.lamps=new Float32Array(4*lampLimit)
    this.cars=new Float32Array(4*beamLimit)
    this.directions=new Float32Array(4*beamLimit)
    this.visible=[]
    this.rink=[]
  }
  track(v,spec){
    if(v.wreck||v.fall||v.flight||v.walking||!Number.isFinite(v.y)||!v.speed&&!v.braking)return
    this.visible.push({v,spec,distance:0})
  }
  prepare(objects,camera,player,quality){
    const x=player.x+camera.fx*13,z=player.z+camera.fz*13
    const lamps=[],max=quality?lampLimit:5
    for(const light of this.rink){
      const d=Math.hypot(light.x-x,light.z-z)
      if(d<86)lamps.push({light,distance:d})
    }
    for(const {mesh} of objects){
      const tile=mesh.district
      if(!tile?.lights?.length||Math.max(Math.abs(tile.x-x),Math.abs(tile.z-z))>199)continue
      for(const light of tile.lights){
        const d=Math.hypot(light.x-x,light.z-z)
        if(d<111)lamps.push({light,distance:d})
      }
    }
    lamps.sort(byDistance)
    // Give tied sources a lit overlap, e.g. symmetric banks of arena lights.
    const range=Math.min(111,(lamps[max]?.distance??111)+12)
    this.lampCount=Math.min(max,lamps.length)
    for(let i=0;i<this.lampCount;i++){
      const {light,distance}=lamps[i],j=4*i
      this.lamps[j]=light.x;this.lamps[j+1]=light.y;this.lamps[j+2]=light.z
      this.lamps[j+3]=(light.power??1)*(1-smooth(range*.76,range,distance))
    }
    const cars=this.visible,maxCars=quality?beamLimit:2
    for(const entry of cars){
      const v=entry.v
      entry.distance=v===player?Infinity:Math.hypot(v.x-x,v.z-z)
    }
    cars.sort(byDistance)
    const limit=Math.min((cars[maxCars]?.distance??78)+9,78)
    this.carCount=0
    for(const {v,spec,distance} of cars){
      if(this.carCount>=maxCars||distance>=limit)break
      const j=4*this.carCount++
      this.cars[j]=v.x;this.cars[j+1]=v.y;this.cars[j+2]=v.z
      this.cars[j+3]=(1-smooth(limit*.72,limit,distance))*(v.braking?-1:1)
      this.directions[j]=Math.sin(v.heading);this.directions[j+1]=-Math.cos(v.heading)
      this.directions[j+2]=spec.length*.5;this.directions[j+3]=spec.width*.36
    }
    this.visible.length=0
  }
  bind(gl,u,objects,camera,player,light,quality){
    if(light.night>.11||light.rain>.01||light.amber>.32)this.prepare(objects,camera,player,quality)
    else {this.visible.length=this.lampCount=this.carCount=0}
    gl.uniform2i(u.uLightCount,this.lampCount,this.carCount)
    if(this.lampCount)gl.uniform4fv(u['uLamp[0]'],this.lamps,0,this.lampCount*4)
    if(this.carCount){
      gl.uniform4fv(u['uLightCar[0]'],this.cars,0,this.carCount*4)
      gl.uniform4fv(u['uLightAxis[0]'],this.directions,0,this.carCount*4)
    }
  }
}

// Finite cones illuminate both a wall and the adjacent road, while keeping
// oncoming headlights off the street beneath a flyover.
export const localLighting=`
uniform ivec2 uLightCount;
uniform vec4 uLamp[${lampLimit}],uLightCar[${beamLimit}],uLightAxis[${beamLimit}];
vec3 lightsAt(vec3 c,vec3 n,vec3 view,vec3 refl,float wet,float gloss){
  vec3 sum=vec3(0.);
  float up=max(n.y,0.);
  float road=up*up;
  for(int i=0;i<${lampLimit};i++){
    if(i>=uLightCount.x)break;
    vec3 delta=uLamp[i].xyz-vPos;
    float d2=dot(delta,delta);
    if(d2>=600.||delta.y<-.65||delta.y>15.)continue;
    vec3 dir=delta*inversesqrt(d2+.01);
    float flood=smoothstep(7.5,9.1,delta.y);
    float beam=smoothstep(.20-.11*flood,.69-.15*flood,dir.y);
    float falloff=(1.-smoothstep(170.,600.,d2))*(72./(42.+d2))*uLamp[i].w*(1.+1.1*flood);
    float diffuse=.81*max(0.,dot(dir,n))+.19;
    float shine=max(0.,dot(dir,refl));
    vec3 tint=vec3(1.,.78,.51);
    float spec=pow(shine,78.)*min(.62,gloss*2.);
    // The bright streak points to the physical lamp on both level and tilted ground.
    float streak=dot(normalize(dir.xz+vec2(.0001)),normalize(-view.xz+vec2(.0001)));
    streak=pow(max(streak,0.),100.)*pow(max(shine,0.),9.);
    sum+=tint*falloff*(beam*c*diffuse*1.13+spec+road*streak*(.054+wet*.57));
  }
  for(int i=0;i<${beamLimit};i++){
    if(i>=uLightCount.y)break;
    vec4 source=uLightCar[i],axis=uLightAxis[i];
    vec3 delta=vPos-source.xyz;
    if(abs(delta.y)>.95+2.7*(1.-road))continue;
    float f=dot(delta.xz,axis.xy);
    float d=abs(f)-axis.z;
    if(d<-.06||d>26.)continue;
    float s=abs(abs(dot(delta.xz,vec2(-axis.y,axis.x)))-axis.w);
    float blend=abs(source.w)*(1.-smoothstep(.32,1.6,abs(delta.y)));
    if(f>0.){
      float cone=(1.-smoothstep(.31+d*.11,1.+d*.255,s))*smoothstep(0.,.92,d)*(1.-smoothstep(4.,26.,d));
      sum+=vec3(.91,.941,1.)*blend*cone*(c*.86+.10*wet);
    }else if(road>.55&&d<6.){
      float lamp=exp(-d*(1.08-.64*wet)-s*s*(5.-wet*2.5))*(source.w<0.?1.:.45);
      sum+=vec3(.40,.025,.009)*blend*lamp;
    }
  }
  return sum;
}
`
