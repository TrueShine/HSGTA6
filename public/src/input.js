const actions={KeyF:'interact',KeyT:'repair',KeyR:'reset',KeyC:'camera',KeyH:'horn',KeyM:'map',KeyJ:'missions',KeyG:'garage',KeyN:'sound',KeyB:'weather',KeyP:'photo',Escape:'pause',KeyV:'rear',Space:'jump'}
const keys=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight',...Object.keys(actions)])
export class Input {
  constructor(canvas,action,drag,zoom){
    this.down=new Set();this.pads=new Map()
    const keyboard=e=>{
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
    let mouse=null
    canvas.onpointerdown=e=>{
      canvas.setPointerCapture(e.pointerId)
      mouse={id:e.pointerId,x:e.clientX,y:e.clientY}
    }
    canvas.onpointermove=e=>{
      if(mouse?.id!==e.pointerId)return
      drag(e.clientX-mouse.x,e.clientY-mouse.y)
      mouse.x=e.clientX;mouse.y=e.clientY
    }
    canvas.onlostpointercapture=()=>{mouse=null}
    canvas.oncontextmenu=e=>e.preventDefault()
    canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY)}
    for(const b of document.querySelectorAll('[data-pad]')){
      if(!(b instanceof HTMLButtonElement))continue
      b.onpointerdown=e=>{
        e.preventDefault();b.setPointerCapture(e.pointerId)
        this.pads.set(e.pointerId,b.dataset.pad)
        b.classList.add('pressed');if(b.dataset.pad==='brake')action('jump')
      }
      b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{
        this.pads.delete(e.pointerId);b.classList.remove('pressed')
      }
      b.oncontextmenu=e=>e.preventDefault()
    }
  }
  clear(){this.down.clear();this.pads.clear();document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))}
  read(){
    const get=(a,b,c)=>this.down.has(a)||this.down.has(b)||[...this.pads.values()].includes(c)
    return {forward:Number(get('KeyW','ArrowUp','forward'))-Number(get('KeyS','ArrowDown','back')),
      turn:Number(get('KeyD','ArrowRight','right'))-Number(get('KeyA','ArrowLeft','left')),
      brake:get('Space','Space','brake'),sprint:get('ShiftLeft','ShiftRight','sprint'),rear:this.down.has('KeyV')}
  }
}
