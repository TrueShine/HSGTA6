import {clamp,multiply,pose,TAU} from './math.js'
import {Mesh} from './mesh.js'
import {digitalNumerals,drawDigits,legend,plate} from './cockpit-trim.js'
import {ring} from './dash-art.js'
import {buildFighterAirframe,fighter} from './fighter.js'

const dark='#263238',metal='#647479',rubber='#212a2e',lit='#97efb5',amber='#ffc47c'
const faceZ=-.633,hudZ=-.806,navX=-.17,panelY=-.303
const leftReadout=[-.131,-.061,hudZ+.002],rightReadout=[.131,-.061,hudZ+.002]
const headingReadout=[navX,-.377,faceZ+.013]

function canopy(m){
  // Sills follow the HS-21 bubble, with the main arch above the pilot's eye.
  for(const side of [-1,1]){
    const rim=[[-1.36,.25,-.426],[-.81,.505,-.45],[0,.613,-.46],[.8,.56,-.443],[1.44,.4,-.38]]
    for(let i=1;i<rim.length;i++){
      const point=row=>[side*row[1],row[2],row[0]]
      m.beam(point(rim[i-1]),point(rim[i]),.025,dark)
    }
    for(const z of [-.25,.25]){
      m.box(side*.52,-.452,z,.095,.044,.46,'#3e4b50')
      m.box(side*.448,-.559,z,.135,.13,.46,rubber)
      for(let i=0;i<4;i++){
        const s=z-.12+i*.078
        m.box(side*.453,-.481,s,.030,.024,.021,i===3?amber:metal)
      }
    }
    m.box(side*.38,-.76,-.27,.027,.32,.99,dark)
    m.box(side*.158,-.77,-.649,.12,.06,.058,rubber)
  }
  const bow=(z,w,h,base)=>{
    const point=(a,r,depth)=>[(w+r)*Math.sin(a),base+(h+r)*Math.cos(a),z+depth]
    for(let i=0;i<32;i++){
      const a=(i/32-.5)*Math.PI,b=((i+1)/32-.5)*Math.PI
      for(const [inner,outer,near,far,color] of [[-.015,-.011,.011,.022,metal],[-.011,.012,.022,.022,dark],[.012,.017,.022,.010,'#536269']]){
        m.quad(point(a,inner,near),point(b,inner,near),point(b,outer,far),point(a,outer,far),color)
      }
      if(i%4===2){
        const [x,y]=point(a,0,.023)
        m.box(x,y,z+.024,.004,.004,.003,'#879396',6)
      }
    }
  }
  bow(-.49,.571,.72,-.454)
  bow(.98,.536,.654,-.437)
  m.box(0,-.86,-.24,.94,.065,1.62,rubber)
  plate(m,0,-.59,.35,.40,.46,.085,.065,dark,'#49544c')
  m.box(0,-.13,.45,.29,.28,.115,'#4a5652',19)
}

function headingCard(m){
  for(let i=0;i<36;i++){
    const a=i*TAU/36
    const p=r=>[Math.sin(a)*r,Math.cos(a)*r,0]
    m.beam(p(i%3===0?.036:.040),p(.045),.00085,i%3===0?lit:'#75938e',3)
  }
  legend(m,'N',-.005,.022,.001,.002,amber,3)
  legend(m,'E',.023,-.003,.001,.0018,lit,3)
  legend(m,'S',-.004,-.029,.001,.0018,lit,3)
  // Vector W on the western cardinal.
  for(const [a,b] of [[[-.035,.005],[-.033,-.004]],[[-.033,-.004],[-.03,.001]],[[-.03,.001],[-.027,-.004]],[[-.027,-.004],[-.025,.005]]])
    m.beam([...a,.001],[...b,.001],.0007,lit,3)
}

function instrumentPanel(m){
  plate(m,0,-.375,faceZ-.025,.64,.40,.27,.076,dark,'#3d484b')
  plate(m,0,-.174,faceZ-.015,.568,.036,.25,.016,rubber,'#303b40')
  for(const side of [-1,1]){
    const x=.17*side
    plate(m,x,panelY,faceZ,.194,.187,.028,.012,'#192327','#394449')
    plate(m,x,panelY,faceZ+.003,.143,.154,.003,.005,'#121e22','#142b2e')
    for(let i=-2;i<=2;i++){
      m.box(x+i*.025,panelY+.084,faceZ+.006,.015,.006,.009,metal)
      m.box(x+i*.025,panelY-.084,faceZ+.006,.015,.006,.009,metal)
    }
    for(const edge of [-1,1])for(let i=-1;i<=1;i++)
      m.box(x+.082*edge,panelY+.032*i,faceZ+.006,.009,.017,.008,'#869299')
    const u=x-.077
    for(let k=0;k<3;k++)m.box(u+.014*k,-.431,faceZ-.004,.008,.006,.003,k===2?amber:lit,3)
  }
  ring(m,navX,panelY,faceZ+.013,.05,.047,'#72928e',3)
  m.tri([navX-.005,panelY+.058,faceZ+.016],[navX,panelY+.049,faceZ+.016],[navX+.005,panelY+.058,faceZ+.016],amber,3)
  legend(m,'NAV',navX-.013,-.242,faceZ+.013,.0023,lit,3)
  legend(m,'RPM',.153,-.248,faceZ+.013,.0025,lit,3)
  for(const x of [.138,.202]){
    ring(m,x,-.303,faceZ+.012,.028,.026,'#708f88',3,28)
    for(let i=0;i<=6;i++){
      const a=-2.27+i*4.54/6
      const p=r=>[x+Math.sin(a)*r,-.303+Math.cos(a)*r,faceZ+.014]
      m.beam(p(.019),p(.023),.0008,i===6?amber:lit,3)
    }
  }
  legend(m,'L',.134,-.35,faceZ+.012,.0022,lit,3)
  legend(m,'R',.198,-.35,faceZ+.012,.0022,lit,3)
  ring(m,0,panelY,faceZ+.014,.049,.040,rubber,0)
  for(const x of [-.024,0,.024])m.box(x,-.385,faceZ+.006,.011,.024,.012,metal)
  for(const x of [-.11,.11]){
    m.beam([x,-.18,faceZ-.05],[x*1.1,-.148,hudZ],.009,metal)
    m.box(x,-.144,hudZ,.032,.018,.032,rubber)
  }
  for(const x of [leftReadout[0],rightReadout[0]]){
    plate(m,x,-.059,hudZ-.003,.061,.048,.001,.005,'#27393b','#324244')
    m.box(x-.028,-.057,hudZ,.0015,.023,.001,lit,3)
  }
  legend(m,'KM/H',leftReadout[0]-.021,-.080,hudZ+.002,.0024,lit,3)
  legend(m,'M',rightReadout[0]-.006,-.080,hudZ+.002,.0024,lit,3)
}

function createCockpit(a,key,paint){
  const upload=build=>{const m=new Mesh();build(m);return a.r.upload(m)}
  const airframe=upload(m=>buildFighterAirframe(m,paint)),panel=upload(m=>{canopy(m);instrumentPanel(m)})
  const pane=upload(m=>{
    const outline=[[-.163,-.145],[.163,-.145],[.163,.047],[.133,.079],[-.133,.079],[-.163,.047]]
    for(let i=0;i<outline.length;i++){
      const p=outline[i],q=outline[(i+1)%outline.length]
      m.tri([0,-.032,hudZ-.008],[...p,hudZ-.008],[...q,hudZ-.008],'#a5c8bb',44)
    }
  })
  const card=upload(headingCard)
  const ball=upload(m=>{
    for(let i=0;i<48;i++){
      const a=i*TAU/48,b=(i+1)*TAU/48
      const p=t=>[.038*Math.cos(t),.038*Math.sin(t),0]
      m.tri([0,0,0],p(a),p(b),i<24?'#4c9ab7':'#9c7552',3)
    }
    m.box(0,0,.001,.073,.0016,.001,'#eff0d0',3)
    for(const y of [-.018,-.01,.01,.018])m.box(0,y,.001,.014,.0012,.001,'#e3e5c2',3)
  })
  const reference=upload(m=>{
    for(const side of [-1,1]){
      m.beam([side*.03,0,0],[side*.011,0,0],.0016,amber,3)
      m.beam([side*.011,0,0],[side*.011,-.004,0],.0015,amber,3)
    }
  })
  const needle=upload(m=>m.beam([0,-.004,.001],[0,.021,.001],.0014,amber,3))
  const grip=upload(m=>{
    m.beam([0,0,0],[0,.123,-.03],.012,metal)
    plate(m,0,.133,-.026,.047,.085,.030,.008,rubber,'#4a585d')
    m.box(.014,.159,-.023,.011,.010,.009,amber)
  })
  const stroke=upload(m=>m.quad([-.5,-.00095,0],[.5,-.00095,0],[.5,.00095,0],[-.5,.00095,0],lit,3))
  const digits=digitalNumerals(.021).map(m=>a.r.upload(m))
  return {key,airframe,panel,pane,card,ball,reference,needle,grip,stroke,digits,parts:[airframe,panel,pane,card,ball,reference,needle,grip,stroke,...digits]}
}

// Clip each attitude mark in the combiner's own plane so a steep bank never
// draws an uncropped horizon onto the cockpit panels or beyond the glass.
function attitudeLadder(render,seat,stroke,pitch,roll){
  const c=Math.cos(roll),s=Math.sin(roll),step=Math.PI/18
  function segment(x1,x2,y){
    const x=x1*c+y*s,h=-x1*s+y*c,dx=(x2-x1)*c,dy=-(x2-x1)*s
    let lo=0,hi=1
    for(const [p,d,min,max] of [[x,dx,-.077,.077],[h,dy,-.123,.055]]){
      if(Math.abs(d)<1e-8){if(p<min||p>max)return;continue}
      const a=(min-p)/d,b=(max-p)/d
      lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
      if(lo>=hi)return
    }
    const t=(lo+hi)/2,length=(hi-lo)*(x2-x1)
    const transform=pose(x+dx*t,h+dy*t,hudZ+.004,0,0,-roll)
    for(let i=0;i<3;i++)transform[i]*=length
    render.push(stroke,multiply(seat,transform),false)
  }
  const center=Math.round(pitch/step)
  for(let rung=center-2;rung<=center+2;rung++){
    const y=-.806*Math.tan(pitch-rung*step)
    const size=rung===0?.11:.044
    segment(-size,-.009,y);segment(.009,size,y)
  }
}

export function drawFighterCockpit(a,v,seat){
  const key='fighter:'+v.color
  if(a.interior?.key!==key){
    if(a.interior)for(const part of a.interior.parts)a.r.dispose(part)
    a.interior=createCockpit(a,key,v.color)
  }
  const p=a.interior,g=a.r,draw=(mesh,mat)=>g.push(mesh,multiply(seat,mat),false)
  const pitch=v.pitch||0,roll=v.roll||0,heading=v.heading||0
  const speed=Math.round(Math.abs(v.speed||0)*3.6),height=Math.round(Math.max(0,v.flight?.height??v.lift??0))
  draw(p.airframe,pose(-fighter.eye[0],-fighter.eye[1],-fighter.eye[2]))
  g.push(p.panel,seat,false)
  g.contacts.push({mesh:p.pane,model:seat,glazing:true,inside:true})
  draw(p.card,pose(navX,panelY,faceZ+.015,0,0,heading))
  draw(p.ball,pose(0,panelY-clamp(pitch,-.5,.5)*.011,faceZ+.018,0,0,-roll))
  draw(p.reference,pose(0,panelY,faceZ+.022))
  const power=clamp((v.throttle||0)*.63+Math.abs(v.speed||0)/fighter.tuning[0]*.37,0,1)
  for(const x of [.138,.202])draw(p.needle,pose(x,-.303,faceZ+.017,0,0,2.27-4.54*power))
  draw(p.grip,pose(.276,-.586,-.29,0,clamp(pitch,-.5,.5)*.6,clamp(v.steer||0,-1,1)*.27))
  drawDigits(g,seat,p.digits,0,leftReadout,.016,speed)
  drawDigits(g,seat,p.digits,0,rightReadout,.016,height)
  drawDigits(g,seat,p.digits,0,headingReadout,.015,(Math.round(heading*180/Math.PI)%360+360)%360)
  attitudeLadder(g,seat,p.stroke,pitch,roll)
}
