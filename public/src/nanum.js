// 충의로 8-12. Local coordinates are east, height and south from the NW corner.
const hallWidth=15.5,baseOffset=.13,stairZ=4.75
// Offsets from the east wall. The landing and stair nosings are level across their depth.
const entryBlocks=[{x:.52,width:1.18,depth:3.36,bottom:-.133,top:.437,color:'#b2b1ad'}]
for(let i=0;i<3;i++){
  const x=1.274+i*.331,top=.337-i*.150
  entryBlocks.push({x,width:.335,depth:3.32,bottom:-.18,top,color:'#b0ada6'},
    {x:x+.104,width:.055,depth:3.29,bottom:top,top:top+.010,color:'#dad6cc'})
}
const ramp={x0:.18,x1:1.12,z0:.80,z1:3.07}
const rampHeight=z=>-.063+(z-ramp.z0)*.222

export function nanumFloor(b,x,z){
  const u=x-b.x0-hallWidth,v=z-b.z0,epsilon=1e-8
  let h=-Infinity
  if(u>=ramp.x0-epsilon&&u<=ramp.x1+epsilon&&v>=ramp.z0-epsilon&&v<=ramp.z1+epsilon)h=rampHeight(v)
  for(const block of entryBlocks){
    if(Math.abs(u-block.x)<=block.width*.5+epsilon&&Math.abs(v-stairZ)<=block.depth*.5+epsilon)h=Math.max(h,block.top)
  }
  return b.y+baseOffset+h
}

export function nanum(m,sign,world,b,faces,detail){
  const W=hallWidth,D=20.1,base=b.y+baseOffset
  const pt=(x,y,z)=>[b.x0+x,base+y,b.z0+z]
  const box=(x,y,z,w,h,d,c,mat=0)=>m.box(...pt(x,y,z),w,h,d,c,mat)
  const beam=(a,c,r,color)=>m.beam(pt(...a),pt(...c),r,color,6)
  const wall='#efede8',stone='#dddcd7',joint='#bebebc',grey='#b2b1ad',steel='#586169'
  const orange='#e96a28',rust='#98442f',blue='#12385e',black='#242f39'
  const east=(z,y,w,h,c,out=.03,mat=0)=>box(W+out,y,z,.045,h,w,c,mat)
  const north=(x,y,w,h,c,out=.03,mat=0)=>box(x,y,-out,w,h,.044,c,mat)
  function label(onEast,u,y,w,h,v,text,bg,fg){
    const p=(t,a)=>onEast?pt(W+v,a,u-t):pt(u-t,a,-v)
    sign(p(-w/2,y),p(w/2,y),p(w/2,y+h),p(-w/2,y+h),text,bg,fg)
  }
  function windowAt(draw,u,y,w,h,out=.045,mat=2){
    draw(u,y,w,h,black,out)
    draw(u,y,w-.12,h-.12,'#415e73',out+.022,mat)
    if(detail&&w>1.2){
      draw(u,y,.052,h,steel,out+.052)
      draw(u,y-h*.18,w,.051,steel,out+.053)
    }
  }
  box(W/2,5.10,D/2,W,12.2,D,wall)
  box(W/2,.02,D/2,W+.10,.46,D+.10,grey)
  box(W/2,11.23,D/2,W,.12,D,'#838885')
  box(W/2,12.03,.14,W,1.84,.28,wall)
  box(.14,11.79,D/2,.28,1.2,D,stone)
  box(W/2,11.84,D-.14,W,1.3,.28,stone)
  // The east parapet has three actual openings above the hall.
  box(W-.14,12.86,D/2,.28,.47,D,stone)
  for(const [z0,z1] of [[0,4.03],[6.24,7.83],[10.14,11.14],[12.19,D]]){
    box(W-.14,11.96,(z0+z1)/2,.28,1.62,z1-z0,stone)
  }
  box(W+.02,5.77,10.06,.08,10.98,19.96,stone)
  if(detail){
    for(let k=1;k<14;k++)east(10.08,k*.794+.25,19.95,.024,joint,.065)
    for(let k=1;k<13;k++)east(k*1.55,5.75,.017,10.95,joint,.064)
  }
  // Ochre relief with a recessed auditorium window and the two top cut-outs.
  const frame=(z,y,width,height)=>box(W+.215,y,z,.44,height,width,rust)
  frame(10.06,7.04,5.67,1.71)
  frame(10.06,10.26,5.67,1.55)
  for(const z of [7.82,12.30])frame(z,8.69,1.19,1.59)
  box(W+.215,13.02,10.06,.44,.62,5.67,rust)
  for(const [a,c] of [[7.22,7.83],[10.14,11.14],[12.19,12.9]])
    box(W+.215,11.82,(a+c)/2,.44,1.82,c-a,rust)
  windowAt(east,10.06,8.69,3.35,1.64,.085)
  for(const [u,w] of [[5,2.05],[14.9,1.75],[18.1,2.63]])windowAt(east,u,8.61,w,1.73,.085)
  windowAt(east,4.99,4.94,2.04,1.42,.085)
  for(let j=0;j<7;j++)windowAt(east,7.63+j*1.76,4.87,j%2?.55:.8,j%2?.98:.56,.084)
  for(let j=0;j<5;j++)windowAt(east,7.8+j*2.36,1.46,1.64,2.48,.084)
  // Cobalt, floor-to-ceiling stairwell glazing and the pale projecting roof.
  box(W-.98,6.9,1.57,2.43,13.8,3.18,stone)
  east(1.56,7.05,2.19,11.75,black,.265)
  for(let j=0;j<8;j++)for(const k of [-1,1])
    east(1.56+k*.54,1.92+j*1.454,1.022,1.401,
      ['#102b52','#193d71','#203e65','#152e4e'][(j+(k>0?1:0))%4],.305,detail?2:0)
  if(detail){
    for(const z of [.46,1.56,2.66])east(z,7.02,.042,11.71,'#344957',.341,6)
    for(let j=0;j<=8;j++)east(1.56,1.196+j*1.454,2.22,.045,'#3e505e',.343,6)
    // Top-hung casements stand proud of the fixed cobalt glazing.
    for(const [z,y] of [[1.02,4.828],[2.10,9.19]]){
      const sill=y-.65,hinge=y+.65
      const corners=[[W+.35,hinge,z-.49],[W+.35,hinge,z+.49],
        [W+.61,sill,z+.49],[W+.61,sill,z-.49]]
      m.quad(pt(...corners[0]),pt(...corners[1]),pt(...corners[2]),pt(...corners[3]),'#284f78',2)
      for(let i=0;i<4;i++)beam(corners[i],corners[(i+1)%4],.021,'#374858')
    }
    for(const y of [6.65,7.5,9.98,10.83])east(10.06,y,5.65,.014,'#783c31',.449)
    for(const z of [7.93,9.41,10.90,12.39])
      for(const [y,h] of [[7.04,1.67],[10.26,1.50]])east(z,y,.012,h,'#7f3e32',.450)
  }
  box(W-1.28,13.91,1.55,4.52,.145,4.22,'#b1babf',6)
  // Glass vestibule below raised gold letters.
  box(W+.11,1.62,4.75,.44,3.24,3.37,'#878f94')
  for(const s of [-1,1]){
    east(4.77+s*.708,1.50,1.33,2.53,'#446475',.35,2)
    east(4.77+s*.135,1.32,.047,.80,'#cacccc',.411,6)
  }
  east(4.77,2.92,2.72,.39,blue,.35,2)
  box(W+.56,3.62,5.41,1.46,.73,5.36,'#d4d3cd')
  label(true,5.41,3.338,4.34,.57,1.308,'나눔의교회','#d4d3cd','#896421')
  for(const {x,width,depth,bottom,top,color} of entryBlocks)
    box(W+x,(bottom+top)*.5,stairZ,width,top-bottom,depth,color)
  // A separate sloping run reaches the north end of the front landing.
  const rampPoint=(x,z)=>pt(W+x,rampHeight(z),z)
  const {x0,x1,z0,z1}=ramp
  m.quad(rampPoint(x0,z0),rampPoint(x0,z1),rampPoint(x1,z1),rampPoint(x1,z0),'#aaa8a0')
  m.quad(rampPoint(x1,z0),rampPoint(x1,z1),pt(W+x1,-.14,z1),pt(W+x1,-.14,z0),grey)
  if(detail){
    for(const z of [.92,1.94,3.04]){
      const h=rampHeight(z)
      beam([W+1.12,h,z],[W+1.12,h+.855,z],.022,'#b6bfc0')
    }
    for(const h of [.39,.85])beam([W+1.12,-.036+h,.92],[W+1.12,.435+h,3.04],.025,'#cad0ce')
    box(W+.59,3.20,5.41,1.34,.07,5.21,'#999b94')
    for(const z of [4.04,6.73])box(W+.83,3.15,z,.18,.025,.18,'#f2eacb',3)
    // Rocks retain the soil around the paired clipped shrubs beside the entrance.
    for(const [z,r] of [[7.80,.56],[9.47,.68]]){
      const x=W+1.10
      box(x,.082,z,1.52,.29,1.58,'#665e51')
      for(let i=0;i<12;i++){
        const a=2*Math.PI*i/12,dx=Math.cos(a)*.78,dz=Math.sin(a)*.79,h=.25+.08*(i%3)
        m.obox(...pt(x+dx,h*.5-.04,z+dz),.39,h,.29,-Math.sin(a),Math.cos(a),
          ['#9e998a','#b0a995','#8e8b80'][i%3])
      }
      box(x,.53,z,.12,.88,.13,'#68503c')
      for(let i=0;i<12;i++)for(let j=0;j<6;j++){
        const point=(n,k)=>{
          const a=n*Math.PI/6+(k%2)*.09,b=(k/6-.5)*Math.PI
          return pt(x+r*Math.cos(a)*Math.cos(b),1.27+r*.89*Math.sin(b),z+r*Math.sin(a)*Math.cos(b))
        }
        const col=['#4b6542','#526f48','#5b774e','#577347'][(i+3*j)%4]
        const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1)
        if(j===0)m.tri(a,d,c,col)
        else if(j===5)m.tri(a,c,b,col)
        else m.quad(a,d,c,b,col)
      }
    }
    north(14.95,1.20,.48,.64,'#af302c',.086)
    north(14.95,1.24,.37,.40,'#b94439',.122)
    north(14.96,1.43,.23,.073,'#efe7dc',.155)
    north(15.09,1.20,.031,.111,'#cfccc2',.159,6)
  }
  // North entrance and taller rooftop core facing Chungui-ro.
  box(10.1,12.94,1.57,4.86,4.96,3.32,wall)
  box(10.1,15.49,1.57,5.02,.18,3.43,stone)
  box(10.53,17.28,1.05,.29,3.65,.30,'#bb2633',4)
  box(10.53,17.89,1.05,2.22,.28,.30,'#cf2636',4)
  // Exposed paired conduits turn along the north return in the parking-lot view.
  for(const [x,y] of [[14.88,4.24],[14.62,4.47]]){
    const path=[[x,12.94,-.12],[x,y+.18,-.12],[x-.18,y,-.12],[13.21,y,-.12]]
    for(let i=1;i<path.length;i++)beam(path[i-1],path[i],.043,'#9ea8a9')
    if(detail)for(const h of [5.38,8.19,11.0])north(x,h,.16,.054,'#798486',.12,6)
  }
  if(detail){
    north(13.21,4.56,.28,.46,'#626d70',.115)
    north(13.21,4.57,.23,.35,'#abb2ae',.145)
  }
  for(const y of [5.05,8.02]){
    windowAt(north,4.43,y,1.84,1.74)
    windowAt(north,2.40,y-.23,.78,.70)
  }
  for(const y of [1.17,5.11,9.18])windowAt(north,12.03,y,.63,.77)
  north(2.12,3.48,.49,.49,black)
  box(3.38,1.61,-.84,5.66,3.22,1.75,'#48615a',2)
  box(3.38,3.19,-.91,5.93,.64,2.03,'#b6a169',6)
  for(let j=0;j<5;j++)north(1.12+j*1.12,1.47,.065,2.77,'#bea170',1.742,6)
  if(detail){
    for(let j=0;j<4;j++){
      const x=1.68+j*1.12
      north(x,1.19,1.035,1.95,j===1||j===2?'#475c56':'#5d746b',1.72,2)
      north(x,2.57,1.035,.50,'#70847a',1.72,2)
    }
    north(3.38,2.25,5.65,.072,'#a58d59',1.746,6)
    north(3.38,.19,5.65,.085,'#8a805d',1.746,6)
    for(const x of [3.23,3.53])north(x,1.10,.033,.53,'#ded0ab',1.79,6)
    for(const x of [.53,6.23]){
      box(x,2.25,-.84,.043,.072,1.73,'#a58d59',6)
      box(x,1.53,-.93,.043,2.77,.062,'#ab9565',6)
    }
    box(3.38,2.855,-.93,5.85,.045,1.91,'#655d4c')
    box(3.38,3.535,-.91,5.96,.055,2.06,'#d6c490',6)
  }
  label(false,3.38,2.99,3.53,.45,1.942,'나눔의교회','#b6a169','#354f52')
  label(false,5.52,9.66,7.78,1.38,.11,'나눔의교회',wall,'#315673')
  north(10.07,10.41,.69,1.38,'#4382a7',.103)
  north(9.55,10.25,.47,1.14,'#6c9573',.11)
  north(10.03,10.39,.078,.86,wall,.14)
  north(10.03,10.56,.50,.08,wall,.14)
  // Outdoor steel stair. Two flights turn around a landing at the southeast corner.
  for(const side of [16.55,19.60])box(side,1.96,16.2,.108,4.19,.11,orange)
  box(18.22,1.92,17.62,4.25,.19,1.34,orange)
  box(16.13,3.9,13.99,1.46,.18,1.8,orange)
  box(15.86,5.99,13.95,1.56,.11,2.04,grey)
  east(13.94,4.95,1.2,2.1,blue,.10,2)
  for(const s of [-1,1]){
    const x=s<0?19.54:17.07,z=s<0?13.54:17.02
    const y=s<0?.02:1.98,dir=s<0?1:-1
    for(const hand of [-.61,.61]){
      beam([x+hand,y,z],[x+hand,y+1.97,z+3.5*dir],.089,orange)
      beam([x+hand,y+1.02,z],[x+hand,y+2.99,z+3.5*dir],.039,orange)
    }
    for(let i=0;i<11;i++){
      const t=(i+.5)/11
      box(x,y+1.96*t,z+3.5*t*dir,1.27,.137,.332,orange)
      if(detail)for(const hand of [-.61,.61])box(x+hand,y+.51+1.96*t,z+3.5*t*dir,.034,1,.034,'#ea8541')
    }
  }
  // The inclined outer flight and its landing enclose a triangular store.
  for(const x of [18.96,20.12]){
    const tri=[pt(x,-.12,13.59),pt(x,-.12,17.05),pt(x,1.84,17.05)]
    if(x>20)tri.reverse()
    m.tri(tri[0],tri[1],tri[2],'#c85c2a')
  }
  box(19.53,.84,17.61,1.165,1.98,1.15,'#ce612c')
  box(15.96,6.09,13.94,1.78,.091,2.11,'#d9d7ce')
  if(!detail)return
  for(let j=0;j<12;j++){
    const z=13.78+j*.277,h=(z-13.59)*.566
    box(20.133,h*.50-.075,z,.018,h+.095,.017,'#a7512d')
  }
  box(20.126,.85,17.62,.047,1.71,.87,'#414e55')
  box(20.155,.84,17.62,.017,1.59,.76,'#849398')
  box(20.174,.91,17.90,.018,.117,.032,'#bfc8c8',6)
  box(20.137,.92,16.51,.025,.51,.59,'#5a6367')
  box(20.156,.92,16.51,.015,.434,.518,'#afc0c0',2)
  for(const z of [16.37,16.58])box(20.169,.91,z,.013,.267,.133,'#deddd1')
  for(const side of [1.83,18.24]){
    const n=side>10?9:4
    for(let i=0;i<n;i++){
      const x=(side>10?.58:4.78)+i*1.53,z=side
      const a=pt(x,13.18,z-1.09),c=pt(x+1.5,13.18,z-1.09)
      const d=pt(x+1.5,12.71,z+1.1),e=pt(x,12.71,z+1.1)
      m.quad(a,e,d,c,'#334e68',1)
      m.beam(a,e,.025,'#b4b9bc',6);m.beam(a,c,.023,'#b4b9bc',6)
    }
  }
  // Rail-trail elevation in the supplied photo. The high windows are
  // recessed behind a long sunshade and an open balustrade.
  for(let i=0;i<4;i++)box(.02,1.76,2.9+i*4.5,.13,1.22,1.57,blue,2)
  box(W/2,9.64,D+.03,W-1.28,2.29,.09,'#30383d',2)
  box(W/2,8.63,D+.28,W-.56,.29,.62,stone)
  box(W/2,10.82,D+.59,W+.27,.13,1.22,'#454941',6)
  for(let i=0;i<=9;i++){
    const x=.67+i*(W-1.34)/9
    box(x,9.73,D+.12,.12,2.10,.14,'#a3a099')
    if(detail)box(x,9.15,D+.5,.045,.86,.048,grey,6)
  }
  box(W/2,9.52,D+.5,W-1.2,.063,.063,grey,6)
  box(5.15,11.68,D+.09,9.98,1.34,.19,'#262d32')
  sign(pt(.27,11.08,D+.196),pt(10.02,11.08,D+.196),pt(10.02,12.27,D+.196),pt(.27,12.27,D+.196),'나눔의교회','#24282b','#eee8d6')
  for(const x of [.18,W-.18])box(x,6.07,D+.075,.13,12.18,.16,'#bab6ad')
  if(detail){
    for(let i=0;i<4;i++)box(-.018,9.1,11.3+i*2.28,.058,1.24,1.57,'#404949',2)
    for(let i=1;i<=5;i++)box(i*W/6,4.34,D+.014,.025,8.23,.036,'#d4d2c9')
  }
}
