// Interpolate reflection normals within a curved panel. Keep creases, seals,
// lamp housings and edges between different materials sharp. Weight by the
// corner angle so subdividing a thin strip does not change the highlight.
const cutoff={1:.72,2:.84,6:.91,19:.74,43:.81,54:.89,55:.81,57:.74}
export function finishNormals(mesh,stored){
  const {u,f,count}=mesh
  if(stored?.length===count){
    for(let i=0;i<count;i++)u[i*6+3]=stored[i]
    return stored
  }
  const points=new Map(),result=new Uint32Array(count)
  for(let i=0;i<count;i++){
    const a=i*6,packed=result[i]=u[a+3],mat=packed>>>24
    if(!cutoff[mat])continue
    const b=a+(i%3===2?-12:6),c=a+(i%3===0?12:-6)
    const x=f[a],y=f[a+1],z=f[a+2]
    const ux=f[b]-x,uy=f[b+1]-y,uz=f[b+2]-z,vx=f[c]-x,vy=f[c+1]-y,vz=f[c+2]-z
    const angle=Math.atan2(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx),ux*vx+uy*vy+uz*vz)
    if(!angle)continue
    const key=mat+':'+Math.round(x*10000)+','+Math.round(y*10000)+','+Math.round(z*10000)
    let group=points.get(key)
    if(!group)points.set(key,group=[])
    group.push({i,angle,x:packed<<24>>24,y:packed<<16>>24,z:packed<<8>>24})
  }
  for(const group of points.values()){
    if(group.length<2)continue
    for(const a of group){
      const mat=result[a.i]>>>24
      let x=0,y=0,z=0
      for(const b of group){
        const dot=a.x*b.x+a.y*b.y+a.z*b.z
        if(Math.abs(dot)<cutoff[mat]*127*127)continue
        const w=dot<0?-b.angle:b.angle
        x+=w*b.x;y+=w*b.y;z+=w*b.z
      }
      const k=127/Math.hypot(x,y,z)
      if(!Number.isFinite(k))continue
      u[a.i*6+3]=result[a.i]=(mat<<24)|(Math.round(x*k)&255)|((Math.round(y*k)&255)<<8)|((Math.round(z*k)&255)<<16)
    }
  }
  return result
}
