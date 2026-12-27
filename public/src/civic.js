import {nanum} from './nanum.js'

// Local facade coordinates are metres, with +u pointing right as seen from outside.
const mix=(a,b,t)=>a+(b-a)*t
const glass=['#65818a','#748c91','#637b86','#809496','#71868c']

function faces(building){
  const r=building.ring,collection=[]
  for(let i=0;i<r.length;i+=2){
    const j=(i+2)%r.length,dx=r[i]-r[j],dz=r[i+1]-r[j+1],w=Math.hypot(dx,dz)
    if(w<.02)continue
    const x=(r[i]+r[j])/2,z=(r[i+1]+r[j+1])/2,rx=dx/w,rz=dz/w,nx=-rz,nz=rx
    collection.push({x,z,w,rx,rz,nx,nz,point:(u,h,out=0)=>[x+rx*u+nx*out,building.y+h,z+rz*u+nz*out]})
  }
  return collection
}
function frontFace(list,nx,nz){
  return list.reduce((best,f)=>{
    const score=f=>(nx*f.nx+nz*f.nz)*Math.sqrt(f.w)
    return score(f)>score(best)?f:best
  })
}
function panel(g,f,u0,u1,lo,hi,out,color,mat=0){
  g.quad(f.point(u0,lo,out),f.point(u1,lo,out),f.point(u1,hi,out),f.point(u0,hi,out),color,mat)
}
function slab(g,f,u,y,out,w,h,depth,color,mat=0){
  g.obox(...f.point(u,y,out),w,h,depth,f.rx,f.rz,color,mat,true)
}
function title(sign,f,u,y,w,h,out,text,bg,fg){
  sign(f.point(u-w/2,y,out),f.point(u+w/2,y,out),
    f.point(u+w/2,y+h,out),f.point(u-w/2,y+h,out),text,bg,fg)
}
function windows(g,f,u0,u1,y0,y1,bays,style={}){
  const {flush=.035,frame='#a9b0ac',sill='#c2c5bf',gap=.22,mullions=true}=style
  const bay=(u1-u0)/bays
  for(let i=0;i<bays;i++){
    const left=u0+i*bay+Math.min(gap,bay*.17),right=u0+(i+1)*bay-Math.min(gap,bay*.17)
    if(right-left<.16)continue
    panel(g,f,left,right,y0,y1,flush,frame)
    panel(g,f,left+.09,right-.09,y0+.09,y1-.08,flush+.025,glass[i%glass.length],2)
    if(mullions){
      const mid=(left+right)/2
      panel(g,f,mid-.035,mid+.035,y0+.065,y1-.065,flush+.042,frame)
      panel(g,f,left+.05,right-.05,y0+(y1-y0)*.68,y0+(y1-y0)*.68+.055,flush+.045,frame)
    }
    panel(g,f,left-.035,right+.035,y0-.075,y0+.035,flush+.05,sill)
  }
}
function doors(g,f,u,w,h,out=0){
  const gap=.09,count=w>5.5?4:2
  panel(g,f,u-w/2-.13,u+w/2+.13,.03,h+.13,out+.038,'#c1c7bd')
  for(let i=0;i<count;i++){
    const l=u-w/2+i*w/count+gap/2,r=u-w/2+(i+1)*w/count-gap/2
    panel(g,f,l,r,.08,h,out+.058,'#465d63',2)
    panel(g,f,l,r,.67,.73,out+.080,'#aeb4ab',6)
    const hand=i%2?l+.15:r-.15
    panel(g,f,hand-.026,hand+.026,.89,1.46,out+.085,'#c5c8c0',6)
  }
}

// Sweep the actual outline in vertical strips. Even-odd intersections preserve
// recessed wings and the narrow market alley while also permitting pitched roofs.
function cover(g,b,f,elevation,color,divisions=[]){
  const p=[]
  for(let i=0;i<b.ring.length;i+=2){
    const dx=b.ring[i]-f.x,dz=b.ring[i+1]-f.z
    p.push([dx*f.rx+dz*f.rz,dx*f.nx+dz*f.nz])
  }
  const lo=Math.min(...p.map(q=>q[0])),hi=Math.max(...p.map(q=>q[0]))
  const cuts=[...new Set([...p.map(q=>q[0]),...divisions.filter(x=>x>lo&&x<hi)])].sort((a,b)=>a-b)
  for(let k=1;k<cuts.length;k++){
    const a=cuts[k-1],c=cuts[k],mid=(a+c)/2,crossing=[]
    if(c-a<.001)continue
    for(let i=0;i<p.length;i++){
      const e=p[i],j=p[(i+1)%p.length]
      if((e[0]<mid)===(j[0]<mid))continue
      const v=u=>mix(e[1],j[1],(u-e[0])/(j[0]-e[0]))
      crossing.push({mid:v(mid),left:v(a),right:v(c)})
    }
    crossing.sort((a,b)=>a.mid-b.mid)
    for(let i=1;i<crossing.length;i+=2){
      const s=crossing[i-1],t=crossing[i],P=(u,v)=>f.point(u,elevation(u,v),v)
      const A=P(a,s.left),B=P(a,t.left),C=P(c,t.right),D=P(c,s.right)
      const col=typeof color==='string'?color:color(mid,(s.mid+t.mid)/2)
      if(t.left-s.left>.001)g.tri(A,B,C,col)
      if(t.right-s.right>.001)g.tri(A,C,D,col)
    }
  }
}
function walls(g,world,b,fs,h,color,base){
  for(const f of fs){
    const a=f.point(-f.w/2,0),c=f.point(f.w/2,0)
    const depth=Math.min(-.65,world.height(a[0],a[2])-b.y-.6,world.height(c[0],c[2])-b.y-.6)
    panel(g,f,-f.w/2,f.w/2,depth,.38,0,base)
    panel(g,f,-f.w/2,f.w/2,.38,h,0,color)
  }
}
function stripe(g,fs,y,h,color,out=.035){
  for(const f of fs)panel(g,f,-f.w/2,f.w/2,y,y+h,out,color)
}
function crown(g,fs,h,col){
  for(const f of fs)slab(g,f,0,h-.09,0,f.w,.18,.20,col)
}
function kiosk(g,f,u,h,word,sign,bg,fg){
  slab(g,f,u,h*.45,.18,.21,h*.90,.21,'#79847e',6)
  slab(g,f,u,h,.20,2.50,.66,.21,bg)
  title(sign,f,u,h-.25,2.32,.51,.315,word,bg,fg)
}

function ginkgo(g,x,y,z,variant){
  const bark='#857c63',leaves=['#819047','#9a9a4c','#8d984b','#a6a252','#7d8a45']
  g.beam([x,y,z],[x+.12,y+6.55,z-.10],.28,bark)
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3+variant*.30,r=i===5?0:1.85,dx=Math.cos(angle)*r,dz=Math.sin(angle)*r
    const cx=x+dx,cz=z+dz,cy=y+(i===5?8.2:6.65+(i%2)*.55)
    g.beam([x,y+3.2+i*.18,z],[cx,cy-.18,cz],.11,bark)
    const points=(frac,height)=>Array.from({length:7},(_,j)=>{
      const t=j*Math.PI*2/7+angle*.23
      return [cx+Math.cos(t)*frac,cy+height,cz+Math.sin(t)*frac]
    })
    const low=points(1.7,-1.60),rim=points(2.16,-.12),top=points(1.25,1.42)
    for(let j=0;j<7;j++){
      const n=(j+1)%7,col=leaves[(i+j+variant)%leaves.length]
      g.quad(low[n],low[j],rim[j],rim[n],col,15)
      g.quad(rim[n],rim[j],top[j],top[n],col,15)
      g.tri([cx,cy+2.20,cz],top[n],top[j],col,15)
    }
  }
}
function county(g,sign,world,b,fs,detail){
  const f=frontFace(fs,-.29,.96),h=11.85
  walls(g,world,b,fs,h,'#d3c7bc','#a79d90')
  cover(g,b,f,()=>h,'#91a293')
  for(const side of fs){
    if(side.w<3.4)continue
    const n=Math.max(1,Math.round(side.w/3.9))
    for(let floor=0;floor<3;floor++){
      const y=.75+floor*3.60
      windows(g,side,-side.w/2+.25,side.w/2-.25,y,y+2.05,n,{gap:.24,mullions:detail,frame:'#d5d6cf'})
    }
  }
  for(const y of [3.33,6.93,10.53]){
    stripe(g,fs,y,.27,'#b8a798');stripe(g,fs,y+.34,.12,'#e7dfd1')
  }
  stripe(g,fs,11.24,.53,'#e1dbd0')
  crown(g,fs,h,'#c6c7be')
  const w=Math.min(12.9,f.w*.55),projection=Math.min(.85,Math.max(.10,b.clearance*.66))
  slab(g,f,0,3.11,projection*.50,w,.43,projection,'#1d6397')
  slab(g,f,0,3.32,.13,w,.33,.42,'#3094bf')
  title(sign,f,0,3.25,4.8,1.2,.42,'화순군청','#ffffff','#174575')
  doors(g,f,0,Math.min(5.7,w*.66),2.65)
  if(detail){
    for(const s of [-1,1])slab(g,f,s*(w/2-.45),1.55,projection*.70,.45,3.1,.42,'#cfcac0')
    // A grass island is mapped between the main building and the council wing.
    const lawn=world.areas.find(a=>a.type==='grass'&&Math.hypot(a.x-f.x,a.z-f.z)<21)
    if(lawn)for(const [index,offset] of [-1.75,4.75].entries()){
      const x=lawn.x+f.rx*offset,z=lawn.z+f.rz*offset
      const clear=world.nearest(x,z,18,s=>s.kind>0)
      if(!clear||clear.d>clear.s.width/2+2.8)ginkgo(g,x,world.height(x,z),z,index+1)
    }
  }
}

function post(g,sign,world,b,fs,detail){
  const f=frontFace(fs,0,1),h=13.10
  walls(g,world,b,fs,h,'#cbc5b8','#a69c8e')
  cover(g,b,f,()=>h,'#a4a9a0')
  for(const side of fs){
    if(side.w<3.6)continue
    const n=Math.max(1,Math.round(side.w/4.15))
    for(let l=0;l<3;l++)windows(g,side,-side.w/2+.24,side.w/2-.24,
      .84+l*4.02,3.28+l*4.02,n,{gap:.30,frame:'#c1c5bf',mullions:detail})
  }
  for(const y of [3.67,7.75,11.78])stripe(g,fs,y,.18,'#b7aa9b')
  stripe(g,fs,h-.41,.38,'#ddd9cb');crown(g,fs,h,'#b4b6ae')
  // The rooftop service penthouse brings the three-storey block to its listed height.
  slab(g,f,-f.w*.18,h+1.92,-8.4,8.2,3.84,5.4,'#c7c5b9')
  slab(g,f,-f.w*.18,h+3.91,-8.4,8.45,.17,5.63,'#b0b4aa')
  doors(g,f,0,6.1,3.0)
  slab(g,f,0,3.47,.47,10.8,.40,1.05,'#a3a69f')
  const bg='#dfddd2'
  title(sign,f,-3.4,8.15,9.3,1.55,.15,'화순우체국',bg,'#303c41')
  title(sign,f,0,3.41,7.9,.84,1.03,'우체국','#b93333','#f9f4de')
  if(detail){
    // A freestanding pillar box and its letter slot identify the public entrance.
    for(let i=0;i<2;i++){
      const u=6.0+i*.76
      slab(g,f,u,.75,.59,.63,1.32,.57,'#b83b38')
      slab(g,f,u,1.42,.59,.71,.16,.64,'#cf4b42')
      panel(g,f,u-.20,u+.20,1.04,1.12,.893,'#383637')
      panel(g,f,u-.15,u+.15,.82,.93,.893,'#e5dfcc')
    }
  }
}

function station(g,sign,world,b,fs,detail){
  const north=frontFace(fs,0,-1),track=frontFace(fs,0,1),h=4.92
  const entry=fs.find(f=>f.nz<-.85&&f.w>8&&f.w<11)||north
  walls(g,world,b,fs,h,'#c5c8c0','#91968f')
  cover(g,b,north,()=>h,'#87928c')
  for(const f of fs){
    if(f.w<4.5)continue
    windows(g,f,-f.w/2+.48,f.w/2-.48,.92,3.04,Math.max(1,Math.round(f.w/3.4)),{gap:.24,mullions:detail})
  }
  stripe(g,fs,3.28,.36,'#e6e5dc')
  stripe(g,fs,4.49,.23,'#919b9a')
  crown(g,fs,h,'#c4c9c4')
  const w=Math.min(9.2,entry.w-.2)
  slab(g,entry,0,5.05,-1.40,w,2.32,2.8,'#d5d8d1')
  slab(g,entry,0,6.22,-1.40,w+.14,.17,2.95,'#899391',6)
  title(sign,entry,0,4.61,w*.85,1.20,.055,'화순역','#d2d6d0','#364a52')
  title(sign,entry,0,4.15,w*.70,.44,.058,'Hwasun Station','#d2d6d0','#52616a')
  doors(g,entry,0,Math.min(4.8,w*.7),2.9)
  for(const [f,width,depth] of [[entry,w,1.53],[track,track.w*.91,1.55]]){
    slab(g,f,0,3.59,depth*.46,width,.23,depth,'#d7dad5')
    slab(g,f,0,3.51,depth*.94,width,.22,.10,'#8c9898',6)
    if(detail){
      const n=Math.max(2,Math.ceil(width/5.4))
      for(let i=0;i<n;i++)slab(g,f,mix(-width*.46,width*.46,i/(n-1)),1.76,depth*.77,.13,3.52,.13,'#828f8e',6)
    }
  }
  title(sign,track,0,3.90,5.8,.79,.07,'화순역','#c9d0cb','#334d56')
  if(detail)kiosk(g,north,north.w*.32,1.95,'열차 안내',sign,'#e1e2d6','#345063')
}

function market(g,sign,world,b,fs,detail){
  const main=b.z1-b.z0>60
  const front=main?frontFace(fs,-1,0):frontFace(fs,.48,.88)
  const axis={...front,x:b.x,z:b.z,rx:1,rz:0,nx:0,nz:1,point:(u,h,v)=>[b.x+u,b.y+h,b.z+v]}
  const lo=b.x0-b.x,hi=b.x1-b.x,count=main?4:3,span=(hi-lo)/count,cuts=[]
  for(let i=0;i<=count;i++)for(const part of [0,.36,.5,.64])cuts.push(lo+(i+part)*span)
  function height(u){
    const q=(u-lo)/span,crest=1-Math.abs((q-Math.floor(q))*2-1)
    return 5.17+crest*1.65
  }
  cover(g,b,axis,height,(u)=>{
    const q=(u-lo)/span,part=q-Math.floor(q)
    return part>.36&&part<.64?'#cedcd3':part<.5?'#8caa9f':'#78998c'
  },cuts)
  const textiles=['#63977c','#477b68','#a67664','#9c8351']
  const produce=['#9a9c4f','#a36641','#8e5349','#929845']
  for(const f of fs){
    // Keep the stall backs inside the original outlined shed and the alley open.
    panel(g,f,-f.w/2,f.w/2,-.65,.14,0,'#9b9a8c')
    const n=Math.max(1,Math.round(f.w/4.9)),step=f.w/n
    for(let i=0;i<n;i++){
      const left=-f.w/2+i*step,right=left+step,u=(left+right)/2
      const a=f.point(left,0),d=f.point(right,0)
      g.quad(f.point(left,4.73),f.point(right,4.73),f.point(right,height(d[0]-b.x)),f.point(left,height(a[0]-b.x)),'#8b9a8f')
      if(step<2)continue
      panel(g,f,left+.10,right-.10,.14,3.77,-.62,'#58615a')
      panel(g,f,left+.10,right-.10,3.60,4.20,.02,textiles[i%textiles.length])
      g.quad(f.point(left+.12,3.96,-.48),f.point(right-.12,3.96,-.48),f.point(right-.12,3.59,.12),f.point(left+.12,3.59,.12),textiles[i%textiles.length])
      slab(g,f,left+.09,2.43,-.06,.12,4.86,.13,'#c3c5b5',6)
      if(detail&&i%3!==1){
        const width=step*.58
        slab(g,f,u,.54,-.29,width,.58,.40,'#8c7960')
        for(let j=0;j<3;j++)slab(g,f,u+(j-1)*width*.31,.89,-.28,width*.286,.16,.35,produce[(i+j)%produce.length])
      }
    }
    panel(g,f,-f.w/2,f.w/2,4.48,4.70,.04,'#bfcbc0')
  }
  const width=Math.min(14,front.w*.85)
  title(sign,front,0,3.63,width,1.12,.19,main?'화순 고인돌시장':'고인돌전통시장','#465e52','#f5edd2')
  if(main)title(sign,front,0,3.0,4.1,.56,.20,'서문','#734e40','#fcf3db')
}

function terminal(g,sign,world,b,fs,detail){
  const road=frontFace(fs,1,0),yard=frontFace(fs,-1,0),h=7.85
  walls(g,world,b,fs,h,'#c8bba3','#a39886')
  cover(g,b,road,()=>h,'#a0a69a')
  for(const f of fs){
    if(f.w<3.1)continue
    windows(g,f,-f.w/2+.42,f.w/2-.42,4.68,6.58,Math.max(1,Math.round(f.w/3.4)),{gap:.32,mullions:detail,frame:'#bdc0b4'})
    windows(g,f,-f.w/2+.42,f.w/2-.42,.81,2.67,Math.max(1,Math.round(f.w/3.8)),{gap:.28,mullions:detail})
  }
  stripe(g,fs,4.20,.21,'#a89982');stripe(g,fs,7.28,.36,'#e0d7bf');crown(g,fs,h,'#b2aa95')
  for(const f of [road,yard]){
    const width=Math.min(17.3,f.w*.91)
    doors(g,f,0,Math.min(4.6,width*.53),2.80)
    title(sign,f,0,2.90,width,1.22,.10,'화순시외버스공용정류장','#e3dcca','#303a37')
  }
  if(detail){
    const u=yard.w*.30
    slab(g,yard,u,1.05,.31,1.07,1.98,.62,'#c9cbc3')
    panel(g,yard,u-.37,u+.37,.82,1.70,.638,'#525e61',2)
    panel(g,yard,u-.32,u+.32,.29,.53,.64,'#747b75')
  }
}

function hospital(g,sign,world,b,fs,detail){
  const entrance=frontFace(fs,-1,0),baseH=10.75,roofH=27.95
  walls(g,world,b,fs,baseH,'#d3c7b8','#aa9788')
  cover(g,b,entrance,()=>baseH,'#a8b2a2')
  for(const f of fs){
    if(f.w<3.1)continue
    for(let i=0;i<3;i++)windows(g,f,-f.w/2+.25,f.w/2-.25,.83+i*3.45,2.71+i*3.45,
      Math.max(1,Math.round(f.w/4.6)),{gap:.18,mullions:detail})
  }
  for(const y of [3.11,6.54,10.15])stripe(g,fs,y,.39,'#e1dacc')
  // Narrower and shorter wards step up from the outpatient podium.
  const upper={...b,ring:b.ring.map((v,i)=>i%2?b.z+(v-b.z)*.78-6:b.x+(v-b.x)*.75)}
  const ward=faces(upper),front=frontFace(ward,-1,0)
  for(const f of ward){
    panel(g,f,-f.w/2,f.w/2,baseH,roofH,0,'#b78775')
    if(f.w<3.5)continue
    const bays=Math.max(1,Math.round(f.w/4.2))
    for(let i=0;i<5;i++){
      const y=baseH+.72+i*3.30
      windows(g,f,-f.w/2+.32,f.w/2-.32,y,y+1.84,bays,
        {gap:.35,sill:'#e5dfd1',frame:'#d9d8cb',mullions:detail})
      panel(g,f,-f.w/2,f.w/2,y+2.01,y+2.29,.055,'#e1dbcf')
    }
    if(detail&&bays>3)for(let j=1;j<bays;j+=2){
      const u=f.w*(j/bays-.5)
      panel(g,f,u-.13,u+.13,baseH+.10,roofH-.35,.1,'#e1dbcd')
    }
  }
  cover(g,upper,front,()=>roofH,'#a09f8f');crown(g,ward,roofH,'#d7d5c8')
  for(const pos of [-.24,.23]){
    slab(g,front,front.w*pos,roofH+2.03,-7.2,9.2,4.06,7.6,'#aa7765')
    slab(g,front,front.w*pos,roofH+4.09,-7.2,9.45,.22,7.84,'#dbd7c8')
  }
  title(sign,front,0,roofH-1.17,Math.min(24,front.w*.65),1.11,.15,'화순전남대학교병원','#d4ccba','#3d5057')
  doors(g,entrance,0,8.3,3.05)
  slab(g,entrance,0,3.61,.84,15.8,.49,1.78,'#d6d8cb')
  title(sign,entrance,0,3.43,10.4,.69,1.77,'본관 중앙출입구','#d8d7c9','#435d68')
}

const models=new Map([
  ['나눔의교회',nanum],
  ['화순군청',county],['화순우체국',post],['화순역',station],
  ['화순 고인돌시장',market],['화순시외버스공용정류장',terminal],['화순전남대학교병원',hospital]
])

export function civic(mesh,sign,world,b,detail=true){
  const model=models.get(b.name)
  if(!model||b.ring.length<6)return false
  model(mesh,sign,world,b,faces(b),detail)
  return true
}
