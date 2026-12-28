// Right-handed, metres. X east, Y up, Z south. Heading is clockwise from north.
export const TAU = Math.PI * 2
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
export const len = (x, z) => Math.sqrt(x*x + z*z)
export const distance = (a,b) => len(a.x - b.x, a.z - b.z)
export const lerpAngle = (a, b, t) => a + wrap(b - a) * t
export const damp = (a,b,k,dt) => mix(a,b,1 - Math.exp(-dt*k))

export function rng(seed) {
  let s = seed | 0
  return function () {
    s = Math.imul(1664525, s) + 1013904223 | 0
    return (s >>> 0) / 4294967296
  }
}
export const pick = (arr,rnd) => arr[Math.floor(rnd()*arr.length)]

export function inRing(ring, x, z) {
  let inside = false
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const a = ring[i+1], b = ring[j+1]
    if ((a > z) !== (b > z) && x < (ring[j] - ring[i]) * (z-a)/(b-a) + ring[i]) inside = !inside
  }
  return inside
}

export function closestSegment(x,z,ax,az,bx,bz) {
  const dx = bx-ax, dz = bz-az
  const t = clamp(((x-ax)*dx+(z-az)*dz) / (dx*dx+dz*dz || 1), 0, 1)
  const px = ax+dx*t, pz = az+dz*t
  return {x:px, z:pz, t, d:len(x-px,z-pz)}
}

export function ringsDistance(ring,x,z) {
  let best = Infinity
  for (let i=0,j=ring.length-2; i<ring.length; j=i, i+=2) {
    const dx=ring[j]-ring[i], dz=ring[j+1]-ring[i+1]
    const t=clamp(((x-ring[i])*dx+(z-ring[i+1])*dz)/(dx*dx+dz*dz||1),0,1)
    const a=ring[i]+dx*t-x,b=ring[i+1]+dz*t-z
    best=Math.min(best,a*a+b*b)
  }
  return Math.sqrt(best)
}

export function polyBounds(ring) {
  let x0=Infinity, z0=Infinity, x1=-Infinity, z1=-Infinity
  for(let i=0;i<ring.length;i+=2) {
    x0=Math.min(x0,ring[i]); x1=Math.max(x1,ring[i])
    z0=Math.min(z0,ring[i+1]); z1=Math.max(z1,ring[i+1])
  }
  return {x0,z0,x1,z1,x:(x0+x1)*.5,z:(z0+z1)*.5}
}

export const ID = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])
export function multiply(a,b,out=new Float32Array(16)) {
  for (let i=0;i<16;i+=4) {
    const x=b[i],y=b[i+1],z=b[i+2],w=b[i+3]
    out[i]=a[0]*x+a[4]*y+a[8]*z+a[12]*w
    out[i+1]=a[1]*x+a[5]*y+a[9]*z+a[13]*w
    out[i+2]=a[2]*x+a[6]*y+a[10]*z+a[14]*w
    out[i+3]=a[3]*x+a[7]*y+a[11]*z+a[15]*w
  }
  return out
}

export function pose(x,y,z,heading=0,pitch=0,roll=0,scale=1) {
  const c=Math.cos(heading),s=Math.sin(heading),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const cr=Math.cos(roll),sr=Math.sin(roll), t=scale
  return new Float32Array([
    (c*cr-s*sp*sr)*t,cp*sr*t,(s*cr+c*sp*sr)*t,0,
    (-c*sr-s*sp*cr)*t,cp*cr*t,(-s*sr+c*sp*cr)*t,0,
    -s*cp*t,-sp*t,c*cp*t,0,
    x,y,z,1
  ])
}

export function projection(fov,aspect,near,far) {
  const f=1/Math.tan(fov/2)
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(near+far)/(near-far),-1, 0,0,2*near*far/(near-far),0])
}

export function ortho(radius,near,far) {
  return new Float32Array([1/radius,0,0,0, 0,1/radius,0,0, 0,0,2/(near-far),0, 0,0,(far+near)/(near-far),1])
}

export function unit(x,y,z) {
  const k=1/(Math.hypot(x,y,z)||1)
  return [x*k,y*k,z*k]
}
export function look(eye,center,up=null) {
  const [x,y,z]=eye, [fx,fy,fz]=unit(x-center[0],y-center[1],z-center[2])
  const [rx,ry,rz]=up?unit(up[1]*fz-up[2]*fy,up[2]*fx-up[0]*fz,up[0]*fy-up[1]*fx):unit(fz,0,-fx)
  const ux=fy*rz-fz*ry, uy=fz*rx-fx*rz, uz=fx*ry-fy*rx
  return new Float32Array([rx,ux,fx,0, ry,uy,fy,0, rz,uz,fz,0,
    -rx*x-ry*y-rz*z, -ux*x-uy*y-uz*z, -fx*x-fy*y-fz*z,1])
}
export function screenPoint(m,x,y,z) {
  const w=m[3]*x+m[7]*y+m[11]*z+m[15]
  return {x:(m[0]*x+m[4]*y+m[8]*z+m[12])/w, y:(m[1]*x+m[5]*y+m[9]*z+m[13])/w, w}
}
