import {clamp} from './math.js'
import {designFor} from './cabin-design.js'
import {orbitView} from './showcase.js'

const heights={bus:3.23,truck:2.06,suv:1.74,x5:1.765,sportage:1.645}
export const previewHeight=(type,spec)=>spec.height??heights[type]??1.50

const presets=[
  ['front','앞모습'],['side','옆모습'],['rear','뒷모습'],
  ['wheel','휠'],['driver','운전석'],['cabin','실내']
]
export const inspectable=type=>type==='sport'||!!designFor(type)
export function inspectionLink(params){
  const angle=params.get('inspect'),vehicle=params.get('car')
  if(!angle||params.get('online')==='1'||['play','show','mount','ride','menu'].some(k=>params.has(k)))return null
  if(params.has('place')&&params.get('place')!=='gwang')return null
  if(!inspectable(vehicle)||!presets.some(([id])=>id===angle))return null
  return {angle,vehicle}
}

const angles={front:-.69,side:-Math.PI/2,rear:-Math.PI+.69,wheel:-Math.PI/2+.18}

// The same canvas, actor and WebGL context serve both sizes of the garage.
// Moving just the canvas into a native dialog also isolates its keys from driving.
export function bindInspection(ui,scene,icon){
  const cradle=scene.parentElement,dialog=document.createElement('dialog')
  dialog.id='carInspection'
  dialog.setAttribute('aria-label','차량 자세히 보기')
  dialog.innerHTML='<div class="inspectionHeading" aria-live="polite"><small></small><strong></strong></div>'+
    '<div class="inspectionActions"><div class="inspectionCars">'+
    '<button aria-label="이전 차량" data-step="-1" title="이전 차량 (Page Up)">'+icon('previous')+'</button>'+
    '<span></span><button aria-label="다음 차량" data-step="1" title="다음 차량 (Page Down)">'+icon('next')+'</button></div>'+
    '<button class="leaveInspection" aria-label="차고로 돌아가기">'+icon('close')+'</button></div>'+
    '<div class="inspectionViews" role="group" aria-label="상세 시점">'+
    presets.map(([id,name])=>'<button data-inspect="'+id+'">'+name+'</button>').join('')+'</div>'
  cradle.after(dialog)
  const opener=cradle.querySelector('#inspectCar')
  const choices=dialog.querySelectorAll('[data-inspect]')
  const select=id=>{
    ui.inspection=id
    ui.garageAngle=ui.garageLift=0
    ui.garageView(id==='driver'||id==='cabin')
    if(id==='cabin'){ui.garageLook=.595;ui.garagePitch=.403}
    if(id==='driver')ui.garagePitch=.032
    for(const b of choices)b.setAttribute('aria-pressed',String(b.getAttribute('data-inspect')===id))
    focusScene()
  }
  let models=[]
  const pager=dialog.querySelector('.inspectionCars')
  const focusScene=()=>{
    scene.setAttribute('aria-label','차량 자세히 보기. 화면을 끌거나 방향키로 둘러보기')
    scene.focus({preventScroll:true})
  }
  const nameplate=()=>{
    dialog.querySelector('small').textContent=document.getElementById('modelYear').textContent
    dialog.querySelector('strong').textContent=document.getElementById('modelTitle').textContent
    pager.querySelector('span').textContent=(models.indexOf(ui.vehicle)+1)+' / '+models.length
    pager.toggleAttribute('hidden',models.length<2||ui.customizing)
  }
  const step=delta=>{
    if(ui.customizing||models.length<2)return
    const at=models.indexOf(ui.vehicle),{garageLook,garagePitch}=ui
    ui.selectCar(models[(at+delta+models.length)%models.length])
    Object.assign(ui,{garageLook,garagePitch})
    nameplate();focusScene()
  }
  for(const b of dialog.querySelectorAll('[data-step]'))b.addEventListener('click',()=>step(Number(b.getAttribute('data-step'))))
  dialog.addEventListener('keydown',e=>{
    if(!['PageUp','PageDown'].includes(e.code)||ui.customizing)return
    e.preventDefault()
    if(!e.repeat)step(e.code==='PageUp'?-1:1)
  })
  for(const button of choices)button.addEventListener('click',()=>select(button.getAttribute('data-inspect')))
  const open=(preset='')=>{
    // Keep the garage filter and the selected model. A locked car can be
    // inspected, but this path never equips it or writes a discovery.
    models=Array.from(document.querySelectorAll('#vehicleList [data-vehicle]:not([hidden])'),
      b=>b.getAttribute('data-vehicle')).filter(inspectable)
    nameplate()
    dialog.prepend(scene)
    dialog.showModal()
    select(preset||(ui.garageInside?'driver':'front'))
  }
  opener.onclick=()=>open()
  dialog.querySelector('.leaveInspection').addEventListener('click',()=>dialog.close())
  dialog.onclose=()=>{
    if(dialog.open||!cradle.isConnected||ui.tab!=='garage')return
    cradle.prepend(scene)
    ui.inspection=''
    ui.garageAngle=ui.garageLift=0
    ui.garageView(ui.garageInside)
    document.querySelector('#vehicleList .active')?.scrollIntoView({block:'nearest'})
    opener.focus({preventScroll:true})
  }
  return open
}

// Rotate the preview actor, never the live vehicle. For a close-up, pivot
// around the front tyre itself so long vehicles keep their wheel in frame.
export function inspectionCamera(p,spec,height,yaw,aspect,ui){
  const {inspection,garageAngle,garageLift}=ui
  const tyre=inspection==='wheel'
  const angle=angles[inspection]+(tyre?clamp(garageAngle,-.77,.77):garageAngle)
  p.heading=yaw-Math.PI-angle
  const {length,width,radius,track,axleFront}=spec
  if(tyre){
    const x=-track*.5,z=-axleFront,c=Math.cos(p.heading),s=Math.sin(p.heading)
    const anchor={x:p.x+c*x-s*z,y:p.y,z:p.z+s*x+c*z}
    const distance=radius*5.45,extent=Math.max(radius*1.58,radius*1.27/aspect)
    return orbitView(anchor,yaw,distance,radius*(1.64+garageLift*2.08),radius*1.14,
      2*Math.atan(extent/distance))
  }
  // Frame the nearest bumper as well as the far end. A bounding sphere
  // wastes the screen on a city bus, while a flat rectangle clips the nose
  // in a three-quarter view. Fit a perspective box in the camera's axes.
  const s=Math.sin(angle),c=Math.cos(angle)
  const distance=length*(1.48+.27*Math.max(0,.77-aspect))
  const lift=height*(.95+garageLift)
  const reach=(Math.abs(s)*width+Math.abs(c)*length)*.5
  const lower=Math.atan2(-lift,distance-reach)
  const upper=Math.atan2(height-lift,lift>height?distance+reach:distance-reach)
  const pitch=(lower+upper)*.5-(upper-lower)*.026
  const vertical=Math.tan(upper-pitch)/.79
  const corners=[]
  for(const x of [-width/2,width/2])for(const z of [-length/2,length/2]){
    const depth=(distance-s*x+c*z)*Math.cos(pitch)+((pitch<0?height:0)-lift)*Math.sin(pitch)
    corners.push({x:-c*x-s*z,depth})
  }
  // A pair of corners defines the tightest horizontal viewing cone.
  let slope=0,centre=0
  for(const a of corners)for(const b of corners){
    const span=(a.x-b.x)/(a.depth+b.depth)
    if(span>slope){slope=span;centre=a.x-span*a.depth}
  }
  const focus={x:p.x+centre*Math.cos(yaw),y:p.y,z:p.z+centre*Math.sin(yaw)}
  const fov=2*Math.atan(Math.max(vertical,slope/(.865*aspect)))
  return orbitView(focus,yaw,distance,lift,lift+Math.tan(pitch)*distance,fov)
}
