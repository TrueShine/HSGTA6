import {tint} from './mesh.js'
import {cabinRearSeats} from './panoramic-cabin.js'

// Local measurements start at the seated eye. The rear-view key turns the
// head inside the vehicle, so the same number of rows must exist on both sides
// of the windows. Keep the centre of the backlight clear for reversing.
export function rearLength(fit){
  const min=[0,.86,1.36,2.03][fit.rows]??0
  return Math.max(min,fit.back-fit.z-fit.scale*(.104+.72*fit.rake))
}

function coach(m,left,right,roof,rear,sill,floor){
  const centre=(left+right)*.5
  for(const s of [-1,1]){
    const side=s<0?left:right
    const end=(z,h)=>[side*(1-.08*(h-sill)/(roof-sill)),h,z]
    m.beam(end(.46,sill),end(rear,sill),.024,'#41494e')
    for(let i=1;i<6;i++){
      const z=.46+i*(rear-.46)/6
      m.beam(end(z,sill),end(z,roof),.023,'#43494e')
    }
    m.box(centre+s*.535,roof-.041,rear/2,.29,.07,rear,'#b6b6ad')
    m.box(centre+s*.535,roof-.078,rear/2,.09,.006,rear,'#b3d1d5',50)
    m.box(centre+s*.312,floor+.005,rear/2,.028,.008,rear,'#c0a66d')
    for(let i=0;i<11;i++){
      const x=.708+s*.523,z=1+i*.668
      // Strap loops hang from the same brass rail visible through the windows.
      m.box(x,.354,z,.031,.055,.031,'#a7a294',6)
      const path=[[.001,.351],[.001,.262],[-.077,.17],[-.070,.155],[.065,.155],[.077,.17],[.001,.262]]
      for(let j=1;j<path.length;j++){
        const a=path[j-1],b=path[j]
        m.beam([x,a[1],z+a[0]],[x,b[1],z+b[0]],.007,j<2?'#43474a':'#ddba6d')
      }
    }
  }
  for(let i=-2;i<=2;i++){
    const x=centre+i*.4
    m.box(x,-.731,rear-.39,.39,.105,.407,'#343f49',51)
    m.box(x,-.506,rear-.19,.39,.414,.116,'#5d737c',51)
  }
}

export function lineRear(m,d,fit,left,right,sill,floor,roof,rear,convertible){
  const centre=(left+right)*.5,span=right-left
  cabinRearSeats(m,d,fit)
  if(fit.style==='transit'){
    coach(m,left,right,roof,rear,sill,floor)
    return
  }
  const single=fit.rows===1,gallery=d.form==='gallery',sport=fit.style==='bucket'
  const fabric=gallery?'#b9ac9f':sport?'#262a2d':tint(d.seat,1.03)
  const edge='#24272c',silver='#acb0af'
  const tray=single?sill+.090:sill+.035
  m.box(centre,tray-.048,rear-.19,span,.086,.401,'#383d41',51)
  m.box(centre,tray-.197,rear-.363,span,.353,.056,single?d.seat:edge,51)
  if(!convertible){
    // Headliner, gasket and shallow dome light surrounding the rear glass.
    m.box(centre*.92,roof-.026,rear-.265,span*.92,.051,.105,fabric,51)
    m.box(centre,roof-.012,.555,.206,.026,.105,edge)
    m.box(centre,roof-.027,.555,.137,.005,.068,'#b9b7ac')
    m.box(centre,tray+.008,rear-.045,span,.019,.048,edge)
  }
  for(const s of [-1,1]){
    const side=s<0?left:right,inner=side-s*.036
    const near=.414,end=rear-.119
    const p=(z,h,offset=0)=>[inner-s*offset,h,z]
    m.box(inner,sill-.11,(near+end)*.5,.065,.20,end-near,d.seat,51)
    m.beam(p(near,sill),p(end,sill),.016,edge)
    m.beam(p(near,sill-.135,.035),p(end,sill-.135,.035),.009,gallery?'#aa8563':'#63676b',gallery?53:6)
    if(!convertible){
      const corner=[side*.92,roof-.014,rear-.238]
      const a=[side*.92-s*.125,roof-.057,rear-.239],b=p(rear,tray,.126)
      m.quad(corner,a,b,p(rear,tray),fabric,51)
      m.quad(corner,p(rear,tray),p(rear-.30,tray),[side*.92,roof-.034,rear-.46],fabric,51)
      m.beam(a,b,.009,edge)
      m.beam([side*.92,roof-.029,.428],corner,.022,fabric,51)
      if(!single){
        const bracket=[side*.92-s*.035,roof-.092,.733]
        m.beam(bracket,[bracket[0],bracket[1],.924],.012,fabric)
        for(const z of [.733,.924])m.beam([bracket[0],bracket[1],z],[side*.92,roof-.043,z],.011,fabric)
        // Rear shoulder belt emerging from the quarter panel.
        const high=p(rear-.189,.086,.065),low=p(.86,-.68,.210)
        m.beam(p(rear-.144,.103,.035),high,.019,edge)
        m.box(high[0]+s*.018,high[1],high[2]-.006,.058,.023,.015,silver,6)
        m.quad(high,[high[0]+s*.040,high[1],high[2]],[low[0]+s*.040,low[1],low[2]],low,'#24282a')
      }
    }
    const x=centre+s*span*.304
    m.box(x,tray,rear-.21,.216,.008,.118,edge)
    for(let i=-3;i<=3;i++)m.box(x,tray+.005,rear-.21+i*.013,.187,.004,.004,'#515558')
    if(single&&sport){
      m.box(centre,tray-.019,rear-.41,.148,.052,.064,edge)
      m.beam([inner,tray-.25,rear-.41],[centre+s*.059,tray-.010,rear-.43],.014,silver,6)
      for(let j=0;j<4;j++)m.box(centre+s*.24,tray-.066-j*.026,rear-.399,.25,.016,.013,edge)
    }
  }
}
