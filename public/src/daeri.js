// Daeri junction, February 2025. https://map.kakao.com/?panoid=1192755978&pan=93.7&zoom=0&map_attribute=ROADVIEW
// Oseong-ro's three centreline segments on the west approach, in map metres.
const road=[[-828.3,748.3],[-754,753],[-728.1,755.8],[-706.4,757.4]]
const edge=7.1,west=-789,east=-713
const white='#f1efe4',steel='#8f9899',navy='#155696',green='#146a50'
const asphalt='#545a61',yellow='#f9bd49',orange='#e95b20'
const tau=Math.PI*2

// Along the eastbound approach, increasing u moves right and positive v faces the camera.
function section(w,x){
  const j=road.findIndex(a=>a[0]>x)
  const [a,b]=road[j-1],[c,d]=road[j]
  const slope=(d-b)/(c-a),z=b+(x-a)*slope
  const dx=1/Math.hypot(1,slope),dz=dx*slope
  const y=w.height(x,z)
  const p=(u,h,v=0)=>[x-dz*u-dx*v,y+h,z+dx*u-dz*v]
  const ground=u=>w.height(x-dz*u,z+dx*u)-y
  return {p,ground,rx:-dz,rz:dx}
}

function overhead(m,w,sign){
  const {p,ground,rx,rz}=section(w,-760)
  const block=(u,h,v,a,b,d,col,mat=0)=>m.obox(...p(u,h,v),a,b,d,rx,rz,col,mat,true)
  const plate=(l,r,lo,hi,v,col)=>m.quad(p(l,lo,v),p(r,lo,v),p(r,hi,v),p(l,hi,v),col)
  const label=(txt,u,h,width,height,v,bg,fg=white)=>{
    const l=u-width/2,r=u+width/2,lo=h-height/2,hi=h+height/2
    sign(p(l,lo,v),p(r,lo,v),p(r,hi,v),p(l,hi,v),txt,bg,fg)
  }
  const post=8.48,base=ground(post),mid=2.86,left=mid-4.78,right=mid+4.78
  block(post,base+4.75,0,.254,9.8,.254,steel,6)
  block(post,base+.37,0,.49,.9,.49,'#717a7d')
  for(const h of [6.21,7.71]){
    block((post+left)/2,h,-.147,post-left,.183,.188,steel,6)
    m.beam(p(post,h-.54,-.144),p(post-1.15,h,-.144),.05,steel,6)
  }
  // Back rails support one blue road-name board and three separate destination blades.
  for(const u of [left+.34,mid-1.57,mid+1.57,right-.34])block(u,7.35,-.056,.118,3.36,.108,steel,6)
  block(mid,6.884,.102,9.56,2.246,.168,navy)
  plate(left+.07,right-.07,5.834,7.933,.195,white)
  plate(left+.111,right-.111,5.877,7.889,.199,navy)
  label('화보로',mid,7.244,4.28,1.142,.224,navy)
  label('Hwabo-ro',mid,6.268,3.16,.661,.224,navy)
  for(const [i,dest] of ['← 담양·광주','↑ 화순군청','보성·동복 →'].entries()){
    const u=mid+(i-1)*3.207
    block(u,8.548,.102,3.129,.921,.153,white)
    label(dest,u,8.548,3.049,.841,.194,green)
  }
  for(const side of [-1,1]){
    const u=mid+side*2.76,h=6.868
    // White outlined route ovals with the two national road numbers.
    for(let j=0;j<20;j++){
      const ring=(k,s)=>p(u+.705*s*Math.cos(k*tau/20),h+.493*s*Math.sin(k*tau/20),.246)
      m.quad(ring(j,1),ring(j+1,1),ring(j+1,.86),ring(j,.86),white)
    }
    label(side<0?'22':'29',u,h,1.14,.74,.23,navy)
    const a=mid+side*3.962
    plate(a-.349,a+.349,h-.085,h+.085,.226,white)
    m.tri(p(a+side*.504,h,.227),p(a+side*.04,h+.398,.227),p(a+side*.04,h-.398,.227),white)
  }
}

function signals(m,w){
  const {p,ground,rx,rz}=section(w,-716.23)
  const block=(u,h,v,a,b,d,col,mat=0)=>m.obox(...p(u,h,v),a,b,d,rx,rz,col,mat,true)
  const post=8.18,base=ground(post)
  block(post,base+3.345,0,.191,6.998,.191,steel,6)
  block(post,base+.47,0,.36,1.14,.36,'#636c70')
  block(4.39,6.517,0,7.81,.171,.158,steel,6)
  m.beam(p(post,5.7),p(post-1.45,6.517),.06,steel,6)
  for(const u of [edge*.25,edge*.75]){
    block(u,6.154,0,1.889,.537,.264,'#1f272b')
    for(let j=0;j<4;j++){
      const a=u-.66+j*.44
      block(a,6.329,.224,.351,.056,.231,'#161d1c')
      const lens=(k,r,v)=>p(a+r*Math.cos(tau*k/12),6.148+r*Math.sin(tau*k/12),v)
      for(let k=0;k<12;k++){
        m.quad(lens(k,.184,.139),lens(k+1,.184,.139),lens(k+1,.145,.182),lens(k,.145,.182),'#0c1517')
        m.tri(p(a,6.148,.182),lens(k,.145,.182),lens(k+1,.145,.182),'#192625',j===2?0:j===3?35:33+j)
      }
    }
  }
}

function lamp(m,w,x,side){
  const {p,ground,rx,rz}=section(w,x),post=side*8.61,h=ground(post)
  const point=(u,y)=>p(post-u*side,h+y)
  const block=(u,y,a,b,d,c,mat=6)=>m.obox(...point(u,y),a,b,d,rx,rz,c,mat,true)
  block(0,3.93,.139,8.11,.139,steel)
  block(0,.4,.265,.917,.255,'#636b6e')
  m.beam(point(0,7.78),point(.75,8.49),.071,steel,6)
  m.beam(point(.75,8.49),point(1.66,8.59),.071,steel,6)
  block(1.98,8.58,.984,.15,.406,'#515d65')
  block(1.98,8.488,.837,.058,.334,'#ffeec4',5)
}

function medianPost(m,w,x){
  const {p}=section(w,x)
  const ring=(k,r,h)=>p(Math.sin(k*tau/6)*r,h,Math.cos(k*tau/6)*r)
  m.box(...p(0,.002),.222,.121,.224,'#5f5141')
  for(const [h,t,col] of [[.046,.555,0xe95b20],[.555,.632,0xf3e7ca],[.632,.71,0xe95b20],
    [.71,.794,0xf3e7ca],[.794,.858,0xe95b20]]){
    for(let i=0;i<6;i++)m.quad(ring(i,.066,h),ring(i+1,.066,h),ring(i+1,.066,t),ring(i,.066,t),col)
  }
  for(let i=1;i<5;i++)m.tri(ring(0,.066,.858),ring(i,.066,.858),ring(i+1,.066,.858),orange)
}

function shrub(m,w,x,i){
  const {p,ground}=section(w,x)
  const u=-8.58,y=ground(u),t=.57+i%4*.054
  const point=(k,f,h)=>p(u+.645*Math.cos(k*tau/6)*f,y+h,.818*Math.sin(k*tau/6)*f)
  const colors=['#657747','#566c42','#718451','#536946']
  for(let j=0;j<6;j++){
    const a=point(j,1,t*.54),b=point(j+1,1,t*.54)
    m.quad(point(j,.78,-.074),a,b,point(j+1,.78,-.074),colors[(j+i)%4],15)
    m.tri(a,p(u,y+t),b,colors[(j+i+1)%4],15)
  }
}

export function buildDaeri(m,w,sign){
  overhead(m,w,sign)
  signals(m,w)
  for(const [x,side] of [[-785,1],[-774,-1],[-751,1],[-731,1],[-714,-1]])lamp(m,w,x,side)
  for(const [from,to] of [[-787,-759],[-745,-725]]){
    for(let x=from;x<=to;x+=4)medianPost(m,w,x)
  }
  for(let i=0;i<33;i++){
    const x=-787+i*1.336
    if(Math.abs(x+774)>1.12)shrub(m,w,x,i)
  }
}

function paving(g,a,b,detail){
  const z=edge+.188,h=2.36
  g.fillStyle='#b6b6ae';g.fillRect(a,edge,b-a,.19)
  g.fillStyle='#b67b6c';g.fillRect(a,z,b-a,h)
  if(!detail)return
  g.beginPath()
  for(let j=0;j<8;j++){
    const r=z+j*.295
    g.moveTo(a,r);g.lineTo(b,r)
    for(let i=a+.27*(j%2);i<b;i+=.54){
      g.moveTo(i,r);g.lineTo(i,r+.294)
    }
  }
  g.strokeStyle='#a36d60';g.lineWidth=.021;g.stroke()
  g.fillStyle='#d9b25c';g.fillRect(a,z+.59,b-a,.292)
}

function arrow(g,x,z,turn){
  g.save();g.translate(x,z)
  g.fillStyle=white
  if(turn){
    g.fillRect(-2.43,-.141,2.965,.282)
    g.fillRect(.287,-.778,.249,.918)
    g.beginPath();g.moveTo(-.21,-.525);g.lineTo(.409,-1.39);g.lineTo(1.028,-.525)
    g.lineTo(.409,-.735);g.fill()
  }else{
    g.fillRect(-2.43,-.129,3.426,.258)
    g.beginPath();g.moveTo(.274,-.694);g.lineTo(2.68,0);g.lineTo(.274,.694)
    g.lineTo(.862,0);g.fill()
  }
  g.restore()
}

function roadNames(g){
  // The eastbound driver sees north on the left, so the glyph tops point to +X.
  g.save();g.translate(-742.04,edge*.25);g.rotate(Math.PI/2)
  g.scale(1,1.66);g.textAlign='center';g.textBaseline='middle'
  g.font='900 1.47px Pretendard,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'
  g.fillStyle=white
  g.fillText('광주',0,-1.021,2.76)
  g.fillText('담양',0,1.021,2.76)
  g.restore()
}

export function paintDaeri(g,x,z,r,detail){
  if(Math.abs(x+751)>r+39.5||Math.abs(z-754)>r+14)return
  for(let i=0;i<road.length-1;i++){
    const [x0,z0]=road[i],[x1,z1]=road[i+1]
    const slope=(z1-z0)/(x1-x0),inv=1/Math.hypot(1,slope)
    const a=Math.max(west,x0),b=Math.min(east,x1)
    // A one-to-one longitudinal coordinate keeps the seam at each centreline vertex.
    g.save();g.transform(1,slope,0,1/inv,0,z0-x0*slope)
    g.fillStyle=asphalt;g.fillRect(a,-edge,b-a,edge*2)
    const strip=(lo,hi,v,h,col)=>{
      const left=Math.max(lo,a),right=Math.min(hi,b)
      if(left>=right)return
      g.fillStyle=col;g.fillRect(left,v-h/2,right-left,h)
    }
    for(const s of [-1,1]){
      strip(west,-722.51,s*.157,.139,yellow)
      // Preserve the two diagonal ramp openings at the fork.
      strip(west,s>0?-751:-741,s*(edge-.167),.136,'#ebd88c')
      strip(s>0?-734:-720,east,s*(edge-.167),.136,'#ebd88c')
      for(let u=west;u<-735;u+=7.46)strip(u,u+3.63,s*edge/2,.145,white)
      strip(-734.42,-722.56,s*edge/2,.145,white)
    }
    const start=Math.max(a,west),end=Math.min(b,-751)
    if(start<end)paving(g,start,end,detail)
    const resume=Math.max(a,-734.15)
    if(resume<b)paving(g,resume,b,detail)
    if(i===0){
      arrow(g,-773.87,edge*.25,true)
      arrow(g,-773.87,edge*.75,false)
    }else if(i===1){
      roadNames(g)
      arrow(g,-733.32,edge*.25,true)
      arrow(g,-733.32,edge*.75,false)
    }else{
      // Zebra and approach-specific stop bars clear all four mapped lanes.
      g.fillStyle=white
      for(let j=0;j<16;j++)g.fillRect(-721.075,(j-7.5)*.86-.245,4.15,.49)
      g.fillRect(-722.79,.074,.343,edge-.24)
      g.fillRect(-715.84,-edge+.166,.343,edge-.24)
      for(const v of [edge+.246,-edge-.814]){
        g.fillStyle='#e8be57';g.fillRect(-720.73,v,3.46,.572)
      }
    }
    g.restore()
  }
}
