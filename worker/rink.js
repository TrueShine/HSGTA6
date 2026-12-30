import {bumperNumber,bumperRide,newBumper,steerBumper,stepBumpers} from './bumper.js'

// Players send only the controls that affect the rink. One simulation
// resolves every pair, even if both players submit a hit in the same frame.
// Use the existing motion packets as the clock, so no timer keeps a room up.
export class RoomRink{
  constructor(members,send){
    this.members=members
    this.send=send
    this.at=0
    for(const m of members.values())if(m.kart)this.at=Math.max(this.at,m.kart.at)
  }
  move(member,next,now){
    if(!member.kart&&next?.fair!==bumperNumber)return
    const carts=[]
    for(const m of this.members.values())if(m.kart)carts.push(m.kart)
    const events=carts.map(c=>c.bounce)
    for(const c of carts)if(now-c.inputAt>450)steerBumper(c,0,0,true)
    stepBumpers(carts,(now-this.at)/1000)
    this.at=now
    const join=next?.fair===bumperNumber&&(!member.kart||next.life!==member.kart.life)
    const changed=join||next?.fair!==bumperNumber||carts.some((c,i)=>c.bounce!==events[i])
    if(next?.fair!==bumperNumber)delete member.kart
    else{
      if(join){
        const others=carts.filter(c=>c!==member.kart)
        const slot=Array.from({length:bumperRide.slots},(_,s)=>s).find(s=>!others.some(c=>c.slot===s))
        member.kart={...newBumper(slot,others),id:member.id,life:next.life}
      }
      const c=member.kart
      c.inputAt=now;c.outfit=next.outfit||0
      steerBumper(c,next.pedal,next.steer||0,next.braking)
    }
    const snapshot=[]
    for(const [socket,m] of this.members){
      const c=m.kart
      if(!c)continue
      const s=m===member?next:m.state
      // Spectators see the same position via the normal nearby-player feed.
      s.x=c.x;s.z=c.z;s.heading=c.heading;s.fairSlot=c.slot;s.speed=Math.hypot(c.vx,c.vz)
      // Save everyone at each impact and at least once per input interval.
      // In a full room the other nine packets in that interval use live state.
      if(m===member||changed||now-c.at>=100){
        c.at=now
        if(m!==member)socket.serializeAttachment(m)
      }
      snapshot.push(c)
    }
    if(!snapshot.length)return
    const payload=JSON.stringify({op:'rink',cars:snapshot},(_,n)=>typeof n==='number'?Math.round(n*1000)/1000:n)
    for(const [ws,m] of this.members)if(m.kart&&(m===member||changed))this.send(ws,payload)
  }
}
