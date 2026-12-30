// One public room. High-rate state travels only between nearby drivers.
import {chatText} from './chat-text.js'
import {bodies} from './bodies.js'
import {bumperNumber,bumperRide} from './bumper.js'
export const LIMIT=10,visibleLimit=LIMIT-1,range=320,idleMs=120000
const modes=new Set(['cruise','landing','stunt','ramp','loop','park','fall','sink'])
const fairSeats=[0,24,10,10,12,12,12,6,bumperRide.slots]
const bounds={x:[-16000,16000],y:[-1500,4000],z:[-16000,16000],lift:[-500,2000],speed:[-300,300],lateral:[-100,100],lean:[-1.6,1.6],stride:[0,3],strike:[-1,1],jump:[0,30],steer:[-1,1],wing:[0,1],canopy:[0,1],explosion:[0,1]}
const revision=n=>Number.isInteger(n)&&n>=0&&n<=65535
export const names=['뽕','찌','르','고','팡','화','순','쥐','티','에']
export function displayName(raw){
  if(typeof raw!=='string'||raw.length>80)return ''
  const value=raw.normalize('NFKC').trim()
  return !/^[\u115f\u1160]+$/u.test(value)&&/^[\p{Script=Hangul}A-Za-z0-9_-]{1,10}$/u.test(value)?value:''
}
function signal(m){
  if(typeof m.to!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(m.to)||
    (m.description!==undefined)===(m.candidate!==undefined))return null
  const to=m.to
  if(m.description){
    const {type,sdp}=m.description
    if(!['offer','answer'].includes(type)||typeof sdp!=='string'||sdp.length>16384||!/^v=0\r?\n/.test(sdp)||
      !/^m=audio /m.test(sdp)||/^m=(?!audio )/m.test(sdp)||
      /[^\t\r\n\x20-\x7e]/.test(sdp))return null
    return {op:'signal',to,description:{type,sdp}}
  }
  const c=m.candidate
  if(!c||typeof c.candidate!=='string'||c.candidate.length>2048||/[^\x20-\x7e]/.test(c.candidate))return null
  const candidate={candidate:c.candidate}
  for(const key of ['sdpMid','usernameFragment']){
    const value=c[key]
    if(value!==undefined){
      if(value!==null&&(typeof value!=='string'||value.length>256||/[^\x20-\x7e]/.test(value)))return null
      candidate[key]=value
    }
  }
  const line=c.sdpMLineIndex
  if(line!==undefined){
    if(line!==null&&(!Number.isInteger(line)||line<0||line>65535))return null
    candidate.sdpMLineIndex=line
  }
  return {op:'signal',to,candidate}
}
const chatHeader=/^\s*\{\s*"op"\s*:\s*"chat"\s*[,}]/
export function readMessage(data){
  if(typeof data!=='string')return null
  // Reject an oversized client chat without decoding its body or dropping the driver.
  if(data.length>20000)return chatHeader.test(data.slice(0,160))?{op:'chat',text:''}:null
  let m
  try{m=JSON.parse(data)}catch{return chatHeader.test(data.slice(0,160))?{op:'chat',text:''}:null}
  if(m?.op==='chat'){
    const text=data.length<=1400?chatText(m.text):''
    return {op:'chat',text:[...text].length<=100?text:''}
  }
  if(m?.op==='signal')return signal(m)
  if(data.length>1400)return null
  if(m?.op==='play')return ['tag','taxi','shuffle',''].includes(m.mode)?{op:'play',mode:m.mode}:null
  if(m?.op==='voice')return typeof m.on==='boolean'?{op:'voice',on:m.on}:null
  if(m?.op==='ping')return {op:'ping'}
  if(m?.op==='unride')return {op:'unride'}
  if(m?.op==='board'){
    if(typeof m.to!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(m.to)||
      !['drive','passenger'].includes(m.seat)||!revision(m.life))return null
    return {op:'board',to:m.to,seat:m.seat,life:m.life}
  }
  if(m?.op==='cannon'){
    const {origin,direction}=m
    if(![origin,direction].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))||
      Math.abs(Math.hypot(...direction)-1)>.01)return null
    return {op:'cannon',origin,direction}
  }
  const v=m?.state
  if(m?.op!=='state'||!v||typeof v!=='object'||Array.isArray(v))return null
  const state={}
  for(const key of ['x','y','z','heading'])if(!Number.isFinite(v[key]))return null
  for(const [key,[min,max]] of Object.entries(bounds)){
    if(v[key]===undefined)continue
    if(!Number.isFinite(v[key])||v[key]<min||v[key]>max)return null
    state[key]=v[key]
  }
  for(const key of ['heading','pitch','roll','phase','wheel']){
    if(v[key]===undefined)continue
    if(!Number.isFinite(v[key]))return null
    state[key]=v[key]%(2*Math.PI)
  }
  for(const key of ['walking','braking','patrol','taxi','siren','descending','smoking','solid','demo','rooftop','exhibit']){
    if(v[key]===undefined)continue
    if(typeof v[key]!=='boolean')return null
    state[key]=v[key]
  }
  for(const key of ['life','rev']){
    if(v[key]===undefined)continue
    if(!revision(v[key]))return null
    state[key]=v[key]
  }
  if(v.outfit!==undefined){
    if(!Number.isInteger(v.outfit)||v.outfit<0||v.outfit>5)return null
    state.outfit=v.outfit
  }
  if(v.tune!==undefined){
    const tune=v.tune
    // Aero and underglow reserve a few codes inside the 17-bit loadout.
    if(!Number.isInteger(tune)||tune<0||tune>0x1ffff||((tune>>2)&3)>2||((tune>>6)&7)>4)return null
    if(tune)state.tune=tune
  }
  if(v.type!==undefined&&(typeof v.type!=='string'||!Object.hasOwn(bodies,v.type)))return null
  state.type=v.type||'sport'
  if(v.fair!==undefined||v.fairSlot!==undefined||v.fairStart!==undefined){
    if(!v.walking||!Number.isInteger(v.fair)||!fairSeats[v.fair])return null
    if(!Number.isInteger(v.fairSlot)||v.fairSlot<0||v.fairSlot>=fairSeats[v.fair])return null
    state.fair=v.fair;state.fairSlot=v.fairSlot;state.solid=false
    if(v.fair===bumperNumber){
      if(!Number.isFinite(v.pedal)||Math.abs(v.pedal)>1||v.fairStart!==undefined||!revision(v.life))return null
      state.pedal=v.pedal
    }else if(v.fair>=4){
      if(!Number.isSafeInteger(v.fairStart)||v.fairStart<=0)return null
      state.fairStart=v.fairStart
    }else if(v.fairStart!==undefined)return null
  }
  if(v.pedal!==undefined&&v.fair!==bumperNumber)return null
  if(v.mount!==undefined){
    if(!v.walking||v.fair||v.flight||v.demo||v.rooftop||v.strike||!['pig','cow','horse'].includes(v.mount))return null
    state.mount=v.mount;state.solid=false
  }
  if(v.delivery!==undefined){
    if(typeof v.delivery!=='boolean'||v.delivery&&state.type!=='rexton')return null
    if(v.delivery)state.delivery=true
  }
  if(v.color!==undefined&&(typeof v.color!=='string'||!/^#[\da-f]{6}$/i.test(v.color)))return null
  state.color=v.color||'#12161d'
  if(v.registration&&typeof v.registration==='string'&&/^[가-힣\d ]{1,15}$/.test(v.registration))state.registration=v.registration
  if(v.flight!=null&&!modes.has(v.flight))return null
  state.flight=v.flight||null
  if(v.parkGround!==undefined){
    if(state.flight!=='park'||v.parkGround!==true)return null
    state.parkGround=true
  }
  if(state.flight==='park')state.solid=false
  if(v.parked!==undefined){
    const p=v.parked
    if(!v.walking||!Array.isArray(p)||p.length!==5||!p.every(Number.isFinite)||
      Math.abs(p[0])>16000||p[1]<-1500||p[1]>4000||Math.abs(p[2])>16000||p[4]<-500||p[4]>2000)return null
    state.parked=[p[0],p[1],p[2],p[3]%(2*Math.PI),p[4]]
  }
  if(v.damage!==undefined){
    const d=v.damage
    if(!Array.isArray(d)||d.length>16||d.length%4||
      !d.every((n,i)=>Number.isFinite(n)&&Math.abs(n)<=[2.5,8,.67,.67][i%4]))return null
    state.damage=d
  }
  return Number.isSafeInteger(m.sent)?{op:'state',state,sent:m.sent}:{op:'state',state}
}
