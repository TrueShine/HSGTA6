// A faster vehicle in the same lane may be the player or another road user.
import {specs} from './actors.js'
import {clamp,distance} from './math.js'

function closing(v,o){
  if(!o||o===v||!specs[o.type]||o.walking||o.flight||o.fall||o.impact||o.done||
    Math.abs((v.lift||0)-(o.lift||0))>=2.4||o.speed-v.speed<5.5)return false
  const align=Math.cos(v.heading-o.heading)
  if(align<.95)return false
  const dx=v.x-o.x,dz=v.z-o.z,s=Math.sin(v.heading),c=Math.cos(v.heading)
  const gap=dx*s-dz*c-(specs[v.type].length+specs[o.type].length)*.5
  return gap>3&&gap<85&&gap<(o.speed*align-v.speed)*4&&Math.abs(dx*c+dz*s)<(specs[v.type].width+specs[o.type].width)*.38
}

export function yieldToRear(sim,v,player,neighbors,time,roadPose){
  if(v.pass||v.speed<2||v.pullOver>0||v.yieldAt<v.at+20||time<(v.checkRearAt??0))return
  v.checkRearAt=time+.23
  const other=closing(v,player)?player:neighbors.find(o=>closing(v,o))
  if(!other)return
  const own=specs[v.type],w=sim.w,road=w.streetAt(v,12,false,2)
  if(!road||road.s.practice||road.s.circle||road.s.tunnel)return
  const segment=road.s,align=Math.cos(v.heading-segment.angle)
  if((segment.one?align:Math.abs(align))<.96)return
  const side=road.side*Math.sign(align),lane=segment.width/segment.lanes
  // Use the right-hand lane or the spare width within a single paved lane.
  const shift=Math.min(lane,segment.width*.5-side-own.width*.5-.32)
  if(shift<.42)return
  const transition=Math.max(6,shift*3.3,v.speed*1.25)
  const seconds=clamp((distance(v,other)+own.length)/(other.speed-v.speed),1.7,5.5)
  const out=v.at+transition,back=Math.max(out+6,v.at+v.speed*(seconds+.55))
  const pass={start:v.at,out,back,end:back+transition,shift,yieldTo:other}
  if(pass.end+own.length>v.path.length||v.type==='bus'&&v.next>=0&&v.path.stops[v.next].at<pass.end+10)return
  const moving={...v,pass}
  for(let at=v.at;at<=pass.end+3;at+=3){
    const p=roadPose(moving,at),base=v.path.sample(at)
    const match=w.nearest(p.x,p.z,14,k=>k.index===segment.index)
    const radius=own.width*.5+.19+Math.abs(Math.sin(p.heading-base.heading))*own.length*.5
    if(!match||match.d+radius>segment.width/2||Math.cos(base.heading-v.heading)<.96||
      (!segment.one&&match.side*Math.sign(align)<radius-.15))return
    const lift=w.viaducts?.surface(p.x,p.z,v.lift,p.heading)||0
    if(Math.abs(lift-(v.lift||0))>2.4||w.viaducts?.collision(p.x,p.z,radius,lift)||w.blocked(p.x,p.z,radius,lift))return
    if(w.props.at(p.x,p.z).some(o=>o.type==='junction'&&distance(o,p)<(o.rad||3)+5))return
    if(sim.people.some(o=>Math.abs((o.lift||0)-lift)<2.4&&distance(o,p)<radius+1.35))return
  }
  for(const o of neighbors){
    if(o===v||o===other||!specs[o.type]||Math.abs((o.lift||0)-(v.lift||0))>=2.4)continue
    const dx=o.x-v.x,dz=o.z-v.z
    const along=dx*Math.sin(v.heading)-dz*Math.cos(v.heading)
    const lateral=dx*Math.cos(v.heading)+dz*Math.sin(v.heading)
    const clearance=(own.width+specs[o.type].width)/2+.45
    if(Math.abs(lateral-shift)<clearance&&along> -Math.max(9,(o.speed||0)*1.6)&&along<pass.end-v.at+6)return
  }
  v.pass=pass
}

// A driver may slow down alongside us. Hold the offset until the original lane clears.
export function mergeRoom(v,player,neighbors){
  const pass=v.pass
  if(v.at<pass.out||v.at>pass.back)return Infinity
  const base=v.path.sample(v.at),s=Math.sin(base.heading),c=Math.cos(base.heading)
  const unsafe=o=>{
    if(!o||o===v||o.walking||o.flight||o.done||!specs[o.type]||Math.abs((v.lift||0)-(o.lift||0))>=2.4)return false
    const dx=o.x-base.x,dz=o.z-base.z,along=dx*s-dz*c
    const gap=(specs[v.type].length+specs[o.type].length)*.5+2
    return Math.abs(dx*c+dz*s)<(specs[v.type].width+specs[o.type].width)*.5+.2&&
      along> -gap-Math.max(0,(o.speed||0)-v.speed)*.75&&along<gap
  }
  return unsafe(player)||neighbors.some(unsafe)?pass.back-v.at:Infinity
}
