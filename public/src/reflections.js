// WebGL cube-face coordinates, column-major. The capture only draws the nearby
// static district, never the player, other vehicles, the map or the HUD.
export const cubeFaces=[
  [0,0,1, 0,-1,0, -1,0,0], [0,0,-1, 0,-1,0, 1,0,0],
  [1,0,0, 0,0,1, 0,1,0], [1,0,0, 0,0,-1, 0,-1,0],
  [1,0,0, 0,-1,0, 0,0,1], [-1,0,0, 0,-1,0, 0,0,-1]
]
export const captureVS=`#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aMat;
layout(location=3) in vec3 aColor;
layout(location=4) in vec2 aUv;
uniform mat3 uFace;
uniform vec3 uOrigin;
out vec3 vTint;
out vec2 vUv;
flat out float vFace;
flat out int vMat;
void main(){
  vec3 p=uFace*(aPos-uOrigin);
  gl_Position=vec4(p.xy,p.z*1.01-.60,p.z);
  vMat=int(aMat);
  vTint=aColor.bgr*(.77+dot(aNormal,vec3(.14,.19,-.13)));
  vFace=dot(floor(aNormal.xz*7.+.5),vec2(17.,23.))+floor(dot(aPos.xz,aNormal.xz)*.5);
  vUv=aUv/1024.;
}`

export const captureFS=`#version 300 es
precision highp float;
in vec3 vTint;
in vec2 vUv;
flat in float vFace;
flat in int vMat;
uniform sampler2D uAtlas;
uniform vec3 uWeather;
out vec4 outColor;
float shade(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
void main(){
  float night=uWeather.x,amber=uWeather.y,rain=uWeather.z;
  float lamps=max(night,amber*.35);
  vec3 base=vTint,lit=vec3(0.);
  if(vMat>=7 && vMat<=9){
    base=texture(uAtlas,vUv/16.).rgb;
    if(vMat!=9)lit=base*(vMat==8?.78:.07+.71*night);
  }
  if(vMat>=10 && vMat<=13){
    vec2 f=abs(fract(vUv)-.5);
    if(f.x<.32 && f.y<.31){
      base=mix(base,vec3(.085,.17,.24),.83);
      float room=shade(floor(vUv)+vFace);
      if(room>.62)lit=lamps*mix(vec3(.84,.42,.15),vec3(.99,.84,.61),room);
    }
  }
  if(vMat==2)base=vec3(.12,.23,.28);
  if(vMat==3||vMat==5)lit=base*max(lamps,.29);
  if(vMat==45){
    float bay=abs(fract(vUv.x*3.)-.5);
    base=vec3(.16,.21,.24);
    lit=vec3(1.,.68,.36)*(.21+.71*lamps)*(1.-smoothstep(.40,.51,bay));
  }
  vec3 tint=mix(vec3(1.,.98,.95),vec3(1.,.71,.52),amber);
  tint=mix(tint,vec3(.20,.28,.42),night);
  tint*=mix(vec3(1.),vec3(.72,.78,.86),rain);
  outColor=vec4(base*tint+lit,1.);
}`

// A single small shared cube. Refresh one face at a time as the vehicle moves.
// Warping to another street refreshes the full view before showing the frame.
export class Reflections {
  constructor(gl,shader){
    this.shader=shader
    this.size=128
    this.origin=[];this.face=0;this.remaining=0
    const n=this.size
    this.texture=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_CUBE_MAP,this.texture)
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP,8,gl.RGBA8,n,n)
    gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    this.frame=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame)
    const depth=gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,n,n)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
    gl.bindRenderbuffer(gl.RENDERBUFFER,null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  update(gl,objects,atlas,x,y,z,quality,light){
    const pos=[x,y+1.15,z],prev=this.origin
    const d=prev.length?Math.hypot(pos[0]-prev[0],pos[1]-prev[1],pos[2]-prev[2]):Infinity
    const warp=d>20
    if(!this.remaining||warp){
      const sky=[light.night,light.amber,light.rain||0]
      // A weather change is also visible on a stationary bonnet. Hold the
      // same illumination for all six faces as the sky transitions.
      if(d<(quality?.65:3.5)&&this.sky&&sky.every((v,i)=>Math.abs(v-this.sky[i])<.066))return
      this.sky=sky
      this.remaining=6;this.origin=pos
    }
    const {p,u}=this.shader
    gl.useProgram(p)
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.uniform1i(u.uAtlas,0)
    gl.uniform3fv(u.uOrigin,this.origin)
    gl.uniform3fv(u.uWeather,this.sky)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame)
    gl.viewport(0,0,this.size,this.size)
    const district=objects.filter(o=>o.shadow&&o.mesh.district)
    do{
      const i=this.face,basis=cubeFaces[i]
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,this.texture,0)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix3fv(u.uFace,false,basis)
      for(const {mesh} of district){
        const tile=mesh.district,dx=tile.x-this.origin[0],dz=tile.z-this.origin[2]
        if(Math.max(Math.abs(dx),Math.abs(dz))>tile.radius+65||dx*basis[2]+dz*basis[8]<-tile.radius)continue
        gl.bindVertexArray(mesh.vao)
        gl.drawArrays(gl.TRIANGLES,0,mesh.count)
      }
      this.face=(i+1)%6
      this.remaining--
    }while(warp&&this.remaining>0)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.bindTexture(gl.TEXTURE_CUBE_MAP,this.texture)
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP)
  }
}
