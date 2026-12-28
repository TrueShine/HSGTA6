import {specs} from './actors.js'

const capacity=1536, vertices=6, stride=6, lifetime=24
const vertexSource=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 mark;
uniform mat4 uMatrix;
uniform float uTime;
out mediump float edge;
out mediump float ink;
void main(){
  gl_Position=uMatrix*vec4(position,1.0);
  edge=mark.x;
  ink=mark.z*(1.0-smoothstep(10.0,24.0,uTime-mark.y));
}`
const fragmentSource=`#version 300 es
precision mediump float;
in float edge;
in float ink;
out vec4 color;
void main(){
  float rubber=(1.0-smoothstep(.66,1.0,abs(edge)))
    *(.78+.22*smoothstep(.035,.13,abs(abs(edge)-.33)));
  color=vec4(.065,.069,.073,ink*rubber);
}`

const puffCount=32,puffLife=1.15
const smokeVS=`#version 300 es
uniform mat4 uMatrix;
uniform vec4 uPuffs[32];
uniform vec4 uFlow[32];
uniform vec3 uRight,uUp;
uniform float uTime;
out mediump vec2 uv;
out mediump float opacity;
out mediump float seed;
const vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(-1,1),
  vec2(-1,1),vec2(1,-1),vec2(1,1));
void main(){
  int i=gl_VertexID/6;
  vec4 puff=uPuffs[i],flow=uFlow[i];
  float age=clamp((uTime-puff.w)/1.15,0.,1.);
  uv=corners[gl_VertexID%6];
  float radius=(.22+1.03*age)*(.87+.22*flow.w);
  vec3 center=puff.xyz;
  center.xz+=flow.xy*age;
  center.y+=.18+age*(1.04+.23*flow.w);
  gl_Position=uMatrix*vec4(center+(uv.x*uRight+uv.y*uUp)*radius,1.);
  opacity=.35*flow.z*smoothstep(0.,.083,age)*(1.-smoothstep(.36,1.,age));
  seed=flow.w*6.283+age*.7;
}`
const smokeFS=`#version 300 es
precision mediump float;
in vec2 uv;
in float opacity;
in float seed;
uniform float uNight;
out vec4 color;
void main(){
  vec2 p=uv+vec2(sin(uv.y*5.+seed),cos(uv.x*5.-seed))*.095;
  float mist=1.-smoothstep(.04,1.,dot(p,p));
  color=vec4(mix(vec3(.81,.83,.84),vec3(.44,.48,.52),uNight),opacity*mist*mist);
}`

// Each rear contact patch contributes two edges, ordered left to right.
function tyreEdges(w,p){
  const spec=specs[p.type],halfTrack=(spec.rearTrack||spec.track)*.5
  const bike=p.type==='bike'
  const width=bike?.186:Math.min(.34,Math.max(.16,spec.width-(spec.rearTrack||spec.track)))
  const c=Math.cos(p.heading),s=Math.sin(p.heading)
  const x=p.x-s*spec.axleRear,z=p.z+c*spec.axleRear
  const points=[]
  for(const side of bike?[0]:[-1,1])for(const edge of [-1,1]){
    const offset=side*halfTrack+edge*width*.5
    const px=x+c*offset,pz=z+s*offset
    const lift=w.viaducts?.surface(px,pz,p.lift,p.heading)??p.lift
    if(!lift&&p.lift>1.65)return null
    points.push([px,w.height(px,pz)+lift+.065,pz])
  }
  return points
}

export class Skidmarks {
  constructor(gl,program,highQuality=()=>true){
    this.gl=gl;this.program=program;this.highQuality=highQuality;this.smokeShader=null
    this.puffs=new Float32Array(puffCount*4);this.flow=new Float32Array(puffCount*4)
    this.puffSlots=0;this.puffNext=0;this.puffTime=-Infinity
    this.segment=new Float32Array(2*vertices*stride)
    this.ribbon=this.segment.subarray(0,vertices*stride)
    this.count=0;this.next=0;this.lastTime=-Infinity
  }
  init(){
    const gl=this.gl
    this.shader=this.program(gl,vertexSource,fragmentSource)
    this.vao=gl.createVertexArray();this.vbo=gl.createBuffer()
    gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo)
    gl.bufferData(gl.ARRAY_BUFFER,capacity*this.ribbon.byteLength,gl.DYNAMIC_DRAW)
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,3,gl.FLOAT,false,stride*4,i*12)
    }
    gl.bindVertexArray(null)
  }
  update(w,p,time,warp=false){
    if(warp)this.previous=null
    if(warp||!this.highQuality())this.clearSmoke()
    if(p.walking||p.offroad||!p.drifting||p.skid<.15){this.previous=null;return}
    const last=this.previous,d=last?Math.hypot(p.x-last.x,p.z-last.z):0
    if(last&&time-last.time<.25&&d<.45)return
    const points=tyreEdges(w,p)
    if(!points){this.previous=null;return}
    const ink=Math.min(.66,.18+p.skid*.48)
    this.previous={x:p.x,z:p.z,lift:p.lift,type:p.type,time,ink,points}
    if(!last)return
    if(last.type!==p.type||d>5||time-last.time>.25||Math.abs(p.lift-last.lift)>1.45){
      this.clearSmoke();return
    }
    if(this.highQuality()&&p.speed>8&&p.skid>.52&&time-this.puffTime>=.064){
      if(time-this.puffTime>=puffLife)this.clearSmoke()
      this.emitSmoke(points,p,time)
    }
    let i=0
    for(let wheel=0;wheel<points.length;wheel+=2){
      for(const corner of [0,1,2,2,1,3]){
        const sample=corner<2?last:this.previous,side=corner%2
        const point=sample.points[wheel+side]
        this.segment[i++]=point[0];this.segment[i++]=point[1];this.segment[i++]=point[2]
        this.segment[i++]=side*2-1;this.segment[i++]=sample.time;this.segment[i++]=sample.ink
      }
    }
    if(!this.vao)this.init()
    const gl=this.gl
    if(time-this.lastTime>=lifetime){this.next=0;this.count=0}
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo)
    const wheels=points.length/2,offset=this.next*this.ribbon.byteLength
    // A switch from one tyre to two may put the pair across the end of the ring.
    if(this.next+wheels>capacity){
      gl.bufferSubData(gl.ARRAY_BUFFER,offset,this.ribbon)
      gl.bufferSubData(gl.ARRAY_BUFFER,0,this.segment.subarray(this.ribbon.length))
    }else gl.bufferSubData(gl.ARRAY_BUFFER,offset,wheels===1?this.ribbon:this.segment)
    this.next=(this.next+wheels)%capacity
    this.count=Math.min(capacity,this.count+wheels)
    this.lastTime=time
  }
  clearSmoke(){
    this.puffSlots=0;this.puffNext=0;this.puffTime=-Infinity
  }
  emitSmoke(points,p,time){
    const sin=Math.sin(p.heading),cos=Math.cos(p.heading)
    for(let a=0;a<points.length;a+=2){
      const i=this.puffNext*4,side=points.length===2?0:a-1
      const seed=((this.puffNext+1)*.61803+time*.31)%1
      for(let axis=0;axis<3;axis++)this.puffs[i+axis]=(points[a][axis]+points[a+1][axis])*.5
      this.puffs[i+3]=time
      this.flow[i]=side*cos*(.24+.32*seed)-sin*.65+.16
      this.flow[i+1]=side*sin*(.24+.32*seed)+cos*.65
      this.flow[i+2]=Math.min(1,p.skid*Math.min(p.speed/14,1))
      this.flow[i+3]=seed
      this.puffNext=(this.puffNext+1)%puffCount
    }
    this.puffSlots=Math.min(puffCount,this.puffSlots+points.length/2)
    this.puffTime=time
  }
  drawSmoke(matrix,view,time,night){
    if(!this.puffSlots||time-this.puffTime>=puffLife||!this.highQuality())return 0
    const gl=this.gl
    this.smokeShader??=this.program(gl,smokeVS,smokeFS)
    const {p,u}=this.smokeShader
    gl.useProgram(p);gl.uniformMatrix4fv(u.uMatrix,false,matrix)
    gl.uniform3f(u.uRight,view[0],view[4],view[8]);gl.uniform3f(u.uUp,view[1],view[5],view[9])
    gl.uniform1f(u.uTime,time);gl.uniform1f(u.uNight,night)
    gl.uniform4fv(u['uPuffs[0]'],this.puffs,0,this.puffSlots*4)
    gl.uniform4fv(u['uFlow[0]'],this.flow,0,this.puffSlots*4)
    gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,this.puffSlots*6)
    return this.puffSlots*2
  }
  draw(matrix,time){
    if(!this.count||time-this.lastTime>=lifetime)return 0
    const gl=this.gl,{p,u}=this.shader
    gl.useProgram(p)
    gl.uniformMatrix4fv(u.uMatrix,false,matrix);gl.uniform1f(u.uTime,time)
    gl.bindVertexArray(this.vao)
    gl.drawArrays(gl.TRIANGLES,0,this.count*vertices)
    return this.count*vertices/3
  }
}
