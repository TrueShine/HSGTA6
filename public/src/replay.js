import {clamp,lerpAngle,mix} from './math.js'
import {bumperNumber} from './bumper.js'
import {registrationFor} from './registration.js'

// Render poses only. Never retain a Driver, road graph, network sample queue,
// voice stream, nickname or chat message in the rolling local history.
const seconds=12,rate=24
const linear=['x','y','z','speed','lateral','lift','jump','stride','steer','wing','canopy','skid','hit','throttle']
const angles=['heading','pitch','roll','phase','wheel','rearWheel']
function pose(v,track=0){
  const out={track,x:v.x,y:v.y,z:v.z,heading:v.heading,lift:v.lift,speed:v.speed,walking:v.walking,
    type:v.type,color:v.color,variant:v.variant,outfit:v.outfit,phase:v.phase,stride:v.stride,
    wheel:v.wheel,steer:v.steer,braking:v.braking,registration:v.registration,pitch:v.pitch,roll:v.roll,
    mount:v.mount,fair:v.fair,fairSlot:v.fairSlot,riding:!!v.riding,passenger:!!v.passenger}
  for(const k of ['rearWheel','jump','strike','wing','canopy','skid',
    'lateral','boosting','throttle','offroad','drifting','demo','tune','passengerOutfit',
    'patrol','siren','taxi','delivery','smoking','route','destination','showSlot']){
    if(v[k])out[k]=typeof v[k]==='object'?true:v[k]
  }
  if(v.damage?.length)out.damage=v.damage.slice()
  if(v.walking&&v.car)out.car=pose(v.car)
  if(v.roof)out.roof={y:v.roof.y,height:v.roof.height}
  if(v.impact)out.impact={air:v.impact.air,side:v.impact.side,tilt:v.impact.tilt}
  if(v.flight){
    const {mode,height,air,thrust}=v.flight
    out.flight={mode,height,air,thrust}
  }
  if(v.fall){
    const {mode,time,waterX,waterY,waterZ}=v.fall
    out.fall={mode,time,waterX,waterY,waterZ}
  }
  if(v.wreck)out.wreck={age:v.wreck.age}
  if(v.shower){
    const {age,x,y,z,size}=v.shower
    out.shower={age,x,y,z,size}
  }
  return out
}

function blend(a,b,t){
  if(!b||a.type!==b.type||a.mount!==b.mount||a.walking!==b.walking||
    Math.hypot(a.x-b.x,a.z-b.z)>25)return {...a}
  const out={...a}
  for(const key of linear)if(a[key]!=null||b[key]!=null)out[key]=mix(a[key]??0,b[key]??0,t)
  for(const key of angles)if(a[key]!=null||b[key]!=null)out[key]=lerpAngle(a[key]??0,b[key]??0,t)
  for(const [key,field] of [['shower','age'],['wreck','age'],['fall','time'],['flight','thrust'],['impact','tilt']]){
    if(Number.isFinite(a[key]?.[field])&&Number.isFinite(b[key]?.[field]))
      out[key]={...a[key],[field]:mix(a[key][field],b[key][field],t)}
  }
  return out
}
function group(a,b,t,id='track'){
  if(!a.length)return []
  const match=new Map(b.map(v=>[v[id],v]))
  return a.map(v=>blend(v,match.get(v[id]),t))
}
export function replayAvailable(g){
  return !g.games.mode&&!g.rides.pending&&!g.player.riding&&!g.player.passenger&&
    (!g.fair.active||!!g.fair.bumper)
}

export class DriveHistory{
  constructor(){
    this.frames=[]
    this.tracks=new WeakMap()
    this.nextId=0
    this.nextSample=0
  }
  get duration(){
    return this.frames.length>1?this.frames.at(-1).time-this.frames[0].time:0
  }
  clear(){
    this.frames.length=0
    this.nextSample=0
  }
  nearby(p,list,radius,count){
    const near=[]
    for(const v of list){
      const d=(v.x-p.x)**2+(v.z-p.z)**2
      if(d<radius*radius)near.push({v,d})
    }
    if(near.length>count){near.sort((a,b)=>a.d-b.d);near.length=count}
    return near.map(({v,d})=>{
      if(!this.tracks.has(v))this.tracks.set(v,{id:++this.nextId})
      const track=this.tracks.get(v)
      const actor=pose(v,track.id)
      // A parked car behind the live camera may first appear on film.
      // Give it one plate across seeks instead of issuing one every frame.
      if(d<50*50&&v.type&&!v.walking&&actor.registration==null){
        track.plate??=registrationFor(v.type,v.route,!!v.patrol)
        actor.registration=track.plate
      }
      return actor
    })
  }
  record(g){
    if(!replayAvailable(g)){this.clear();return}
    const {player:p,time,weather,traffic,fair}=g,list=this.frames,last=list.at(-1)
    if(last&&(time<last.time||p.type!==last.player.type||p.mount!==last.player.mount||
      !!p.walking!==!!last.player.walking||p.fair!==last.player.fair||
      Math.hypot(last.player.x-p.x,last.player.z-p.z)>30))this.clear()
    if(time+1e-7<this.nextSample)return
    this.nextSample=Math.max(this.nextSample+1/rate,time+.5/rate)
    const peers=this.nearby(p,[...g.online.peers.values()].filter(v=>v.ready),175,9)
    const cars=fair.bumper?.models(false)||peers.filter(v=>v.fair===bumperNumber).map(v=>({...v,slot:v.fairSlot,hit:0}))
    list.push({time,weather,player:pose(p),fairTime:fair.time,guests:fair.guests.map(({id,slot,start,time,outfit})=>
      ({id,slot,start,time,outfit})),cars,peers,
      near:this.nearby(p,traffic.near,165,26),parked:this.nearby(p,traffic.parked,155,20),
      people:this.nearby(p,traffic.people,108,18)})
    while(time-list[0].time>seconds+1e-7||list.length>seconds*rate+1)list.shift()
  }
  read(offset){
    const list=this.frames
    if(!list.length)return null
    const time=list[0].time+clamp(offset,0,this.duration)
    let lo=0,hi=list.length-1
    while(lo<hi){
      const mid=Math.ceil((lo+hi)*.5)
      if(list[mid].time<=time+1e-8)lo=mid
      else hi=mid-1
    }
    const a=list[lo],b=list[lo+1]||a
    const t=clamp((time-a.time)/(b.time-a.time||1),0,1)
    return {time,weather:a.weather,fairTime:mix(a.fairTime,b.fairTime,t),guests:a.guests,
      player:blend(a.player,b.player,t),cars:group(a.cars,b.cars,t,'slot'),peers:group(a.peers,b.peers,t),
      near:group(a.near,b.near,t),parked:group(a.parked,b.parked,t),people:group(a.people,b.people,t)}
  }
}

// One marker per manoeuvre. Pick the apex of a jump or loop, the strongest
// part of a slide, and the first frame of an impact.
export function highlightMoments(frames){
  const events=[]
  let state='',peak=0
  for(const f of frames){
    const p=f.player
    const impact=f.cars.some(c=>c.slot===p.fairSlot&&c.hit>.2)
    const event=p.wreck?'폭발':p.shower||p.impact||impact?'충돌':p.flight?.mode==='loop'?'루프':
      p.jump>.08||p.flight?.air||p.flight?.height>1?'공중':p.drifting?'드리프트':''
    const strength=event==='공중'?Math.max(p.jump||0,p.flight?.height||0):
      event==='루프'?p.lift:event==='드리프트'?p.skid:0
    const at=f.time-frames[0].time,last=events.at(-1)
    if(event&&event!==state){
      peak=strength
      if(!last||at-last.at>.65)events.push({at,label:event})
      else if(event==='폭발'||event==='충돌')Object.assign(last,{at,label:event})
    }else if(event&&last?.label===event&&strength>peak){
      last.at=at;peak=strength
    }
    state=event
  }
  return events
}
