import {storefront} from './storefronts.js'
import {westEntrance,HANYANG} from './hanyang.js'
import {buildNonghyup} from './nonghyup.js'
import {buildSsangchung} from './ssangchung.js'
import {frontageProfile,observedWall} from './shop-corners.js'
import {apartment} from './apartments.js'
import {civic} from './civic.js'
import {buildLandmark} from './landmarks.js'
import {pick, rng, clamp, inRing, ringsDistance} from './math.js'
import {tint} from './mesh.js'

const walls={
  shop:['#cfb496','#d9d7ca','#aba598','#b9816a','#cfd3c9','#ded8cc','#797d85','#c7a188'],
  house:['#d6c6af','#d1cbc0','#e6ded2','#c38d78','#ece6d4','#cba18b','#b48977'],
  shed:['#c5c8c6','#a9b2af','#bbc9d1','#e0d4c6'],
  civic:['#d5c9af','#d6d6c9','#dce1de','#c99677','#babbb6']
}
const accents=['#58748a','#ac7961','#6d8396','#a79d87','#aa7157','#4e6677','#839390']
const roofs=['#50746e','#455560','#96534b','#697772','#745852','#466b88','#667f6e']
const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
// Ear clipping preserves recessed facades and L-shaped apartment plans.
export function roof(mesh,loop,col) {
  const pts=loop.slice()
  while(pts.length>2) {
    let found=false
    for(let i=0;i<pts.length;i++){
      const a=pts[(i+pts.length-1)%pts.length],b=pts[i],c=pts[(i+1)%pts.length]
      const turn=cross(a,b,c)
      if(turn<-.0001)continue
      if(turn>.0001&&pts.some(p=>p!==a&&p!==b&&p!==c&&cross(a,b,p)>0&&cross(b,c,p)>0&&cross(c,a,p)>0))continue
      if(turn>.0001)mesh.tri(c,b,a,col)
      pts.splice(i,1)
      found=true;break
    }
    if(!found)break
  }
}

export function building(mesh,atlas,world,b,detail=true) {
  const sign=atlas.writer(mesh),random=rng(b.i*19687+4328)
  if(b.type==='shop'&&buildNonghyup(mesh,world,b,sign,detail))return
  if(b.type==='shop'&&buildSsangchung(mesh,world,b,sign,detail))return
  if(b.type==='apt'&&apartment(mesh,sign,world,b,detail)){
    if(detail&&b.complex===HANYANG&&b.number===105)westEntrance(mesh,sign,world)
    return
  }
  if(b.name&&civic(mesh,sign,world,b,detail))return
  if(b.name==='하니움문화스포츠센터'||b.name==='개미산전망대'){
    if(buildLandmark(mesh,sign,b.name,b.x,b.y,b.z))return
  }
  const profile=frontageProfile(b)
  const color=profile?.wall??pick(walls[b.type]||walls.house,random),top=b.y+b.height
  const roofCol=pick(roofs,random)
  const ring=b.ring,pts=[],faces=[]
  let best=-Infinity,front
  const shed=b.type==='shed',shop=b.type==='shop'
  const isCivic=b.type==='civic',pitch=!shop&&!isCivic&&ring.length===8&&random()>.32
  const trim=pick(accents,random),street=b.address?.split(' ')[0]
  for(let i=0;i<ring.length;i+=2){
    const j=(i+2)%ring.length
    const x0=ring[i],x1=ring[j],z0=ring[i+1],z1=ring[j+1]
    const w=Math.hypot(x1-x0,z1-z0)
    if(w<.08)continue
    const rx=(x0-x1)/w,rz=(z0-z1)/w,nx=-rz,nz=rx
    const x=(x0+x1)/2,z=(z0+z1)/2
    const face={x,z,rx,rz,nx,nz,w}
    faces.push(face)
    let score=Math.min(w,19)
    if(detail&&w>3.6&&(shop||isCivic)){
      const correct=street&&world.nearest(x,z,37,s=>s.kind>0&&s.name===street)
      const nearest=correct||world.nearest(x,z,30,s=>s.kind>0)
      if(correct)score+=24
      if(nearest)score+=(nearest.s.kind*5-nearest.d*.33)+((nearest.x-x)*nx+(nearest.z-z)*nz)/(nearest.d||1)*15
      if(profile&&nx<-.9&&w>=7)score+=60
    }
    if(score>best){best=score;front=face}
    const floor=Math.min(world.height(x0,z0),world.height(x1,z1),b.y)-1.6
    const a=[x1,top,z1],c=[x0,top,z0]
    pts.push(c)
    const windows=clamp(Math.round(w/(shed?5:2.95)),1,29)
    const mat=w<1.9||shed?14:(shop||isCivic?13:10)
    const rows=clamp(b.floors,1,30)
    if(!detail||!profile||!observedWall(mesh,sign,b,face,profile))
      mesh.quad([x1,b.y,z1],[x0,b.y,z0],c,a,color,mat,windows,rows)
    mesh.quad([x1,floor,z1],[x0,floor,z0],[x0,b.y+.012,z0],[x1,b.y+.012,z1],tint(color,.7))
    if(!detail||w<2.6)continue
    const fascia=tint(color,.82)
    mesh.obox(x,top-.16,z,w+.16,.35,.33,rx,rz,fascia)
    if(isCivic&&w>8) {
      for(let h=1;h<b.floors;h++)mesh.obox(x+nx*.06,b.y+h*b.height/rows,z+nz*.06,w,.33,.32,rx,rz,'#bac1c0')
    } else if(shed&&w>6) {
      mesh.obox(x+nx*.07,b.y+1.76,z+nz*.07,4.1,3.55,.22,rx,rz,'#757e80')
    }
  }
  if(!front)return
  if(pitch&&pts.length===4) {
    const shift=faces[0].w>faces[1].w?1:0
    const [a,b,c,d]=[0,1,2,3].map(i=>pts[(i+shift)%4])
    const p=[(a[0]+b[0])/2,top+1.31,(a[2]+b[2])/2],q=[(d[0]+c[0])/2,top+1.31,(d[2]+c[2])/2]
    mesh.quad(a,d,q,p,roofCol);mesh.quad(p,q,c,b,tint(roofCol,.97))
    mesh.tri(a,p,b,color);mesh.tri(c,q,d,color)
  }else roof(mesh,pts,roofCol)
  if(!detail)return
  const {x,z,nx,nz,rx,rz,w}=front
  if(shop&&w>2.6)storefront(mesh,sign,b,front,random,color,profile)
  if(isCivic&&w>4&&b.name){
    const mid=b.y+Math.min(5,b.height-.88),hw=Math.min(6,w*.45)
    const point=(u,v)=>[x+rx*u+nx*.43,mid+v,z+rz*u+nz*.43]
    mesh.obox(x+nx*.24,mid,z+nz*.24,hw*2+.2,1.58,.32,rx,rz,'#24476c')
    sign(point(-hw,-.71),point(hw,-.71),point(hw,.71),point(-hw,.71),b.name,'#24476c')
    const depth=Math.min(2.24,b.clearance-.12)
    mesh.obox(x+nx*depth/2,b.y+3.06,z+nz*depth/2,Math.min(8,w),.35,depth,rx,rz,'#536f85',6,true)
  }
  if(!pitch&&w>6&&random()>.53&&inRing(ring,b.x,b.z)&&ringsDistance(ring,b.x,b.z)>3.2) {
    const h=1.42
    mesh.obox(b.x,top+h/2,b.z,Math.min(w*.52,5.2),h,3.1,rx,rz,tint(color,.93))
    mesh.obox(b.x,top+h,b.z,Math.min(w*.52,5.2)+.22,.13,3.35,rx,rz,trim)
  }
}
