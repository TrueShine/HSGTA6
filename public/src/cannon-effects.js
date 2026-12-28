import {clamp,pose,smooth,TAU} from './math.js'
import {drawSplash} from './splash.js'
import {flame} from './wreck-effects.js'

// The length of each ring is measured along the visual effect's forward axis.
function rings(mesh,sections,count){
  const point=([z,r],i)=>[Math.cos(i*TAU/count)*r,Math.sin(i*TAU/count)*r,-z]
  for(let j=1;j<sections.length;j++){
    const a=sections[j-1],b=sections[j],[,,colour,material]=b
    for(let i=0;i<count;i++)mesh.quad(point(a,i),point(b,i),point(b,i+1),point(a,i+1),colour,material)
  }
}
function muzzle(mesh){
  rings(mesh,[[0,.075],[.28,.27,0xfffada,3],[.62,.21,0xffce54,3],[1.62,.003,0xff8c37,3]],10)
  for(let i=0;i<7;i++){
    const a=i*TAU/7,d=.45+.21*Math.sin(i*2.31)**2
    const point=(r,z,offset=0)=>[r*Math.cos(a+offset),r*Math.sin(a+offset),-z]
    const l=point(.16,.26,-.54),r=point(.16,.26,.54),base=point(.13,.07)
    const tip=point(d,.86+.2*Math.sin(i))
    mesh.tri(base,r,tip,0xff9733,3);mesh.tri(l,base,tip,0xffae42,3);mesh.tri(r,l,tip,0xffda70,3)
  }
}
function tracer(mesh){
  rings(mesh,[[-2.4,.003],[-.39,.082,0xffac38,3],[-.24,.112,0xffe58a,3],
    [-.20,.11,0xffffd1,3],[-.18,.10,0x986a32,6],[.068,.102,0x827052,6],[.23,.004,0xc2a571,6]],8)
}
function puff(mesh){
  for(let k=0;k<4;k++){
    const r=k===0?.60:.41,a=k*2.4,offset=k===0?0:.47
    const point=(i,j)=>{
      const h=j*Math.PI/4,az=i*TAU/7+a,ring=r*Math.sin(h)
      return [offset*Math.cos(a)+ring*Math.cos(az),r*(1-Math.cos(h))+.13*Math.sin(a),
        offset*Math.sin(a)+ring*Math.sin(az)]
    }
    for(let j=0;j<4;j++)for(let i=0;i<7;i++){
      const l=point(i,j),r=point(i+1,j),s=point(i+1,j+1),t=point(i,j+1)
      const colour=[0x756f65,0x928980,0xafa89b,0xc1b9a8][j]
      if(j>0)mesh.tri(l,s,r,colour)
      if(j<3)mesh.tri(l,t,s,colour)
    }
  }
}
function debris(mesh){
  for(let i=0;i<23;i++){
    const a=i*2.4,h=.35+.7*Math.cos(i*1.4)**2,d=.42+.56*Math.sin(i*2.13)**2
    const p=t=>[d*Math.cos(a)*t,h*t,d*Math.sin(a)*t]
    mesh.beam(p(.79),p(1),i%3===0?.018:.010,i%3===0?0x805c42:0xffcc73,i%3===0?0:3)
  }
}
const meshes={muzzle,tracer,puff,debris,burst:m=>flame(m,true)}
function put(actors,key,point,heading,pitch,width,height=width,length=width){
  const matrix=pose(point[0],point[1],point[2],heading,pitch)
  for(let i=0;i<3;i++){matrix[i]*=width;matrix[i+4]*=height;matrix[i+8]*=length}
  actors.r.push(actors.geometry('cannon-'+key,meshes[key]),matrix,false)
}

export function drawCannon(actors,shot){
  const {age,hitAge,origin,direction,position}=shot
  const [x,y,z]=origin,[dx,dy,dz]=direction,heading=Math.atan2(dx,-dz),pitch=Math.asin(clamp(dy,-1,1))
  if(age<.13){
    const flare=(1-smooth(.023,.13,age))*(.6+.4*smooth(0,.017,age))
    put(actors,'muzzle',origin,heading,pitch,1.4*flare,1.4*flare,1.64*flare)
  }
  if(age<.82){
    const distance=.35+2.7*age,radius=(.24+.86*age)*(1-smooth(.40,.82,age))
    put(actors,'puff',[x+dx*distance+.18*age,y+dy*distance+.62*age,z+dz*distance],heading,0,radius,radius*.79)
  }
  if(hitAge==null){
    const travel=Math.hypot(position[0]-x,position[1]-y,position[2]-z)
    put(actors,'tracer',position,heading,pitch,1,1,clamp(travel/2.4,.02,1))
    return
  }
  const t=hitAge,[ix,iy,iz]=position
  if(t<0||t>=1.45)return
  if(shot.water){
    drawSplash(actors,{heading,fall:{mode:'sinking',time:t*1.65,waterX:ix,waterY:iy,waterZ:iz}})
    return
  }
  if(t<.42){
    const flare=(.63+smooth(0,.055,t))*(1-smooth(.11,.42,t))
    put(actors,'burst',[ix,iy+.45+1.6*t,iz],heading+t*3.2,0,flare*1.65,flare*1.3)
  }
  if(t<.66){
    const spread=.3+4.6*t
    put(actors,'debris',[ix,iy+.14-1.6*t*t,iz],heading,0,spread,spread*(1-smooth(.42,.66,t)))
  }
  const spread=.24+1.6*smooth(0,.55,t),size=spread*(1-smooth(.62,1.45,t))
  for(let i=0;i<(actors.r.quality>0?3:1);i++){
    const a=heading+i*2.4
    put(actors,'puff',[ix+Math.cos(a)*spread*.72,iy+.11+(i%2?.74:.36)*t,iz+Math.sin(a)*spread*.72],
      a+t*.48,0,size,size*(.66+.22*i))
  }
}
