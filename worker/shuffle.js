import {shuffleCars,shuffleGates,shuffleRespawn,groundedRacer,atShuffleGate,SHUFFLE_MS} from './shuffle-course.js'

const countdownMs=5000,resultsMs=12000
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const done=m=>m.play.elapsedMs!=null
const order=(a,b)=>b.play.step-a.play.step||a.play.reachedAt-b.play.reachedAt||a.play.slot-b.play.slot

export function shuffleEntry(slot,number,others){
  const seed=others[0]?.play.seed??crypto.getRandomValues(new Uint32Array(1))[0]
  return {mode:'shuffle',order:number,slot,seed,start:null,phase:'waiting',step:0,elapsedMs:null,
    reachedAt:0,finishCount:0,tracked:false,recovering:false}
}

function positions(entrants){
  const unfinished=entrants.filter(m=>!done(m)).sort(order)
  const finishCount=entrants[0]?.play.finishCount||0
  return new Map(unfinished.map((m,i)=>[m.id,finishCount+i+1]))
}
export function shuffleView(entrants,now){
  const round=entrants[0]?.play,ranks=positions(entrants)
  const players=entrants.map(({id,name,play:p})=>({id,name,slot:p.slot,step:p.step,
    elapsedMs:p.elapsedMs,rank:p.rank??ranks.get(id),recovering:p.recovering}))
  const end=round?.until
  return {players,phase:round?.phase||'waiting',remainingMs:end==null?0:Math.max(0,end-now),seed:round?.seed??0}
}

export function syncShuffle(entrants,now,save){
  if(!entrants.length)return {deadline:Infinity,changed:false}
  let changed=false
  // Anyone joining during the countdown inherits the original clock.
  const previous=entrants.find(m=>m.play.start!=null)?.play
  let start=previous?.start??null
  if(start!=null&&now<start&&entrants.length<2)start=null
  if(start==null&&entrants.length>=2)start=now+countdownMs
  const timeout=start==null?Infinity:start+SHUFFLE_MS
  let finish=previous?.finish??null
  if(finish==null&&now>=timeout)finish=timeout
  if(finish==null&&entrants.every(done))finish=now
  if(finish!=null&&now>=finish+resultsMs){
    for(const m of entrants){delete m.play;save(m)}
    return {deadline:Infinity,changed:true}
  }
  const phase=finish!=null?'finish':start==null?'waiting':now<start?'countdown':'race'
  const until=finish!=null?finish+resultsMs:phase==='countdown'?start:phase==='race'?timeout:null
  const ranks=phase==='finish'?positions(entrants):null
  for(const m of entrants){
    const p=m.play
    if(p.phase===phase&&p.start===start&&p.until===until)continue
    if(phase==='finish')p.rank??=ranks.get(m.id)
    p.phase=phase;p.start=start;p.until=until;p.finish=finish
    save(m);changed=true
  }
  return {deadline:until??Infinity,changed}
}

const nearReset=(p,spot)=>p&&distance(p,spot)<=18&&Math.abs(p.y-spot.y)<5
const inWrongVehicle=(p,next,now,cars)=>next.type!==cars[p.step]&&
  !(p.step>0&&next.type===cars[p.step-1]&&now-p.reachedAt<=2500)

export function driveShuffle(m,prev,next,now,entrants,save){
  const p=m.play
  if(p.phase==='finish'||done(m))return false
  const previous=p.seenAt
  p.seenAt=now
  // Keep track of waiting cars so a first movement packet may already be off the line.
  const reset=shuffleRespawn(p.step,p.slot)
  const active=groundedRacer(next)&&next.solid===true
  if(p.phase!=='race'){
    p.tracked=active&&nearReset(next,reset)
    return false
  }
  const cars=shuffleCars(p.seed)
  const oldRecovery=p.recovering
  if(!active){
    // Opening a menu preserves progress. A wreck or jump requires a fresh start at the last gate.
    if(next.explosion!=null||next.walking||next.flight||next.demo||prev&&distance(prev,next)>3)p.tracked=false
    return false
  }
  const gap=prev?distance(prev,next):Infinity
  // Countdown time is held on the grid. It cannot finance movement on the first racing sample.
  const lastDrive=Math.max(previous??now,p.start)
  const dt=Math.min(1.6,Math.max(.04,(now-lastDrive)/1000))
  const speed=Math.min(110,Math.max(Math.abs(prev?.speed||0),Math.abs(next.speed||0))+4)
  const movedNormally=prev&&gap<=3.5+speed*dt*1.5&&prev.life===next.life&&
    (prev.solid||gap<=3.5)
  if(inWrongVehicle(p,next,now,cars)||!movedNormally)p.tracked=false
  if(!p.tracked){
    p.tracked=next.type===cars[p.step]&&nearReset(next,reset)
    p.recovering=!p.tracked
    return oldRecovery!==p.recovering
  }
  if(next.type!==cars[p.step]||gap<.06||!atShuffleGate(next,p.step,prev))return false
  p.step++;p.reachedAt=now
  if(p.step===shuffleGates.length){
    p.elapsedMs=now-p.start;p.rank=p.finishCount+1
    // Preserve occupied finishing places even when a winner leaves before the next finisher arrives.
    for(const racer of entrants){racer.play.finishCount=p.rank;save(racer)}
  }
  return true
}
