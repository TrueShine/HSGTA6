// Stable fixture heads drive both the mesh and the pools of light on the court.
const frame='#284553',bronze='#b39264',ivory='#ffedcc',amber='#ffc276',mint='#85ded0',
  coral='#f38772',paint='#527b83',cable='#3f5559'
const tau=Math.PI*2
const origin={x:0,y:0,z:0}
function posts(arena){
  const {x,y,z,halfWidth:w,halfDepth:d}=arena
  return [
    {x:x-w*.54,y:y+4.82,z:z-d-.29},{x:x+w*.54,y:y+4.82,z:z-d-.29},
    {x:x-w*.54,y:y+5.15,z:z+d+.29},{x:x+w*.54,y:y+5.15,z:z+d+.29},
    {x:x-w-.29,y:y+4.65,z},{x:x+w+.29,y:y+4.65,z}
  ]
}
export function courtLampHeads(arena){return posts(arena)}

// Six low-poly facets pick up the sky on the housing and glow on the lens.
function lantern(m,x,y,z,r,h,glow){
  const point=(i,dy,size)=>{
    const a=i*tau/6
    return [x+r*size*Math.cos(a),y+dy*h,z+r*size*Math.sin(a)]
  }
  for(let i=0;i<6;i++){
    const a=point(i,-.56,.58),b=point(i+1,-.56,.58),d=point(i,.32,1),c=point(i+1,.32,1)
    m.quad(a,b,c,d,glow,5)
    m.tri([x,y-.72*h,z],b,a,'#fff1c5',5)
    m.tri([x,y+.69*h,z],d,c,frame,6)
  }
}
function mast(m,p,index){
  const side=index>=4,dir=Math.sign(p.x)
  const dx=side?0:dir,dz=side?(index===4?-1:1):0
  // Crook arms run along the rim, keeping both the bumper lane and gate clear.
  const foot=[p.x+dx*.53,0,p.z+dz*.53],knee=[foot[0],p.y-.68,foot[2]]
  m.box(foot[0],.14,foot[2],.31,.32,.31,frame)
  m.beam([foot[0],.25,foot[2]],knee,.074,paint,6)
  m.beam(knee,[foot[0]+dx*.08,p.y+.27,foot[2]+dz*.08],.071,frame,6)
  const elbow=[p.x+dx*.33,p.y+.45,p.z+dz*.33]
  m.beam([foot[0]+dx*.08,p.y+.27,foot[2]+dz*.08],elbow,.058,bronze,6)
  m.beam(elbow,[p.x,p.y+.23,p.z],.049,bronze,6)
  for(const y of [1.08,p.y-.83,p.y-.57])m.box(foot[0],y,foot[2],.185,.079,.185,amber,6)
  lantern(m,p.x,p.y,p.z,.215,.40,ivory)
}
// A narrow ribbon mesh gives the swag thickness without drawing a full beam
// at every cable segment. The larger coloured globes read in daylight too.
function festoon(m,a,b,sag,lights,flags,lean=0){
  const horizontal=Math.hypot(b.x-a.x,b.z-a.z),nx=-(b.z-a.z)/horizontal,nz=(b.x-a.x)/horizontal
  const position=t=>[a.x+(b.x-a.x)*t+nx*lean*Math.sin(Math.PI*t),
    a.y+(b.y-a.y)*t-4*sag*t*(1-t),a.z+(b.z-a.z)*t+nz*lean*Math.sin(Math.PI*t)]
  const points=Array.from({length:lights+1},(_,i)=>position(i/lights))
  for(let i=0;i<lights;i++){
    const p=points[i],q=points[i+1],lift=v=>[v[0],v[1]+.032,v[2]]
    m.quad(p,q,lift(q),lift(p),cable)
    const t=(i+.5)/lights,v=position(t)
    if(i%2===0&&flags){
      const l=position((i+.15)/lights),r=position((i+.85)/lights)
      const tip=[v[0]+nx*.11,v[1]-.42-(i%3)*.057,v[2]+nz*.11]
      const hue=[coral,'#4c9f99',amber,'#e1cbb1'][(i/2)%4]
      m.tri(l,r,tip,hue)
      m.tri(r,l,tip,hue)
    }else{
      const tint=[ivory,amber,mint,coral][i%4],y=v[1]-.12,r=flags?.073:.092
      m.tri([v[0]-.026,v[1],v[2]],[v[0]+.026,v[1],v[2]],[v[0],y,v[2]],frame)
      // Octahedral bulbs cost eight triangles and remain round at play distance.
      const a=[v[0]-r,y,v[2]],b=[v[0],y,v[2]+r],c=[v[0]+r,y,v[2]],d=[v[0],y,v[2]-r]
      for(const [left,right] of [[a,b],[b,c],[c,d],[d,a]]){
        m.tri([v[0],y+.094,v[2]],left,right,tint,5)
        m.tri([v[0],y-.109,v[2]],right,left,tint,5)
      }
    }
  }
}
function starBadge(m,x,y,z,r,depth,side){
  const vertex=(i,offset=0)=>{
    const angle=i*Math.PI/5
    const rad=(i%2?.405:1)*r
    return [x+Math.sin(angle)*rad,y+Math.cos(angle)*rad,z+offset]
  }
  for(let i=0;i<10;i++){
    const a=vertex(i),b=vertex(i+1),peak=[x,y,z+side*depth]
    m.tri(peak,a,b,i%2?ivory:amber,5)
    m.quad(a,b,vertex(i+1,-side*.08),vertex(i,-side*.08),bronze,6)
  }
}
// The south end faces the fields. A suspended open sunburst and two fan
// panels frame the hills without putting a solid backdrop in front of them.
function showEnd(m,d){
  const z=d+.48,y=2.73,front=z-.085
  for(const side of [-1,1]){
    const near=side*1.42,far=side*3.17
    m.beam([far,.55,z],[far,1.49,z],.065,frame,6)
    m.beam([far,1.22,z],[near,y-.15,z],.048,bronze,6)
    for(let k=0;k<3;k++){
      const left=side*(1.24+k*.21),right=side*(3.49+k*.54),h=y+.04-k*.252
      const top=[right,h+.57-k*.08,front],bottom=[right-side*.42,h+.34-k*.08,front]
      m.quad([left,h,front],top,bottom,[left,h-.087,front],k===1?mint:amber,5)
    }
  }
  const outer=1.10,inner=1.035,steps=36
  const circle=(i,r,zz)=>[Math.sin(i*tau/steps)*r,y+Math.cos(i*tau/steps)*r,zz]
  for(let i=0;i<steps;i++){
    m.quad(circle(i,outer,z),circle(i+1,outer,z),circle(i+1,inner,z),circle(i,inner,z),bronze,6)
    m.quad(circle(i,outer,z),circle(i+1,outer,z),circle(i+1,outer,front),circle(i,outer,front),frame)
    if(i%3!==2)m.quad(circle(i,outer,front),circle(i+1,outer,front),
      circle(i+1,inner,front),circle(i,inner,front),mint,5)
  }
  starBadge(m,0,y,front,.795,.145,-1)
  for(let i=0;i<7;i++){
    const a=(i-3)*.26,base=outer+.075,tip=outer+(i%2?.40:.54)
    const p=(r,angle)=>[r*Math.sin(angle),y+r*Math.cos(angle),z]
    m.tri(p(base,a-.050),p(tip,a),p(base,a+.050),i%2?mint:amber,5)
  }
}

export function bumperFestival(m,w,d){
  const heads=posts({...origin,halfWidth:w,halfDepth:d})
  heads.forEach((p,i)=>mast(m,p,i))
  for(const end of [-1,1]){
    const south=end>0,index=south?2:0
    const left=heads[index],right=heads[index+1]
    festoon(m,left,right,south?.87:1.01,17,true,south?.34:-.64)
    // A second shallower strand of bulbs crosses behind the pennants.
    const secondary=x=>({x,y:(south?left.y:right.y)-.14,z:end*(d+.58)})
    festoon(m,secondary(left.x),secondary(right.x),.42,14,false,end*.11)
    for(const side of [-1,1]){
      const head=side<0?left:right
      const corner={x:side*(w+.16),y:3.96,z:end*(d+.23)}
      m.beam([corner.x,2.76,corner.z],[corner.x,corner.y+.08,corner.z],.048,frame)
      festoon(m,head,corner,.43,6,true,0)
      const sidelight=heads[side<0?4:5]
      festoon(m,corner,sidelight,.69,9,true,0)
    }
  }
  // The smaller entrance medallion is hung clear of the loading gate.
  const north=-d-.78
  m.beam([-.46,3.97,north],[0,3.39,north],.021,bronze)
  m.beam([.46,3.97,north],[0,3.39,north],.021,bronze)
  starBadge(m,0,3.13,north,.36,.07,1)
  showEnd(m,d)
}
