import test from 'node:test'
import assert from 'node:assert/strict'
import {Online} from '../public/src/online.js'
import {Driver} from '../public/src/driver.js'
import {applyBump} from '../public/src/impact.js'
import {world} from './fixture.mjs'
const actor={x:0,y:56,z:0,heading:0,type:'sport',speed:10}
function fixture(){
 let now=0,id=0
 const timers=new Map(),listeners=new Map(),sockets=[],notices=[]
 const env={location:{href:'https://hsgta6.j1n.uk/'},performance:{now:()=>now},document:{hidden:false,
 addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k)},
 setTimeout(f,ms){timers.set(++id,{f,t:now+ms});return id},clearTimeout:i=>timers.delete(i),
 WebSocket:class{constructor(url){this.url=url;this.sent=[];this.readyState=0;this.bufferedAmount=0;sockets.push(this)}
 send(data){this.sent.push(JSON.parse(data))} close(){this.readyState=3;this.onclose?.({code:1000})}
 receive(msg){this.onmessage?.({data:JSON.stringify(msg)})}}}
 const o=new Online(s=>notices.push(s),env),advance=ms=>{now+=ms;for(const [i,t] of timers)if(t.t<=now){timers.delete(i);t.f()}}
 o.connect('수민');const s=sockets[0];s.readyState=1;s.onopen?.();s.receive({op:'hello',id:'me',name:'수민',limit:10,count:1,peers:[]})
 return {o,s,advance,env,timers,listeners,sockets,notices}
}
test('one secure room and a bounded radar roster without self',()=>{
 const {o,s,notices}=fixture(),u=new URL(s.url)
 assert.equal(u.pathname,'/online/ws');assert.equal(u.protocol,'wss:');assert.equal(u.searchParams.get('name'),'수민')
 s.receive({op:'count',count:7,limit:10});assert.equal(notices.at(-1).count,7)
 s.receive({op:'dots',dots:[['me',0,0],['far',800,900],['bad','x',0]]});assert.equal(o.dots.size,1);assert.equal(o.dots.get('far').x,800)
})
test('movement adapts to nearby drivers, room size, idle and hidden',()=>{
 const {o,s,advance,env}=fixture()
 function run(move){s.sent.length=0;for(let i=0;i<400;i++){advance(10);o.update({...actor,x:move?i:0},.01)}return s.sent.filter(v=>v.op==='state').length}
 assert.ok(run(true)<=4);s.receive({op:'join',id:'peer',name:'가까이',state:actor})
 for(const [count,hz] of [[2,10],[5,10],[10,10]]){s.receive({op:'count',count,limit:10});const n=run(true);assert.ok(n>=hz*4-2&&n<=hz*4+1,count+'/'+n)}
 assert.ok(run(false)<=3);env.document.hidden=true;assert.equal(run(true),0)
})
test('movement interpolation, angular wrap, prediction cap, and warp transitions',()=>{
 const {o,s,advance}=fixture()
 s.receive({op:'join',id:'p',name:'팡',state:{...actor,heading:3.12}})
 advance(100);s.receive({op:'state',id:'p',state:{...actor,x:1,heading:-3.12}});advance(50);o.update(actor,.05)
 const p=o.peers.get('p');assert.ok(p.x>0&&p.x<1&&Math.abs(p.heading)>3)
 advance(600);o.update(actor,.01);assert.ok(p.x>=1&&p.x<3)
 s.receive({op:'state',id:'p',state:{...actor,x:700,walking:true}});o.update(actor,.01)
 assert.equal(p.x,700);assert.equal(p.walking,true)
 s.receive({op:'state',id:'p',state:{...actor,x:'x'}});o.update(actor,.01);assert.equal(p.x,700)
 s.receive({op:'leave',id:'p'});assert.equal(o.peers.size,0)
})
test('full waits at least 30s and disconnect cancels retry, listeners and stale events',()=>{
 const {o,s,advance,sockets,timers,listeners}=fixture()
 s.receive({op:'full',limit:10});assert.equal(o.state,'full')
 advance(29000);assert.equal(sockets.length,1);advance(16000);assert.equal(sockets.length,2)
 const late=sockets.at(-1).onmessage
 o.disconnect();late({data:JSON.stringify({op:'hello',id:'ghost',name:'고',peers:[]})})
 assert.equal(o.state,'offline');assert.equal(o.id,'');assert.equal(timers.size,0);assert.equal(listeners.size,0)
})
test('taken names stop reconnects, custom Hangul and Latin names are normalized',()=>{
 const {o,s,notices,sockets,timers}=fixture();s.receive({op:'taken',names:['뽕','수민','<tag>']})
 assert.deepEqual(notices.at(-1).names,['뽕','수민']);assert.equal(o.state,'taken');assert.equal(timers.size,0)
 o.connect(' Ａ9_팡 ');assert.equal(new URL(sockets.at(-1).url).searchParams.get('name'),'A9_팡')
 o.connect('<tag>');assert.equal(o.state,'invalid');assert.equal(sockets.length,2)
})
test('nine remote actors maximum; flight, walking, entry, removal and registration reach the normal renderer',()=>{
 const {o,s}=fixture(),draws=[]
 for(let i=0;i<12;i++)s.receive({op:'join',id:'p'+i,name:'르',state:{...actor,x:i,walking:i===2,
   type:'roadster',color:'#ffeecc',registration:'123가 4567',flight:i===1?'cruise':null}})
 assert.equal(o.peers.size,9)
 const actors={r:{quality:0},vehicle:p=>draws.push(p),person:p=>draws.push(p)}
 o.draw(actors,{},actor)
 assert.equal(draws.length,9)
 assert.equal(draws[1].flight.mode,'cruise');assert.equal(draws[1].registration,'123가 4567')
 assert.equal(draws[2].walking,true)
 s.receive({op:'leave',id:'p0'});assert.equal(o.peers.size,8)
 assert.doesNotThrow(()=>s.receive({op:'state',id:'p1',state:{...actor,type:{toString:3}}}))
})
test('network disconnect backs off, reconnects to the same room and releases old listeners',()=>{
 const {o,s,sockets,advance}=fixture();s.onclose({code:1006})
 assert.equal(o.state,'reconnecting');assert.equal(o.peers.size,0)
 advance(2000);assert.equal(sockets.length,2);assert.equal(new URL(sockets[1].url).pathname,'/online/ws')
 o.disconnect()
})
test('parked patrol car, dents and wreck age survive a walking snapshot',()=>{
 const {o,s,advance}=fixture(),damage=[.7,-1.8,-.44,.23]
 const car={...actor,x:5,z:7,type:'sedan',patrol:true,color:'#eef0ed',damage,smoking:true,
   registration:'998거 1234',wreck:{age:.42}}
 o.update({...actor,walking:true,x:9,z:11,car},.01)
 const wire=s.sent.find(m=>m.op==='state').state
 assert.deepEqual(wire.parked,[5,56,7,0,0]);assert.deepEqual(wire.damage,damage)
 assert.equal(wire.patrol,true);assert.equal(wire.explosion,.15)
 s.receive({op:'join',id:'p',name:'화',state:wire})
 const drawn=[],actors={vehicle(p){drawn.push(p)},person(p){drawn.push(p)},r:{quality:0,push(){}},geometry(){return {} }}
 o.draw(actors,{},actor);assert.equal(drawn.length,2)
 const parked=drawn.find(v=>v.x===5)
 assert.equal(parked.patrol,true);assert.deepEqual(parked.damage,damage);assert.equal(parked.registration,car.registration)
 advance(3500);o.update(actor,.01);assert.ok(o.peers.get('p').car.wreck.age>=2.8)
 s.receive({op:'state',id:'p',state:actor});o.update(actor,.01)
 const p=o.peers.get('p');assert.equal(p.car,null);assert.equal(p.wreck,null);assert.equal(p.damage,undefined)
 for(const name of ['\u115f','\u1160','\u3164']){o.connect(name);assert.equal(o.state,'invalid')}
})

const bump=(p,extra={})=>({op:'bump',peer:'p',life:p.life,walking:p.walking,otherWalking:false,
  x:p.x,z:p.z,nx:0,nz:1,rx:.28,rz:-2.4,closing:40,kick:29,launch:0,...extra})
test('one network impulse rewinds penetration, spins, dents and broadcasts the owned car once',()=>{
  const {o,s,advance}=fixture(),p=new Driver(world,null)
  p.speed=21;p.heading=0
  s.receive({op:'join',id:'p',state:{...actor,x:p.x,z:p.z-4}})
  o.update(p,0);advance(22)
  const start=p.z
  s.receive(bump(p,{z:p.z+2.1}));o.update(p,.01)
  assert.ok(p.speed<0&&p.spin>0&&p.damage.length===4&&p.damage[1]<-2&&p.shower)
  assert.ok(p.z>start+2&&p.z<start+2.2)
  assert.ok(s.sent.at(-1).state.damage.length===4)
  const velocity=p.speed,crush=p.crush
  o.update(p,.01);assert.equal(p.speed,velocity);assert.equal(p.crush,crush)
  assert.equal(o.peers.get('p').damage,undefined)
})
test('impacts are discarded after a warp, pause, leave, queue timeout or hidden tab',()=>{
  const {o,s,advance,env,listeners}=fixture(),p=new Driver(world,null)
  s.receive({op:'join',id:'p',state:actor})
  const old=bump(p);p.reset()
  s.receive(old);o.update(p,.01)
  s.receive(bump(p));o.update(p,.01,false)
  s.receive(bump(p));advance(401);o.update(p,.01)
  env.document.hidden=true;listeners.get('visibilitychange')()
  assert.equal(s.sent.at(-1).state.solid,false)
  s.receive(bump(p));env.document.hidden=false;listeners.get('visibilitychange')();o.update(p,0)
  assert.equal(s.sent.at(-1).state.solid,true)
  s.receive(bump(p));s.receive({op:'leave',id:'p'});o.update(p,.01)
  assert.equal(p.speed,0);assert.equal(p.damage.length,0)
  for(const change of [{nx:1},{kick:Infinity},{launch:93},{x:p.x+99},{walking:true}]){
    assert.equal(applyBump(p,bump(p,change)),false)
  }
})
test('a tossed walker remains on foot during the impulse, then lands and can board again',()=>{
  const events=[],p=new Driver(world,null,e=>events.push(e)),{o,s,advance}=fixture()
  p.interact()
  const car=p.car
  assert.ok(applyBump(p,bump(p,{kick:9,launch:6,side:1,nz:-1})))
  p.interact();p.leap()
  assert.ok(p.walking&&p.car===car&&!events.includes('jump'))
  const step=()=>p.update({turn:0,forward:0},1/60,0)
  for(let i=0;i<19;i++)step()
  o.update(p,.1)
  const wire=s.sent.at(-1).state
  assert.ok(wire.jump>1&&Math.abs(wire.lean)>.8&&!wire.solid)
  s.receive({op:'join',id:'p',state:wire})
  assert.ok(o.peers.get('p').impact.tilt<-.8)
  for(let i=0;i<95;i++)step()
  assert.equal(events.filter(e=>e==='land').length,1)
  assert.equal(p.impact,null);assert.equal(p.jump,0);assert.equal(events.includes('step'),false)
  advance(200);o.update(p,.01)
  assert.ok(s.sent.at(-1).state.solid)
  p.x=car.x-1.75;p.z=car.z;p.setHeight();p.interact();assert.equal(p.walking,false)
})
test('only an occupied nearby patrol car contributes to the online siren',()=>{
  const {o,s,advance}=fixture()
  const patrol={...actor,patrol:true,siren:true,type:'sedan',speed:0}
  s.receive({op:'join',id:'p',state:{...patrol,x:66}})
  o.update(actor,.01);assert.equal(o.siren,.5)
  advance(200);s.receive({op:'state',id:'p',state:{...patrol,walking:true,x:50}})
  o.update(actor,.01);assert.equal(o.siren,0)
  advance(200);s.receive({op:'state',id:'p',state:{...patrol,x:180}})
  o.update(actor,.01);assert.equal(o.siren,0)
})

test('a paused or older driver blocks the lane without moving, and reversing clears contact',()=>{
  for(const extra of [{solid:false,life:2},{}]){
    const {o,s,advance}=fixture(),p=new Driver(world,null)
    p.teleport({x:-120,z:1014,heading:Math.PI/2})
    const other={...actor,x:-114,z:p.z,y:p.y,heading:p.heading,speed:0,...extra}
    s.receive({op:'join',id:'p',name:'정차',state:other})
    o.update(p,1/60)
    for(let i=0;i<90;i++){
      advance(1000/60);p.update({forward:1,turn:0},1/60,p.heading);o.update(p,1/60)
      assert.ok(p.x<other.x-4.7)
      assert.equal(o.peers.get('p').x,other.x)
    }
    assert.ok(p.damage.length>0)
    const held=p.x
    for(let i=0;i<60;i++){
      advance(1000/60);p.update({forward:-1,turn:0},1/60,p.heading);o.update(p,1/60)
    }
    assert.ok(p.x<held-1&&p.speed<0)
  }
})

test('closed or partially folded roofs stay with the parked car and empty motorcycles omit their rider',()=>{
  const {o,s,advance}=fixture(),car={...actor,type:'dawn',canopy:.74,speed:0}
  o.update({...actor,walking:true,car},.01)
  const snapshot=s.sent.find(m=>m.op==='state').state
  assert.equal(snapshot.canopy,.74)
  s.receive({op:'join',id:'p',name:'주차',state:snapshot})
  assert.equal(o.peers.get('p').car.canopy,.74)
  const calls=[],actors={vehicle(v,hero,d,occupied=false){calls.push(occupied)},person(){}}
  o.draw(actors,{},actor)
  advance(100)
  s.receive({op:'state',id:'p',state:{...actor,type:'bike'}})
  o.update(actor,.01);o.draw(actors,{},actor)
  assert.deepEqual(calls,[false,true])
})

test('an idling taxi continues to send fresh samples for the room stop timer even outside peer range',()=>{
  const {o,s,advance}=fixture()
  for(let i=0;i<8;i++){advance(250);o.update({...actor,taxi:true,speed:0},.25)}
  const updates=s.sent.filter(m=>m.op==='state')
  assert.equal(updates.length,8)
  assert.ok(updates.every(m=>m.state.taxi&&m.state.solid))
})
