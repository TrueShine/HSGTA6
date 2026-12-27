// Each asphalt quad is split along AC, exactly as in Mesh.quad. Within the
// overlap of two triangles the difference in height is linear. Matching it at
// all polygon corners also matches the surface between them, even on a long
// slip road where the far edge is many spans away from the junction.
const edges=[[0,1],[1,2],[2,3],[3,0],[0,2]]

function overlap(A,B,match){
  // A corner of one face can sit entirely inside the other road.
  function inside(p,a,b,c){
    const dx=p.x-a.x,dz=p.z-a.z,bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z
    const det=bx*cz-bz*cx
    if(Math.abs(det)<1e-7)return false
    const u=(dx*cz-dz*cx)/det,t=(bx*dz-bz*dx)/det
    if(u<-.000001||t<-.000001||u+t>1.000001)return false
    match(p,a,b,c,1,u+t-1,-u,-t)
    return true
  }
  for(const [points,other] of [[A,B],[B,A]]){
    const [a,b,c,d]=other
    for(const p of points)if(!other.includes(p)&&!inside(p,a,b,c))inside(p,a,c,d)
  }
  // The remaining corners are intersections between the edges of the faces.
  for(const [i,j] of edges)for(const [k,l] of edges){
    const a=A[i],b=A[j],c=B[k],d=B[l]
    const ax=b.x-a.x,az=b.z-a.z,bx=d.x-c.x,bz=d.z-c.z,dx=c.x-a.x,dz=c.z-a.z
    const det=ax*bz-az*bx
    if(Math.abs(det)<1e-6)continue
    const u=(dx*bz-dz*bx)/det,t=(dx*az-dz*ax)/det
    if(u>0&&u<1&&t>0&&t<1)match(a,b,c,d,1-u,u,t-1,-t)
  }
}

function easeJoints(vertices,joins){
  // Ease each adjustment into the next few sections along the same kerb.
  // Short spans at successive bends need more smoothing than long straights.
  const curves=[]
  for(const p of vertices.values())for(const a of p.before)for(const b of p.after){
    const dx=a.x-p.x,dz=a.z-p.z,ex=b.x-p.x,ez=b.z-p.z
    const left=Math.hypot(dx,dz),right=Math.hypot(ex,ez)
    if(dx*ex+dz*ez>=-.62*left*right)continue
    curves.push({a,p,b,t:left/(left+right),w:Math.min(1,p.weight*4)*Math.min(1,7/(left*right))})
  }
  for(let step=1;step<6;step++)for(const {a,p,b} of curves){
    if(!p.depth&&(a.depth<=step||b.depth<=step))p.depth=step+1
  }
  const near=[...vertices.values()].filter(p=>p.depth),bends=curves.filter(({p})=>p.depth)
  // Project the heights onto the shared planes once at map load. Gradually
  // release the original grade at the joint, keeping remote sections fixed.
  for(let i=0;i<64;i++){
    const ease=Math.min(1,(64-i)/32)**3
    for(const p of near)p.y+=.025*ease*(p.initial-p.y)
    for(const {a,p,b,t,w} of bends)p.y+=w*.75*(p.depth===1?ease:1)*(a.y+(b.y-a.y)*t-p.y)
    for(const {a,b,c,d,fa,fb,fc,fd,scale} of joins){
      const error=(a.y*fa+b.y*fb+c.y*fc+d.y*fd)*scale
      a.y-=fa*error*a.weight;b.y-=fb*error*b.weight
      c.y-=fc*error*c.weight;d.y-=fd*error*d.weight
    }
  }
}

// A wide, straight edge at the foot of a ramp can float above a rounded
// shoulder. Let the ground take over across the whole width before it ends.
function section(world,s,end,left,right){
  const x=s[end+'x'],z=s[end+'z'],r=s['w'+end],n=s['n'+end]
  const y=(left.y+right.y)/2,tilt=(right.y-left.y)/(2*r)
  const lift=Math.max(0,y-world.height(x,z))
  let gap=0
  if(lift<.32)for(let i=-12;i<=12;i++){
    const u=r*i/12
    gap=Math.max(gap,y+tilt*u-world.height(x+n[0]*u,z+n[1]*u)-lift)
  }
  s['y'+end]=y-gap*(1-lift/.32)
  s['t'+end]=tilt
  s['h'+end]=Math.max(0,s['y'+end]-world.height(x,z))
}

export function fitDeckJoints(v,point){
  const vertices=new Map(),corners=new Map(),joins=[]
  function vertex(s,t,side){
    const [x,y,z]=point(s,t,side*s.half)
    const key=Math.round(x*1000)+','+Math.round(z*1000)
    let p=vertices.get(key)
    if(!p||Math.abs(p.y-y)>1.4){
      // Keep abutments fixed and move narrow approaches more than arterials.
      const weight=Math.min(1,(t?s.hb:s.ha)*3)*(4/s.s.width)**2
      p={x,y,z,initial:y,weight,before:[],after:[]}
      vertices.set(key,p)
    }
    return p
  }
  for(const s of v.spans){
    const a=vertex(s,0,-1),b=vertex(s,0,1),c=vertex(s,1,1),d=vertex(s,1,-1)
    a.after.push(d);d.before.push(a);b.after.push(c);c.before.push(b)
    corners.set(s,[a,b,c,d])
  }
  function match(a,b,c,d,fa,fb,fc,fd){
    // A grade-separated crossing must keep its two independent decks.
    if(Math.abs(a.y*fa+b.y*fb+c.y*fc+d.y*fd)>1.4)return
    const weight=a.weight*fa*fa+b.weight*fb*fb+c.weight*fc*fc+d.weight*fd*fd
    a.depth=b.depth=c.depth=d.depth=1
    joins.push({a,b,c,d,fa,fb,fc,fd,scale:.77/(.014+weight)})
  }
  for(const spans of v.cells.values())for(let i=0;i<spans.length;i++){
    const a=spans[i]
    if(!corners.has(a))continue
    for(let j=i+1;j<spans.length;j++){
      const b=spans[j]
      if(!corners.has(b)||a.s===b.s)continue
      if(a.s.index===b.s.index&&Math.abs(a.dx*b.dx+a.dz*b.dz)>.65)continue
      const dx=(a.ax+a.bx-b.ax-b.bx)/2,dz=(a.az+a.bz-b.az-b.bz)/2
      const r=(a.d+b.d)/2+Math.max(a.wa,a.wb)+Math.max(b.wa,b.wb)+.6
      if(dx*dx+dz*dz<r*r)overlap(corners.get(a),corners.get(b),match)
    }
  }
  easeJoints(vertices,joins)
  for(const [s,[a,b,c,d]] of corners){
    section(v.world,s,'a',a,b)
    section(v.world,s,'b',d,c)
  }
}
