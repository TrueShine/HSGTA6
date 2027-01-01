import {marketPaved} from './parking.js'
import {jetfield,jetGrade,jetLanes,jetGateRoad} from './jetfield.js'
import {Mesh} from './mesh.js'

// Use the same verge allowance for vehicle physics and individual tyre contacts.
export function offPavement(w,p,near=w.streetAt(p,15)){
  return !marketPaved(p.x,p.z)&&!(near&&near.d<=near.s.width/2+.68)&&!w.isPracticePavement?.(p.x,p.z,p.lift)
}

// Signed rise/run in the vehicle's forward direction. A centred eight-metre
// chord averages the individual 4 m terrain faces through crests and junctions.
export function longitudinalGrade(w,x,z,heading,lift=0){
  if(!w.height)return 0
  const reach=4,dx=Math.sin(heading)*reach,dz=-Math.cos(heading)*reach
  function support(a,b){
    const rise=w.viaducts?.surface(a,b,lift,heading)??0
    // At a bridge edge a probe can extend beyond the deck. Extend the last
    // supported altitude instead of sampling the lower road or river bed.
    if(lift>1.65&&!rise)return w.height(x,z)+lift
    return w.height(a,b)+rise
  }
  return (support(x+dx,z+dz)-support(x-dx,z-dz))/(2*reach)
}

const STEP=4, SIDE=12, FAR=STEP*SIDE, AREA=SIDE*SIDE, VERGE=16
const key=(i,j)=>i*32768+j
const WEIGHT=AREA, GROUND=2*AREA, BUFFER=3*AREA

// Adjacent road segments can give a shared vertex different crossfalls.
// Relax their combined heights over 8 metres, including across tile edges.
// The two height buffers alternate so every vertex reads the same pass.
function smoothBeds(e,beds){
  for(const tile of beds.values())for(let p=0;p<AREA;p++){
    tile[p]=tile[GROUND+p]+tile[p]/Math.max(1,tile[WEIGHT+p])
    tile[WEIGHT+p]=.8*Math.min(1,tile[WEIGHT+p])
  }
  for(const read of [0,BUFFER]){
    const write=BUFFER-read
    for(const [k,tile] of beds){
      const i=Math.round(k/32768),j=k-i*32768
      const west=beds.get(k-32768),east=beds.get(k+32768),north=beds.get(k-1),south=beds.get(k+1)
      for(let z=0;z<SIDE;z++)for(let x=0;x<SIDE;x++){
        const p=z*SIDE+x,h=tile[read+p],weight=tile[WEIGHT+p]
        if(!weight){tile[write+p]=h;continue}
        const a=x?tile[read+p-1]:west?west[read+p+SIDE-1]:e.at(i*FAR-STEP,j*FAR+z*STEP)
        const b=x<SIDE-1?tile[read+p+1]:east?east[read+p-SIDE+1]:e.at((i+1)*FAR,j*FAR+z*STEP)
        const c=z?tile[read+p-SIDE]:north?north[read+p+AREA-SIDE]:e.at(i*FAR+x*STEP,j*FAR-STEP)
        const d=z<SIDE-1?tile[read+p+SIDE]:south?south[read+p-AREA+SIDE]:e.at(i*FAR+x*STEP,(j+1)*FAR)
        tile[write+p]=h+weight*((a+b+c+d)*.25-h)
      }
    }
  }
  for(const [k,tile] of beds){
    const offsets=new Float32Array(AREA)
    for(let p=0;p<AREA;p++)offsets[p]=tile[p]-tile[GROUND+p]
    if(offsets.some(v=>v!==0))beds.set(k,offsets)
    else beds.delete(k)
  }
}

// The DEM includes the hillside on both sides of a road cut. Keep the grade
// along the mapped centreline, allow a little crossfall, then blend the verge
// back into the hillside. Accumulate shared samples at bends and junctions.
export function gradeRoads(e,segments){
  const beds=new Map()
  for(const s of segments){
    if(!s.kind||s.bridge||s.tunnel)continue
    // Blend divided carriageways across their median.
    const half=s.width*.5+(s.one?5:2),pad=half+VERGE
    const x0=Math.ceil((s.x0-pad)/STEP)*STEP,z0=Math.ceil((s.z0-pad)/STEP)*STEP
    for(let z=z0;z<=s.z1+pad;z+=STEP)for(let x=x0;x<=s.x1+pad;x+=STEP){
      const along=(x-s.ax)*s.dx+(z-s.az)*s.dz,side=(z-s.az)*s.dx-(x-s.ax)*s.dz
      const edge=Math.max(0,Math.abs(side)-half),end=Math.max(0,-along,along-s.d)
      const q=(edge*edge+end*end)/(VERGE*VERGE)
      if(q>=1)continue
      const i=Math.floor(x/FAR),j=Math.floor(z/FAR),k=key(i,j)
      let bed=beds.get(k)
      if(!bed){
        bed=new Float32Array(4*AREA);beds.set(k,bed)
        for(let row=0;row<SIDE;row++)for(let col=0;col<SIDE;col++)
          bed[GROUND+row*SIDE+col]=e.at(i*FAR+col*STEP,j*FAR+row*STEP)
      }
      const p=((z-j*FAR)*SIDE+x-i*FAR)/STEP,w=(1-q)**3
      const diff=e.at(x+s.dz*side,z-s.dx*side)-bed[GROUND+p]
      const delta=Math.sign(diff)*Math.max(0,Math.abs(diff)-Math.abs(side)*.025)
      bed[p]+=delta*w
      bed[WEIGHT+p]+=w
    }
  }
  smoothBeds(e,beds)
  if(segments.some(s=>s.index===jetGateRoad))gradeJetfield(e,beds)
  return beds
}

// A short, level ridge-top strip. Bake the cut and fill into the existing
// 4 m terrain lattice once, so the wheels, parked aircraft and terrain agree.
function gradeJetfield(e,beds){
  const [gx,gz]=jetLanes[0].points[0],level=e.at(gx,gz)
  for(let z=jetfield.z-280;z<=jetfield.z+280;z+=STEP){
    for(let x=jetfield.x-300;x<=jetfield.x+300;x+=STEP){
      const w=jetGrade(x,z)
      if(!w)continue
      const i=Math.floor(x/FAR),j=Math.floor(z/FAR),k=key(i,j)
      let bed=beds.get(k)
      if(!bed){bed=new Float32Array(AREA);beds.set(k,bed)}
      const p=((z-j*FAR)*SIDE+x-i*FAR)/STEP
      bed[p]+=w*(level-e.at(x,z)-bed[p])
    }
  }
}

function vertexHeight(e,x,z){
  const i=Math.floor(x/FAR),j=Math.floor(z/FAR),bed=e.beds?.get(key(i,j))
  return e.at(x,z)+(bed?bed[((z-j*FAR)*SIDE+x-i*FAR)/STEP]:0)
}

// Follow the same level during walking, vehicle exits and collision recovery.
export function placePedestrian(w,p){
  p.lift=w.viaducts?.surface(p.x,p.z,p.lift??0,p.heading)||0
  p.y=w.walkHeight?.(p.x,p.z,p.lift)??w.height(p.x,p.z)+p.lift
  return p
}

// The near mesh always runs its diagonal from the north-west to the south-east.
// Sample the very same face for physics, including on tiles west or north of zero.
export function terrainHeight(elevation,x,z){
  const x0=Math.floor(x/STEP)*STEP,z0=Math.floor(z/STEP)*STEP
  const u=(x-x0)/STEP,v=(z-z0)/STEP
  const a=vertexHeight(elevation,x0,z0)
  if(!u&&!v)return a
  const c=vertexHeight(elevation,x0+STEP,z0+STEP)
  return u>v?a*(1-u)+vertexHeight(elevation,x0+STEP,z0)*(u-v)+c*v:
    a*(1-v)+vertexHeight(elevation,x0,z0+STEP)*(v-u)+c*u
}

function patch(mesh,a,b,c,d){
  mesh.tri(a,d,c,0xffffff,20)
  mesh.tri(a,c,b,0xffffff,20)
}

export function terrainTile(elevation,x0,z0,size){
  const steps=size/STEP,mesh=new Mesh(steps*steps*6)
  let previous
  for(let j=0;j<=steps;j++){
    const row=[]
    for(let i=0;i<=steps;i++){
      const x=x0+i*STEP,z=z0+j*STEP
      row.push([x,vertexHeight(elevation,x,z),z])
      if(i&&j)patch(mesh,previous[i-1],previous[i],row[i],row[i-1])
    }
    previous=row
  }
  return mesh
}

// Include the changes of slope of the bilinear DEM inside each far cell.
function gridCuts(origin,steps,start,spacing,count){
  const cuts=Array.from({length:steps},(_,i)=>[origin+i*FAR,origin+(i+1)*FAR])
  for(let i=0;i<count;i++){
    const p=start+Math.min(i,count-1.001)*spacing
    cuts[Math.floor((p-origin)/FAR)]?.push(p)
  }
  return cuts
}

function coarseHeight(a,b,d,twist,u,v){
  const diagonal=twist>0?Math.max(0,u+v-1):Math.min(u,v)
  return a+(b-a)*u+(d-a)*v+twist*diagonal
}

export function backgroundTerrain({bounds:b,elevation:e}){
  const steps=Math.ceil(Math.max(b.x1-b.x0,b.z1-b.z0)/FAR)+3,span=steps*FAR
  const x0=Math.floor((b.x-span/2)/FAR)*FAR,z0=Math.floor((b.z-span/2)/FAR)*FAR
  const xs=gridCuts(x0,steps,e.x0,e.dx,e.w),zs=gridCuts(z0,steps,e.z0,e.dz,e.h)
  const n=steps+1,heights=new Float32Array(n*n),drop=new Float32Array(n*n)
  const flip=new Uint8Array(n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)heights[j*n+i]=e.at(x0+i*FAR,z0+j*FAR)
  // A fixed offset lets coarse triangles cut across valleys. Use the lower
  // diagonal so each patch is convex. Its largest excess over a bilinear DEM
  // rectangle occurs at a corner. Lower shared vertices by the worst incident
  // patch's excess. Aligned 4 m faces then stay above it over their whole area.
  for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
    const k=j*n+i,a=heights[k],b=heights[k+1],c=heights[k+n+1],d=heights[k+n]
    const twist=a+c-b-d
    flip[k]=twist>0?1:0
    let gap=0
    for(const z of zs[j])for(const x of xs[i]){
      const u=(x-x0-i*FAR)/FAR,v=(z-z0-j*FAR)/FAR
      gap=Math.max(gap,coarseHeight(a,b,d,twist,u,v)-e.at(x,z))
    }
    // A road may have cut below the DEM. Include all lowered near vertices;
    // shared edge vertices also constrain the neighbouring far triangle.
    const bed=e.beds?.get(key(x0/FAR+i,z0/FAR+j))
    if(bed)for(let p=0;p<AREA;p++){
      if(bed[p]>=0)continue
      const u=p%SIDE/SIDE,v=Math.floor(p/SIDE)/SIDE
      const y=e.at(x0+(i+u)*FAR,z0+(j+v)*FAR)+bed[p]
      gap=Math.max(gap,coarseHeight(a,b,d,twist,u,v)-y)
    }
    for(const p of [k,k+1,k+n,k+n+1])drop[p]=Math.max(drop[p],gap)
  }
  const mesh=new Mesh(steps*steps*6)
  const vertex=(i,j)=>[x0+i*FAR,heights[j*n+i]-Math.max(2,drop[j*n+i]+.2),z0+j*FAR]
  for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
    const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i+1,j+1),d=vertex(i,j+1)
    if(flip[j*n+i])patch(mesh,d,a,b,c)
    else patch(mesh,a,b,c,d)
  }
  return {mesh,x0,z0,span}
}
