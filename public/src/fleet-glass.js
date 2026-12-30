import {Mesh} from './mesh.js'

// The same reflective material is used for windows, lamp lenses, black roofs
// and mirrors on the distant meshes. Only these glazing tints belong to a cab.
const panes=new Set([
  0x23323e,0x243341,0x354958,0x314555,0x354852,0x536d77,0x414f55,0x58717e,0x3a4e58,
  0x334957,0x314859,0x162431,0x1c303e,0x30424e,0x2d404f,0x58737b,0x41535b,0x57717b,0x40545c,
  0x324b59,0x25383f,0x354d58,0x374750,0x52636c,0x2b3a4c,0x2f3c43,0x33444d,
  0x495b60,0x344449,0x45585d,0x314348,0x345463,0x283f49,0x304953,0x30404a,
  0x293a43,0x334752,0x354550,0x34444e
])
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const plane=(n,p,d=0)=>[...n,-dot(n,p)+d]
const box=(xmin,xmax,ymin,ymax,zmin,zmax)=>({
  xmin,xmax,ymin,ymax,zmin,zmax,
  planes:[[1,0,0,-xmin],[-1,0,0,xmax],[0,1,0,-ymin],[0,-1,0,ymax],[0,0,1,-zmin],[0,0,-1,zmax]]
})

// Cut the backing panel, chrome sheet and seal with the *existing* window
// shape. Adjacent triangles share a projection direction, leaving no diagonal
// seam. A shallow prism avoids cutting the opposite door, pillars or footwell.
function aperture(a,b,c){
  const face=cross(sub(b,a),sub(c,a))
  const area=Math.hypot(...face)
  if(area<.0000005)return
  const n=face.map(k=>k/area)
  const vertical=Math.abs(n[2])>.86,side=Math.abs(n[0])>.65
  const d=side?[Math.sign(n[0]),0,0]:vertical?[0,0,Math.sign(n[2])]:[0,Math.sign(n[1]),0]
  const distance=dot(n,d)
  if(distance<.17)return
  const lo=(i)=>Math.min(a[i],b[i],c[i])-.004-Math.max(0,d[i])*.18
  const hi=(i)=>Math.max(a[i],b[i],c[i])+.004-Math.min(0,d[i])*.18
  const edge=(p,q)=>{
    const dir=cross(d,sub(q,p))
    return plane(dir,p,.00003*Math.hypot(...dir))
  }
  return {xmin:lo(0),xmax:hi(0),ymin:lo(1),ymax:hi(1),zmin:lo(2),zmax:hi(2),
    planes:[edge(a,b),edge(b,c),edge(c,a),plane(n,a,.18*distance),plane(n.map(v=>-v),a,.002)]}
}

// Sutherland-Hodgman with the rejected polygons retained. Preserve a face
// unchanged when the final intersection is empty to avoid a tessellation
// cascade on curved or deeply inset glazing.
function subtract(poly,volume,result){
  const start=result.length
  let inside=poly
  for(const plane of volume.planes){
    const rest=[],next=[]
    let p=inside[inside.length-1],d=dot(plane,p)+plane[3]
    for(const q of inside){
      const e=dot(plane,q)+plane[3]
      if((d>=0)!==(e>=0)){
        const t=d/(d-e)
        const p0=p[0]+(q[0]-p[0])*t,p1=p[1]+(q[1]-p[1])*t,p2=p[2]+(q[2]-p[2])*t
        const mid=[p0,p1,p2]
        rest.push(mid);next.push(mid)
      }
      if(e<0)rest.push(q)
      else next.push(q)
      p=q;d=e
    }
    if(next.length<3){
      result.length=start;result.push(poly)
      return
    }
    if(rest.length>=3)result.push(rest)
    inside=next
  }
}
const pt=(f,i)=>[f[i],f[i+1],f[i+2]]
// Coordinates stay in the glass when a crash bends the supporting sheet
// metal. The rear flag separates heater traces from side and roof glass.
function filmCoordinates(glass,nose,tail,base,top){
  const {f,u}=glass,dy=1/Math.max(.01,top-base),dz=1/Math.max(.01,tail-nose)
  for(let i=0;i<glass.count*6;i+=18){
    const n=u[i+3],z=(f[i+2]+f[i+8]+f[i+14])/3
    const rear=(z-nose)*dz>.58&&Math.abs(n<<8>>24)>Math.max(28,Math.abs(n<<24>>24))
    for(let j=i;j<i+18;j+=6){
      const t=(f[j+2]-nose)*dz+(rear?2:0),h=Math.max(0,(f[j+1]-base)*dy)
      u[j+5]=Math.round(t*1024)|(Math.round(h*1024)<<16)
    }
  }
}
function triangle(m,a,b,c,word,col){
  const normal=cross(sub(b,a),sub(c,a))
  if(dot(normal,normal)<1e-15)return
  m.push(a,word,col,0,0);m.push(b,word,col,1,0);m.push(c,word,col,1,1)
}

// Leave the body builders, factory wheels and far LOD untouched. The split
// happens once per cached close-up shell, never as a per-frame mesh edit.
export function openWindows(mesh,type,spec){
  const {f,u,count}=mesh,glass=new Mesh(),cuts=[],skip=new Set()
  let nose=Infinity,tail=-Infinity,base=Infinity,top=0
  for(let i=0;i<count*6;i+=18){
    const mat=u[i+3]>>>24
    if(mat!==43&&(mat!==2||!panes.has(u[i+4])))continue
    const a=pt(f,i),b=pt(f,i+6),c=pt(f,i+12)
    const z=(a[2]+b[2]+c[2])/3
    if((type==='sf90'||type==='f40'||type==='aventador')&&z>1)continue // mid-engine covers
    skip.add(i)
    const cut=aperture(a,b,c)
    if(cut)cuts.push(cut)
    const word=(u[i+3]&0xffffff)|((mat===43?55:54)<<24)
    for(const v of [a,b,c]){
      nose=Math.min(nose,v[2]);tail=Math.max(tail,v[2])
      if(type!=='bus'||v[1]>1.1)base=Math.min(base,v[1])
      top=Math.max(top,v[1])
      glass.push(v,word,u[i+4],0,0)
    }
  }
  if(!glass.count)return glass
  filmCoordinates(glass,nose,tail,base,top)
  const cutout=new Mesh(Math.ceil(count*1.1))
  // Most exteriors are built with a continuous bonnet running between
  // the doors. Remove its hidden centre, keeping the visible belt line.
  const width=spec.width*(type==='bus'?.44:.33)
  const limit=type==='bus'?base+.47:Math.min(top-.205,base+.105)
  const deck=box(-width,width,Math.max(.36,base-.31),limit,nose+.153,tail-.145)
  cuts.unshift(deck)
  const startY=deck.ymin,endY=top+.026
  for(let i=0;i<count*6;i+=18){
    if(skip.has(i))continue
    const word=u[i+3],mat=word>>>24
    const ymin=Math.min(f[i+1],f[i+7],f[i+13]),ymax=Math.max(f[i+1],f[i+7],f[i+13])
    const zmin=Math.min(f[i+2],f[i+8],f[i+14]),zmax=Math.max(f[i+2],f[i+8],f[i+14])
    let polys
    if((mat===0||mat===1||mat===6)&&ymax>=startY&&ymin<endY&&zmax>=nose-.03&&zmin<=tail+.03){
      const xmin=Math.min(f[i],f[i+6],f[i+12]),xmax=Math.max(f[i],f[i+6],f[i+12])
      for(const cut of cuts){
        if(xmax<cut.xmin||xmin>cut.xmax||ymax<cut.ymin||ymin>cut.ymax||zmax<cut.zmin||zmin>cut.zmax)continue
        polys??=[[pt(f,i),pt(f,i+6),pt(f,i+12)]]
        const next=[]
        for(const poly of polys)subtract(poly,cut,next)
        polys=next
        if(!polys.length)break
      }
    }
    if(polys){
      for(const p of polys)for(let k=2;k<p.length;k++)triangle(cutout,p[0],p[k-1],p[k],word,u[i+4])
    }else{
      if(cutout.count*6+18>cutout.u.length)cutout.allocate(cutout.u.byteLength*2)
      cutout.u.set(u.subarray(i,i+18),cutout.count*6)
      cutout.count+=3
    }
  }
  mesh.f=cutout.f;mesh.u=cutout.u;mesh.count=cutout.count
  return glass
}
