import {buildTransitWheel} from './roadwheel.js'
// Original single-deck Korean city bus. Front is -Z, passenger doors open toward +X.
export const busSpec = Object.freeze({
  length: 10.72, width: 2.44, track: 2.13, radius: .472, axleFront: 2.80, axleRear: 2.73
});

const white='#eeeede', dark='#232e35', rubber='#1a242a', glassColor='#324b59', steel='#66757a';
const paint=1, glass=2, light=3, stop=4, headlamp=5, metal=6;
const half=busSpec.length/2, sideX=busSpec.width/2;
const interp=(a,b,t)=>a+(b-a)*t;

function panel(mesh,p,out,color,material=0) {
  const a=p[0], b=p[1], c=p[p.length-1];
  const u=b.map((v,i)=>v-a[i]), v=c.map((n,i)=>n-a[i]);
  const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(normal[0]*out[0]+normal[1]*out[1]+normal[2]*out[2]<0)p.reverse();
  if(p.length===3)mesh.tri(...p,color,material); else mesh.quad(...p,color,material);
}

function scheme(route) {
  if(route==='1003') return {body:'#e7e9df', sash:'#af3937', detail:'#e57756', ends:'#b6413a'};
  if(route==='228') return {body:'#e9ecdf', sash:'#31865c', detail:'#83b757', ends:'#37875a'};
  return {body:'#efc43c', sash:'#308754', detail:'#85b64c', ends:'#edbe33'};
}

function sidePoint(side,z,y,offset=0) {
  const curvature=Math.max(0,Math.min(1,(Math.abs(z)-(half-.40))/.40));
  const tumble=y<.51 ? (.51-y)*.23 : y>2.70 ? (y-2.70)*.25 : 0;
  return [side*(sideX-.17*curvature*curvature-tumble+offset), y,z];
}

function endPoint(end,x,y,offset=0) {
  const corner=.105*Math.pow(Math.abs(x)/1.05,3);
  const lean=end<0 ? .152*Math.max(0,y-1.03) : .047*Math.max(0,y-1.42);
  const lower=.10*Math.max(0,.49-y);
  return [x,y,end*(half-corner-lean-lower+offset)];
}

function sideRect(mesh,s,z1,z2,low,high,color,material=0,offset=.014) {
  panel(mesh,[sidePoint(s,z1,low,offset),sidePoint(s,z2,low,offset),
    sidePoint(s,z2,high,offset),sidePoint(s,z1,high,offset)],[s,0,0],color,material);
}

function endRect(mesh,end,x1,x2,low,high,color,material=0,offset=.018) {
  panel(mesh,[endPoint(end,x1,low,offset),endPoint(end,x2,low,offset),
    endPoint(end,x2,high,offset),endPoint(end,x1,high,offset)],[0,0,end],color,material);
}

const frontAxle=-busSpec.axleFront, rearAxle=busSpec.axleRear, arch=busSpec.radius+.094;
function skirtFloor(z) {
  const d=Math.min(Math.abs(z-frontAxle),Math.abs(z-rearAxle));
  return d<arch ? busSpec.radius+Math.sqrt(arch*arch-d*d) : .343;
}

function coachwork(mesh,colors) {
  const ends=[-half,-half+.07,-half+.17,-half+.29,-half+.43,
    half-.43,half-.29,half-.17,half-.07,half];
  const sections=new Set([...ends,-4.32,-3.55,-1.62,-.72,.1,.65,1.04,1.38,1.84,3.44,4.32]);
  for(const axle of [frontAxle,rearAxle]) {
    for(let i=0;i<=12;i++)sections.add(axle+arch*Math.cos(i*Math.PI/12));
    sections.add(axle-arch-.021); sections.add(axle+arch+.021);
  }
  const stations=[...sections].sort((a,b)=>a-b);
  function sideSkin(s,z) {
    const floor=skirtFloor(z);
    // The front side edge sweeps back to meet the slanted windshield.
    const edge=Math.max(0,(Math.abs(z)-(half-.54))/.54);
    const at=y=>sidePoint(s,z-Math.sign(z)*edge*(z<0?.152*Math.max(0,y-1.03):.047*Math.max(0,y-1.42)),y);
    return [floor,Math.max(floor+.018,.47),1.20,1.29,2.68,2.81,2.944].map(at);
  }
  for(const s of [-1,1]) {
    for(let i=0;i<stations.length-1;i++){
      const z=stations[i], zz=stations[i+1];
      const a=sideSkin(s,z), b=sideSkin(s,zz);
      const fills=[dark,colors.body,colors.body,dark,dark,white];
      for(let k=0;k<fills.length;k++)
        panel(mesh,[a[k],b[k],b[k+1],a[k+1]],[s,0,0],fills[k],k<3&&k!==0||k===5?paint:0);
      // The belly is inset behind the tires.
      panel(mesh,[a[0],b[0],[s*.88,b[0][1],zz],[s*.88,a[0][1],z]],[0,-1,0],dark);
      const top=z=>sideSkin(s,z).at(-1);
      const t=top(z), v=top(zz);
      panel(mesh,[t,v,[s*.90,3.013,v[2]],[s*.90,3.013,t[2]]],[s,.8,0],white,paint);
    }
    for(const axle of [frontAxle,rearAxle]){
      const at=(i,r,offset) => {
        const angle=i*Math.PI/14;
        return sidePoint(s,axle+r*Math.cos(angle),busSpec.radius+r*Math.sin(angle),offset);
      };
      for(let i=0;i<14;i++){
        panel(mesh,[at(i,arch-.007,.006),at(i+1,arch-.007,.006),at(i+1,arch+.044,.006),
          at(i,arch+.044,.006)],[s,0,0],'#454b48');
        panel(mesh,[at(i,arch-.007,.006),at(i+1,arch-.007,.006),at(i+1,arch-.026,-.12),
          at(i,arch-.026,-.12)],[s,-1,0],rubber);
      }
    }
    // Green, express-red, or village-bus waist ribbon, rising behind the exit doors.
    const ribbon=[[-5.04,1.11,1.23],[-3.84,1.075,1.23],[-2.37,1.07,1.23],
      [-1.25,.99,1.20],[-.48,.803,1.09],[.10,.618,.965],[.61,.49,.82],
      [.97,.453,.762],[1.28,.504,.81],[1.63,.65,.944],[2.07,.876,1.12],
      [2.47,1.054,1.22],[3.12,1.11,1.244],[4.37,1.12,1.247],[5.02,1.12,1.247]];
    for(let i=0;i<ribbon.length-1;i++){
      const [z,lo,hi]=ribbon[i],[zz,ll,hh]=ribbon[i+1];
      for (const [a,b,c,d,fill] of [[lo,ll,hi,hh,colors.sash],
        [hi,hh,hi+.036,hh+.036,colors.detail]]) {
        panel(mesh,[sidePoint(s,z,a,.008),sidePoint(s,zz,b,.008),sidePoint(s,zz,d,.008),
          sidePoint(s,z,c,.008)],[s,0,0],fill,paint);
      }
    }
  }
  mesh.box(0,.393,0,1.65,.154,9.90,rubber);
  mesh.box(0,2.979,.088,1.806,.069,10.17,white,paint);
  for (const end of [-1,1]) {
    const cols=[-1.06,-.92,-.62,0,.62,.92,1.06];
    const heights=[.344,.46,1.08,1.29,2.60,2.8,2.944];
    for(let i=0;i<cols.length-1;i++)for(let j=0;j<heights.length-1;j++){
      const c=j===0?dark:j<3?colors.ends:j===5?white:dark;
      endRect(mesh,end,cols[i],cols[i+1],heights[j],heights[j+1],c,j>0&&j<3||j===5?paint:0,0);
    }
    // Close the seam between the rounded front/rear face and quarter panels.
    for(const s of [-1,1]){
      const edge=sideSkin(s,end*half);
      for(let j=0;j<edge.length-1;j++){
        const [a,b]=[edge[j],edge[j+1]];
        panel(mesh,[a,b,endPoint(end,s*1.06,b[1]),endPoint(end,s*1.06,a[1])],
          [s*.7,0,end*.7],j===0?dark:j<=2?colors.ends:j===5?white:dark,j===1||j===2||j===5?paint:0);
      }
      const t=edge.at(-1), inner=[s*.90,3.013,t[2]], outer=endPoint(end,s*1.06,t[1]);
      panel(mesh,[t,inner,[s*.87,3.012,outer[2]],outer],[s*.3,1,end*.2],white,paint);
    }
  }
}

function windows(mesh,s) {
  const bays=s>0?
    [[-3.61,-2.63],[-2.6,-1.49],[-1.46,-.27],[-.24,.61],[2.03,3.11],[3.14,4.26],[4.29,4.94]]:
    [[-4.95,-3.75],[-3.72,-2.62],[-2.59,-1.46],[-1.43,-.29],[-.26,.88],
      [.91,2.02],[2.05,3.12],[3.15,4.28],[4.31,4.95]];
  for(const [a,b] of bays){
    const inset=.043;
    sideRect(mesh,s,a,b,1.315,2.615,'#20292e',0,.015);
    sideRect(mesh,s,a+inset,b-inset,1.36,2.57,glassColor,glass,.019);
    const mid=interp(a,b,.62);
    sideRect(mesh,s,a+inset,b-inset,2.305,2.326,'#273a43',0,.023);
    sideRect(mesh,s,mid-.009,mid+.009,2.31,2.567,'#283940',0,.025);
    // The shallow outline of a seat lies below the window opening.
    const x=(a+b)/2;
    panel(mesh,[sidePoint(s,x-.16,1.362,.025),sidePoint(s,x+.16,1.362,.025),
      sidePoint(s,x+.13,1.463,.026),sidePoint(s,x-.10,1.466,.026)],
      [s,0,0],'#2d454c');
  }
  // Low, flush service access doors and cooling vents are repeated on both sides.
  for(const [a,b] of [[-2.14,-1.13],[-1.09,-.04],[3.50,4.19],[4.23,4.91]]){
    if(s>0&&a>-1.5&&a<1.9)continue;
    sideRect(mesh,s,a,a+.012,.497,.978,'#867f69',0,.013);
    sideRect(mesh,s,a,b,.493,.505,'#867f69',0,.013);
    sideRect(mesh,s,b-.105,b-.031,.913,.932,steel,metal,.02);
  }
  for(let i=0;i<7;i++)sideRect(mesh,s,4.20,4.93,.65+i*.058,.67+i*.058,'#546467',0,.016);
  for(const z of [-4.87,-1.88,.07,2.10,4.9]){
    if(s>0&&z< -4)continue;
    sideRect(mesh,s,z-.046,z+.046,.678,.708,'#f3ba55',light,.024);
  }
}

function doors(mesh,a,b) {
  const s=1;
  sideRect(mesh,s,a,b,.347,2.687,'#29343a',0,.024);
  for(const [left,right] of [[a+.038,(a+b)/2-.017],[(a+b)/2+.017,b-.038]]){
    sideRect(mesh,s,left,right,.397,2.63,'#425057',metal,.028);
    sideRect(mesh,s,left+.027,right-.027,.515,2.578,'#25383f',glass,.032);
    sideRect(mesh,s,left+.035,right-.035,1.329,1.366,'#637475',metal,.036);
    sideRect(mesh,s,left+.031,right-.031,2.25,2.283,'#314249',0,.037);
    const handrail=interp(left,right,.25);
    sideRect(mesh,s,handrail,handrail+.018,.657,1.86,'#9a8b58',0,.037);
    sideRect(mesh,s,left+.032,right-.032,.418,.472,'#b6af82',metal,.036);
  }
  sideRect(mesh,s,a+.046,b-.046,.357,.38,'#c3a957',0,.039);
}

function sideLettering(mesh,route,destination,sign) {
  if(typeof sign!=='function')return;
  // From the sidewalk (-Z is screen-right at the passenger side).
  for(const s of [-1,1]){
    const write=(z1,z2,y1,y2,text,bg,fg,offset)=>{
      const left=s>0?z2:z1,right=s>0?z1:z2;
      sign(sidePoint(s,left,y1,offset),sidePoint(s,right,y1,offset),
        sidePoint(s,right,y2,offset),sidePoint(s,left,y2,offset),text,bg,fg);
    };
    write(-3.48,-1.72,2.35,2.56,route+'  '+destination,'#1e2729','#ffbb55',.030);
    write(-1.88,-1.22,.60,.85,route,'#ecebdc','#323e3e',.033);
  }
}

function faceSign(sign,end,x1,x2,lo,hi,text,bg,fg,offset=.034) {
  if(typeof sign!=='function')return;
  const left=end<0?x2:x1, right=end<0?x1:x2;
  // A planar LED enclosure is mounted ahead of the convex windshield or backlight.
  const position=(x,y)=>[x,y,endPoint(end,0,y,offset)[2]];
  sign(position(left,lo),position(right,lo),position(right,hi),position(left,hi),text,bg,fg);
}

function frontAndRear(mesh,route,destination,colors,sign) {
  // The windscreen and rear emergency window follow each face's different rake.
  const cols=[-.985,-.8,-.43,0,.43,.8,.985];
  for(let i=0;i<cols.length-1;i++){
    const a=cols[i],b=cols[i+1];
    endRect(mesh,-1,a,b,1.045,2.726,dark,0,.009);
    endRect(mesh,-1,a,b,1.122,2.432,glassColor,glass,.019);
    endRect(mesh,-1,a,b,2.469,2.757,'#1e2b30',0,.018);
    endRect(mesh,1,a*.91,b*.91,1.367,2.576,'#26333a',0,.009);
    endRect(mesh,1,a*.87,b*.87,1.425,2.508,'#354d58',glass,.016);
    endRect(mesh,1,a,b,1.216,1.309,colors.sash,paint,.012);
    endRect(mesh,1,a,b,.417,.502,steel,metal,.013);
  }
  faceSign(sign,-1,.320,.933,2.487,2.734,route,'#1d2829','#ffb83d');
  // Keep the route number and destination in predictable positions for all routes.
  faceSign(sign,-1,-.946,.293,2.511,2.713,destination,'#1d2829','#ffc766');
  faceSign(sign,1,-.639,.64,2.142,2.456,route+'  '+destination,'#20282a','#ffbb45',.035);
  mesh.box(0,.743,5.393,.547,.126,.006,'#25292b')
  mesh.box(0,.6695,-5.391,.547,.126,.006,'#25292b')
  for(const s of [-1,1]){
    // Screen wipers have a separate arm and blade, leaving a clear field of view.
    const wipe=(x,y)=>endPoint(-1,s*x,y,.041);
    panel(mesh,[wipe(.71,1.125),wipe(.727,1.138),wipe(.496,1.384),wipe(.478,1.373)],[0,0,-1],rubber);
    panel(mesh,[wipe(.31,1.270),wipe(.321,1.295),wipe(.767,1.526),wipe(.781,1.507)],[0,0,-1],rubber);
    const points=[[.52,.804,.913],[.75,.766,.933],[.997,.79,.966]];
    for(let i=0;i<points.length-1;i++){
      const [a,l,h]=points[i],[b,ll,hh]=points[i+1];
      const face=(x,y,off)=>endPoint(-1,s*x,y,off);
      panel(mesh,[face(a,l,.019),face(b,ll,.019),face(b,hh,.019),face(a,h,.019)],
        [0,0,-1],dark);
      panel(mesh,[face(a+.008,h-.029,.027),face(b-.008,hh-.027,.027),
        face(b-.008,hh-.011,.027),face(a+.008,h-.011,.027)],[0,0,-1],'#dcf2f3',headlamp);
    }
    endRect(mesh,-1,s*.747,s*.861,.803,.865,'#d5e1e1',headlamp,.028);
    endRect(mesh,-1,s*.899,s*.973,.822,.882,'#e6ad50',light,.030);
    endRect(mesh,-1,s*.638,s*.735,.517,.562,'#c0cecc',headlamp,.022);
    endRect(mesh,1,s*.846,s*1.012,.675,1.255,'#333c42',0,.020);
    endRect(mesh,1,s*.879,s*.987,.918,1.23,'#d34c3a',stop,.030);
    endRect(mesh,1,s*.88,s*.988,.816,.90,'#dfad5c',light,.030);
    endRect(mesh,1,s*.88,s*.988,.717,.791,'#c8d4d5',0,.030);
    endRect(mesh,1,s*.814,s*.934,2.709,2.751,'#e26448',light,.025);
    // Convex mirrors sit outside the body on forward-reaching arms.
    mesh.box(s*1.245,2.485,-4.97,.315,.052,.061,rubber);
    mesh.box(s*1.377,2.445,-5.089,.058,.094,.252,rubber);
    mesh.box(s*1.377,2.235,-5.185,.144,.356,.159,'#354047');
    mesh.box(s*1.377,2.235,-5.097,.114,.298,.018,'#90a3a4',glass);
  }
  endRect(mesh,1,-.285,.285,2.673,2.713,'#d9483b',stop,.023);
  for(let i=0;i<4;i++) endRect(mesh,-1,-.435,.435,.463+i*.027,.474+i*.027,'#384449',0,.023);
  for(let i=0;i<6;i++) endRect(mesh,1,-.704,-.339,.883+i*.051,.906+i*.051,'#555f60',0,.022);
}

function rooftop(mesh) {
  const housing=(z,length,width,height) => {
    const y=3.016, a=z-length/2,b=z+length/2,w=width/2;
    const ring=(r,y,z1,z2) => [[-r+.13,y,z1],[r-.13,y,z1],[r,y,z1+.14],[r,y,z2-.14],
      [r-.13,y,z2],[-r+.13,y,z2],[-r,y,z2-.14],[-r,y,z1+.14]];
    const lower=ring(w,y,a,b),upper=ring(w-.06,y+height,a+.10,b-.10);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      panel(mesh,[lower[i],lower[j],upper[j],upper[i]],
        [(lower[i][0]+lower[j][0])/2,.15,(lower[i][2]+lower[j][2])/2-z],'#b9c3bd',metal);
      panel(mesh,[[0,y+height,z],upper[i],upper[j]],[0,1,0],'#d0d6cf',metal);
    }
    return y+height;
  };
  const top=housing(.42,3.61,1.72,.268);
  housing(3.089,1.31,1.36,.155);
  mesh.box(0,3.059,-2.488,.806,.082,.662,'#a4b2ab',metal);
  mesh.box(0,3.113,-2.488,.656,.029,.514,'#c9d3ca',metal);
  for(const z of [-.32,.94]){
    for(const s of [-1,1]){
      const x=s*.389,r=.277;
      for(let j=0;j<12;j++){
        const p=(i,rr,dy)=>[x+rr*Math.cos(i*Math.PI/6),top+dy,z+rr*Math.sin(i*Math.PI/6)];
        panel(mesh,[[x,top+.007,z],p(j,r,.007),p(j+1,r,.007)],[0,1,0],'#526166');
        if(j%2===0)panel(mesh,[p(j,.07,.011),p(j+.25,.25,.011),p(j+.72,.242,.011)],
          [0,1,0],'#87928e',metal);
      }
    }
  }
}

/** Append the bus body. sign adds upright text to a quadrilateral in local bus coordinates. */
export function buildBus(mesh,route='220',destination='화순읍',sign) {
  route=String(route); destination=String(destination||'화순읍');
  const colors=scheme(route);
  coachwork(mesh,colors);
  for(const s of [-1,1]) windows(mesh,s);
  doors(mesh,-5.031,-3.66);
  doors(mesh,.677,1.983);
  sideLettering(mesh,route,destination,sign);
  frontAndRear(mesh,route,destination,colors,sign);
  rooftop(mesh);
}

/** Steel transit wheel, centred on the X axle. Scale by busSpec.radius / 0.34. */
export function buildBusWheel(mesh,detail=true) {
  if(detail)return buildTransitWheel(mesh);
  const count=16;
  const pt=(i,r,x)=>[x,-r*Math.cos(2*Math.PI*i/count),-r*Math.sin(2*Math.PI*i/count)];
  const sections=[[-.104,.210],[-.114,.266],[-.082,.333],[-.067,.340],
    [.067,.340],[.082,.333],[.114,.266],[.104,.210]];
  for(let k=0;k<sections.length-1;k++){
    const [x,r]=sections[k],[x2,r2]=sections[k+1];
    for(let i=0;i<count;i++){
      const middle=2*Math.PI*(i+.5)/count;
      panel(mesh,[pt(i,r,x),pt(i+1,r,x),pt(i+1,r2,x2),pt(i,r2,x2)],
        [Math.sign(x+x2),-Math.cos(middle),-Math.sin(middle)],k===3?'#292e2f':'#24292a');
    }
  }
  for(const s of [-1,1]){
    const base=.105*s;
    for(let i=0;i<count;i++){
      const mat=i%2===0?'#7f898a':'#6d787c';
      panel(mesh,[[base,0,0],pt(i,.210,base),pt(i+1,.210,base)],[s,0,0],mat,metal);
      panel(mesh,[pt(i,.210,base),pt(i+1,.210,base),pt(i+1,.191,s*.115),pt(i,.191,s*.115)],
        [s,0,0],'#a3acab',metal);
      if(i%2===0){
        panel(mesh,[pt(i+.08,.13,s*.1155),pt(i+.62,.13,s*.1155),
          pt(i+.60,.173,s*.1155),pt(i+.11,.173,s*.1155)],[s,0,0],'#374244');
      }
      panel(mesh,[pt(i,.084,s*.115),pt(i+1,.084,s*.115),[s*.128,0,0]],[s,0,0],'#8b9693',metal);
    }
  }
}
