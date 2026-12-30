import test from 'node:test'
import assert from 'node:assert/strict'
import {Maps} from '../public/src/map.js'

function rect(x,y,r,b){return {left:x,top:y,right:r,bottom:b,width:r-x,height:b-y}}
const overlaps=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]
function frame(t,w,h,blocked){
  const oldWindow=globalThis.window,oldPath=globalThis.Path2D
  globalThis.window={devicePixelRatio:2};globalThis.Path2D=class{}
  t.after(()=>{globalThis.window=oldWindow;globalThis.Path2D=oldPath})
  const texts=[],radius=[],handlers=new Map(),left=173,top=89
  const ctx=new Proxy({measureText:text=>({width:text.length*11}),fillText(text,x,y){texts.push([text,x,y])},
    arc(x,y,r){radius.push(r)}},{get:(obj,key)=>obj[key]||(()=>{})})
  const canvas={style:{},clientWidth:w,clientHeight:h,getBoundingClientRect:()=>rect(left,top,left+w,top+h),
    addEventListener:(e,cb)=>handlers.set(e,cb),
    parentElement:{querySelectorAll:()=>blocked.map(([x,y,r,b])=>({getBoundingClientRect:()=>rect(left+x,top+y,left+r,top+b)}))}}
  const map=Object.assign(Object.create(Maps.prototype),{full:canvas,fullCtx:ctx,starting:true,scale:1,framePick:true,
    border:{x0:-5000,x1:5000,z0:-5000,z1:5000},focus:{x:0,z:0},fit:()=>.015,base(){},guidance(){},w:{villages:[]},j:{places:[]},estates:[],
    selected:{id:'gwang',x:0,z:0,name:'광덕로'},pointers:new Map(),queue(){this.draw()}})
  map.j.places.push(map.selected)
  return {map,texts,radius,handlers}
}

test('compact launch map avoids overlays, yields the chosen name first and reserves its scale',t=>{
  const w=330,h=152,blocked=[[9,6,224,44],[285,6,322,45],[9,98,155,133],[9,134,157,148]]
  const {map,texts,radius}=frame(t,w,h,blocked)
  const place=(id,u,v)=>({id,x:u-w/2,z:v-h/2,name:'지점'+id})
  for(let i=0;i<16;i++)map.j.places.push(place(String(i),24+i%5*65,25+Math.floor(i/5)*36))
  map.draw()
  assert.equal(map.full.width,660)
  assert.ok(radius.includes(23))
  assert.equal(map.hit[0].p.id,'gwang')
  assert.ok(map.hit[0].label)
  assert.equal(texts.filter(([s])=>s==='광덕로').length,1)
  const rectangles=[]
  for(const {x,y,p,label} of map.hit){
    const r=p.id==='gwang'?23:11
    rectangles.push([x-r,y-r,x+r,y+r])
    if(label)rectangles.push(label)
  }
  const scale=texts.find(([s])=>s.endsWith(' m'))
  assert.ok(scale)
  rectangles.push([scale[1]-3,scale[2]-9,w-8,scale[2]+14])
  for(const [index,a] of rectangles.entries()){
    assert.ok(![...blocked,...rectangles.slice(index+1)].some(b=>overlaps(a,b)))
  }
})

test('a map tap frames a snapped custom spawn, preserves its heading and leaves zoom/pan free',t=>{
  const {map,radius,handlers}=frame(t,330,140,[[8,6,190,41],[8,93,154,126]])
  map.draw();map.events()
  map.w.inside=()=>true
  map.w.navPoint=()=>({x:520,z:800,d:1,s:{angle:.9,index:1,name:'서양로'}})
  map.w.viaducts={surface:()=>0}
  map.onPick=p=>{map.selected=p;return true}
  const tap={button:0,pointerId:3,clientX:173+307,clientY:89+80}
  handlers.get('pointerdown')(tap);handlers.get('pointerup')(tap)
  const chosen=map.hit[0]
  assert.equal(chosen.p.name,'서양로')
  assert.equal(chosen.p.heading,.9)
  assert.ok(chosen.x>85&&chosen.x<245&&chosen.y>30&&chosen.y<104)
  assert.ok(radius.includes(23))
  map.zoomAt(1.3,80,64)
  assert.equal(map.framePick,false)
  const focus={...map.focus}
  map.draw();assert.deepEqual(map.focus,focus)
})

test('a custom marker remains clickable on the regular navigation map',t=>{
  const {map,texts}=frame(t,570,420,[])
  map.starting=false;map.selected={x:14,z:15,name:'직접 선택한 지점'}
  map.j.target={id:'gwang'}
  map.draw()
  assert.equal(map.hit[0].p,map.selected)
  assert.ok(map.hit[0].label)
  assert.equal(texts.filter(([s])=>s===map.selected.name).length,1)
})

test('radar excludes POIs under the compass, driver halo, expand control and neighbouring icons',t=>{
  const w=205,h=144,{map,radius}=frame(t,w,h,[[170,109,201,141]])
  map.small=map.full;map.miniCtx=map.fullCtx;map.lastMini=-1000
  const place=(id,x,y)=>({id,x:(x-w*.5)/.46,z:(y-h*.58)/.46})
  map.j.places=[place('gwang',w-16,16),place('fair',186,123),place('post',w*.5,h*.58),
    place('market',80,55),place('station',84,58)]
  map.mini({x:0,z:0,heading:0},null)
  assert.equal(radius.filter(r=>r===6.7).length,1)
  assert.ok(radius.includes(11))
})
