// Dash and steering families share the driver's eye origin and metre units.
import {multiply,pose} from './math.js'
import {Mesh,tint} from './mesh.js'
import {finishNormals} from './finish.js'
const profiles={
  k5:['split','wide','#93d8df','#a5a093',2.86],m4:['m','sport','#ee9758','#88929a',2.98],
  roadster:['yoke','portrait','#7ce6e8','#95a2a7',2.72],electric:['two','tablet','#8ce4d4','#adb2a6',2.56],
  executive:['four','lux','#e0c495','#986b48',3.1],mini:['three','round','#f3b963','#a8b5b5',2.22],
  city:['three','compact','#9edce4','#879196',2.08],suv:['four','wide','#b5d3d7','#a19986',2.66],
  track:['track','sport','#edab62','#8b9498',2.70],truck:['four','work','#e1b784','#89918a',1.72],
  bus:['four','work','#91d6a7','#8e9993',0],car:['three','classic','#aacfd8','#a4aba6',2.52]
}
const variants={x5:'suv',sportage:'suv',suv:'suv',dawn:'executive',m4c:'m4',cabrio:'track',sport:'k5',roadster:'roadster',m4:'m4',bus:'bus',semi:'bus',countryman:'mini',morning:'city',casper:'city',compact:'city',
  porter:'truck',bongo:'truck',truck:'truck',rexton:'truck',phantom:'executive',continental:'executive',dbs:'executive',
  model3:'electric',modely:'electric',cybertruck:'electric',cybercab:'electric',ioniq5:'electric',ioniq6:'electric',ev6:'electric',ioniq9:'electric',ev9:'electric'}
export function cabinProfile(type,height=1.5){
  return variants[type]||(height<1.4?'track':height>1.61?'suv':'car')
}
export const trimFor=kind=>profiles[kind]||profiles.car

// Measured from the driver's eye rather than the centre of the chassis.
// The Semi is the only road cab with the driver between the door frames.
export function cabinSides(type,width){
  return type==='semi'?[-width*.465,width*.465]:[-width*.266,width*.675]
}

export function plate(m,x,y,z,w,h,depth,r,color,face=color,mat=0){
  r=Math.min(r,w/3,h/3)
  const path=[[-w/2+r,-h/2],[w/2-r,-h/2],[w/2,-h/2+r],[w/2,h/2-r],
    [w/2-r,h/2],[-w/2+r,h/2],[-w/2,h/2-r],[-w/2,-h/2+r]]
  for(let i=0;i<8;i++){
    const a=path[i],b=path[(i+1)%8],at=(p,s,d)=>[x+p[0]*s,y+p[1]*s,z+d]
    m.tri([x,y,z],at(a,1,0),at(b,1,0),face,mat)
    m.quad(at(a,1,0),at(a,1.04,-depth),at(b,1.04,-depth),at(b,1,0),color)
  }
}
export function steering(style,r,trim,accent){
  const mesh=new Mesh(),path=[]
  if(style==='yoke'){
    const corners=[[-.97,.62],[-.75,.56],[-.70,.06],[-.53,-.39],[-.38,-.50],[.38,-.50],[.53,-.39],[.70,.06],[.75,.56],[.97,.62],[1,.47],[.96,-.16],[.73,-.67],[.47,-.79],[-.47,-.79],[-.73,-.67],[-.96,-.16],[-1,.47]]
    for(const [x,y] of corners)path.push([r*x,r*y,-r*y*.26])
  }else for(let i=0;i<64;i++){
    const a=i*2*Math.PI/64,x=Math.sin(a),y=Math.max(style==='track'?-.78:style==='split'||style==='m'?-.88:-.99,Math.cos(a))
    path.push([r*x,r*y,-r*y*.26])
  }
  if(style==='yoke'){
    for(const side of [-1,1])plate(mesh,side*r*.82,.006,.001,r*.37,r*.90,.023,.022,'#292f32','#414a4e')
  }
  const n=path.length,sides=10,thick=style==='yoke'?.011:.014
  const point=(i,j)=>{
    const [x,y,z]=path[i],a=path[(i+n-1)%n],b=path[(i+1)%n]
    const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,v=j*2*Math.PI/sides
    return [x+thick*dy/d*Math.cos(v),y-thick*dx/d*Math.cos(v),z+thick*Math.sin(v)]
  }
  for(let i=0;i<n;i++)for(let j=0;j<sides;j++)
    mesh.quad(point(i,j),point((i+1)%n,j),point((i+1)%n,j+1),point(i,j+1),'#40484a',19)
  for(const side of [-1,1]){
    const spoke=(inner,y,outer,oy,w,c,d=0)=>mesh.beam([side*inner,y,.006+d],[side*outer,oy,-oy*.26+d],w,c)
    spoke(.041,.006,r*.94,.013,.019,'#353c40')
    spoke(.045,-.011,r*.86,-.002,.004,trim,.007)
    plate(mesh,side*r*.65,.016,.021,r*.30,.029,.009,.005,'#34393b','#242b30')
    for(let j=0;j<3;j++)mesh.box(side*(r*.55+j*.011),.016,.022,.005,.002,.001,'#d7ded9',5)
    if(style!=='two'&&style!=='yoke')spoke(style==='split'?.044:.025,-.031,style==='four'?r*.68:r*.26,-r*(style==='four'?.69:.85),.012,trim)
    if(['track','m','split','yoke'].includes(style))plate(mesh,side*r*.80,.039,-.038,.024,.09,.01,.008,'#414a50',trim)
  }
  plate(mesh,0,-.008,.030,r*1.09,.096,.036,.026,'#282e31','#485053')
  // Embossed centre pad and independent switch packs sit above the structural spokes.
  plate(mesh,0,-.008,.032,r*.94,.078,.004,.020,'#393f40','#424a4b')
  const mark=style==='m'?'M':style==='yoke'?'EV':style==='split'?'K':null
  if(mark)legend(mesh,mark,-.011,-.005,.034,.0027,'#aeb9b8',6)
  else mesh.box(0,.003,.034,.031,.004,.002,trim,6)
  for(const side of [-1,1]){
    const x=r*.71*side
    legend(mesh,side===1?'+':'−',x-.003,.022,.023,.0015,'#cad3d2')
    if(style!=='yoke')for(let i=0;i<16;i++){
      const a=(side>0?1:-1)*(.90+i*.064),stitch=(v,rad)=>[rad*Math.sin(v),rad*Math.cos(v),-r*Math.cos(v)*.26+.011]
      const rr=r-.006
      mesh.beam(stitch(a,rr),stitch(a+.014,rr+.0007),.00065,style==='m'?'#8e6c64':'#65706e')
    }
  }
  finishNormals(mesh,undefined)
  if(style==='m'||style==='track')mesh.box(0,r,-r*.26+.013,.013,.010,.003,accent)
  return mesh
}
const masks=[0x3f,6,0x5b,0x4f,0x66,0x6d,0x7d,7,0x7f,0x6f]
export function digitalNumerals(unit){
  const lines=[[0,1,1,1],[1,1,1,.5],[1,.5,1,0],[1,0,0,0],[0,0,0,.5],[0,.5,0,1],[0,.5,1,.5]]
  return masks.map(mask=>{
    const m=new Mesh()
    for(const [i,[x,y,u,v]] of lines.entries()){
      if(!(mask&(1<<i)))continue
      const dx=(u-x)*unit*.53,dy=(v-y)*unit,l=Math.hypot(dx,dy),ex=-dy/l*.043*unit,ey=dx/l*.043*unit
      const a=x*unit*.53,b=y*unit,c=u*unit*.53,d=v*unit
      m.quad([a-ex,b-ey,.001],[c-ex,d-ey,.001],[c+ex,d+ey,.001],[a+ex,b+ey,.001],'#d5f5ef',3)
    }
    return m
  })
}

export function drawDigits(render,seat,parts,start,pivot,pitch,speed){
  const digits=String(speed)
  for(let i=0;i<digits.length;i++){
    const x=pivot[0]+(i-digits.length*.5)*pitch
    render.push(parts[start+Number(digits[i])],multiply(seat,pose(x,pivot[1],pivot[2])),false)
  }
}

export function tub(m,{left,right,floor,sill,roof,rear,nose,top,trim,upholstery,bus,convertible,cowl=top,manual=false}){
  // Cover the whole footprint, including below and behind the driver's eye.
  m.quad([left,floor,rear],[right,floor,rear],[right,floor,nose],[left,floor,nose],'#323637')
  m.quad([left,floor,nose],[right,floor,nose],[right,cowl,nose],[left,cowl,nose],'#313637')
  for(const side of [left,right]){
    const inward=side===left?1:-1,x=side+.014*inward
    const standard=cowl===top
    const front=standard?nose:-.82
    m.quad([side,floor,nose],[side,floor,rear],[side,sill,rear],[side,sill,front],upholstery)
    if(!standard){
      m.tri([side,floor,nose],[side,sill,front],[side,cowl,nose],upholstery)
    }else{
      m.box(x,sill+.003,(nose+rear)*.5,.042,.025,rear-nose,'#333a3c')
      m.box(x+inward*.012,sill-.065,-.06,.026,.027,.92,trim)
      m.box(x+inward*.042,sill-.19,.02,.088,.066,.66,upholstery)
      m.beam([x+inward*.040,sill-.13,-.27],[x+inward*.055,sill-.125,-.16],.007,'#adbbbe',6)
    }
    const foot=[side,top-.155,nose+.04],head=[side*.92,roof,-.40]
    m.beam(foot,head,bus?.028:.030,'#667074')
    m.beam([foot[0],foot[1],foot[2]-.025],[head[0],head[1],head[2]-.025],.037,'#313638')
    if(convertible)continue
    m.beam([side,sill,.43],[side*.92,roof,.49],.032,'#363b3c')
    m.beam([side,sill,rear],[side*.92,roof,rear-.23],.045,'#485052')
  }
  if(!convertible)m.quad([left*.92,roof,-.40],[right*.92,roof,-.40],[right*.92,roof,rear-.23],[left*.92,roof,rear-.23],'#777c7b')
  m.quad([left,sill,rear],[right,sill,rear],[right,floor,rear],[left,floor,rear],'#353b3d')
  m.box((left+right)/2,sill-.03,rear-.18,right-left,.07,.37,'#393e3f')
  if(cowl===top){
    // Separate backrests and stitching break up the rear bench from the parcel shelf.
    const bays=bus?2:3,back=rear-.31
    for(let i=0;i<bays;i++){
      const w=(right-left)/bays,x=left+w*(i+.5)
      m.box(x,sill-.19,back,w-.014,.34,.112,upholstery)
      for(const side of [-1,1])m.beam([x+side*w*.39,sill-.34,back-.071],[x+side*w*.35,sill-.062,back-.058],.010,'#525a5c')
      for(let j=0;j<5;j++)m.box(x,sill-.11-j*.046,back-.059,w*.62,.003,.003,'#505859')
      m.box(x,floor+.22,rear-.49,w-.012,.10,.41,upholstery)
    }
    for(const x of [left*.39,right*.71])plate(m,x,sill+.03,rear-.32,.20,.13,.05,.035,'#33383b',upholstery)
    if(!bus){
      m.box(right*.61,-.63,.24,.49,.13,.54,upholstery)
      m.box(right*.61,-.43,.45,.47,.45,.095,upholstery)
      plate(m,right*.61,-.13,.46,.20,.13,.05,.035,'#363a3a',upholstery)
    }
  }
  m.box(0,floor+.012,-.27,.43,.018,.64,'#282c2c')
  for(let i=0;i<9;i++)m.box(-.17+i*.039,floor+.023,-.31,.008,.006,.43,'#444a49')
  const mat=[[-.205,-.55],[-.155,-.60],[.17,-.60],[.214,-.53],[.214,.03],[.165,.08],[-.165,.08],[-.205,.03]]
  for(let j=0;j<mat.length;j++){
    const a=mat[j],b=mat[(j+1)%mat.length]
    m.beam([a[0],floor+.024,a[1]],[b[0],floor+.024,b[1]],.003,'#58605e')
  }
  for(let j=0;j<12;j++)m.box(0,floor+.027,-.46+j*.032,.36,.002,.003,'#444a48')
  const pedals=manual?[[-.153,.051,.064],[-.056,.056,.064],[.057,.047,.116]]:[[-.09,.081,.051],[.065,.041,.108]]
  for(const [x,w,h] of pedals){
    const y=floor+.15,z=-.50
    m.beam([x,floor+.29,-.64],[x,y-.008,z-.012],.009,'#475052')
    const point=(u,v,lift=0)=>[x+u,y+v+lift*.5,z-v*.62+lift]
    m.quad(point(-w/2,-h/2),point(w/2,-h/2),point(w/2,h/2),point(-w/2,h/2),'#7c8483',6)
    if(manual){
      for(let j=0;j<4;j++)for(const s of [-1,1]){
        const u=s*w*.217,v=h*(j/4-.375)
        for(let i=0;i<6;i++){
          const p=k=>point(u+.004*Math.cos(k*Math.PI/3),v+.004*Math.sin(k*Math.PI/3),.001)
          m.tri(point(u,v,.001),p(i),p(i+1),'#22272b')
        }
      }
      continue
    }
    for(let i=0;i<4;i++){
      const v=h*(i/4-.39)
      m.quad(point(-w*.42,v,.002),point(w*.42,v,.002),point(w*.42,v+.006,.002),point(-w*.42,v+.006,.002),'#353e40')
    }
  }
}

export function bonnet(m,nose,top,reach,width,paint){
  const center=width*.19,edge=tint(paint,1.52)
  const bands=[[-.50,-.02],[-.45,.028],[-.36,.044],[-.27,.008],[-.19,-.006],[0,0],[.19,-.006],[.27,.008],[.36,.044],[.45,.028],[.50,-.02]]
  const point=(i,t)=>{
    const [s,crease]=bands[i],x=center+s*width*(1-.11*t),z=nose-(reach+nose)*t+.10*Math.abs(s)*t
    // Crown the fenders above the instrument binnacle, keeping the sightline
    // to the lane ahead clear even on a short bonnet.
    const y=top-.11-.12*t*t+crease*(.4+.6*t)+.024*Math.sin(Math.PI*t)
    return [x,Math.min(z*.166,y),z]
  }
  for(let i=1;i<bands.length;i++)for(let j=0;j<4;j++){
    const a=j/4,b=(j+1)/4
    m.quad(point(i-1,a),point(i,a),point(i,b),point(i-1,b),i===2||i===9?edge:paint,1)
  }
  for(const x of [-width*.266+.19,width*.27]){
    m.beam([x,top-.111,nose+.03],[x+.21,top-.094,nose-.13],.007,'#282e31')
    m.beam([x+.07,top-.094,nose-.10],[x+.46,top-.092,nose-.16],.006,'#303638')
  }
}

// Tiny engraved legends share each static interior mesh. Horizontal runs keep
// them legible on compact displays without a texture or extra draw calls.
const font={K:['101','110','100','110','101'],M:['10001','11011','10101','10001','10001'],
  H:['101','101','111','101','101'],'/':['001','001','010','100','100'],
  R:['110','101','110','101','101'],P:['110','101','110','100','100'],D:['110','101','101','101','110'],
  N:['1001','1101','1011','1001','1001'],E:['111','100','110','100','111'],
  V:['101','101','101','101','010'],A:['010','101','111','101','101'],
  I:['1','1','1','1','1'],L:['100','100','100','100','111'],C:['111','100','100','100','111'],
  T:['111','010','010','010','010'],S:['111','100','111','001','111'],U:['101','101','101','101','111'],
  '+':['000','010','111','010','000'],'−':['000','000','111','000','000'],' ':['0','0','0','0','0']}
export function legend(m,text,x,y,z,step,color,material=5){
  for(const char of text){
    const glyph=font[char];if(!glyph)continue
    for(let row=0;row<5;row++){
      for(const run of glyph[row].matchAll(/1+/g)){
        const a=x+run.index*step,b=a+run[0].length*step,top=y+(4-row)*step
        m.quad([a,top,z],[b,top,z],[b,top+step,z],[a,top+step,z],color,material)
      }
    }
    x+=(glyph[0].length+1)*step
  }
}
