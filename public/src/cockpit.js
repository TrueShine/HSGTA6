// Driver-eye coordinates in metres. Forward is -Z. Moving parts rotate locally about Z.
import {Mesh} from './mesh.js'
import {steering,digitalNumerals,trimFor,tub,bonnet,plate,legend} from './cockpit-trim.js'
export {cabinProfile} from './cockpit-trim.js'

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

function vent(m,x,y,z,w,h){
  plate(m,x,y,z,w,h,.013,.009,'#575f61','#131a1c')
  for(let i=1;i<4;i++)m.box(x,y-h/2+h*i/4,z+.001,w-.014,.002,.004,'#738082')
  m.box(x+w*.16,y,z+.005,.019,.007,.008,'#afb6b4',6)
}
export function buildCockpit(kind='car',paint='#343c43',spec={},convertible=false){
  const [style,dash,accent,trim,hood]=trimFor(kind),bus=kind==='bus',low=['roadster','m4','track'].includes(kind)
  const cabin=new Mesh(),needle=new Mesh(),width=spec.width||(bus?2.49:kind==='city'?1.60:1.85)
  const left=-width*.266,right=width*.675,floor=-(bus?1.18:low?.78:.90)
  const sill=bus?-.38:low?-.22:-.28,roof=bus?.67:low?.34:.47,rear=bus?3.8:low?1.36:1.9
  const nose=bus?-1.12:low?-1.27:-1.16,top=low?-.255:-.27,face=-.626
  const upholstery=kind==='executive'?'#665745':kind==='electric'?'#525c5c':'#42494a'
  tub(cabin,{left,right,floor,sill,roof,rear,nose,top,trim,upholstery,bus,convertible})
  const sections=[[nose,top-.165],[-.94,top-.084],[-.80,top-.025],[face-.035,top+.009],[face,top-.020],[face+.014,top-.11],[face-.028,top-.253],[face-.13,floor]]
  for(let j=1;j<sections.length;j++){
    const [z0,y0]=sections[j-1],[z1,y1]=sections[j]
    cabin.quad([left,y0,z0],[left,y1,z1],[right,y1,z1],[right,y0,z0],j<=3?'#424a4d':j===5?upholstery:'#31393b')
  }
  cabin.beam([left+.01,top-.071,face+.018],[right-.02,top-.071,face+.018],.004,trim,6)
  for(const [x,w] of [[left+.105,.14],[.37,.17],[right-.135,.20]])vent(cabin,x,top-.10,face+.020,w,.039)
  if(hood)bonnet(cabin,nose,top,Math.min(hood,spec.length?spec.length*.60:hood),width,paint)
  const wheelPivot=[0,bus?-.291:low?-.264:-.271,bus?-.54:-.515]
  const clusterY=bus?-.235:-.218,clusterZ=-.702,cx=Math.min(.42,right*.46)
  const digital=dash==='portrait'||dash==='tablet'
  const screenY=digital?clusterY-.02:top-.113,screenZ=digital?clusterZ+.013:face+.028
  const needlePivot=[digital?cx+.044:.086,digital?screenY+.012:clusterY,digital?screenZ+.008:clusterZ+.020]
  const dialR=digital?.021:.043
  if(!digital){
    const wide=['wide','sport','lux'].includes(dash),x=wide?.12:0,w=wide?.58:.31
    plate(cabin,x,clusterY,clusterZ,w,.104,.028,.022,'#566168','#1a252b')
    plate(cabin,x,clusterY,clusterZ+.003,w-.012,.088,.003,.015,'#29373b','#142129')
    for(const x of [-.090,.086])dial(cabin,x,clusterY,clusterZ+.017,dialR)
    cabin.beam([-.090,clusterY,clusterZ+.020],[-.117,clusterY-.008,clusterZ+.020],.0013,accent,3)
    legend(cabin,'KM/H',-.025,clusterY-.030,clusterZ+.022,.00155,'#9fb9c2')
    legend(cabin,'RPM',-.104,clusterY-.022,clusterZ+.021,.00125,'#9fb9c2')
    legend(cabin,'D',-.044,clusterY+.008,clusterZ+.020,.0025,accent)
    if(wide){
      const x=.238,y=clusterY,z=clusterZ+.014
      for(const dy of [-.024,0,.027])cabin.beam([x-.070,y+dy,z],[x+.070,y+dy+.009,z],.0012,'#516d73')
      for(const dx of [-.049,-.01,.038,.062])cabin.beam([x+dx,y-.035,z],[x+dx-.012,y+.032,z],.0015,'#527479')
      cabin.beam([x-.038,y-.032,z+.002],[x+.010,y+.006,z+.002],.0023,accent,5)
      cabin.beam([x+.010,y+.006,z+.002],[x+.006,y+.031,z+.002],.0023,accent,5)
    }
  }
  if(digital||dash==='round'){
    const portrait=dash==='portrait',h=portrait?.29:.125,w=portrait?.165:.276,y=screenY-(portrait?.060:0)
    plate(cabin,cx,y,screenZ,w,h,.019,.010,'#899396','#101b20')
    plate(cabin,cx,y,screenZ+.002,w-.010,h-.011,.004,.006,'#1b252a','#15292f')
    if(digital){
      dial(cabin,needlePivot[0],needlePivot[1],screenZ+.007,dialR)
      legend(cabin,'KM/H',cx-.054,screenY-.008,screenZ+.007,.0015,'#b9cdce')
      legend(cabin,'EV',cx-.061,screenY+.040,screenZ+.007,.0018,accent)
    }
    for(let i=0;i<4;i++)cabin.box(cx,screenY-.039-i*.013,screenZ+.006,w*.61-.014*i,.003,.002,i===0?accent:'#73858b',5)
  }
  if(!bus){
    cabin.box(cx,-.64,-.145,.27,.34,1.01,upholstery)
    plate(cabin,cx,top-.19,face+.030,.22,.040,.009,.008,'#5d6261','#252e30')
    for(let i=0;i<6;i++)cabin.box(cx-.085+i*.034,top-.19,face+.032,.016,.003,.002,i===3?'#dd9b79':'#afbabc',5)
    cabin.box(cx,-.457,-.30,.094,.023,.13,'#242a2d')
    plate(cabin,cx,-.420,-.275,.057,.040,.053,.011,trim,'#363c3e')
    for(const [i,letter] of [...'PRND'].entries())legend(cabin,letter,cx-.065+i*.025,top-.218,face+.034,.0016,'#c5d0d0')
    cabin.box(cx,-.458,-.12,.17,.018,.065,'#232a2c')
    for(let i=0;i<4;i++)cabin.box(cx-.059+i*.04,-.444,-.12,.028,.007,.033,trim)
    for(let i=0;i<34;i++){
      const x=left+.025+i*(right-left-.06)/34
      cabin.box(x,top-.049,face+.011,.017,.0012,.0018,'#78807a')
    }
  }
  cabin.beam([.293,roof,-.80],[.293,.249,-.80],.007,'#383f41')
  plate(cabin,.293,.232,-.795,.19,.054,.021,.012,'#343b3c','#899da3')
  cabin.box(.293,.225,-.793,.163,.013,.002,'#657976')
  needle.tri([-.002,-.004,.006],[.002,-.004,.006],[0,dialR*.77,.006],'#f18b62',3)
  needle.box(0,0,.006,.006,.006,.004,'#d1dada')
  const unit=digital?.027:.031,digitPivot=[digital?cx-.036:0,digital?screenY+.005:clusterY-.008,digital?screenZ+.007:clusterZ+.022]
  return {cabin,wheel:steering(style,bus?.144:low?.126:.132,trim,accent),needle,wheelPivot,needlePivot,digitPivot,digitPitch:unit*.73,digits:digitalNumerals(unit)}
}
