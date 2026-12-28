// Driver-eye coordinates in metres. Instrument faces point aft (+Z).
import {tint} from './mesh.js'

const charcoal='#21292e',liner='#48525a',panel='#414b50',alloy='#939d9f',seat='#414d52'
const rubber='#1c2326',blue='#6996a7',white='#e6e5d6',dialBlack='#121f26',cream='#c8c8b9'
function disc(m,x,y,z,r,c,mat=0){
 for(let i=0;i<32;i++){
  const a=Math.PI*i/16,b=Math.PI*(i+1)/16
  m.tri([x,y,z],[x+r*Math.cos(a),y+r*Math.sin(a),z],[x+r*Math.cos(b),y+r*Math.sin(b),z],c,mat)
 }
}
function gauge(m,x,y,z,r,style,reading){
 disc(m,x,y,z-.004,r*1.08,alloy,6)
 disc(m,x,y,z-.001,r,dialBlack)
 if(style==='horizon'){
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12,b=(i+1)*Math.PI/12
   m.tri([x,y,z],[x+r*.75*Math.cos(a),y+r*.75*Math.sin(a),z],
    [x+r*.75*Math.cos(b),y+r*.75*Math.sin(b),z],i<12?blue:'#9f7257')
  }
  m.box(x,y,z+.002,r*.82,.003,.002,cream,3)
 }else for(let i=0;i<=22;i++){
  const a=(i/22-.5)*4.7,major=i%2===0,len=major?.65:.79
  m.beam([x+Math.sin(a)*r*.91,y+Math.cos(a)*r*.91,z],[x+Math.sin(a)*r*len,y+Math.cos(a)*r*len,z],
   r*(major?.024:.015),style==='primary'&&i>=18?'#f3a865':white,3)
 }
 if(reading!==undefined){
  m.beam([x,y,z+.003],[x+r*.70*Math.sin(reading),y+r*.70*Math.cos(reading),z+.003],.0021,white,3)
  disc(m,x,y,z+.004,r*.105,alloy)
 }
}
function canopyFrame(m,heli,l,r,paint){
 const floor=heli?-.98:-.90,front=heli?-1.48:-1.60,back=heli?1.44:1.62
 // Unbroken inside-facing floor, front firewall, side sills and lower rear bulkhead.
 m.box((l+r)/2,floor-.04,(front+back)/2,r-l+.1,.095,back-front+.12,liner)
 m.box((l+r)/2,floor-.005,-.07,r-l-.095,.035,1.6,rubber)
 for(let i=0;i<10;i++)m.box(-.26+i*.059,floor+.017,-.43,.009,.007,.62,'#435052')
 m.box((l+r)/2,(floor-.42)/2,front+.015,r-l,-floor-.42,.10,charcoal)
 m.box((l+r)/2,-.62,back,r-l+.12,.78,.10,liner)
 for(const side of [l,r]){
  const sign=side<0?-1:1,inset=side-sign*.036
  m.box(side,-.64,(front+back)/2,.105,.69,back-front+.03,liner)
  m.box(inset,-.33,.13,.085,.064,1.74,tint(paint,.66),1)
  m.box(inset-sign*.030,-.52,.09,.075,.059,.53,charcoal)
  m.box(inset-sign*.055,-.42,-.18,.027,.033,.14,alloy,6)
  m.beam([inset,-.34,.52],[side-sign*.13,.47,.65],heli?.026:.041,liner)
  const foot=[side-sign*.025,-.335,heli?-1.26:-1.29],knee=[side-sign*.050,-.043,heli?-1.06:-1.08]
  const head=[side-sign*.135,.40,heli?-.53:-.61]
  m.beam(foot,knee,heli?.025:.034,liner)
  m.beam(knee,head,heli?.027:.038,liner)
  m.beam(head,[side-sign*.10,.47,.79],.030,liner)
  m.beam([side,-.32,back],[side-sign*.15,.42,back-.15],.046,liner)
 }
 // Roof and rear glazing surround. Unfilled windows preserve the outward view.
 m.box((l+r)/2,.465,.27,r-l-.15,.074,1.61,liner)
 m.box((l+r)/2,.41,back-.08,r-l-.17,.097,.18,liner)
 for(const x of [0,.62]){
  m.box(x,-.66,.31,.40,.125,.47,seat)
  m.box(x,-.43,.55,.404,.43,.095,seat)
  m.box(x,-.176,.56,.22,.115,.095,seat)
  m.box(x+.145,-.43,.488,.032,.30,.014,'#232d32')
 }
 // Narrow aft seats sit below the rear window and cover the rear floor when looking back.
 m.box((l+r)/2,-.49,back-.19,r-l-.18,.43,.14,seat)
 m.box((l+r)/2,-.68,back-.32,r-l-.17,.12,.44,seat)
}
function pedals(m,heli){
 const y=heli?-.84:-.76,z=heli?-.88:-.95
 for(const side of [-1,1]){
  const x=side*.155
  m.beam([x,y-.095,z+.10],[x,y+.06,z],.017,alloy,6)
  m.box(x,y+.075,z,.128,.079,.036,charcoal)
  for(let i=0;i<4;i++)m.box(x,y+.05+i*.018,z+.020,.105,.005,.006,alloy)
 }
}
function radio(m,x,y,z,w,h){
 m.box(x,y,z-.015,w,h,.034,rubber)
 m.box(x,y+h*.15,z+.004,w*.72,h*.27,.008,'#254c4d')
 for(let i=0;i<6;i++)m.box(x-w*.35+i*w*.14,y-h*.23,z+.005,w*.074,h*.12,.017,alloy)
 for(const s of [-1,1])disc(m,x+s*w*.423,y+h*.09,z+.014,w*.044,alloy,6)
}
export function buildAircraftCockpit(m,type,color){
 const heli=type==='helicopter',l=heli?-.61:-.40,r=heli?1.24:.98
 canopyFrame(m,heli,l,r,color)
 pedals(m,heli)
 if(heli){
  // Instrument pedestal tapers towards the floor. The bubble leaves clear sightlines beside it.
  m.box(.047,-.73,-.90,.39,.48,.25,charcoal)
  m.box(.047,-.344,-.794,.51,.28,.151,panel)
  m.box(.046,-.204,-.804,.53,.026,.21,charcoal)
  gauge(m,0,-.275,-.71,.057,'primary')
  gauge(m,-.122,-.288,-.71,.046,'horizon')
  gauge(m,.156,-.243,-.71,.035,'rpm',.7)
  gauge(m,.047,-.4,-.71,.046,'altimeter',-.45)
  gauge(m,-.074,-.4,-.71,.044,'heading',.87)
  m.box(.15,-.31,-.717,.135,.065,.014,dialBlack)
  radio(m,.151,-.409,-.71,.112,.07)
  // Cyclic and collective with a switch hat and trigger.
  m.beam([0,-.96,-.10],[.018,-.60,-.29],.016,alloy,6)
  m.beam([.018,-.60,-.29],[.006,-.47,-.31],.028,charcoal)
  m.box(.007,-.461,-.307,.061,.035,.062,liner)
  m.box(.025,-.44,-.294,.022,.009,.015,'#b8634a')
  m.beam([-.36,-.76,.29],[-.36,-.55,-.14],.018,alloy,6)
  m.beam([-.36,-.55,-.14],[-.36,-.48,-.26],.032,charcoal)
  m.beam([.37,.47,-.55],[.37,.18,-.79],.014,charcoal)
  m.beam([.37,.18,-.79],[.40,-.30,-1.40],.014,liner)
 }else{
  // The coaming joins both doors and the curved cowling starts beyond the glass.
  m.box((l+r)/2,-.48,-.86,r-l,.58,.17,panel)
  m.box((l+r)/2,-.193,-.92,r-l,.032,.315,charcoal)
  m.quad([l,-.31,-1.03],[r,-.31,-1.03],[r-.09,-.57,-2.38],[l+.07,-.57,-2.38],tint(color,.93),1)
  gauge(m,-.015,-.255,-.76,.055,'primary')
  gauge(m,-.145,-.255,-.76,.052,'horizon')
  gauge(m,.118,-.255,-.76,.049,'altimeter',.49)
  for(const [x,needle] of [[-.145,-.85],[-.015,1.34],[.118,-.24]])
   gauge(m,x,-.386,-.76,.047,'heading',needle)
  m.box(.27,-.292,-.768,.135,.065,.016,dialBlack)
  radio(m,.29,-.39,-.762,.18,.068)
  radio(m,.29,-.467,-.762,.18,.067)
  // A forked yoke on a column, with an open top so the dials stay legible.
  for(const x of [0,.65]){
   m.beam([x,-.49,-.765],[x,-.486,-.43],.021,alloy,6)
   for(const s of [-1,1]){
    m.beam([x,-.487,-.43],[x+s*.128,-.516,-.409],.017,charcoal)
    m.beam([x+s*.128,-.516,-.409],[x+s*.145,-.414,-.41],.022,charcoal)
   }
   m.box(x,-.48,-.405,.082,.049,.044,liner)
  }
  for(let i=0;i<8;i++)m.box(.38+i*.052,-.40,-.759,.022,.022,.024,i%3?'#a0acaa':'#d6aa64',6)
 }
}
