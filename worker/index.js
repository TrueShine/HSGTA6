import {LIMIT,range,idleMs,readMessage,displayName,names} from './protocol.js'
import {movement,contact} from './collision.js'
import {RoomGames} from './matches.js'
import {RoomSeats} from './seats.js'
import {RoomRink} from './rink.js'
const wsRoute='/online/ws',statusRoute='/online/status'
const response=(body,status)=>new Response(body,{status,headers:{'Cache-Control':'no-store'}})
export default {
  async fetch(request,env){
    const url=new URL(request.url)
    if(url.pathname!==wsRoute&&url.pathname!==statusRoute){
      if(url.pathname.startsWith('/online/'))return response('Not found',404)
      return env.ASSETS?env.ASSETS.fetch(request):response('Not found',404)
    }
    if(request.method!=='GET')return response('Method not allowed',405)
    const origin=request.headers.get('Origin')
    if(origin&&origin!==url.origin)return response('Forbidden',403)
    if(url.pathname===wsRoute){
      if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return response('WebSocket required',426)
      if(origin!==url.origin)return response('Forbidden',403)
    }
    return env.ROOMS.getByName('hwasun').fetch(request)
  }
}
function send(socket,encoded){
  try{socket.send(encoded)}catch{try{socket.close(1011,'Disconnected')}catch{}}
}
const presence=m=>({op:'join',id:m.id,name:m.name,state:m.state})
// The western loop is over 400 m from the ticket gate. Keep the running
// train visible to the queue without expanding normal driving interest.
const atFair=s=>s.fair||s.x>=935&&s.x<=1146&&s.z>=1360&&s.z<=1485

// The attachments retain occupants and rate limits across hibernation. The
// alarm stores the next expiry time. Player records live with their sockets.
export class DriveRoom {
  constructor(ctx){
    this.ctx=ctx;this.members=new Map();this.checked=0;this.dotTime=0
    this.contacts=new Map();this.segments=new WeakMap()
    for(const socket of ctx.getWebSockets()){
      const m=socket.deserializeAttachment()
      if(m?.id&&socket.readyState===1)this.members.set(socket,m)
    }
    this.armedAt=Infinity
    this.seats=new RoomSeats(this,send)
    this.rink=new RoomRink(this.members,send)
    this.games=new RoomGames(this.members,send,()=>this.armAlarm())
    this.games.sync(Date.now())
  }
  armAlarm(){
    if(!this.members.size)return
    const next=Math.min(this.games.deadline,...[...this.members.values()].map(m=>m.last+idleMs+1))
    if(next>=this.armedAt)return
    this.armedAt=next;this.ctx.waitUntil(this.ctx.storage.setAlarm(next))
  }
  roster(){return [...this.members.values()].map(m=>m.name)}
  async fetch(request){
    const url=new URL(request.url)
    this.expire(Date.now())
    if(url.pathname===statusRoute)return Response.json({online:true,count:this.members.size,limit:LIMIT,names:this.roster()},
      {headers:{'Cache-Control':'no-store'}})
    const [client,server]=Object.values(new WebSocketPair())
    this.connect(server,url.searchParams.get('name'))
    return new Response(null,{status:101,webSocket:client})
  }
  count(except=null){
    const encoded=JSON.stringify({op:'count',count:this.members.size,limit:LIMIT,names:this.roster()})
    for(const socket of this.members.keys())if(socket!==except)send(socket,encoded)
  }
  connect(socket,requested){
    const now=Date.now()
    this.expire(now)
    const occupied=this.roster(),full=occupied.length>=LIMIT
    const clean=displayName(requested),invalid=!!requested&&!clean
    const taken=!!clean&&occupied.some(n=>n.toLowerCase()===clean.toLowerCase())
    if(full||taken||invalid){
      const msg=full?{op:'full',limit:LIMIT}:taken?{op:'taken',names:occupied}:{op:'invalid',reason:'name'}
      socket.accept()
      send(socket,JSON.stringify(msg))
      socket.close(full?1013:1008,full?'Room full':taken?'Nickname taken':'Invalid nickname')
      return
    }
    const name=clean||names.find(n=>!occupied.includes(n))
    const m={id:crypto.randomUUID(),name,state:null,links:[],last:now,tokens:24}
    this.ctx.acceptWebSocket(socket)
    this.members.set(socket,m)
    socket.serializeAttachment(m)
    send(socket,JSON.stringify({op:'hello',id:m.id,name,serverTime:now,count:this.members.size,limit:LIMIT,names:this.roster(),peers:[]}))
    if([...this.members.values()].some(o=>o.play)){
      if(now>=this.games.deadline)this.games.sync(now)
      send(socket,JSON.stringify(this.games.view(now)))
    }
    this.count(socket)
    if(this.members.size===1)this.armAlarm()
  }
  refreshVisibility(now,force=false){
    if(!force&&now-this.checked<1000)return
    this.checked=now
    for(const [socket,m] of this.members){
      const nearby=[]
      if(m.state)for(const o of this.members.values()){
        if(o===m||!o.state)continue
        const dx=o.state.x-m.state.x,dz=o.state.z-m.state.z
        if(dx*dx+dz*dz<=range*range||o.state.fair===4&&atFair(m.state)||m.state.fair===4&&atFair(o.state))nearby.push(o)
      }
      const ids=nearby.map(o=>o.id)
      const newcomers=nearby.filter(o=>!m.links.includes(o.id)),gone=m.links.filter(id=>!ids.includes(id))
      if(!gone.length&&!newcomers.length)continue
      for(const id of gone)send(socket,JSON.stringify({op:'leave',id}))
      for(const peer of newcomers)send(socket,JSON.stringify(presence(peer)))
      m.links=ids;socket.serializeAttachment(m)
    }
  }
  chat(socket,m,text,now){
    const available=Math.min(4,(m.chatTokens??4)+Math.max(0,now-(m.chatAt??now))/1000)
    if(available<1){
      if(now>=(m.nextChatWarning??0)){
        send(socket,'{"op":"chatError","reason":"slow"}')
        m.nextChatWarning=now+1000;socket.serializeAttachment(m)
      }
      return
    }
    m.chatTokens=available-1;m.chatAt=now;m.last=now
    if(text){
      const message=JSON.stringify({op:'chat',id:m.id,name:m.name,text})
      for(const peer of this.members.keys())send(peer,message)
    }else send(socket,'{"op":"chatError","reason":"invalid"}')
    // Only the allowance survives hibernation. Text is delivered to current occupants.
    socket.serializeAttachment(m)
  }
  voiceRoster(){
    const members=[]
    for(const m of this.members.values())if(m.voice)members.push({id:m.id,name:m.name})
    const encoded=JSON.stringify({op:'voice',members})
    for(const [socket,m] of this.members)if(m.voice)send(socket,encoded)
  }
  signal(m,msg){
    if(!m.voice||msg.to===m.id)return
    for(const [socket,to] of this.members){
      if(to.id!==msg.to||!to.voice)continue
      const payload=msg.description?{description:msg.description}:{candidate:msg.candidate}
      send(socket,JSON.stringify({op:'signal',from:m.id,...payload}))
      return
    }
  }
  cannon(m,msg,now){
    const s=m.state
    if(s?.type!=='tank'||!s.solid||s.walking||s.demo||s.flight||s.explosion!=null||
      now<(m.nextCannon??0))return
    const [x,y,z]=msg.origin
    // Allow for motion between the most recent position and this animation.
    if(Math.hypot(x-s.x,y-s.y,z-s.z)>12)return
    m.nextCannon=now+1450
    const encoded=JSON.stringify({op:'cannon',id:m.id,origin:msg.origin,direction:msg.direction})
    for(const [peer,other] of this.members){
      if(m.links.includes(other.id)&&other.state&&Math.hypot(other.state.x-s.x,other.state.z-s.z)<=range)
        send(peer,encoded)
    }
  }
  move(socket,m,next,now,sent){
    if(!this.seats.acceptMove(m,next,now))return
    this.rink.move(m,next,now)
    // Align simultaneous paths by capture time. Ignore clocks outside a short
    // window, and never allow a packet to rewind its own socket's timeline.
    const prev=m.state,at=sent>=now-400&&sent<=now+40?sent:now
    const time=Math.max(m.moved??at,at),dt=time-(m.moved??time)
    m.moved=time;m.state=next
    if(!prev||prev.life!==next.life)m.grace=now+300
    this.games.drive(m,prev,next,now)
    this.refreshVisibility(now,!prev||prev.fair!==next.fair)
    if(!prev)this.dotTime=0
    const motion=movement(prev,next,dt)
    let recent=this.segments.get(m)
    if(!recent||!motion||!m.links.length)recent=[]
    recent.push({time,next,motion})
    if(recent.length>6)recent.shift()
    this.segments.set(m,recent)
    if(!m.links.length)return
    const encoded=JSON.stringify({op:'state',id:m.id,state:next})
    let first=null
    for(const [target,o] of this.members){
      if(!m.links.includes(o.id))continue
      send(target,encoded)
      if(!motion||now<m.grace||now<o.grace)continue
      const key=m.id<o.id?m.id+':'+o.id:o.id+':'+m.id
      if(now<this.contacts.get(key))continue
      // One late packet can overlap several already received movement steps.
      // Keep the short history in memory only, outside the socket attachment.
      const frames=this.segments.get(o)||[{time:o.moved,next:o.state,motion:null}]
      for(const frame of frames){
        if(frame!==frames.at(-1)&&(!frame.motion||frame.time<=time-motion.dt))continue
        const hit=contact(prev,next,frame.next,motion,time-frame.time,frame.motion)
        if(hit&&(!first||hit.at<first.at))first={...hit,key,target,o}
      }
    }
    if(!first)return
    // Only the earliest hit is valid for this motion. A later contact must
    // use the post-impact velocity reported on a subsequent step.
    const {one:a,two:b,key,target,o}=first
    this.segments.delete(m);this.segments.delete(o)
    this.contacts.set(key,now+(a.launch||b.launch?1300:a.walking&&b.walking?200:a.closing>4?540:180))
    send(socket,JSON.stringify({...a,peer:o.id}))
    send(target,JSON.stringify({...b,peer:m.id}))
    if(!a.walking&&!b.walking&&o.state.solid&&!o.state.flight&&!o.state.demo&&o.state.explosion==null&&o.state.life===b.life)this.games.tag(m,o,now)
  }
  webSocketMessage(socket,data){
    const m=this.members.get(socket)
    if(!m)return
    const now=Date.now()
    if(now-m.last>=idleMs){socket.close(1001,'Idle');this.remove(socket);return}
    const msg=readMessage(data)
    if(msg?.op==='chat'){
      if(now>=this.games.deadline)this.games.sync(now)
      this.chat(socket,m,msg.text,now);return
    }
    // ICE gathering can produce many candidates for each of nine peers.
    // Give signaling its own bucket so a connection burst cannot starve driving.
    const rtc=msg?.op==='signal',key=rtc?'rtcTokens':'tokens',stamp=rtc?'rtcAt':'motionAt'
    const capacity=rtc?150:24,previous=m[stamp]??m.last
    m[key]=Math.min(capacity,(m[key]??capacity)+Math.max(0,now-previous)*(rtc?.016:.015))-1
    if(!msg||m[key]<0){socket.close(1008,'Invalid or excessive messages');this.remove(socket);return}
    m[stamp]=now;m.last=now
    if(now>=this.games.deadline)this.games.sync(now)
    if(msg.op==='voice'){
      m.voice=msg.on
      this.voiceRoster()
    }else if(msg.op==='play'){
      if(this.games.accepts(msg.mode)){
        if(msg.mode)this.seats.release(m,now)
        this.games.select(m,msg.mode,now)
      }
    }else if(msg.op==='board')this.seats.board(socket,m,msg,now)
    else if(msg.op==='unride')this.seats.unride(socket,m,now)
    else if(msg.op==='signal')this.signal(m,msg)
    else if(msg.op==='cannon')this.cannon(m,msg,now)
    else if(msg.op==='state')this.move(socket,m,msg.state,now,msg.sent)
    else send(socket,'{"op":"pong"}')
    if(this.members.size>1&&now-this.dotTime>=5000){
      // The observing driver may be stopped and not sending state updates.
      const dots=[],names=[]
      for(const o of this.members.values())if(o.state){
        dots.push([o.id,Math.round(o.state.x),Math.round(o.state.z)]);names.push(o.name)
      }
      const encoded=JSON.stringify({op:'dots',dots,names})
      for(const peer of this.members.keys())send(peer,encoded)
      this.dotTime=now
    }
    socket.serializeAttachment(m)
  }
  remove(socket){
    // A close event may wake a hibernated object after getWebSockets has
    // already dropped this socket. Its attachment still identifies the leaver.
    const old=this.members.get(socket)||socket.deserializeAttachment()
    if(!old)return
    this.members.delete(socket)
    if(old.kart)this.rink.move(old,null,Date.now())
    this.seats.remove(old,Date.now())
    for(const key of this.contacts.keys())if(key.split(':').includes(old.id))this.contacts.delete(key)
    try{socket.serializeAttachment(null)}catch{}
    for(const [peer,m] of this.members){
      if(m.links.includes(old.id)){
        m.links=m.links.filter(id=>id!==old.id);peer.serializeAttachment(m)
      }
      send(peer,JSON.stringify({op:'leave',id:old.id}))
    }
    this.count()
    if(old.voice)this.voiceRoster()
    if(old.play)this.games.sync(Date.now(),true)
    if(!this.members.size)this.armedAt=Infinity
  }
  webSocketClose(socket){this.remove(socket);try{socket.close(1000,'Disconnected')}catch{}}
  webSocketError(socket){this.webSocketClose(socket)}
  expire(now){
    for(const [socket,m] of this.members)if(now-m.last>=idleMs||socket.readyState!==1){
      try{socket.close(1001,'Idle')}catch{}
      this.remove(socket)
    }
  }
  async alarm(){
    const now=Date.now()
    this.armedAt=Infinity
    this.expire(now);this.games.sync(now);this.armAlarm()
  }
}
