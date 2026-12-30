// Cedar lattice, steel running strips, a chain lift and a teal station canopy.
import {clamp,distance,mix,smooth,TAU} from './math.js'
import {tint} from './mesh.js'
import {carSpacing,dragonDistance,dragonLength,dragonRide,localPoint,trackAt,trackFrame} from './dragon.js'
import {dragonStructure} from './dragon-structure.js'
import {drawDragonCar} from './dragon-train.js'
import {rideStart} from './thrill.js'

const dark='#714733',oak='#a7744b',honey='#c48d56',timber='#956240',beam='#835139'
const pewter='#647578',steel='#a8bebe',gold='#e8b867',lamp='#fff3b3',jade='#17827d',teal='#145357'
const sides=[-1,1]
const up=(p,h)=>[p[0],p[1]+h,p[2]]
const along=({base,top},t)=>base.map((v,i)=>mix(v,top[i],t))

function trestle(m,a,b,detail){
  if(a.station||a.special)return
  const [l,r]=a.posts
  const h=l.top[1]-l.base[1],steps=Math.max(1,Math.round(h/(detail?4.4:8.8)))
  for(const {base,top} of a.posts){
    m.beam(base,top,.162,oak)
    if(detail)m.box(base[0],base[1]+.23,base[2],.66,.6,.66,'#928c7e')
  }
  m.beam(l.top,r.top,.187,dark)
  for(let i=0;i<steps;i++){
    const k=i/steps,t=(i+1)/steps
    const p=along(l,k),q=along(r,k)
    m.beam(p,q,.095,timber)
    m.beam(i%2?p:q,along(i%2?r:l,t),.094,honey)
    if(detail&&steps>1)m.beam(i%2?q:p,along(i%2?l:r,t),.077,beam)
    if(b.station||b.special)continue
    for(let j=0;j<2;j++){
      const p=a.posts[j],q=b.posts[j]
      if(i>0)m.beam(along(p,k),along(q,k),.094,oak)
      m.beam(along(p,(i+j)%2?t:k),along(q,(i+j)%2?k:t),.077,timber)
    }
  }
}

function steelFrame(m,{posts,joint,fork,arch},detail){
  m.beam(joint,fork,.36,jade,6)
  if(arch)m.beam(posts[0].top,posts[1].top,.43,teal)
  for(const post of posts){
    const {base,top}=post
    m.box(base[0],base[1]+.44,base[2],1.18,1.08,1.18,'#998e7f')
    m.beam(base,top,.32,teal)
    if(arch)m.beam(along(post,.8),fork,.21,jade)
    if(detail){
      m.beam(along(post,.06),along(post,.165),.35,jade)
      m.beam(along(post,.165),along(post,.185),.36,gold,6)
      m.beam(along(post,.93),top,.37,jade)
    }
  }
  if(detail&&!arch)m.beam(along(posts[0],.38),along(posts[1],.38),.16,jade)
}
function rails(m,a,b,detail){
  const steelTrack=a.special||b.special
  const parts=steelTrack?(detail?5:2):(detail?4:1)
  const start=a.s,len=(b.s||dragonLength)-start
  const lift=start>11&&start<146
  let f=a.frame
  for(let i=0;i<parts;i++){
    const g=i===parts-1?b.frame:trackFrame(start+len*(i+1)/parts)
    const span=(x,y,r,color,mat=0)=>m.beam(localPoint(f,x,y,0),localPoint(g,x,y,0),r,color,mat)
    for(const side of sides){
      span(side*.78,-.349,.18,steelTrack?jade:oak)
      if(detail)span(side*.78,-.079,.086,steel,6)
      if(steelTrack)span(side*1.38,-.51,.068,side>0?'#6cffe5':'#ffca5c',5)
    }
    if(steelTrack){
      span(0,-.99,.265,teal)
      if(detail)for(const s of sides)m.beam(localPoint(f,s*1.12,-.51,0),localPoint(f,0,-.98,0),.075,jade)
    }
    m.beam(localPoint(f,-1.49,-.535,0),localPoint(f,1.49,-.535,0),detail?.118:.19,steelTrack?gold:i%2?timber:honey)
    if(lift){
      span(0,-.19,.121,pewter,6)
      if(detail){
        m.beam(localPoint(f,-.145,-.044,0),localPoint(f,.145,-.044,0),.057,'#34474b',6)
        // A timber service walk and a continuous hand rail follow the incline.
        m.quad(localPoint(f,1.22,-.22,0),localPoint(f,2.18,-.22,0),
          localPoint(g,2.18,-.22,0),localPoint(g,1.22,-.22,0),i%2?oak:timber)
        m.beam(localPoint(f,1.21,-.19,0),localPoint(f,2.19,-.19,0),.052,honey)
        span(2.13,.91,.055,teal);span(2.13,.33,.038,pewter)
        if(!(i%2)){
          m.beam(localPoint(f,2.13,-.25,0),localPoint(f,2.13,.99,0),.062,teal)
          m.box(...localPoint(f,2.13,1.05,0),.17,.16,.17,lamp,5)
        }
      }
    }
    f=g
  }
  if(detail&&!steelTrack)for(const side of sides){
    m.beam(localPoint(a.frame,side*1.25,-.65,0),localPoint(b.frame,side*1.25,-.65,0),.097,beam)
    m.box(...localPoint(a.frame,side*1.51,-.514,0),.145,.177,.175,side<0?lamp:'#96edcd',5)
  }
}
const grove=['#2e694b','#4c844c','#367253','#4c7c39','#357151','#438064','#5b883e','#b59a36','#b66936']
function fir(m,{x,y,z,h,color},detail){
  const c=grove[color]
  if(detail)m.box(x,y+h*.21,z,h*.037,h*.47,h*.037,dark)
  const n=detail?7:5
  for(let k=0;k<(detail?3:1);k++){
    const top=[x,y+h*(detail?.64+k*.18:1),z]
    const r=h*(.255-k*.043)
    const edge=i=>[x+r*Math.cos(i*TAU/n+k),y+h*(.16+k*.21),z+r*Math.sin(i*TAU/n+k)]
    for(let i=0;i<n;i++)m.tri(edge(i+1),edge(i),top,tint(c,.96+k*.08+(i%3)*.035),15)
  }
}
function trackSection(m,{row,trees,supports},detail){
  for(const tree of trees)fir(m,tree,detail)
  for(const support of supports)steelFrame(m,support,detail)
  for(let i=0;i<row.length-1;i++){
    const a=row[i],b=row[i+1]
    rails(m,a,b,detail);trestle(m,a,b,detail)
  }
}

function pavilion(m,sign){
  const x=952,z=1444,y=57.25
  // The open centre keeps the train clear of the low platform edges.
  m.box(x,55.05,z,28,3.07,11.4,dark)
  for(const s of sides){
    const edge=z+5.6*s
    m.box(x,y-.1,z+s*3.62,28,.83,4.16,timber)
    m.box(x,y+.34,z+s*1.63,27.94,.057,.16,gold)
    m.box(x,y+.338,z+s*3.76,27.94,.04,4.08,honey)
    for(let i=0;i<40;i++){
      m.box(938.25+i*.70,y+.366,z+s*3.76,.035,.012,4.08,oak)
      if(i%2===0)m.box(938.25+i*.70,62.0,edge,.125,.125,.13,lamp,5)
    }
    for(let i=0;i<8;i++){
      const xx=938.28+i*3.92
      m.box(xx,58.15,edge,.36,8.3,.36,beam)
      m.box(xx,57.61,edge,.42,.22,.42,jade)
      m.box(xx,61.97,edge,.5,.42,.5,gold)
      for(const dir of sides)m.beam([xx,60.65,edge],[xx+dir*1.42,62.16,edge],.121,oak)
      if(s<0||xx<956||xx>961)m.box(xx+1.64,58.43,edge,3.4,.1,.11,teal)
    }
    m.box(x,62.28,edge,29,.43,.42,teal)
    // Eaves turn upward over the gable ends.
    for(let i=0;i<2;i++){
      const left=i?952:936.7,right=i?967.3:952
      const a=[left,i?62.49:62.99,z+s*6.58],b=[right,i?62.99:62.49,z+s*6.58]
      const c=[right,65.3,z],d=[left,65.3,z]
      if(s>0)m.quad(a,b,c,d,jade)
      else m.quad(b,a,d,c,teal)
      m.beam(a,b,.15,teal);m.beam(up(a,-.17),up(b,-.17),.059,gold,6)
      for(let j=0;j<16;j++){
        const t=j/16
        m.beam([mix(left,right,t),mix(a[1],b[1],t),a[2]],[mix(left,right,t),65.32,z],.052,'#24716c')
      }
    }
    const xx=x+s*14.3
    m.tri([xx,62.14,z-5.74],[xx,62.14,z+5.74],[xx,65.29,z],teal)
    for(const dir of sides){
      m.beam([xx,62.1,z+dir*5.78],[xx,65.25,z],.14,oak)
      m.beam([xx,62.45,z+dir*5.41],[xx,64.62,z],.063,gold,6)
    }
    for(let i=0;i<6;i++){
      const xx=942+i*4
      m.box(xx,61.72,z+s*2.84,.21,1.4,.21,dark)
      m.box(xx,61.12,z+s*2.84,.56,.71,.56,lamp,5)
      for(const offset of [-.37,.37])m.box(xx,61.12+offset,z+s*2.84,.62,.096,.62,teal)
    }
  }
  m.box(x,65.29,z,31,.4,.44,'#115053')
  m.box(x,65.5,z,31.26,.09,.4,gold,6)
  for(let i=0;i<6;i++){
    const xx=946.33+i*carSpacing
    m.box(xx,62.27,z,.21,.28,11.62,oak)
    for(const s of sides){
      m.box(xx+1.45,58.19,z+s*1.86,.15,1.23,.15,teal)
      m.box(xx+1.45,58.82,z+s*1.86,.22,.11,.22,gold)
      m.box(xx+.84,58.51,z+s*1.86,1.19,.09,.09,pewter)
    }
  }
  for(let i=0;i<18;i++)m.box(959,57.44-i*.194,1449.78+i*.29,3.54,.31,.32,i%2?oak:honey)
  for(const side of sides){
    const xx=959+side*1.75
    m.beam([xx,58.56,1449.73],[xx,55.1,1454.7],.074,teal)
    for(let i=0;i<=5;i++)m.box(xx,58-i*.66,1449.78+i*.968,.107,1.12,.107,teal)
  }
  m.box(952,61.03,1449.96,9.54,1.89,.31,gold)
  sign([947.37,60.19,1450.13],[956.63,60.19,1450.13],[956.63,61.87,1450.13],[947.37,61.87,1450.13],'청룡열차',teal,'#fff3ce')
  m.box(966.6,62.52,z,.39,1.78,8.36,gold)
  sign([966.82,61.73,z+4.06],[966.82,61.73,z-4.06],[966.82,63.31,z-4.06],[966.82,63.31,z+4.06],'청룡열차',teal,'#fff3ce')
  for(const s of sides){
    const xx=952+s*14.35
    m.box(xx,60.95,z,.23,1.04,4.81,gold)
    for(const end of sides)m.box(xx,61.87,z+end*2.07,.09,1.03,.09,dark)
    for(const dir of sides){
      const x=xx+dir*.128,a=2.32*dir
      sign([x,60.52,z+a],[x,60.52,z-a],[x,61.38,z-a],[x,61.38,z+a],'화순 별빛랜드',teal,lamp)
    }
  }
}

export function drawDragon(actors,w,player,time=0,active=null,guests=[],camera=null){
  if(Math.abs(player.x-838)>709||Math.abs(player.z-1340)>680)return
  const {r}=actors
  const radius=r.quality===0?82:125
  for(const sector of dragonStructure(w).sectors){
    const d=distance(sector,player)
    if(d>545)continue
    // Each sector spans < 80 m and the outer trees extend another 34 m.
    // Keep nearby shadow casters when the camera is turned away.
    if(camera&&d>105&&Math.abs(camera.eye[1]-camera.target[1])<.5*Math.hypot(camera.target[0]-camera.eye[0],camera.target[2]-camera.eye[2])){
      const facing=(sector.x-camera.eye[0])*camera.fx+(sector.z-camera.eye[2])*camera.fz
      if(facing< -85)continue
    }
    const detail=d<radius
    const mesh=actors.geometry('dragon-track-'+sector.i+'-'+Number(detail),m=>trackSection(m,sector,detail))
    r.push(mesh,undefined,d<105)
  }
  if(distance(player,dragonRide)<410)
    r.push(actors.geometry('dragon-station',m=>pavilion(m,actors.atlas.writer(m,true))))
  const local=active?.id==='dragon'?active:null
  const riders=guests.filter(p=>p.id==='dragon')
  if(local)riders.push(local)
  const start=rideStart(dragonRide,time,active,guests)
  const d=dragonDistance(time-start)
  if(distance(player,trackAt(d))>208)return
  // Fill a few back seats, keeping both front seats available for friends.
  for(const slot of [3,4,7,9,11])if(!riders.some(p=>p.slot===slot))riders.push({slot,outfit:slot%6})
  for(let i=0;i<6;i++){
    const at=d-carSpacing*i
    const raise=clamp(smooth(.04,.6,-trackAt(at).pitch)*1.25,0,1)
    const seats=riders.filter(p=>Math.floor(p.slot/2)===i).map(p=>({...p,raise}))
    drawDragonCar(actors,trackFrame(at),i,seats)
  }
}
