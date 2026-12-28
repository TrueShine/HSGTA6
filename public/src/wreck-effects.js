import {specs} from './actors.js'
import {clamp,pose,smooth,TAU} from './math.js'

// Three forked tongues share one cached mesh. Their curved spines and smoothly
// interpolated colours keep a hot centre visible between the separate tips.
export function flame(m,flash){
  const hot=flash?[0xff841e,0xffbd46,0xffe88c,0xffffdd]:[0xb72c10,0xf65413,0xff9a24,0xffda64]
  for(let k=0;k<3;k++){
    const angle=k*2.39996,bend=k===1?-.75:.62,reach=k===0?1:.57+.12*k
    const vertex=(i,j)=>{
      const t=j/5,a=i/7*TAU,swirl=angle+1.35*t+.31*Math.sin(t*7+k)
      const width=(k===0?.36:.24)*[.24,.98,.90,.56,.28,.012][j]
      const radial=.10+.26*k+.28*Math.sin(t*5+k)-.13*Math.sin(t*8.1)+bend*t*t
      return [Math.cos(swirl)*radial+Math.cos(a)*width,t*reach*2-.55,
        Math.sin(swirl)*radial+Math.sin(a)*width]
    }
    const colour=(i,j)=>{
      const ridge=Math.cos(i/7*TAU-angle+.62*j)
      const bright=clamp(2.8-1.75*Math.abs(j/5-.29)-j*.26+ridge*1.16,0,3)
      return hot[Math.round(bright)]
    }
    const face=(a,b,c,ca,cb,cc)=>{
      m.tri(a,b,c,ca,flash?3:5)
      // Mesh colours are packed per vertex, so gradients interpolate across faces.
      m.u[(m.count-2)*6+4]=cb;m.u[(m.count-1)*6+4]=cc
    }
    for(let j=0;j<5;j++)for(let i=0;i<7;i++){
      const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i+1,j+1),d=vertex(i,j+1)
      const ca=colour(i,j),cb=colour(i+1,j),cc=colour(i+1,j+1),cd=colour(i,j+1)
      face(a,c,b,ca,cc,cb);face(a,d,c,ca,cd,cc)
    }
  }
}
function smoke(m,dark){
  const shades=dark?[0x3a312f,0x514640,0x665c54,0x776e66]:[0x555257,0x626065,0x727073,0x807e80]
  // Each puff has overlapping curls and a scalloped outline. Small lobes
  // catch light independently as the plume rolls over on itself.
  for(let k=0;k<5;k++){
    const a=k*2.4,r=k===0?.65:.38+.065*(k%3)
    const x=k===0?0:Math.cos(a)*.57,z=k===0?0:Math.sin(a)*.57
    const y=k===0?.1:.21*Math.cos(k*1.83)
    const point=(i,j)=>{
      const v=j/5*Math.PI,u=i/8*TAU+a,ring=r*Math.sin(v)
      return [x+ring*Math.cos(u),y-r*Math.cos(v),z+ring*Math.sin(u)]
    }
    for(let j=0;j<5;j++)for(let i=0;i<8;i++){
      const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1)
      const col=shades[Math.floor(clamp(j*.64+(k%2)*.39,0,3))]
      if(j>0)m.tri(a,c,b,col)
      if(j<4)m.tri(a,d,c,col)
    }
  }
}
function sparks(m){
  for(let i=0;i<34;i++){
    const a=i*2.39996,r=.52+.48*Math.sin(i*1.76)**2,h=.20+.97*Math.cos(i*2.13)**2
    const pos=q=>[Math.cos(a)*r*q,h*q,Math.sin(a)*r*q]
    const tip=pos(1),tail=pos(.90-.06*Math.sin(i)**2),mid=pos(.973)
    const dx=.0039*Math.sin(a),dz=-.0039*Math.cos(a)
    const left=[mid[0]+dx,mid[1],mid[2]+dz],right=[mid[0]-dx,mid[1],mid[2]-dz]
    const top=[mid[0],mid[1]+.004,mid[2]],bottom=[mid[0],mid[1]-.004,mid[2]]
    const ring=[left,top,right,bottom]
    for(let j=0;j<4;j++){
      const b=ring[j],c=ring[(j+1)%4]
      m.tri(tail,c,b,i%3?0xff7623:0xffb333,3)
      m.tri(tip,b,c,0xffdc82,3)
    }
  }
}
function draw(actors,key,x,y,z,turn,width,height){
  const mesh=actors.geometry('wreck-'+key,m=>{
    if(key==='sparks')sparks(m)
    else if(key==='fire'||key==='flash')flame(m,key==='flash')
    else smoke(m,key==='smokeDark')
  })
  const m=pose(x,y,z,turn,0,0,width)
  m[5]=height
  actors.r.push(mesh,m,false)
}

export function drawWreck(actors,v,time){
  if((!v.smoking&&!v.wreck)||v.walking||v.fall?.mode==='sinking')return
  const spec=specs[v.type]||specs.sport,s=Math.sin(v.heading),c=Math.cos(v.heading)
  const front=spec.length*(v.type==='bus'?-.32:.32)
  const y=(v.y??actors.w.height(v.x,v.z)+(v.lift||0))+(spec.height??1.65)*.53
  const x=v.x+s*front,z=v.z-c*front,size=clamp(spec.width/1.9,.8,1.4)
  const detailed=actors.r.quality>0
  if(!v.wreck){
    const count=detailed?4:2
    for(let i=0;i<count;i++){
      const t=(time*.74+i/count)%1
      const drift=(v.speed||0)*.28*t
      const r=(.095+.26*t)*(1-smooth(.72,1,t))
      draw(actors,'smoke',x+t*.27-s*drift+.08*Math.sin(t*8),y+.13+1.35*t,
        z+c*drift-.12*t,t*2+i,r*size,r*(1.22+.18*t)*size)
    }
    return
  }
  const t=v.wreck.age
  if(t<0||t>=2.8)return
  if(t<.48){
    const radius=(.22+1.55*smooth(0,.075,t))*(1-smooth(.10,.48,t))*size
    draw(actors,'flash',x,y+.25+t*.9,z,v.heading+t*1.53,radius*1.12,radius*.96)
  }
  if(t<.94){
    const travel=.55+5.8*t
    draw(actors,'sparks',x,y+.13-3.5*t*t,z,v.heading,travel*size,
      (1-smooth(.65,.94,t))*(.45+4.8*t)*size)
  }
  const flameCount=detailed?5:3
  for(let i=0;i<flameCount;i++){
    const life=t-i*.055
    if(life<0||life>=1.43)continue
    const a=i*2.39996+v.heading+.45*life,spread=(.18+.91*smooth(0,.43,life))*size
    const r=size*(.20+1.01*smooth(0,.19,life))*(1-smooth(.25,1.43,life))
    draw(actors,'fire',x+Math.cos(a)*spread,y+.23+life*(1.5+.14*i),
      z+Math.sin(a)*spread,a+life*.88,r*(.85+.15*Math.cos(i)),r*(.86+.19*Math.sin(life*10+i)+life*.38))
  }
  const smokeCount=detailed?6:3
  for(let i=0;i<smokeCount;i++){
    const birth=.12+i*.085,life=t-birth
    if(life<=0)continue
    const a=i*2.39996+v.heading,spread=size*(.39+.34*life)
    const r=size*(.15+.95*smooth(0,.66,life))*(1-smooth(1.8,2.8,t))
    const rise=life*(1.95+.2*(i%3))
    draw(actors,'smokeDark',x+Math.cos(a)*spread+.39*life*life,y+.85+rise,
      z+Math.sin(a)*spread-.23*life,a+life*.72,r,r*(1.02+.16*Math.sin(i+life)))
  }
}
