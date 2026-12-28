// The two stones sit together on the gravel apron before the old rail trail.
import {rng,TAU} from './math.js'
import {tint} from './mesh.js'

export const stones=[
  {x:-183.51,z:675.20,rx:.55,rz:.34,height:.54,tone:'#908778'},
  {x:-180.43,z:677.90,rx:.405,rz:.365,height:.61,tone:'#605856'}
]
export const stoneStart={x:stones[0].x,z:690.8,heading:0,lift:0}
export const trailFence=[-176.9,689.9,.11,31,1.12]

// Rounded corners of the vehicle's real footprint, including the side doors.
// The longer rock uses two overlapping lobes to match its silhouette.
export function touchesStone(x,z,angle,lift,width,length){
  if(Math.abs(x+182)>12||Math.abs(z-676)>11||Math.abs(lift)>.69)return false
  const s=Math.sin(angle),c=Math.cos(angle)
  for(const rock of stones){
    const r=rock.rz,offset=rock.rx-r
    for(const side of [-1,1]){
      const a=rock.x+side*offset-x,b=rock.z-z
      const u=Math.max(0,Math.abs(c*a+s*b)-width*.5+.075)
      const v=Math.max(0,Math.abs(s*a-c*b)-length*.5+.075)
      if(u*u+v*v<=(r+.075)**2)return true
    }
  }
  return false
}

export function buildStones(m,w){
  const rnd=rng(10524)
  for(const rock of stones){
    const {x,z,rx,rz,height,tone}=rock,y=w.height(x,z)
    const long=rx>.5
    const count=long?15:12
    const rings=[[-.12,.76],[.19,1],[.62,.97],[.89,.84],[.96,.60]].map(([h,scale],row)=>
      Array.from({length:count},(_,i)=>{
        const a=TAU*(i+.18*rnd()+row*.25)/count
        const power=t=>Math.sign(t)*Math.abs(t)**(long?.71:.83)
        const radius=scale*(.84+.23*rnd())
        const lift=h+(.5-rnd())*(row===4?.08:.20)+(long&&row>1?.052*Math.cos(a*3):0)
        return [x+rx*radius*power(Math.cos(a)),y+height*lift,z+rz*radius*power(Math.sin(a))]
      }))
    for(let i=0;i<count;i++){
      const j=(i+1)%count
      for(let k=1;k<rings.length;k++){
        const a=rings[k-1],b=rings[k],shade=.46+.113*k
        m.tri(a[i],b[i],b[j],tint(tone,shade+rnd()*.32))
        m.tri(a[i],b[j],a[j],tint(tone,shade+rnd()*.36))
      }
      m.tri([x-.06,y+height,z],rings[4][j],rings[4][i],tint(tone,.94+rnd()*.24))
    }
  }
}

export function buildTrailEdge(m,w){
  const [x,z,,length]=trailFence,iron='#3f4543'
  const foot=(d,h)=>[x,w.height(x,d)+h,d]
  const sections=14,span=length/sections
  for(let i=0;i<=sections;i++){
    const d=z-length/2+i*span
    m.box(...foot(d,.51),.093,1.22,.093,iron,6)
    if(!i)continue
    for(const h of [.16,1.06])m.beam(foot(d-span,h),foot(d,h),.024,iron,6)
    for(let j=1;j<12;j++)m.box(...foot(d-span*j/12,.61),.029,.91,.029,iron,6)
    const arch=a=>foot(d-span*.5+Math.cos(a)*.32,1.06+Math.sin(a)*.18)
    for(let j=0;j<6;j++)m.beam(arch(j*Math.PI/6),arch((j+1)*Math.PI/6),.016,iron,6)
  }
  for(let i=0;i<14;i++){
    const d=674.68+i*.9
    m.box(-179.54,w.height(-179.54,d)+.019,d,.154,.108,.892,'#c9c5b9')
  }
  // Thin verge between the walking path and the gravel, with an open crossing.
  const rnd=rng(105)
  for(let i=0;i<360;i++){
    const a=-192+rnd()*44,b=671.44-(a+182.4)*.4095+(i%2?1:-1)*(1.93+rnd()*.72)
    if(a>-187&&a<-177&&b>671)continue
    const y=w.height(a,b)-.035,h=.12+rnd()*.26
    m.tri([a-.07,y,b],[a+.11,y+h,b+.06],[a+.07,y,b],rnd()>.4?'#718146':'#9e9c62',15)
    m.tri([a,y,b-.09],[a-.05,y+h*.86,b],[a,y,b+.08],'#84934e',15)
  }
  for(const [ax,az] of [[-178.13,679.4],[-172,665],[-153,657.1]]){
    const h=w.height(ax,az)
    m.box(ax,h+2.03,az,.119,4.21,.119,iron,6)
    m.box(ax+.58,h+4.1,az,1.26,.108,.162,iron,6)
    m.box(ax+.83,h+4.035,az,.65,.026,.13,'#ffefcf',3)
  }
}

export function paintRailTrail(g,x,z,r,detail){
  if(Math.abs(x+182)>r+56||Math.abs(z-676)>r+36)return
  g.save()
  g.fillStyle='#a89f8d'
  g.beginPath();g.moveTo(-185.6,684);g.lineTo(-187.6,673);g.lineTo(-179,670);g.lineTo(-179.25,684);g.closePath();g.fill()
  g.fillStyle='#b5b0a7';g.fillRect(-179.5,673,1.8,14)
  g.fillStyle='#e1dccc';g.fillRect(-179.62,673,.16,14)
  if(detail){
    const rnd=rng(105)
    for(let i=0;i<270;i++){
      g.fillStyle=rnd()<.5?'#7f776e':'#cdc3ab'
      g.fillRect(-185.6+rnd()*5.96,673.3+rnd()*10.65,.04+rnd()*.09,.052)
    }
    for(let i=0;i<3;i++)for(let j=0;j<31;j++){
      g.fillStyle=rnd()<.13?'#af8980':'#aaa9a2'
      g.fillRect(-179.42+i*.55,673.1+j*.443,.52,.405)
    }
  }
  g.save()
  g.translate(-182.4,671.439);g.rotate(Math.atan2(-66.3,161.9))
  g.fillStyle='#9d9a7a';g.fillRect(-49,-1.86,104,3.72)
  g.fillStyle='#b0a48c';g.fillRect(-49,-1.35,104,2.70)
  g.fillStyle='#d3be94';g.fillRect(-49,-1.17,104,2.34)
  g.restore()
  g.fillStyle='#aa8063';g.fillRect(-186.65,672.9,8.93,1.28)
  if(detail){
    g.fillStyle='#906951'
    for(let i=0;i<48;i++)g.fillRect(-186.61+.187*i,672.9,.025,1.28)
  }
  for(const stone of stones){
    g.fillStyle='#392f27aa'
    g.beginPath();g.ellipse(stone.x,stone.z,stone.rx*1.08,stone.rz*1.08,0,0,TAU);g.fill()
  }
  g.restore()
}
