import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Input} from '../public/src/input.js'
import {Driver} from '../public/src/driver.js'
import {UI} from '../public/src/ui.js'
import {world} from './fixture.mjs'

class Surface{
  listeners=new Map()
  addEventListener(name,fn){this.listeners.set(name,fn)}
  closest(){return this.dataset.action?this:null}
  contains(target){return target===this}
  captures=new Set()
  style={}
  dataset={}
  classList=new Set()
  setAttribute(name,value){this[name]=value}
  getBoundingClientRect(){return {left:10,top:20,width:100,height:100}}
  setPointerCapture(id){this.captures.add(id)}
  hasPointerCapture(id){return this.captures.has(id)}
  releasePointerCapture(id){this.captures.delete(id)}
  pointer(type,id,x=60,y=70){
    this['onpointer'+type]?.({pointerId:id,clientX:x,clientY:y,button:0,preventDefault(){}})
  }
  constructor(){
    this.classList.remove=this.classList.delete
    this.classList.contains=this.classList.has
    this.classList.toggle=(name,on)=>on?this.classList.add(name):this.classList.delete(name)
  }
}

function controls(t,coarse=false){
  const stick=new Surface(),knob=new Surface(),canvas=new Surface()
  knob.offsetWidth=44 // 25 px of travel inside this 100 px pad.
  const actions=[],drags=[],listeners=new Map()
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8')
  const pads=Object.fromEntries(Array.from(html.matchAll(/<button data-pad="([^"]+)"[^>]*>([^<]*)/g),([,name,label])=>{
    const pad=new Surface()
    pad.dataset.pad=name
    pad.textContent=label
    return [name,pad]
  }))
  const hud=new Surface(),root=new Surface()
  const layout={matches:coarse,addEventListener(name,fn){this.change=fn}}
  let underPointer=null
  const pointAt=button=>{underPointer=button}
  const nodes={joystick:stick,stickKnob:knob,hud,boostButton:pads.sprint,handbrake:pads.brake}
  for(const id of ['boarding','enterLabel','getIn','moveLabel','sprintLabel','slideLabel','stickHelp','speed'])nodes[id]=new Surface()
  const globals={
    window:{innerWidth:1180,innerHeight:820,matchMedia:()=>layout,addEventListener:(name,fn)=>listeners.set(name,fn)},
    HTMLButtonElement:Surface,
    document:{documentElement:root,getElementById:id=>nodes[id],elementFromPoint:()=>underPointer,
      querySelectorAll:selector=>Object.values(pads).filter(p=>selector==='[data-pad]'||p.classList.has('pressed'))}
  }
  for(const [key,value] of Object.entries(globals)){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key])
  }
  const input=new Input(canvas,id=>actions.push(id),(x,y)=>drags.push([x,y]),()=>{})
  const key=(type,code)=>listeners.get(type)({type,code,preventDefault(){}})
  return {input,stick,knob,canvas,pads,actions,drags,listeners,key,hud,pointAt,root,layout}
}

test('touch HUD stays available after a tablet switches its primary pointer on foot',t=>{
  const {input,root,layout,listeners}=controls(t)
  assert.ok(!root.classList.contains('touchControls'))
  listeners.get('pointerdown')?.({pointerType:'mouse'})
  assert.ok(!root.classList.contains('touchControls'))
  layout.matches=true;layout.change?.()
  assert.ok(root.classList.contains('touchControls'))
  listeners.get('pointerdown')({pointerType:'touch'})
  const ui=Object.assign(Object.create(UI.prototype),{p:new Driver(world,null),g:{input}})
  ui.p.interact();ui.updateControls()
  assert.ok(ui.p.walking)
  layout.matches=false;layout.change()
  listeners.get('pointerdown')({pointerType:'mouse'})
  assert.ok(root.classList.contains('touchControls'))
})

test('browser toolbar height changes preserve held movement and a new press uses the new centre',t=>{
  const {input,stick,listeners}=controls(t,true)
  stick.pointer('down',9,60,45)
  assert.equal(input.read().forward,1)
  window.innerHeight-=43
  stick.getBoundingClientRect=()=>({left:10,top:-23,width:100,height:100})
  listeners.get('resize')()
  assert.equal(input.read().forward,1)
  stick.pointer('move',9,61,45)
  assert.equal(input.read().forward,1)
  assert.ok(stick.hasPointerCapture(9))
  stick.pointer('up',9)
  stick.pointer('down',10,60,27)
  assert.equal(input.read().forward,0)
})

test('thumbstick has a radial dead zone, proportional travel and a circular limit',t=>{
  const {input,stick,knob}=controls(t)
  stick.pointer('down',3,58,72)
  assert.equal(input.read().forward,0)
  assert.equal(input.read().turn,0)
  stick.pointer('move',3,60,56)
  assert.ok(input.read().forward>.48&&input.read().forward<.51)
  assert.equal(input.read().turn,0)
  stick.pointer('move',3,160,-30)
  const {turn,forward}=input.read()
  assert.ok(Math.abs(turn-Math.SQRT1_2)<1e-8&&Math.abs(Math.hypot(turn,forward)-1)<1e-8)
  const visual=knob.style.transform.match(/-?[\d.]+/g).map(Number)
  assert.ok(Math.abs(Math.hypot(...visual)-25)<1e-5)
  stick.pointer('move',3,86,73)
  assert.equal(input.read().turn,1)
  assert.equal(input.read().forward,0,'horizontal steering tolerates a slight vertical slip')
  stick.pointer('move',3,58,100)
  assert.equal(input.read().turn,0)
  assert.equal(input.read().forward,-1)
  stick.pointer('up',3)
  assert.equal(input.read().forward,0)
  assert.equal(knob.style.transform,'')
  assert.equal(stick.hasPointerCapture(3),false)
})

test('stick, pedals, boost and camera track their own fingers',t=>{
  const {input,stick,canvas,pads,actions,drags}=controls(t)
  stick.pointer('down',1,78,52)
  const original=input.read()
  stick.pointer('down',5,60,105)
  stick.pointer('up',5)
  assert.deepEqual(input.read(),original)
  pads.stop.pointer('down',2)
  pads.sprint.pointer('down',3)
  canvas.pointer('down',4,100,120)
  canvas.pointer('down',6,50,60)
  canvas.pointer('move',6,10,20)
  canvas.pointer('up',6)
  canvas.pointer('move',4,115,112)
  assert.deepEqual(drags,[[15,-8]])
  assert.equal(input.read().turn,original.turn)
  assert.equal(input.read().forward,0)
  assert.equal(input.read().footBrake,true)
  assert.equal(input.read().sprint,true)
  pads.forward.pointer('down',7)
  assert.equal(input.read().forward,0,'the brake overrides a held accelerator')
  assert.equal(input.read().footBrake,true)
  pads.stop.pointer('up',2)
  assert.equal(input.read().forward,1)
  pads.brake.pointer('down',8)
  assert.deepEqual(actions,['jump'])
  assert.equal(input.read().brake,true)
  stick.pointer('cancel',1)
  assert.equal(input.read().turn,0)
  assert.equal(input.read().forward,1,'lifting the steering thumb keeps the pedal held')
  pads.forward.pointer('down',9)
  pads.forward.pointer('up',7)
  assert.ok(pads.forward.classList.has('pressed'))
  pads.forward.pointer('cancel',9)
  assert.ok(!pads.forward.classList.has('pressed'))
})

test('menu, lost capture, rotation and blur recenter the stick without reactivating stale touches',t=>{
  const {input,stick,canvas,pads,listeners,drags,key}=controls(t)
  stick.pointer('down',1,95,70)
  stick.onlostpointercapture({pointerId:1})
  assert.equal(input.read().turn,0)
  stick.pointer('down',2,95,70)
  pads.forward.pointer('down',3)
  canvas.pointer('down',4)
  key('keydown','KeyW')
  input.clearTouch()
  stick.pointer('move',2,95,70)
  canvas.pointer('move',4,100,100)
  assert.equal(input.read().turn,0)
  assert.equal(input.read().forward,1,'physical keyboard remains held when touch layout changes')
  assert.deepEqual(drags,[])
  key('keyup','KeyW')
  assert.equal(input.read().forward,0)
  stick.pointer('down',5,95,70)
  window.innerWidth=820;window.innerHeight=1180
  listeners.get('resize')()
  assert.equal(input.read().turn,0)
  stick.pointer('down',6,60,95)
  key('keydown','ArrowLeft')
  assert.equal(input.read().turn,-1)
  listeners.get('blur')()
  assert.deepEqual(input.read(),{forward:0,footBrake:false,turn:0,brake:false,sprint:false,rear:false})
})

test('walking follows the thumb direction relative to the camera and responds to its distance',t=>{
  const {input,stick}=controls(t)
  const player=new Driver(world,null)
  player.walking=true
  player.canStand=()=>true
  const yaw=.7
  stick.pointer('down',1,72.5,70)
  for(let i=0;i<100;i++)player.walk(input.read(),1/60,yaw)
  assert.ok(player.speed>.93&&player.speed<1.02)
  assert.ok(Math.abs(player.heading-yaw-Math.PI/2)<1e-5)
  stick.pointer('move',1,40,50)
  for(let i=0;i<100;i++)player.walk(input.read(),1/60,yaw)
  assert.ok(player.speed>2.24&&Math.abs(player.heading-yaw+Math.PI/4)<1e-5)
  stick.pointer('up',1)
  for(let i=0;i<60;i++)player.walk(input.read(),1/60,yaw)
  assert.ok(player.speed<.001)
})

test('boarding and leaving a car keep the same thumb live without carrying over pedal actions',t=>{
  const {input,stick,pads,hud}=controls(t)
  const ui=Object.create(UI.prototype)
  const player=new Driver(world,null,event=>{if(event==='door')ui.updateControls()})
  Object.assign(ui,{g:{input},p:player})
  ui.updateControls()
  stick.pointer('down',11,60,70)
  pads.stop.pointer('down',12)
  player.interact()
  assert.ok(player.walking&&hud.classList.has('walking'))
  assert.ok(stick.hasPointerCapture(11))
  assert.equal(input.read().footBrake,false)
  stick.pointer('move',11,85,70)
  assert.equal(input.read().turn,1)
  pads.sprint.pointer('down',13)
  pads.brake.pointer('down',14)
  player.interact()
  assert.ok(!player.walking&&!hud.classList.has('walking'))
  assert.ok(stick.hasPointerCapture(11)&&stick.classList.has('engaged'))
  assert.deepEqual(input.read(),{forward:0,turn:1,sprint:false,brake:false,footBrake:false,rear:false})
  stick.pointer('move',11,74,41)
  ui.updateControls()
  for(let n=0;n<25;n++)player.update(input.read(),1/60,player.heading)
  assert.ok(player.speed>1&&player.steer>.3,'same finger controls the new vehicle')
  pads.stop.pointer('down',15)
  ui.updateControls()
  assert.ok(input.read().footBrake,'the next HUD refresh keeps new pedal presses')
  pads.stop.pointer('up',15)
  stick.pointer('up',11)
  assert.equal(input.read().forward,0)
  assert.equal(stick.hasPointerCapture(11),false)
  stick.pointer('down',16,60,100)
  assert.equal(input.read().forward,-1)
})

test('one thumb can accelerate, steer, brake and reverse the starting car',t=>{
  const {input,stick}=controls(t)
  const player=new Driver(world,null)
  const simulate=frames=>{
    for(let i=0;i<frames;i++)player.update(input.read(),1/60,player.heading)
  }
  stick.pointer('down',2,60,42)
  simulate(25)
  assert.ok(player.speed>2&&player.throttle===1)
  const previous=player.heading
  stick.pointer('move',2,80,50)
  simulate(15)
  assert.ok(player.steer>.5&&player.heading>previous+.02)
  stick.pointer('move',2,61,97)
  simulate(1)
  assert.equal(player.braking,true)
  simulate(80)
  assert.ok(player.speed<-.5)
})

test('the labelled brake pedal holds from both directions, including with gas and boost held',t=>{
  const {input,pads,stick,actions}=controls(t)
  const player=new Driver(world,null)
  assert.equal(pads.stop.textContent,'브레이크')
  for(const initial of [8,-4,0]){
    player.speed=initial
    pads.forward.pointer('down',1)
    pads.sprint.pointer('down',2)
    pads.stop.pointer('down',3)
    for(let i=0;i<240;i++){
      const before=Math.abs(player.speed)
      player.update(input.read(),1/60,player.heading)
      assert.ok(Math.abs(player.speed)<=before&&initial*player.speed>=0)
      assert.equal(player.braking,true)
      assert.equal(player.boosting,false)
      assert.equal(player.throttle,0)
    }
    assert.equal(player.speed,0)
    const {x,z,wheel}=player
    pads.forward.pointer('up',1)
    pads.sprint.pointer('up',2)
    stick.pointer('down',4,60,98)
    for(let i=0;i<60;i++)player.update(input.read(),1/60,player.heading)
    assert.deepEqual([player.x,player.z,player.wheel],[x,z,wheel])
    stick.pointer('up',4)
    pads.stop.pointer('up',3)
    player.update(input.read(),1/60,player.heading)
    assert.equal(player.braking,false)
    assert.equal(player.speed,0)
  }
  assert.deepEqual(actions,[],'the foot brake does not trigger the handbrake jump binding')
})

test('releasing the pedal restores joystick and keyboard reverse without a stuck brake',t=>{
  const {input,key,stick,pads}=controls(t)
  stick.pointer('down',1,60,100)
  pads.stop.pointer('down',2)
  assert.equal(input.read().forward,0)
  pads.stop.pointer('up',2)
  assert.equal(input.read().forward,-1)
  assert.equal(input.read().footBrake,false)
  stick.pointer('up',1)
  for(const code of ['KeyS','ArrowDown']){
    key('keydown',code)
    pads.stop.pointer('down',3)
    assert.equal(input.read().forward,0)
    pads.stop.pointer('cancel',3)
    assert.equal(input.read().forward,-1)
    assert.equal(input.read().footBrake,false)
    key('keyup',code)
  }
})

test('the free thumb can activate a HUD action once while the stick stays held',t=>{
  const {hud,input,stick,pointAt,actions}=controls(t)
  const button=new Surface()
  button.dataset.action='pause'
  pointAt(button)
  const tap={target:button,pointerId:2,pointerType:'touch',isPrimary:false,clientX:80,clientY:30,timeStamp:40}
  const send=(type,overrides={})=>hud.listeners.get(type)({...tap,...overrides})
  stick.pointer('down',1,80,50)
  send('pointerdown')
  send('pointerup')
  assert.deepEqual(actions,['pause'])
  assert.ok(input.read().forward>0)
  let suppressed=false
  send('click',{isTrusted:true,detail:1,timeStamp:100,preventDefault(){},stopPropagation(){suppressed=true}})
  assert.equal(suppressed,true)
  send('pointerdown',{isPrimary:true})
  send('pointerup',{isPrimary:true})
  send('pointerdown')
  send('pointerup',{clientX:100})
  send('pointerdown')
  pointAt(null)
  send('pointerup')
  pointAt(button)
  send('pointerdown')
  send('pointercancel')
  send('pointerup')
  send('pointerdown')
  input.clearTouch()
  send('pointerup')
  assert.deepEqual(actions,['pause'])
})

test('a second thumb holds and cancels drift independently of the joystick and foot brake',t=>{
  const {input,stick,pads,actions}=controls(t)
  stick.pointer('down',1,85,45)
  pads.drift.pointer('down',2)
  assert.ok(input.read().turn>.6&&input.read().forward>.6)
  assert.equal(input.read().brake,true)
  assert.equal(input.read().footBrake,false)
  assert.deepEqual(actions,[])
  pads.drift.pointer('cancel',2)
  assert.equal(input.read().brake,false)
  assert.ok(input.read().turn>.6&&input.read().forward>.6)
  pads.stop.pointer('down',3)
  assert.equal(input.read().footBrake,true)
  assert.equal(input.read().forward,0)
})

test('page zoom gestures, browser zoom keys and wheel are blocked without cancelling a menu swipe',t=>{
  const {canvas,listeners,actions,key}=controls(t)
  let n=0
  const event={preventDefault(){n++}}
  canvas.onwheel(event)
  listeners.get('wheel')({...event,ctrlKey:true})
  listeners.get('keydown')({...event,metaKey:true,key:'+'})
  listeners.get('keydown')({...event,ctrlKey:true,key:'0'})
  listeners.get('gesturestart')(event)
  listeners.get('touchmove')({...event,touches:[{},{}]})
  assert.equal(n,6)
  listeners.get('wheel')(event)
  listeners.get('touchmove')({...event,touches:[{}]})
  assert.equal(n,6)
  key('keydown','KeyO')
  assert.deepEqual(actions,['canopy'])
})
