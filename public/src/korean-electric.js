// First-generation IONIQ 6 and three-row EV9. Wheel meshes are drawn separately.
import {tint} from './mesh.js'

const dark='#161b20',seal='#242a2e',alloy='#b6c0c5',glass='#334752',up=[0,1,0]
const mix=(a,b,f)=>a+(b-a)*f,unit=f=>Math.min(1,Math.max(0,f))
function at(rows,t){
  let i=1
  while(i<rows.length-1&&rows[i][0]<t)i++
  const a=rows[i-1],b=rows[i],f=unit((t-a[0])/(b[0]-a[0]))
  return a.slice(1).map((n,j)=>mix(n,b[j+1],f))
}
function panel(m,p,n,c,material=0){
  for(let j=1;j<p.length-1;j++){
    const [a,b,d]=[p[0],p[j],p[j+1]]
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],ex=d[0]-a[0],ey=d[1]-a[1],ez=d[2]-a[2]
    const x=dy*ez-dz*ey,y=dz*ex-dx*ez,z=dx*ey-dy*ex
    if(x*x+y*y+z*z<1e-18)continue
    if(x*n[0]+y*n[1]+z*n[2]>=0)m.tri(a,b,d,c,material)
    else m.tri(a,d,b,c,material)
  }
}
function lampFrame(m,shape,point,n,layers){
  const cx=shape.reduce((a,b)=>a+b[0],0)/shape.length,cy=shape.reduce((a,b)=>a+b[1],0)/shape.length
  let outside
  for(const [scale,depth,color,mat] of layers){
    const inside=shape.map(([x,y])=>point(mix(cx,x,scale),mix(cy,y,scale),depth))
    if(outside)for(let j=0;j<inside.length;j++){
      const k=(j+1)%inside.length
      panel(m,[outside[j],outside[k],inside[k],inside[j]],n,color,mat)
    }
    outside=inside
  }
  const [,d,c,mat]=layers.at(-1)
  for(let j=0;j<outside.length;j++)panel(m,[point(cx,cy,d),outside[j],outside[(j+1)%outside.length]],n,c,mat)
}
function outline(m,path,point,n,thick,lift,c,mat=0){
  // Sample the actual panel, including the curve around the wheel opening.
  const q=[]
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.051))
    for(let j=0;j<count;j++)q.push([mix(a[0],b[0],j/count),mix(a[1],b[1],j/count)])
  }
  q.push(path.at(-1))
  const rings=q.map(([x,y],i)=>{
    const a=q[Math.max(0,i-1)],b=q[Math.min(q.length-1,i+1)]
    const dx=b[0]-a[0],dy=b[1]-a[1],k=thick/(Math.hypot(dx,dy)||1)
    return [point(x-dy*k,y+dx*k,lift),point(x+dy*k,y-dx*k,lift)]
  })
  for(let i=1;i<rings.length;i++)panel(m,[rings[i-1][0],rings[i][0],rings[i][1],rings[i-1][1]],n,c,mat)
}
function pixels(m,point,n,start,end,count,w,h,d,col,mat){
  for(let i=0;i<count;i++){
    const t=count===1?.5:i/(count-1),x=mix(start[0],end[0],t),y=mix(start[1],end[1],t)
    panel(m,[point(x-w,y-h,d),point(x+w,y-h,d),point(x+w,y+h,d),point(x-w,y+h,d)],n,col,mat)
  }
}
// Station (-1 ... +1), plan width, centre height, shoulder height.
const sedanHull=[[-1,.835,.705,.695],[-.94,.913,.755,.770],[-.84,.967,.806,.853],[-.65,.997,.866,.929],
  [-.52,.991,.920,.944],[-.38,.98,.962,.952],[-.12,.97,.978,.957],[.12,.967,.978,.963],
  [.38,.985,.988,.995],[.56,1,1.00,1.023],[.73,.987,.996,1.023],[.86,.961,.982,.995],[1,.889,.924,.935]]
const suvHull=[[-1,.943,1.037,1.028],[-.93,.974,1.082,1.108],[-.73,.988,1.119,1.151],[-.54,1,1.149,1.165],
  [-.36,.978,1.171,1.142],[-.11,.972,1.128,1.122],[.19,.972,1.131,1.128],[.397,.979,1.164,1.158],
  [.59,1,1.189,1.203],[.78,.994,1.189,1.203],[.94,.975,1.178,1.179],[1,.951,1.161,1.148]]
// Cabin top, roof half-width and beltline half-width describe a streamliner or a full-height 3-row cabin.
const sedanRoof=[[-.488,.910,.763,.790],[-.45,.977,.755,.808],[-.36,1.128,.731,.82],[-.24,1.309,.673,.824],
  [-.139,1.418,.634,.826],[-.044,1.471,.616,.824],[.077,1.495,.612,.82],[.189,1.483,.616,.816],
  [.286,1.450,.628,.814],[.397,1.375,.651,.809],[.508,1.281,.673,.801],[.62,1.169,.711,.787],[.735,1.045,.748,.774],[.778,1.001,.756,.768]]
const suvRoof=[[-.449,1.141,.818,.85],[-.393,1.274,.795,.858],[-.277,1.565,.754,.866],[-.213,1.678,.725,.867],
  [-.123,1.710,.716,.87],[.132,1.718,.714,.869],[.403,1.719,.719,.867],[.644,1.714,.731,.867],
  [.801,1.69,.750,.86],[.876,1.608,.770,.854],[.941,1.387,.803,.842],[.985,1.187,.826,.837]]

function body(m,color,car,suv){
  const {spec,plates}=car,L=spec.length/2-.029,H=spec.width/2,r=spec.radius,arch=r+(suv?.065:.045)
  const hull=suv?suvHull:sedanHull,cabin=suv?suvRoof:sedanRoof
  const bottom=suv?.229:.187,axles=[-spec.axleFront,spec.axleRear]
  const archY=x=>suv?r+arch*at([[0,1],[.38,.98],[.69,.840],[.89,.581],[1,.225]],x)[0]:r+arch*Math.sqrt(Math.max(0,1-x*x))
  const low=t=>{
    const x=Math.min(...axles.map(a=>Math.abs(t*L-a)))/arch
    return x<=1.000001?archY(Math.min(1,x)):bottom
  }
  const width=t=>H*at(hull,t)[0]
  const wrap=(t,u)=>t*L-Math.sign(t)*(t<0?(suv?.162:.300):(suv?.095:.217))*Math.abs(u)**(suv?4.2:2.7)*unit((Math.abs(t)-.74)/.26)**1.60
  const roofY=(t,x)=>{
    const [,height,lip]=at(hull,t),u=Math.abs(x),crown=Math.max(lip,low(t)+.072)
    return u<.82?mix(height,crown,Math.pow(u/.82,suv?2.9:1.86)):mix(crown,Math.max(crown-.055,low(t)+.018),Math.pow((u-.82)/.18,1.7))
  }
  const top=(t,u,d=0)=>[width(t)*u,roofY(t,u)+d,wrap(t,u)]
  const bands=[0,.16,.39,.61,.835,1]
  const side=(s,t,y,offset=0)=>{
    const lo=low(t),f=unit((y-lo)/(roofY(t,1)-lo)),cut=1-unit((lo-bottom)/.2)*.97
    const taper=suv?at([[0,.925],[.16,.964],[.39,.986],[.61,.969],[.835,1],[1,1]],f)[0]:
      at([[0,.889],[.16,.953],[.39,.974],[.61,.993],[.835,1],[1,1]],f)[0]
    const u=mix(1,taper,cut)
    return [s*(width(t)*u+offset),y,wrap(t,u)]
  }
  const end=(dir,u,y,d=0)=>[width(dir)*u,y,wrap(dir,u)+dir*d]
  const z=new Set(hull.map(row=>row[0]))
  for(const axle of axles){
    const add=d=>z.add((axle+d)/L)
    for(let i=0;i<=20;i++)add(arch*Math.cos(i*Math.PI/20))
    if(suv)for(const frac of [.38,.69,.89]){add(arch*frac);add(-arch*frac)}
    add(-arch-.004);add(arch+.004)
  }
  const ts=[...z].sort((a,b)=>a-b),us=[0,.34,.58,.76,.82,.906,.968,1]
  for(const s of [-1,1]){
    for(let i=1;i<ts.length;i++){
      const a=ts[i-1],b=ts[i]
      for(let k=1;k<us.length;k++){
        const q=s*us[k-1],w=s*us[k]
        panel(m,[top(a,q),top(b,q),top(b,w),top(a,w)],up,color,1)
      }
      const skin=(t,f)=>side(s,t,mix(low(t),roofY(t,1),f))
      for(let k=1;k<bands.length;k++)panel(m,[skin(a,bands[k-1]),skin(b,bands[k-1]),skin(b,bands[k]),skin(a,bands[k])],
        [s,0,0],k===1?(suv?seal:tint(color,.70)):color,k===1&&suv?0:1)
    }
    for(const axle of axles){
      const hoop=(x,d)=>{const p=side(s,(axle+x*arch)/L,archY(Math.abs(x)));return [p[0]-s*d,p[1],p[2]]}
      for(let j=0;j<20;j++){
        const a=Math.cos(j*Math.PI/20),b=Math.cos((j+1)*Math.PI/20)
        const i=hoop(a,.26),k=hoop(b,.26)
        panel(m,[hoop(a,0),hoop(b,0),k,i],[0,-Math.sin((j+.5)*Math.PI/20),-a],'#191c1f')
        panel(m,[[s*(spec.track/2-.15),bottom,axle],i,k],[s,0,0],dark)
        if(suv){
          const rim=(x,outer)=>{
            const t=(axle+x*(arch+(outer?.082:0)))/L
            const y=archY(Math.abs(x))+(outer?.067:.001)
            return [s*(width(t)+(outer?.027:.023)),y,wrap(t,1)]
          }
          panel(m,[rim(a,false),rim(b,false),rim(b,true),rim(a,true)],[s,0,0],seal)
          panel(m,[rim(a,false),hoop(a,0),hoop(b,0),rim(b,false)],[0,-1,-a],dark)
          if(j===0||j===19){
            const x=j===0?1:-1,i=rim(x,false),o=rim(x,true)
            panel(m,[[i[0],bottom,i[2]],i,o,[o[0],bottom,o[2]]],[s,0,0],seal)
          }
        }
      }
      for(const dir of [-1,1]){
        const a=hoop(dir,0),b=hoop(dir,.26)
        panel(m,[[a[0],bottom,a[2]],a,b,[b[0],bottom,b[2]]],[0,0,-dir],dark)
      }
    }
    for(const dir of [-1,1]){
      for(let j=1;j<us.length;j++)for(let k=1;k<bands.length;k++){
        const point=(u,f)=>Math.abs(u)===1?side(s,dir,mix(bottom,roofY(dir,u),f)):end(dir,u,mix(bottom,roofY(dir,u),f))
        const a=s*us[j-1],b=s*us[j],c=bands[k-1],d=bands[k]
        panel(m,[point(a,c),point(b,c),point(b,d),point(a,d)],[0,0,dir],k===1?seal:color,k===1?0:1)
      }
    }
  }
  m.box(0,bottom+.008,0,spec.width*.74,.049,spec.length-.63,dark)
  const roof=(t,u,d=0)=>{
    const [h,w]=at(cabin,t),low=roofY(t,w*u/width(t))+.004
    const nominal=h-(suv?.036:.046)*Math.pow(Math.abs(u),2.4)
    return [w*u,mix(Math.max(low,nominal),nominal,unit((t-cabin[0][0])/.13))+d,t*L]
  }
  const window=(s,t,f,d=0)=>{
    const [,w,base]=at(cabin,t),low=roofY(t,base/width(t))+.004
    return [s*(mix(base,w,f)+.018*Math.sin(f*Math.PI)+d),mix(low,roof(t,1)[1],f),L*t]
  }
  const wind=suv?[-.422,-.215,.84,.972]:[-.458,-.167,.385,.739]
  const doors=suv?[-.376,.036,.087,.445,.488,.848]:[-.407,.078,.108,.434,.459,.647]
  const rows=[...new Set([...cabin.map(r=>r[0]),...wind,...doors])].sort((a,b)=>a-b)
  for(let j=1;j<rows.length;j++)for(const s of [-1,1]){
    const a=rows[j-1],b=rows[j],t=(a+b)/2
    const isWind=t>wind[0]&&t<wind[1]||t>wind[2]&&t<wind[3]
    for(const [lo,hi] of [[0,.47],[.47,.79],[.79,.941],[.941,.965],[.965,1]]){
      const gl=isWind&&hi<=.941,trim=isWind&&lo===.941,sunroof=suv&&!isWind&&hi<=.79&&t>-.123&&t<.645
      panel(m,[roof(a,s*lo),roof(b,s*lo),roof(b,s*hi),roof(a,s*hi)],up,gl||sunroof?glass:trim?dark:color,gl||sunroof?2:trim?0:1)
    }
    const pane=t>doors[0]&&t<doors[1]||t>doors[2]&&t<doors[3]||t>doors[4]&&t<doors[5]
    const pillar=t>doors[0]&&t<doors[5]&&!pane
    for(const [lo,hi] of [[0,.033],[.033,.070],[.070,.57],[.57,.936],[.936,.966],[.966,1]]){
      const gl=pane&&lo>=.070&&hi<=.936,trim=lo===.033||lo===.936
      panel(m,[window(s,a,lo),window(s,b,lo),window(s,b,hi),window(s,a,hi)],[s,.3,0],
        gl?glass:pillar||trim?dark:color,gl?2:pillar||trim?0:1)
    }
  }
  for(const s of [-1,1])for(const t of [cabin[0][0],cabin.at(-1)[0]]){
    const [,w]=at(cabin,t)
    for(const [l,rgt] of [[0,.47],[.47,.79],[.79,.941],[.941,1]]){
      panel(m,[top(t,s*l*w/width(t)),roof(t,s*l),roof(t,s*rgt),top(t,s*rgt*w/width(t))],[0,0,Math.sign(t)],color,1)
    }
  }
  for(const s of [-1,1]){
    const fp=(x,y,d=0)=>end(-1,x*s,y,d),rp=(x,y,d=0)=>end(1,x*s,y,d)
    const sp=(t,y,d=0)=>side(s,t,y,d),deck=(u,t,d=0)=>top(t,s*u,d)
    const front=[0,0,-1],rear=[0,0,1],out=[s,0,0]
    const frontSeam=suv?[[-.353,1.138],[-.347,.809],[-.326,.541],[-.281,.338],[-.22,.309],[.065,.309],[.071,.785],[.065,1.134]]:
      [[-.383,.946],[-.379,.788],[-.349,.525],[-.304,.352],[-.233,.294],[.063,.294],[.095,.643],[.095,.966]]
    const rearSeam=suv?[[.065,1.134],[.071,.785],[.065,.309],[.234,.309],[.293,.432],[.32,.631],[.391,.831],[.447,.987],[.471,1.151]]:
      [[.095,.966],[.095,.643],[.063,.294],[.246,.304],[.304,.439],[.348,.586],[.434,.775],[.474,.927],[.466,.979]]
    outline(m,frontSeam,sp,out,.0045,.011,'#363d40')
    outline(m,rearSeam,sp,out,.0045,.011,'#363d40')
    for(const [t,y] of suv?[[.000,1.043],[.365,1.066]]:[[.027,.908],[.358,.931]]){
      const shape=[[t-.040,y-.011],[t-.034,y-.020],[t+.023,y-.021],[t+.038,y-.009],[t+.038,y+.010],[t+.028,y+.018],[t-.027,y+.018],[t-.040,y+.006]]
      lampFrame(m,shape,sp,out,[[1,.016,dark,0],[.93,.022,'#40474c',0],[.80,.030,color,1]])
      outline(m,[[t-.028,y+.008],[t+.024,y+.009]],sp,out,.0025,.032,alloy,6)
    }
    const mz=suv?-.883:-.759,my=suv?1.239:1.065,mx=H+.035
    m.beam([s*(mx-.173),my-.086,mz+.096],[s*(mx-.031),my-.022,mz],.023,dark)
    const mirrorForm=[[-.102,-.024],[-.070,-.054],[.066,-.050],[.119,-.020],[.112,.025],[.073,.050],[-.050,.049],[-.106,.017]]
    const mirror=(x,y,d)=>[s*(mx+x),my+y,mz+d]
    const rows=[[-.112,.35],[-.066,.82],[.006,1],[.064,.92]]
    for(let i=1;i<rows.length;i++)for(let j=0;j<mirrorForm.length;j++){
      const k=(j+1)%mirrorForm.length,p=(i,j)=>mirror(mirrorForm[j][0]*rows[i][1],mirrorForm[j][1]*rows[i][1],rows[i][0])
      const [x,y]=mirrorForm[j],ny=y+mirrorForm[k][1]
      panel(m,[p(i-1,j),p(i-1,k),p(i,k),p(i,j)],[s*(x+mirrorForm[k][0]),ny,-.04],ny<-.02?seal:color,ny<-.02?0:1)
    }
    lampFrame(m,mirrorForm,(x,y,d)=>mirror(x*.92,y*.92,.064+d),rear,[[1,0,seal,0],[.87,.003,dark,0],[.82,.007,'#a6b7c1',6]])
    if(suv){
      // Staggered cubes run down the straight outer face. The upper luminous
      // line returns inboard across the closed nose panel.
      lampFrame(m,[[.732,.635],[.858,.549],[.952,.596],[.974,.975],[.932,1.032],[.755,.981]],fp,front,
        [[1,.014,dark,0],[.936,.023,'#353f46',2],[.80,.017,'#202b32',2]])
      for(let row=0;row<3;row++)for(let col=0;col<2;col++){
        const x=.808+.065*col,y=.741+.082*row
        lampFrame(m,[[x-.026,y-.029],[x+.028,y-.024],[x+.028,y+.028],[x-.025,y+.031]],fp,front,
          [[1,.031,alloy,6],[.86,.035,'#45565f',0],[.64,.043,'#dfeff4',5]])
      }
      const frontTrace=[[.341,.970],[.569,.980],[.757,.984],[.882,1.017],[.934,.998],[.936,.813],[.919,.658],[.889,.633]]
      outline(m,frontTrace,fp,front,.012,.045,'#dbf4ff',3)
      const lower=[[.209,.324],[.751,.319],[.921,.375],[.941,.495],[.779,.568],[.602,.445],[.13,.431]]
      lampFrame(m,lower,fp,front,[[1,.007,seal,0],[.94,.019,'#3d4347',0],[.79,.016,dark,0]])
      for(let j=0;j<3;j++)outline(m,[[.229,.351+j*.020],[.576,.353+j*.020]],fp,front,.004,.026,'#515b60')
      outline(m,[[.013,.273],[.545,.273],[.841,.291]],fp,front,.014,.030,'#819098',6)
      // Air carries a woven pixel pattern. Each facet sits on the painted nose panel.
      for(let col=0;col<5;col++)for(let row=0;row<3;row++){
        const x=.494+.045*col,y=.871+.032*row-.045*(1-col/4)
        if(col+row<2)continue
        panel(m,[fp(x-.014,y-.006,.016),fp(x+.011,y-.006,.016),fp(x+.015,y+.006,.016),fp(x-.009,y+.006,.016)],front,tint(color,1.14),1)
      }
      const upper=[[-.832,.15],[-.722,.33],[-.549,.50],[-.429,.59]]
      outline(m,upper.map(([t,u])=>[u,t]),deck,up,.0049,.010,tint(color,.70),1)
      const doorBlade=[[-.347,.322],[-.286,.273],[.312,.273],[.345,.383],[.154,.363],[-.132,.362]]
      lampFrame(m,doorBlade,sp,out,[[1,.012,seal,0],[.94,.019,'#454d50',0],[.87,.022,'#767e80',6]])
      // The rear lamp climbs the D-pillar and forks out onto the tailgate.
      const cap=(t,u,d)=>{
        const p=roof(t,s*u,d)
        p[2]+=.018+d*.6
        return p
      }
      // Run the spine down the actual hatch surface. Below the glass it wraps
      // onto the stamped metal before meeting the horizontal light branches.
      const spine=[[.804,.982],[.842,.988],[.874,.989],[.900,.991],[.934,.992],[.962,.990],[.980,.985]]
      const ribbon=(w,d,c,mat)=>{
        const spans=spine.map(([t,u])=>[cap(t,u-w,d),cap(t,u+w,d)])
        spans.push([rp(.895-w,1.130,d+.022),rp(.895+w,1.130,d+.022)])
        spans.push([rp(.919-w,1.073,d+.022),rp(.919+w,1.073,d+.022)])
        for(let j=1;j<spans.length;j++)panel(m,[spans[j-1][0],spans[j-1][1],spans[j][1],spans[j][0]],[s*.32,.36,1],c,mat)
      }
      ribbon(.044,.009,'#39292f',0)
      ribbon(.019,.021,'#e23440',4)
      const branches=[[.460,.999],[.592,1.044],[.814,1.110],[.923,1.096],[.922,.956],[.881,.900]]
      outline(m,branches,rp,rear,.035,.021,'#44252b')
      outline(m,branches,rp,rear,.015,.036,'#eb3541',4)
      outline(m,[[.919,1.046],[.794,1.030],[.688,.998]],rp,rear,.010,.038,'#ec3c41',4)
      outline(m,[[.032,.298],[.601,.299],[.788,.332],[.912,.405]],rp,rear,.022,.033,'#8e989c',6)
      pixels(m,rp,rear,[.696,.468],[.879,.470],8,.010,.013,.024,'#bc3541',4)
      const rail=[[.684,1.727,-.29],[.725,1.749,.02],[.732,1.754,1.16],[.749,1.728,1.71]]
      for(let i=1;i<rail.length;i++){
        const p=(j,d,h)=>[s*(rail[j][0]+d),rail[j][1]+h,rail[j][2]]
        panel(m,[p(i-1,-.022,0),p(i-1,.022,0),p(i,.022,0),p(i,-.022,0)],up,'#899195',6)
        panel(m,[p(i-1,.022,0),p(i,.022,0),p(i,.022,-.025),p(i-1,.022,-.025)],out,seal)
      }
      for(const z of [-.21,.72,1.56])m.box(s*.727,1.712,z,.071,.055,.14,dark)
      const peak=[[0,.794],[.69,.797],[.94,.804],[.954,.869],[.721,.884],[0,.891]]
      const wing=(u,t,d)=>[s*u*.845,1.695-.080*u*u-.22*(t-.79)+d,t*L]
      lampFrame(m,peak,wing,up,[[1,.007,dark,0],[.967,.025,color,1]])
    }else{
      // Twenty-two separate pixels across each side form the original CE tail strip.
      const band=[[.001,.822],[.416,.826],[.754,.843],[.954,.876],[.959,.929],[.746,.905],[.417,.889],[.001,.885]]
      lampFrame(m,band,rp,rear,[[1,.008,'#292b35',0],[.95,.020,'#582b37',0]])
      const segments=[[.012,.848,.455,.852,12],[.488,.856,.727,.865,7],[.759,.868,.93,.887,5]]
      for(const [x0,y0,x1,y1,count] of segments){
        pixels(m,rp,rear,[x0,y0],[x1,y1],count,.012,.010,.029,'#eb3343',4)
        pixels(m,rp,rear,[x0,y0+.021],[x1,y1+.021],count,.012,.007,.030,'#ce3842',4)
      }
      const light=[[.555,.621],[.673,.635],[.902,.701],[.957,.756],[.918,.785],[.746,.737],[.569,.682]]
      lampFrame(m,light,fp,front,[[1,.009,seal,0],[.945,.019,'#68767b',6],[.857,.023,'#34424a',2]])
      for(let j=0;j<3;j++){
        const x=.650+j*.087,y=.670+j*.025
        lampFrame(m,[[x-.030,y-.014],[x+.030,y-.006],[x+.030,y+.022],[x-.030,y+.016]],fp,front,
          [[1,.028,alloy,6],[.80,.033,'#cedfe7',5]])
      }
      pixels(m,fp,front,[.586,.661],[.914,.751],12,.011,.007,.041,'#e1f6fa',3)
      const grille=[[.018,.288],[.537,.288],[.785,.330],[.855,.383],[.638,.458],[.451,.392],[.012,.381]]
      lampFrame(m,grille,fp,front,[[1,.008,seal,0],[.929,.019,'#424a52',0],[.779,.013,dark,0]])
      outline(m,[[.06,.323],[.406,.323],[.530,.327]],fp,front,.008,.023,'#626b70')
      for(const dir of [-1,1]){
        const point=dir<0?fp:rp,n=dir<0?front:rear
        const [x,y]=dir<0?[.867,.431]:[.870,.492]
        lampFrame(m,[[x-.045,y-.09],[x+.031,y-.078],[x+.051,y+.079],[x-.026,y+.112]],point,n,
          [[1,.014,dark,0],[.86,.024,'#515a5f',0]])
        pixels(m,point,n,[x,y-.055],[x+.009,y+.057],4,.019,.011,.03,dir<0?alloy:'#bf3c43',dir<0?6:4)
      }
      // Small fixed rear-window spoiler, its supports, and a separate ducktail at the body edge.
      for(const [t,width,height,depth] of [[.658,.734,1.198,.17],[.925,.805,1.004,.122]]){
        const wing=(u,v,d)=>[s*u*width,height-.048*u*u+.029*v+d,t*L+v*depth]
        for(const [a,b] of [[0,.34],[.34,.72],[.72,1]]){
          panel(m,[wing(a,-.43,0),wing(b,-.43,0),wing(b,.48,.012),wing(a,.48,.012)],up,t>.8?color:'#272f35',t>.8?1:0)
          panel(m,[wing(a,.48,.012),wing(b,.48,.012),wing(b,.48,-.024),wing(a,.48,-.024)],rear,seal)
        }
        if(t<.8){
          for(const u of [.56,.90]){
            const upper=wing(u,.26,-.019),lower=roof(t-.004,s*u*.97)
            const outer=[upper,[upper[0],upper[1]-.004,upper[2]-.057],
              [lower[0],lower[1]-.025,lower[2]-.065],[lower[0],lower[1]-.025,lower[2]+.034]]
            panel(m,outer,out,seal)
            panel(m,outer.map(([x,y,z])=>[x-s*.043,y,z]),[-s,0,0],dark)
            m.beam(outer[0],outer[3],.013,seal)
          }
          const edgeA=wing(1,-.43,0),edgeB=wing(1,.48,.012)
          panel(m,[edgeA,edgeB,[edgeB[0],edgeB[1]-.031,edgeB[2]],[edgeA[0],edgeA[1]-.020,edgeA[2]]],out,seal)

          const linePoint=(x,y,d)=>[s*x*width,height-.036*x*x+y,t*L+depth*.48+d]
          pixels(m,linePoint,rear,[.014,-.008],[.778,-.008],19,.013,.006,.008,'#ed3843',4)
        }else{
          for(const [lo,hi] of [[0,.34],[.34,.72],[.72,1]]){
            const foot=(u,v)=>top(t+v*depth/L,u*width*s/(H*at(hull,t+v*depth/L)[0]),.001)
            panel(m,[wing(lo,-.43,0),wing(hi,-.43,0),foot(hi,-.57),foot(lo,-.57)],up,color,1)
            panel(m,[wing(lo,.48,-.024),wing(hi,.48,-.024),foot(hi,.53),foot(lo,.53)],rear,color,1)
          }
          panel(m,[wing(1,-.43,0),wing(1,.48,.012),wing(1,.48,-.047),wing(1,-.43,-.043)],out,color,1)
        }
      }
      const sill=[[-.370,.244],[-.310,.194],[.304,.203],[.378,.309],[.299,.302],[-.189,.294]]
      lampFrame(m,sill,sp,out,[[1,.012,seal,0],[.957,.019,'#42484b',0],[.81,.022,'#60686b',6]])
      outline(m,[[-.337,.685],[-.13,.662],[.088,.651],[.326,.672],[.426,.702]],sp,out,.004,.007,tint(color,.88),1)
      outline(m,[[.001,.283],[.582,.285],[.751,.308],[.888,.361]],rp,rear,.015,.025,'#626c72')
    }
  }
  for(const [y,z] of [[plates[0],plates[1]],[plates[2],plates[3]]]){
    const d=Math.sign(z)
    m.box(0,y,z-d*.017,.552,.141,.026,seal)
    m.box(0,y,z-d*.002,.520,.110,.004,'#eeede6')
  }
}

function electric(name,make,year,spec,front,rear,tuning,mass,hood,suv){
  const data={name,make,year,spec,plates:[front,-spec.length/2,rear,spec.length/2],tuning,mass,hood}
  return {...data,build:(mesh,color)=>body(mesh,color,data,suv)}
}
export const koreanElectric={
  ioniq6:electric('아이오닉 6','현대','2022 · CE',
    {length:4.855,width:1.880,height:1.495,axleFront:1.486,axleRear:1.464,track:1.628,radius:.349},
    .502,.530,[55,6.9,1.04],1970,1.42,false),
  ev9:electric('EV9','기아','2023 · MV',
    {length:5.010,width:1.980,height:1.755,axleFront:1.595,axleRear:1.505,track:1.698,radius:.394},
    .551,.608,[51,6.35,.94],2480,1.71,true)
}
