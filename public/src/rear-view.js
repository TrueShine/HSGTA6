import {look,projection,multiply} from './math.js'
import {inView} from './view-bounds.js'

// The mirror is fixed to the windscreen, independently of the driver's head.
// The horizontal flip keeps the car on the driver's left on the mirror's left.
export function mirrorView(seat){
  const eye=[0,1,2].map(i=>seat[12+i]+seat[i]*.295+seat[4+i]*.215-seat[8+i]*.69)
  const up=[seat[4],seat[5],seat[6]]
  const target=eye.map((v,i)=>v+seat[8+i]-.058*up[i])
  const lens=projection(.375,3.58,1,156)
  lens[0]*=-1
  return {eye,matrix:multiply(lens,look(eye,target,up))}
}

export function inMirror(obj,seat,quality){
  const {model,mesh}=obj,tile=mesh.district||mesh.tile&&mesh
  // Only near terrain and locally positioned models. A panorama of the
  // entire county costs more than the few background pixels it covers.
  const x=(tile?tile.x:model[12])-seat[12],z=(tile?tile.z:model[14])-seat[14]
  const radius=tile?tile.radius||96:9
  const depth=x*seat[8]+z*seat[10]
  return depth>-radius&&depth<(quality?120:70)+radius&&
    Math.abs(x*seat[0]+z*seat[2])<depth*.72+radius*1.4
}
function surface(gl){
  const texture=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  return texture
}

export class CabinDisplays{
  constructor(gl){
    this.gl=gl
    this.width=288;this.height=80
    this.last=-Infinity;this.lastMap=-Infinity
    this.map=surface(gl)
    this.mirror=surface(gl)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,this.width,this.height)
    this.frame=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.mirror,0)
    this.depth=gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER,this.depth)
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,this.width,this.height)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.depth)
    gl.bindRenderbuffer(gl.RENDERBUFFER,null)
    this.ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  mapFrame(canvas,stamp){
    if(!canvas?.width||!canvas.height||this.lastMap===stamp)return
    this.lastMap=stamp
    const gl=this.gl
    gl.bindTexture(gl.TEXTURE_2D,this.map)
    if(canvas.width!==this.mapWidth||canvas.height!==this.mapHeight){
      this.mapWidth=canvas.width;this.mapHeight=canvas.height
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
    }else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
  }
  due(seat,time,quality){
    return this.ready&&(!this.prev||Math.hypot(this.prev[12]-seat[12],this.prev[14]-seat[14])>4||
      time<this.last||time-this.last>=1/(quality?24:10)||Math.abs(seat[10]-this.prev[10])+Math.abs(seat[8]-this.prev[8])>.081)
  }
  capture(seat,time,quality,light,u,objects,count,draw){
    const gl=this.gl,{matrix,eye}=mirrorView(seat)
    this.prev=seat;this.last=time
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame)
    gl.viewport(0,0,this.width,this.height)
    gl.clearBufferfv(gl.COLOR,0,[...light.horizon,1])
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.uniform3fv(u.uEye,eye)
    gl.uniformMatrix4fv(u.uMatrix,false,matrix)
    gl.uniform1f(u.uShadows,0)
    for(let i=0;i<count;i++){
      const obj=objects[i]
      if(inMirror(obj,seat,quality)&&inView(obj,matrix))draw(obj)
    }
  }
}
