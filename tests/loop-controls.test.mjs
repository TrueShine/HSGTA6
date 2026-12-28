import test from 'node:test'
import assert from 'node:assert/strict'
import {Input} from '../public/src/input.js'
import {UI} from '../public/src/ui.js'

function surface(){
  const classes=new Set()
  return {style:{},classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),
    contains:name=>classes.has(name),toggle:(name,on)=>on?classes.add(name):classes.delete(name)},contains:()=>true,
    setAttribute(){},toggleAttribute(){},addEventListener(name,fn){this[name]=fn}}
}

test('X, course four and a second finger each select the physical loop once',t=>{
  const hud=surface(),win=surface(),document={getElementById:id=>id==='hud'?hud:surface(),
    elementFromPoint:()=>button,querySelectorAll:()=>[]}
  const button={dataset:{action:'loop'},closest:()=>button,contains:target=>button===target}
  t.after(()=>{delete globalThis.window;delete globalThis.document})
  Object.assign(globalThis,{window:win,document})
  const actions=[],input=new Input(surface(),action=>actions.push(action),()=>{},()=>{})
  const key=(code,repeat=false)=>win.keydown({type:'keydown',code,repeat,preventDefault(){}})
  key('KeyW');key('KeyA');key('KeyX');key('KeyX',true);key('Digit4')
  assert.deepEqual(actions,['loop','loop'])
  input.stickPointer={id:1};input.turn=-.7;input.forward=.8
  win.keyup({type:'keyup',code:'KeyW',preventDefault(){}})
  win.keyup({type:'keyup',code:'KeyA',preventDefault(){}})
  const tap={target:button,pointerType:'touch',pointerId:2,isPrimary:false,clientX:200,clientY:300,timeStamp:70}
  hud.pointerdown(tap);hud.pointerup(tap)
  assert.deepEqual(actions,['loop','loop','loop'])
  assert.equal(input.read().turn,-.7);assert.equal(input.read().forward,.8)
  assert.equal(input.stickPointer.id,1)
})

test('the loop invitation stays near the showground and a Roadster uses track controls inside the loop',t=>{
  const nodes=new Map()
  const el=id=>{if(!nodes.has(id))nodes.set(id,surface());return nodes.get(id)}
  t.after(()=>{delete globalThis.document})
  globalThis.document={getElementById:el}
  const p={type:'roadster',walking:false,x:1132,z:349}
  const ui=Object.assign(Object.create(UI.prototype),{p,j:{}})
  el('rareCar').hidden=true;ui.rocketHUD()
  assert.equal(el('stageInvites').hidden,true)
  p.x=-57;p.z=1029;ui.rocketHUD()
  assert.equal(el('stageInvites').hidden,false)
  assert.equal(el('loopInviteLabel').textContent,'반대편 출발')
  assert.equal(el('flightPanel').hidden,false)
  p.flight={mode:'loop',ride:{progress:.5}};ui.rocketHUD()
  assert.equal(el('stageInvites').hidden,true);assert.equal(el('flightPanel').hidden,true)
  assert.equal(el('hud').classList.contains('looping'),true)
  assert.equal(el('hud').classList.contains('flying'),false)
  p.flight=null;ui.rocketHUD()
  assert.equal(el('hud').classList.contains('looping'),false)
})

test('loop angle and real height replace drift distance until a completed run is shown',t=>{
  const nodes=new Map()
  const el=id=>{if(!nodes.has(id))nodes.set(id,surface());return nodes.get(id)}
  t.after(()=>{delete globalThis.document})
  globalThis.document={getElementById:el}
  const p={type:'sport',speed:15,life:1,driftAge:.1,driftDistance:12,nearCar:()=>null}
  const ui=Object.assign(Object.create(UI.prototype),{p,j:{},g:{},rareCar(){},rocketHUD(){}})
  function frame(time=0){ui.frame=1;ui.update(null,time)}
  const ride={progress:0}
  p.flight={mode:'loop',ride,height:0}
  for(const [progress,height] of [[0,0],[.25,12],[.5,24],[.75,12],[.99,.1]]){
    ride.progress=progress;p.flight.height=height;frame()
    assert.equal(el('driftReadout').hidden,false)
    assert.equal(el('driftLabel').textContent,'루프 · '+Math.round(height)+' m')
    assert.equal(el('driftMetres').textContent,Math.round(progress*360)+'°')
  }
  ride.progress=1;p.flight=null;frame()
  assert.equal(el('driftMetres').textContent,'360°');assert.equal(el('driftLabel').textContent,'루프 완주')
  frame(1.5)
  assert.equal(el('driftMetres').textContent,'12 m')
  p.flight={mode:'loop',ride:{fromWest:true,progress:.25},height:15}
  frame(2);assert.equal(el('driftLabel').textContent,'역방향 루프 · 15 m')
  p.flight=null;p.fall={loop:true};p.lift=12.2;frame(2.06)
  assert.equal(el('driftLabel').textContent,'루프 낙하')
  assert.equal(el('driftMetres').textContent,'12 m')
  p.fall=null;p.flight={mode:'loop',height:0,ride:{interrupted:true,progress:1}};frame(2.1)
  assert.equal(el('driftLabel').textContent,'루프 재착지 · 0 m')
  p.flight=null;frame(2.2)
  assert.equal(el('driftMetres').textContent,'12 m','landing after a fall is not a complete lap')
})
