import {TAXI_MS,taxiStep} from './taxi-course.js'

import {shuffleEntry,shuffleView,syncShuffle,driveShuffle} from './shuffle.js'

const countdownMs=5000,resultsMs=12000,immunityMs=3000
const entrant=m=>({id:m.id,name:m.name,slot:m.play.slot})
const activeCab=s=>s?.taxi===true&&s.type==='sport'&&!s.walking&&!s.flight&&!s.demo&&s.explosion==null
const freshRun=()=>({step:0,score:0,waiting:null})

// All durable game data is per entrant and survives in socket attachments.
// Phase boundaries use absolute times, including after the room hibernates.
export class RoomGames{
  constructor(members,send,arm){
    this.members=members;this.send=send;this.arm=arm;this.deadline=Infinity;this.taxiDeadline=Infinity
  }
  entrants(mode){
    return [...this.members.values()].filter(m=>m.play?.mode===mode).sort((a,b)=>a.play.order-b.play.order)
  }
  save(m){
    for(const [socket,member] of this.members)if(member===m){socket.serializeAttachment(m);return}
  }
  view(now){
    const tag=this.entrants('tag'),it=tag.find(m=>m.play.itAt!=null)
    const taxi=this.entrants('taxi'),game=taxi[0]?.play
    return {op:'games',shuffle:shuffleView(this.entrants('shuffle'),now),tag:{players:tag.map(entrant),it:it?.id||'',
      immuneMs:it?Math.max(0,it.play.itAt+immunityMs-now):0},
      taxi:{players:taxi.map(m=>({...entrant(m),step:m.play.run.step,score:m.play.run.score,rank:m.play.rank})),
        phase:game?.phase||'waiting',remainingMs:Number.isFinite(this.taxiDeadline)?Math.max(0,this.taxiDeadline-now):0}}
  }
  announce(now){
    const message=JSON.stringify(this.view(now))
    for(const socket of this.members.keys())this.send(socket,message)
  }
  sync(now,changed=false){
    const tag=this.entrants('tag'),current=tag.find(m=>m.play.itAt!=null)
    if(current&&tag.length<2){current.play.itAt=null;this.save(current);changed=true}
    if(!current&&tag.length>=2){tag[0].play.itAt=now;this.save(tag[0]);changed=true}
    const taxi=this.entrants('taxi')
    // A latecomer temporarily has no start time. All other entrants share one.
    let start=taxi.find(m=>m.play.start!=null)?.play.start??null
    if(start!=null&&now<start&&taxi.length<2)start=null
    if(start==null&&taxi.length>=2)start=now+countdownMs
    const end=start==null?Infinity:start+TAXI_MS
    let deadline=Infinity
    if(now>=end+resultsMs){
      for(const m of taxi){delete m.play;this.save(m)}
      changed=true
    }else{
      const phase=start==null?'waiting':now<start?'countdown':now<end?'race':'finish'
      deadline=phase==='countdown'?start:phase==='race'?end:phase==='finish'?end+resultsMs:Infinity
      for(const m of taxi)if(m.play.start!==start||m.play.phase!==phase){
        // Persist a small final rank, so one winner leaving cannot promote another finisher.
        if(phase==='finish')m.play.rank=1+taxi.filter(o=>o.play.run.score>m.play.run.score).length
        m.play.start=start;m.play.phase=phase;m.play.run.waiting=null;this.save(m);changed=true
      }
    }
    this.taxiDeadline=deadline
    const shuffle=syncShuffle(this.entrants('shuffle'),now,m=>this.save(m))
    deadline=Math.min(deadline,shuffle.deadline)
    changed=changed||shuffle.changed
    if(deadline!==this.deadline){this.deadline=deadline;this.arm()}
    if(changed)this.announce(now)
  }
  accepts(mode){
    if(mode==='taxi')return this.entrants(mode)[0]?.play.phase!=='finish'
    if(mode==='shuffle')return !['race','finish'].includes(this.entrants(mode)[0]?.play.phase)
    return true
  }
  select(m,mode,now){
    if((m.play?.mode||'')===mode)return
    const order=1+Math.max(0,...[...this.members.values()].map(o=>o.play?.order||0))
    if(!mode)delete m.play
    else{
      // Stable starting grids also work when someone leaves a countdown or rejoins mid-race.
      const used=new Set(this.entrants(mode).map(o=>o.play.slot))
      let slot=0
      while(used.has(slot))slot++
      if(mode==='shuffle')m.play=shuffleEntry(slot,order,this.entrants(mode))
      else m.play=mode==='tag'?{mode,order,slot,itAt:null}:{mode,order,slot,start:null,phase:'waiting',run:freshRun()}
    }
    this.save(m);this.sync(now,true)
  }
  tag(a,b,now){
    if(a.play?.mode!=='tag'||b.play?.mode!=='tag'||a.state.walking||b.state.walking)return
    const it=a.play.itAt!=null?a:b.play.itAt!=null?b:null
    if(!it||now-it.play.itAt<immunityMs)return
    const next=it===a?b:a
    it.play.itAt=null;next.play.itAt=now
    this.save(it);this.save(next);this.announce(now)
  }
  drive(m,prev,next,now){
    const game=m.play
    if(game?.mode==='shuffle'){
      const racers=this.entrants('shuffle')
      if(driveShuffle(m,prev,next,now,racers,racer=>this.save(racer)))this.sync(now,true)
      return
    }
    if(game?.mode!=='taxi'||game.phase!=='race')return
    const run=game.run,previous=game.seenAt
    game.seenAt=now
    // Permit sparse mobile packets while bounding displacement by observed
    // elapsed time and both reported speeds. A warp forfeits this passenger.
    const seconds=Math.min(1.5,Math.max(.09,(now-(previous??now))/1000))
    const speed=Math.min(85,Math.max(Math.abs(prev?.speed||0),Math.abs(next.speed||0))+4)
    const distance=prev?Math.hypot(next.x-prev.x,next.z-prev.z):0
    const pausedMove=prev&&(!prev.solid||!next.solid)&&distance>3
    const jumped=prev&&(prev.life!==next.life||pausedMove||distance>3+speed*seconds*1.5)
    if(jumped||!activeCab(next)){
      run.waiting=null
      if(run.step%2){run.step--;this.announce(now)}
      return
    }
    if(!prev||!next.solid||previous==null){run.waiting=null;return}
    if(now-previous>2200)run.waiting=null
    if(taxiStep(run,next,now))this.announce(now)
  }
}
