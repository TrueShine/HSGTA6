import {specs} from './actors.js'
import {bumperNumber,court} from './bumper.js'
import {clamp,smooth} from './math.js'
import {saddleHeight} from './mounts.js'

function subject(p){
  if(p.fair===bumperNumber)return [2.12,2.12,1.52]
  const saddle=saddleHeight(p.mount)
  if(saddle)return [saddle*1.65,.96,saddle+1.03]
  if(p.walking)return [.66,.72,1.82]
  const s=specs[p.type]
  const width=p.type==='fighter'?10.8:p.type==='plane'?10.72:p.type==='helicopter'?10.4:s?.width??1.9
  return [s?.length??4.9,width,s?.height??(p.type==='bus'?3.16:1.6)]
}

// Return the last visible fraction along the boom, with clearance for the near clip plane.
function clearBoom(world,origin,dx,dy,dz){
  const length=Math.hypot(dx,dy,dz),steps=Math.max(1,Math.ceil(length/.38))
  function blocked(t){
    const x=origin[0]+dx*t,y=origin[1]+dy*t,z=origin[2]+dz*t,ground=world.height(x,z)
    if(y<ground+.25||world.hitBuilding?.(x,z,.24,y-.16))return true
    const deck=world.viaducts?.nearestDeck(x,z,.27,null,-1)
    if(!deck)return false
    const top=ground+deck.lift
    return y<top+.26&&(!deck.s.bridge||y>top-2.45)
  }
  for(let i=1;i<=steps;i++){
    if(!blocked(i/steps))continue
    let lo=(i-1)/steps,hi=i/steps
    for(let j=0;j<5;j++){
      const mid=(lo+hi)/2
      if(blocked(mid))hi=mid
      else lo=mid
    }
    return lo
  }
  return 1
}

// Pull in gradually as a pier approaches the line of sight. A point ray alone
// would jump from full extension to beside the driver on tangential contact.
function pierReach(viaducts,origin,ax,az,arm,rise){
  let reach=arm
  for(const pier of viaducts?.piers??[]){
    if(Math.min(origin[1],origin[1]+rise)>pier.y+pier.rise)continue
    if(Math.abs(pier.x-origin[0])>arm+16||Math.abs(pier.z-origin[2])>arm+16)continue
    for(const c of pier.columns){
      const x=c.x-origin[0],z=c.z-origin[2],along=x*ax+z*az
      if(along<0||along>arm+1.5)continue
      const side=Math.abs(x*az-z*ax)
      const blend=smooth(1.5,8,side),before=Math.max(0,along-1.5)
      reach=Math.min(reach,before+(arm-before)*blend)
    }
  }
  return reach
}

export function replayCamera(world,p,aspect=16/9,seconds=0,mode=0,azimuth=0,elevation=0,zoom=1){
  const [length,width,height]=subject(p),bumper=p.fair===bumperNumber
  const heading=p.heading||0,phase=seconds*.135
  const drone=mode===2,tracking=mode===1
  const angle=(drone?-.42+.21*Math.sin(phase):tracking?2.22+.17*Math.sin(phase+.32):-.69+.38*Math.sin(phase-.58))+azimuth
  const pitch=clamp((drone?1.12:tracking?.105:.29+.042*Math.sin(phase))+elevation,-.18,1.46)
  const sin=Math.sin(angle),cos=Math.cos(angle),up=Math.sin(pitch),across=Math.cos(pitch)
  const fov=(drone?.76:tracking?.85:.88)+.26*clamp(1.15-aspect,0,1)
  // Fit the projected box. A plane's wings, a bus broadside and portrait phones
  // need different distances even when the operator uses the same lens.
  const lateral=.5*(Math.abs(sin)*length+Math.abs(cos)*width)
  const depth=.5*(Math.abs(cos)*length+Math.abs(sin)*width)
  const vertical=.5*(height+Math.abs(Math.sin(p.pitch||0))*length+Math.abs(Math.sin(p.roll||0))*width)
  const tan=Math.tan(fov/2)
  const fit=depth*across+vertical*Math.abs(up)+1.17*Math.max(lateral/(Math.max(.25,aspect)*tan),(vertical*across+depth*Math.abs(up))/tan)
  const speed=clamp(Math.abs(p.speed||0)/46,0,1)
  const distance=(fit+(drone?2.5:tracking?.72:1.3)+speed*.84)*clamp(zoom,.65,1.6)
  const ground=world.height(p.x,p.z)
  const base=Math.max(ground,p.y??ground)+(p.walking?(p.jump||0):0)
  const focus=height*(bumper?.57:.55)
  const target=[p.x,base+focus,p.z]
  const ax=-Math.sin(heading+angle),az=Math.cos(heading+angle)
  let arm=distance*across,rise=distance*up,origin=target
  if(bumper){
    const gap=(position,center,half,dir)=>Math.abs(dir)<1e-7?Infinity:(half-.30-(position-center)*Math.sign(dir))/Math.abs(dir)
    const limited=Math.max(0,Math.min(arm,gap(p.x,court.x,court.halfWidth,ax),gap(p.z,court.z,court.halfDepth,az)))
    rise=Math.max(1.45,rise)+Math.min(3.2,(arm-limited)*.73)
    arm=limited
  }else{
    // Some ride platforms use a single collision volume around their seats.
    // Launch the boom above that volume while keeping the lens on its rider.
    const enclosure=world.hitBuilding?.(p.x,p.z,.24,target[1]-.16)
    if(enclosure&&Number.isFinite(enclosure.y+enclosure.height))
      origin=[p.x,Math.max(target[1],enclosure.y+enclosure.height+.25),p.z]
    // Ease down before the boom reaches a bridge, and stay low until the
    // entire camera path clears its far edge. The car and the lens can pass
    // the same girder several seconds apart.
    if(rise>0&&world.viaducts){
      const wanted=rise,steps=Math.max(1,Math.ceil(arm/1.6))
      for(let i=0;i<=steps;i++){
        const d=arm*i/steps,x=p.x+ax*d,z=p.z+az*d
        const deck=world.viaducts.nearestDeck(x,z,5.5,null,-1)
        if(!deck?.s.bridge)continue
        const headroom=world.height(x,z)+deck.lift-2.52-origin[1]
        if(headroom<=0)continue
        const edge=(deck.distance??0)-(deck.s.half??0)
        rise=Math.min(rise,headroom+Math.max(0,wanted-headroom)*smooth(.85,5.5,edge))
      }
    }
    const pier=pierReach(world.viaducts,origin,ax,az,arm,rise)
    if(pier<arm)rise=Math.max(rise*pier/arm,Math.min(arm-pier,2.2))
    arm=Math.max(.015,pier)
    const visible=clearBoom(world,origin,ax*arm,rise,az*arm)
    if(visible<1){
      const lost=arm*(1-visible)
      arm*=visible
      rise=rise*visible+Math.min(lost*.9,vertical+2)
      const safe=clearBoom(world,origin,ax*arm,rise,az*arm)
      arm*=safe
      rise*=safe
    }
  }
  const eye=[p.x+ax*arm,origin[1]+rise,p.z+az*arm]
  if(arm<.001){target[0]-=ax*.015;target[2]-=az*.015}
  return {eye,target,fx:-ax,fz:-az,fov,mode:0}
}
