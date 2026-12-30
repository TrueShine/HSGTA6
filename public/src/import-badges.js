import {badgeFace, badgeMetal, ellipse, lettering} from './badge-metal.js'

// Body-local centres, finished dimensions and left-to-right depth samples in
// metres. Convertible panels have their own grids after the donor body is resized.
const mounts={
  model3: [
    ['tesla','hood',[0,-2.17,0.114,0.094, 0.64005,0.64022,0.6404,0.64057,0.64074,0.64057,0.6404,0.64022,0.64005,0.65529,0.65547,0.65564,0.65582,0.65599,0.65583,0.65565,0.65547,0.6553,0.67118,0.67135,0.67153,0.67171,0.67188,0.67172,0.67156,0.6714,0.67124]],
    ['teslaWord','rear',[0,0.85,0.39,0.032, 2.25554,2.25703,2.25757,2.25812,2.25867,2.25811,2.25756,2.25701,2.25553,2.25706,2.25861,2.25922,2.25977,2.26032,2.25965,2.25909,2.25854,2.25705,2.25858,2.26014,2.26081,2.26142,2.26197,2.2613,2.26064,2.26006,2.25857]],
  ],
  modely: [
    ['tesla','hood',[0,-2.22,0.114,0.094, 0.80717,0.80782,0.80721,0.8221,0.82271,0.82213,0.83735,0.83793,0.83735]],
    ['teslaWord','rear',[0,0.915,0.41,0.032, 2.29665,2.29809,2.29864,2.29917,2.2997,2.29903,2.2985,2.29797,2.29668,2.29765,2.29908,2.2997,2.30023,2.30076,2.30006,2.29949,2.29896,2.29767,2.29864,2.30007,2.30076,2.30129,2.30182,2.30113,2.30048,2.29995,2.29867]],
  ],
  gt3rs: [
    ['crest','hood',[0,-2.08,0.067,0.085, 0.49954,0.499,0.49846,0.49924,0.50002,0.52203,0.52118,0.52034,0.5212,0.52204,0.53179,0.53089,0.52999,0.53129,0.53259]],
    ['PORSCHE','rear',[0,0.779,0.51,0.03, 2.2242,2.22549,2.22595,2.22701,2.22807,2.22936,2.22824,2.22712,2.22816,2.18154,2.18235,2.18091,2.18074,2.1818,2.18342,2.18504,2.18414,2.1848,2.13887,2.13921,2.13778,2.13634,2.13553,2.13715,2.13877,2.14039,2.14145]],
  ],
  cabrio: [
    ['crest','hood',[0,-2.055,0.067,0.085, 0.48988,0.48934,0.4888,0.48958,0.49036,0.51214,0.51129,0.51043,0.5113,0.51214,0.5218,0.52089,0.51999,0.52129,0.5226]],
    ['PORSCHE','rear',[0,0.769,0.51,0.03, 2.18691,2.18873,2.1881,2.18915,2.19019,2.1918,2.19126,2.19015,2.19161,2.145,2.14635,2.14493,2.1437,2.14475,2.14635,2.14795,2.14793,2.14903,2.10512,2.10397,2.10233,2.10021,2.09808,2.1002,2.10233,2.1041,2.10644]],
  ],
  taycan: [
    ['crest','hood',[0,-2.252,0.067,0.085, 0.54708,0.54608,0.54828,0.56128,0.55906,0.56131,0.57143,0.56918,0.57204]],
    ['PORSCHE','rear',[0,0.796,0.54,0.031, 2.44787,2.45131,2.45245,2.4536,2.45474,2.45372,2.45255,2.45139,2.44798,2.42539,2.42826,2.42918,2.43033,2.43147,2.43107,2.4299,2.42874,2.42707,2.4029,2.40558,2.40591,2.40705,2.4082,2.40789,2.40725,2.40609,2.40446]],
  ],
  continental: [
    ['wings','hood',[0,-2.235,0.152,0.061, 0.77245,0.77319,0.7725,0.7774,0.77813,0.77746,0.78239,0.78308,0.7824]],
    ['wings','rear',[0,0.787,0.152,0.061, 2.38894,2.39,2.38893,2.38893,2.39,2.38893,2.38893,2.39,2.38894]],
    ['BENTLEY','rear',[0,0.686,0.37,0.027, 2.38742,2.39,2.38742,2.38742,2.39,2.38741,2.38741,2.39,2.38741]],
  ],
  phantom: [
    ['rr','rear',[0,0.822,0.041,0.07, 2.84577,2.846,2.84577,2.84577,2.846,2.84577,2.84577,2.846,2.84577]],
  ],
  dawn: [
    ['rr','rear',[0,0.761,0.041,0.07, 2.61097,2.61118,2.61097,2.61097,2.61118,2.61097,2.61097,2.61118,2.61097]],
  ],
  amggt: [
    ['medal','hood',[0,-2.102,0.06,0.061, 0.72159,0.72184,0.72161,0.72473,0.72498,0.72475,0.72787,0.72812,0.72789]],
    ['grilleStar','front',[0,0.574,0.156,0.156, 2.32296,2.32296,2.32053,2.32053,2.3181,2.3181]],
    ['star','rear',[0,0.72,0.085,0.085, 2.26644,2.267,2.26644,2.26644,2.267,2.26644,2.26644,2.267,2.26643]],
  ],
  r8: [
    ['rings','hood',[0,-1.91,0.18,0.061, 0.57503,0.57411,0.57319,0.57226,0.57134,0.57239,0.57331,0.57423,0.57516,0.57955,0.57862,0.5777,0.57677,0.57585,0.57693,0.57801,0.57909,0.58011,0.58406,0.58313,0.58221,0.58129,0.58036,0.58144,0.58252,0.5836,0.58468]],
    ['rings','rear',[0,0.732,0.179,0.062, 2.1891,2.1905,2.1891,2.1891,2.1905,2.1891,2.1891,2.1905,2.1891]],
  ],
  dbs: [
    ['aston','hood',[0,-2.188,0.154,0.058, 0.70932,0.70952,0.70972,0.70992,0.71012,0.70994,0.70975,0.70957,0.70936,0.71521,0.71541,0.71561,0.71581,0.71601,0.71583,0.71564,0.71546,0.71527,0.72116,0.72135,0.72153,0.72172,0.7219,0.72172,0.72153,0.72135,0.72116]],
    ['aston','rear',[0,0.64,0.154,0.058, 2.32007,2.321,2.32006,2.32006,2.321,2.32006,2.32006,2.321,2.32005]],
  ],
}

const enamel=0x20262a,pale=0xc9d1d1,gold=0xc99e51,red=0x8d3233
const oval=(x,y,w,h,n=24)=>ellipse(w,h,n).map(([u,v])=>[u+x,v+y])

function die(mesh,f,metal) {
  const xy=([x,y])=>[x*f.w,y*f.h]
  function panel(outline,colour,height=.003,material=6) {
    const area=outline.reduce((a,p,i)=>{
      const q=outline[(i+1)%outline.length]
      return a+p[0]*q[1]-q[0]*p[1]
    },0)
    const rim=(area<0?[...outline].reverse():outline).map(p=>f.point(...xy(p),height))
    for(let i=1;i<rim.length-1;i++)mesh.tri(rim[0],rim[i],rim[i+1],colour,material)
  }
  function strip(path,mm,closed=false,lift=0) {
    f.stroke(path.map(xy),mm/1000,closed,lift)
  }
  function stamp(outline,colour,height=.0045) {
    const area=outline.reduce((sum,[x,y],i)=>{
      const [u,v]=outline[(i+1)%outline.length]
      return sum+x*v-y*u
    },0)
    if(area<0)outline=[...outline].reverse()
    const center=outline.reduce(([x,y],[u,v])=>[x+u/outline.length,y+v/outline.length],[0,0])
    const inset=outline.map(([x,y])=>[x*.92+center[0]*.08,y*.92+center[1]*.08])
    panel(inset,colour,height)
    for(let i=0;i<outline.length;i++){
      const j=(i+1)%outline.length,a=outline[i],b=outline[j]
      mesh.quad(f.point(...xy(a),.0013),f.point(...xy(b),.0013),
        f.point(...xy(inset[j]),height),f.point(...xy(inset[i]),height),b[0]>a[0]?metal[2]:metal[0],6)
    }
  }
  // Two ruled edges can bend independently to define an enamel or forged strip.
  function band(top,bottom,colour,height=.003,material=6){
    for(let i=1;i<top.length;i++)panel([top[i-1],top[i],bottom[i],bottom[i-1]],colour,height,material)
  }
  // Shallow enamel lettering is printed inside a badge. The separate trunk
  // characters use the thicker bevelled extrusion from the shared letter dies.
  function ink(path,mm,colour,height,closed=false){
    const points=path.map(xy)
    for(let i=0;i<points.length-(closed?0:1);i++){
      const a=points[i],b=points[(i+1)%points.length],dx=b[0]-a[0],dy=b[1]-a[1]
      const scale=mm*.0005/(Math.hypot(dx,dy)||1),nx=-dy*scale,ny=dx*scale
      mesh.quad(f.point(a[0]-nx,a[1]-ny,height),f.point(b[0]-nx,b[1]-ny,height),
        f.point(b[0]+nx,b[1]+ny,height),f.point(a[0]+nx,a[1]+ny,height),colour,0)
    }
  }
  function label(name,x,y,w,h,colour,height){
    lettering({w:f.w*w,h:f.h*h,stroke:(points,width,closed)=>{
      const path=points.map(([u,v])=>[x+u/f.w,y+v/f.h])
      ink(path,width*1000,colour,height,closed)
    }},name)
  }
  return {panel,stamp,strip,band,ink,label,metal}
}

function tesla({panel,strip,band,metal}){
  const xs=[-.475,-.31,-.15,0,.15,.31,.475],arch=x=>.393-.70*x*x
  band(xs.map(x=>[x,arch(x)+.076]),xs.map(x=>[x*.939,arch(x)+.022]),metal[2],.0045)
  strip(xs.map(x=>[x,arch(x)+.063]),1.35)
  const inner=[[-.412,.172],[-.304,.162],[-.174,.179],[-.070,.198],[0,.16],[.070,.198],[.174,.179],[.304,.162],[.412,.172]]
  band(inner.map(([x])=>[x*1.065,arch(x)-.011]),inner,metal[1],.0041)
  panel([[-.13,.205],[0,.176],[0,-.46],[-.038,-.225],[-.069,.077]],metal[2],.0045)
  panel([[0,.176],[.13,.205],[.069,.077],[.038,-.225],[0,-.46]],metal[0],.0045)
}

function teslaWord({stamp,metal}){
  const dies=[
    [[[-.49,.36],[-.324,.36],[-.340,.185],[-.473,.185]],[[-.427,.11],[-.392,.11],[-.392,-.36],[-.427,-.36]]],
    [[[-.286,.36],[-.127,.36],[-.143,.183],[-.272,.183]],[[-.273,.077],[-.150,.077],[-.15,-.074],[-.273,-.074]],[[-.28,-.19],[-.13,-.19],[-.143,-.36],[-.266,-.36]]],
    [[[-.086,.36],[.077,.36],[.061,.181],[-.052,.181]],[[-.064,.22],[-.033,.22],[-.033,.028],[-.064,-.01]],[[-.064,.045],[.05,.045],[.064,-.110],[-.064,-.106]],[[.032,.04],[.064,.04],[.064,-.243],[.032,-.243]],[[-.079,-.19],[.064,-.19],[.050,-.36],[-.064,-.36]]],
    [[[.129,.36],[.162,.36],[.162,-.19],[.129,-.26]],[[.129,-.19],[.272,-.19],[.259,-.36],[.143,-.36]]],
    [[[.311,.36],[.49,.36],[.475,.183],[.326,.183]],[[.334,-.36],[.366,.08],[.395,.08],[.365,-.36]],[[.395,.08],[.43,.08],[.469,-.36],[.434,-.36]]]
  ]
  for(const glyph of dies)for(const piece of glyph)stamp(piece,metal[1],.0045)
}

function crest({panel,strip,ink,label}) {
  const shield=[[-.455,.438],[-.272,.479],[0,.454],[.272,.479],[.455,.438],[.436,.074],[.39,-.119],[.309,-.261],[.155,-.389],[0,-.475],[-.155,-.389],[-.309,-.261],[-.39,-.119],[-.436,.074]]
  panel(shield,gold,.0024)
  strip(shield,2.6,true)
  // Divided field, enamel bars and antlers flank the smaller central escutcheon.
  for(const [x,y,sgn] of [[.286,.145,-1],[-.264,-.112,1]]){
    for(let i=0;i<3;i++){
      const u=x+i*.012*sgn,v=y-i*.069
      panel([[u-.102,v+.024],[u+.102,v+.024],[u+.092,v-.017],[u-.088,v-.017]],i===1?red:enamel,.0034,0)
    }
  }
  for(const [x,y] of [[-.29,.197],[-.27,.087],[.259,-.114],[.213,-.212]]){
    ink([[x-.081,y+.041],[x-.061,y-.008],[x-.028,y-.028],[x+.036,y-.027],[x+.085,y+.025]],1.0,enamel,.0041)
    for(const dx of [-.037,.003,.044])
      ink([[x+dx,y-.025],[x+dx+.018,y+.014],[x+dx+.022,y+.049]],.85,enamel,.0041)
  }
  const heart=[[-.167,.153],[.167,.153],[.151,-.087],[.091,-.166],[0,-.209],[-.091,-.166],[-.151,-.087]]
  panel(heart,0xe3bc72,.0048);strip(heart,1.5,true,.0013)
  panel([[-.092,-.063],[-.113,.024],[-.055,.049],[.023,.041],[.079,.11],[.097,.084],[.083,.035],[.058,-.004],[.024,-.028],[-.031,-.026]],enamel,.006,0)
  panel([[-.074,-.013],[-.047,-.016],[-.109,-.118],[-.135,-.118]],enamel,.006,0)
  panel([[.001,-.016],[.024,-.024],[.094,-.092],[.064,-.086]],enamel,.006,0)
  ink([[-.074,.019],[-.116,.065],[-.136,.067],[-.15,.033]],1.2,enamel,.0061)
  ink([[.065,.043],[.109,.063],[.116,.037]],1.15,enamel,.0061)
  ink([[-.026,-.023],[-.018,-.066],[-.074,-.114]],1.1,enamel,.0061)
  label('PORSCHE',0,.336,.746,.114,enamel,.0041)
}

function wings({panel,strip,band,label,metal},aston){
  const wing=[[.120,.176],[.194,.212],[.34,.316],[.477,.421],[.468,.303],[.406,.170],[.322,.094],[.232,.026],[.143,-.084],[.129,-.108]]
  for(const side of [-1,1]){
    const mirror=path=>path.map(([x,y])=>[side*x,y])
    panel(mirror(wing),metal[1],.0029)
    strip(mirror(wing),1.65,true)
    for(let j=0;j<5;j++){
      const t=j/5
      const feather=mirror([[.132+.045*t,.079-.121*t],[.254+.054*t,.078+.063*t],[.355+.097*t,.169+.17*t]])
      band(feather,feather.map(([x,y],k)=>[x,y-(k===1?.026:.006)]),metal[j%2?2:0],.0047)
    }
    if(aston){
      const upper=mirror([[.057,.237],[.23,.248],[.386,.331],[.48,.424]])
      band(upper,upper.map(([x,y])=>[x,y-.040]),metal[2],.0039)
    }
  }
  if(aston){
    const box=[[-.171,.127],[.171,.127],[.171,-.095],[-.171,-.095]]
    panel(box,0x254c40,.0046,0);strip(box,1.35,true,.0024)
    label('ASTON MARTIN',0,.018,.314,.129,pale,.0061)
  }else{
    const loop=oval(0,0,.135,.35,20);panel(loop,enamel,.004,0);strip(loop,2.0,true,.0018)
    strip([[-.046,-.2],[-.046,.20],[.014,.20],[.049,.15],[.049,.065],[.014,.010],[-.04,.010]],1.6,false,.003)
    strip([[.012,.010],[.054,-.036],[.053,-.141],[.014,-.198],[-.046,-.198]],1.6,false,.003)
  }
}

function rr({panel,strip}){
  const rect=[[-.41,.45],[.41,.45],[.455,.404],[.455,-.404],[.41,-.45],[-.41,-.45],[-.455,-.404],[-.455,.404]]
  panel(rect,enamel,.003,0);strip(rect,2,true,.0006)
  for(const [dx,dy] of [[-.086,.068],[.065,-.068]]){
    const r=[[-.132,-.25],[-.132,.238],[.013,.238],[.10,.211],[.139,.158],[.139,.108],[.096,.064],[-.12,.037]]
    strip(r.map(([x,y])=>[x+dx,y+dy]),1.6,false,.0016)
    strip([[.024+dx,.057+dy],[.122+dx,-.031+dy],[.191+dx,-.241+dy]],1.6,false,.0018)
  }
  for(const y of [-.33,.337])strip([[-.320,y],[.320,y]],1,false,.001)
}

function star({panel,strip,metal},medal){
  const loop=oval(0,0,.466,.466,32)
  if(medal)panel(loop,enamel,.0026,0)
  strip(loop,medal?2.4:4.3,true)
  for(let i=0;i<3;i++){
    const a=Math.PI*.5+i*Math.PI*2/3,dx=Math.cos(a),dy=Math.sin(a),r=.455
    const tip=[dx*r,dy*r],left=[-dy*.097-dx*.044,dx*.097-dy*.044],right=[dy*.097-dx*.044,-dx*.097-dy*.044]
    panel([[0,0],tip,left],metal[2],.0047)
    panel([[0,0],right,tip],metal[0],.0047)
  }
}
function rings({strip}){
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.213
    strip(oval(x,0,.159,.412,20),3.5,true,(i%2)*.00045)
  }
}

export function addImportBadges(mesh,type,paint) {
  if(!Object.hasOwn(mounts,type))return
  const metal=badgeMetal(paint)
  for(const [mark,side,mount] of mounts[type]){
    const face=badgeFace(mesh,mount,side,metal),tool=die(mesh,face,metal)
    switch(mark){
      case 'tesla':tesla(tool);break
      case 'teslaWord':teslaWord(tool);break
      case 'crest':crest(tool);break
      case 'wings':case 'aston':wings(tool,mark==='aston');break
      case 'rr':rr(tool);break
      case 'star':case 'medal':case 'grilleStar':star(tool,mark==='medal');break
      case 'rings':rings(tool);break
      default:lettering(face,mark)
    }
  }
}
