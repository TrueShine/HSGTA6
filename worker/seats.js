import {bodies} from './bodies.js'

const singleSeat=new Set(['bike','tank','apc','helicopter','plane','fighter'])
const active=m=>m?.state?.rev!==undefined&&m.state.life!==undefined&&m.state.solid&&
  !m.play&&!m.state.mount&&!m.state.rooftop&&!m.state.flight&&!m.state.demo&&m.state.explosion==null&&!(m.state.jump>.05)
const nextRevision=s=>({rev:(s.rev+1)%65536,life:(s.life+1)%65536})
const stopped={speed:0,lateral:0,steer:0,pitch:0,roll:0,lean:0,jump:0,stride:0,strike:0,braking:false}
const position=s=>({x:s.x,y:s.y,z:s.z,heading:s.heading,lift:s.lift||0})
const parkedPosition=([x,y,z,heading,lift])=>({x,y,z,heading,lift})

// Match the front cab and bus door locations used by local boarding.
function nearDoor(walker,car,type){
  if(Math.abs(walker.y-car.y)>1.6||Math.abs((walker.lift||0)-car.lift)>1.6)return false
  const dx=walker.x-car.x,dz=walker.z-car.z,s=Math.sin(car.heading),c=Math.cos(car.heading)
  const along=dx*s-dz*c,side=dx*c+dz*s,body=bodies[type]
  let across=Math.abs(Math.abs(side)-body.width*.5),past
  if(type==='bus'){
    across=side-body.width*.5
    past=Math.min(Math.abs(along-4.08),Math.abs(along+1.28))-.8
  }else if(['truck','porter','bongo'].includes(type)){
    past=Math.abs(along-1.32)-.68
  }else{
    past=Math.abs(along-(type==='rexton'?.55:.15))-(type==='rexton'?1.13:body.length*.32)
  }
  return Math.hypot(across,Math.max(0,past))<=2.65
}

const carFields=['type','color','registration','tune','patrol','canopy','smoking','damage','taxi','exhibit']
function carData(s){
  return Object.fromEntries(carFields.filter(k=>s[k]!==undefined).map(k=>[k,s[k]]))
}
function walkerWithCar(foot,source){
  const fresh={...foot}
  for(const key of carFields)delete fresh[key]
  return {...fresh,...carData(source),parked:source.parked,...nextRevision(foot)}
}

export class RoomSeats{
  constructor(room,send){
    this.room=room
    this.send=(socket,msg)=>send(socket,JSON.stringify(msg))
  }
  member(id){
    for(const m of this.room.members.values())if(m.id===id)return m
  }
  notify(member,mode,other,withState=false){
    for(const [socket,m] of this.room.members)if(member===m){
      const msg={op:'ride',mode,id:other.id,name:other.name}
      if(withState)msg.state=m.state
      this.send(socket,msg)
      return
    }
  }
  publish(member,now){
    if(!this.member(member.id))return
    this.room.segments.delete(member)
    member.grace=now+300
    for(const [socket,m] of this.room.members){
      if(m===member)socket.serializeAttachment(m)
      else if(member.links.includes(m.id))this.send(socket,{op:'state',id:member.id,state:member.state})
    }
  }
  board(socket,m,msg,now){
    const host=this.member(msg.to),s=m.state,h=host?.state
    const deny=reason=>this.send(socket,{op:'ride',mode:'denied',reason})
    if(m===host||!active(m)||!s.walking||!s.parked||s.riding||!active(host)||h.riding||
      msg.life!==h.life)return deny('busy')
    if(!m.links.includes(host.id))return deny('far')
    const drive=msg.seat==='drive'
    if(drive&&(!h.walking||!h.parked))return deny('busy')
    if(!drive&&(h.walking||singleSeat.has(h.type)))return deny('busy')
    if(h.passenger)return deny('full')
    if(!drive&&Math.abs(h.speed||0)>1.35)return deny('moving')
    const car=drive?parkedPosition(h.parked):position(h)
    if(!nearDoor(s,car,h.type))return deny('far')
    if(drive){
      m.state={...carData(h),...car,...stopped,...nextRevision(s),walking:false,solid:true}
      if(s.outfit!==undefined)m.state.outfit=s.outfit
      host.state=walkerWithCar(h,s)
      this.notify(m,'drive',host,true)
      this.notify(host,'swap',m,true)
    }else{
      m.rideEntry=position(s)
      m.state={...s,...car,...stopped,...nextRevision(s),walking:true,solid:false,riding:host.id}
      host.state={...h,passenger:m.id}
      this.notify(m,'passenger',host,true)
      this.notify(host,'joined',m)
    }
    this.room.refreshVisibility(now,true)
    this.publish(m,now);this.publish(host,now)
  }
  unride(socket,m,now){
    if(!m.state?.riding)return this.send(socket,{op:'ride',mode:'denied',reason:'busy'})
    if(this.member(m.state.riding)?.state?.flight==='park')return this.send(socket,{op:'ride',mode:'denied',reason:'stunt'})
    this.release(m,now)
  }
  release(member,now){
    const state=member.state
    const host=state?.riding?this.member(state.riding):member
    const guest=state?.riding?member:this.member(state?.passenger)
    if(!host||guest?.state?.riding!==host.id||host.state?.passenger!==guest.id)return
    const h=host.state,g=guest.state
    // The client checks terrain and clearance on both sides when placing the walker.
    const offset=bodies[h.type].width*.5+.86
    const car=position(h)
    car.x=Math.max(-16000,Math.min(16000,car.x+Math.cos(h.heading)*offset))
    car.z=Math.max(-16000,Math.min(16000,car.z+Math.sin(h.heading)*offset))
    const exit=h.flight==='park'&&guest.rideEntry?guest.rideEntry:car
    delete guest.rideEntry
    guest.state={...g,...exit,...stopped,...nextRevision(g),walking:true,solid:true}
    delete guest.state.riding
    host.state={...h};delete host.state.passenger
    this.notify(guest,'exit',host,true);this.notify(host,'left',guest)
    this.room.refreshVisibility(now,true)
    this.publish(guest,now);this.publish(host,now)
  }
  acceptMove(member,next,now){
    const prev=member.state
    if((prev?.rev!==undefined||next.rev!==undefined)&&next.rev!==(prev?.rev??0))return false
    if(prev?.riding){
      if(next.outfit!==undefined&&next.outfit!==prev.outfit){
        member.state={...prev,outfit:next.outfit}
        this.publish(member,now)
      }
      return false
    }
    if(!prev?.passenger)return true
    if(next.walking||next.life!==prev.life||next.type!==prev.type||(next.flight&&next.flight!=='park')||next.demo||
      next.rooftop||next.explosion!=null){
      this.release(member,now)
    }else{
      const guest=this.member(prev.passenger)
      if(guest?.state.riding===member.id){
        next.passenger=guest.id
        Object.assign(guest.state,position(next))
        for(const [socket,m] of this.room.members)if(m===guest){socket.serializeAttachment(m);break}
      }
    }
    return true
  }
  remove(member,now){
    // A close can wake the room after its socket disappeared from the map.
    if(member.state?.passenger)this.release(member,now)
    if(member.state?.riding){
      const host=this.member(member.state.riding)
      if(host?.state.passenger===member.id){
        host.state={...host.state}
        delete host.state.passenger
        this.notify(host,'left',member)
        this.publish(host,now)
      }
    }
  }
}
