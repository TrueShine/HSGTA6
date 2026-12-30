// Single-line dies for spaced automotive lettering. Coordinates are in
// sixths of cap height, and each pen lift starts another strip of metal.
const font = {
  A:['06 30 66','15 55'], B:['06 00 40 51 52 43 03','43 54 55 46 06'],
  C:['51 40 20 01 05 16 46 55'], D:['06 00 30 51 55 36 06'],
  E:['50 00 06 56','03 43'], F:['06 00 50','03 43'],
  G:['51 40 20 01 05 16 46 55 53 33'], I:['20 26'],
  K:['00 06','50 03 56'], L:['00 06 56'], M:['06 00 33 60 66'],
  N:['06 00 56 50'], O:['10 40 51 55 46 16 05 01 10'],
  P:['06 00 40 51 52 43 03'], Q:['10 40 51 55 46 16 05 01 10','34 66'],
  R:['06 00 40 51 52 43 03','32 56'], S:['50 10 01 02 13 43 54 55 46 06'],
  T:['00 60','30 36'], U:['00 05 16 46 55 50'], V:['00 36 60'],
  H:['00 06','03 53','50 56'], W:['00 16 33 56 60'],
  Y:['00 33 60','33 36'], 5:['50 10 03 43 54 55 46 06'],
  6:['50 20 01 05 16 46 55 54 43 13 04'], 9:['55 46 16','55 51 40 10 01 02 13 43 52'],
}

export function badgeFace(mesh, mount, side, finish) {
  const [cx,ct,w,h,...grid]=mount,columns=grid.length/3
  function point(x,y,lift) {
    const u=Math.max(0,Math.min(columns-1,(x/w+.5)*(columns-1))),v=Math.max(0,Math.min(2,y/h*2+1))
    const i=Math.min(columns-2,Math.floor(u)),j=Math.min(1,Math.floor(v)),a=u-i,b=v-j,k=columns*j+i
    const depth=(grid[k]*(1-a)+grid[k+1]*a)*(1-b)+(grid[k+columns]*(1-a)+grid[k+columns+1]*a)*b+lift+.0004
    if(side==='hood')return [cx-x,depth,ct+y]
    if(side==='front')return [cx-x,ct+y,-depth]
    return [cx+x,ct+y,depth]
  }
  // Four rails give each stamped strip a satin face and two polished bevels.
  function stroke(points,width,closed=false,lift=0) {
    const n=points.length
    const normal=(p,q)=>{const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1;return [-dy/l,dx/l]}
    const rails=points.map(([x,y],i)=>{
      const p=points[i],prev=points[(i+n-1)%n],next=points[(i+1)%n]
      const a=!closed&&i===0?normal(p,next):normal(prev,p)
      const b=!closed&&i===n-1?a:normal(p,next)
      const d=Math.max(.47,1+a[0]*b[0]+a[1]*b[1])
      const nx=(a[0]+b[0])/d*width*.5,ny=(a[1]+b[1])/d*width*.5
      return [-1,-.59,.59,1].map((scale,k)=>point(x+nx*scale,y+ny*scale,lift+(k===0||k===3?.0018:.0042)))
    })
    for(let i=0;i<(closed?n:n-1);i++){
      const a=rails[i],b=rails[(i+1)%n]
      for(let k=0;k<3;k++)mesh.quad(a[k],b[k],b[k+1],a[k+1],finish[k],6)
    }
    if(!closed){
      for(const i of [0,n-1]){
        const rail=rails[i],quad=i===0?rail:[...rail].reverse()
        mesh.quad(quad[0],quad[1],quad[2],quad[3],finish[0],6)
      }
    }
  }
  return {w,h,point,stroke}
}

export const ellipse=(rx,ry,n)=>Array.from({length:n},(_,i)=>[rx*Math.cos(i*2*Math.PI/n),ry*Math.sin(i*2*Math.PI/n)])
export function lettering(f,name) {
  const chars=[...name], advance=c=>c===' '?2.6:c==='I'?2.5:6.2
  const gap=2.2,total=chars.reduce((n,c)=>n+advance(c)+gap,0)-gap
  let pen=-total*.5
  for(const c of chars){
    for(const line of font[c]||[]){
      const points=line.split(' ').map(pair=>{
        const x=Number(pair[0])-(c==='I'?1.1:0),y=Number(pair[1])
        return [(pen+x+.13*(6-y))*f.w/(total+2),(3-y)*f.h/7.2]
      })
      const a=points[0],b=points.at(-1),closed=a[0]===b[0]&&a[1]===b[1]
      f.stroke(closed?points.slice(0,-1):points,Math.min(.0044,f.h*.135),closed)
    }
    pen+=advance(c)+gap
  }
}

export function badgeMetal(paint) {
  const rgb=typeof paint==='number'?paint:parseInt(String(paint).replace('#',''),16)
  const light=((rgb>>16)*.26+(rgb>>8&255)*.57+(rgb&255)*.17)>145
  return light?[0x4c555a,0x96a0a4,0xd2d7d9]:[0x727d82,0xbac3c6,0xe1e5e5]
}
