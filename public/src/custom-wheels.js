// The wheel transform shared by the garage, traffic and player uses a
// 340 mm reference radius. Keep the stock rolling radius and track width.
const tau=2*Math.PI
const designs=[
  null,
  {rim:.247,face:'#dce2e5',shaded:'#7c8995',side:'#444e59',lip:'#e5e8e8'},
  {rim:.257,face:'#424b56',shaded:'#282f37',side:'#151a21',lip:'#919ca4'},
  {rim:.240,face:'#eab962',shaded:'#a67637',side:'#63472e',lip:'#d4d8d7'}
]
const polar=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)]
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))

function width(spec,rear){
  const radius=rear?(spec.rearRadius||spec.radius):spec.radius
  const track=rear?(spec.rearTrack||spec.track):spec.track
  return clamp((spec.width-track)*.5*.34/radius-.002,.076,.152)
}

function ring(m,x,r,x1,r1,color,material,steps=32){
  for(let i=0;i<steps;i++){
    const a=tau*i/steps,b=tau*(i+1)/steps
    m.quad(polar(x,r,a),polar(x,r,b),polar(x1,r1,b),polar(x1,r1,a),color,material)
  }
}

// Each profile row defines radius, angular offset, half-spoke width and dish
// depth. The ridge and the sidewall give the spinning spokes real thickness.
function spoke(m,at,angle,rows,d){
  function row([r,bias,half,x]){
    const a=angle+bias,h=half/r
    return [at(x,r,a-h),at(x+.0035,r,a-h*.20),at(x-.001,r,a+h),
      at(x-.010,r,a+h),at(x-.010,r,a-h)]
  }
  let lower=row(rows[0])
  for(let j=1;j<rows.length;j++){
    const upper=row(rows[j])
    for(const [k,next,color] of [[0,1,d.face],[1,2,d.shaded],[2,3,d.side],[4,0,d.side]]){
      m.quad(lower[k],upper[k],upper[next],lower[next],color,6)
    }
    lower=upper
  }
}

function rimFace(m,at,style,d,half){
  const edge=d.rim-.007
  const root=half-.006,arch=half-.002
  if(style===1){
    for(let i=0;i<5;i++){
      const angle=i*tau/5
      spoke(m,at,angle,[[.047,0,.019,root],[.092,.025,.017,root-.008],[.143,.040,.013,arch-.007]],d)
      for(const side of [-1,1])spoke(m,at,angle,[
        [.123,.036+side*.031,.009,arch-.013],[.166,.046+side*.089,.009,arch],
        [.201,.04+side*.132,.008,arch],[edge,.031+side*.176,.010,root]],d)
    }
  }else if(style===2){
    for(let i=0;i<9;i++){
      const angle=i*tau/9
      spoke(m,at,angle,[[.046,-.045,.014,root],[.098,.018,.017,root-.012],
        [.172,.205,.019,arch-.017],[edge,.35,.026,arch]],d)
      m.quad(at(arch-.014,.172,angle+.17),at(arch,edge,angle+.31),
        at(arch+.001,edge,angle+.326),at(arch-.013,.172,angle+.189),'#717982',6)
    }
  }else{
    for(let i=0;i<10;i++){
      const angle=i*tau/10
      for(const side of [-1,1])spoke(m,at,angle,[
        [.052,side*.05,.0088,root],[.110,side*.155,.0077,root-.011],
        [.169,side*.255,.0069,arch-.012+side*.0015],
        [edge,side*.390,.0072,root-.006]],d)
    }
  }
}

export function buildCustomWheel(m,spec,rear,style){
  const d=designs[style]
  if(!d)return
  const half=width(spec,rear)
  const tread=[[-.85,.326],[-.71,.340],[-.48,.340],[-.45,.335],[-.41,.340],
    [-.07,.340],[-.04,.335],[.01,.340],[.37,.340],[.41,.335],[.45,.340],
    [.71,.340],[.85,.326]]
  for(let i=1;i<tread.length;i++)ring(m,tread[i-1][0]*half,tread[i-1][1],
    tread[i][0]*half,tread[i][1],i%4===0?'#202328':'#2a2d31',19)

  for(const side of [-1,1]){
    const at=(x,r,a)=>polar(side*x,r,side*a)
    const band=(x,r,x1,r1,color,mat)=>side>0?ring(m,x,r,x1,r1,color,mat):ring(m,-x1,r1,-x,r,color,mat)
    const disk=(x,y,z,r,steps,color,mat)=>{
      const point=a=>[side*x,y+r*Math.cos(a),side*(z+r*Math.sin(a))]
      for(let j=0;j<steps;j++)m.tri([side*x,y,side*z],point(tau*j/steps),point(tau*(j+1)/steps),color,mat)
    }
    band(half*.85,.326,half,.305,'#282b30',19)
    band(half,.305,half-.002,.281,'#24282c',19)
    band(half-.002,.281,half-.005,d.rim+.005,'#2f3235',19)
    band(half-.005,d.rim+.005,half,d.rim,'#15171a',19)
    band(half,d.rim,half+.001,d.rim-.005,d.lip,6)
    band(half+.001,d.rim-.005,half-.009,d.rim-.012,d.shaded,6)
    band(half-.009,d.rim-.012,half*.34,d.rim-.012,'#32383d',6)
    disk(half*.34,0,0,d.rim-.012,32,'#181b21',0)

    const rotorX=half*.58,rotorRadius=rear?.180:.191
    band(rotorX-.007,rotorRadius,rotorX,rotorRadius,'#41474b',6)
    band(rotorX,rotorRadius,rotorX,rotorRadius-.006,'#92989b',6)
    band(rotorX,rotorRadius-.006,rotorX,.084,'#6a7276',6)
    disk(rotorX-.002,0,0,.087,24,'#3e454b',6)
    for(let j=0;j<12;j++){
      const a=tau*j/12
      for(let k=0;k<2;k++){
        const r=rotorRadius-.014-.031*k,b=a+.092*k
        m.quad(at(rotorX+.001,r,b),at(rotorX+.001,r-.003,b+.018),
          at(rotorX+.001,r-.012,b-.015),at(rotorX+.001,r-.009,b-.034),'#30363b')
      }
    }
    rimFace(m,at,style,d,half)

    band(half-.017,.066,half+.001,.052,d.shaded,6)
    disk(half+.001,0,0,.052,24,d.face,6)
    for(let j=0;j<5;j++){
      const a=tau*j/5+.31,y=.042*Math.cos(a),z=.042*Math.sin(a)
      disk(half+.0018,y,z,.0083,9,d.side,0)
      disk(half+.0029,y,z,.0051,6,'#abb2b3',6)
    }
    disk(half+.0031,0,0,.029,20,d.lip,6)
    disk(half+.0042,0,0,.024,20,'#222a31',0)
    m.tri(at(half+.005,.014,.15),at(half+.005,.017,2.6),at(half+.005,.012,4.8),d.face,6)
    if(style===3)for(let j=0;j<20;j++){
      const a=tau*(j+.5)/20,r=d.rim-.0125
      disk(half-.0015,r*Math.cos(a),r*Math.sin(a),.0039,6,'#edf0df',6)
    }
  }
}

// Mounted to the knuckle, separate from the wheel's spinning rotor.
export function buildCustomCaliper(m,spec,rear){
  const x=width(spec,rear)*.69,depth=.023
  const r=rear?.175:.185
  for(const side of [-1,1]){
    const pt=(rad,ang,face)=>[side*(x+face),rad*Math.sin(ang),rad*Math.cos(ang)]
    for(let i=0;i<5;i++){
      const a=-.47+i*.18,b=a+.18
      const y0=r+(i===0?.006:.015),y1=r+(i===4?.004:.015)
      m.quad(pt(y0,a,0),pt(y1,b,0),pt(r-.039,b,0),pt(r-.039,a,0),'#dc5833',1)
      m.quad(pt(y0,a,-depth),pt(y1,b,-depth),pt(y1,b,0),pt(y0,a,0),'#9a392a',1)
      if(i===1||i===2)m.quad(pt(r-.008,a,.001),pt(r-.008,b,.001),
        pt(r-.015,b,.001),pt(r-.015,a,.001),'#e8ded2',0)
    }
  }
}
