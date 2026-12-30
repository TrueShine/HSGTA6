// Northbound opening block on Gwangdeok-ro. All positions are fixed map metres.
const tau=Math.PI*2
const steel='#838d90',iron='#51595b',concrete='#aaa99c',wire='#363d3e'
const pipe=(m,a,b,r,c,mat=0)=>m.beam(a,b,r,c,mat)
/** @type {Array<[number,number,boolean,boolean]>} */
const eastPoles=[[1139.30,332.55,true,true],[1139.68,283.0,false,false],[1139.94,235.6,true,false]]
/** @type {Array<[number,number,boolean,boolean]>} */
const westPoles=[[1122.60,325.65,false,false],[1122.87,279.95,true,false],[1123.12,236.8,false,false]]
// Clamp the fittings to the existing utility poles. Their lenses face the roadway.
const lightPoles=[eastPoles[0],westPoles[0],eastPoles[1],westPoles[1],eastPoles[2],westPoles[2]]
export function gwangdeokLampHeads(w){
  return lightPoles.map(([x,z])=>{
    const side=x>1130?-1:1
    return {x:x+side*2.70,y:w.height(x,z)+7.17,z:z+.28}
  })
}
function streetLights(m,w){
  for(const {x,y,z} of gwangdeokLampHeads(w)){
    const side=x>1130?-1:1,mast=x-side*2.70
    const root=[mast,y-.68,z-.12],joint=[x-side*.86,y+.03,z]
    m.box(mast,y-.71,z-.24,.28,.30,.27,'#6e797a',6)
    pipe(m,root,joint,.065,steel,6)
    pipe(m,[mast,y-1.11,z-.12],[x-side*1.46,y-.18,z],.035,'#78817f',6)
    pipe(m,joint,[x,y+.075,z],.061,steel,6)
    // A shallow weather-cast housing, faceted nose and two separately glazed LED panels.
    const profile=[[-.53,-.12],[-.39,-.21],[.39,-.21],[.54,-.10],[.54,.10],[.39,.21],[-.39,.21],[-.53,.12]]
    const p=(i,h,k=1)=>[x+profile[i][0]*k,y+h,z+profile[i][1]*k]
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      m.quad(p(i,.01),p(i,.116,.87),p(j,.116,.87),p(j,.01),'#637474',6)
      m.tri([x,y+.14,z],p(j,.116,.87),p(i,.116,.87),'#8d9b9b',6)
      if(i>0&&i<7)m.tri(p(0,.01),p(i,.01),p(j,.01),'#465654')
    }
    for(const d of [-.19,.19])
      m.quad([x+d-.161,y,z-.135],[x+d+.161,y,z-.135],[x+d+.161,y,z+.135],[x+d-.161,y,z+.135],'#ffe4a7',5)
  }
}
// A square post touching solid surfaces at both ends needs only its four sides.
function post(m,x,z,lo,hi,r,color,mat=0){
  const corner=[[r,r],[-r,r],[-r,-r],[r,-r]]
  const pt=(j,h)=>[x+corner[j][0],h,z+corner[j][1]]
  for(let j=0;j<4;j++){
    const next=(j+1)%4
    m.quad(pt(next,lo),pt(j,lo),pt(j,hi),pt(next,hi),color,mat)
  }
}
function drum(m,x,y,z,low,high,r0,r1,colors,sides=10){
  const ring=(i,r,h)=>[x+r*Math.cos(i*tau/sides),y+h,z+r*Math.sin(i*tau/sides)]
  for(let i=0;i<sides;i++){
    const a=ring(i,r0,low),b=ring(i+1,r0,low),c=ring(i+1,r1,high),d=ring(i,r1,high)
    m.quad(a,d,c,b,colors[i%colors.length])
    if(i>0&&i<sides-1)m.tri(ring(0,r1,high),d,c,colors[0])
  }
}
function pole(m,x,y,z,heavy,signs=false){
  const h=heavy?11.15:9.20
  drum(m,x,y,z,-.24,h,.194,.102,[concrete,'#b0afa2','#b3b1a2','#a7a89d','#a5a599'],10)
  // Diagonal caution tape wraps the cylinder instead of facing a single direction.
  drum(m,x,y,z,.23,1.45,.203,.195,['#d6ae52'],10)
  for(let j=0;j<2;j++)for(let i=0;i<10;i++){
    const point=(step,height)=>{const t=step*tau/10;return [x+.204*Math.cos(t),y+height,z+.204*Math.sin(t)]}
    const base=.28+j*.48,offset=i*.045
    if(base+offset+.16<=1.46)m.quad(point(i,base+offset),point(i,base+offset+.16),
      point(i+1,base+offset+.205),point(i+1,base+offset+.045),'#484942')
  }
  const arm=h-.94,spread=heavy?.94:.65
  m.box(x,y+arm,z,spread*2+.20,.105,.15,'#6d7675',6)
  for(const s of [-1,1]){
    pipe(m,[x,y+arm-.54,z],[x+s*spread*.84,y+arm,z],.029,steel,6)
    const u=x+s*spread
    drum(m,u,y,z,arm+.04,arm+.25,.073,.045,['#9aabb0','#7a9096'],6)
    drum(m,u,y,z,arm+.12,arm+.16,.107,.097,['#b0bab6'],6)
    drum(m,u,y,z,arm+.21,arm+.25,.078,.075,['#b2bcb8'],6)
  }
  drum(m,x,y,z,h-.025,h+.095,.073,.060,['#a5b5b7'],6)
  m.box(x,y+h-3.12,z+.04,.62,.087,.14,iron,6)
  if(heavy){
    for(const s of [-1,1]){
      const u=x+s*.47
      m.box(u,y+7.35,z,.62,.105,.18,steel,6)
      drum(m,u,y,z,7.39,8.13,.227,.238,['#a0a8a5','#9ca6a5','#939e9d'],10)
      drum(m,u,y,z,8.12,8.21,.264,.251,['#a3ada9'],10)
      for(const h of [7.56,7.87])drum(m,u,y,z,h,h+.028,.244,.244,['#778783'],8)
      pipe(m,[u,y+8.18,z],[u,y+8.43,z],.046,'#6b7876')
      pipe(m,[u,y+8.43,z],[x+s*spread,y+arm+.17,z],.014,wire)
    }
    m.box(x+.02,y+6.5,z-.15,.29,.45,.20,'#828c89',6)
  }
  if(signs)m.box(x,y+4.25,z,.44,.125,.24,steel,6)
  return {x,y,z,h,spread}
}
function cable(m,a,b,sag,radius){
  const length=Math.hypot(b[0]-a[0],b[2]-a[2])
  const steps=Math.max(4,Math.ceil(length/6.2))
  let prev=a
  for(let j=1;j<=steps;j++){
    const t=j/steps,q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t]
    // Two crossing ribbons retain a visible silhouette from the ground and save
    // four triangles per segment compared to square-section mesh beams.
    const dx=q[0]-prev[0],dz=q[2]-prev[2],lengthXZ=Math.hypot(dx,dz)
    const px=-dz*radius/lengthXZ,pz=dx*radius/lengthXZ
    m.quad([prev[0]+px,prev[1],prev[2]+pz],[q[0]+px,q[1],q[2]+pz],
      [q[0]-px,q[1],q[2]-pz],[prev[0]-px,prev[1],prev[2]-pz],wire)
    m.quad([prev[0],prev[1]-radius,prev[2]],[q[0],q[1]-radius,q[2]],
      [q[0],q[1]+radius,q[2]],[prev[0],prev[1]+radius,prev[2]],wire)
    prev=q
  }
}
function span(m,a,b){
  for(const s of [-1,1])cable(m,[a.x+s*a.spread,a.y+a.h-.685,a.z],
    [b.x+s*b.spread,b.y+b.h-.685,b.z],.60,.016)
  cable(m,[a.x,a.y+a.h+.08,a.z],[b.x,b.y+b.h+.08,b.z],.69,.014)
  cable(m,[a.x+.27,a.y+a.h-3.11,a.z+.04],[b.x+.27,b.y+b.h-3.11,b.z+.04],.81,.030)
  cable(m,[a.x-.23,a.y+a.h-3.11,a.z+.04],[b.x-.23,b.y+b.h-3.11,b.z+.04],.96,.018)
}
function cornerSigns(m,sign,pole){
  const {x,y,z}=pole
  const blue='#315d8e',white='#f3f1dd',u=x+.08,cy=y+4.26
  m.box(u,cy,z,1.68,.46,.067,blue)
  // With the camera looking north, +X is the reader's right.
  for(const direction of [1,-1]){
    const P=(r,h,d=.036)=>[u+direction*r,cy+h,z+direction*d]
    sign(P(-.73,-.163),P(.39,-.163),P(.39,.163),P(-.73,.163),'일심4길',blue,white)
    const arrow=(a,b,c)=>m.tri(P(...a),P(...b),P(...c),white)
    // Reverse the arrow on the back so both sides point east along the side street.
    const center=.59
    arrow([center-direction*.08,-.104,.039],[center+direction*.09,0,.039],[center-direction*.08,.104,.039])
  }
  // Korean pedestrian crossing sign, drawn as geometry so it remains legible at a glance.
  const cx=x-.055,cz=z+.17,top=y+3.65,base=top-.80,p=(dx,dy,d=.0)=>[cx+dx,base+dy,cz+d]
  m.box(cx,base+.39,cz,.737,.80,.043,'#315990')
  m.tri(p(-.330,.095,.025),p(.330,.095,.025),p(0,.707,.025),white)
  const ink='#345888',head=[0,.539,.037]
  for(let i=0;i<8;i++){
    const a=i*tau/8,b=(i+1)*tau/8
    m.tri(p(...head),p(.042*Math.cos(a),.539+.042*Math.sin(a),.037),p(.042*Math.cos(b),.539+.042*Math.sin(b),.037),ink)
  }
  const limb=(a,b,r)=>pipe(m,p(a[0],a[1],.041),p(b[0],b[1],.041),r,ink)
  limb([.007,.473],[-.044,.341],.025);limb([-.04,.345],[.05,.215],.018)
  limb([-.037,.35],[-.13,.235],.018);limb([-.005,.449],[.109,.391],.014)
  limb([-.008,.455],[-.104,.399],.014)
  for(let i=-2;i<=2;i++){
    const xx=i*.088
    m.quad(p(xx-.039,.132,.032),p(xx+.017,.132,.032),p(xx+.045,.177,.032),p(xx-.004,.177,.032),ink)
  }
}
function hedge(m,x,y,z,rx,rz,t){
  const colors=['#657651','#596c4b','#61714e','#70815a','#667951','#596c4d']
  const n=6,ring=(i,scale,h)=>{
    const a=t+i*tau/n,v=1+.05*Math.sin(i*2.18+t)
    return [x+Math.cos(a)*rx*scale*v,y+h,z+Math.sin(a)*rz*scale*v]
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n,c=colors[(i+Math.floor(t*3))%colors.length]
    m.quad(ring(i,.76,.10),ring(i,1,.36),ring(j,1,.36),ring(j,.76,.10),c,15)
    m.quad(ring(i,1,.36),ring(i,.72,.62),ring(j,.72,.62),ring(j,1,.36),c,15)
    m.tri(ring(i,.72,.62),[x,y+.75,z],ring(j,.72,.62),c,15)
  }
}
function fence(m,world){
  // The 103-dong fence turns west along the side street. The parking apron
  // starts at x=1117.15; even the capstones stay west of that edge.
  const points=[]
  const leg=(a,b,n)=>{
    if(!points.length)points.push(a)
    for(let i=1;i<=n;i++)points.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n])
  }
  leg([1116.66,310.9],[1116.64,331.0],8)
  leg([1116.64,331.0],[1114.35,333.25],1)
  leg([1114.35,333.25],[1097.05,333.22],7)
  const brick=['#965e4d','#a56d59','#9c6854'],light='#d3d4c6'
  for(const [j,[x,z]] of points.entries()){
    const y=world.height(x,z)
    post(m,x,z,y-.095,y+1.035,.195,brick[j%3])
    for(const h of [.23,.50,.77]){
      const top=y+h+.018,lo=y+h,d=.197
      m.quad([x-d,lo,z+d],[x+d,lo,z+d],[x+d,top,z+d],[x-d,top,z+d],'#bd9f86')
      m.quad([x+d,lo,z+d],[x+d,lo,z-d],[x+d,top,z-d],[x+d,top,z+d],'#bd9f86')
    }
    m.box(x,y+1.063,z,.475,.108,.475,'#c5b5a0')
    if(!j)continue
    const [ax,az]=points[j-1],ay=world.height(ax,az),dx=x-ax,dz=z-az,L=Math.hypot(dx,dz)
    const rx=dx/L,rz=dz/L,nx=-rz,nz=rx
    const at=(u,h,v=0)=>[ax+dx*u+nx*v,ay+(y-ay)*u+h,az+dz*u+nz*v]
    // +normal points into the apartment's planting strip on all three segments.
    const bed=at(.5,.12,.41)
    m.obox(...bed,L,.29,.70,rx,rz,'#a89379')
    const soil=at(.5,.274,.41)
    m.obox(...soil,L-.04,.026,.59,rx,rz,'#756e54')
    const mid=at(.5,.203,.54)
    hedge(m,...mid,.44+Math.abs(rx)*.38,.44+Math.abs(rz)*.39,j*.51)
    const metal='#d2d5cc',a0=.17/L,a1=1-a0
    for(const h of [.40,.71])pipe(m,at(a0,h),at(a1,h),.022,metal,6)
    const arch=u=>.90+.22*Math.sin(Math.PI*(u-a0)/(a1-a0))
    for(let i=0;i<4;i++){
      const t=a0+(a1-a0)*i/4,v=a0+(a1-a0)*(i+1)/4
      pipe(m,at(t,arch(t)),at(v,arch(v)),.022,light,6)
    }
    for(let i=1;i<=6;i++){
      const u=a0+(a1-a0)*i/7
      const low=at(u,.325),hi=at(u,arch(u)-.018)
      // Rail joints cover the ends of each square picket.
      post(m,low[0],low[2],low[1],hi[1],.014,light,6)
    }
  }
}
function planter(m,w,x,z,d,flower){
  const y=w.height(x,z),r=.295
  const corners=[[-r,-d],[r,-d],[r,d],[-r,d]]
  const p=(i,h,k=1)=>[x+corners[i][0]*k,y+h,z+corners[i][1]*k]
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    m.quad(p(j,-.06,.82),p(i,-.06,.82),p(i,.32),p(j,.32),'#a49982')
    m.quad(p(j,.32),p(i,.32),p(i,.38,1.04),p(j,.38,1.04),'#d2c4a4')
    m.quad(p(j,.38,1.04),p(i,.38,1.04),p(i,.38,.86),p(j,.38,.86),'#d9cfb8')
  }
  m.quad(p(3,.36,.89),p(2,.36,.89),p(1,.36,.89),p(0,.36,.89),'#5d5b49')
  for(let i=0;i<5;i++){
    const sx=x+(i%2?.07:-.06),sz=z+(i-2)*d*.33,h=y+.465+.035*(i%3)
    for(let k=0;k<5;k++){
      const a=k*tau/5+i
      const leaf=[sx+Math.cos(a)*.19,y+.39,sz+Math.sin(a)*.23]
      const edge=[sx+Math.cos(a+.49)*.145,h+.018,sz+Math.sin(a+.49)*.16]
      m.tri([sx,h-.06,sz],leaf,edge,k%2?'#65804d':'#7f965a',15)
      // Low cup-shaped flower clusters remain visibly coloured from a car.
      const b=a+tau/5
      m.tri([sx,h+.028,sz],[sx+Math.cos(a)*.096,h+.083,sz+Math.sin(a)*.088],
        [sx+Math.cos(b)*.096,h+.083,sz+Math.sin(b)*.088],k%3?flower:'#e8c484')
    }
  }
}
function bicycle(m,w,x,z){
  const y=w.height(x,z),r=.303
  // A step-through commuter bicycle leans towards the 103-dong fence.
  const pt=(along,h,across=0)=>[x+across-h*.11,y+h,z+along]
  for(const hub of [-.54,.53]){
    const rim=(i,radius)=>pt(hub+Math.sin(i*tau/14)*radius,r+Math.cos(i*tau/14)*radius)
    for(let i=0;i<14;i++){
      m.quad(rim(i,r),rim(i+1,r),rim(i+1,r-.042),rim(i,r-.042),'#333d3d')
      if(i%2===0)m.tri(pt(hub,r),rim(i,r-.041),rim(i+.11,r-.041),'#c5c8b6',6)
    }
  }
  const rear=pt(-.54,r),crank=pt(-.05,.27),saddle=pt(-.235,.72),fork=pt(.37,.73),wheel=pt(.53,r)
  for(const [a,b] of [[rear,saddle],[saddle,crank],[crank,rear],[crank,fork],[fork,wheel],[pt(-.13,.48),pt(.35,.63)]])
    pipe(m,a,b,.022,'#487c74',1)
  pipe(m,saddle,pt(-.265,.85),.016,steel,6)
  m.obox(...pt(-.276,.865),.17,.065,.22,1,0,'#514a40')
  pipe(m,fork,pt(.335,.895),.021,steel,6)
  pipe(m,pt(.335,.895,-.20),pt(.335,.895,.20),.019,'#667471',6)
  m.obox(...pt(.51,.76),.29,.16,.24,1,0,'#9c8b6c')
  m.obox(...pt(.51,.846),.26,.012,.21,1,0,'#645e4c')
}
function serviceCabinet(m,w,x,z){
  const y=w.height(x,z),face=x-.173
  m.obox(x,y+.04,z,.39,.15,1.03,1,0,'#a9a797')
  m.obox(x,y+.66,z,.34,1.13,.94,1,0,'#87948c')
  m.obox(x,y+1.23,z,.39,.056,.99,1,0,'#727e79')
  const panel=(z0,z1,y0,y1,offset,color)=>{
    const u=face-offset
    m.quad([u,y+y0,z+z0],[u,y+y0,z+z1],[u,y+y1,z+z1],[u,y+y1,z+z0],color)
  }
  for(const side of [-1,1]){
    const a=side*.225
    panel(a-.208,a+.208,.16,1.17,.002,'#bbc3b6')
    for(let i=0;i<3;i++)panel(a-.14,a+.14,.27+i*.042,.282+i*.042,.006,'#7b877b')
    panel(side*.053-.01,side*.053+.01,.71,.78,.006,'#586764')
  }
  m.tri([face-.008,y+.97,z-.20],[face-.008,y+.88,z-.255],[face-.008,y+.88,z-.145],'#d5ae59')
}

export function buildGwangdeok(m,world,sign){
  const row=sites=>sites.map(([x,z,heavy,signs])=>pole(m,x,world.height(x,z),z,heavy,signs))
  const east=row(eastPoles),west=row(westPoles)
  for(const poles of [east,west])for(let j=1;j<poles.length;j++)span(m,poles[j-1],poles[j])
  for(const [a,b] of [[east[0],west[0]],[west[1],east[1]]]){
    for(const dx of [-.20,.24])cable(m,[a.x+dx,a.y+a.h-3.12,a.z+.08],[b.x+dx,b.y+b.h-3.12,b.z+.08],.32,.020)
  }
  cornerSigns(m,sign,east[0])
  fence(m,world)
  streetLights(m,world)
  planter(m,world,1120.53,314.80,1.10,'#b67187')
  planter(m,world,1140.68,257.60,.90,'#e6c070')
  bicycle(m,world,1117.08,316.34)
  serviceCabinet(m,world,1140.56,266.0)
}
