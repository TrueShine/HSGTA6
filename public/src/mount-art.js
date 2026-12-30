import {clamp,mix,multiply,pose,smooth,TAU} from './math.js'
import {buildSeatedDriver,outfits} from './people.js'
import {mountTypes,saddleHeight} from './mounts.js'
import {breeds,buildAnimal,buildReins,buildTail,buildLeg,buildHoof} from './mount-models.js'

export {saddleHeight} from './mounts.js'

function buildRider(m,kind,outfit){
  // Keep the wardrobe mesh. Rotate the thighs out over the saddle, drop the
  // ankles to the stirrups and bring the back upright from the car-seat pose.
  const spread=breeds[kind].width-.076
  const sit=([x,y,z])=>{
    const low=1-smooth(.105,.245,y),front=clamp((-z-.115)/.60,0,1)
    const leg=smooth(0,.50,front)*low
    return [x+Math.sign(x)*spread*leg,y-front*.50*low,z+front*front*.59*low-.18*Math.max(0,y)]
  }
  const surface={
    tri:(a,b,c,color,mat)=>{if(color!=='#20262a')m.tri(sit(a),sit(b),sit(c),color,mat)},
    quad:(a,b,c,d,color,mat)=>{if(color!=='#20262a')m.quad(sit(a),sit(b),sit(c),sit(d),color,mat)}
  }
  buildSeatedDriver(surface,outfit,true)
}
function segment(parent,x,y,z,endY,endZ,length){
  const dy=endY-y,dz=endZ-z
  const model=pose(x,y,z,0,Math.atan2(-dz,-dy))
  const stretch=Math.hypot(dy,dz)/length
  for(const i of [4,5,6])model[i]*=stretch
  return multiply(parent,model)
}
function legMotion(kind,hind,side,p,gallop,weight){
  const spec=mountTypes[kind],s=breeds[kind],direction=Math.sign(p.speed||0)
  // Walk in four beats. At speed the horse gathers its hind legs and extends
  // both forelegs in a gallop. Cattle and pigs break into a diagonal trot.
  const walk=(side>0?.50:0)+(hind?0:.24)
  const fast=kind==='horse'?(side>0?.11:0)+(hind?0:.47):(side>0?.50:0)+(hind?0:.50)
  const u=((p.phase||0)/TAU+mix(walk,fast,gallop)+2)%1
  const stance=.54-.22*gallop,swing=clamp((u-stance)/(1-stance),0,1)
  const stride=spec.stride*(1+1.25*gallop)
  const step=clamp((u-stance/2-smooth(0,1,swing))*stride,-.70*s.hip,.70*s.hip)
  const lift=Math.sin(swing*Math.PI)**1.6*s.hip*(.14+.22*gallop)
  const airborne=smooth(.015,.30,p.jump||0)
  return {forward:mix(direction*step*weight,hind?.12:-.16,airborne),
    rise:mix(lift*weight,s.hip*(hind?.25:.31),airborne)}
}
// Ground and deck samples use the same reference level as the pedestrian controller.
// A tilted shoulder at the edge of a bridge must never drop a shadow onto empty air.
function support(w,p,s){
  const heading=p.heading||0,lift=p.lift||0
  const ground=(x,z,h)=>w.walkHeight?.(x,z,h)??w.height(x,z)+h
  const y=Number.isFinite(p.y)?p.y:ground(p.x,p.z,lift)
  const c=Math.cos(heading),n=Math.sin(heading)
  const sample=(u,v)=>{
    if(p.roof)return y
    const x=p.x+c*u-n*v,z=p.z+n*u+c*v
    const deck=lift&&w.viaducts?w.viaducts.surface(x,z,lift,heading):lift
    return ground(x,z,deck)
  }
  const floor=(u,v)=>{
    const h=sample(u,v)
    return Math.abs(h-y)<.75?h:y
  }
  const pitch=Math.atan2(floor(0,s.front)-floor(0,s.rear),s.rear-s.front)
  const roll=Math.atan2(floor(s.track,0)-floor(-s.track,0),2*s.track)
  return {y,sample,frame:pose(p.x,y,p.z,heading,pitch,roll)}
}
function contactPad(m,x,z,rx,rz,material){
  m.quad([x-rx,0,z+rz],[x+rx,0,z+rz],[x+rx,0,z-rz],[x-rx,0,z-rz],0,material)
}
function shadowPart(actors,kind,part){
  const s=breeds[kind]
  return actors.geometry('mount-'+kind+'-shade-'+part,m=>{
    if(part!=='hoof')contactPad(m,0,-.065,s.width*1.82,(s.rear-s.front)*.82+.19,16)
    if(part==='hoof')contactPad(m,0,-s.hoof*.35,s.leg*1.52,s.leg*1.92,23)
    if(part==='rest')for(const z of [s.front,s.rear])for(const side of [-1,1])
      contactPad(m,side*s.track,z-s.hoof*.35,s.leg*1.52,s.leg*1.92,23)
  })
}
function shadowAt(g,x,z,h){
  const model=g.frame.slice()
  model[12]+=model[0]*x+model[8]*z
  model[14]+=model[2]*x+model[10]*z
  model[13]=h+.038
  return model
}
// Paddock animals are baked into one opaque draw apiece, so submit their
// transparent ground contact independently. On level ground all five pads batch.
export function drawMountContact(actors,w,p,g=null){
  if(!actors.r.contacts||!Object.hasOwn(breeds,p.mount))return
  const kind=p.mount,s=breeds[kind]
  g??=support(w,p,s)
  const feet=[]
  let coplanar=true
  for(const z of [s.front,s.rear])for(const side of [-1,1]){
    const x=side*s.track,h=g.sample(x,z)
    if(Math.abs(h-g.y-g.frame[1]*x-g.frame[9]*z)>.022)coplanar=false
    feet.push([x,z,h])
  }
  const push=(part,x,z,h)=>actors.r.contacts.push({mesh:shadowPart(actors,kind,part),model:shadowAt(g,x,z,h)})
  push(coplanar?'rest':'body',0,0,g.y)
  if(!coplanar)for(const [x,z,h] of feet)if(Math.abs(h-g.y)<.75)push('hoof',x,z,h)
}
export function drawMount(actors,w,p,firstPerson=false,parked=false){
  const kind=p?.mount
  if(!Object.hasOwn(breeds,kind))return
  const s=breeds[kind],spec=mountTypes[kind],speed=parked?0:Math.abs(p.speed||0)
  const phase=p.phase||0,weight=smooth(.015,.80,speed)
  const gallop=smooth(spec.pace*.74,spec.sprint*.77,speed)
  const g=support(w,p,s),{y}=g,jump=p.jump||0
  const base=g.frame.slice()
  base[13]+=jump
  const contacts=actors.r.contacts
  const movingContact=contacts&&(weight>0||jump>0)
  if(contacts){
    if(!movingContact)drawMountContact(actors,w,p,g)
    else if(jump<2.6)contacts.push({mesh:shadowPart(actors,kind,'body'),
      model:shadowAt(g,0,0,y),fade:smooth(0,2.6,jump)})
  }
  const beat=kind==='horse'?mix(Math.cos(phase*2),Math.cos(phase),gallop):Math.cos(phase*2)
  const bob=weight*(.009+.025*gallop)*(1-beat)*.5
  // Blend distinct periodic pitches, so the stride stays continuous when phase wraps.
  const rock=weight*mix(.014*Math.cos(phase*2),.050*Math.cos(phase),gallop)
  const sway=weight*.014*Math.sin(phase)
  const posture=pose(0,bob+.006,0,0,rock,sway)
  const body=multiply(base,posture)
  const mesh=(key,build)=>actors.geometry('mount-'+kind+'-'+key,build)
  const draw=(resource,transform)=>actors.r.push(resource,transform,true)
  draw(mesh('body',m=>buildAnimal(m,kind)),body)
  draw(mesh(parked?'reins-rest':'reins-held',m=>buildReins(m,kind,!parked)),body)
  const [tx,ty,tz]=s.tail
  const tail=pose(tx,ty,tz,Math.sin(phase)*.15*weight,.05*weight*Math.cos(phase),Math.sin(phase)*weight*.20)
  draw(mesh('tail',m=>buildTail(m,kind)),multiply(body,tail))
  const hoof=mesh('hoof',m=>buildHoof(m,kind))
  for(const hind of [false,true]){
    const rest=s.hip-s.hoof,length=rest*(hind?.544:.514)
    const upper=mesh((hind?'rear':'fore')+'-upper',m=>buildLeg(m,kind,hind,false,length))
    const lower=mesh((hind?'rear':'fore')+'-lower',m=>buildLeg(m,kind,hind,true,length))
    for(const side of [-1,1]){
      const {forward,rise}=legMotion(kind,hind,side,p,gallop,weight)
      const x=side*s.track,z=hind?s.rear:s.front
      const hipY=posture[13]+posture[1]*x+posture[5]*s.hip+posture[9]*z
      const hipZ=posture[2]*x+posture[6]*s.hip+posture[10]*z
      const endZ=z+forward
      const actual=g.sample(x,endZ),onLevel=Math.abs(actual-y)<.75
      const localGround=((onLevel?actual:y)-y-base[1]*x-base[9]*endZ)/base[5]
      const clearance=jump+rise
      if(movingContact&&onLevel&&clearance<.40)contacts.push({mesh:shadowPart(actors,kind,'hoof'),
        model:shadowAt(g,x,endZ,actual),fade:smooth(.009,.40,clearance)})
      const endY=localGround+s.hoof+rise
      const dy=endY-hipY,dz=endZ-hipZ,span=Math.hypot(dy,dz)||1
      const bend=Math.sqrt(Math.max(0,length*length-span*span*.25))*(hind?1:-1)
      const kneeY=(hipY+endY)*.5+dz/span*bend,kneeZ=(hipZ+endZ)*.5-dy/span*bend
      draw(upper,segment(base,x,hipY,hipZ,kneeY,kneeZ,length))
      draw(lower,segment(base,x,kneeY,kneeZ,endY,endZ,length))
      draw(hoof,multiply(base,pose(x,endY,endZ,0,-rise*.66)))
    }
  }
  if(parked||firstPerson)return
  const outfit=Number.isInteger(p.outfit)&&outfits[p.outfit]?p.outfit:0
  draw(mesh('rider-'+outfit,m=>buildRider(m,kind,outfit)),
    multiply(body,pose(0,saddleHeight(kind),.025)))
}
