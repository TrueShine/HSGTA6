import test from 'node:test'
import assert from 'node:assert/strict'
import {Online} from '../public/src/online.js'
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
