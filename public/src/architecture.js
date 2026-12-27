import {buildLandmark} from './landmarks.js'
import {pick, rng, clamp, inRing, ringsDistance} from './math.js'
import {tint} from './mesh.js'

const walls={
  apt:['#f0eee2','#e4e7df','#e7e4d7','#ece4dc','#eee8d9','#eae3d5'],
  shop:['#cfb496','#d9d7ca','#aba598','#b9816a','#cfd3c9','#ded8cc','#797d85','#c7a188'],
  house:['#d6c6af','#d1cbc0','#e6ded2','#c38d78','#ece6d4','#cba18b','#b48977'],
  shed:['#c5c8c6','#a9b2af','#bbc9d1','#e0d4c6'],
  civic:['#d5c9af','#d6d6c9','#dce1de','#c99677','#babbb6']
}
const accents=['#58748a','#ac7961','#6d8396','#a79d87','#aa7157','#4e6677','#839390']
const roofs=['#50746e','#455560','#96534b','#697772','#745852','#466b88','#667f6e']
const shops=[
  ['빛고을 약국','#f6f5e8','#ce342d'],['만연 떡집','#31755a'],['화순칼국수','#ad373a'],['조은 안경','#254e78'],
  ['온누리 문구','#f0c854','#22304c'],['산들 분식','#e64f39'],['우정 세탁','#176993'],['커피 정원','#194d3c'],
  ['남도 식당','#8d3b28'],['나래 꽃집','#c36d79'],['중앙 공인중개사','#275baa'],['24시 마트','#138f7a'],
  ['광덕 김밥','#ef9a37','#452d25'],['서울 내과','#e6f3f5','#1564a4'],['더봄 헤어','#373538'],['한빛 전자','#314c92'],
  ['바른 치과','#f4f8f6','#188a98'],['대성 철물','#285885'],['화순축산','#a72827'],['숯불갈비','#351f1d'],
  ['모아통신','#f7f5f3','#d0452c'],['행복 부동산','#e9b62c','#2d3741'],['동네서점','#4d5348'],['매일 베이커리','#33647d'],
  ['찻집 연두','#4d8250'],['산골 백반','#f4e3bd','#884028'],['봄날사진관','#384053'],['우리상회','#167b95'],
  ['세진 카센터','#3f4a52'],['오후 커피','#784937'],['화순 청과','#177048'],['다온 학원','#315da4']
]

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

function decorateShop(mesh,sign,b,face,rnd,body) {
  const {x,z,rx,rz,nx,nz,w}=face,y=b.y
  const depth=clamp((b.clearance-.16)/1.57,.12,1)
  const p=(u,h,v)=>[x+rx*u+nx*v*depth,y+h,z+rz*u+nz*v*depth]
  const block=(u,h,v,l,a,d,c,m=0)=>mesh.obox(...p(u,h,v),l,a,d*depth,rx,rz,c,m,true)
  const count=w>16?Math.min(4,Math.round(w/8)):1
  const span=w/count
  for(let i=0;i<count;i++) {
    const ux=-w/2+(i+.5)*span
    const [name,bg,fg]=pick(shops,rnd)
    const text=b.name&&!/^\d/.test(b.name)&&i===0?b.name:name
    const half=span*.48
    block(ux,1.35,.075,span*.98,2.7,.14,'#344750')
    mesh.quad(p(ux-half,.03,.16),p(ux+half,.03,.16),p(ux+half,2.75,.16),p(ux-half,2.75,.16),
      '#4f6369',12,Math.max(2,Math.round(span/1.55)),1)
    block(ux,2.95,.16,span-.08,.92,.45,bg)
    const sw=Math.min(half-.04,4.6)
    sign(p(ux-sw,2.54,.4),p(ux+sw,2.54,.4),p(ux+sw,3.36,.4),p(ux-sw,3.36,.4),text,bg,fg)
    block(ux-half+.04,1.32,.2,.16,2.55,.28,tint(body,.85))
    if(rnd()>.33) {
      const cover=pick(['#416658','#b34236','#e7ab4e','#27415b','#f1e2c7'],rnd)
      block(ux,2.41,.54,span-.16,.17,1.05,cover)
      block(ux,2.29,1.03,span-.12,.19,.12,tint(cover,.82))
      for(let k=-half+.2;k<half;k+=.76)block(ux+k,2.38,1.09,.17,.34,.035,'#f4ebd4')
    }
    if(b.floors>1&&rnd()>.29) {
      const [second,base,ink]=pick(shops,rnd)
      block(ux,4.1,.115,span-.16,1.07,.27,base)
      sign(p(ux-sw,3.59,.265),p(ux+sw,3.59,.265),p(ux+sw,4.61,.265),p(ux-sw,4.61,.265),second,base,ink)
    }
  }
  if(b.floors>1&&w>5) {
    const u=-w/2+.34,v=.84
    const [text,base,ink]=pick(shops,rnd)
    block(u,4.65,v,.24,1.7,1.37,base)
    for(const k of [-1,1]){
      const pos=(a,h)=>p(u+k*.13,h,v+a*k)
      sign(pos(-.66,4.05),pos(.66,4.05),pos(.66,5.25),pos(-.66,5.25),text.replaceAll(' ','').slice(-2),base,ink)
    }
  }
}

export function building(mesh,atlas,world,b,detail=true) {
  const sign=atlas.writer(mesh),random=rng(b.i*19687+4328)
  if(b.name==='하니움문화스포츠센터'||b.name==='개미산전망대'){
    if(buildLandmark(mesh,sign,b.name,b.x,b.y,b.z))return
  }
  const color=pick(walls[b.type]||walls.house,random),top=b.y+b.height
  const roofCol=pick(roofs,random)
  const ring=b.ring,pts=[],faces=[]
  let best=-Infinity,front
  const apt=b.type==='apt',shed=b.type==='shed',shop=b.type==='shop'
  const isCivic=b.type==='civic',pitch=!apt&&!shop&&!isCivic&&ring.length===8&&random()>.32
  const trim=pick(accents,random)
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
      const nearest=world.nearest(x,z,30,s=>s.kind>0)
      if(nearest)score+=(nearest.s.kind*5-nearest.d*.33)+((nearest.x-x)*nx+(nearest.z-z)*nz)/(nearest.d||1)*15
    }
    if(score>best){best=score;front=face}
    const floor=Math.min(world.height(x0,z0),world.height(x1,z1),b.y)-1.6
    const a=[x1,top,z1],c=[x0,top,z0]
    pts.push(c)
    const windows=clamp(Math.round(w/(apt?3.23:shed?5:2.95)),1,29)
    const mat=w<1.9||shed?14:(apt?(w>14?11:10):(shop||isCivic?13:10))
    const rows=clamp(b.floors,1,30)
    const wall=apt&&w<14?tint(color,.96):color
    mesh.quad([x1,b.y,z1],[x0,b.y,z0],c,a,wall,mat,windows,rows)
    mesh.quad([x1,floor,z1],[x0,floor,z0],[x0,b.y+.012,z0],[x1,b.y+.012,z1],tint(color,.7))
    if(!detail||w<2.6)continue
    const fascia=apt?trim:tint(color,.82)
    mesh.obox(x,top-.16,z,w+.16,.35,.33,rx,rz,fascia)
    if(apt&&w>12) {
      for(const sign of [-1,1]){
        const u=sign*(w/2-.69)
        mesh.obox(x+rx*u+nx*.16,b.y+b.height*.5,z+rz*u+nz*.16,.79,b.height,.46,rx,rz,trim)
      }
      for(let h=1;h<b.floors;h++) {
        mesh.obox(x+nx*.205,b.y+h*b.height/rows,z+nz*.205,w,.16,.47,rx,rz,tint(color,.91))
      }
    } else if(apt&&w>6&&b.floors>=5) {
      const a=Math.min(2.8,w*.44),h=top-Math.min(10,b.height*.3)
      const p=(u,v)=>[x+rx*u+nx*.265,h+v,z+rz*u+nz*.265]
      const n=b.name.match(/\d{3}/)?.[0]
      mesh.obox(x+nx*.09,h,z+nz*.09,2*a+.48,3.5,.25,rx,rz,color)
      if(n)sign(p(-a,-1.25),p(a,-1.25),p(a,1.25),p(-a,1.25),n,'#e9e4d6','#394953')
    } else if(isCivic&&w>8) {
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
  }else roof(mesh,pts,apt?'#a5b5af':roofCol)
  if(!detail)return
  const {x,z,nx,nz,rx,rz,w}=front
  if(shop&&w>3.8)decorateShop(mesh,sign,b,front,random,color)
  if(isCivic&&w>4&&b.name){
    const mid=b.y+Math.min(5,b.height-.88),hw=Math.min(6,w*.45)
    const point=(u,v)=>[x+rx*u+nx*.43,mid+v,z+rz*u+nz*.43]
    mesh.obox(x+nx*.24,mid,z+nz*.24,hw*2+.2,1.58,.32,rx,rz,'#24476c')
    sign(point(-hw,-.71),point(hw,-.71),point(hw,.71),point(-hw,.71),b.name,'#24476c')
    const depth=Math.min(2.24,b.clearance-.12)
    mesh.obox(x+nx*depth/2,b.y+3.06,z+nz*depth/2,Math.min(8,w),.35,depth,rx,rz,'#536f85',6,true)
  }
  if(!pitch&&w>6&&(apt||random()>.53)&&inRing(ring,b.x,b.z)&&ringsDistance(ring,b.x,b.z)>3.2) {
    const h=apt?2.65:1.42
    mesh.obox(b.x,top+h/2,b.z,Math.min(w*.52,5.2),h,3.1,rx,rz,tint(color,.93))
    mesh.obox(b.x,top+h,b.z,Math.min(w*.52,5.2)+.22,.13,3.35,rx,rz,trim)
    if(apt)mesh.box(b.x,top+h+1.65,b.z,.07,3.3,.07,'#878782')
  }
  if(shop&&w>6&&random()>.4&&b.clearance>.72){
    for(let k=1;k<=Math.min(3,b.floors-1);k++){
      const u=w*.4
      mesh.obox(x+u*rx+nx*.25,b.y+k*3.24+.29,z+u*rz+nz*.25,1.04,.71,.56,rx,rz,'#d3d2c7')
      mesh.obox(x+u*rx+nx*.54,b.y+k*3.24+.29,z+u*rz+nz*.54,.52,.49,.02,rx,rz,'#676f6e')
    }
  }
}
