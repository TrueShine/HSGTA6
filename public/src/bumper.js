// Shared by the room and the browser. Positions and velocities are in world metres.
export const court={x:1054,z:1496,halfWidth:15,halfDepth:10}
export const bumperNumber=8
export const bumperRide={id:'bumper',name:'별빛 범퍼카',slots:10,x:court.x,z:court.z,
  color:'#ffd377',board:{x:court.x,z:court.z-court.halfDepth-3,heading:Math.PI,lift:0}}
export const radius=1.06
const limitX=court.halfWidth-radius,limitZ=court.halfDepth-radius
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))

// The first pair face each other. A returning player can always join even
// when an earlier car is standing on the original start mark.
export function newBumper(slot,others=[]){
  const c={x:0,z:0,heading:0,slot,vx:0,vz:0,spin:0,drive:0,turn:0,brake:false,
    hit:0,hits:0,bounce:0,last:-1,delay:0}
  for(let i=0;i<20;i++){
    const spot=(i+slot)%20
    c.x=court.x+[0,5.6,-5.6,11.2,-11.2][Math.floor(spot%10/2)]
    c.z=court.z+(spot%2?-1:1)*(spot<10?5.34:2.52)
    c.heading=Math.atan2(court.x-c.x,c.z-court.z)
    if(others.every(o=>Math.hypot(o.x-c.x,o.z-c.z)>radius*2+.5))break
  }
  return c
}
export function steerBumper(c,drive,turn,brake){
  c.drive=brake?0:clamp(drive,-1,1)
  c.turn=clamp(turn,-1,1)
  c.brake=!!brake
}

function motor(c,dt){
  c.hit=Math.max(0,c.hit-dt*3.2)
  c.delay=Math.max(0,c.delay-dt)
  c.heading+=(c.turn*2.78+c.spin)*dt
  if(Math.abs(c.heading)>Math.PI)c.heading-=Math.sign(c.heading)*2*Math.PI
  c.spin*=Math.exp(-4.1*dt)
  const x=Math.sin(c.heading),z=-Math.cos(c.heading)
  const along=c.vx*x+c.vz*z,side=c.vz*x-c.vx*z
  // Let the rubber ring throw the car clear before the motor regains grip.
  const power=1-.96*clamp(c.delay*6,0,1)
  const goal=c.drive*(c.drive>0?9.4:5.4)
  const forward=along+(goal-along)*(1-Math.exp(-dt*(c.brake?9:c.drive?1.54:1.27)*power))
  const lateral=side*Math.exp(-dt*(.68+power*6.2))
  c.vx=x*forward-z*lateral
  c.vz=z*forward+x*lateral
  c.x+=c.vx*dt;c.z+=c.vz*dt
}
function rebound(c,speed,side,other=-1){
  if(speed<1.65)return
  const previous=c.delay
  c.delay=.255
  c.hit=Math.min(1,.32+speed*.062)
  c.spin=clamp(c.spin+side*.33,-4.2,4.2)
  if(previous>.13)return
  c.bounce++;c.last=other
  if(other>=0)c.hits++
}
function walls(c){
  const x=c.x-court.x,z=c.z-court.z
  if(Math.abs(x)>limitX){
    c.x=court.x+Math.sign(x)*limitX
    if(c.vx*x>0){rebound(c,Math.abs(c.vx),Math.sign(x)*c.vz);c.vx*=-.78}
  }
  if(Math.abs(z)>limitZ){
    c.z=court.z+Math.sign(z)*limitZ
    if(c.vz*z>0){rebound(c,Math.abs(c.vz),-Math.sign(z)*c.vx);c.vz*=-.78}
  }
}
function collide(a,b){
  const dx=b.x-a.x,dz=b.z-a.z
  if(dx*dx+dz*dz>=4*radius*radius)return
  const d=Math.hypot(dx,dz),nx=d?dx/d:1,nz=d?dz/d:0
  const distance=(radius*2-d)*.5
  a.x-=nx*distance;a.z-=nz*distance
  b.x+=nx*distance;b.z+=nz*distance
  const dvx=a.vx-b.vx,dvz=a.vz-b.vz
  const closing=dvx*nx+dvz*nz
  if(closing<=0)return
  const impulse=closing*.955
  a.vx-=nx*impulse;a.vz-=nz*impulse
  b.vx+=nx*impulse;b.vz+=nz*impulse
  const slip=dvx*nz-dvz*nx
  rebound(a,closing,slip,b.slot);rebound(b,closing,-slip,a.slot)
}

// Short swept steps keep even a head-on impact inside the rings. Re-solve
// tight chains against the rail, without awarding hits for resting contact.
export function stepBumpers(cars,dt){
  const elapsed=clamp(dt,0,.35),steps=Math.ceil(elapsed*90)
  for(let i=0;i<steps;i++){
    for(const c of cars)motor(c,elapsed/steps)
    for(let pass=0;pass<3;pass++){
      for(let j=0;j<cars.length;j++){
        for(let k=j+1;k<cars.length;k++)collide(cars[j],cars[k])
      }
      for(const c of cars)walls(c)
    }
  }
}
