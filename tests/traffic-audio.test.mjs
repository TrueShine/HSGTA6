import assert from 'node:assert/strict'
import test from 'node:test'
import {passBy,TrafficPasses} from '../public/src/traffic-audio.js'
import {Sound} from '../public/src/sound.js'

const listener={x:0,y:51,z:0,heading:0,walking:true,speed:0}
const crossing={x:-8,y:51,z:-4,heading:Math.PI/2,speed:14,type:'sport'}
const param=()=>({value:0,setTargetAtTime(n){assert.ok(Number.isFinite(n));this.value=n}})
function node(){
  return {connect(){},start(){},type:'',frequency:param(),Q:param(),gain:param(),setPeriodicWave(){}}
}
function testSound(stereo=true){
  const s=new Sound()
  const starts=[],panners=[]
  s.enabled=true;s.waves=new Map();s.master=node();s.exhaust=node();s.noise={}
  s.context={currentTime:0,state:'running',createGain:node,createBiquadFilter:node,
    createOscillator:()=>Object.assign(node(),{start:()=>starts.push('tone')}),
    createBufferSource:()=>Object.assign(node(),{start:()=>starts.push('noise')})}
  if(stereo===true)s.context.createStereoPanner=()=>{const p={connect(){},pan:param()};panners.push(p);return p}
  else if(stereo==='legacy')s.context.createPanner=()=>{const p={connect(){},setPosition:(...v)=>{p.position=v}};panners.push(p);return p}
  for(const name of ['motor','mechanics','grain','inverter','electricRotor','road','wind','rain','skid','siren','squeal']){
    s[name]={source:node(),gain:param(),filter:node()}
  }
  s.passes=new TrafficPasses(i=>s.trafficVoice(i))
  const update=(state,dt=.05)=>{s.context.currentTime+=dt;s.update({type:'sport',listener,walking:true,...state},dt)}
  return {s,starts,panners,update}
}

test('an actual crossing sweeps left to right, drops in pitch and responds to listener bearing and speed',()=>{
  const near=passBy(crossing,listener,0)
  const after=passBy({...crossing,x:8},listener,0)
  assert.ok(near.pan<-.8&&after.pan>.8)
  assert.ok(near.frequency>after.frequency*1.06)
  assert.ok(near.tireHz>after.tireHz*1.21)
  assert.ok(passBy(crossing,listener,Math.PI).pan>.8)
  const cockpit=passBy(crossing,listener,0,true)
  assert.ok(cockpit.motor<near.motor*.60&&cockpit.tireHz<near.tireHz*.7)
  const faster=passBy(crossing,{...listener,heading:-Math.PI/2,speed:8},0)
  assert.ok(faster.frequency>near.frequency)
  assert.ok(passBy({...crossing,type:'ioniq5'},listener,0).motor<near.motor)
  const peak=passBy({...crossing,x:0},listener,0)
  assert.ok(peak.gain>near.gain)
})

test('stopped cars, same-speed convoys, other decks and expired passes remain silent',()=>{
  const quiet=[{speed:0},{speed:.3},{x:-80},{x:38.1},{z:-21},{x:35},{y:62},{wreck:true},{flight:{}},{x:NaN}]
  for(const state of quiet)assert.equal(passBy({...crossing,...state},listener,0),null)
  assert.equal(passBy(crossing,{...listener,heading:crossing.heading,speed:crossing.speed},0),null)
  assert.equal(passBy(crossing,crossing,0),null)
})

test('nearby traffic shares at most two stereo voices, keeps its channel and fades after each pass',()=>{
  const {s,starts,panners,update}=testSound()
  update({traffic:[]});assert.equal(starts.length,0)
  const a={...crossing},b={...crossing,x:9,heading:-Math.PI/2},c={...crossing,x:-27}
  update({traffic:[a,b,c]})
  assert.equal(starts.length,4);assert.equal(panners.length,2)
  const left=s.passes.channels.find(ch=>ch.car===a),right=s.passes.channels.find(ch=>ch.car===b)
  assert.ok(left.tone.gain.value>0&&right.tire.gain.value>0)
  const aPan=panners[s.passes.channels.indexOf(left)].pan
  assert.ok(aPan.value<0)
  a.x=4
  update({traffic:[c,b,a]});assert.equal(a,left.car);assert.ok(aPan.value>0)
  update({traffic:[],listener:{...listener,mount:'horse'}})
  assert.equal(left.tone.gain.value+left.tire.gain.value+right.tone.gain.value+right.tire.gain.value,0)
  for(let i=0;i<8;i++)update({traffic:[a,b]})
  assert.equal(starts.length,4)
  update({traffic:[a,b],bumper:true});assert.equal(left.tone.gain.value+right.tire.gain.value,0)
  for(let i=0;i<8;i++)update({traffic:[a,b]})
  update({paused:true});assert.equal(left.tone.gain.value+right.tire.gain.value,0)
})

test('old Web Audio panning and mono fallback both retain approach pitch and mute cleanly',async()=>{
  for(const method of ['legacy',false]){
    const {s,starts,panners,update}=testSound(method)
    update({traffic:[crossing]})
    assert.equal(starts.length,2);assert.ok(s.passes.channels[0].tone.gain.value>0)
    if(method==='legacy')assert.ok(panners[0].position[0]<-.8&&panners[0].position[2]<0)
    await s.setEnabled(false);clearTimeout(s.suspendTimer)
    assert.equal(s.passes.channels[0].tone.gain.value+s.passes.channels[0].tire.gain.value,0)
    update({traffic:[crossing]});assert.equal(starts.length,2)
  }
})

test('online friends share the local pass-by mix only while driving a car within earshot',()=>{
  const {s,update,starts}=testSound(),friend={...crossing,ready:false}
  const state={traffic:[],trafficPeers:new Map([['friend',friend]])}
  update(state);assert.equal(starts.length,0)
  friend.ready=true;update(state);assert.equal(s.passes.channels[0].car,friend)
  friend.walking=true;update(state);assert.equal(s.passes.channels[0].tone.gain.value,0)
})

test('bumper motor and rubber roll track actual wheel speed and pedal; a stopped or exited cart is silent',()=>{
  const {s,update,starts}=testSound()
  const drive=(speed,pedal,extra={})=>update({walking:false,speed,bumper:true,listener:{...listener,pedal},...extra})
  drive(0,1)
  assert.equal(s.electricRotor.gain.value+s.inverter.gain.value+s.road.gain.value+s.motor.gain.value,0)
  drive(3,.1)
  const coast=s.inverter.gain.value,pitch=s.electricRotor.source.frequency.value
  drive(3,-1);assert.ok(s.inverter.gain.value>coast*2)
  drive(9,1)
  assert.ok(s.electricRotor.source.frequency.value>pitch*1.4&&s.road.gain.value>0)
  assert.equal(s.motor.gain.value+s.mechanics.gain.value+s.grain.gain.value+s.skid.gain.value+s.wind.gain.value,0)
  drive(0,0);assert.equal(s.electricRotor.gain.value+s.inverter.gain.value+s.road.gain.value,0)
  drive(4,1)
  update({walking:true,bumper:false,speed:2})
  assert.equal(s.inverter.gain.value+s.electricRotor.gain.value+s.road.gain.value,0)
  assert.equal(starts.length,0)
})
