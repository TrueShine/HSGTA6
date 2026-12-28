import {pose,smooth,TAU} from './math.js'

const point=(angle,r,h)=>[Math.cos(angle)*r,h,Math.sin(angle)*r]

function crown(m){
  for(let i=0;i<22;i++){
    const a=TAU*i/22,b=a+TAU/22
    const height=.35+.67*Math.sin(i*2.31)**2
    const l=point(a,.48,0),r=point(b,.49,0)
    const tip=point(a+.11,1+.09*Math.cos(i),height)
    m.tri(l,tip,r,'#aed9da');m.tri(r,tip,l,'#cae6e1')
    const crest=point(a+.13,.93,height*.79)
    m.tri(crest,tip,point(a+.17,.97,height*.81),'#f0f4e7')
  }
}
function droplets(m){
  for(let i=0;i<28;i++){
    const a=i*2.39996,r=.55+.43*Math.sin(i*1.64)**2,h=.43+.71*Math.cos(i*2.75)**2
    const top=point(a,r+.01,h+.045),bottom=point(a,r-.013,h-.04)
    const ends=[point(a+.017,r,h),point(a,r+.018,h),point(a-.017,r,h),point(a,r-.018,h)]
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      m.tri(top,ends[k],ends[j],'#d7eae7')
      m.tri(bottom,ends[j],ends[k],'#90bfc4')
    }
  }
}
function ripple(m){
  for(let i=0;i<48;i++){
    if(i%7===0||i%11===0)continue
    const a=TAU*i/48,b=TAU*(i+1)/48
    const width=.011+.018*Math.cos(i*1.7)**2
    m.quad(point(a,1,0),point(a,1-width,.015),point(b,1-width,.015),point(b,1,0),
      i%4?'#a6ced0':'#d2e8e3')
  }
}

export function drawSplash(actors,p){
  const f=p.fall
  if(f?.mode!=='sinking'||f.time>=2.6)return
  const {time:t,waterX:x,waterY:y,waterZ:z}=f
  const detailed=actors.r.quality>0
  const gradientX=(actors.w.height(x+1,z)-actors.w.height(x-1,z))*.5
  const gradientZ=(actors.w.height(x,z+1)-actors.w.height(x,z-1))*.5
  const layer=(key,build,heading,radius,height,aspect)=>{
    const mesh=actors.geometry('splash-'+key,build),m=pose(x,y+.065,z,heading)
    m[0]*=radius;m[2]*=radius;m[8]*=radius*aspect;m[10]*=radius*aspect
    m[1]=m[0]*gradientX+m[2]*gradientZ;m[9]=m[8]*gradientX+m[10]*gradientZ
    m[5]=height
    actors.r.push(mesh,m,false)
  }
  if(t<.74)layer('crown',crown,p.heading,.68+2.3*t,
    .08+2.6*Math.sin(Math.PI*t/.74),1.22)
  if(detailed&&t<1.05)layer('droplets',droplets,p.heading+.37,.67+t*3.4,
    .12+2.65*4*t/1.05*(1-t/1.05),1.15)
  for(let i=0;i<(detailed?2:1);i++){
    const age=t-.19*i
    if(age<0||age>2.34)continue
    const radius=1.05+2.9*(1-Math.exp(-age*1.3))
    layer('ripple',ripple,p.heading+i*.84,radius,.08+.02*(1-smooth(.7,2.34,age)),1.13)
  }
}
