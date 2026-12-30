import {clamp,smooth,pose,multiply,distance} from './math.js'
import {buildSeatedDriver} from './people.js'
import {fair,fairRides,fairBooths,fairBenches,fairPlanters,fairLamps,wheelRig,
  fairRide,fairSeat,rideOrigin,rideAngle,wheelCabin,carouselHorse,shipFrame} from './fair.js'
import {colors as c,orb,drum,wheelFrame,wheelRotor,wheelGondola,cabinColors,
  carouselBase,carouselCrown,carouselAnimal,shipSupports,shipHull} from './fair-models.js'

function furniture(m,w,sign){
  const ground=(x,z)=>w.height(x,z)
  const eastSign=(x,y,z,width,height,text,bg,fg)=>sign([x,y-height/2,z+width/2],[x,y-height/2,z-width/2],
    [x,y+height/2,z-width/2],[x,y+height/2,z+width/2],text,bg,fg)
  const southSign=(x,y,z,width,height,text,bg,fg)=>sign([x-width/2,y-height/2,z],[x+width/2,y-height/2,z],
    [x+width/2,y+height/2,z],[x-width/2,y+height/2,z],text,bg,fg)
  // The illuminated arch frames the wheel as visitors approach from the street.
  const x=1103,z=fair.z,gy=ground(x,z)
  for(const side of [-1,1]){
    const sz=z+side*6.1
    m.box(x,gy+.19,sz,1.48,.65,1.56,'#b9af9a')
    m.box(x,gy+3.13,sz,.90,5.98,1.02,c.teal)
    m.box(x+.48,gy+3.02,sz,.10,5.56,.38,c.mint)
    m.box(x,gy+5.85,sz,1.14,.46,1.29,c.deep)
    orb(m,x,gy+6.36,sz,.34,.39,.34,c.light,5,12,7)
  }
  m.box(x,gy+5.31,z,1.00,1.69,11.6,c.deep)
  m.box(x+.53,gy+4.49,z,.11,.13,11.91,c.gold,6)
  m.box(x+.53,gy+6.16,z,.13,.135,11.91,c.gold,6)
  eastSign(x+.514,gy+5.33,z,9.45,1.52,'화순 별빛랜드',c.deep,c.cream)
  for(let i=-7;i<=7;i++)orb(m,x+.58,gy+6.22,z+i*.76,.082,.082,.082,c.light,5,7,4)
  const starX=x+.61
  for(let i=0;i<10;i++){
    const v=j=>[starX,gy+6.79+Math.cos(j*Math.PI/5)*(j%2?.29:.67),z+Math.sin(j*Math.PI/5)*(j%2?.29:.67)]
    m.tri([starX,gy+6.79,z],v(i),v(i+1),c.gold,5)
  }
  for(const b of fairBooths){
    const x=b.x,z=b.z,y=ground(x,z),front=z+b.d/2
    m.box(x,y+.08,z,b.w+.41,.39,b.d+.48,'#aa9e88')
    m.box(x,y+1.62,z,b.w,3.1,b.d,b.color)
    m.box(x,y+.63,front+.02,b.w,.96,.1,c.cream)
    for(let i=-1;i<=1;i++){
      const tile=b.w*.26,bx=x+i*tile
      m.box(bx,y+1.91,front+.063,tile-.14,1.09,.1,c.deep)
      m.box(bx-.075,y+1.94,front+.13,tile-.41,.74,.07,'#79b3b4',2)
      m.box(bx,y+1.29,front+.24,tile-.10,.105,.53,c.gold,6)
    }
    m.box(x,y+3.48,z,b.w+.43,.65,b.d+.32,c.deep)
    southSign(x,y+3.48,front+.17,b.w*.65,.57,b.name,c.deep,c.light)
    const tile=(b.w+.42)/12
    for(let i=0;i<12;i++){
      const left=x-b.w/2-.21+i*tile,right=left+tile,color=i%2?c.cream:b.color
      m.quad([left,y+2.76,front+.06],[right,y+2.76,front+.06],[right,y+2.43,front+.97],[left,y+2.43,front+.97],color)
      m.quad([left,y+2.43,front+.97],[right,y+2.43,front+.97],[right,y+2.26,front+.97],[left,y+2.26,front+.97],color)
    }
    m.box(x,y+3.86,z,b.w+.55,.14,b.d+.45,c.gold)
    if(b.name==='매표소')eastSign(x+b.w/2+.024,y+2.1,z,2.78,.94,'매표소',b.color,c.cream)
  }
  for(const [x,z] of fairBenches){
    const y=ground(x,z)
    for(const b of [-1,1])m.box(x+b*.91,y+.27,z,.12,.56,.65,c.ink,6)
    for(let k=-1;k<=1;k++)m.box(x,y+.58,z+k*.2,2.46,.104,.17,c.wood)
    for(const h of [.83,1.04])m.box(x,y+h,z+.33,2.46,.146,.10,c.wood)
    for(const d of [-1,1])m.box(x+d*.96,y+.76,z+.31,.087,.55,.09,c.ink,6)
  }
  for(const [x,z] of fairPlanters){
    const y=ground(x,z)
    drum(m,x,y-.10,z,1.42,1.50,.68,'#938a76',0,16)
    drum(m,x,y+.55,z,1.5,1.5,.12,c.cream,0,16)
    m.box(x,y+1.55,z,.29,2.24,.29,'#795944')
    orb(m,x,y+3.24,z,1.42,1.69,1.34,'#547756',0,10,5)
    orb(m,x-.64,y+2.74,z-.33,.96,1.1,.91,'#718e69',0,9,5)
  }
  for(const [x,z] of fairLamps){
    const y=ground(x,z)
    m.box(x,y+.13,z,.54,.42,.54,c.ink)
    m.beam([x,y+.18,z],[x,y+4.49,z],.096,c.teal,6)
    for(const d of [-1,1]){
      m.beam([x,y+4.16,z],[x+d*.62,y+4.64,z],.071,c.gold,6)
      orb(m,x+d*.64,y+4.83,z,.21,.24,.21,c.light,5,10,5)
    }
  }
  for(const r of fairRides){
    const b=r.board,x=b.x,z=b.z-2.8,y=ground(x,z)
    m.box(x,y+.93,z,.13,1.96,.16,c.ink)
    m.box(x,y+1.67,z,.22,.71,2.46,c.gold)
    eastSign(x+.12,y+1.67,z,2.37,.59,r.name,c.deep,c.cream)
  }
}
function bunting(m,w){
  const points=[[1096,1452],[1084,1453],[1073,1455],[1061,1456]]
  const top=points.map(([x,z])=>{
    const y=w.height(x,z)
    m.beam([x,y,z],[x,y+4.85,z],.061,c.teal,6)
    return [x,y+4.78,z]
  })
  const palette=[c.red,c.cream,c.mint,c.gold]
  for(let k=1;k<top.length;k++){
    const a=top[k-1],b=top[k]
    const at=t=>a.map((v,i)=>v+(b[i]-v)*t-(i===1?1.8*t*(1-t):0))
    for(let j=0;j<9;j++){
      m.beam(at(j/9),at((j+1)/9),.019,c.ink)
      const left=at((j+.25)/9),right=at((j+.89)/9),mid=at((j+.59)/9)
      mid[1]-=.52;mid[2]-=.08
      m.tri(left,right,mid,palette[(j+k)%4])
    }
  }
}
// The ordinary passenger sits with both feet forward. Across a narrow saddle,
// the thighs open to each side and the lower legs hang back into the stirrups.
function carouselPassenger(mesh,outfit){
  const straddle=([x,y,z])=>{
    const front=clamp((-z-.09)/.62,0,1),low=1-smooth(.16,.27,y)
    return [x+Math.sign(x)*.26*smooth(.03,.56,front)*low,y-front*.62*low,z+front*front*.57*low]
  }
  const surface={
    tri:(a,b,c,color,mat)=>mesh.tri(straddle(a),straddle(b),straddle(c),color,mat),
    quad:(a,b,c,d,color,mat)=>mesh.quad(straddle(a),straddle(b),straddle(c),straddle(d),color,mat)
  }
  buildSeatedDriver(surface,outfit,true)
}
export function drawFair(actors,w,player,time=0,active=null,guests=[]){
  const dist=distance(player,fair)
  if(dist>550)return
  const {r}=actors
  const mesh=(key,build)=>actors.geometry('fair-'+key,build)
  if(dist<280)r.push(mesh('garden',m=>{furniture(m,w,actors.atlas.writer(m,true));bunting(m,w)}))
  for(const ride of fairRides){
    const a=rideAngle(ride,time),y=rideOrigin(w,ride),frame=pose(ride.x,y,ride.z,ride.heading)
    if(ride.id==='wheel'){
      r.push(mesh('wheel-frame',wheelFrame),frame)
      r.push(mesh('wheel-rotor',wheelRotor),multiply(frame,pose(0,wheelRig.height,0,0,0,a)))
      for(let i=0;i<wheelRig.cabins;i++){
        const p=wheelCabin(w,ride,a,i),color=cabinColors[i%cabinColors.length]
        r.push(mesh('cabin-'+color,m=>wheelGondola(m,color)),pose(p.x,p.y,p.z,p.heading),dist<200)
      }
    }else if(ride.id==='carousel'){
      r.push(mesh('carousel-plinth',carouselBase),frame)
      r.push(mesh('canopy',carouselCrown),multiply(frame,pose(0,0,0,a)))
      if(dist<240)for(let i=0;i<ride.slots;i++){
        const p=carouselHorse(w,ride,a,i),tone=[c.cream,'#aa6950','#688890'][i%3]
        r.push(mesh('horse-'+tone,m=>carouselAnimal(m,tone)),pose(p.x,p.y,p.z,p.heading),dist<130)
      }
    }else{
      r.push(mesh('ship-frame',shipSupports),frame)
      r.push(mesh('ship',shipHull),shipFrame(w,ride,a).model)
    }
  }
  if(dist>=170)return
  const passenger=p=>{
    if(!p||p.firstPerson||!fairRide(p.id))return
    const seat=fairSeat(w,p.id,time,p.slot),outfit=p.outfit||0
    const model=pose(seat.x,seat.hipsY,seat.z,seat.heading,seat.pitch,seat.roll)
    const horse=p.id==='carousel'
    const build=m=>horse?carouselPassenger(m,outfit):buildSeatedDriver(m,outfit,true)
    r.push(mesh((horse?'equestrian-':'passenger-')+outfit,build),model,true)
  }
  passenger(active)
  for(const guest of guests)passenger(guest)
}
