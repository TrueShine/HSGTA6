import {buildCar,buildK5Windows,carSpec} from './vehicles.js'
import {buildSeatedDriver,outfits,steeringHub} from './people.js'
import {drawDriverArms} from './convertibles.js'
import {multiply,pose} from './math.js'

const seatX=carSpec.sport.width*.21,hip=.526,front=-.215
const leather='#555756',bolster='#474a49',stitch='#8f9188',trim='#7d8888',dark='#262e31'

export function buildOpenK5(mesh,color){
  buildCar(mesh,color,'sport',true)
}

// Chamfered upholstery sections with a slight rearward rake on the backrest.
function cushion(m,x,sections,colors){
  let previous
  for(let i=0;i<sections.length;i++){
    const [y,z,w,d]=sections[i],cut=Math.min(w*.21,d*.38,.055)
    const ring=[[-w+cut,-d],[w-cut,-d],[w,-d+cut],[w,d-cut],[w-cut,d],[-w+cut,d],[-w,d-cut],[-w,-d+cut]]
      .map(([u,v])=>[x+u,y,z+v])
    const color=colors[Math.max(0,i-1)]??colors[0]
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      if(previous)m.quad(previous[j],ring[j],ring[k],previous[k],color)
      if(i===sections.length-1)m.tri([x,y,z],ring[k],ring[j],color)
    }
    previous=ring
  }
}
function frontSeat(m,x){
  cushion(m,x,[[.383,front-.06,.20,.229],[.444,front-.07,.239,.242],[.489,front-.059,.205,.228]], [bolster,leather])
  cushion(m,x,[[.45,front+.114,.201,.076],[.59,front+.14,.239,.095],
    [.91,front+.226,.229,.080],[1.057,front+.263,.176,.065],[1.086,front+.263,.126,.046]],
    [bolster,leather,leather,bolster])
  for(const side of [-1,1]){
    m.beam([x+side*.174,.580,front+.047],[x+side*.159,.910,front+.152],.003,stitch)
    m.beam([x+side*.057,1.06,front+.258],[x+side*.057,1.147,front+.273],.008,trim,6)
  }
  cushion(m,x,[[1.111,front+.263,.093,.046],[1.139,front+.27,.124,.061],
    [1.254,front+.286,.117,.057],[1.287,front+.286,.085,.038]],[bolster,leather,bolster])
}
function cabin(m){
  m.box(0,.348,.033,1.53,.061,2.31,'#34393a')
  for(const side of [-1,1]){
    frontSeat(m,side*seatX)
    m.box(side*.772,.678,.055,.067,.539,2.08,dark)
    m.box(side*.732,.78,-.14,.056,.043,.40,bolster)
    m.box(side*.731,.858,-.16,.015,.015,.124,trim,6)
  }
  cushion(m,0,[[.402,.78,.697,.255],[.488,.79,.735,.260],[.526,.83,.708,.223]],[bolster,leather])
  cushion(m,0,[[.49,1.012,.710,.078],[.71,1.098,.730,.099],
    [.961,1.178,.703,.087],[1.008,1.178,.626,.058]],[bolster,leather,bolster])
  for(const x of [-.44,0,.44]){
    const w=x?.102:.081
    cushion(m,x,[[1.001,1.162,w*.88,.046],[1.035,1.174,w,.057],
      [x?1.148:1.106,1.181,w,.057],[x?1.173:1.126,1.184,w*.78,.040]],[bolster,leather,bolster])
  }
  m.box(0,.955,1.365,1.31,.047,.38,'#393f40')
  // Inset dashboard has a continuous vent strip and a driver-facing display.
  const edge=[[-1.153,.872],[-1.047,.913],[-.847,.923],[-.698,.867],[-.686,.783],[-.775,.674]]
  for(let i=1;i<edge.length;i++){
    const [z0,y0]=edge[i-1],[z1,y1]=edge[i]
    m.quad([-.759,y0,z0],[-.759,y1,z1],[.759,y1,z1],[.759,y0,z0],i<4?'#343b40':dark)
  }
  m.box(.015,.837,-.697,1.441,.011,.012,trim,6)
  m.box(-.203,.933,-.806,.696,.098,.025,'#353e42')
  m.box(-.203,.935,-.791,.677,.078,.003,'#18282e')
  for(const x of [-.453,-.325])for(let i=0;i<9;i++){
    const a=i*Math.PI/10-.87
    m.box(x+.042*Math.sin(a),.915+.033*Math.cos(a),-.787,.005,.008,.002,'#b1c6c1',3)
  }
  for(const [w,y] of [[.113,.950],[.078,.931],[.099,.912]])
    m.box(.033,y,-.787,w,.005,.002,'#789eac')
  m.box(0,.536,.003,.239,.166,.45,bolster)
  m.box(0,.634,.089,.25,.064,.248,leather)
  m.box(0,.602,-.33,.185,.027,.33,'#363e41')
  m.box(-.034,.633,-.34,.038,.050,.058,'#6c7373')
}
function steering(m){
  const R=.132,r=.013,n=28,sides=6
  const at=(a,b)=>{
    const radial=R+r*Math.cos(b),x=radial*Math.cos(a),y=radial*Math.sin(a)
    return [x,y,-y*.26+r*Math.sin(b)]
  }
  for(let i=0;i<n;i++)for(let j=0;j<sides;j++){
    const a=2*Math.PI*i/n,b=2*Math.PI*j/sides,da=2*Math.PI/n,db=2*Math.PI/sides
    m.quad(at(a,b),at(a+da,b),at(a+da,b+db),at(a,b+db),'#323839')
  }
  for(const side of [-1,1])m.beam([side*.026,.007,.008],[side*.124,.015,.002],.014,'#515957')
  m.beam([0,-.015,.009],[0,-.123,.033],.012,'#67716e')
  m.box(0,0,.014,.10,.066,.023,'#414746')
  m.box(0,.001,.027,.034,.009,.003,'#99a3a0',6)
}
export function drawK5Cabin(actors,body,v,dist,occupied){
  const push=(mesh,model,shadow=false,damage=undefined)=>actors.r.push(mesh,model,shadow,0,damage)
  push(actors.geometry('k5-seats-dash',cabin),body,dist<30,v.damage)
  const hips=multiply(body,pose(-seatX,hip,front))
  const hub=multiply(hips,pose(steeringHub[0],steeringHub[1],steeringHub[2]))
  const rake=Math.atan(.26),turn=-(v.steer||0)*2.38
  const spin=multiply(pose(0,0,0,0,-rake,turn),pose(0,0,0,0,rake))
  push(actors.geometry('k5-exterior-wheel',steering),multiply(hub,spin))
  if(occupied){
    const outfit=Number.isInteger(v.outfit)&&outfits[v.outfit]?v.outfit:0
    push(actors.geometry('seated-driver-'+outfit,m=>buildSeatedDriver(m,outfit)),hips,dist<45)
    drawDriverArms(actors,hub,outfit===(v.outfit||0)?v:{...v,outfit},dist)
    if(v.passenger){
      const passenger=Number.isInteger(v.passengerOutfit)&&outfits[v.passengerOutfit]?v.passengerOutfit:0
      const p=actors.geometry('passenger-'+passenger,m=>buildSeatedDriver(m,passenger,true))
      push(p,multiply(body,pose(seatX,hip,front)),dist<45)
    }
  }
  if(actors.r.contacts)actors.r.contacts.push({model:body,mesh:actors.geometry('k5-clear-windows',buildK5Windows),damage:v.damage,glazing:true})
}
