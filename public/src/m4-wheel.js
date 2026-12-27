// G82 double-spoke forged wheel. X is the axle, and tyres use a 340 mm reference radius.
export function buildM4Wheel(mesh,rear=false){
  const tau=2*Math.PI,sectors=36
  const radius=rear?.254:.243,halfWidth=rear?.142:.138
  const polar=(angle,r,x)=>[x,r*Math.cos(angle),r*Math.sin(angle)]
  function ring(x,r,nextX,nextR,color,material=0,count=sectors){
    for(let i=0;i<count;i++){
      const a=tau*i/count,b=tau*(i+1)/count
      mesh.quad(polar(a,r,x),polar(b,r,x),polar(b,nextR,nextX),polar(a,nextR,nextX),color,material)
    }
  }
  // Wide longitudinal tread channels and offset shoulder sipes wrap continuously.
  const ribs=[[-.103,.334],[-.075,.34],[-.039,.34],[-.035,.336],[-.030,.34]]
  const tread=[...ribs,...ribs.slice().reverse().map(([x,r])=>[-x,r])]
  for(let i=1;i<tread.length;i++)
    ring(...tread[i-1],...tread[i],i===3||i===7?'#181a1d':'#282b2e',19)

  for(const side of [-1,1]){
    const at=(a,r,x)=>polar(side*a,r,side*x)
    const band=(outerX,outerR,innerX,innerR,color,mat=0,count=sectors)=>{
      if(side>0)ring(outerX,outerR,innerX,innerR,color,mat,count)
      else ring(-innerX,innerR,-outerX,outerR,color,mat,count)
    }
    const disk=(x,y,z,r,count,color,material=0)=>{
      for(let i=0;i<count;i++){
        const a=tau*i/count,b=tau*(i+1)/count
        mesh.tri([side*x,y,side*z],[side*x,y+r*Math.cos(a),side*(z+r*Math.sin(a))],
          [side*x,y+r*Math.cos(b),side*(z+r*Math.sin(b))],color,material)
      }
    }
    const rubber='#222528',rim='#3c4045',silver='#b7b9bb'
    const bead=radius+.005
    band(.103,.334,halfWidth-.011,.323,rubber,19)
    band(halfWidth-.011,.323,halfWidth,.296,rubber,19)
    band(halfWidth,.296,halfWidth-.001,.283,'#26292c',19)
    band(halfWidth-.001,.283,halfWidth-.004,bead,rubber,19)
    band(halfWidth-.004,bead,.127,radius,'#16191c',19)
    band(.127,radius,.131,radius-.004,'#969b9e',6)
    band(.131,radius-.004,.124,radius-.009,rim,6)
    band(.124,radius-.009,.05,radius-.011,'#24272a',6)
    disk(.048,0,0,radius-.011,36,'#13171a')
    for(let i=0;i<sectors;i++){
      const a=tau*(i+(side>0?.22:.70))/sectors
      mesh.quad(at(a,.336,.094),at(a+.014,.336,.094),at(a+.063,.324,halfWidth-.012),
        at(a+.046,.324,halfWidth-.012),'#181b1e',19)
    }

    // Separate iron braking track, swept drill pattern, aluminium hat and fasteners.
    const rotor=rear?.185:.191
    band(.079,rotor,.083,rotor,'#42474b',6,28)
    band(.083,rotor,.083,rotor-.006,'#858689',6,28)
    band(.083,rotor-.006,.083,.108,'#737578',6,28)
    band(.083,.108,.078,.096,'#55585b',6,28)
    disk(.078,0,0,.097,24,'#383c40',6)
    for(let lane=0;lane<3;lane++)for(let i=0;i<14;i++){
      const a=tau*i/14+lane*.081,r=rotor-.015-lane*.018
      const da=.0035/r
      mesh.quad(at(a,r+.0035,.084),at(a+da,r,.084),at(a,r-.0035,.084),at(a-da,r,.084),'#23272b')
    }

    // Five twin spokes, opening into a second fork near the lip. Their arched
    // fronts and dark return faces expose the brake rotor through the windows.
    const arc=(theta,r,offset,x)=>at(theta+offset/r,r,x)
    function branch(theta,rows){
      for(let j=1;j<rows.length;j++){
        const row=([r,offset,width,x])=>[
          arc(theta,r,offset-width,x-.003),arc(theta,r,offset-width*.42,x),
          arc(theta,r,offset+width,x-.002),arc(theta,r,offset+width,x-.012),
          arc(theta,r,offset-width,x-.012)]
        const l=row(rows[j-1]),h=row(rows[j])
        for(const [a,b,c] of [[0,1,silver],[1,2,'#58616a'],[2,3,'#30353b'],[4,0,'#33383e']])
          mesh.quad(l[a],h[a],h[b],l[b],c,6)
      }
    }
    for(let i=0;i<5;i++){
      const theta=tau*i/5
      for(const dir of [-1,1]){
        const spoke=theta+dir*.16
        branch(spoke,[[.049,-dir*.006,.012,.118],[.087,dir*.001,.012,.123],
          [.151,dir*.009,.009,.130],[.183,dir*.012,.007,.133]])
        for(const fork of [-1,1]){
          branch(spoke,[[.178,dir*.011,.0058,.132],[.207,dir*.014+fork*.014,.0062,.133],
            [radius-.007,dir*.015+fork*.033,.007,.128]])
        }
      }
    }
    // Raised central boss, five recessed lug seats, and a quartered enamel hub cap.
    band(.109,.065,.119,.058,rim,6,30)
    disk(.119,0,0,.058,30,'#353b40',6)
    for(let i=0;i<5;i++){
      const a=tau*(i+.5)/5,r=.046,y=r*Math.cos(a),z=r*Math.sin(a)
      disk(.120,y,z,.0105,8,'#171b1e')
      disk(.122,y,z,.0065,6,'#86898c',6)
    }
    band(.120,.032,.124,.030,'#adb3b5',6,24)
    disk(.124,0,0,.030,24,'#17212b')
    for(let i=0;i<20;i++)
      mesh.tri([side*.125,0,0],at(tau*i/20,.022,.125),at(tau*(i+1)/20,.022,.125),
        Math.floor(i/5)%2?'#e7edf0':'#468dc2',6)
  }
}
