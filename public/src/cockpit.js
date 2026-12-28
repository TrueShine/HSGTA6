// Driver-eye coordinates in metres. Forward is -Z. Moving parts rotate locally about Z.
import {Mesh,tint} from './mesh.js'

function dial(mesh,x,y,z,r){
  const point=(a,radius,depth)=>[x+Math.sin(a)*radius,y+Math.cos(a)*radius,z+depth]
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20,b=(i+1)*Math.PI/20
    mesh.quad(point(a,r,0),point(b,r,0),point(b,r*.92,0),point(a,r*.92,0),'#69747a')
    mesh.tri([x,y,z],point(b,r*.92,0),point(a,r*.92,0),'#111c22')
  }
  for(let i=0;i<=24;i++){
    const a=(i/24-.5)*4.54,major=i%3===0
    mesh.beam(point(a,r*.85,.001),point(a,r*(major?.60:.74),.001),major?.0014:.00075,
      i>=21?'#ff7757':'#d6ebea',3)
  }
}

function steering(radius){
  const mesh=new Mesh(),sides=8,segments=48
  const point=(i,j)=>{
    const a=i*2*Math.PI/segments,b=j*2*Math.PI/sides
    const r=radius+.012*Math.cos(b)
    return [Math.sin(a)*r,Math.max(-radius*.92,Math.cos(a)*r),.012*Math.sin(b)]
  }
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++)
    mesh.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),j===1?'#303638':'#212729')
  for(const side of [-1,1]){
    mesh.beam([side*.025,-.006,-.003],[side*(radius-.005),.005,0],.012,'#303638')
    mesh.beam([side*.032,-.011,.01],[side*(radius-.018),.001,.01],.0023,'#969e9e')
    for(let i=0;i<3;i++)mesh.box(side*(.05+i*.011),.004,.012,.007,.003,.002,'#bbc3c0')
    mesh.beam([side*.024,-.013,-.004],[side*.03,-radius*.91,0],.009,'#393f41')
  }
  mesh.box(0,-.005,.004,.083,.052,.028,'#282d2e')
  mesh.box(0,.002,.019,.021,.003,.002,'#a3a9aa')
  return mesh
}

export function buildCockpit(kind='car',paint='#282c30'){
  const bus=kind==='bus',sport=kind==='sport',suv=kind==='suv'
  const cabin=new Mesh(),needle=new Mesh()
  const left=bus?-.59:-.47,right=bus?1.66:sport?.91:1.03
  const nose=bus?-1.33:suv?-1.29:sport?-1.49:-1.36
  const top=bus?-.33:sport?-.29:-.30
  const skin=sport?'#252a2e':bus?'#374044':'#343a3c'
  // A chamfered dash top meets a padded brow and fascia at its cabin edge.
  const section=[[nose,top-.075],[-.93,top+.025],[-.70,top+.06],[-.60,top+.038],[-.57,top-.025],[-.59,top-.18]]
  for(let i=1;i<section.length;i++){
    const [z0,y0]=section[i-1],[z1,y1]=section[i]
    cabin.quad([left,y0,z0],[left,y1,z1],[right,y1,z1],[right,y0,z0],i===4?'#292e30':skin)
  }
  cabin.beam([left,top+.029,-.596],[right,top+.029,-.596],.002,'#92928a')
  for(const [x,w] of [[left+.095,.13],[.41,.24],[right-.12,.17]]){
    cabin.box(x,top-.005,-.574,w,.044,.014,'#141a1c')
    for(let i=0;i<3;i++)cabin.box(x,top-.016+i*.011,-.563,w*.93,.002,.009,'#636b6b')
  }
  for(const side of [left,right]){
    const foot=[side,top-.052,nose+.24],head=[side*.86,bus?.60:sport?.36:.47,bus?-.94:-.53]
    cabin.beam(foot,head,bus?.032:.036,'#636766')
    cabin.beam([foot[0],foot[1],foot[2]-.035],[head[0],head[1],head[2]-.035],.041,'#393e40')
  }
  if(!bus){
    const far=sport?-2.73:suv?-2.42:-2.50
    const back=top-.074,front=suv?-.57:sport?-.72:-.65
    const hoodPoint=(x,t)=>[x,back+(front-back)*t+(.017*Math.cos((x-.27)*2.3)),nose+(far-nose)*t]
    const bands=[left-.10,left+.08,left+.14,right-.17,right-.10,right+.04]
    for(let i=1;i<bands.length;i++){
      const a=bands[i-1],b=bands[i]
      cabin.quad(hoodPoint(a,0),hoodPoint(b,0),hoodPoint(b,1),hoodPoint(a,1),tint(paint,i===2||i===4?1.19:1))
    }
  }
  const wheelPivot=[0,bus?-.291:-.262,bus?-.55:-.52]
  const clusterY=top+.077
  const needlePivot=[.045,clusterY,-.636]
  cabin.box(0,clusterY-.003,-.654,.223,.098,.031,'#21282a')
  cabin.box(0,clusterY+.050,-.665,.237,.011,.069,'#303537')
  for(const x of [-.048,.045])dial(cabin,x,needlePivot[1],-.636,.042)
  cabin.beam([-.048,needlePivot[1],-.633],[-.071,needlePivot[1]+.014,-.633],.0016,'#ff845e',3)
  needle.tri([-.0027,-.004,.004],[.0027,-.004,.004],[0,.032,.004],'#ff714a',3)
  needle.box(0,0,.005,.008,.008,.003,'#ced6d3')
  // Mirror hangs at the passenger edge of the windscreen, with a neutral shaded face.
  cabin.beam([.295,.38,-.81],[.295,.285,-.81],.009,'#393d3c')
  cabin.box(.295,.263,-.81,.186,.053,.031,'#272c2e')
  cabin.box(.295,.263,-.792,.17,.04,.004,'#788789')
  cabin.box(.295,.272,-.789,.169,.019,.002,'#94a8b3')
  cabin.box(.295,.251,-.789,.169,.014,.002,'#555e62')
  for(const side of [-1,1])cabin.beam([.295+side*.023,.244,-.787],[.295+side*.004,.258,-.787],.0011,'#c7ced1')
  return {cabin,wheel:steering(bus?.143:sport?.117:.124),needle,wheelPivot,needlePivot}
}
