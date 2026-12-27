// Urus Performante body and glass stations. The hard shoulder continues from
// the nose through both doors and steps up into the rear quarter panel.
import {tint} from './mesh.js'

export const urusHull=[
  [-1,.899,.861,.810],[-.94,.955,.893,.851],[-.82,.981,.929,.927],
  [-.64,1,.984,.992],[-.48,.986,1.039,1.024],[-.38,.973,1.066,1.007],
  [-.19,.958,1.049,.996],[.06,.959,1.063,1.017],[.31,.976,1.103,1.064],
  [.49,.997,1.126,1.128],[.64,1,1.139,1.166],[.805,.982,1.143,1.149],
  [.93,.954,1.113,1.115],[1,.909,1.082,1.086]]
export const urusCabin=[
  [-.437,1.046,.811,.846],[-.39,1.147,.781,.845],[-.249,1.400,.706,.862],
  [-.155,1.546,.655,.863],[-.045,1.602,.640,.864],[.108,1.618,.637,.857],
  [.258,1.614,.650,.854],[.394,1.582,.662,.851],[.507,1.515,.686,.854],
  [.607,1.421,.716,.849],[.735,1.277,.770,.839],[.850,1.133,.801,.827]]

const dark='#191d20',carbon='#2a2d30',chrome='#949da2',red='#ed3640',white='#e1f6ff'
const vent=[[1,.009,dark,0],[.943,.025,'#42474c',0],[.812,.014,'#141719',0]]
export function buildUrusDetails(m,color,g){
  const {spec,half,base,arch,axles,side,top,end,face,line,inset,ring}=g
  const up=[0,1,0],rear=[0,0,1],front=[0,0,-1]
  for(const s of [-1,1]){
    const out=[s,0,0],sp=(t,y,d=0)=>side(s,t,y,d)
    const fp=(x,y,d=0)=>end(-1,s*x,y,d),rp=(x,y,d=0)=>end(1,s*x,y,d)
    const deck=(u,t,d=0)=>top(t,s*u,d)
    // Carbon wheel arch extensions run vertically off the sill and over a flattened crown.
    for(const axle of axles){
      const curve=(j,outer)=>{
        const a=Math.PI*j/24,rr=arch+(outer?.085:0)
        const z=axle+Math.cos(a)*rr,t=z/half
        let y=spec.radius+Math.sin(a)*rr
        if(outer)y=Math.min(spec.radius+rr*.938,y+.019)
        return sp(t,y,outer?.020:.027)
      }
      for(let j=0;j<24;j++){
        face(m,[curve(j,false),curve(j+1,false),curve(j+1,true),curve(j,true)],out,j>4&&j<20?'#303438':carbon)
      }
      for(const dir of [-1,1]){
        const z0=(axle+arch*dir)/half,z1=(axle+(arch+.085)*dir)/half
        face(m,[sp(z0,base,.018),sp(z0,spec.radius,.028),sp(z1,spec.radius+.019,.020),sp(z1,base,.018)],out,carbon)
      }
    }
    const skirt=[[-.392,.265],[-.329,.215],[.349,.219],[.384,.326],[.246,.298],[-.192,.322]]
    inset(m,skirt,sp,out,[[1,.016,carbon,0],[.95,.032,'#32383b',0],[.75,.036,dark,0]])
    const frontDoor=[[-.361,1.004],[-.369,.803],[-.350,.521],[-.278,.332],[-.224,.311],[.021,.309],[.047,.655],[.051,1.022]]
    const rearDoor=[[.051,1.022],[.047,.655],[.021,.309],[.230,.323],[.282,.405],[.306,.529],[.390,.766],[.458,.931],[.437,1.083]]
    for(const door of [frontDoor,rearDoor]){
      const seam=[]
      for(let j=1;j<door.length;j++){
        const a=door[j-1],b=door[j],steps=Math.ceil(Math.hypot((b[0]-a[0])*half,b[1]-a[1])/.055)
        for(let k=0;k<steps;k++)seam.push(sp(a[0]+(b[0]-a[0])*k/steps,a[1]+(b[1]-a[1])*k/steps,.013))
      }
      seam.push(sp(door.at(-1)[0],door.at(-1)[1],.013))
      const border=seam.map((p,i)=>{
        const a=seam[Math.max(0,i-1)],b=seam[Math.min(seam.length-1,i+1)]
        const dy=b[1]-a[1],dz=b[2]-a[2],f=.0044/(Math.hypot(dy,dz)||1)
        return [[p[0],p[1]-dz*f,p[2]+dy*f],[p[0],p[1]+dz*f,p[2]-dy*f]]
      })
      for(let j=1;j<border.length;j++)face(m,[border[j-1][0],border[j][0],border[j][1],border[j-1][1]],out,'#35393a')
    }
    for(const [t,y] of [[-.015,.967],[.329,1.012]]){
      const recess=ring(t,y-.007,.043,.027,16,.65)
      inset(m,recess,sp,out,[[1,.017,tint(color,.72),1],[.92,.021,'#454746',0],[.80,.023,'#282b2d',0]])
      const handle=ring(t,y+.008,.038,.014,16,.59)
      inset(m,handle,sp,out,[[1,.024,dark,0],[.97,.045,tint(color,.72),1],[.87,.052,color,1]])
      line(m,[sp(t-.022,y+.016,.052),sp(t+.023,y+.016,.052)],.0028,tint(color,1.10),1)
    }
    const crease=[[-.350,.846],[-.17,.828],[.051,.843],[.266,.885],[.423,.965]]
    line(m,crease.map(([t,y])=>sp(t,y,.004)),.004,tint(color,.89),1)
    const mz=-.757
    m.beam([s*.812,1.097,mz+.10],[s*.960,1.187,mz],.029,dark)
    const mirror=ring(0,0,1,1,12,.58)
    const point=(x,y,d)=>[s*(.993+x*.122),1.194+y*.059,mz+d]
    const nose=mirror.map(([x,y])=>point(x*.70,y*.70,-.092)),tail=mirror.map(([x,y])=>point(x,y,.082))
    for(let j=0;j<mirror.length;j++){
      const k=(j+1)%mirror.length,ny=mirror[j][1]+mirror[k][1]
      face(m,[nose[j],nose[k],tail[k],tail[j]],[s*(mirror[j][0]+mirror[k][0]),ny,0],ny<-.48?carbon:color,ny<-.48?0:1)
    }
    face(m,nose,front,color,1)
    inset(m,mirror,(x,y,d)=>point(x,y,.084+d),rear,[[1,0,dark,0],[.88,.005,carbon,0],[.84,.008,'#9babb1',6]])
    // Front lamp strip and offset chevron sit directly above the side air curtain.
    inset(m,[[.458,.710],[.662,.708],[.947,.748],[.965,.811],[.917,.833],[.679,.790],[.467,.756]],fp,front,vent)
    const joint=fp(.749,.760,.034)
    line(m,[fp(.486,.733,.034),joint,fp(.935,.807,.033)],.013,white,3)
    line(m,[joint,fp(.889,.746,.034)],.010,white,3)
    for(let j=0;j<3;j++)inset(m,ring(.612+j*.093,.739+j*.009,.03,.012,8),fp,front,[[1,.023,chrome,6],[.71,.030,'#dbeaf2',5]])
    inset(m,[[.632,.353],[.826,.355],[.980,.454],[.952,.688],[.842,.681],[.688,.588]],fp,front,vent)
    inset(m,[[.014,.341],[.547,.358],[.681,.529],[.583,.657],[.012,.686]],fp,front,vent)
    const slats=[[.375,.35],[.429,.43],[.489,.485],[.548,.48],[.601,.40]]
    for(const [y,w] of slats){
      line(m,[fp(.02,y,.025),fp(w*.68,y-.006,.025),fp(w,y+.003,.025)],.009,'#4b5357')
    }
    for(const [a,b] of [[[.628,.369],[.811,.615]],[[.758,.370],[.946,.601]]])
      line(m,[fp(a[0],a[1],.034),fp(b[0],b[1],.034)],.022,'#444a4d')
    const blade=[[.010,.254],[.574,.251],[.908,.319],[.949,.341],[.834,.340],[.552,.295],[.011,.295]]
    face(m,blade.map(([x,y])=>fp(x,y,.027)),front,'#31373b')
    line(m,[deck(.261,-.931,.006),deck(.344,-.798,.006),deck(.443,-.622,.006),deck(.549,-.458,.006)],.006,tint(color,.59))
    const hoodVent=[[.523,-.769],[.663,-.721],[.731,-.559],[.662,-.586],[.603,-.641]]
    inset(m,hoodVent,deck,up,[[1,.008,color,1],[.947,.016,carbon,0],[.78,.010,dark,0]])
    for(let i=0;i<3;i++)line(m,[deck(.584+i*.024,-.706+i*.027,.018),deck(.655+i*.017,-.688+i*.030,.017)],.007,'#53595b')
    // Long upper spoiler, vertical end fin and an independent lip on the tailgate.
    const roofWing=[[.42,1.515,1.161],[.67,1.497,1.132],[.733,1.444,1.10],[.730,1.438,1.442],[.575,1.494,1.466],[.0,1.509,1.469],[.0,1.524,1.144]]
    const wing=roofWing.map(([x,y,z])=>[s*x,y,z]),under=wing.map(([x,y,z])=>[x,y-.025,z])
    face(m,wing,up,carbon);face(m,under,[0,-1,0],dark)
    for(let i=0;i<wing.length;i++){const k=(i+1)%wing.length;face(m,[wing[i],wing[k],under[k],under[i]],[s,-.1,.8],carbon)}
    const fin=[[s*.711,1.456,1.446],[s*.703,1.371,1.585],[s*.710,1.348,1.560],[s*.710,1.405,1.180]]
    face(m,fin,out,carbon);face(m,fin.map(([x,y,z])=>[x-.014*s,y,z]),[-s,0,0],dark)
    const lip=[[.006,.887],[.624,.870],[.905,.848],[.878,.906],[.718,.943],[.006,.945]]
    inset(m,lip,deck,up,[[1,.014,dark,0],[.967,.033,carbon,0]])
    inset(m,[[.013,.865],[.491,.871],[.906,.885],[.969,.982],[.924,1.032],[.661,1.004],[.502,.935],[.013,.919]],rp,rear,
      [[1,.010,dark,0],[.944,.021,'#32272d',0]])
    const y=rp(.689,.949,.034)
    line(m,[rp(.508,.910,.032),y,rp(.923,1.00,.033)],.017,red,4)
    line(m,[y,rp(.910,.930,.033)],.013,red,4)
    line(m,[rp(.018,.891,.031),rp(.503,.902,.032)],.007,'#7f363b')
    inset(m,[[.493,.665],[.826,.637],[.902,.686],[.890,.760],[.645,.753],[.506,.717]],rp,rear,vent)
    line(m,[rp(.653,.698,.029),rp(.819,.697,.029)],.009,'#ac3f45',4)
    inset(m,[[.012,.242],[.605,.257],[.896,.322],[.916,.465],[.832,.539],[.642,.518],[.412,.419],[.008,.397]],rp,rear,vent)
    for(const x of [.656,.798]){
      inset(m,ring(x,.367,.073,.057,18),rp,rear,[[1,.020,dark,0],[.88,.038,chrome,6],[.74,.047,'#6b7275',6],[.62,.029,dark,0]])
    }
    for(const x of [.20,.39]){
      const blade=[[s*x,.235,half+.020],[s*x,.319,half+.035],[s*x,.388,half-.11],[s*x,.284,half-.18]]
      face(m,blade,out,carbon);line(m,[blade[0],blade[1]],.009,'#42484c')
    }
  }
}
