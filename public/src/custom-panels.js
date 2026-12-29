import {Mesh} from './mesh.js'

// Building a stock body once in this pigment lets us extract the real painted
// panels, including their factory shading. Glass, lamp lenses and grilles
// keep their original materials. No world-space projection is needed at draw.
const marker='#bd378b'
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const isPaint=color=>{
  const r=color>>>16,g=color>>8&255,b=color&255
  return b>g*1.7 && r>g*2.1 && b/r>.66 && b/r<.84
}
function secondaryPaint(type,color,y,height){
  if(type==='m4')return color===0x20242a&&y>height*.78
  if(type!=='chiron')return false
  // The second half of the two-tone body retains its OEM deep blue with
  // every garage paint choice. Include shaded panels in that finish.
  const r=color>>>16,g=color>>8&255,b=color&255
  return b>16&&b<82&&r/b>.24&&r/b<.37&&g/b>.47&&g/b<.60
}

// Intersect a line with every triangle covering the query in the other two
// axes. This is used only when fitting a new chassis. For axis X pass Y, Z,
// for Y pass Z, X, and for Z pass X, Y.
function skin(mesh,axis,sign,u,v){
  const a=(axis+1)%3,b=(axis+2)%3,f=mesh.f
  let result=-Infinity
  for(let i=0,end=mesh.count*6;i<end;i+=18){
    const au=f[i+a],av=f[i+b],bu=f[i+6+a],bv=f[i+6+b],cu=f[i+12+a],cv=f[i+12+b]
    if(u<Math.min(au,bu,cu)-1e-6||u>Math.max(au,bu,cu)+1e-6||
       v<Math.min(av,bv,cv)-1e-6||v>Math.max(av,bv,cv)+1e-6)continue
    const p=bu-au,q=bv-av,r=cu-au,s=cv-av,det=p*s-q*r
    if(Math.abs(det)<1e-9)continue
    const l=((u-au)*s-(v-av)*r)/det,k=(p*(v-av)-q*(u-au))/det
    if(l<-.0001||k<-.0001||l+k>1.0001)continue
    result=Math.max(result,sign*(f[i+axis]+l*(f[i+6+axis]-f[i+axis])+k*(f[i+12+axis]-f[i+axis])))
  }
  return Number.isFinite(result)?result*sign:null
}

function bumper(mesh,spec,height,dir){
  const half=spec.length/2,w=spec.width/2
  let floor=Infinity
  for(let i=0;i<mesh.count*6;i+=6){
    const x=mesh.f[i],y=mesh.f[i+1],z=mesh.f[i+2]
    if(dir*z>half*.80&&Math.abs(x)<w*.85&&y>.032)floor=Math.min(floor,y)
  }
  floor=Number.isFinite(floor)?clamp(floor,.077,.345):height*.115
  const points=[]
  for(const u of [-.95,-.84,-.64,-.34,0,.34,.64,.84,.95]){
    const x=w*u
    const depths=[.039,.10,.185].map(d=>dir*(skin(mesh,2,dir,x,floor+d)??0))
    const z=dir*Math.max(half*(.93-.12*u**4),...depths)
    points.push([x,floor+.026+.018*Math.abs(u)**3,z])
  }
  return points
}

// Intersect the body with one transverse plane. Follow the lowest point on
// the outer rocker, even on bodies with open wheel wells or no undertray.
function sillFloor(mesh,z,side,minX){
  const f=mesh.f
  let lowest=Infinity
  for(let i=0,end=mesh.count*6;i<end;i+=18){
    if(z<Math.min(f[i+2],f[i+8],f[i+14])||z>Math.max(f[i+2],f[i+8],f[i+14]))continue
    for(let j=0;j<3;j++){
      const a=i+6*j,b=i+6*((j+1)%3),d=f[b+2]-f[a+2]
      if(!d)continue
      const k=(z-f[a+2])/d
      if(k<0||k>1)continue
      const x=f[a]+(f[b]-f[a])*k,y=f[a+1]+(f[b+1]-f[a+1])*k
      if(side*x>=minX&&y>.04)lowest=Math.min(lowest,y)
    }
  }
  return Number.isFinite(lowest)?lowest:null
}
function sills(mesh,spec,height){
  const lo=-spec.axleFront+spec.radius*1.25,hi=spec.axleRear-(spec.rearRadius||spec.radius)*1.25
  return [-1,1].map(side=>[0,.10,.31,.65,.90,1].map(t=>{
    const z=lo+(hi-lo)*t,raw=sillFloor(mesh,z,side,spec.width*.375)
    const y=clamp(raw??height*.137,.083,.38)
    const points=[.024,.080,.138].map(d=>side*(skin(mesh,0,side,y+d,z)??0))
    const x=side*Math.max(spec.width*.425,...points)
    return [x,y+.016,z]
  }))
}

// Factory aero on the hypercars (including deployable wings) stays in its
// original travel envelope. They receive a track diffuser and splitters.
const factoryWings=new Set(['roadster','gt3rs','taycan','jesko','aventador','f40','r8',
  'mclaren','fordgt','nevera','chiron','sf90','revuelto'])
function rearMount(mesh,spec,height,type){
  if(factoryWings.has(type))return null
  const w=spec.width*.5,len=spec.length*.5,x=w*.43
  const top=z=>skin(mesh,1,1,z,x)??0
  // On a hatch, attach the blade to the last level section of the roof before
  // the back light slopes away. On a saloon the feet bolt to the boot lid.
  const roof=top(len*.74)>height*.76 && top(len*.60)>height*.83
  let z=len*.81
  if(roof){
    const high=top(len*.35)
    for(let t=.90;t>=.4;t-=.025)if(top(len*t)>=high-.087){z=len*t;break}
  }else if(top(z)<height*.47){
    // Open cars can end the tonneau early. Move the feet onto the last
    // supported part of the deck when the section below is the floorpan.
    for(let t=.80;t>=.56;t-=.02)if(top(len*t)>=height*.47){z=len*t;break}
  }
  const roots=[-1,1].map(side=>[side*x,skin(mesh,1,1,z,side*x)??height*.63,z])
  return {roof,roots}
}

export function fitPanels(type,spec,buildShell){
  const mesh=new Mesh()
  buildShell(mesh,marker)
  const f=mesh.f,u=mesh.u,paint=[]
  let height=0
  for(let i=0;i<mesh.count*6;i+=6)height=Math.max(height,f[i+1])
  height=spec.height||height||1.5
  for(let i=0;i<mesh.count*6;i+=18){
    const normal=u[i+3],mat=normal>>>24
    if(mat!==1&&mat!==6)continue
    if(!isPaint(u[i+4])&&!secondaryPaint(type,u[i+4],f[i+1],height))continue
    const nx=(normal<<24>>24)/127,ny=(normal<<16>>24)/127,nz=(normal<<8>>24)/127
    if(ny<-.45||Math.max(f[i+1],f[i+7],f[i+13])<height*.117)continue
    paint.push(nx,ny,nz)
    for(const j of [i,i+6,i+12])paint.push(f[j],f[j+1],f[j+2])
  }
  return {paint:new Float32Array(paint),height,front:bumper(mesh,spec,height,-1),
    rear:bumper(mesh,spec,height,1),sills:sills(mesh,spec,height),mount:rearMount(mesh,spec,height,type)}
}

// Clip a painted triangle against each edge of the vinyl pattern. New vertices
// are interpolated on its plane, so the graphics follow the folds and seams.
function clip(points,coord,minimum){
  if(!points.length)return points
  const inside=points.map(p=>coord(p)-minimum)
  if(inside.every(d=>d>=0))return points
  if(inside.every(d=>d<0))return []
  const out=[]
  for(let i=0;i<points.length;i++){
    const j=(i+1)%points.length,a=points[i],b=points[j],p=inside[i],q=inside[j]
    if(p>=0)out.push(a)
    if((p>=0)!==(q>=0)){
      const t=p/(p-q)
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t])
    }
  }
  return out
}
function ribbon(m,points,coord,from,to,color){
  const poly=clip(clip(points,coord,from),p=>-coord(p),-to)
  for(let i=2;i<poly.length;i++){
    const [a,b,c]=[poly[0],poly[i-1],poly[i]]
    // A band exactly touching an OE panel corner can reduce to a line.
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
    if((y*w-z*v)**2+(z*u-x*w)**2+(x*v-y*u)**2>1e-15)m.tri(a,b,c,color,1)
  }
}
const foil={
  1:{ink:'#f4f2e5',edge:'#273039',pin:'#e3e4df'},
  2:{ink:'#272d33',edge:'#a9b2b5',pin:'#343e48'},
  3:{ink:'#c5ee43',edge:'#283035',pin:'#f4f1d8'}
}

export function paintPanels(m,profile,spec,style){
  const material=foil[style]
  if(!material)return
  const {paint,height}=profile,w=spec.width*.5,h=height,half=spec.length*.5
  const {ink,edge,pin}=material
  const x=p=>p[0]/w,y=p=>(p[1]-.023*p[2])/h,z=p=>p[2]/half
  const sweptX=p=>p[0]/w-.040*p[2]/half
  const sweep=p=>p[1]/h-.141*p[2]/half
  const slash=p=>p[2]/half+.55*p[1]/h
  for(let i=0;i<paint.length;i+=12){
    const nx=paint[i],ny=paint[i+1],nz=paint[i+2]
    const points=[3,6,9].map(j=>[paint[i+j]+nx*.0026,paint[i+j+1]+ny*.0026,paint[i+j+2]+nz*.0026])
    if(Math.abs(nx)<.72&&(ny>.09||Math.abs(nz)>.53)){
      if(style===3){
        ribbon(m,points,sweptX,-.421,-.401,pin)
        ribbon(m,points,sweptX,-.369,-.340,edge)
        ribbon(m,points,sweptX,-.340,-.126,ink)
        ribbon(m,points,sweptX,-.126,-.107,edge)
      }else for(const side of [-1,1]){
        const u=p=>x(p)*side
        ribbon(m,points,u,.043,.057,edge)
        ribbon(m,points,u,.057,.230,ink)
        ribbon(m,points,u,.230,.244,edge)
      }
    }
    if(Math.abs(nx)<.65)continue
    if(style===3){
      ribbon(m,points,sweep,.28,.32,edge)
      ribbon(m,points,sweep,.32,.407,ink)
      ribbon(m,points,sweep,.417,.426,pin)
      const upper=clip(clip(points,sweep,.435),p=>-sweep(p),-.555)
      for(const start of [.35,.425,.50])ribbon(m,upper,slash,start,start+.039,ink)
    }else{
      // A rocker graphic carries the hood colour around to the side view.
      ribbon(m,points,y,.272,.283,edge)
      ribbon(m,points,y,.283,.319,ink)
      ribbon(m,points,y,.332,.340,pin)
      const tail=clip(clip(points,y,.34),p=>-y(p),-.402)
      for(const start of [.40,.48])ribbon(m,tail,p=>z(p)+.65*y(p),start,start+.032,ink)
    }
  }
}
