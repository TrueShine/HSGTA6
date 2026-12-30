const actions={KeyF:'interact',KeyT:'repair',KeyR:'reset',KeyC:'camera',KeyH:'horn',KeyM:'map',KeyJ:'missions',KeyG:'garage',KeyN:'sound',KeyB:'weather',KeyP:'photo',KeyL:'replay',Escape:'pause',KeyV:'rear',Space:'jump'}
Object.assign(actions,{KeyK:'wardrobe',KeyE:'flight',KeyQ:'flip',KeyO:'canopy',KeyZ:'show',KeyX:'loop',Digit1:'kickflip',Digit2:'ramp',Digit3:'launch',Digit4:'loop'})
Object.assign(actions,{Digit5:'ride-drop',Digit6:'ride-hurricane',Digit7:'ride-slingshot',Digit8:'ride-bumper',Digit9:'ride-ranch'})
const keys=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight',...Object.keys(actions)])

function stickAxes(dx,dy,radius){
  const length=Math.hypot(dx,dy)
  const travel=Math.min(length,radius)
  const strength=Math.max(0,(travel/radius-.13)/.87)
  if(!length)return {x:0,y:0,turn:0,forward:0}
  const x=dx/length,y=dy/length
  if(!strength)return {x:dx,y:dy,turn:0,forward:0}
  // A small cone around each axis tolerates a thumb drifting during straight runs.
  const vertical=Math.abs(x)<.14,horizontal=Math.abs(y)<.14
  return {x:x*travel,y:y*travel,
    turn:vertical?0:(horizontal?Math.sign(x):x)*strength,
    forward:horizontal?0:-(vertical?Math.sign(y):y)*strength}
}

export class Input {
  constructor(canvas,action,drag){
    this.down=new Set();this.pads=new Map()
    this.stick=document.getElementById('joystick')
    this.knob=document.getElementById('stickKnob')
    this.turn=0;this.forward=0;this.stickPointer=null;this.look=null
    this.hudTouches=new Map()
    // iOS can still generate page gestures over two independent HUD buttons.
    // Keep finger tracking intact and let scrollable menus handle single swipes.
    const cancel=e=>e.preventDefault()
    for(const name of ['gesturestart','gesturechange','gestureend'])
      window.addEventListener(name,cancel,{passive:false})
    window.addEventListener('touchmove',e=>{if(e.touches.length>1)cancel(e)},{passive:false})
    window.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)cancel(e)},{passive:false,capture:true})
    const keyboard=e=>{
      if((e.ctrlKey||e.metaKey)&&['+','=','-','0'].includes(e.key)){cancel(e);return}
      if(e.isComposing||e.target?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)||e.target?.closest?.('dialog[open]')){
        if(e.type==='keyup')this.down.delete(e.code)
        return
      }
      if(e.type==='keydown'&&e.key==='Enter'&&!e.repeat&&document.getElementById('overlay')?.classList.contains('starting')&&!(e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement)){
        e.preventDefault();action('depart');return
      }
      if(!keys.has(e.code)||e.altKey||e.metaKey||e.ctrlKey)return
      e.preventDefault()
      if(e.type==='keydown'){
        this.down.add(e.code)
        if(!e.repeat&&actions[e.code])action(actions[e.code])
      }else this.down.delete(e.code)
    }
    window.addEventListener('keydown',keyboard);window.addEventListener('keyup',keyboard)
    window.addEventListener('blur',()=>this.clear())
    // Hybrid tablets can change their primary pointer while a game is running.
    const layout=window.matchMedia?.('(pointer: coarse), (any-pointer: coarse), (max-width: 800px)')
    if(layout){
      let usedTouch=false
      const update=()=>document.documentElement.classList.toggle('touchControls',usedTouch||layout.matches)
      update()
      layout.addEventListener('change',update)
      window.addEventListener('pointerdown',e=>{
        if(e.pointerType==='touch'&&!usedTouch){usedTouch=true;update()}
      },{capture:true,passive:true})
    }
    let width=window.innerWidth,landscape=width>window.innerHeight
    window.addEventListener('resize',()=>{
      const nextWidth=window.innerWidth,nextLandscape=nextWidth>window.innerHeight
      // Preserve the captured thumb's original centre while browser chrome
      // resizes the viewport. The next touch measures the new bounds.
      if(nextWidth!==width||nextLandscape!==landscape)this.clearTouch()
      width=nextWidth;landscape=nextLandscape
    })
    canvas.onpointerdown=e=>{
      if(this.look)return
      canvas.setPointerCapture(e.pointerId)
      this.look={id:e.pointerId,x:e.clientX,y:e.clientY}
    }
    canvas.onpointermove=e=>{
      const mouse=this.look
      if(mouse?.id!==e.pointerId)return
      drag(e.clientX-mouse.x,e.clientY-mouse.y)
      mouse.x=e.clientX;mouse.y=e.clientY
    }
    canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
      if(this.look?.id===e.pointerId)this.look=null
    }
    canvas.oncontextmenu=e=>e.preventDefault()
    canvas.onwheel=cancel
    this.stick.onpointerdown=e=>{
      if(this.stickPointer!==null||e.button!==0)return
      e.preventDefault()
      const bounds=this.stick.getBoundingClientRect()
      this.stickPointer={id:e.pointerId,x:bounds.left+bounds.width/2,y:bounds.top+bounds.height/2,
        radius:Math.max(1,(bounds.width-this.knob.offsetWidth)/2-3)}
      this.stick.setPointerCapture(e.pointerId)
      this.stick.classList.add('engaged')
      this.moveStick(e)
    }
    this.stick.onpointermove=e=>this.moveStick(e)
    this.stick.onpointerup=this.stick.onpointercancel=this.stick.onlostpointercapture=e=>{
      if(this.stickPointer?.id===e.pointerId)this.centerStick()
    }
    this.stick.oncontextmenu=e=>e.preventDefault()
    this.bindHudActions(document.getElementById('hud'),action)
    for(const b of document.querySelectorAll('[data-pad]')){
      if(!(b instanceof HTMLButtonElement))continue
      b.onpointerdown=e=>{
        e.preventDefault();b.setPointerCapture(e.pointerId)
        this.pads.set(e.pointerId,b.dataset.pad)
        b.classList.add('pressed');if(b.dataset.pad==='brake')action('jump')
      }
      b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{
        this.pads.delete(e.pointerId)
        if(![...this.pads.values()].includes(b.dataset.pad))b.classList.remove('pressed')
      }
      b.oncontextmenu=e=>e.preventDefault()
    }
  }
  bindHudActions(hud,action){
    // Mobile browsers synthesize a click for only the primary finger. Allow
    // the free thumb to pause, board or change view while the stick is held.
    let handled=null
    hud.addEventListener('pointerdown',e=>{
      handled=null
      if(e.pointerType!=='touch'||e.isPrimary)return
      const button=e.target.closest('button[data-action]')
      if(button)this.hudTouches.set(e.pointerId,{button,x:e.clientX,y:e.clientY})
    })
    hud.addEventListener('pointercancel',e=>this.hudTouches.delete(e.pointerId))
    hud.addEventListener('pointerup',e=>{
      const start=this.hudTouches.get(e.pointerId)
      if(!start)return
      this.hudTouches.delete(e.pointerId)
      if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>14)return
      if(!start.button.contains(document.elementFromPoint(e.clientX,e.clientY)))return
      handled={button:start.button,time:e.timeStamp}
      action(start.button.dataset.action)
    })
    hud.addEventListener('click',e=>{
      if(handled&&e.isTrusted&&e.detail>0&&e.timeStamp-handled.time<600&&handled.button.contains(e.target)){
        e.preventDefault();e.stopPropagation();handled=null
      }
    },true)
  }
  moveStick(e){
    const p=this.stickPointer
    if(p?.id!==e.pointerId)return
    const {x,y,turn,forward}=stickAxes(e.clientX-p.x,e.clientY-p.y,p.radius)
    this.turn=turn;this.forward=forward
    this.knob.style.transform='translate('+x+'px,'+y+'px)'
  }
  centerStick(){
    const p=this.stickPointer
    this.stickPointer=null;this.turn=0;this.forward=0
    this.stick.classList.remove('engaged')
    this.knob.style.transform=''
    if(p&&this.stick.hasPointerCapture(p.id))this.stick.releasePointerCapture(p.id)
  }
  clearButtons(){
    this.pads.clear();this.hudTouches.clear()
    document.querySelectorAll('[data-pad].pressed').forEach(b=>b.classList.remove('pressed'))
  }
  clearTouch(){
    this.centerStick();this.look=null;this.clearButtons()
  }
  clear(){this.down.clear();this.clearTouch()}
  read(){
    const held=[...this.pads.values()]
    const get=(a,b,c)=>this.down.has(a)||this.down.has(b)||held.includes(c)
    const forward=get('KeyW','ArrowUp','forward'),back=this.down.has('KeyS')||this.down.has('ArrowDown')
    // Cached versions of the HUD used "back" for the same brake pedal.
    const footBrake=held.includes('stop')||held.includes('back')
    const right=get('KeyD','ArrowRight','right'),left=get('KeyA','ArrowLeft','left')
    return {footBrake,forward:footBrake?0:forward||back?Number(forward)-Number(back):this.forward,
      turn:right||left?Number(right)-Number(left):this.turn,
      brake:this.down.has('Space')||held.includes('brake')||held.includes('drift'),sprint:get('ShiftLeft','ShiftRight','sprint'),rear:this.down.has('KeyV')}
  }
}
