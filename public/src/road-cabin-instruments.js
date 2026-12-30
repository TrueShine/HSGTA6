// Lower-detail counterparts of the driver-view displays, with solid backs visible through the windshield.
const housing='#2b3137',glass='#1f2d36',metal='#a4aeb5'
export const cabinInlays={
  graphite:['#373c41',51],carbon:['#36393e',52],satin:['#83898d',6],gold:['#ae9568',6],
  walnut:['#67422d',53],oak:['#a98760',53],piano:['#20252a',6]
}

function display(m,x,y,z,w,h,accent,edge=housing,bend=0){
  const at=(u,v,d)=>[x+u*w,y+v*h,z+d+bend*u*u]
  // The metal rear casing, sloped bevel and smoked display are separate surfaces.
  const stops=[-.5,0,.5]
  for(let i=1;i<stops.length;i++){
    const a=stops[i-1],b=stops[i]
    m.quad(at(a,-.5,-.024),at(a,.5,-.024),at(b,.5,-.024),at(b,-.5,-.024),edge)
    m.quad(at(a,.5,-.024),at(a,.5,0),at(b,.5,0),at(b,.5,-.024),edge)
    m.quad(at(a,-.5,0),at(a,.5,0),at(b,.5,0),at(b,-.5,0),edge)
    m.quad(at(a*.956,-.435,.002),at(b*.956,-.435,.002),at(b*.956,.435,.002),at(a*.956,.435,.002),glass,2)
  }
  for(const sign of [-1,1]){
    const u=.5*sign
    m.quad(at(u,-.5,-.024),at(u,-.5,0),at(u,.5,0),at(u,.5,-.024),housing)
  }
  const navigation=(a,b,c,d,color)=>m.quad(at(a,b,.004),at(c,d,.004),at(c,d+.028,.004),at(a,b+.028,.004),color,50)
  navigation(-.39,.15,-.14,.15,accent)
  navigation(.02,-.21,.14,.03,'#8eaaaa')
  navigation(.14,.03,.39,.14,'#8eaaaa')
}

function dial(m,x,y,z,r,accent){
  const p=(angle,size,d)=>[x+Math.sin(angle)*r*size,y+Math.cos(angle)*r*size,z+d]
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,b=(i+1)*Math.PI/8
    m.quad(p(a,1,0),p(b,1,0),p(b,.88,.002),p(a,.88,.002),metal,6)
    m.tri([x,y,z+.001],p(b,.88,.002),p(a,.88,.002),glass)
    if(!(i%2))m.tri(p(a,.78,.003),p(a+.068,.78,.003),p(a,.62,.003),'#acbfc1',50)
  }
  m.tri([x-.002,y-.003,z+.004],[x+.003,y+.002,z+.004],p(1.9*Math.PI,.73,.004),accent,50)
}

export function roadInstruments(m,fit,design,top,faceZ){
  const {x,halfWidth:w}=fit,{form,accent}=design
  const y=top+.016,z=faceZ+.071
  if(form==='curve'||form==='twin'||form==='pixel'){
    const bezel=form==='pixel'?'#d1d5d1':housing
    const moduleWidth=w*.432,center=-x+moduleWidth*.48
    // The right-hand screen of a curved unit angles towards the driver.
    for(const s of [-1,1])display(m,center+s*moduleWidth*.498,y,z+(s>0&&form==='curve'?.013:0),
      moduleWidth,form==='pixel'?.090:.101,accent,bezel,form==='curve'?.027:0)
    return
  }
  const floating=form==='tablet'||form==='rocket'||form==='semi'
  if(floating){
    const portrait=form==='rocket'
    const screenX=form==='semi'?.37:0
    display(m,screenX,y-.014,z,portrait?.182:Math.min(w*.46,.36),portrait?.203:.151,accent)
    m.box(screenX,y-.081,z-.019,.044,.055,.024,housing)
    if(form==='semi')display(m,-.37,y-.014,z,.281,.151,accent)
    return
  }
  const width=form==='coach'?.32:form==='mini'||form==='oxford'?.234:.283
  const needle=['pair','compact','british','reserve','five','rev'].includes(design.gauges)
  if(needle){
    m.box(-x,y-.009,z-.017,width,.084,.041,housing)
    const five=form==='five',count=five?5:2
    for(let i=0;i<count;i++){
      const u=i-(count-1)/2
      dial(m,-x+u*width*(five?.165:.46),y-.010,z+.006,width*(five?.108:.132)*(five&&u===0?1.25:1),accent)
    }
  }else display(m,-x,y-.006,z,width,.087,accent)
  const low=top-.055
  if(form==='retro'){
    for(const p of [-.073,0,.073])dial(m,p,low,z+.005,.028,'#aaaeb0')
  }else if(form==='oxford'){
    dial(m,0,top-.025,z,.095,accent)
    display(m,0,top-.025,z+.008,.145,.077,accent)
  }else if(form==='hex'||form==='wrap'||form==='horseshoe'){
    if(design.id==='sf90')display(m,w*.47,low,z,.218,.068,accent)
    else display(m,0,low-.043,z,form==='hex'?.172:.138,.125,accent)
  }else{
    const gallery=form==='gallery'||form==='heritage'
    display(m,0,low,z,gallery?.218:.186,.087,accent)
    if(gallery)dial(m,w*.47,low-.012,z+.002,.028,accent)
    if(design.id==='police')display(m,w*.52,top+.003,z,.154,.073,accent)
  }
}
