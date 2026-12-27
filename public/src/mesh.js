// Interleaved XYZ, signed normal, material id, sRGB tint and UV. No runtime asset loader.
const colors = new Map()
function rgb(c) {
  if (typeof c === 'number') return c
  let value=colors.get(c)
  if (value === undefined) {
    value=parseInt(c.slice(1),16)
    colors.set(c,value)
  }
  return value
}

export function tint(color,k) {
  const v=rgb(color)
  return (Math.min(255,(v>>16)*k)<<16) | (Math.min(255,(v>>8&255)*k)<<8) | Math.min(255,(v&255)*k)|0
}

function normal(a,b,c) {
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
  const s=127/(Math.sqrt(x*x+y*y+z*z)||1)
  return (Math.round(x*s)&255) | (Math.round(y*s)&255)<<8 | (Math.round(z*s)&255)<<16
}

export class Mesh {
  constructor(size=256) {
    this.count=0
    this.allocate(size*24)
  }
  allocate(n) {
    const prev=this.u
    const buf=new ArrayBuffer(n)
    this.f=new Float32Array(buf)
    this.u=new Uint32Array(buf)
    if(prev) this.u.set(prev)
  }
  get data() { return new Uint8Array(this.u.buffer,0,this.count*24) }
  push(p,n,color,u,v) {
    if(this.count*6>=this.f.length) this.allocate(this.u.byteLength*2)
    const i=this.count++*6, f=this.f
    f[i]=p[0];f[i+1]=p[1];f[i+2]=p[2];this.u[i+3]=n;this.u[i+4]=color;f[i+5]=0
    // Store signed UVs as normalized fixed point (tile or facade coordinates).
    this.u[i+5]=(Math.round(u*1024)&65535) | Math.round(v*1024)<<16
  }
  tri(a,b,c,color,mat=0) {
    const n=normal(a,b,c)|(mat<<24),col=rgb(color)
    this.push(a,n,col,0,0);this.push(b,n,col,1,0);this.push(c,n,col,1,1)
  }
  quad(a,b,c,d,color,mat=0,u=1,v=1,u0=0,v0=0) {
    const n=normal(a,b,c)|(mat<<24),col=rgb(color)
    this.push(a,n,col,u0,v0);this.push(b,n,col,u,v0);this.push(c,n,col,u,v)
    this.push(a,n,col,u0,v0);this.push(c,n,col,u,v);this.push(d,n,col,u0,v)
  }
  box(x,y,z,w,h,d,color,mat=0) {
    const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2
    const a=[x0,y0,z0],b=[x1,y0,z0],c=[x1,y0,z1],e=[x0,y0,z1]
    const A=[x0,y1,z0],B=[x1,y1,z0],C=[x1,y1,z1],E=[x0,y1,z1]
    this.quad(e,c,C,E,color,mat);this.quad(b,a,A,B,color,mat)
    this.quad(c,b,B,C,color,mat);this.quad(a,e,E,A,color,mat)
    this.quad(E,C,B,A,color,mat);this.quad(a,b,c,e,color,mat)
  }
  // Axis-aligned in a local frame. (rx,rz) is the right vector, (−rz,rx) points back.
  obox(x,y,z,w,h,d,rx,rz,color,mat=0,bottom=false) {
    const a=rx*w*.5,b=rz*w*.5,c=-rz*d*.5,e=rx*d*.5
    const p=[x-a+c,y-h/2,z-b+e],q=[x+a+c,y-h/2,z+b+e]
    const r=[x+a-c,y-h/2,z+b-e],s=[x-a-c,y-h/2,z-b-e]
    const P=[p[0],y+h/2,p[2]],Q=[q[0],y+h/2,q[2]],R=[r[0],y+h/2,r[2]],S=[s[0],y+h/2,s[2]]
    this.quad(p,q,Q,P,color,mat);this.quad(q,r,R,Q,color,mat)
    this.quad(r,s,S,R,color,mat);this.quad(s,p,P,S,color,mat)
    this.quad(P,Q,R,S,color,mat)
    if(bottom)this.quad(s,r,q,p,color,mat)
  }
  beam(a,b,r,color,mat=0) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],d=Math.hypot(dx,dz)
    if (d<.0001) { this.box(a[0],(a[1]+b[1])/2,a[2],r*2,Math.abs(dy),r*2,color,mat); return }
    const l=Math.hypot(d,dy),u=[-dz*r/d,0,dx*r/d],v=[-dy*dx*r/l/d,d*r/l,-dy*dz*r/l/d]
    const pts=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>[p[0]+s*u[0]+t*v[0],p[1]+s*u[1]+t*v[1],p[2]+s*u[2]+t*v[2]])
    const c=pts(a),e=pts(b)
    for(let i=0;i<4;i++)this.quad(c[i],e[i],e[(i+1)%4],c[(i+1)%4],color,mat)
  }
}
