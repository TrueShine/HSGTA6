// Game-only crossing between the two practice fields, outside the public road graph.
export const practiceBridge={x:-120,start:804,end:927,width:11,index:1000000}

const northAbutment=842,southAbutment=880,rise=7.60,ease=6

// Parabolic transitions at each end of an otherwise constant ramp grade.
function rampRise(d,run){
  if(d>=run)return rise
  if(d<ease)return rise*d*d/(2*ease*(run-ease))
  if(d>run-ease)return rise*(1-(run-d)**2/(2*ease*(run-ease)))
  return rise*(d-ease/2)/(run-ease)
}

export function practiceBridgeSpans(world){
  const {x,start,end,width,index}=practiceBridge,half=width/2
  const road={index,name:'연습장 연결교',one:false,lanes:2,width,start:0,dx:0,dz:1}
  const passage=[northAbutment-start,southAbutment-start]
  const lift=z=>Math.min(rampRise(z-start,northAbutment-start),rampRise(end-z,end-southAbutment))
  const points=[start,northAbutment,southAbutment,end],spans=[]
  for(let i=1;i<points.length;i++){
    const lo=points[i-1],hi=points[i],n=Math.ceil((hi-lo)/2)
    for(let j=0;j<n;j++){
      const az=lo+(hi-lo)*j/n,bz=lo+(hi-lo)*(j+1)/n
      const ha=lift(az),hb=lift(bz),bridge=i===2
      spans.push({s:road,ax:x,az,bx:x,bz,dx:0,dz:1,d:bz-az,along:az-start,
        half,wa:half,wb:half,na:[-1,0],nb:[-1,0],ha,hb,
        ya:world.height(x,az)+ha,yb:world.height(x,bz)+hb,bridge,passage:bridge?passage:null})
    }
  }
  return spans
}
