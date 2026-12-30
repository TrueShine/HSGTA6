import {designFor} from './cabin-design.js'
import {gaugeState} from './gauge-state.js'
import {clamp} from './math.js'

const white='#f2f7ff',grey='#9daeba',red='#fb4935',ink='#0a1119'
const tau=Math.PI*2
function pen(c){
  function text(t,x,y,size,col=white,weight=600,style=''){
    c.fillStyle=col;c.font=style+' '+weight+' '+size+'px Arial, sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y)
  }
  function line(x,y,u,v,color,w=2){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  function arc(x,y,r,lo,hi,col,w){
    c.beginPath();c.arc(x,y,r,lo,hi);c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
  function disk(x,y,r,col){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()
  }
  return {text,line,arc,disk}
}
function dial(c,p,x,y,r,v,max,label,accent,warning=1.1,face='classic'){
  const {text,line,arc,disk}=p
  const start=Math.PI*.76,sweep=Math.PI*1.48,end=start+sweep
  const bright=face==='sun',lux=face==='lux',plain=face==='digital',antique=face==='retro'
  const tick=bright?'#151411':lux?'#fff2da':white
  const g=c.createRadialGradient(x,y,r*.04,x,y,r)
  g.addColorStop(0,bright?'#fddd56':lux?'#232326':'#151f2a')
  g.addColorStop(.84,bright?'#e4ad19':lux?'#0c0c0f':'#060e14')
  g.addColorStop(1,bright?'#c57d0c':'#31383e')
  disk(x,y,r,g)
  arc(x,y,r,0,tau,plain?'#546570':lux?'#d4c4a3':'#909398',plain?2:4)
  arc(x,y,r-5,0,tau,'#0f1419',3)
  if(plain){
    arc(x,y,r*.89,start,end,'#425462',8)
    if(v>0)arc(x,y,r*.89,start,start+sweep*v,accent,8)
  }
  const count=max===100?5:max>20?8:max
  for(let i=0;i<=count*5;i++){
    const t=i/(count*5),a=start+sweep*t,dx=Math.cos(a),dy=Math.sin(a)
    const major=i%5===0,long=major?.707:.793
    const col=t>=warning?red:tick
    line(x+r*long*dx,y+r*long*dy,x+r*.857*dx,y+r*.857*dy,col,major?3.8:1.65)
    if(major&&r>=76)text(String(Math.round(max*t)),x+r*.56*dx,y+r*.56*dy,r*.173,col,lux?400:700,antique?'italic':'')
  }
  if(warning<1)arc(x,y,r*.898,start+sweep*warning,end,red,5)
  if(label)text(label,x,y+r*(label.length>4?.24:.345),r*.137,tick,600)
  const a=start+clamp(v,0,1)*sweep,dx=Math.cos(a),dy=Math.sin(a)
  if(plain)line(x+dx*r*.67,y+dy*r*.67,x+dx*r*.96,y+dy*r*.96,white,5)
  else{
    const needle=lux?'#f1debf':bright?'#c52219':red
    line(x-r*.13*dx,y-r*.13*dy,x+r*.812*dx,y+r*.812*dy,needle,4)
    disk(x,y,r*.084,'#858585');disk(x,y,r*.053,ink)
  }
}
function speedBlock(p,s,d,x=360,y=104){
  const {text}=p
  text(String(s.speed),x,y,83,white,600)
  text('km/h',x,y+58,19,grey)
  text(s.gear,x,y-71,29,s.gear==='R'?red:d.accent,700)
}
function status(p,s,d){
  const {text,line}=p
  text(d.badge,360,205,19,d.accent,700,'italic')
  if(s.lights){
    p.arc(277,202,9,-1.55,1.55,'#68f6ad',3);line(277,193,277,211,'#68f6ad',3)
    for(let i=-1;i<=1;i++)line(262,204+i*6,272,201+i*6,'#68f6ad',3)
  }
  if(s.braking){p.arc(449,203,10,0,tau,red,3);text('!',449,203,16,red)}
}
function twin(c,p,s,d){
  const {text}=p,style=d.gauges
  const face=style==='british'||style==='reserve'?'lux':style==='twin'||style==='charge'?'digital':'classic'
  const a=d.accent
  if(s.ev||style==='reserve'){
    const reserve=style==='reserve'
    dial(c,p,161,118,105,reserve?1-s.load/100:s.level<0?-s.level:s.level,100,reserve?'RESERVE':s.level<0?'CHARGE':'POWER',s.level<0?'#59f4ac':a,1.1,face)
  }else dial(c,p,161,118,105,s.level,s.maxRPM,'×1000',a,s.redline/(1000*s.maxRPM),face)
  dial(c,p,559,118,105,s.speed/s.maxSpeed,s.maxSpeed,'km/h',a,1.1,face)
  speedBlock(p,s,d)
  status(p,s,d)
  if(style==='coach')text(s.clock,48,35,22)
  if(s.ev&&style!=='coach'){
    text(s.level<0?'CHG':'EV',162,190,15,a)
    if(style==='charge')text(s.boost+'%',558,190,15,a)
  }
}
function swept(c,p,s,d){
  const {text,line}=p,a=d.accent,m=d.gauges==='m'
  // Two opposing folded scales stand above a continuous horizon line.
  for(const dir of [-1,1]){
    const pos=(t,offset=0)=>{
      const v=Math.max(0,(t-.70)/.30)
      const x=102+82*Math.min(1,t/.7)-v*52+(m?0:12*Math.sin(t*Math.PI))
      return [360+dir*(x+offset),191-142*t]
    }
    const value=dir>0?s.level:s.speed/s.maxSpeed
    const edge=dir===1&&m?'#f45036':m?'#4dc5fa':a
    for(let i=0;i<40;i++){
      const t=i/40,[x,y]=pos(t),[u,v]=pos(t+.025)
      line(x,y,u,v,t<value?edge:'#2f414d',11)
      const [j,k]=pos(t,i%5===0?23:13)
      line(x,y,j,k,white,i%5===0?3:1)
      if(i%5===0){
        const [x0,y0]=pos(t,46)
        text(String(Math.round(t*(dir>0?s.maxRPM:s.maxSpeed))),x0,y0,19,t>.8&&dir===1?red:white)
      }
    }
    const [x,y]=pos(Math.min(1,value)),[u,v]=pos(Math.min(1,value),-33)
    line(x,y,u,v,edge,6)
  }
  text(s.clock,360,43,22,white)
  text(s.speed,342,111,85,white,700,m?'italic':'')
  text('km/h',344,163,18,grey)
  text(s.gear,451,125,38,a,700,'italic')
  if(m){
    for(let i=0;i<3;i++)line(54+i*12,194,66+i*12,176,['#64bdf9','#325db9',red][i],8)
    text('SPORT',620,220,16,'#ff7153',700,'italic')
  }
  status(p,s,d)
}
function sporting(c,p,s,d){
  const {text,line}=p,a=d.accent,five=d.gauges==='five',retro=d.gauges==='rev',chiron=d.gauges==='vitesse'
  if(five){
    for(const dir of [-1,1]){
      const x=360+dir*282
      if(dir<0){
        p.disk(x,115,59,'#0b151f');p.arc(x,115,58,0,tau,grey,3)
        text(s.clock,x-5,113,23);text('TIME',x-5,140,11,grey)
      }else dial(c,p,x,115,59,s.load/100,100,'POWER',a)
      const level=dir<0?s.speed/s.maxSpeed:s.boost/100
      dial(c,p,360+dir*171,117,77,level,dir<0?s.maxSpeed:100,dir<0?'km/h':'BOOST',a,1.1,'digital')
    }
  }
  const style=d.gauges==='rosso'?'sun':retro?'retro':chiron?'lux':'classic'
  dial(c,p,360,112,106,chiron?s.speed/s.maxSpeed:s.level,chiron?s.maxSpeed:s.maxRPM,'',a,chiron?1.1:s.redline/(1000*s.maxRPM),style)
  if(!five){
    if(retro)dial(c,p,152,115,80,s.speed/s.maxSpeed,s.maxSpeed,'km/h',a,1.2,'retro')
    else{
      text(d.badge,157,69,23,a,700,'italic')
      text(s.clock,157,166,22,white)
      for(let i=0;i<14;i++)line(98+i*9,124,98+i*9,107,i/14<s.boost/100?a:'#4a5765',6.5)
    }
    text(s.gear,540,94,67,white)
    text('GEAR',540,151,16,grey)
    if(d.gauges==='rosso')for(let i=0;i<10;i++)p.disk(474+i*14,39,4.6,s.level>.48+i*.043?i>7?white:red:'#572b2b')
  }
  c.fillStyle=ink;c.fillRect(305,143,110,49)
  text(s.speed,348,167,37,white,700)
  text(s.gear,396,167,21,d.gauges==='rosso'?'#ffdb49':a)
  text('km/h',360,204,14,d.gauges==='rosso'?'#201910':white)
}
function digital(c,p,s,d){
  const {text,line,arc}=p,a=d.accent,hex=d.gauges==='hex'
  if(s.ev){
    // Regeneration changes the left power arc to green.
    for(const dir of [-1,1]){
      const x=360+dir*226,r=82,start=Math.PI*.71,arcSize=Math.PI*1.58
      const value=dir<0?clamp(Math.abs(s.level),0,1):s.boost/100
      const active=dir<0&&s.level<0?'#52e1ad':a
      arc(x,129,r,start,start+arcSize,'#344957',9)
      arc(x,129,r,start,start+arcSize*value,active,9)
      text(dir<0?Math.round(value*100)+'%':s.boost+'%',x,115,30,white)
      text(dir<0?s.level<0?'CHG':'POWER':'BOOST',x,149,17,active)
    }
    text(s.clock,360,42,22,white)
  }else{
    for(let i=0;i<37;i++){
      const t=i/37,x=114+i*13.75,y=hex?34+Math.max(0,98-i*11):43
      line(x,y,x+1,y+20+7*t,t<s.level?(t>.82?red:a):'#334350',10)
    }
    for(let i=1;i<=s.maxRPM;i++){
      const x=i/s.maxRPM*488+116,y=hex?34+Math.max(0,98-37*i/s.maxRPM*11):43
      text(i,x,y-13,16,white)
    }
    text(s.clock,174,172,20,white)
    text(s.boost+'%',548,143,28,a)
    text('BOOST',549,174,15,grey)
  }
  text(s.speed,345,134,94,white,700,'italic')
  text(s.gear,453,126,45,a,700)
  text('km/h',343,193,16,grey)
  text(d.badge,360,219,15,a,600)
}
function tesla(c,p,s,d){
  // Left section of the central touchscreen. A separate adjacent face
  // carries the actual navigation texture, independent of the gear display.
  const {text,line}=p
  // Map the 3:1 cluster atlas to the real section of each tablet.
  const portrait=d.form==='rocket'
  c.translate(360,0)
  c.scale(portrait?1.5:2.88,1)
  const w=portrait?206:108
  line(-w,48,w,48,'#405061',5)
  line(-w*.60,48,-w*.60+w*1.60*s.level,48,s.level<0?'#68e4a8':white,6)
  for(let i=0;i<4;i++){
    const gear='PRND'[i],active=s.gear===gear
    text(gear,-w+13+29*i,25,active?23:19,active?gear==='R'?red:white:'#7f8a93',active?700:500)
  }
  text(s.clock,w-28,25,19,grey)
  text(s.speed,0,115,103,white,500)
  text('km/h',0,178,22,grey,400)
  text(d.badge,0,218,17,d.accent)
}
export function paintInstruments(c,d,s){
  const p=pen(c)
  const bg=c.createLinearGradient(0,0,0,240)
  bg.addColorStop(0,'#182533');bg.addColorStop(.55,'#071019');bg.addColorStop(1,'#0c1319')
  c.fillStyle=bg;c.fillRect(0,0,720,240)
  c.save()
  const mode=d.gauges
  if(mode==='m'||mode==='x')swept(c,p,s,d)
  else if(mode==='tesla')tesla(c,p,s,d)
  else if(['five','rosso','vitesse','rev','sport'].includes(mode))sporting(c,p,s,d)
  else if(['hex','race','bow'].includes(mode))digital(c,p,s,d)
  else twin(c,p,s,d)
  c.restore()
}

// The display is one small persistent surface. Do not upload it on idle
// frames, or repaint each time a mirror is updated.
export class InstrumentPanel{
  constructor(){
    this.canvas=document.createElement('canvas')
    this.canvas.width=720;this.canvas.height=240
    this.ctx=this.canvas.getContext('2d',{alpha:false})
    this.last=-Infinity
  }
  update(car,sound,minutes,time,quality){
    const d=designFor(car.patrol?'police':car.type)
    if(!d)return
    const fresh=d!==this.design||time<this.last
    if(!fresh&&time-this.last<1/(quality?30:15))return
    const s=gaugeState(car,sound,minutes)
    const id=[s.speed,s.gear,s.level,s.boost,s.load,+s.braking,s.clock,s.maxRPM,s.redline].join('/')
    if(!fresh&&this.key===id)return
    this.key=id;this.last=time;this.design=d
    paintInstruments(this.ctx,d,s)
    return this.canvas
  }
}
