import {onlineNickname} from './online.js'

const stop=stream=>{for(const track of stream?.getTracks()||[])track.stop()}
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id)
function audioDescription(d){
  if(!d||!['offer','answer'].includes(d.type)||typeof d.sdp!=='string'||d.sdp.length>24000)return false
  const media=d.sdp.split(/\r?\n/).filter(line=>line.startsWith('m='))
  return media.length===1&&media[0].startsWith('m=audio ')
}

export class Voice{
  constructor(online,onChange=()=>{}){
    this.online=online;this.env=online.env||globalThis;this.change=onChange
    this.state='off';this.muted=false;this.peers=new Map();this.speaking=new Set()
    this.generation=0;this.stream=null;this.timer=null
    this.pagehide=()=>this.leave()
    online.voice=this
  }
  send(data){return this.online.send(JSON.stringify(data))}
  async join(){
    if(this.state==='on')return true
    if(this.state==='requesting'||this.online.state!=='online'||!this.online.id)return false
    if(!this.env.navigator?.mediaDevices?.getUserMedia||!this.env.RTCPeerConnection){
      this.state='unsupported';this.change();return false
    }
    const generation=++this.generation,id=this.online.id
    this.state='requesting';this.muted=false
    this.env.addEventListener?.('pagehide',this.pagehide);this.change()
    try{
      const stream=await this.env.navigator.mediaDevices.getUserMedia({
        audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false})
      if(generation!==this.generation||id!==this.online.id||this.online.state!=='online'){
        stop(stream);return false
      }
      this.stream=stream
      const track=stream.getAudioTracks()[0]
      if(!track||track.readyState==='ended')throw new Error('No microphone')
      track.onended=()=>{if(this.stream===stream)this.leave()}
      this.state='on'
      if(!this.send({op:'voice',on:true}))throw new Error('Room unavailable')
      this.change();return true
    }catch(e){
      if(generation!==this.generation)return false
      this.leave(false)
      this.state=e?.name==='NotAllowedError'||e?.name==='SecurityError'?'denied':'error'
      this.change();return false
    }
  }
  leave(announce=true){
    const wasOn=this.state==='on',changed=this.state!=='off'
    ++this.generation
    this.state='off';this.muted=false
    this.env.removeEventListener?.('pagehide',this.pagehide)
    this.env.clearTimeout(this.timer);this.timer=null
    const stream=this.stream;this.stream=null
    for(const t of stream?.getTracks()||[])t.onended=null
    stop(stream)
    for(const p of this.peers.values())this.drop(p)
    this.speaking.clear()
    if(wasOn&&announce&&this.online.id)this.send({op:'voice',on:false})
    if(changed)this.change()
  }
  toggleMute(){
    if(this.state!=='on')return
    this.muted=!this.muted
    for(const t of this.stream.getAudioTracks())t.enabled=!this.muted
    this.change()
  }
  mutePeer(id,muted){
    const p=this.peers.get(id)
    if(!p)return
    p.muted=!!muted;if(p.audio)p.audio.muted=p.muted
    if(muted)this.speaking.delete(id)
    this.change()
  }
  async play(p){
    if(!p.audio)return
    const before=p.blocked
    try{await p.audio.play();p.blocked=false}catch{p.blocked=true}
    if(this.peers.get(p.id)===p&&p.blocked!==before)this.change()
  }
  async resume(){await Promise.all([...this.peers.values()].map(p=>this.play(p)))}
  drop(p){
    this.peers.delete(p.id);this.speaking.delete(p.id)
    const pc=p.pc
    pc.ontrack=pc.onicecandidate=pc.onconnectionstatechange=null
    pc.close()
    if(p.audio){p.audio.pause();p.audio.srcObject=null;p.audio.remove();p.audio=null}
    p.pending.length=0
  }
  create(member){
    const pc=new this.env.RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]})
    const p={id:member.id,name:onlineNickname(member.name)||'운전자',pc,muted:false,blocked:false,
      connected:false,audio:null,receiver:null,pending:[],chain:Promise.resolve(),restarted:false}
    this.peers.set(p.id,p)
    const live=()=>this.state==='on'&&this.peers.get(p.id)===p
    pc.onicecandidate=e=>{
      if(!e.candidate||!live())return
      const {candidate,sdpMid,sdpMLineIndex,usernameFragment}=e.candidate
      this.send({op:'signal',to:p.id,candidate:{candidate,sdpMid,sdpMLineIndex,usernameFragment}})
    }
    pc.ontrack=e=>{
      if(!live()||e.track.kind!=='audio')return
      p.receiver=e.receiver
      if(!p.audio){
        p.audio=this.env.document.createElement('audio')
        p.audio.autoplay=true;p.audio.playsInline=true;p.audio.hidden=true
        p.audio.muted=p.muted;this.env.document.body.appendChild(p.audio)
      }
      p.audio.srcObject=e.streams?.[0]||new this.env.MediaStream([e.track])
      this.play(p);this.levels()
    }
    pc.onconnectionstatechange=()=>{
      if(!live())return
      p.connected=pc.connectionState==='connected'
      if(pc.connectionState==='failed'&&!p.restarted&&this.online.id<p.id){
        p.restarted=true;this.enqueue(p,()=>this.offer(p,true))
      }
      this.change()
    }
    for(const t of this.stream.getAudioTracks())pc.addTrack(t,this.stream)
    if(this.online.id<p.id)this.enqueue(p,()=>this.offer(p,false))
  }
  enqueue(p,task){
    const live=()=>this.state==='on'&&this.peers.get(p.id)===p
    p.chain=p.chain.then(()=>live()?task():undefined).catch(()=>{
      if(live()){p.connected=false;this.change()}
    })
  }
  async offer(p,restart){
    const offer=await p.pc.createOffer(restart?{iceRestart:true}:undefined)
    if(this.peers.get(p.id)!==p)return
    await p.pc.setLocalDescription(offer)
    if(this.peers.get(p.id)===p)this.send({op:'signal',to:p.id,description:{type:offer.type,sdp:offer.sdp}})
  }
  receive(m){
    if(this.state!=='on')return
    if(m.op==='voice'&&Array.isArray(m.members)){
      const next=new Map()
      for(const member of m.members.slice(0,10)){
        if(validId(member?.id)&&member.id!==this.online.id)next.set(member.id,member)
      }
      for(const p of this.peers.values())if(!next.has(p.id))this.drop(p)
      for(const member of next.values())if(!this.peers.has(member.id)){
        try{this.create(member)}catch{
          const peer=this.peers.get(member.id)
          if(peer)this.drop(peer)
        }
      }
      this.change();return
    }
    const p=this.peers.get(m.from)
    if(m.op!=='signal'||!p)return
    const d=m.description,c=m.candidate
    if(c&&typeof c.candidate==='string'&&c.candidate.length<=2048){
      this.enqueue(p,async()=>{
        if(p.pc.remoteDescription)await p.pc.addIceCandidate(c)
        else if(p.pending.length<64)p.pending.push(c)
      })
    }else if(audioDescription(d)){
      const initiator=this.online.id<p.id
      if(initiator!==(d.type==='answer'))return
      this.enqueue(p,async()=>{
        if(initiator&&p.pc.signalingState!=='have-local-offer')return
        await p.pc.setRemoteDescription(d)
        for(const ice of p.pending.splice(0)){
          try{await p.pc.addIceCandidate(ice)}catch{/* A stale network route needn't block the answer. */}
        }
        if(!initiator&&this.peers.get(p.id)===p){
          const answer=await p.pc.createAnswer()
          await p.pc.setLocalDescription(answer)
          if(this.peers.get(p.id)===p)this.send({op:'signal',to:p.id,description:{type:answer.type,sdp:answer.sdp}})
        }
      })
    }
  }
  levels(){
    if(this.timer!==null||this.state!=='on')return
    const generation=this.generation
    this.timer=this.env.setTimeout(async()=>{
      const active=new Set()
      await Promise.all([...this.peers.values()].map(async p=>{
        if(p.muted||p.blocked||!p.receiver?.getStats)return
        try{
          const stats=await p.receiver.getStats()
          for(const r of stats.values())if(r.type==='inbound-rtp'&&r.audioLevel>.035)active.add(p.id)
        }catch{/* Audio level reporting varies across browsers. */}
      }))
      if(this.generation!==generation)return
      this.timer=null
      for(const id of active){
        const p=this.peers.get(id)
        if(!p||p.muted||p.blocked)active.delete(id)
      }
      const changed=active.size!==this.speaking.size||[...active].some(id=>!this.speaking.has(id))
      this.speaking=active;if(changed)this.change()
      if(this.peers.size)this.levels()
    },650)
  }
}
