// Normalized 340 mm tyre. The machined ribs carry a narrow titanium front
// face and a darker, thicker web. The disc is visible through each opening.
import {face} from './british-grand.js'
const tau=Math.PI*2
export function buildRoadsterWheel(m,rear=false){
  const rim=rear?.265:.258,width=rear?.140:.123,count=32
  const polar=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)]
  const loop=(x,r,nextX,nextR,color,material,n=count)=>{
    for(let i=0;i<n;i++){
      const a=tau*i/n,b=tau*(i+1)/n
      m.quad(polar(x,r,a),polar(x,r,b),polar(nextX,nextR,b),polar(nextX,nextR,a),color,material)
    }
  }
  const tread=[[-.86,.329],[-.71,.339],[-.49,.340],[-.44,.337],[-.39,.340],
    [.39,.340],[.44,.337],[.49,.340],[.71,.339],[.86,.329]]
  for(let i=1;i<tread.length;i++){
    const [x,r]=tread[i-1],[y,t]=tread[i]
    loop(x*width,r,y*width,t,'#282a2b',19)
  }
  for(const side of [-1,1]){
    const dir=[side,0,0]
    const at=(x,r,a)=>polar(side*x,r,side*a)
    function band(x,r,nextX,nextR,color,mat,n=count){
      if(side===1)loop(x,r,nextX,nextR,color,mat,n)
      else loop(-nextX,nextR,-x,r,color,mat,n)
    }
    const circle=(x,r,color,mat,n=count)=>{
      for(let i=0;i<n;i++)
        face(m,[[side*x,0,0],at(x,r,tau*i/n),at(x,r,tau*(i+1)/n)],dir,color,mat)
    }
    band(width*.86,.329,width*.98,.318,'#282b2c',19)
    band(width*.98,.318,width,.296,'#222527',19)
    band(width,.296,width-.004,rim+.006,'#25272a',19)
    band(width-.004,rim+.006,width-.006,rim,'#444848',19)
    band(width-.006,rim,width-.003,rim-.003,'#c4c1b9',6)
    band(width-.003,rim-.003,width-.006,rim-.008,'#747775',6)
    band(width-.006,rim-.008,.053,rim-.013,'#3a4041',6)
    circle(.041,rim-.012,'#181b1b',0)
    const x=width-.047,rotor=rear?.183:.197
    band(x-.006,rotor,x,rotor,'#595b59',6)
    band(x,rotor,x,.101,'#656967',6)
    band(x,.101,x-.007,.08,'#555953',6)
    for(let i=0;i<18;i++){
      const a=tau*i/18
      for(let lane=0;lane<2;lane++){
        const r=rotor-.019-.028*lane,t=a+lane*.13,k=.0035/r
        face(m,[at(x+.001,r-.0035,t),at(x+.001,r,t+k),
          at(x+.001,r+.0035,t),at(x+.001,r,t-k)],dir,'#292d2b')
      }
    }
    for(let i=0;i<10;i++){
      const a=tau*i/10
      // Each of the ten thin spokes splits near the rim. The changing axial
      // position gives the spokes a concave hub and a raised outer edge.
      for(const split of [-1,1]){
        const sections=[[.064,a+split*.04,.010,width-.030],
          [.129,a+.026+split*.042,.009,width-.025],
          [.196,a+.080+split*.074,.008,width-.011],
          [rim-.007,a+.104+split*.122,.008,width-.004]]
        let previous
        for(const [r,t,half,depth] of sections){
          const d=half/r
          const row=[at(depth-.004,r,t-d),at(depth,r,t-.25*d),at(depth-.002,r,t+d),at(depth-.013,r,t+d)]
          if(previous){
            for(const [l,h,col] of [[0,1,'#a7a8a1'],[1,2,'#565a59'],[2,3,'#353939']]){
              face(m,[previous[l],row[l],row[h],previous[h]],dir,col,6)
            }
          }
          previous=row
        }
      }
    }
    const cap=width-.026
    band(cap-.008,.071,cap,.059,'#656965',6,25)
    circle(cap,.059,'#333837',6,25)
    for(let i=0;i<5;i++){
      const a=tau*(i+.5)/5
      const center=at(cap+.001,.045,a)
      const points=Array.from({length:6},(_,k)=>[center[0],center[1]+.007*Math.cos(tau*k/6),center[2]+.007*Math.sin(tau*k/6)])
      face(m,points,dir,'#96988f',6)
    }
    band(cap,.029,cap+.004,.027,'#91968e',6,20)
    circle(cap+.004,.027,'#272d2c',6,20)
  }
}
