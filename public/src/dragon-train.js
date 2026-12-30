// Each two-seat car has its own frame on the track. Front is -Z and Y=0 is rail top.
import {clamp,mix,multiply,pose,TAU} from './math.js'
import {orb} from './fair-models.js'
import {buildSeatedDriver,outfits,ridingClothes} from './people.js'

const jade='#17877d',aqua='#65cdb0',pine='#175854',ink='#203e43'
const saffron='#e1aa56',honey='#f8cc79',ivory='#ffead1',oak='#af7952'
const steel='#708486',iron='#36474c',tyre='#303d3e',hide='#a9553f'
const signs=[-1,1]
const stations=[
  // z, width at the gunwale, gunwale height, keel height.
  [-1.36,.69,.91,.48],[-1.19,.88,1.07,.43],[-.89,1.00,1.12,.407],
  [-.44,1.045,1.065,.40],[.15,1.052,.99,.394],[.60,1.04,1.06,.405],
  [1.03,.98,1.16,.425],[1.33,.83,1.09,.47],[1.39,.73,.99,.53]
]
function profile(z){
  const i=stations.findIndex(s=>s[0]>=z)
  if(i<=0)return i<0?stations[stations.length-1]:stations[0]
  const a=stations[i-1],b=stations[i],f=(z-a[0])/(b[0]-a[0])
  return [z,mix(a[1],b[1],f),mix(a[2],b[2],f),mix(a[3],b[3],f)]
}
function sidePoint(side,z,f,raised=0){
  const [,width,top,keel]=profile(z)
  return [side*(width-.18+.18*f+raised),mix(keel,top,f),z]
}
function shell(m){
  for(const side of signs){
    const strip=(a,b,f,g,color,mat=0,lift=0)=>m.quad(sidePoint(side,a,f,lift),sidePoint(side,b,f,lift),sidePoint(side,b,g,lift),sidePoint(side,a,g,lift),color,mat)
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1][0],b=stations[i][0]
      strip(a,b,0,.16,ink);strip(a,b,.16,.20,saffron,6);strip(a,b,.20,.83,pine)
      strip(a,b,.83,.88,honey,6);strip(a,b,.88,1,jade)
      m.beam(sidePoint(side,a,1),sidePoint(side,b,1),.034,saffron,6)
      // The inner side is timber and remains visible from the rider's eye.
      const inner=(z,f)=>sidePoint(side,z,f,-.081)
      m.quad(inner(a,.17),inner(a,1),inner(b,1),inner(b,.17),oak)
      m.quad(sidePoint(side,a,1),inner(a,1),inner(b,1),sidePoint(side,b,1),honey)
    }
    for(const [row,f] of [[0,.66],[1,.45]]){
      for(let i=0;i<9;i++){
        const z=-1.15+i*.266+row*.12
        const p=(d,h,r=.012)=>sidePoint(side,z+d,f+h,r)
        const base=p(0,-.005,.032)
        // Shingled enamel scales with one raised spine and a gold trailing edge.
        const top=p(-.12,.105),back=p(.114,.08),point=p(.147,-.042),tip=p(.022,-.156),front=p(-.094,-.075)
        m.tri(top,back,base,i%3?jade:'#29988a')
        m.tri(back,point,base,aqua);m.tri(point,tip,base,'#51aa91')
        m.tri(tip,front,base,jade);m.tri(front,top,base,pine)
        m.beam(point,tip,.009,saffron,6)
      }
    }
    for(const z of [-1.13,-.78,-.22,.35,.83,1.17]){
      const [x,y]=sidePoint(side,z,.92,.024)
      orb(m,x,y,z,.022,.029,.03,honey,6,6,4)
    }
  }
  // Closed bow and stern, open footwell.
  for(const station of [stations[0],stations.at(-1)]){
    const [z]=station,a=f=>sidePoint(-1,z,f),b=f=>sidePoint(1,z,f)
    m.quad(a(0),b(0),b(.22),a(.22),ink);m.quad(a(.22),b(.22),b(.91),a(.91),jade)
    m.quad(a(.91),b(.91),b(1),a(1),saffron,6)
    m.beam(a(1),b(1),.034,saffron,6)
  }
  m.box(0,.40,0,1.24,.12,2.35,ink,6)
  for(let i=0;i<12;i++){
    const z=-1.185+i*.21,a=z-.1,b=z+.1
    const edge=t=>profile(t)[1]-.235
    m.quad([-edge(b),.60,b],[edge(b),.60,b],[edge(a),.60,a],[-edge(a),.60,a],i%3===1?'#bc8b62':oak)
  }
}
function wheels(m){
  const disc=(x,z,r,depth,color,end)=>{
    const at=(x,i)=>[x,.185+r*Math.sin(i*TAU/16),z+r*Math.cos(i*TAU/16)]
    for(let i=0;i<16;i++){
      const a=x-depth/2,b=x+depth/2
      m.quad(at(a,i),at(a,i+1),at(b,i+1),at(b,i),color)
      for(const edge of [a,b])m.tri([edge,.185,z],at(edge,i),at(edge,i+1),end,6)
    }
  }
  for(const z of [-.91,.90]){
    m.box(0,.244,z,1.65,.116,.15,iron,6)
    for(const s of signs){
      disc(s*.78,z,.185,.164,tyre,'#4e6162')
      disc(s*.871,z,.125,.034,steel,steel)
      disc(s*.893,z,.064,.034,saffron,honey)
      m.beam([s*.637,.22,z],[s*.635,.43,z+.113],.064,iron,6)
    }
  }
  m.beam([0,.355,1.05],[0,.345,1.53],.078,steel,6)
  orb(m,0,.345,1.51,.117,.086,.104,iron,6,8,4)
}
function seats(m){
  for(const s of signs){
    const x=s*.45
    // Low lumbar bolsters and a padded back, both clear the seated avatar's legs.
    m.box(x,.733,.18,.61,.27,.69,iron)
    orb(m,x,.954,.10,.398,.124,.389,hide,0,14)
    const seatSection=(y,w,z,d)=>[[-w,y,z],[w,y,z],[w,y,z+d],[-w,y,z+d]].map(([u,h,v])=>[x+u,h,v])
    const padded=[seatSection(1.00,.34,.30,.16),seatSection(1.09,.377,.285,.18),seatSection(1.37,.34,.322,.17),
      seatSection(1.58,.294,.37,.14),seatSection(1.635,.225,.397,.10)]
    for(let i=1;i<padded.length;i++)for(let j=0;j<4;j++){
      const a=padded[i-1],b=padded[i],next=(j+1)%4
      m.quad(a[j],a[next],b[next],b[j],j===0?hide:'#813e32')
    }
    m.quad(...padded.at(-1),'#b57150')
    for(const offset of [-.161,0,.161])m.beam([x+offset,1.11,.278],[x+offset*.8,1.52,.351],.008,'#cc8961')
    for(const d of signs){
      orb(m,x+d*.337,1.065,.12,.087,.105,.292,'#784333',0,10)
      m.beam([x+d*.34,.975,-.36],[x+d*.29,1.225,-.143],.028,steel,6)
    }
    m.beam([x-.29,1.225,-.143],[x+.29,1.225,-.143],.052,ink)
    m.beam([x-.235,1.231,-.143],[x+.235,1.231,-.143],.048,'#444f4d')
    for(const dx of [-.25,.25])m.box(x+dx,1.225,-.143,.025,.11,.108,saffron,6)
  }
  m.box(0,.981,-1.05,.87,.061,.28,'#4a766d')
}

// Branches, curled whiskers and a curved tail taper along a short polyline.
function taper(m,points,widths,color,mat=0){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2]
    const len=Math.hypot(ax,ay,az),d=Math.hypot(ax,az)
    const ux=d?az/d:1,uz=d?-ax/d:0
    const vx=-ay*uz/len,vy=(ax*uz-az*ux)/len,vz=ay*ux/len
    const edge=(p,r,j)=>{const c=Math.cos(j*TAU/8),s=Math.sin(j*TAU/8)
      return [p[0]+r*(ux*c+vx*s),p[1]+r*vy*s,p[2]+r*(uz*c+vz*s)]}
    for(let j=0;j<8;j++){
      const p=edge(a,widths[i-1],j),q=edge(a,widths[i-1],j+1)
      if(widths[i]===0)m.tri(p,q,b,color,mat)
      else m.quad(p,q,edge(b,widths[i],j+1),edge(b,widths[i],j),color,mat)
    }
    if(i+1<points.length)orb(m,...b,widths[i],widths[i],widths[i],color,mat,8,4)
  }
}
function mane(m,side,x,y,z,size,color){
  const p=(dx,dy,dz)=>[side*(x+dx*size),y+dy*size,z+dz*size]
  const a=p(0,-.12,-.12),b=p(.14,.12,0),d=p(0,.05,.18),tip=p(.29,.34,.35),ridge=p(.165,.12,.09)
  m.tri(a,b,ridge,color);m.tri(ridge,b,tip,honey)
  m.tri(d,ridge,tip,color);m.tri(a,ridge,d,jade);m.tri(a,d,tip,pine)
}
function dragonHead(m){
  // A long jade muzzle, forked antlers and ribbon whiskers form the dragon.
  // The head sits between the front seats' sightlines on the nose of the car.
  orb(m,0,.99,-1.05,.39,.29,.32,pine,0,16)
  orb(m,0,1.18,-1.23,.356,.306,.368,jade,0,16)
  orb(m,0,1.20,-1.405,.339,.28,.336,jade,0,16)
  orb(m,0,1.080,-1.642,.279,.104,.298,ivory,0,16)
  orb(m,0,1.14,-1.683,.285,.084,.273,'#773f35',0,16)
  orb(m,0,1.215,-1.692,.28,.138,.243,'#5bb497',0,16)
  for(const s of signs){
    orb(m,s*.185,1.269,-1.825,.096,.072,.108,'#73b69a',0,12)
    orb(m,s*.19,1.294,-1.901,.046,.031,.033,ink,0,10)
    taper(m,[[s*.215,1.178,-1.736],[s*.219,1.132,-1.717]],[.025,0],ivory)
    orb(m,s*.277,1.332,-1.489,.094,.113,.13,'#255b59',0,12)
    orb(m,s*.321,1.333,-1.502,.071,.077,.098,'#ffdc8c',0,12)
    orb(m,s*.358,1.336,-1.549,.041,.053,.051,'#264644',0,12)
    orb(m,s*.372,1.353,-1.572,.016,.017,.018,ivory,5,8,4)
    taper(m,[[s*.299,1.393,-1.609],[s*.32,1.427,-1.51],[s*.339,1.431,-1.388],[s*.397,1.492,-1.274]],
      [.018,.028,.031,0],saffron,6)
    for(const [i,[x,y,z,k]] of [[.21,1.27,-1.19,.93],[.25,1.18,-1.23,.75],[.22,1.09,-1.22,.61]].entries())
      mane(m,s,x,y,z,k,i%2?'#58a88b':'#3c9d83')
    const horn=[[s*.196,1.425,-1.28],[s*.232,1.54,-1.226],[s*.259,1.598,-1.103],[s*.289,1.659,-1.076]]
    taper(m,horn,[.054,.041,.026,0],honey,6)
    taper(m,[horn[1],[s*.297,1.578,-1.224],[s*.326,1.623,-1.238]],[.029,.015,0],saffron,6)
    // The long whisker sweeps out and back, exposing a gap under the curl.
    taper(m,[[s*.187,1.23,-1.816],[s*.339,1.17,-1.823],[s*.466,1.12,-1.763],[s*.615,1.141,-1.677],
      [s*.686,1.212,-1.62],[s*.642,1.263,-1.605],[s*.591,1.249,-1.613]],
      [.029,.024,.021,.018,.014,.009,0],honey,6)
  }
  orb(m,0,1.456,-1.45,.074,.026,.091,'#e9bc65',6,12,4)
  orb(m,0,1.47,-1.45,.044,.020,.057,'#c76348',5,12,4)
  for(const s of signs){
    taper(m,[[s*.08,1.064,-1.86],[s*.11,.978,-1.864],[s*.115,.899,-1.79],[s*.102,.88,-1.70]],
      [.045,.032,.021,0],saffron)
    m.beam([s*.10,.681,-1.365],[s*.36,.738,-1.365],.014,saffron,6)
    m.beam([s*.36,.738,-1.365],[s*.53,.727,-1.365],.011,honey,6)
  }
  orb(m,0,.698,-1.373,.082,.082,.027,saffron,6,12)
  orb(m,0,.698,-1.393,.048,.048,.019,'#d5794e',5,10)
}
function tail(m){
  const curve=[[0,.84,1.08],[.031,1.02,1.31],[.109,1.126,1.53],[.207,1.201,1.75],[.285,1.31,1.91],
    [.271,1.438,1.935],[.21,1.505,1.855],[.167,1.494,1.792]]
  taper(m,curve,[.208,.183,.143,.114,.086,.054,.029,0],jade)
  for(let i=1;i<=4;i++){
    const [x,y,z]=curve[i],k=1-i*.13,a=[x-.079*k,y+.08*k,z-.088*k],b=[x+.079*k,y+.08*k,z-.088*k]
    const tip=[x+.022*k,y+.27*k,z+.12*k],back=[x,y+.093*k,z+.085*k]
    m.tri(a,b,tip,honey);m.tri(a,tip,back,saffron);m.tri(b,back,tip,saffron)
  }
}
function buildCar(m,index){
  shell(m);wheels(m);seats(m)
  if(index===0)dragonHead(m)
  if(index===5)tail(m)
}
function riderArm(m,side,outfit){
  const c=ridingClothes(outfit)
  const shoulder=[0,0,0],elbow=[side*.031,-.208,-.078],wrist=[-side*.067,-.281,-.305]
  // Radius shrinks from jacket sleeve to forearm to the curled hand.
  taper(m,[shoulder,[side*.022,-.153,-.057],elbow],[.079,.063,.054],c.sleeve)
  taper(m,[elbow,[-side*.025,-.247,-.178],wrist],[.052,.042,.031],c.forearm)
  const skin=ridingClothes(1).forearm // The short-sleeved outfit exposes the avatar's skin.
  orb(m,wrist[0],wrist[1]-.005,wrist[2]-.014,.040,.046,.05,skin,0,9,5)
  orb(m,wrist[0]-side*.029,wrist[1]+.014,wrist[2]-.022,.018,.026,.027,skin,0,7,4)
}
export function drawDragonCar(actors,frame,index,riders=[]){
  if(!Number.isInteger(index)||index<0||index>5)return
  const kind=index===0?'head':index===5?'tail':'car'
  actors.r.push(actors.geometry('dragon-train-'+kind,m=>buildCar(m,index)),frame,true)
  for(const rider of riders){
    if(rider.firstPerson||!Number.isInteger(rider.slot)||rider.slot<0||Math.floor(rider.slot/2)!==index)continue
    const outfit=Number.isInteger(rider.outfit)&&outfits[rider.outfit]?rider.outfit:0
    const hips=multiply(frame,pose(rider.slot%2?.45:-.45,1.07,.11))
    actors.r.push(actors.geometry('dragon-rider-'+outfit,m=>buildSeatedDriver(m,outfit)),hips,true)
    const raise=clamp(rider.raise||0,0,1)
    for(const s of signs){
      const arm=actors.geometry('dragon-arm-'+s+'-'+outfit,m=>riderArm(m,s,outfit))
      const shoulder=pose(s*.209,.459,.102,0,raise*2.43,s*raise*.12)
      actors.r.push(arm,multiply(hips,shoulder),false)
    }
  }
}
