// Door mirror assemblies in body coordinates (metres). The front cap is
// narrow, the trailing lip is full width, and the glass faces the seated driver.
const shells={
  x5:{x:1.008,y:1.282,z:-.686,w:.102,h:.066,d:.222,round:.77,rise:.12,yaw:.16,split:-.35,strip:-.18,foot:1,facets:16,
    mountX:.864,mountY:1.191,mountZ:-.837,glass:'#72848c'},
  sportage:{x:.959,y:1.227,z:-.614,w:.101,h:.054,d:.195,round:.86,rise:.17,yaw:.27,split:-.20,strip:-.05,foot:1,facets:16,
    mountX:.819,mountY:1.13,mountZ:-.730,glass:'#7b9297'},
  rexton:{x:.977,y:1.360,z:-.868,w:.106,h:.073,d:.233,round:.65,rise:.020,yaw:.12,split:-.40,strip:-.30,foot:1.10,facets:12,
    mountX:.847,mountY:1.283,mountZ:-.988,glass:'#71848d'},
  morning:{x:.799,y:1.008,z:-.579,w:.088,h:.049,d:.155,round:1.02,rise:-.140,yaw:.25,split:-.63,strip:-.46,foot:.71,facets:12,
    mountX:.701,mountY:.939,mountZ:-.675,glass:'#566976'}
}
const black='#2a2f31',seal='#202526'
/** @type {Array<[number,number,number,number]>} */
const sections=[
  // Distance from nose to glass, lateral/vertical radii, vertical offset.
  [0,.12,.19,-.14],[.095,.57,.59,-.035],[.285,.86,.84,0],
  [.58,1,1,.02],[.83,.993,.986,.012],[.95,.948,.94,0],[1,.917,.91,0]
]
const tau=Math.PI*2
const pow=(v,e)=>Math.sign(v)*Math.abs(v)**e
const mid=(a,b,k)=>a+(b-a)*k

export function buildSideMirror(mesh,type,side,paint){
  const s=shells[type],facets=s.facets
  // Shape the right-hand part once, then reflect and reverse the other part.
  const point=([x,y,z])=>[side*x,y,z]
  const tri=(a,b,c,color,mat=0)=>mesh.tri(point(a),point(side===1?b:c),point(side===1?c:b),color,mat)
  const quad=(a,b,c,d,color,mat=0)=>mesh.quad(point(a),point(side===1?b:d),point(c),point(side===1?d:b),color,mat)
  // The foot rises from the sail panel and widens into the folding hinge.
  const stem=[
    [s.mountX-.012,s.mountY-.003,s.mountZ,.084,.056],
    [s.mountX+.021,s.mountY+.014,s.mountZ+.009,.073,.045],
    [s.mountX+.063,s.mountY+.031,s.mountZ+.023,.048,.027],
    [s.x-.056,s.y-.067,s.z-s.d*.47,.044,.031],
    [s.x-.037,s.y-.044,s.z-s.d*.41,.048,.032]
  ]
  const stemSides=facets===12?6:8
  const sleeve=stem.map(([x,y,z,d,h])=>Array.from({length:stemSides},(_,i)=>{
    const a=tau*i/stemSides
    return [x,y+s.foot*h*Math.sin(a),z+s.foot*d*Math.cos(a)]
  }))
  for(let j=1;j<sleeve.length;j++)for(let i=0;i<stemSides;i++){
    const k=(i+1)%stemSides
    quad(sleeve[j-1][i],sleeve[j][i],sleeve[j][k],sleeve[j-1][k],j===1?seal:black,19)
  }
  const at=([t,w,h,lift],angle,r=1,offset=0)=>{
    const u=pow(Math.cos(angle),s.round),v=pow(Math.sin(angle),s.round)
    const x=s.x+s.w*(u*w*r-.17*(1-t))
    const y=s.y+s.h*((v*(1-.055*u)-s.rise*u)*h*r+lift)
    // Back cut is yawed inboard. Sportage's shell sweeps more sharply towards the door.
    const z=s.z-s.d*(1-t)+s.w*u*w*r*s.yaw+s.h*v*h*r*.070+offset
    return [x,y,z]
  }
  const rings=sections.map(row=>Array.from({length:facets},(_,i)=>at(row,tau*i/facets)))
  const end=sections.at(-1)
  const center=(t,z)=>[s.x-.17*s.w*(1-t),s.y+s.h*(t===0?-.14:0),z]
  for(let i=0;i<facets;i++){
    const k=(i+1)%facets,v=Math.sin((i+.5)*tau/facets)
    tri(center(0,s.z-s.d-.001),rings[0][k],rings[0][i],v>s.split?paint:black,v>s.split?1:19)
    for(let j=1;j<rings.length;j++){
      const upper=v>s.split
      const material=j===rings.length-1?seal:upper?paint:black
      quad(rings[j-1][i],rings[j-1][k],rings[j][k],rings[j][i],material,upper&&j<rings.length-1?1:19)
    }
    const facet=j=>tau*j/facets
    // Return, rubber gasket and convex coated glass have independent surfaces.
    const a=at(end,facet(i),.937,-.002),b=at(end,facet(k),.937,-.002)
    const c=at(end,facet(i),.893,-.006),d=at(end,facet(k),.893,-.006)
    quad(rings.at(-1)[i],rings.at(-1)[k],b,a,'#34393b',19)
    quad(a,b,d,c,seal)
    const ea=at(end,facet(i),.47,-.003),eb=at(end,facet(k),.47,-.003)
    quad(c,d,eb,ea,s.glass,2)
    tri(center(1,s.z-.002),ea,eb,s.glass,2)
  }
  // The repeater wraps around the leading edge into the flank. Its neutral
  // daytime lens remains distinguishable from the painted cap and dark housing.
  const route=[[2,Math.PI],[1,Math.PI],[0,Math.PI],[0,0],[1,0],[2,0],[3,0],[4,0]]
  const trace=(j,angle,shift)=>{
    const [t,,h,lift]=sections[j],ring=rings[j],outside=angle===0
    const y=s.y+s.h*(lift+s.strip*h)+shift*Math.max(.44,h)
    // Intersect the actual faceted shell at the lens height. Offsetting a
    // horizontal ribbon from its widest point leaves it floating on a small cap.
    const hits=[]
    for(let i=0;i<facets;i++){
      const a=ring[i],b=ring[(i+1)%facets]
      if((a[1]<y)===(b[1]<y))continue
      const k=(y-a[1])/(b[1]-a[1])
      hits.push([mid(a[0],b[0],k),y,mid(a[2],b[2],k)])
    }
    const pos=hits.reduce((best,p)=>outside=== (p[0]>best[0])?p:best)
    pos[0]+=(outside?1:-1)*.001
    pos[2]-=.0008*(1-t)
    return pos
  }
  for(let i=1;i<route.length;i++){
    const [j,a]=route[i-1],[k,b]=route[i]
    const ribbon=(lo,hi,col,mat)=>quad(trace(j,a,lo),trace(k,b,lo),trace(k,b,hi),trace(j,a,hi),col,mat)
    ribbon(-.0035,.0045,'#b6b8ae',6)
    const tip=route.length-1
    if(i>=3&&i<tip){
      const A=trace(j,a,.0017),B=trace(k,b,.0017)
      // A segmented waveguide catches the side light without a new draw call.
      for(let seg=0;seg<3;seg++){
        const lerp=(k,h)=>[mid(A[0],B[0],k)+.0007*Math.cos(b),mid(A[1],B[1],k)+h,mid(A[2],B[2],k)-.0004]
        const t=seg/3+.035,u=seg/3+.29
        quad(lerp(t,-.0008),lerp(u,-.0008),lerp(u,.0008),lerp(t,.0008),'#e1d8c3',6)
      }
    }
  }
}
