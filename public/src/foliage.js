// Korean roadside and woodland silhouettes, in metres. Seed each specimen
// independently so changing a tile's detail does not move or recolour its trees.
import {TAU,rng} from './math.js'
import {tint} from './mesh.js'

const canopies={
  zelkova:['#63834c','#729053','#6b8544','#648c58'],
  ginkgo:['#92a65b','#8fa651','#80a053','#809850'],
  oak:['#59864e','#5c7e47','#708b52','#547852'],
  pine:['#4b7761','#507e64','#456e5a','#537a5c']
}
const blades=['#789454','#92a95b','#7f9856','#879c5e']
const stems=['#c7b77d','#d8c58c','#bbae75']
const tone=(colors,r)=>colors[Math.floor(r()*colors.length)]
const tip=(angle,radius)=>[Math.sin(angle)*radius,Math.cos(angle)*radius]

// Different lower and upper outlines break up a canopy without a texture atlas.
// In distant tiles, retain the same stem, crown centres and height.
function foliageLobe(m,x,y,z,rx,h,rz,color,seed,close,flat=false){
  const r=rng(seed)
  const length=close?7:5,start=r()*TAU,edge=[],middle=[]
  const top=[x+(r()-.5)*rx*.32,y+h,z+(r()-.5)*rz*.34]
  const bottom=[x+(r()-.5)*rx*.15,y-h*(flat?.43:.76),z+(r()-.5)*rz*.17]
  for(let i=0;i<length;i++){
    const a=start+i*TAU/length,f=.81+r()*.26
    edge.push([x+rx*Math.sin(a)*f,y+h*(-.18+r()*.25),z+rz*Math.cos(a)*f])
    const g=.66+r()*.19,b=a+TAU/(length*2)
    middle.push([x+rx*Math.sin(b)*g,y+h*(.41+r()*.20),z+rz*Math.cos(b)*g])
  }
  for(let i=0;i<length;i++){
    const j=(i+1)%length
    m.tri(bottom,edge[j],edge[i],tint(color,.75+r()*.13),15)
    if(close){
      m.tri(edge[i],edge[j],middle[i],tint(color,.89+r()*.14),15)
      m.tri(edge[j],middle[j],middle[i],tint(color,.95+r()*.15),15)
      m.tri(top,middle[i],middle[j],tint(color,1.03+r()*.12),15)
    }else m.tri(top,edge[i],edge[j],tint(color,.99+r()*.13),15)
  }
}
function limb(m,base,end,r0,r1,color,sides=5){
  const p=(v,a,r)=>[v[0]+Math.sin(a)*r,v[1],v[2]+Math.cos(a)*r]
  for(let i=0;i<sides;i++){
    const a=i*TAU/sides,b=(i+1)*TAU/sides
    m.quad(p(base,a,r0),p(base,b,r0),p(end,b,r1),p(end,a,r1),tint(color,.89+(i%3)*.075))
  }
}

export function plantTree(m,x,y,z,h,seed,close,species='zelkova',grate=false){
  const r=rng(seed),pine=species==='pine',column=species==='ginkgo'
  const color=tone(canopies[species],r),bark=pine?'#79654c':column?'#776a54':'#796e5c'
  const angle=r()*TAU,spread=h*(column?.195:pine?.275:.255)*(.92+r()*.14)
  const lean=tip(angle,h*(pine?.055:.029)),trunk=h*(pine?.024:.022)
  const root=[x,y-.11,z],fork=[x+lean[0],y+h*(pine?.47:.45),z+lean[1]]
  limb(m,root,fork,trunk*1.22,trunk*.74,bark,close?6:4)
  if(grate&&close){
    m.box(x,y+.012,z,.89,.046,.89,'#6b6958')
    m.box(x,y+.031,z,.72,.027,.72,'#4f5542')
  }
  const crownCount=pine?5:4
  for(let i=0;i<crownCount;i++){
    const a=angle+i*2.39996+(r()-.5)*.48
    const radial=i===crownCount-1?.14:i===0?.64:.58+r()*.25
    const [dx,dz]=tip(a,spread*radial)
    const cx=fork[0]+dx,cz=fork[2]+dz
    const layer=pine?.50+i*.102:(column?.55:.63)+i*(column?.079:.045)
    const cy=y+h*layer
    const rx=spread*(pine?.73:.68)*(1+r()*.18),rz=rx*(.91+r()*.19)
    const rise=h*(pine?.103:column?.205:.185)*(1+r()*.10)
    const localSeed=Math.floor(r()*0x7fffffff)
    const shade=tint(color,.88+i*.034+r()*.07)
    if(close){
      const elbow=[fork[0]+dx*.58,y+(cy-y)*.84,fork[2]+dz*.58]
      limb(m,fork,elbow,trunk*.55,trunk*.32,bark,4)
      limb(m,elbow,[cx,cy,cz],trunk*.34,trunk*.12,bark,4)
      // A smaller outer spray gives each branch a leafy edge visible from the road.
      const outer=tip(a+.61,rx*.68)
      foliageLobe(m,cx+outer[0],cy-.20*rise,cz+outer[1],rx*.50,rise*.73,rz*.48,
        tint(shade,1.055),localSeed^353,false,pine)
    }
    foliageLobe(m,cx,cy,cz,rx,rise,rz,shade,localSeed,close,pine)
  }
}
export function shrub(m,x,y,z,radius,seed,close=true){
  const r=rng(seed),color=tone(canopies.oak,r)
  for(let i=0;i<3;i++){
    const a=i*TAU/3+r()*.65,d=tip(a,radius*(.31+r()*.13))
    const h=radius*(.40+r()*.15)
    foliageLobe(m,x+d[0],y+h*.62,z+d[1],radius*.60,h,radius*.58,
      tint(color,.96+i*.035),seed+17*i,close)
  }
}

// A compact tussock uses folded blades with the sunward face a warmer green.
// Silver-grass seed heads and small white flowers grow in separate patches.
export function vergePatch(m,w,x,z,seed,style='grass'){
  const r=rng(seed),rush=style==='plume',flower=style==='flower'
  const color=tone(blades,r),straw=tone(stems,r)
  const count=rush?6:flower?6:7,offset=r()*TAU
  for(let i=0;i<count;i++){
    const a=offset+i*2.39996,reach=r()*.87,xx=x+Math.sin(a)*reach,zz=z+Math.cos(a)*reach
    const y=w.height(xx,zz)-.026
    const h=(rush?.49:flower?.21:.33)*(.75+r()*.49)
    for(let j=0;j<5;j++){
      const t=a+j*2.39996,dx=Math.sin(t),dz=Math.cos(t)
      const lean=h*(.35+r()*.74),height=h*(.65+r()*.55),width=h*(.055+r()*.037)
      const bend=[xx+dx*lean*.49,y+height*.81,zz+dz*lean*.49]
      const top=[xx+dx*lean,y+height,zz+dz*lean]
      const l=[xx-dz*width,y,zz+dx*width],right=[xx+dz*width,y,zz-dx*width]
      m.tri(l,right,bend,tint(color,.82),15)
      m.tri(bend,right,top,tint(color,.95+j*.024),15)
    }
    if(rush){
      const tip=[xx+.12,y+h*1.64,zz+.08],bend=[xx+.042,y+h*.97,zz+.032]
      m.tri([xx-.009,y,zz],[xx+.009,y,zz],tip,'#a5985e',15)
      const side=[-.039+r()*.019,.115,.028]
      for(let k=0;k<4;k++){
        const f=k/4
        const base=bend.map((v,n)=>v+(tip[n]-v)*f)
        m.tri(base,[base[0]+side[0],base[1]+.070,base[2]+side[2]],
          [base[0]+.013,base[1]+side[1],base[2]-.009],straw,15)
      }
    }else if(flower){
      const head=[xx+.065,y+h*1.2,zz-.055]
      m.tri([xx-.011,y,zz],[xx+.014,y,zz],head,color,15)
      const rad=.041+r()*.026
      for(let k=0;k<4;k++){
        const p=offset+k*TAU/4,side=tip(p+.75,rad*.61),end=tip(p,rad)
        m.tri(head,[head[0]+side[0],head[1]+.014,head[2]+side[1]],
          [head[0]+end[0],head[1]+.021,head[2]+end[1]],'#e9e4c3',15)
      }
      m.tri([head[0]-.015,head[1]+.008,head[2]],[head[0],head[1]+.014,head[2]+.019],
        [head[0]+.019,head[1]+.008,head[2]-.009],'#d9b458',15)
    }
  }
}
