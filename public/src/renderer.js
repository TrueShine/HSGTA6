import {ID, look, multiply, ortho, projection, rng, unit, mix} from './math.js'
import * as src from './shaders.js'
import {Reflections,captureVS,captureFS} from './reflections.js'
import {specs} from './actors.js'
import {Skidmarks} from './skidmarks.js'
import {TyreDust} from './dust.js'
import {Thrusters} from './thrusters.js'
import {Rainfall} from './rainfall.js'
import {StreetLights} from './streetlights.js'
import {Optics} from './optics.js'
import {reversing} from './gauge-state.js'
import {CabinDisplays} from './rear-view.js'
import {FrameBudget} from './frame-budget.js'
import {meshBox,inView} from './view-bounds.js'

// Program-local uniform state. Shared, undamaged meshes require no uploads until
// the previous body in this pass actually had contact data.
export function damageUniforms(gl,u) {
  let previous=null,previousCount=0
  const previousValues=new Float64Array(16)
  return (damage=undefined)=>{
    const count=Math.min(4,Math.floor((damage?.length||0)/4))
    if(count!==previousCount){
      gl.uniform1i(u.uDentCount,count)
      previousCount=count
    }
    if(count){
      let changed=damage!==previous
      for(let i=0;i<count*4;i++) {
        if(previousValues[i]!==damage[i])changed=true
        previousValues[i]=damage[i]
      }
      if(changed)gl.uniform4fv(u['uDents[0]'],damage,0,count*4)
    }
    previous=count?damage:null
  }
}

function program(gl,vert,frag) {
  const p=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]) {
    const s=gl.createShader(type)
    gl.shaderSource(s,source); gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s))
    gl.attachShader(p,s);gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p))
  const u={}
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(p,i).name
    u[name]=gl.getUniformLocation(p,name)
  }
  return {p,u,damage:damageUniforms(gl,u)}
}

export const skies = [
  {id:'day',name:'맑은 오후',icon:'sun',minutes:940,sky:[.095,.40,.77],horizon:[.87,.935,.97],sun:[-.50,.68,.54],night:0,amber:.064},
  {id:'sunset',name:'노을',icon:'sunset',minutes:1125,sky:[.23,.32,.61],horizon:[1,.68,.425],sun:[-.048,.129,-.99],night:.105,amber:1},
  {id:'night',name:'한밤중',icon:'moon',minutes:1275,sky:[.016,.037,.094],horizon:[.13,.196,.335],sun:[.18,.305,-.935],night:1,amber:.03},
  {id:'rain',name:'비 오는 날',icon:'rain',minutes:1015,sky:[.22,.31,.43],horizon:[.70,.795,.846],sun:[-.24,.87,-.49],night:.31,amber:0,rain:1},
  {id:'rainnight',name:'비 오는 밤',icon:'rain',minutes:1330,sky:[.022,.053,.117],horizon:[.145,.196,.32],sun:[.22,.41,-.88],night:1,amber:.025,rain:1}
]

function grainTexture(gl) {
  const n=256, p=new Uint8Array(n*n*4), random=rng(53139)
  const noise=Array.from({length:n*n},random)
  const sample=(x,y)=>(noise[(x&255)+(y&255)*n]||0)*255
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(x+y*n)
    p[i]=sample(x,y)
    let sum=sample(x,y)*4
    for(let r=1;r<4;r++)sum+=sample(x+r,y)+sample(x-r,y)+sample(x,y+r)+sample(x,y-r)
    p[i+1]=Math.max(0,Math.min(255,127+(sum/16-127)*2.6))
    p[i+2]=random()*255;p[i+3]=255
  }
  const t=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,t)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,p)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  return t
}

// Anchor the orthographic projection on its texel grid. Small changes in the
// driver's position or look direction otherwise slide every shadow edge.
export function sunMatrix(focus,sun,size){
  const eye=focus.map((v,i)=>v+sun[i]*225)
  const matrix=multiply(ortho(70,3,475),look(eye,focus))
  for(const i of [12,13])matrix[i]=Math.round(matrix[i]*size*.5)*2/size
  return matrix
}

export class Renderer {
  constructor(canvas,atlas,world) {
    const gl=this.gl=canvas.getContext('webgl2',{antialias:true,alpha:false,depth:true,powerPreference:'high-performance',preserveDrawingBuffer:false})
    if(!gl)throw new Error('WebGL 2를 사용할 수 없습니다. 브라우저의 그래픽 가속을 켜고 다시 열어 주세요.')
    this.canvas=canvas;this.atlas=atlas;this.version=-1;this.terrain=world
    this.world=program(gl,src.worldVS,src.worldFS)
    this.depth=program(gl,src.shadowVS,src.shadowFS)
    this.sky=program(gl,src.skyVS,src.skyFS)
    this.reflections=new Reflections(gl,program(gl,captureVS,captureFS))
    this.aniso=gl.getExtension('EXT_texture_filter_anisotropic')
    this.grain=grainTexture(gl)
    this.atlasTexture=gl.createTexture()
    this.inkTile=new Float32Array(4);this.roadTexture=undefined
    this.objects=[];this.contacts=[];this.ghosts=[];this.windows=[]
    this.ghostAlpha=0;this.still=false
    this.displays=null;this.dashboard=null
    this.trails=this.makeTrails();this.filmTrails=null
    this.lights=new StreetLights()
    // The optional camera pass may exceed a small GPU's shader limits.
    try{this.optics=new Optics(gl,program)}
    catch(e){console.warn('카메라 효과를 지원하지 않아 기본 화질로 전환합니다.',e)}
    this.shadowSize=gl.getParameter(gl.MAX_TEXTURE_SIZE)>=2048?2048:1024
    this.makeShadow()
    this.light={...skies[0]}
    this.budget=new FrameBudget()
    this.fullFrame=false
    this.quality=1
    this.draws=0
    this.triangles=0
  }
  makeShadow() {
    const gl=this.gl,n=this.shadowSize
    const d=this.shadowDepth=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,d)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,n,n,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
    const frame=this.shadowFrame=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0)
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('그림자 렌더링을 시작하지 못했습니다.')
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  texture(canvas,t=this.gl.createTexture(),anisotropic=false) {
    const gl=this.gl
    gl.bindTexture(gl.TEXTURE_2D,t)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    if(anisotropic&&this.aniso)gl.texParameterf(gl.TEXTURE_2D,this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,4)
    return t
  }
  syncAtlas() {
    const gl=this.gl,atlas=this.atlas
    if(this.version===atlas.version)return
    gl.activeTexture(gl.TEXTURE0)
    if(this.version<0){
      this.texture(atlas.canvas,this.atlasTexture,true)
    }else{
      gl.bindTexture(gl.TEXTURE_2D,this.atlasTexture)
      atlas.changesSince(this.version,(x,y,w,h,patch)=>{
        gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,patch)
      })
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    this.version=atlas.version
  }
  upload(mesh) {
    const gl=this.gl
    const vao=gl.createVertexArray(),vbo=gl.createBuffer()
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
    gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.STATIC_DRAW)
    const attr=(i,n,t,b,offset)=>{
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,n,t,b,24,offset)
    }
    attr(0,3,gl.FLOAT,false,0);attr(1,3,gl.BYTE,true,12)
    attr(2,1,gl.UNSIGNED_BYTE,false,15);attr(3,3,gl.UNSIGNED_BYTE,true,16)
    attr(4,2,gl.SHORT,false,20)
    gl.bindVertexArray(null)
    return {vao,vbo,count:mesh.count,box:mesh.count>=120?meshBox(mesh):null}
  }
  dispose(mesh){
    if(!mesh)return
    const gl=this.gl
    if(mesh.tex)gl.deleteTexture(mesh.tex)
    gl.deleteBuffer(mesh.vbo);gl.deleteVertexArray(mesh.vao)
  }
  push(mesh,model=ID,shadow=true,brake=0,damage=undefined) {
    if(mesh?.count)this.objects.push({mesh,model,shadow,brake,damage})
  }
  resize() {
    const c=this.canvas
    const w=Math.max(1,c.clientWidth),h=Math.max(1,c.clientHeight)
    const base=Math.min(devicePixelRatio,1.75,Math.sqrt(2700000/(w*h)))
    const scale=this.quality?1:.76
    const k=base*scale*(this.fullFrame?1:this.budget.scale)
    if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){
      c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k))
    }
    return w/h
  }
  makeTrails(){
    const gl=this.gl
    return {skidmarks:new Skidmarks(gl,program,()=>this.quality>0),
      dust:new TyreDust(gl,program),thrusters:new Thrusters(gl,program),rain:new Rainfall(gl,program)}
  }
  updateTrails(p,model,time,warp,clip=null){
    // Scrubbing and live driving own separate ribbons, particle queues and
    // clocks. Reconstruct the recent trail on a seek, never across a cut.
    const fx=clip?(this.filmTrails??=this.makeTrails()):this.trails
    const feed=(v,m,t,reset)=>{
      fx.thrusters.update(v,m,t,reset)
      fx.skidmarks.update(this.terrain,v,t,reset)
      fx.dust.update(this.terrain,v,t,reset)
    }
    if(clip){
      if(clip.rewind||time<this.filmTime||time-this.filmTime>.15){
        fx.skidmarks.count=fx.skidmarks.next=0
        fx.rain.lastTime=-Infinity;fx.rain.count=fx.rain.next=0
        let reset=true
        for(const f of clip.history){
          if(f.time>=time)break
          if(f.time<time-2.2)continue
          feed(f.player,null,f.time,reset)
          reset=false
        }
        warp=reset
      }else if(time===this.filmTime)return fx
      this.filmTime=time
    }
    feed(p,model,time,warp)
    return fx
  }
  render(camera,player,time,weather,dt,preview=null,fx=this.trails) {
    const gl=this.gl
    if(preview){
      if(this.canvas.width!==preview.width)this.canvas.width=preview.width
      if(this.canvas.height!==preview.height)this.canvas.height=preview.height
    }
    const aspect=preview?preview.width/preview.height:this.resize()
    this.draws=0;this.triangles=0
    const {eye,target,fov}=camera
    const view=look(eye,target,camera.viewUp)
    const matrix=this.matrix=multiply(projection(fov,aspect,.11,9500),view)
    const targetLight=skies[weather],light=this.light
    const t=1-Math.exp(-dt*2.6)
    for(const key of ['sky','horizon','sun'])light[key]=light[key].map((v,i)=>mix(v,targetLight[key][i],t))
    for(const key of ['night','amber','rain'])light[key]=mix(light[key]||0,targetLight[key]||0,t)
    const sun=unit(...light.sun),x=player.x,y=player.y,z=player.z
    const focus=[x+view[2]*-12,y,z+view[10]*-12]
    const sm=sunMatrix(focus,sun,this.shadowSize)
    const shadows=this.quality>0 && light.night<.87 && light.rain<.85
    this.syncAtlas()
    const cockpit=this.dashboard&&camera.seat
    const screens=cockpit?(this.displays??=new CabinDisplays(gl)):null
    const minutes=targetLight.minutes+Math.floor(time/12)%30
    if(screens){
      screens.mapFrame(this.dashboard.canvas,this.dashboard.stamp)
      screens.instruments(player,this.dashboard.sound,minutes,time,this.quality)
    }
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND)
    gl.disable(gl.CULL_FACE)
    this.reflections.update(gl,this.objects,this.atlasTexture,x,y,z,this.quality,light)
    if(shadows){
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFrame)
      gl.viewport(0,0,this.shadowSize,this.shadowSize)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.4,2)
      const {p,u}=this.depth
      gl.useProgram(p);gl.uniformMatrix4fv(u.uMatrix,false,sm)
      for(const obj of this.objects){
        if(!obj.shadow||!inView(obj,sm))continue
        this.depth.damage(obj.damage)
        gl.uniformMatrix4fv(u.uModel,false,obj.model)
        gl.bindVertexArray(obj.mesh.vao)
        gl.drawArrays(gl.TRIANGLES,0,obj.mesh.count)
      }
      gl.disable(gl.POLYGON_OFFSET_FILL)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    }
    const film=this.optics?.begin(this.canvas.width,this.canvas.height,this.quality>0||!!camera.lens)
    gl.viewport(0,0,this.canvas.width,this.canvas.height)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    const setSky=u=>{
      gl.uniform3fv(u.uSun,sun)
      gl.uniform3fv(u.uSky,light.sky)
      gl.uniform3fv(u.uHorizon,light.horizon)
      gl.uniform1f(u.uNight,light.night)
      gl.uniform1f(u.uAmber,light.amber)
      gl.uniform1f(u.uTime,time%3600)
    }
    gl.disable(gl.DEPTH_TEST)
    gl.useProgram(this.sky.p);setSky(this.sky.u)
    gl.uniform1f(this.sky.u.uRain,light.rain)
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.grain)
    gl.uniform1i(this.sky.u.uGrain,1)
    const a=Math.tan(fov*.5),b=a*aspect
    gl.uniformMatrix3fv(this.sky.u.uBasis,false,new Float32Array([
      view[0]*b,view[4]*b,view[8]*b,view[1]*a,view[5]*a,view[9]*a,-view[2],-view[6],-view[10]
    ]))
    gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)
    gl.enable(gl.DEPTH_TEST)
    const {p,u}=this.world
    gl.useProgram(p);setSky(u)
    this.lights.bind(gl,u,this.objects,camera,player,light,this.quality)
    gl.uniformMatrix4fv(u.uMatrix,false,matrix);gl.uniformMatrix4fv(u.uShadow,false,sm)
    gl.uniform3fv(u.uEye,eye);gl.uniform3f(u.uCar,x,y,z)
    gl.uniform2f(u.uDir,Math.sin(player.heading),-Math.cos(player.heading))
    gl.uniform1f(u.uLights,player.walking?0:1)
    const size=specs[player.type]
    gl.uniform4f(u.uCarShape,size.length*.5,size.width*.35,player.braking?1:0,reversing(player)?1:0)
    gl.uniform1f(u.uRain,light.rain)
    gl.uniform1f(u.uShadows,shadows?1:0)
    const bind=(n,name,t)=>{
      gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(u[name],n)
    }
    bind(0,'uAtlas',this.atlasTexture);bind(1,'uGrain',this.grain)
    bind(2,'uDepth',this.shadowDepth);bind(4,'uRoadDetail',this.roadTexture||this.grain)
    gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_CUBE_MAP,this.reflections.texture)
    gl.uniform1i(u.uStreet,5)
    gl.uniform3fv(u.uProbe,this.reflections.origin)
    gl.uniform4fv(u.uInkTile,this.inkTile)
    bind(6,'uMirror',this.grain)
    bind(7,'uDashboard',screens?.mapWidth?screens.map:this.grain)
    bind(8,'uInstruments',screens?.allocated?screens.gauges:this.grain)
    gl.uniform3f(u.uScreens,screens?.ready?1:0,screens?.mapWidth?1:0,minutes)
    bind(3,'uGround',this.grain)
    let previous,vehicle,district,coat
    const draw=obj=>{
      const {mesh,model}=obj
      this.world.damage(obj.damage)
      if(vehicle!==!!mesh.vehicle){
        vehicle=!!mesh.vehicle
        gl.uniform1i(u.uVehicle,vehicle?1:0)
      }
      if(coat!==!!mesh.coat){
        coat=!!mesh.coat
        gl.uniform1i(u.uCoat,coat?1:0)
      }
      if(district!==!!mesh.district){
        district=!!mesh.district
        gl.uniform1i(u.uDistrict,district?1:0)
      }
      if(previous!==model){gl.uniformMatrix4fv(u.uModel,false,model);previous=model}
      // Contact meshes have no brake lights. Reuse the per-object scalar
      // for their fade when the feet leave the ground.
      gl.uniform1f(u.uBrake,obj.fade??obj.brake??0)
      if(mesh.tex){
        gl.bindTexture(gl.TEXTURE_2D,mesh.tex);gl.uniform4fv(u.uTile,mesh.tile)
      }
      gl.bindVertexArray(mesh.vao)
      gl.drawArrays(gl.TRIANGLES,0,mesh.count)
      this.draws++;this.triangles+=mesh.count/3
    }
    // Glass goes behind nearby glass but in front of the road shadows.
    // Reuse the sorted list for the small rear camera as well.
    for(const obj of this.contacts)if(obj.glazing)this.windows.push(obj)
    if(this.windows.length>1){
      const depth=({model:m})=>(m[12]-eye[0])**2+(m[14]-eye[2])**2
      this.windows.sort((a,b)=>depth(b)-depth(a))
    }
    if(screens?.ready){
      if(screens.due(camera.seat,time,this.quality)){
        screens.capture(camera.seat,time,this.quality,light,u,this.objects,this.dashboard.end,draw,this.windows)
        gl.bindFramebuffer(gl.FRAMEBUFFER,film?this.optics.render.frame:null)
        gl.viewport(0,0,this.canvas.width,this.canvas.height)
        gl.uniform3fv(u.uEye,eye)
        gl.uniformMatrix4fv(u.uMatrix,false,matrix)
        gl.uniform1f(u.uShadows,shadows?1:0)
      }
      bind(6,'uMirror',screens.mirror)
      gl.activeTexture(gl.TEXTURE3)
    }
    // The window view and all mirrors render in outdoor light. Only the
    // eye-relative cockpit parts after dashboard.end are under the roof.
    const cabinStart=cockpit&&player.type!=='sport'?this.dashboard.end:-1
    this.dashboard=null
    // Ground decals float a few cm above the road to clear painted lines.
    // Blend them after the scenery, before tyres, or the lifted plane cuts
    // a straight stripe through the sidewalls in close wheel views.
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    let groundPending=this.contacts.length>this.windows.length
    for(let i=0;i<=this.objects.length;i++){
      const obj=this.objects[i]
      if(groundPending&&(!obj||i===cabinStart||obj.mesh.vehicle)){
        gl.depthMask(false);gl.enable(gl.BLEND)
        if(film)gl.colorMask(true,true,true,false)
        for(const contact of this.contacts)if(!contact.glazing)draw(contact)
        if(film)gl.colorMask(true,true,true,true)
        gl.depthMask(true);gl.disable(gl.BLEND)
        groundPending=false
      }
      if(!obj)break
      if(i===cabinStart)gl.uniform1i(u.uCabin,1)
      if(inView(obj,matrix))draw(obj)
    }
    if(cabinStart>=0)gl.uniform1i(u.uCabin,0)
    if(film)gl.colorMask(true,true,true,false)
    gl.enable(gl.BLEND)
    if(this.ghosts.length){
      // Resolve only the nearest shell so every wheel, panel and piece of
      // glass doesn't accumulate another layer of cyan over the road.
      gl.uniform1f(u.uGhost,this.ghostAlpha)
      gl.colorMask(false,false,false,false)
      for(const obj of this.ghosts)draw(obj)
      gl.colorMask(true,true,true,!film);gl.depthFunc(gl.EQUAL);gl.depthMask(false)
      for(const obj of this.ghosts)draw(obj)
      gl.depthFunc(gl.LESS);gl.uniform1f(u.uGhost,0)
      this.ghosts.length=0
    }
    gl.depthMask(false)
    for(const obj of this.windows)if(inView(obj,matrix))draw(obj)
    const markTriangles=preview?0:fx.skidmarks.draw(matrix,time)
    if(markTriangles){this.draws++;this.triangles+=markTriangles}
    const smokeTriangles=preview?0:fx.skidmarks.drawSmoke(matrix,view,time,light.night)
    if(smokeTriangles){this.draws++;this.triangles+=smokeTriangles}
    const dustTriangles=preview?0:fx.dust.draw(matrix,view,time,light,this.quality)
    if(dustTriangles){this.draws++;this.triangles+=dustTriangles}
    const drops=preview&&preview!==this.canvas?0:fx.rain.draw(matrix,view,eye,player,time,light,this.quality,this.terrain)
    if(drops){this.draws++;this.triangles+=drops}
    const jets=preview?0:fx.thrusters.draw(matrix,view,time,light,this.quality)
    if(jets){this.draws++;this.triangles+=jets}
    gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null)
    if(film){
      gl.colorMask(true,true,true,true)
      const motion=!this.still&&!preview&&fx===this.trails
      this.optics.finish(view,b,a,eye,sun,light,this.grain,camera,player,time,motion)
      this.draws+=4;this.triangles+=4
    }
    this.objects.length=this.contacts.length=this.windows.length=0
    return matrix
  }
}
