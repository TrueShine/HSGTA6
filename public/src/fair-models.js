// Original fairground machines. Rotor parts are authored in their own pivot frame.
// Ferris cabins stay plumb while the wheel turns. Horses and ship seats use fair.js poses.
import {TAU} from './math.js'
import {wheelRig,carouselRig,shipRig} from './fair.js'

export const colors={deep:'#192e4c',ink:'#223f54',teal:'#327e83',mint:'#89d6c5',red:'#d66453',
  rose:'#f2a28a',cream:'#f9ebc9',gold:'#e7aa54',light:'#ffe7a2',wood:'#ad6850',steel:'#798f98'}
const c=colors
// A front grab handle provides a fixed visual reference at the lower edge
// of the rider's view when the ground is completely out of sight.
export function harnessGrips(m,accent){
  for(const side of [-1,1]){
    const at=(y,z)=>[side*.201,y,z]
    m.beam(at(.32,-.21),at(.34,-.476),.018,c.steel,6)
    m.beam(at(.34,-.476),at(.495,-.496),.024,c.ink)
    m.beam(at(.495,-.496),at(.525,-.437),.018,accent)
    m.beam(at(.525,-.437),at(.47,-.176),.018,c.steel,6)
    m.beam(at(.457,-.491),at(.482,-.494),.026,accent)
  }
}
const arc=(i,n,r,h)=>[Math.sin(i*TAU/n)*r,h,Math.cos(i*TAU/n)*r]
export function drum(m,x,y,z,r0,r1,h,colors,mat=0,n=32){
  const at=(i,r,dy)=>{const p=arc(i,n,r,dy);return [x+p[0],y+p[1],z+p[2]]}
  for(let i=0;i<n;i++){
    const a=at(i,r0,0),b=at(i+1,r0,0),d=at(i,r1,h),e=at(i+1,r1,h)
    const color=Array.isArray(colors)?colors[i%colors.length]:colors
    m.quad(a,b,e,d,color,mat)
    m.tri([x,y+h,z],d,e,color,mat)
  }
}
export function orb(m,x,y,z,rx,ry,rz,color,mat=0,n=12,levels=6){
  const at=(i,j)=>{
    const a=i*TAU/n,b=j*Math.PI/levels-Math.PI/2
    return [x+rx*Math.sin(a)*Math.cos(b),y+ry*Math.sin(b),z+rz*Math.cos(a)*Math.cos(b)]
  }
  for(let j=0;j<levels;j++)for(let i=0;i<n;i++){
    if(j===0)m.tri(at(i,j),at(i+1,j+1),at(i,j+1),color,mat)
    else if(j===levels-1)m.tri(at(i,j),at(i+1,j),at(i,j+1),color,mat)
    else m.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),color,mat)
  }
}
function star(m,x,y,z,r,color,mat=0){
  const p=i=>[x+Math.sin(i*Math.PI/5)*(i%2?r*.43:r),y+Math.cos(i*Math.PI/5)*(i%2?r*.43:r),z]
  for(let i=0;i<10;i++)m.tri([x,y,z],p(i+1),p(i),color,mat)
}
const ringPoint=(a,r,z)=>[r*Math.sin(a),-r*Math.cos(a),z]
function hoop(m,r,z,w,d,color,mat=0,n=48){
  for(let i=0;i<n;i++){
    const a=i*TAU/n,b=(i+1)*TAU/n
    const p=(v,radius,depth)=>ringPoint(v,radius,depth)
    m.quad(p(a,r-w/2,z+d/2),p(b,r-w/2,z+d/2),p(b,r+w/2,z+d/2),p(a,r+w/2,z+d/2),color,mat)
    m.quad(p(a,r+w/2,z-d/2),p(b,r+w/2,z-d/2),p(b,r-w/2,z-d/2),p(a,r-w/2,z-d/2),color,mat)
    m.quad(p(a,r+w/2,z+d/2),p(b,r+w/2,z+d/2),p(b,r+w/2,z-d/2),p(a,r+w/2,z-d/2),color,mat)
    m.quad(p(a,r-w/2,z-d/2),p(b,r-w/2,z-d/2),p(b,r-w/2,z+d/2),p(a,r-w/2,z+d/2),color,mat)
  }
}
function lamp(m,x,y,z,size=.10,color=c.light){
  // Eight facets keep tiny bulbs crisp at night while avoiding dense spheres on every spoke.
  const corners=[[x+size,y,z],[x,y,z+size],[x-size,y,z],[x,y,z-size]]
  for(let k=0;k<4;k++){
    const a=corners[k],b=corners[(k+1)%4]
    m.tri([x,y+size,z],b,a,color,5)
    m.tri([x,y-size,z],a,b,color,5)
  }
}
export function wheelFrame(m){
  const h=wheelRig.height
  // A cantilevered hub keeps the entrance and moving cabins on the east
  // side clear. Both A-frames are braced together behind the rotor.
  for(const [z,bearing] of [[-3.35,-2.35],[-7.38,-5.11]]){
    const middle=z+(bearing-z)*.53
    for(const dir of [-1,1]){
      const foot=[dir*6.4,.28,z],top=[0,h,bearing]
      m.box(foot[0],.14,z,1.92,.67,1.84,'#b9b6a6')
      m.beam(foot,top,.36,c.teal,6)
      m.beam([foot[0],.58,z-.35],[0,h,bearing-.34],.086,c.cream)
      m.box(foot[0],.50,z,.89,.18,1.08,c.ink)
    }
    m.beam([-2.9,h*.53,middle],[2.9,h*.53,middle],.21,c.teal,6)
    m.beam([-6.4,.6,z],[2.7,h*.54,middle],.09,c.mint,6)
    m.beam([6.4,.6,z],[-2.7,h*.54,middle],.09,c.mint,6)
  }
  for(const dir of [-1,1]){
    m.beam([dir*6.4,.28,-7.38],[dir*3,h*.53,-2.82],.16,c.gold,6)
    m.beam([dir*3,h*.53,-6.18],[0,h,-2.35],.16,c.gold,6)
  }
  m.beam([0,h,-5.66],[0,h,2.24],.67,c.gold,6)
  // Stepped boarding apron opens to the east below the lowest cabin.
  const front=wheelRig.axleDepth
  m.box(0,.15,front+2.7,6.75,.42,2.42,'#b2ada0')
  m.box(0,.39,front+2.37,6.75,.23,1.92,c.wood)
  m.box(0,.59,front+2.12,6.75,.18,1.43,c.cream)
  for(const d of [-1,1]){
    for(const z of [front+1.45,front+3.15])m.beam([d*3.29,.3,z],[d*3.29,1.46,z],.052,c.gold,6)
    m.beam([d*3.29,1.46,front+1.45],[d*3.29,1.46,front+3.15],.055,c.ink)
  }
}
export function wheelRotor(m){
  const n=wheelRig.cabins,r=wheelRig.radius
  for(const s of [-1,1]){
    const z=s*1.35
    hoop(m,r,z,.48,.34,c.cream);hoop(m,r-.85,z,.25,.22,c.teal,6)
    hoop(m,r-.09,z+s*.194,.092,.028,c.light,5)
    hoop(m,3.44,z*.60,.34,.26,c.gold,6,24)
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=(i+1)*TAU/n
      m.beam(ringPoint(a,3.4,z*.58),ringPoint(a,r-.24,z),.103,c.cream)
      m.beam(ringPoint(a,3.42,z*.58),ringPoint(b,r-.86,z),.052,c.mint)
      m.beam(ringPoint(a,r-.84,z),ringPoint((a+b)/2,r,z),.069,c.gold,6)
      m.beam(ringPoint((a+b)/2,r,z),ringPoint(b,r-.84,z),.069,c.gold,6)
      for(let k=1;k<=3;k++){
        const [x,y,depth]=ringPoint(a,r*k/4,z+s*.10)
        lamp(m,x,y,depth,.105)
      }
      m.beam(ringPoint(a,r,z),ringPoint(a,r,0),.13,c.gold,6)
      if(s===1){
        m.beam(ringPoint(a,r,z),ringPoint(a,r,wheelRig.axleDepth+.12),.115,c.gold,6)
        m.beam(ringPoint(a,r-.85,z),ringPoint(a,r,wheelRig.axleDepth-.18),.072,c.teal,6)
      }
    }
  }
  hoop(m,1.99,0,.36,3.62,c.teal,6,24)
  for(const s of [-1,1]){
    const z=s*1.99
    for(let i=0;i<24;i++)m.tri([0,0,z],ringPoint(i*TAU/24,1.93,z),ringPoint((i+1)*TAU/24,1.93,z),c.deep)
    star(m,0,0,z+s*.014,1.52,c.light,5)
  }
}
export const cabinColors=[c.teal,c.red,'#527898','#b78947']
export function wheelGondola(m,color){
  const cream=c.cream
  // Open sides make the rider visible, even from the distant plaza.
  m.beam([0,0,-.72],[0,0,.72],.13,c.ink,6)
  for(const side of [-1,1]){
    m.beam([0,0,side*.63],[-.78,-.64,side*.78],.064,c.gold,6)
    m.beam([0,0,side*.63],[.78,-.64,side*.78],.064,c.gold,6)
  }
  m.box(0,-.62,0,2.19,.19,1.97,color,1)
  m.box(0,-.73,0,2.25,.065,2.02,cream)
  m.box(0,-2.32,0,2.07,.19,1.81,c.deep)
  m.box(0,-2.17,0,2.08,.17,1.85,color)
  m.box(0,-1.88,-.28,1.84,.14,.51,'#b77753')
  m.box(0,-1.68,-.58,1.84,.40,.10,cream)
  for(const side of [-1,1]){
    for(const b of [-1,1]){
      m.beam([side*.98,-2.15,b*.84],[side*1.03,-.72,b*.91],.045,cream,6)
    }
    m.box(side, -1.93,0,.09,.41,1.78,color)
    m.beam([side*.99,-1.61,-.87],[side*.99,-1.61,.87],.039,c.gold,6)
    m.box(0,-2.06,side*.90,1.99,.36,.07,color)
    m.box(0,-1.59,side*.88,1.96,.055,.056,c.gold,6)
    m.box(0,-1.99,side*.944,1.42,.039,.018,cream)
  }
}
export function carouselBase(m){
  drum(m,0,-.2,0,8.65,8.45,.54,c.ink,0,40)
  drum(m,0,.34,0,8.42,8.30,.13,c.gold,6,40)
  for(let i=0;i<44;i++){const p=arc(i,44,8.48,.22);lamp(m,p[0],p[1],p[2],.077)}
}
export function carouselCrown(m){
  const ring=32
  drum(m,0,carouselRig.floor,0,8.23,8.20,.08,'#b68161',0,ring)
  drum(m,0,.53,0,1.36,1.05,4.68,[c.red,c.rose],0,16)
  for(let i=0;i<10;i++){
    const a=i*TAU/10,rad=carouselRig.radius+(i%2?-.72:.24),x=Math.cos(a)*rad,z=Math.sin(a)*rad
    m.beam([x,.56,z],[x,5.28,z],.055,c.gold,6)
    m.beam([x,4.97,z],[0,5.50,0],.08,c.cream)
    for(const h of [.7,4.73])orb(m,x,h,z,.10,.13,.10,c.gold,6,8,4)
  }
  // Individual sloping fabric panels meet a scalloped golden valance.
  const palette=[c.red,c.rose,c.cream,c.cream],rim=8.44
  for(let i=0;i<ring;i++){
    const a=arc(i,ring,rim,5.15),b=arc(i+1,ring,rim,5.15)
    const topA=arc(i,ring,1.85,7.15),topB=arc(i+1,ring,1.85,7.15)
    m.quad(a,b,topB,topA,palette[i%4])
    m.tri(topA,topB,[0,7.70,0],palette[i%4])
    const lipA=[a[0],4.84,a[2]],lipB=[b[0],4.84,b[2]],mid=arc(i+.5,ring,rim,4.58)
    m.quad(a,b,lipB,lipA,i%2===0?c.teal:c.mint)
    m.tri(lipA,lipB,mid,c.gold)
    m.beam(a,b,.075,c.gold,6)
    if(i%2===0)m.beam(a,topA,.044,c.cream)
    lamp(m,mid[0],4.74,mid[2],.090)
  }
  drum(m,0,7.53,0,.42,.08,.76,c.gold,6,12)
  m.beam([0,8.15,0],[0,9.02,0],.064,c.cream)
  m.tri([0,8.99,0],[1.17,8.72,0],[0,8.49,0],c.teal)
}
// The horse profile is sculpted along the neck, muzzle and legs with a raised outside knee.
export function carouselAnimal(m,paint){
  const mane=paint===c.cream?'#996c4d':c.cream
  orb(m,0,.82,.08,.37,.41,.78,paint,0,16,8)
  orb(m,0,.92,-.42,.32,.40,.41,paint)
  const profile=[[-.24,.87],[-.39,1.44],[-.64,1.83],[-.88,1.88],[-1.15,1.65],[-1.35,1.57],
    [-1.36,1.40],[-1.26,1.33],[-1.02,1.39],[-.81,1.48],[-.74,1.13],[-.56,.79]]
  const v=(i,s)=>[s*(i>=5&&i<=8?.13:.205),profile[i][1],profile[i][0]]
  for(let i=0;i<profile.length;i++){
    const j=(i+1)%profile.length
    m.quad(v(i,-1),v(j,-1),v(j,1),v(i,1),paint)
    for(const s of [-1,1])m.tri([s*.205,1.48,-.84],v(i,s),v(j,s),paint)
  }
  for(const side of [-1,1]){
    const x=side*.217
    m.tri([x,1.78,-.91],[x*.9,2.06,-.82],[x,1.82,-.68],paint)
    orb(m,x,1.67,-1.01,.029,.040,.037,c.deep,0,8,4)
    m.beam([x,1.56,-.88],[side*.145,1.37,-1.25],.029,c.red)
    m.beam([side*.147,1.4,-1.29],[side*.12,1.49,-1.34],.025,c.gold,6)
    const legs=side<0?[[.45,.47,.71,.17,.91,-.17],[-.40,.52,-.75,.63,-.82,.18]]:
      [[.45,.53,.23,.11,.48,-.18],[-.40,.49,-.54,.19,-.73,-.12]]
    for(const [z0,h0,z1,h1,z2,h2] of legs){
      m.beam([x,h0,z0],[x,h1,z1],.090,paint);orb(m,x,h1,z1,.097,.11,.106,paint,0,8,4)
      m.beam([x,h1,z1],[x,h2,z2],.057,paint)
      orb(m,x,h2,z2-.041,.081,.068,.129,c.ink,0,8,4)
    }
    orb(m,side*.359,.90,.05,.052,.21,.32,c.teal,0,10)
    m.beam([side*.34,.92,.09],[side*.37,.37,.09],.022,c.gold,6)
    m.box(side*.37,.36,.09,.13,.04,.18,c.gold,6)
  }
  for(let i=0;i<5;i++)orb(m,0,1.68-i*.126,-.60+i*.067,.22,.165,.156,mane,0,9,5)
  m.beam([0,1.05,.65],[.05,.92,.99],.125,mane);m.beam([.05,.92,.99],[.10,.52,1.18],.094,mane)
  orb(m,0,1.15,.11,.33,.112,.35,'#734535');orb(m,0,1.20,.34,.28,.127,.078,c.gold,6,10,5)
}
export function shipSupports(m){
  const h=shipRig.height
  for(const s of [-1,1]){
    const z=s*3.6
    for(const d of [-1,1]){
      m.box(d*6.3,.1,z,1.68,.58,1.59,'#b3b0a1')
      m.beam([d*6.3,.36,z],[0,h,z*.75],.27,c.teal,6)
      m.beam([d*6.3,.76,z+s*.26],[0,h,z*.75+s*.27],.061,c.gold,6)
    }
    m.beam([-3.88,5.30,z*.92],[3.88,5.30,z*.92],.14,c.mint,6)
    m.beam([-3.88,5.30,z*.92],[2.18,8.86,z*.84],.068,c.cream,6)
    m.beam([3.88,5.30,z*.92],[-2.18,8.86,z*.84],.068,c.cream,6)
  }
  m.beam([0,h,-3.18],[0,h,3.18],.29,c.ink,6)
  for(const s of [-1,1]){
    orb(m,0,h,s*3.19,.68,.68,.23,c.gold,6,16,7)
    star(m,0,h,s*3.44,.48,c.light,5)
  }
  m.box(0,.18,4.14,8.9,.56,1.86,'#a59d90');m.box(0,.54,3.99,8.9,.18,1.48,c.wood)
}
export function shipHull(m){
  const h=-shipRig.length
  // Parallel planks turn upwards into matching carved prow and stern.
  const profile=[[-8.6,3.75,.08],[-7.8,2.35,.46],[-6.2,.82,1.27],[-4.2,.24,1.85],
    [-2.1,.04,2.02],[0,0,2.06],[2.1,.04,2.02],[4.2,.24,1.85],[6.2,.82,1.27],[7.8,2.35,.46],[8.6,3.75,.08]]
  const at=(p,s,t)=>[p[0],h+p[1]-.73+t*1.37,s*p[2]*(.53+.47*t)]
  for(const s of [-1,1])for(let i=0;i<profile.length-1;i++){
    const a=profile[i],b=profile[i+1],bands=[c.deep,c.teal,c.wood,'#b87b56',c.gold]
    for(let j=0;j<bands.length;j++){
      const t=j/5,u=(j+1)/5
      m.quad(at(a,s,t),at(b,s,t),at(b,s,u),at(a,s,u),bands[j])
    }
    m.beam(at(a,s,1),at(b,s,1),.073,c.cream,6)
    if(s===1){
      m.quad(at(a,-1,0),at(a,1,0),at(b,1,0),at(b,-1,0),c.deep)
      const deck=p=>[p[0],h+p[1]-.02,p[2]*.82]
      const la=deck(a),lb=deck(b)
      m.quad(la,lb,[lb[0],lb[1],-lb[2]],[la[0],la[1],-la[2]],c.wood)
    }
    if(i>=2&&i<=7){
      const mid=a.map((v,k)=>(v+b[k])*.5),[x,y,z]=at(mid,s,.77)
      orb(m,x,y,z+s*.045,.28,.28,.08,i%2?c.red:c.mint,0,10,6)
      orb(m,x,y,z+s*.109,.088,.088,.035,c.gold,6,8,4)
    }
  }
  for(const dir of [-1,1]){
    const tip=[dir*8.6,h+4.18,0]
    m.beam([dir*7.78,h+2.8,0],tip,.16,c.gold,6)
    m.beam(tip,[dir*8.32,h+4.75,0],.15,c.gold,6)
    orb(m,dir*8.25,h+4.69,0,.37,.28,.27,c.cream)
    m.beam([dir*8.11,h+4.64,0],[dir*7.82,h+4.50,0],.053,c.gold,6)
    m.beam([dir*7.85,h+4.48,0],[dir*7.85,h+4.00,0],.028,c.ink)
    lamp(m,dir*7.85,h+3.92,0,.21)
  }
  for(const side of [-1,1]){
    for(const dir of [-1,1]){
      m.beam([0,0,side*1.54],[dir*4.37,h+.65,side*1.54],.155,c.gold,6)
      m.beam([0,-.7,side*1.54],[dir*4.1,h+.67,side*1.54],.049,c.light,5)
    }
    for(let i=-2;i<=2;i++){
      const x=i*1.66,back=i<=0?-.30:.30
      m.box(x,h+.51,side*.70,.66,.18,1.05,c.red)
      m.box(x+back,h+.79,side*.70,.12,.50,1.06,c.teal)
      m.beam([x-back-.03,h+.85,side*.11],[x-back-.03,h+.85,side*1.26],.048,c.ink,6)
    }
  }
}
