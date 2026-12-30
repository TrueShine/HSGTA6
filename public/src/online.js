import {specs,garageId} from './actors.js'
import {clamp,lerpAngle,mix,wrap} from './math.js'
import {drawWreck} from './wreck-effects.js'
import {applyBump,occupiedContact,holdContact} from './impact.js'
import {chatText} from './chat.js'
import {drawDeliveryBox} from './chicken-art.js'
import {normalizeTune} from './tuning.js'
import {attractions} from './fair-visit.js'
import {bumperNumber} from './bumper.js'
import {mountTypes} from './mounts.js'
import {drawMount} from './mount-art.js'

export const onlineNames=[...'뽕찌르고팡화순쥐티에']
export function onlineNickname(raw){
  const value=typeof raw==='string'&&raw.length<=80?raw.normalize('NFKC').trim():''
  return !/^[\u115f\u1160]+$/u.test(value)&&/^[\p{Script=Hangul}A-Za-z0-9_-]{1,10}$/u.test(value)?value:''
}
const angles=['heading','pitch','roll','phase','wheel']
const limits={x:16000,y:4000,z:16000,lift:2000,speed:300,lateral:100,lean:1.6,stride:3,jump:30,steer:1,wing:1,canopy:1}
const modes=new Set(['cruise','landing','stunt','ramp','loop','park','fall','sink'])
const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(v)
const finite=(v,n)=>Number.isFinite(v)&&Math.abs(v)<=n
const cannonVectors=(origin,direction)=>[origin,direction].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))&&
  Math.abs(Math.hypot(...direction)-1)<=.01
const quant=(v,n)=>Math.round(v*n)/n
function state(v,local=false){
  if(!v||!finite(v.x,16000)||!finite(v.y,4000)||!finite(v.z,16000)||!Number.isFinite(v.heading))return null
  const car=local&&v.walking&&v.car||v
  const s={type:typeof car.type==='string'&&Object.hasOwn(specs,car.type)?car.type:'sport',color:typeof car.color==='string'&&/^#[0-9a-f]{6}$/i.test(car.color)?car.color:'#12161d'}
  for(const [k,n] of Object.entries(limits))s[k]=quant(finite(v[k],n)?v[k]:0,100)
  for(const k of angles)s[k]=quant(wrap(Number.isFinite(v[k])?v[k]:0),1000)
  for(const k of ['walking','braking','descending'])s[k]=v[k]===true
  s.demo=!!v.demo
  s.outfit=Number.isInteger(v.outfit)&&v.outfit>=0&&v.outfit<6?v.outfit:0
  const tune=normalizeTune(car.tune)
  if(tune)s.tune=tune
  if(s.walking&&finite(v.strike,1)&&v.strike)s.strike=quant(v.strike,1000)
  if(local?v.roof||car.roof:v.rooftop===true)s.rooftop=true
  if(!local){
    s.life=Number.isInteger(v.life)?v.life:undefined
    s.solid=v.solid
    s.rev=Number.isInteger(v.rev)&&v.rev>=0&&v.rev<=65535?v.rev:undefined
    s.riding=validId(v.riding)?v.riding:''
    s.passenger=validId(v.passenger)?v.passenger:''
    s.rooftop=v.rooftop===true
  }
  if(v.delivery&&s.type==='rexton'&&!s.walking)s.delivery=true
  const ride=s.walking&&Number.isInteger(v.fair)&&attractions[v.fair-1]
  if(ride&&Number.isInteger(v.fairSlot)&&v.fairSlot>=0&&v.fairSlot<ride.slots){
    s.fair=v.fair;s.fairSlot=v.fairSlot
    if(v.fair===bumperNumber)s.pedal=quant(clamp(v.pedal||0,-1,1),100)
    if('seat' in ride&&Number.isSafeInteger(v.fairStart)&&v.fairStart>0)s.fairStart=v.fairStart
  }
  if(s.walking&&!s.fair&&Object.hasOwn(mountTypes,v.mount))s.mount=v.mount
  s.taxi=car.taxi===true
  s.canopy=quant(clamp(car.canopy||0,0,1),100)
  s.patrol=car.patrol===true;s.smoking=car.smoking===true
  if(local&&car.showSlot===garageId(s))s.exhibit=true
  if(!local)s.showSlot=v.exhibit===true?garageId(s):null
  if(s.patrol&&car.siren===true)s.siren=true
  if(typeof car.registration==='string'&&/^[가-힣\d ]{1,15}$/.test(car.registration))s.registration=car.registration
  if(Array.isArray(car.damage)&&car.damage.length>0&&car.damage.length<=16&&car.damage.length%4===0&&
    car.damage.every((n,i)=>finite(n,[2.5,8,.67,.67][i%4])))s.damage=car.damage.map(n=>quant(n,100))
  if(local&&v.walking&&v.impact)s.lean=quant(-v.impact.tilt*v.impact.side,100)
  if(v.walking){
    const deck=car.lift||0
    const parked=local&&car!==v?[car.x,car.y??(v.w?.height(car.x,car.z)??v.y-deck)+deck,car.z,car.heading,deck]:v.parked
    if(Array.isArray(parked)&&parked.length===5&&parked.every((n,i)=>finite(n,[16000,4000,16000,10000,2000][i])))
      s.parked=parked.map((n,i)=>i===3?quant(wrap(n),1000):quant(n,100))
  }
  const mode=local?(v.fall?(v.fall.mode==='sinking'?'sink':'fall'):v.flight?.mode):v.flight
  s.flight=modes.has(mode)?mode:null
  if(s.flight==='park'&&(local?v.flight.air===false:v.parkGround===true))s.parkGround=true
  const age=local?(car.wreck?car.wreck.age/2.8:NaN):v.explosion
  if(Number.isFinite(age))s.explosion=quant(clamp(age,0,1),100)
  return s
}
function blend(p,now){
  const h=p.samples;if(!h.length)return
  // Show a confirmed impact immediately, then ease back to normal interpolation.
  const target=now-100+clamp(((p.contactUntil||0)-now)*.2,0,100)
  let a=h[0],b=a
  for(let i=1;i<h.length;i++){a=b;b=h[i];if(b.t>=target)break}
  const k=b.t>a.t?clamp((target-a.t)/(b.t-a.t),0,1):1,s=k<.5?a.s:b.s
  Object.assign(p,s)
  p.tune=s.tune||0
  p.mount=s.mount||''
  p.fair=s.fair||0;p.fairSlot=s.fairSlot||0;p.fairStart=s.fairStart||0;p.delivery=!!s.delivery
  for(const key of Object.keys(limits))p[key]=mix(a.s[key],b.s[key],k)
  for(const key of angles)p[key]=lerpAngle(a.s[key],b.s[key],k)
  p.strike=a.s.strike*b.s.strike>0?mix(a.s.strike,b.s.strike,k):s.strike||0
  if(b!==a&&target>b.t&&b.t>=(p.contactUntil||0)-500&&(Math.abs(b.s.speed)>.1||b.s.stride||b.s.flight)){
    const dt=Math.min(150,target-b.t)/1000,span=Math.max(.035,(b.t-a.t)/1000)
    for(const key of ['x','y','z'])p[key]+=clamp((b.s[key]-a.s[key])/span,-120,120)*dt
  }
  p.flight=s.flight&&!['fall','sink'].includes(s.flight)?{mode:s.flight,height:p.lift}:null
  if(p.flight?.mode==='park')p.flight.air=!s.parkGround
  p.fall=s.flight==='fall'||s.flight==='sink'?{mode:s.flight==='fall'?'air':'sinking'}:null
  const observed=s===a.s?a.t:b.t
  p.wreck=s.explosion!=null?{age:Math.min(2.8,s.explosion*2.8+Math.max(0,target-observed)/1000)}:null
  p.damage=s.damage;p.siren=s.siren===true;p.registration=s.registration
  p.skid=0
  p.impact=s.walking&&p.lean?{tilt:-Math.abs(p.lean),side:Math.sign(p.lean),air:p.jump>.05?1:0}:null
  if(s.walking&&s.parked){
    const [x,y,z,heading,lift]=s.parked
    p.car??={}
    Object.assign(p.car,{x,y,z,heading,lift,type:s.type,color:s.color,tune:p.tune,patrol:s.patrol,siren:p.siren,canopy:s.canopy,taxi:s.taxi,
      speed:0,pitch:0,roll:0,damage:s.damage,smoking:s.smoking,wreck:p.wreck,showSlot:s.showSlot})
    p.car.registration=s.registration
  }else p.car=null
  p.rearWheel=p.wheel;p.ready=true
}
function sample(p,s,now){
  const prev=p.samples.at(-1)
  if(prev&&(prev.s.life!==s.life||prev.s.walking!==s.walking||prev.s.type!==s.type||Math.hypot(prev.s.x-s.x,prev.s.y-s.y,prev.s.z-s.z)>40))p.samples.length=0
  if(p.samples.at(-1)?.t===now)p.samples.pop()
  p.samples.push({s,t:now});if(p.samples.length>5)p.samples.shift()
  if(p.samples.length===1)blend(p,now)
}

const driving=p=>p&&!p.walking&&!p.flight&&!p.fall&&!p.wreck&&!p.demo
const pose=p=>({x:p.x,z:p.z,heading:p.heading,life:p.life,type:p.type})
function recentlyHit(peer,p,now){
  const h=peer.recent
  return h&&h.mine===p.life&&h.theirs===peer.life&&h.until>now
}
function markHit(peer,p,now,hard){
  peer.recent={mine:p.life,theirs:peer.life,until:now+(hard?670:270)}
  peer.contactUntil=now+500
}

export class Online{
  constructor(onStatus=(_s)=>{},env=globalThis){
    this.env=env;this.onStatus=onStatus;this.state='offline';this.name='';this.id=''
    this.tag=null;this.onGames=null;this.onChat=null;this.onCannon=null;this.voice=null;this.limit=10;this.count=0;this.names=[];this.peers=new Map();this.dots=new Map()
    this.wanted=false;this.socket=null;this.retry=null;this.watch=null;this.heartbeat=null;this.failures=0
    this.bumps=[]
    this.rev=0;this.onRide=null;this.onSeatReset=null;this.onRink=null
    this.visible=()=>{
      this.bumps.length=0;this.previous=null
      if(this.env.document?.hidden){
        if(this.id&&this.lastWire){
          const packet=JSON.parse(this.lastWire)
          if(packet.state.solid){packet.state.solid=false;this.send(JSON.stringify(packet))}
        }
        return
      }
      this.lastWire='';this.lastChecked=-Infinity
      if(this.wanted&&!this.socket&&!this.retry)this.open()
    }
  }
  notify(state=this.state){
    this.state=state;this.onStatus({state,count:this.count,limit:this.limit,id:this.id,name:this.name,names:[...this.names]})
  }
  connect(nickname){
    this.disconnect()
    nickname=onlineNickname(nickname)
    if(!nickname){this.notify('invalid');return}
    this.nickname=nickname;this.wanted=true;this.failures=0
    this.env.document?.addEventListener('visibilitychange',this.visible);this.open()
  }
  disconnect(){
    this.wanted=false;this.env.document?.removeEventListener('visibilitychange',this.visible)
    this.close();this.env.clearTimeout(this.retry);this.retry=null;this.names=[]
    this.clear();this.notify('offline')
  }
  close(){
    this.voice?.leave(false)
    this.env.clearTimeout(this.watch);this.env.clearTimeout(this.heartbeat)
    const s=this.socket;this.socket=null
    if(s){s.onopen=s.onclose=s.onmessage=s.onerror=null;try{s.close()}catch{}}
  }
  clear(){
    this.onSeatReset?.()
    this.rev=0;this.previous=null;this.siren=0;this.bumps.length=0;this.peers.clear();this.dots.clear();this.id='';this.name='';this.count=0
  }
  schedule(full=false){
    this.close();this.clear()
    if(!this.wanted)return
    if(full)this.count=this.limit
    this.notify(full?'full':'reconnecting')
    const wait=full?32000:Math.min(30000,1000*2**Math.min(5,this.failures++))
    this.env.clearTimeout(this.retry)
    this.retry=this.env.setTimeout(()=>{
      this.retry=null
      if(this.wanted&&!this.env.document?.hidden)this.open()
    },Math.round(wait*(1+Math.random()*.12)))
  }
  open(){
    if(!this.env.WebSocket){this.notify('unavailable');return}
    this.notify(this.failures?'reconnecting':'connecting')
    let s
    try{
      const url=new URL('/online/ws',this.env.location.href);url.protocol=url.protocol==='https:'?'wss:':'ws:'
      url.searchParams.set('name',this.nickname)
      s=new this.env.WebSocket(url.href)
    }catch{this.schedule();return}
    this.socket=s;this.lastWire='';this.lastChecked=-Infinity;this.lastHeard=this.env.performance.now()
    const beat=()=>{
      if(this.socket!==s)return
      if(!this.env.document?.hidden){
        if(this.env.performance.now()-this.lastHeard>75000){this.schedule();return}
        this.send('{"op":"ping"}')
      }
      this.heartbeat=this.env.setTimeout(beat,25000)
    }
    s.onopen=()=>{if(this.socket===s)this.heartbeat=this.env.setTimeout(beat,25000)}
    s.onmessage=e=>{
      if(this.socket!==s||typeof e.data!=='string'||e.data.length>32000)return
      let m
      try{m=JSON.parse(e.data)}catch{return}
      if(!m||typeof m!=='object')return
      this.lastHeard=this.env.performance.now();this.receive(m)
    }
    s.onerror=()=>{if(this.socket===s)this.schedule()}
    s.onclose=e=>{if(this.socket===s)this.schedule(e.code===1013)}
    this.watch=this.env.setTimeout(()=>{if(this.socket===s&&!this.id)this.schedule()},12000)
  }
  send(wire){
    const s=this.socket
    if(!s||s.readyState!==1||s.bufferedAmount>32768)return false
    try{s.send(wire);return true}catch{this.schedule();return false}
  }
  sendCannon(origin,direction){
    return !!this.id&&!this.env.document?.hidden&&cannonVectors(origin,direction)&&
      this.send(JSON.stringify({op:'cannon',origin,direction}))
  }
  population(m){
    if(Number.isInteger(m.count)&&m.count>=0&&m.count<=this.limit)this.count=m.count
    if(Array.isArray(m.names))this.names=[...new Set(m.names.slice(0,10).map(onlineNickname).filter(Boolean))]
  }
  add(entry){
    if(!entry||!validId(entry.id)||entry.id===this.id)return
    let p=this.peers.get(entry.id)
    if(!p){
      if(this.peers.size>=9)return
      p={id:entry.id,name:'운전자',ready:false,samples:[]};this.peers.set(entry.id,p)
    }
    p.name=onlineNickname(entry.name)||p.name
    const s=state(entry.state);if(s)sample(p,s,this.env.performance.now())
  }
  receive(m){
    if(m.op==='taken'||m.op==='invalid'){
      this.wanted=false;this.close();this.clear()
      this.env.document?.removeEventListener('visibilitychange',this.visible)
      this.population(m);this.count=this.names.length;this.notify(m.op);return
    }
    if(m.op==='full'){this.population(m);this.schedule(true);return}
    if(m.op==='hello'&&validId(m.id)&&!this.id){
      this.env.clearTimeout(this.watch)
      if(Number.isSafeInteger(m.serverTime))this.clockOffset=m.serverTime-Date.now()
      this.id=m.id;this.name=onlineNickname(m.name)||this.nickname;this.failures=0
      this.population(m)
      if(Array.isArray(m.peers))for(const p of m.peers.slice(0,9))this.add(p)
      this.notify('online');return
    }
    if(!this.id)return
    if(m.op==='rink'){this.onRink?.(m.cars);return}
    if(m.op==='ride'){
      if(m.mode==='denied'){this.onRide?.(m);return}
      if(!validId(m.id)||!onlineNickname(m.name))return
      if(m.mode==='joined'||m.mode==='left'){this.onRide?.(m);return}
      const next=state(m.state)
      if(!next||next.rev!==(this.rev+1)%65536||next.life===undefined||
        !['drive','swap','passenger','exit'].includes(m.mode))return
      if(m.mode==='drive'?next.walking:!next.walking||!next.parked)return
      this.rev=next.rev;this.bumps.length=0;this.previous=null
      this.lastWire='';this.lastChecked=-Infinity
      this.onRide?.({...m,state:next})
      return
    }
    if(m.op==='cannon'){
      if(this.peers.has(m.id)&&!this.env.document?.hidden&&cannonVectors(m.origin,m.direction))
        this.onCannon?.(m.origin,m.direction)
      return
    }
    if(m.op==='chat'){
      const name=onlineNickname(m.name),text=chatText(m.text)
      if(validId(m.id)&&name&&text&&Array.from(text).length<=100)this.onChat?.({op:'chat',id:m.id,name,text})
      return
    }
    if(m.op==='chatError'){this.onChat?.(m);return}
    if(m.op==='games'){this.onGames?.(m);return}
    if(m.op==='voice'||m.op==='signal'){this.voice?.receive(m);return}
    if(m.op==='bump'){
      if(this.peers.has(m.peer)&&!this.env.document?.hidden&&this.bumps.length<9)
        this.bumps.push({msg:m,at:this.env.performance.now()})
      return
    }
    if(m.op==='count'){this.population(m);this.notify()}
    else if(m.op==='join')this.add(m)
    else if(m.op==='leave'){this.peers.delete(m.id);this.dots.delete(m.id)}
    else if(m.op==='state'){
      const p=this.peers.get(m.id),s=state(m.state)
      if(p&&s)sample(p,s,this.env.performance.now())
    }else if(m.op==='dots'&&Array.isArray(m.dots)){
      this.dots.clear()
      for(const [i,row] of m.dots.slice(0,10).entries()){
        if(!Array.isArray(row))continue
        const [id,x,z]=row
        if(validId(id)&&id!==this.id&&finite(x,16000)&&finite(z,16000))this.dots.set(id,{id,x,z,name:onlineNickname(m.names?.[i])})
      }
    }
  }
  broadcast(p,playing,now){
    const snapshot=state(p,true)
    if(!snapshot)return
    snapshot.life=p.life??0;snapshot.rev=this.rev
    snapshot.solid=!!(playing&&!p.fair&&!p.mount&&!p.riding&&!p.demo&&!p.flight&&!p.fall&&!p.wreck&&!p.impact?.launched)
    const wire=JSON.stringify({op:'state',state:snapshot})
    this.lastChecked=now
    // A stopped taxi still needs fresh samples to confirm a continuous stop.
    if((wire!==this.lastWire||snapshot.fair===bumperNumber||snapshot.taxi&&now-this.lastSent>=220)&&
      this.send(JSON.stringify({op:'state',state:snapshot,sent:Date.now()}))){
      this.lastWire=wire;this.lastSent=now;this.lastOutfit=p.outfit
    }
  }
  update(p,dt,playing=true){
    if(!this.id||this.env.document?.hidden)return
    const now=this.env.performance.now()
    if(playing&&p&&!p.riding&&!p.fair&&!p.mount)for(const {msg,at} of this.bumps){
      const peer=this.peers.get(msg.peer)
      if(!peer||now-at>=350||msg.peerLife!==undefined&&msg.peerLife!==peer.samples.at(-1)?.s.life)continue
      const cars=!msg.walking&&!msg.otherWalking
      if(cars&&recentlyHit(peer,p,now))continue
      if(applyBump(p,msg)){
        if(cars)markHit(peer,p,now,msg.closing>4)
        else peer.contactUntil=now+500
        this.lastChecked=-Infinity
        this.previous=null
      }
    }
    this.bumps.length=0
    this.siren=0
    let first=null
    const solid=playing&&driving(p)&&p.separate
    for(const peer of this.peers.values()){
      blend(peer,now)
      if(peer.ready&&peer.patrol&&peer.siren&&!peer.walking&&p)
        this.siren=Math.max(this.siren,1-Math.hypot(peer.x-p.x,peer.z-p.z)/132)
      if(!solid||!peer.ready||peer.riding||!driving(peer)){peer.previous=null;continue}
      const hit=occupiedContact(p,peer,this.previous,peer.previous)
      peer.previous=pose(peer)
      if(hit&&(!first||hit.t<first.hit.t))first={peer,hit}
    }
    if(first){
      const {peer,hit}=first
      if(!recentlyHit(peer,p,now)&&hit.closing>.12){
        // Send the actual contact position before resolving locally, so the
        // room can also see the crossing. Never write into the remote car.
        if(now-(this.lastContact??-Infinity)>200){
          this.broadcast(p,true,now);this.lastContact=now
        }
        if(applyBump(p,hit))markHit(peer,p,now,hit.closing>4)
        else holdContact(p,hit)
      }else holdContact(p,hit)
    }
    this.previous=solid?pose(p):null
    // The driver is the only source of motion for both seats, even between
    // packets. A passenger has a separate name and parked vehicle, not a body
    // that can collide with the car carrying them.
    for(const peer of this.peers.values()){
      const host=peer.riding===this.id?p:this.peers.get(peer.riding)
      if(peer.riding&&host){
        peer.x=host.x;peer.y=host.y;peer.z=host.z;peer.heading=host.heading;peer.lift=host.lift
      }
      if(peer.passenger)peer.passengerOutfit=peer.passenger===this.id?p?.outfit:this.peers.get(peer.passenger)?.outfit
    }
    if(p?.passenger)p.passengerOutfit=this.peers.get(p.passenger)?.outfit
    if(p?.riding&&this.lastOutfit===p.outfit)return
    const interval=this.peers.size||p?.racing||p?.fair===bumperNumber?100:p?.taxi?250:1000
    if(now-this.lastChecked+.01>=interval&&p)this.broadcast(p,playing,now)
  }
  draw(actors,camera,player,recording=null){
    if(!recording&&!this.id)return
    const time=recording?.time??this.env.performance.now()/1000
    for(const p of recording?.peers??this.peers.values()){
      if(!recording&&(!p.ready||player.riding===p.id))continue
      const d=Math.hypot(p.x-player.x,p.z-player.z)
      if(d>360)continue
      if(p.walking){
        if(p.mount)drawMount(actors,actors.w,p)
        else if(!p.riding&&!p.fair)actors.person(p,0,d)
        if(p.car){
          const range=Math.hypot(p.car.x-player.x,p.car.z-player.z)
          if(range<=360){actors.vehicle(p.car,false,range);drawWreck(actors,p.car,time)}
        }
      }
      else{
        actors.vehicle(p,false,d,true)
        if(p.delivery&&d<105)drawDeliveryBox(actors,p)
        drawWreck(actors,p,time)
      }
    }
  }
}
