import {tint} from './mesh.js'

const seal='#242a30',metal='#b7bdbd',dark='#1c232a'

// Curved door card with a recessed latch, a floating grab rail, and a switch
// deck. Dimensions share the seat-local origin with the dash and pillars.
export function lineDoor(m,d,side,sill,floor,trim,material){
  const dir=-Math.sign(side),left=side<0
  const lounge=d.form==='gallery'||d.form==='heritage'
  const band=material===53,ev=d.vents==='hidden'
  const hide=d.seat,upper=band?tint(hide,.75):'#333a42'
  const width=side<0?.86:1
  const p=(z,y,x)=>[side+dir*x*width,sill+y,z]
  const profile=[
    [.006,.004,seal],[.021,.016,seal],[.019,.035,upper],[-.003,.046,upper],
    [-.036,.049,upper],[-.041,.046,metal,6],[-.045,.044,trim,material],
    [-.077,.041,trim,material],[-.080,.041,d.accent,50],[-.093,.027,seal],
    [-.14,.026,hide],[-.217,.028,hide],[-.257,.041,tint(hide,.91)],
    [-.30,.052,upper],[floor-sill,.026,tint(hide,.62)]
  ]
  const stations=[[-.88,0,-.05],[-.747,.22,-.026],[-.59,.71,-.004],[-.43,.9,0],[-.17,1,-.007],
    [.12,1,-.005],[.279,1,.015],[.36,.90,.028],[.42,.25,.037],[.433,0,.039]]
  const at=(i,j)=>{
    const [z,u,rise]=stations[i],[y,x]=profile[j]
    return p(z,y+rise*(1-Math.min(1,j/14)),x*u)
  }
  for(let i=1;i<stations.length;i++){
    for(let j=1;j<profile.length;j++){
      const [,,color,mat=51]=profile[j]
      m.quad(at(i-1,j-1),at(i,j-1),at(i,j),at(i-1,j),color,mat)
    }
    const a=at(i-1,4),b=at(i,4)
    a[0]+=dir*.001;b[0]+=dir*.001
    m.beam(a,b,.00068,lounge?'#ddc6a1':'#818383')
  }
  const rail=[[-.48,-.145,.03],[-.382,-.161,.092],[-.31,-.182,.118],[-.224,-.199,.13],
    [.028,-.198,.126],[.215,-.213,.106],[.341,-.238,.03]]
  const lip=(i,h,k)=>p(rail[i][0],rail[i][1]+h,rail[i][2]*k)
  for(let i=1;i<rail.length;i++){
    for(const [h0,k0,h1,k1,color] of [[.001,.20,.004,.88,hide],[.004,.88,-.012,1,hide],
      [-.012,1,-.051,.97,tint(hide,.93)],[-.051,.97,-.077,.2,tint(hide,.63)]]){
      m.quad(lip(i-1,h0,k0),lip(i,h0,k0),lip(i,h1,k1),lip(i-1,h1,k1),color,51)
    }
    m.beam(lip(i-1,-.014,1.009),lip(i,-.014,1.009),.0009,tint(hide,1.34))
  }
  // Latch recess and brushed alloy lever.
  const handle=[[-.478,-.092],[-.259,-.089],[-.278,-.132],[-.326,-.143],[-.455,-.134]]
  for(let i=0;i<handle.length;i++){
    const [z,y]=handle[i],[z1,y1]=handle[(i+1)%handle.length]
    m.tri(p(-.36,-.107,.036),p(z,y,.045),p(z1,y1,.045),dark)
    m.beam(p(z,y,.046),p(z1,y1,.046),.0016,metal,6)
  }
  m.beam(p(-.427,-.112,.051),p(-.304,-.113,.067),.006,metal,6)
  m.beam(p(-.304,-.113,.067),p(-.279,-.098,.044),.007,metal,6)
  m.beam(p(-.279,-.128,.039),p(-.247,-.103,.046),.007,dark)
  // The cabin-side switches sit in, not above, the padded armrest.
  m.quad(p(-.264,-.183,.058),p(-.264,-.183,.114),p(-.087,-.189,.114),p(-.087,-.189,.058),dark)
  for(let i=0;i<(left?4:1);i++){
    const z=-.214+(i%2)*.049,x=.074+Math.floor(i/2)*.026
    m.box(...p(z,-.184,x),.018,.008,.036,'#464b52')
    m.beam(p(z-.013,-.179,x-.007),p(z-.013,-.179,x+.007),.0017,metal,6)
    m.box(...p(z+.003,-.179,x),.006,.001,.002,'#a2d1da',50)
  }
  // Low speaker with radial etching; only one draw within the static dash.
  const r=lounge?.099:.083
  const speaker=(i,s,t)=>p(-.404+Math.cos(i*Math.PI/18)*r*s,-.339+Math.sin(i*Math.PI/18)*r*s,t)
  for(let i=0;i<36;i++){
    m.tri(speaker(0,0,.067),speaker(i,.92,.063),speaker(i+1,.92,.063),lounge?'#6c6a61':'#272d33',52)
    m.quad(speaker(i,.92,.063),speaker(i,1,.060),speaker(i+1,1,.060),speaker(i+1,.92,.063),ev?seal:metal,6)
    if(lounge)m.beam(speaker(i,.22,.068),speaker(i,.91,.064),.00083,'#a09786',6)
  }
}
