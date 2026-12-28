import {specs,vehicleFrame} from './actors.js'
import {shellImpact} from './impact.js'
import {loop,sweepLoopTrack} from './loop-track.js'
import {drawCannon} from './cannon-effects.js'

export const reloadTime=1.8
const speed=86,lifetime=1.8,radius=.16
const canFire=p=>p.type==='tank'&&!p.walking&&!p.flight&&!p.fall&&!p.demo&&!p.wreck

// The tube is fixed to the hull. Use its rendered transform on slopes too.
function barrel(p){
  const m=vehicleFrame(p.w,p)
  const origin=[0,1,2].map(i=>m[12+i]+2.03*m[4+i]-4.315*m[8+i])
  const direction=[0,1,2].map(i=>(-m[8+i]-.024*m[4+i])/Math.hypot(1,.024))
  return {origin,direction}
}
function point(shot,t){
  const {origin:o,direction:d}=shot,s=t*speed
  return [o[0]+s*d[0],o[1]+s*d[1]-2.15*t*t,o[2]+s*d[2]]
}

function vehicleAt(w,list,x,y,z){
  for(const v of list){
    if(v.done||v.walking||Math.abs(x-v.x)>10||Math.abs(z-v.z)>10)continue
    const spec=specs[v.type],a=x-v.x,b=z-v.z
    const base=v.y??w.height(v.x,v.z)+(v.lift||0)
    if(!spec||y<base-radius||y>base+(spec.height??(v.type==='bus'?3.4:1.5))+radius)continue
    const c=Math.cos(v.heading),s=Math.sin(v.heading)
    if(Math.abs(a*c+b*s)<spec.width*.5+radius&&Math.abs(b*c-a*s)<spec.length*.5+radius)return v
  }
}

// Test the same arc for the sight and each live frame. Small steps catch walls
// and moving cars even on a slow frame. Keep the space below bridges open.
function trace(p,shot,start,end,range=null){
  const w=p.w,t=p.traffic
  let last=point(shot,start)
  const target=range?.intersect(last,point(shot,end),k=>point(shot,start+(end-start)*k))
  if(target)end=start+(end-start)*target.fraction
  const count=Math.max(1,Math.ceil((end-start)*speed/.28))
  for(let i=1;i<=count;i++){
    const position=point(shot,start+(end-start)*i/count)
    const [x,y,z]=position,ground=w.height(x,z)
    if(y<=ground+radius)return {position:[x,ground+.04,z],water:!!w.wet?.(x,z,0)}
    if(w.hitBuilding?.(x,z,radius,y-radius))return {position}
    const deck=w.viaducts?.nearestDeck(x,z,radius,null,-1)
    if(deck&&y<=ground+deck.lift+radius&&(!deck.s.bridge||y>=ground+deck.lift-1))return {position}
    if(Math.abs(x-loop.x)<19&&Math.abs(z-loop.z)<16){
      const center=a=>({x:a[0],y:a[1]-.045-radius,z:a[2]})
      if(sweepLoopTrack({w,heading:0},{length:.38,width:.34,height:.32},center(last),center(position)))return {position}
    }
    if(t){
      const vehicle=vehicleAt(w,t.near,x,y,z)||vehicleAt(w,t.parked,x,y,z)
      if(vehicle)return {position,vehicle}
    }
    last=position
  }
  return target?{position:target.position,target}:null
}

export class Cannon{
  constructor(range=null){
    this.range=range;this.viewer=null
    this.shots=[];this.reload=0;this.sight=null;this.refresh=0
  }
  enabled(p){return canFire(p)}
  launch(origin,direction,local=false){
    const shot={origin,direction,local,round:null,position:origin,age:0,hitAge:null,water:false}
    this.shots.push(shot)
    return shot
  }
  fire(p){
    if(this.reload>0||!canFire(p))return null
    this.reload=reloadTime
    const {origin,direction}=barrel(p)
    p.shock=Math.max(p.shock||0,.46)
    p.emit('cannon')
    const shot=this.launch(origin,direction,true)
    shot.round=this.range?.fired(p)
    return shot
  }
  update(p,dt){
    this.viewer=p;this.range?.update(p,dt)
    this.reload=Math.max(0,this.reload-dt)
    if(!canFire(p))this.sight=null
    else if(!this.sight||(this.refresh-=dt)<=0){
      const ray=barrel(p)
      // Check from the front of the hull in case the tip overlaps a wall.
      const hit=trace(p,ray,-1.15/speed,lifetime,this.range)
      this.sight={point:hit?.position||point(ray,lifetime),vehicle:!!hit?.vehicle,target:!!hit?.target}
      this.refresh=this.range?.near(p)?0:.06
    }
    for(let i=this.shots.length-1;i>=0;i--){
      const shot=this.shots[i],previous=shot.age
      shot.age+=dt
      if(shot.hitAge!==null){
        shot.hitAge+=dt
        if(shot.hitAge>=1.45)this.shots.splice(i,1)
        continue
      }
      const end=Math.min(lifetime,shot.age)
      const hit=trace(p,shot,previous||-1.15/speed,end,this.range)
      if(!hit){
        shot.position=point(shot,end)
        if(shot.age>=lifetime)this.shots.splice(i,1)
        continue
      }
      shot.position=hit.position;shot.hitAge=0;shot.water=!!hit.water
      if(hit.target&&shot.local){
        const points=this.range.hit(hit.target,shot.round)
        if(points)p.emit('targetHit',this.range.complete?'표적 5개 완료 · '+this.range.score+'점':'명중 +'+points+'점')
        this.refresh=0
      }
      const [x,,z]=hit.position
      // Remote shots are visual. Traffic and damage belong to the local world.
      if(hit.vehicle&&!hit.vehicle.wreck&&shot.local){
        shellImpact(hit.vehicle,{x,z},shot.direction)
        p.pursuit?.report('car',1)
      }
      const d=Math.hypot(x-p.x,z-p.z)
      if(d<115)p.emit(shot.water?'splash':'shellHit')
      if(d<25)p.shock=Math.max(p.shock||0,(1-d/25)*.36)
    }
  }
  draw(actors){
    this.range?.draw(actors,this.viewer)
    for(const shot of this.shots)drawCannon(actors,shot)
  }
}
