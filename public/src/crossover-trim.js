// Positive winding in the local face plane can point inward on a mirrored or sloping panel.
function outward(point){
  const a=point(0,0,0),u=point(.001,0,0).map((v,i)=>v-a[i]),v=point(0,.001,0).map((n,i)=>n-a[i])
  const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  const depth=point(0,0,.001)
  return normal.reduce((sum,n,i)=>sum+n*(depth[i]-a[i]),0)>0?1:-1
}

// Local points follow the curved bodywork. Positive depth always faces out of the car.
export function projector(m,point,rx,ry,depth){
  const rings=[[1,0],[.82,.002],[.59,-.003],[.44,.003]]
  const sectors=10,winding=outward(point)
  const at=(i,r,d)=>point(rx*r*Math.cos(i*2*Math.PI/sectors),ry*r*Math.sin(i*2*Math.PI/sectors),depth+d)
  const colors=['#343c43','#9eaeb7','#536f82']
  for(let i=0;i<sectors;i++){
    const j=(i+1)*winding,ii=i*winding
    for(let k=1;k<rings.length;k++){
      const [outer,od]=rings[k-1],[inner,id]=rings[k]
      m.quad(at(ii,outer,od),at(j,outer,od),at(j,inner,id),at(ii,inner,id),colors[k-1],k===2?6:2)
    }
    m.tri(at(ii,.44,.003),at(j,.44,.003),point(0,0,depth+.008),i<5?'#bcdaeb':'#799cb7',5)
  }
}

// An original faceted enamel insert and separate cast metal wings, built on the nose or gate.
export function enamelBadge(m,point,width,height,winged){
  const rim=winged?.39:1,winding=outward(point)
  const p=(x,y,d)=>point(x*width,y*height,d)
  for(let i=0;i<12;i++){
    const a=winding*i*Math.PI/6,b=winding*(i+1)*Math.PI/6
    const at=(angle,r,d)=>p(rim*r*Math.cos(angle),r*Math.sin(angle),d)
    m.quad(at(a,1,0),at(b,1,0),at(b,.78,.003),at(a,.78,.003),'#b4c1c7',6)
    m.tri(at(a,.78,.003),at(b,.78,.003),p(0,0,.004),winged?'#28323a':(i%6<3?'#387da6':'#c7d1d3'),1)
  }
  if(winged)for(const s of [-1,1])for(let k=0;k<3;k++){
    const y=.43-k*.3,w=.99-k*.10
    const corners=[p(s*.37,y,.001),p(s*w,y+.20,.001),p(s*(w-.07),y-.015,.003),p(s*.38,y-.17,.003)]
    if(s===winding)corners.reverse()
    m.quad(...corners,'#aebbc1',6)
  }
}

// A stamped fold has a shaded face and a narrow highlight along its raised edge.
export function hoodFold(m,path,width,shadow,light){
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    const offset=(p,dx,dy)=>[p[0]+dx,p[1]+dy,p[2]]
    m.quad(offset(a,-width,.001),offset(b,-width,.001),offset(b,0,.008),offset(a,0,.008),shadow,1)
    m.quad(offset(a,0,.008),offset(b,0,.008),offset(b,width,.001),offset(a,width,.001),light,1)
  }
}
