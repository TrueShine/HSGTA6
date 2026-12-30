// A low open-air court keeps the surrounding fair in view from the driver's seat.
import {TAU,clamp,pose,multiply,distance} from './math.js'
import {buildSeatedDriver,buildDrivingArms,steeringHub} from './people.js'
import {bumperColors,bumperSeat,bumperCar,bumperPulse} from './bumper-models.js'
import {bumperFestival} from './bumper-lights.js'
export {courtLampHeads} from './bumper-lights.js'
export {bumperColors}

const ink='#233544',rim='#405866',aqua='#77e0d2',coral='#ff9375',gold='#f6c164',pearl='#fff0c8'
function stripe(m,a,b,width,color,y=.015){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1
  const offX=-dz*width/(2*len),offZ=dx*width/(2*len)
  m.quad([a[0]-offX,y,a[1]-offZ],[a[0]+offX,y,a[1]+offZ],
    [b[0]+offX,y,b[1]+offZ],[b[0]-offX,y,b[1]-offZ],color)
}
function sparkle(m,x,z,rx,rz,color,y=.021){
  const points=Array.from({length:8},(_,i)=>{
    const angle=i*TAU/8,r=i%2?.23:1
    return [x+Math.sin(angle)*rx*r,y,z+Math.cos(angle)*rz*r]
  })
  for(let i=0;i<8;i++)m.tri([x,y,z],points[i],points[(i+1)%8],color)
}
function paintFloor(m,w,d){
  m.box(0,-.27,0,w*2+.94,.54,d*2+.94,'#586974')
  // Broad alternating radial sections stay readable on a small phone screen.
  for(let i=0;i<8;i++){
    const left=-w+i*w/4,right=left+w/4
    m.quad([left,.006,d],[right,.006,d],[right,.006,-d],[left,.006,-d],i%2?'#425e6a':'#455f6c')
  }
  for(const side of [-1,1]){
    stripe(m,[-w+.42,side*(d-.38)],[w-.42,side*(d-.38)],.18,'#becac1')
    stripe(m,[side*(w-.39),-d+.42],[side*(w-.39),d-.42],.18,'#becac1')
  }
  const orbit=(i,pass)=>{
    const a=i*TAU/72,xx=Math.sin(a)*w*(pass?.72:.66),zz=Math.cos(a)*d*(pass?.42:.47)
    return [xx,zz+xx*.20]
  }
  for(let i=0;i<72;i++){
    stripe(m,orbit(i,0),orbit(i+1,0),.13,'#e9bd6f')
    if(i%6<4)stripe(m,orbit(i,1),orbit(i+1,1),.11,'#89c4be')
  }
  sparkle(m,0,0,2.62,2.98,'#f5c878');sparkle(m,0,0,1.59,1.83,'#f9e8b5',.026)
  for(const side of [-1,1]){
    sparkle(m,side*w*.47,side*d*.38,.7,1.04,'#c0d5cc')
    sparkle(m,side*w*.54,side*d*.42,.32,.49,'#c0d5cc')
    for(let i=0;i<5;i++){
      const x=side*(w-2.2-i*.40)
      stripe(m,[x-.28,side*(d-2.2)],[x+.28,side*(d-1.45)],.15,i%2?'#d59977':'#ddae8a')
    }
  }
}
function rails(m,w,d){
  // The inside face of the kickboard meets the physical wall. The centre of
  // the north wall holds a low loading gate in a different finish.
  const gap=2.4
  for(const side of [-1,1]){
    m.box(side*(w+.16),.14,0,.32,.35,d*2+.55,ink)
    m.box(side*(w+.16),.43,0,.25,.32,d*2+.50,rim)
    m.box(side*(w+.15),.63,0,.22,.065,d*2+.38,side<0?aqua:coral,5)
    for(const x of [-1,1]){
      const len=x>0?w*2:w-gap,center=x>0?0:side*(w+gap)/2
      if(side===1&&x>0)continue
      const z=x*(d+.16)
      m.box(center,.14,z,len,.35,.32,ink)
      m.box(center,.43,z,len,.32,.25,rim)
      m.box(center,.63,z,len,.065,.22,x<0?aqua:coral,5)
    }
  }
  for(const side of [-1,1]){
    const x=side*(gap+.10),z=-d-.16
    m.box(x,.45,z,.18,.90,.29,ink);m.box(x,.91,z,.23,.07,.31,gold,5)
  }
  for(let i=0;i<12;i++){
    const x=-gap+gap/12+i*gap/6
    m.box(x,.39,-d-.14,gap/6,.20,.12,i%2?gold:ink)
  }
  m.box(0,.18,-d-.14,gap*2,.17,.22,'#495b64')
  for(const side of [-1,1])for(let i=-2;i<=2;i++){
    const z=i*d*.41,x=side*(w+.18)
    m.box(x,.35,z,.35,.73,.13,'#6a7980')
    m.box(x,.715,z,.31,.055,.12,pearl,5)
  }
}
function marquee(m,write,w,d){
  const x=-w*.51,z=-d-.77,h=3.23
  for(const side of [-1,1]){
    const px=x+side*2.45
    m.box(px,.10,z,.52,.34,.54,'#868c88')
    m.beam([px,.16,z],[px,h+.35,z],.087,ink)
    m.beam([px+side*.14,.16,z],[px+side*.14,h-.33,z],.021,gold,5)
    m.beam([px,h-.67,z],[px-side*.69,h-.16,z],.051,rim)
  }
  m.box(x,h,z,6.32,1.14,.26,ink)
  m.box(x,h+.63,z,6.08,.10,.32,aqua,5)
  m.box(x,h-.62,z,6.25,.07,.31,gold,5)
  // The same lettering reads correctly approaching either side of the gate.
  for(const side of [-1,1]){
    const face=z+side*.14,l=x-side*2.32,r=x+side*2.32
    write([l,h-.44,face],[r,h-.44,face],[r,h+.44,face],[l,h+.44,face],'별빛 범퍼카',ink,pearl)
    for(const end of [-1,1]){
      const dx=x+end*2.79
      const point=(i,rad)=>[dx+Math.sin(i*TAU/8)*rad,h+Math.cos(i*TAU/8)*rad,face+side*.013]
      for(let i=0;i<8;i++){
        const a=point(i,i%2?.066:.244),b=point(i+1,i%2?.244:.066)
        m.tri([dx,h,face+side*.013],side>0?b:a,side>0?a:b,gold,5)
      }
    }
  }
  for(const side of [-1,1])for(const end of [-1,1]){
    const px=side*(w+.14),pz=end*(d+.21)
    m.box(px,1.29,pz,.17,2.58,.17,ink)
    m.box(px,2.48,pz,.32,.45,.32,side*end>0?aqua:coral,5)
    m.box(px,2.74,pz,.36,.075,.36,rim)
  }
}
const displaySlots=[0,2,4,1]
export function drawBumpers(actors,w,player,arena,cars=[]){
  const dist=distance(player,arena)
  if(dist>320)return
  const local=pose(arena.x,arena.y,arena.z)
  const court=actors.geometry('bumper-court-'+arena.halfWidth+'x'+arena.halfDepth,m=>{
    paintFloor(m,arena.halfWidth,arena.halfDepth)
    rails(m,arena.halfWidth,arena.halfDepth)
    marquee(m,actors.atlas.writer(m,true),arena.halfWidth,arena.halfDepth)
    bumperFestival(m,arena.halfWidth,arena.halfDepth)
  })
  actors.r.push(court,local,dist<140)
  if(dist>150)return
  const active=cars.length>0
  const entries=active?cars:displaySlots.map((slot,i)=>({
    slot,x:arena.x+(i-1.5)*3.27,z:arena.z+arena.halfDepth-2.1,heading:-.39+i*.19
  }))
  for(const car of entries){
    const frame=pose(car.x,arena.y,car.z,car.heading)
    actors.r.push(actors.geometry('bumper-car-'+car.slot,m=>bumperCar(m,car.slot)),frame,dist<85)
    if(!active)continue
    if(!car.firstPerson&&dist<68){
      const outfit=car.outfit||0,hips=multiply(frame,pose(...bumperSeat))
      actors.r.push(actors.geometry('seated-driver-'+outfit,m=>buildSeatedDriver(m,outfit)),hips,dist<45)
      actors.r.push(actors.geometry('driver-arms-0-'+outfit,m=>buildDrivingArms(m,0,outfit)),
        multiply(hips,pose(steeringHub[0],steeringHub[1],steeringHub[2])),dist<45)
    }
    if(car.hit>.02){
      const fade=1-clamp(car.hit,0,1)
      const pulse=pose(car.x,arena.y+.015,car.z,car.heading+.25*fade,0,0,1+.74*fade)
      actors.r.push(actors.geometry('bumper-pulse',bumperPulse),pulse,false)
    }
  }
}
