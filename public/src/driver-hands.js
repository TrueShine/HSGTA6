import {specs} from './actors.js'
import {openYoke} from './cabin-design.js'
import {cabinProfile,trimFor} from './cockpit-trim.js'
import {clamp,multiply,pose} from './math.js'
import {tint} from './mesh.js'
import {outfits,ridingClothes,steeringHub} from './people.js'

const upper=.294,lower=.264,rake=Math.atan(.26)
const wrist=[.031,-.034,.071]
const diff=(a,b)=>a.map((n,i)=>n-b[i])
const dot=(a,b)=>a.reduce((n,k,i)=>n+k*b[i],0)
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=v=>{const k=Math.hypot(...v)||1;return v.map(n=>n/k)}
const basis=(x,y,z,p)=>new Float32Array([...x,0,...y,0,...z,0,...p,1])
const point=(m,p)=>[0,1,2].map(i=>m[12+i]+m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2])

// The flesh and cloth are matte. Average their generated facet normals while
// retaining the creases at cuffs and around the edges of the nails.
function soften(mesh){
  const groups=new Map(),u=mesh.u
  for(let i=0;i<mesh.count*6;i+=6){
    const key=[u[i],u[i+1],u[i+2],u[i+4]].join(',')
    if(!groups.has(key))groups.set(key,[])
    const n=u[i+3]
    groups.get(key).push([n<<24>>24,n<<16>>24,n<<8>>24,i+3])
  }
  for(const group of groups.values())for(const n of group){
    let x=0,y=0,z=0
    for(const m of group)if(n[0]*m[0]+n[1]*m[1]+n[2]*m[2]>9000){x+=m[0];y+=m[1];z+=m[2]}
    const k=127/(Math.hypot(x,y,z)||1)
    u[n[3]]=(u[n[3]]&0xff000000)|(Math.round(x*k)&255)|(Math.round(y*k)&255)<<8|(Math.round(z*k)&255)<<16
  }
}
// Elliptical sections along a curved finger or sleeve retain the creases at joints.
function loft(m,path,across,colors,sides=9,cloth=false){
  const material=cloth?60:61
  let previous
  for(let j=0;j<path.length;j++){
    const here=path[j],next=path[Math.min(j+1,path.length-1)],prev=path[Math.max(j-1,0)]
    const dir=unit(diff(next.slice(0,3),prev))
    const x=unit(across.map((n,i)=>n-dot(dir,across)*dir[i])),z=cross(dir,x)
    const ring=Array.from({length:sides},(_,i)=>{
      const a=2*Math.PI*i/sides
      const t=here[1]
      // Stagger folds around the sleeve without moving the wrist or elbow.
      const slack=cloth?clamp((t-.028)*28,0,1)*clamp((.258-t)*26,0,1):0
      const scale=1+slack*(.042*Math.sin(3*a+22*t)+.036*Math.cos(4*a-44*t))
      const gather=slack*.010*Math.sin(a*2+12*t)
      const c=scale*here[3]*Math.cos(a),s=scale*here[4]*Math.sin(a)
      return [0,1,2].map(k=>here[k]+c*x[k]+s*z[k]+gather*dir[k])
    })
    const color=Array.isArray(colors)?colors[Math.max(0,j-1)]:colors
    for(let i=0;i<sides;i++){
      const n=(i+1)%sides
      if(previous)m.quad(previous[i],previous[n],ring[n],ring[i],color,material)
      if(j===0)m.tri(here,ring[n],ring[i],color,material)
      if(j===path.length-1)m.tri(here,ring[i],ring[n],color,material)
    }
    previous=ring
  }
}
function buildHand(mesh,side){
  const reflect=([x,y,z])=>[-x,y,z]
  // Mirror the left hand in mesh space and reverse its faces so two-sided
  // cockpit lighting still reads the backs of the fingers as outward surfaces.
  const m=side>0?mesh:{
    tri:(a,b,c,color,mat)=>mesh.tri(reflect(a),reflect(c),reflect(b),color,mat),
    quad:(a,b,c,d,color,mat)=>mesh.quad(reflect(a),reflect(d),reflect(c),reflect(b),color,mat)
  }
  const skin=ridingClothes(1).forearm
  loft(m,[[...wrist,.023,.020],[.028,-.025,.061,.028,.023],
    [.022,-.011,.044,.036,.024],[.016,.001,.032,.040,.022],[.014,.004,.021,.034,.016]],
    [0,1,0],skin,12)
  // Each digit wraps outside, behind and back inside the 28 mm rim.
  for(let i=0;i<4;i++){
    const y=.028-i*.018,k=[.97,1,.92,.76][i],r=.0098*k
    const path=[[.011,y,.027,r*1.08,r*1.12],[.022,y+.001,.022,r*1.07,r],
      [.026,y,.009,r,r],[.025,y-.001,-.005*k,r*.95,r*.90],
      [.016,y-.002,-.017*k,r*.87,r*.84],[.002,y-.003,-.021*k,r*.78,r*.79],
      [-.009*k,y-.003,-.014*k,r*.63,r*.68],[-.011*k,y-.003,-.010*k,r*.31,r*.35]]
    loft(m,path,[0,1,0],skin,8)
  }
  // The thumb crosses the inner rim in opposition to the four knuckles.
  loft(m,[[.015,-.020,.045,.015,.013],[.001,-.011,.040,.017,.015],
    [-.014,.002,.031,.015,.014],[-.021,.016,.022,.013,.012],
    [-.017,.029,.014,.011,.010],[-.009,.036,.010,.007,.007],[-.005,.038,.010,.003,.004]],
    [1,0,0],skin,9)
  loft(m,[[-.019,.025,.023,.003,.0011],[-.016,.029,.0225,.005,.0014],
    [-.012,.034,.020,.004,.0012],[-.010,.035,.019,.0015,.0008]],[1,0,0],tint(skin,1.075),7)
  soften(mesh)
}
function buildSleeve(m,outfit,fore){
  const c=ridingClothes(outfit),short=outfit===1,L=fore?lower:upper
  // Dimensions and wardrobe follow the seated avatar's driving-arm proportions.
  const shape=(rows,tints,cloth=true)=>loft(m,rows.map(([t,x,z])=>[0,t*L,0,x,z]),[1,0,0],tints,14,cloth)
  if(fore){
    if(short)shape([[-.037,.026,.023],[.16,.031,.032],[.48,.043,.042],[.77,.047,.045],[1.02,.045,.044]],
      [c.forearm,c.forearm,c.forearm,c.forearm],false)
    else{
      const cloth=c.sleeve
      // Gather a small amount of fabric into the cuff. The short darker
      // bands are the inward faces of folds, not extra painted stripes.
      const rows=[[-.025,.032,.035],[.011,.039,.041],[.048,.039,.041],[.065,.040,.042],
        [.13,.041,.044],[.142,.040,.043],[.185,.046,.049],[.218,.045,.047],
        [.245,.047,.050],[.33,.050,.052],[.385,.049,.051],[.419,.051,.054],
        [.57,.053,.056],[.736,.058,.060],[.82,.056,.058],[.87,.059,.061],[1.035,.056,.057]]
      shape(rows,[c.trim,c.trim,outfit===0||outfit===5?c.accent:c.trim,c.trim,tint(c.trim,.82),cloth,
        tint(cloth,.84),cloth,cloth,tint(cloth,.93),cloth,cloth,cloth,tint(cloth,.91),cloth,cloth])
    }
  }else{
    if(short)shape([[-.055,.045,.046],[.16,.050,.050],[.43,.054,.054]],c.forearm,false)
    const start=short?.33:-.06
    shape([[start,.061,.063],[start+.07,.065,.067],[.64,.073,.074],[.92,.077,.078],[1.06,.056,.061]],
      [short?c.trim:c.sleeve,c.sleeve,c.sleeve,c.sleeve])
  }
  soften(m)
}
function segment(hub,from,to,length){
  const along=diff(to,from),axis=unit(along),right=unit(cross(axis,[0,0,1]))
  return multiply(hub,basis(right,along.map(n=>n/length),cross(right,axis),from))
}
function rim(angle,style,side,radius){
  let x=Math.cos(angle),y=Math.sin(angle)
  if(style==='yoke'){
    y=clamp(y,-.65,.51)
    x=side*(y>-.16?.96+.04*clamp((y+.16)/.63,0,1):.96+.23*(y+.16)/.51)
  }else y=Math.max(style==='track'?-.78:style==='split'||style==='m'?-.88:-.99,y)
  return [x*radius,y*radius,-y*radius*.26]
}
export function drawCockpitHands(actors,v,hub){
  const outfit=Number.isInteger(v.outfit)&&outfits[v.outfit]?v.outfit:0
  const spec=specs[v.type],kind=cabinProfile(v.type,spec?.height)
  const style=openYoke(v.type)?'yoke':trimFor(kind)[0]
  const radius=kind==='bus'?.144:['track','m4','roadster'].includes(kind)?.126:.132
  const turn=-clamp(v.steer||0,-1,1)*2.38
  const spin=multiply(pose(0,0,0,0,-rake,turn),pose(0,0,0,0,rake))
  const back=[0,Math.sin(rake),Math.cos(rake)]
  const sleeve=actors.geometry('cockpit-upper-'+outfit,m=>buildSleeve(m,outfit,false))
  const forearm=actors.geometry('cockpit-fore-'+outfit,m=>buildSleeve(m,outfit,true))
  for(const side of [-1,1]){
    const hand=actors.geometry('cockpit-grip-'+side,m=>buildHand(m,side))
    // Track the wheel exactly at small steering angles and let the grip slide
    // on larger turns. Both elbows remain on the driver's side of the dashboard.
    const follow=Math.tanh(turn/1.02)*1.02
    const angle=(side>0?.23:Math.PI-.23)+follow-turn
    const anchor=rim(angle,style,side,radius)
    const change=diff(rim(angle+.015,style,side,radius),rim(angle-.015,style,side,radius))
    const up=Math.hypot(...change)>.0001?unit(change.map(n=>n*side)):[0,Math.cos(rake),-Math.sin(rake)]
    const out=cross(up,back)
    const palm=multiply(spin,basis(out,up,back,anchor))
    const grip=point(palm,[wrist[0]*side,wrist[1],wrist[2]])
    // The eye in a fitted seat sits forward and above the shoulder line.
    // The upper sleeve ends at the shoulder behind the ear on side glances.
    const shoulder=v.type==='sport'?[side*.209,.470*.976-steeringHub[1],.470*.218-steeringHub[2]]:
      [side*.190,.065,.597]
    const offset=diff(grip,shoulder),axis=unit(offset),d=Math.hypot(...offset)
    const outward=[side*.46,-1,0],bend=unit(outward.map((n,i)=>n-axis[i]*dot(axis,outward)))
    const along=(d*d+upper*upper-lower*lower)/(2*d)
    const height=Math.sqrt(Math.max(0,upper*upper-along*along))
    const elbow=shoulder.map((n,i)=>n+axis[i]*along+bend[i]*height)
    actors.r.push(sleeve,segment(hub,elbow,shoulder,upper),false)
    actors.r.push(forearm,segment(hub,grip,elbow,lower),false)
    actors.r.push(hand,multiply(hub,palm),false)
  }
}
