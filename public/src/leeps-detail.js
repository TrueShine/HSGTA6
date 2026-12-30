// Ground-level details of the west court, kept within the pedestrian side of the gate.
import {plantTree,shrub,vergePatch} from './foliage.js'

const alloy='#526164',sand='#c2b8a8',dark='#3c454a',brass='#bf9868'

export function lobbyFixtures(f,u,world){
  const {panel,mesh,p}=f
  // A shallow folded-metal canopy, its warm underside and the granite returns.
  const corner=(x,y,z)=>p(u+x,y,z)
  const cross=(a,b,y,back,front,c,mat=0)=>mesh.quad(corner(a,y,back),corner(b,y,back),
    corner(b,y,front),corner(a,y,front),c,mat)
  cross(-2.35,2.35,4.20,.92,1.47,'#a6a098')
  cross(-2.35,2.35,4.05,.92,1.47,'#615d56')
  panel(u-2.35,u+2.35,4.05,4.20,1.47,alloy)
  for(const side of [-1,1]){
    const x=side*2.35
    mesh.quad(corner(x,4.05,.92),corner(x,4.20,.92),corner(x,4.20,1.47),corner(x,4.05,1.47),alloy)
    cross(side*1.29-.29,side*1.29+.29,4.043,1.18,1.29,'#fff0d1',3)
    panel(u+side*.65-.56,u+side*.65+.56,1.29,1.38,1.175,'#b5c7c3',6)
    panel(u+side*.09-.018,u+side*.09+.018,1.02,1.33,1.181,'#e0d5be',6)
  }
  // Individual mailbox slots next to the glass door and its entry reader.
  panel(u+1.57,u+2.02,.93,1.78,1.335,dark)
  for(let row=0;row<3;row++)for(let col=0;col<2;col++){
    const x=u+1.60+col*.215,y=1.00+row*.246
    panel(x,x+.178,y,y+.197,1.345,'#aaa89e',6)
    panel(x+.023,x+.151,y+.135,y+.153,1.354,'#515b5b')
  }
  panel(u-1.76,u-1.57,1.18,1.48,1.338,alloy)
  panel(u-1.735,u-1.60,1.32,1.43,1.346,'#b0dbd0',3)
  // Terrain here rises independently of the tower plinth. Surface inlays
  // follow the survey on all four corners of the threshold apron.
  const at=(x,v,h)=>{
    const q=corner(x,0,v)
    q[1]=world.height(q[0],q[2])+h
    return q
  }
  const pave=(a,b,near,far,h,col)=>mesh.quad(at(a,near,h),at(b,near,h),at(b,far,h),at(a,far,h),col)
  pave(-2.34,2.34,1.06,2.96,.051,'#87867d')
  for(let i=0;i<4;i++)for(let j=0;j<2;j++)
    pave(-2.28+i*1.14,-1.16+i*1.14,1.13+j*.86,1.96+j*.86,.061,(i+j)%3?'#c6beb2':'#b8b2a9')
  pave(-.62,.62,1.26,1.82,.07,'#bd9b5c')
  for(let i=0;i<6;i++)pave(-.54+i*.2,-.48+i*.2,1.31,1.77,.078,'#d3b475')
}

export function boothDetails(m,sign,w,b){
  const y=w.height(b.x,b.z)
  // For each wall, positive u runs left-to-right for someone facing the booth.
  const walls=[
    {x:b.x,z:b.z+b.d/2,rx:1,rz:0,nx:0,nz:1}, // back
    {x:b.x-b.w/2,z:b.z,rx:0,rz:1,nx:-1,nz:0}, // street
    {x:b.x+b.w/2,z:b.z,rx:0,rz:-1,nx:1,nz:0}, // court
    {x:b.x,z:b.z-b.d/2,rx:-1,rz:0,nx:0,nz:-1}
  ]
  for(const [i,f] of walls.entries()){
    const half=(i===0||i===3?b.w:b.d)*.5
    const p=(u,h,v)=>[f.x+f.rx*u+f.nx*v,y+h,f.z+f.rz*u+f.nz*v]
    const face=(a,c,h,k,v,color,mat=0)=>m.quad(p(a,h,v),p(c,h,v),p(c,k,v),p(a,k,v),color,mat)
    const plaque=(a,c,h,k,v,text,bg,fg)=>sign(p(a,h,v),p(c,h,v),p(c,k,v),p(a,k,v),text,bg,fg,true)
    face(-half,half,.04,.31,.012,'#766f68')
    face(-half,half,2.60,2.82,.038,'#706a63')
    face(-half,half,2.80,2.84,.047,brass,6)
    if(i===0||i===2){
      const a=i===0?-1.72:-1.37,end=i===0?.52:.19
      face(a,end,.90,2.21,.046,alloy)
      face(a+.07,end-.07,.97,2.14,.052,'#557078',2)
      const divider=a+(end-a)*.62
      face(divider-.034,divider+.034,.91,2.18,.069,alloy)
      for(let j=0;j<4;j++)face(a+.09,divider-.05,1.87+j*.058,1.90+j*.058,.075,'#b6b1a3')
      face(a-.06,end+.06,.86,.94,.09,sand)
      if(i===0){
        // Back service door with a narrow vision pane and kick plate.
        face(.80,1.83,.14,2.29,.038,alloy)
        face(.88,1.75,.18,2.20,.057,'#82918d')
        face(.99,1.63,1.28,2.02,.067,'#546970',2)
        face(.91,1.71,.22,.43,.067,'#919a96',6)
        face(1.51,1.68,.99,1.036,.083,'#d2c7b1',6)
      }
    }
    if(i===1||i===3){
      const center=i===1?.04:.44
      plaque(center-.79,center+.79,2.31,2.59,.054,'경비실','#5c605b','#fff1d7')
      face(-half+.14,-half+.24,.36,2.56,.027,'#959087')
    }
    if(i===1){
      // The existing street-side window now reads as sliding sash glazing.
      face(-.85,.39,1.01,1.075,.081,sand)
      face(-.24,-.193,1.13,2.095,.079,alloy)
      face(-.83,.37,1.78,1.825,.083,alloy)
      face(.73,1.27,1.06,1.49,.043,'#746e60')
      face(.77,1.23,1.10,1.45,.054,'#d3bfa0')
      face(.80,.98,1.16,1.39,.061,'#edece3')
      face(1.015,1.19,1.19,1.37,.061,'#b3cdca')
    }
    face(half-.57,half-.19,2.36,2.52,.062,alloy)
    face(half-.53,half-.23,2.38,2.47,.070,'#ffe2ac',5)
  }
  // The folded standing-seam coping catches the sky without expanding the booth.
  m.box(b.x,y+2.94,b.z,b.w+.09,.07,b.d+.09,'#666a68',6)
  for(const x of [-1.50,-.72,.08,.88,1.66])
    m.box(b.x+x,y+2.981,b.z,.027,.024,b.d-.05,'#89877f',6)
}

export function westGarden(m,w){
  // The carriageway runs along z=720.44. All planting is behind the booth
  // and the east pedestrian courtyard so the rail trail and church stay open.
  function stoneBed(x,z,width,depth){
    const at=(dx,dz,h)=>[x+dx,w.height(x+dx,z+dz)+h,z+dz]
    const ring=[[-width/2+.40,-depth/2],[width/2-.40,-depth/2],[width/2,-depth/2+.36],
      [width/2,depth/2-.36],[width/2-.4,depth/2],[-width/2+.4,depth/2],[-width/2,depth/2-.36],[-width/2,-depth/2+.36]]
    const inner=ring.map(([a,b])=>[a*(1-.26/width),b*(1-.26/depth)])
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length,[a,b]=ring[i],[c,d]=ring[j],[e,f]=inner[i],[g,h]=inner[j]
      m.quad(at(a,b,-.025),at(c,d,-.025),at(c,d,.17),at(a,b,.17),'#99958b')
      m.quad(at(a,b,.17),at(c,d,.17),at(g,h,.17),at(e,f,.17),'#d0c9b8')
      m.tri(at(e,f,.139),at(g,h,.139),at(0,0,.14),i%2?'#645c46':'#6b634b')
    }
  }
  stoneBed(-167.9,729.2,4.0,1.9)
  plantTree(m,-168.85,w.height(-168.85,729)+.14,729,2.85,1420,true,'ginkgo')
  for(const [x,z,seed] of [[-167.7,729.26,14],[-167.05,729.15,25],[-166.62,729.2,36]]){
    shrub(m,x,w.height(x,z)+.14,z,.48,seed,false)
  }
  stoneBed(-152.1,735.8,5.2,2.4)
  plantTree(m,-152.7,w.height(-152.7,735.8)+.14,735.8,3.65,834,true,'zelkova')
  for(const x of [-154.0,-150.85,-150.3])shrub(m,x,w.height(x,735.96)+.14,735.96,.55,Math.round(-x*14),false)
  // Small seasonal clusters along the exposed soil around the ornamental trees.
  const soil={height:(x,z)=>w.height(x,z)+.146}
  for(const [x,z,i] of [[-168.1,729.35,57],[-167.4,728.95,31],[-153.6,735.35,68],[-151.55,735.4,54]])
    vergePatch(m,soil,x,z,i,'flower')
}

// A flush pedestrian branch leaves the mapped west drive beside the booth
// and follows the open court to the north vestibule of tower 104.
export function courtWalk(m,w){
  const bends=[[-161.34,723.15],[-161.34,727.50],[-161.12,728.84],[-160.56,730.13],
    [-157.72,733.55],[-157.01,734.91],[-156.76,736.18],[-156.76,742.13]]
  const rows=[]
  for(let i=1;i<bends.length;i++){
    const [ax,az]=bends[i-1],[bx,bz]=bends[i],dx=bx-ax,dz=bz-az
    const count=Math.ceil(Math.hypot(dx,dz)/.68)
    for(let j=0;j<count;j++)rows.push([ax+dx*j/count,az+dz*j/count])
  }
  rows.push(bends[bends.length-1])
  const sections=rows.map(([x,z],i)=>{
    const prev=rows[Math.max(0,i-1)],next=rows[Math.min(rows.length-1,i+1)]
    const dx=next[0]-prev[0],dz=next[1]-prev[1],length=Math.hypot(dx,dz)
    return (u,h)=>{
      const a=x+u*dz/length,b=z-u*dx/length
      return [a,w.height(a,b)+h,b]
    }
  })
  for(let j=1;j<sections.length;j++){
    const a=sections[j-1],b=sections[j]
    const strip=(lo,hi,h,c)=>m.quad(a(lo,h),a(hi,h),b(hi,h),b(lo,h),c)
    strip(-.82,.82,.040,'#afaca2')
    const seam=j%2?.21:-.21
    strip(-.75,seam-.012,.047,j%3?'#c3bbae':'#bbb4aa')
    strip(seam+.012,.75,.047,j%4?'#bfb9ae':'#c6c1b4')
    const cut=(u,k)=>{
      const p=a(u,.054),q=b(u,.054)
      return p.map((v,i)=>v+(q[i]-v)*k)
    }
    m.quad(cut(-.75,0),cut(.75,0),cut(.75,.028),cut(-.75,.028),'#a6a297')
  }
}
