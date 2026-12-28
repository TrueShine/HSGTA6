import assert from 'node:assert/strict'
import test from 'node:test'
import {Voice} from '../public/src/voice.js'
const settle=()=>new Promise(r=>setImmediate(r))
function fixture(id='a'){
 const sends=[],pcs=[],listeners=new Map(),tracks=[],els=[]
 let grant,permission='allowed'
 const env={navigator:{mediaDevices:{getUserMedia(opts){
   assert.equal(opts.video,false);assert.ok(opts.audio)
   if(permission==='denied')return Promise.reject(Object.assign(new Error(),{name:'NotAllowedError'}))
   const track={kind:'audio',readyState:'live',enabled:true,stop(){this.readyState='ended'}}
   tracks.push(track);const stream={getTracks:()=>[track],getAudioTracks:()=>[track]}
   return permission==='pending'?new Promise(r=>{grant=()=>r(stream)}):Promise.resolve(stream)
 }}},addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k),setTimeout,clearTimeout,
 document:{body:{appendChild(){}},createElement(){const a={play:async()=>{},pause(){},remove(){}};els.push(a);return a}},
 RTCPeerConnection:class{
   constructor(c){this.config=c;this.signalingState='stable';pcs.push(this);this.added=[]}
   addTrack(t){this.added.push(t)} async createOffer(){return {type:'offer',sdp:'v=0\r\nm=audio 9 RTP/AVP 0\r\n'}}
   async createAnswer(){return {type:'answer',sdp:'v=0\r\nm=audio 9 RTP/AVP 0\r\n'}}
   async setLocalDescription(s){this.localDescription=s;this.signalingState=s.type==='offer'?'have-local-offer':'stable'}
   async setRemoteDescription(s){this.remoteDescription=s;this.signalingState=s.type==='offer'?'have-remote-offer':'stable'}
   async addIceCandidate(c){assert.ok(this.remoteDescription);this.ice=c}
   close(){this.closed=true}
 }}
 const online={env,id,name:'팡',state:'online',send(w){sends.push(JSON.parse(w));return true}}
 const voice=new Voice(online,()=>{})
 return {voice,online,sends,pcs,tracks,els,listeners,permission:p=>{permission=p},grant:()=>grant()}
}
test('capture requires join; leave during permission never publishes and stops the resulting track',async()=>{
 const f=fixture();assert.equal(f.tracks.length,0);f.permission('pending')
 const pending=f.voice.join();assert.equal(f.voice.state,'requesting');f.voice.leave()
 f.grant();assert.equal(await pending,false);assert.equal(f.tracks[0].readyState,'ended')
 assert.equal(f.sends.length,0);assert.equal(f.voice.state,'off')
 f.permission('denied');assert.equal(await f.voice.join(),false);assert.equal(f.voice.state,'denied')
})
test('one offer per pair, sender mute, playback mute, and complete pagehide cleanup',async()=>{
 const f=fixture();assert.equal(await f.voice.join(),true)
 const roster={op:'voice',members:[{id:'a',name:'팡'},{id:'b',name:'고'}]}
 f.voice.receive(roster);f.voice.receive(roster);await settle()
 assert.equal(f.pcs.length,1);assert.equal(f.sends.filter(m=>m.description?.type==='offer').length,1)
 assert.equal(f.pcs[0].added[0],f.tracks[0])
 f.voice.toggleMute();assert.equal(f.tracks[0].enabled,false)
 f.voice.mutePeer('b',true);assert.equal(f.voice.peers.get('b').muted,true)
 f.pcs[0].ontrack({track:{kind:'audio'},streams:[{}]});assert.ok(f.els[0].muted)
 f.listeners.get('pagehide')();assert.ok(f.pcs[0].closed);assert.equal(f.tracks[0].readyState,'ended')
 assert.equal(f.voice.state,'off');assert.equal(f.voice.peers.size,0)
})
test('responder queues ICE until SDP and ignores signals from users outside the voice roster',async()=>{
 const f=fixture('b');await f.voice.join()
 f.voice.receive({op:'voice',members:[{id:'a',name:'화'},{id:'b',name:'팡'}]})
 const candidate={candidate:'candidate:1 1 udp 1 192.0.2.1 100 typ host',sdpMid:'0',sdpMLineIndex:0}
 f.voice.receive({op:'signal',from:'a',candidate})
 f.voice.receive({op:'signal',from:'bad',description:{type:'offer',sdp:'v=0\r\nm=audio 9 RTP/AVP 0\r\n'}})
 await settle();assert.equal(f.sends.filter(m=>m.description).length,0)
 f.voice.receive({op:'signal',from:'a',description:{type:'offer',sdp:'v=0\r\nm=audio 9 RTP/AVP 0\r\n'}})
 await settle();assert.equal(f.pcs.length,1);assert.equal(f.pcs[0].ice.candidate,candidate.candidate)
 assert.equal(f.sends.filter(m=>m.description?.type==='answer').length,1)
 f.voice.receive({op:'voice',members:[{id:'b',name:'팡'}]});assert.equal(f.voice.peers.size,0);f.voice.leave()
})
test('a socket drop can cancel a permission prompt, and a late stream cannot replace a new session',async()=>{
 const f=fixture();f.permission('pending');const first=f.voice.join(),finishFirst=f.grant
 // Save the current native resolver since the next test call returns a new stream.
 f.voice.leave(false);f.online.id='new';f.permission('allowed')
 assert.equal(await f.voice.join(),true)
 const second=f.tracks[1]
 finishFirst();assert.equal(await first,false);assert.equal(f.tracks[0].readyState,'ended')
 assert.equal(second.readyState,'live');assert.equal(f.voice.state,'on')
 f.voice.leave(false);assert.equal(second.readyState,'ended')
})
test('inactive users reject inbound calls, audio-only SDP is enforced and playback can resume after a gesture',async()=>{
 const f=fixture('b'),m={op:'voice',members:[{id:'a',name:'화'},{id:'b',name:'팡'}]}
 f.voice.receive(m);assert.equal(f.pcs.length,0)
 await f.voice.join();f.voice.receive(m)
 f.voice.receive({op:'signal',from:'a',description:{type:'offer',sdp:'v=0\r\nm=video 9 RTP/AVP 0\r\n'}})
 await settle();assert.equal(f.pcs[0].remoteDescription,undefined)
 const el={play:async()=>{throw new Error('gesture')},pause(){},remove(){}}
 f.online.env.document.createElement=()=>el
 f.pcs[0].ontrack({track:{kind:'audio'},streams:[{}]});await settle()
 assert.equal(f.voice.peers.get('a').blocked,true)
 el.play=async()=>{};await f.voice.resume();assert.equal(f.voice.peers.get('a').blocked,false)
 f.voice.leave()
})
