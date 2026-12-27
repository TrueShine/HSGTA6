// Exterior massing was drawn from the municipal aerial view, Korea Tourism
// Organization's Gaemisan photograph and local building footprints. All dimensions
// except the mapped plan extents are visual estimates, in metres.
// https://www.hwasun.go.kr/hanium/contents.do?M=0101000000&S=S01
// https://www.kctg.or.kr/tour/touristSiteView.do?tourist_cd=TOURIST_ID00011642
const TAU=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;

function drawing(mesh,write,x,y,z,angle=0) {
  const c=Math.cos(angle),s=Math.sin(angle);
  const point=([u,h,v])=>[x+c*u-s*v,y+h,z+s*u+c*v];
  return {
    tri(a,b,c,col,mat=0) {mesh.tri(point(a),point(b),point(c),col,mat);},
    quad(a,b,c,d,col,mat=0) {mesh.quad(point(a),point(b),point(c),point(d),col,mat);},
    beam(a,b,r,col,mat=0) {mesh.beam(point(a),point(b),r,col,mat);},
    box(x,y,z,w,h,d,col,mat=0,rotation=0) {
      const q=point([x,y,z]),angle2=angle+rotation;
      mesh.obox(...q,w,h,d,Math.cos(angle2),Math.sin(angle2),col,mat,true);
    },
    sign(a,b,c,d,label,bg,fg) {write(point(a),point(b),point(c),point(d),label,bg,fg);},
  };
}

function roundedRect(cx,cz,w,d,r,angle,subdivisions=5,maxSpan=1.65) {
  const vertices=[],rot=Math.cos(angle),sin=Math.sin(angle);
  for(let side=0;side<4;side++) {
    const t=(side+.5)*Math.PI/2;
    const cx0=Math.sign(Math.sin(t))*(w*.5-r),cz0=Math.sign(Math.cos(t))*(d*.5-r);
    for(let k=0;k<=subdivisions;k++) {
      const a=(side+k/subdivisions)*Math.PI/2;
      const x=cx0+r*Math.sin(a),z=cz0+r*Math.cos(a);
      vertices.push([cx+rot*x-sin*z,cz+sin*x+rot*z]);
    }
  }
  const result=[];
  for(let i=0;i<vertices.length;i++) {
    const a=vertices[i],b=vertices[(i+1)%vertices.length];
    const count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/maxSpan);
    for(let j=0;j<count;j++) result.push([mix(a[0],b[0],j/count),mix(a[1],b[1],j/count)]);
  }
  return result;
}

const at=(p,y)=>[p[0],y,p[1]];
const mid=(a,b,t=.5)=>a.map((n,i)=>mix(n,b[i],t));

function walls(g,plan,lo,hi,color,mat=0) {
  for(let i=0;i<plan.length;i++) {
    const a=plan[i],b=plan[(i+1)%plan.length];
    g.quad(at(a,lo),at(b,lo),at(b,hi),at(a,hi),color,mat);
  }
}

function roof(g,plan,y,color,ceiling=false) {
  const x=plan.reduce((s,p)=>s+p[0],0)/plan.length,z=plan.reduce((s,p)=>s+p[1],0)/plan.length;
  for(let i=0;i<plan.length;i++) {
    const a=at(plan[i],y),b=at(plan[(i+1)%plan.length],y);
    g.tri([x,y,z],ceiling?b:a,ceiling?a:b,color);
  }
}

function slab(g,plan,lo,hi,fascia,top,bottom) {
  walls(g,plan,lo,hi,fascia);
  roof(g,plan,hi,top);
  if(bottom) roof(g,plan,lo,bottom,true);
}

function inside(point,poly) {
  let result=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const a=poly[i],b=poly[j];
    if ((a[1]>point[1])!==(b[1]>point[1]) &&
        point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0]) result=!result;
  }
  return result;
}

function rail(g,plan,y,height,color,exclude) {
  for(let i=0;i<plan.length;i++) {
    const a=plan[i],b=plan[(i+1)%plan.length];
    if(exclude && inside(mid(a,b),exclude)) continue;
    g.beam(at(a,y+height),at(b,y+height),.043,color,6);
    g.beam(at(a,y+.39),at(b,y+.39),.021,'#727e7d',6);
    if(i%2===0) g.beam(at(a,y),at(a,y+height),.043,color,6);
  }
}

function column(g,a,b,r0,r1,color,sides=10) {
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=Math.hypot(dx,dy,dz);
  const ux=dy/Math.hypot(dy,dx),uy=-dx/Math.hypot(dy,dx);
  const v=[-dz*uy/length,dz*ux/length,(dx*uy-dy*ux)/length];
  const point=(base,r,t)=>[base[0]+r*(ux*Math.cos(t)+v[0]*Math.sin(t)),
    base[1]+r*(uy*Math.cos(t)+v[1]*Math.sin(t)),base[2]+r*v[2]*Math.sin(t)];
  for(let k=0;k<sides;k++) {
    const t=k*TAU/sides,u=(k+1)*TAU/sides;
    g.quad(point(a,r0,t),point(a,r0,u),point(b,r1,u),point(b,r1,t),color);
  }
}

function curtain(g,plan,lo,hi,colors,exclude) {
  const height=hi-lo;
  for(let i=0;i<plan.length;i++) {
    const a=plan[i],b=plan[(i+1)%plan.length];
    if(exclude && inside(mid(a,b),exclude)) continue;
    const col=colors[(i*7+Math.floor(i/9))%colors.length];
    const p=at(a,lo),q=at(b,lo),r=at(b,hi),s=at(a,hi);
    g.quad(p,q,r,s,'#365d62',1);
    const l=mid(a,b,.027),h=mid(a,b,.973);
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    // Offset glass towards the outdoor side of the structural frame.
    const pane=(v,y)=>[v[0]-dz/len*.024,y,v[1]+dx/len*.024];
    for(const [bottom,top] of [[.014,.29],[.30,.696],[.708,.988]]) {
      g.quad(pane(l,lo+height*bottom),pane(h,lo+height*bottom),
        pane(h,lo+height*top),pane(l,lo+height*top),col,1);
    }
  }
}

function table(g,x,y,z) {
  const top=Array.from({length:8},(_,i)=>[x+.59*Math.sin(i*TAU/8),z+.59*Math.cos(i*TAU/8)]);
  slab(g,top,y+.71,y+.78,'#888d86','#b8aba0');
  g.box(x,y+.36,z,.09,.72,.09,'#676866');
  for(const side of [-1,1]) {
    g.box(x+side*.84,y+.42,z,.39,.12,.42,'#806552');
    g.box(x+side*1.00,y+.67,z,.075,.47,.42,'#856951');
    g.box(x+side*.84,y+.21,z,.12,.42,.19,'#5e5b55',6);
  }
}

function rooftopPhotoZone(g) {
  // The moon-and-rabbit installation was added after the observatory opened.
  // https://honamfuture.com/11745/
  const floor=13.37,x=-4.3,z=-12.0,outline=[],inner=[];
  for(let i=0;i<=20;i++){
    const a=(70+i*240/20)*Math.PI/180, t=i/20;
    const r=1.57,cut=.63*Math.sin(Math.PI*t);
    outline.push([x+r*Math.cos(a),floor+1.60+r*Math.sin(a)]);
    inner.push([x+(r-cut)*Math.cos(a)+cut*.45,floor+1.60+(r-cut)*Math.sin(a)]);
  }
  const face=(p,depth)=>[p[0],p[1],z+depth];
  for(let i=0;i<20;i++) {
    const a=outline[i],b=outline[i+1],c=inner[i+1],d=inner[i];
    for(const side of [-1,1]) {
      // The inside and outside contours meet at the pointed tips.
      const section=i===0?[a,b,c]:i===19?[a,b,d]:[a,b,c,d];
      const points=section.map(q=>face(q,.17*side));
      if(side<0)points.reverse();
      if(points.length===3)g.tri(...points,'#eee4cf',5);
      else g.quad(...points,'#eee4cf',5);
    }
    g.quad(face(a,-.17),face(b,-.17),face(b,.17),face(a,.17),'#b47753');
    g.quad(face(d,.17),face(c,.17),face(c,-.17),face(d,-.17),'#d3a276');
  }
  g.box(x-.10,floor+.13,z,1.84,.25,.58,'#b57350');
  const colors=['#3f9aa9','#997caf','#c97748','#5d9ba7','#bd7259','#b8894e'];
  [...'개미산전망대'].forEach((ch,i)=>{
    const cx=-2.1+i*.68;
    g.box(cx,floor+.31,z,.62,.62,.36,colors[i]);
    g.sign([cx-.30,floor+.03,z+.19],[cx+.30,floor+.03,z+.19],
      [cx+.30,floor+.59,z+.19],[cx-.30,floor+.59,z+.19],ch,colors[i],'#f5e9d6');
  });
  for(let i=0;i<4;i++) {
    const cx=-5.72+i*2.22,cz=z+.49,color=['#a0bb77','#5fabb8','#ad96be','#83b2a0'][i];
    const loops=[[.02,.18],[.14,.25],[.34,.24],[.43,.16]];
    for(let k=0;k<8;k++){
      const a=k*TAU/8,b=(k+1)*TAU/8;
      const p=(ring,angle)=>[cx+ring[1]*Math.sin(angle),floor+ring[0],cz+ring[1]*Math.cos(angle)];
      for(let j=1;j<loops.length;j++)g.quad(p(loops[j-1],a),p(loops[j-1],b),p(loops[j],b),p(loops[j],a),color,5);
      g.tri([cx,floor+.48,cz],p(loops[3],a),p(loops[3],b),color,5);
    }
    for(const side of [-1,1])column(g,[cx+side*.085,floor+.40,cz],[cx+side*.13,floor+.72,cz-.04],.061,.027,color,6);
  }
}

// The downhill side of the concrete foundation extends beyond the mapped building.
const lookoutZOffset=-.52,footingBottom=-5.80,footingTop=.21;
const lookoutPlatform=[[-12.6,-3.6],[-11.9,-5.7],[-8.6,-8.2],[-7.9,-15.5],[-6.2,-17.9],
  [-3.1,-19.3],[10.8,-13.2],[12.4,-11.4],[13.4,-8.2],[12.0,7.6],[10.3,10.9],
  [3.2,17.5],[.7,17.35],[-7.1,14.2],[-9.4,12.6],[-9.7,8.8],[-12.1,.5]].reverse();

export function lookoutFooting({x,y,z}) {
  return {ring:lookoutPlatform.flatMap(([u,v])=>[x+u,z+lookoutZOffset+v]),
    y:y+footingBottom,height:footingTop-footingBottom};
}

// Rounded, staggered glass pavilions stand over the hilltop on distinctive V legs.
function gaemisan(g) {
  const ivory='#e8ece7',edge='#c6cfca',deck='#927668',soffit='#c5ccc4';
  const glazed=['#418b7b','#398276','#539387','#318174','#4e9282','#6a9f92'];
  // The site narrows on the northern tip and turns in two directions towards the river.
  const ground=roundedRect(.85,9.44,17.4,15.8,3.7,.56);
  const terrace=roundedRect(.85,9.44,18.35,16.65,4.05,.56);
  const upper=[
    {x:.06,z:-.2,w:20.45,d:16.7,r:4.0,ang:-.42,low:7.30,high:12.67},
    {x:1.87,z:-8.20,w:20.60,d:16.10,r:4.0,ang:.42,low:7.98,high:13.25},
  ].map(v=>({...v,glass:roundedRect(v.x,v.z,v.w-.9,v.d-.9,v.r-.35,v.ang),
    edge:roundedRect(v.x,v.z,v.w,v.d,v.r,v.ang)}));
  slab(g,lookoutPlatform,footingBottom,footingTop,'#a3a79c','#cfcec3');
  slab(g,ground,-.25,.27,'#a8aca1','#cccec2');
  curtain(g,ground,.24,3.63,['#609999','#78abaa','#659b99','#77a6a2']);
  slab(g,terrace,3.62,4.11,ivory,deck,soffit);
  rail(g,roundedRect(.85,9.44,18.0,16.25,3.9,.56,3,2.3),4.12,.87,'#a9afac',upper[0].glass);
  const shaft=roundedRect(.7,.0,5.95,6.7,.61,-.09,3,3.8);
  slab(g,shaft,-5.5,13.77,'#d8dcd6','#c8ccc6');
  for(const [fx,fz,x1,z1,x2,z2] of [
    [-5.5,-12.9,-7.8,-15.1,-4.1,-8.3],[7.1,-9.6,10.9,-12.0,6.1,-5.5],
    [-8.2,-2.9,-10.7,-4.4,-6.5,1.1],[5.3,4.9,7.8,3.3,3.9,7.1],
  ]) {
    g.box(fx,-1.45,fz,1.55,3.1,1.55,'#bcbeb0');
    column(g,[fx-.21,.06,fz],[x1,7.99,z1],.33,.36,ivory,10);
    column(g,[fx+.25,.06,fz],[x2,7.99,z2],.32,.36,ivory,10);
  }
  for(let j=0;j<upper.length;j++) {
    const v=upper[j],other=upper[1-j].glass;
    slab(g,v.edge,v.low-.38,v.low+.16,ivory,'#aec1b9',soffit);
    curtain(g,v.glass,v.low+.15,v.high-.38,glazed,other);
    slab(g,v.edge,v.high-.42,v.high+.12,ivory,deck,'#ced8cf');
    const perimeter=roundedRect(v.x,v.z,v.w-.40,v.d-.40,v.r-.13,v.ang,3,2.1);
    rail(g,perimeter,v.high+.12,1.01,'#7d8681',other);
    // Continuous white trim runs along the eave, with warm light underneath at night.
    walls(g,v.edge,v.low-.35,v.low-.29,'#dfceb6',5);
  }
  const lift=roundedRect(.7,-1.1,6.39,5.54,.73,-.09,4,1.2);
  walls(g,lift,12.80,17.85,'#e1e6df');
  roof(g,lift,17.85,'#cdd3ce');
  for(let i=0;i<lift.length;i+=2)g.beam(at(lift[i],13.48),at(lift[i],17.80),.022,'#b4bcb5');
  // A short flight, tables and pale railings mark the roof as a usable viewing deck.
  for(let i=0;i<4;i++)g.box(-3.5,12.62+i*.11,1.55-i*.29,2.1,.27,.45,'#a99d8e');
  table(g,-4.65,13.37,-10.6);
  table(g,6.2,13.37,-11.0);
  rooftopPhotoZone(g);
  table(g,3.7,4.12,13.4);
  const frontage=(along,h,offset)=>[.85+along*Math.cos(.56)-offset*Math.sin(.56),
    h,9.44+along*Math.sin(.56)+offset*Math.cos(.56)];
  // Two glass sliding doors beneath the nameplate, on the parking approach.
  for(const side of [-1,1]){
    const left=side<0?-1.51:.045,right=side<0?-.045:1.51;
    g.quad(frontage(left,.28,7.96),frontage(right,.28,7.96),frontage(right,2.51,7.96),
      frontage(left,2.51,7.96),'#426b70',2);
    g.beam(frontage(side*.17,1.01,8.0),frontage(side*.17,1.54,8.0),.028,'#b8c4bc',6);
  }
  g.sign(frontage(-2.41,2.62,7.99),frontage(2.41,2.62,7.99),
    frontage(2.41,3.41,7.99),frontage(-2.41,3.41,7.99),'개미산전망대','#4c655f','#f1eee1');
}

const roofTint=['#dddeda','#e6e6e0','#e0e2df','#e5e5e0'];
const limestone=['#c3ac87','#cfb893','#bfa783','#ceba99','#c6b490'];
const hallGlass=['#54818c','#65959c','#577e8b','#739b9a','#527d89','#6b9295'];

function hanium(g) {
  const stone='#c3b7a0',white='#e1e2dc';
  const north=-49.8,south=19.6,left=-43.8,right=43.8,zb=(north+south)/2;
  // A common podium ties the arena to the sunken cultural hall and the southern solar gallery.
  g.box(0,-3.15,.4,96.1,7.5,109.3,'#a69d8e');
  g.box(0,.62,.3,96.3,.31,109.3,'#c9beb0');
  g.box(0,3.03,zb,85.6,4.6,south-north-1,'#8b958e');
  // Four elevated façades. The upper skin steps outwards over the glass concourse.
  const faces=[
    [[left,south],[right,south]],[[right,south],[right,north]],
    [[right,north],[left,north]],[[left,north],[left,south]],
  ];
  for(let f=0;f<faces.length;f++) {
    const [a,b]=faces[f],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    const orient=(u,y,out=0)=>[mix(a[0],b[0],u)-out*dz/length,y,mix(a[1],b[1],u)+out*dx/length];
    const stripe=(bottom,top,o0,o1,color,mat=0)=>g.quad(orient(0,bottom,o0),orient(1,bottom,o0),
      orient(1,top,o1),orient(0,top,o1),color,mat);
    const bays=Math.round(length/2.7);
    stripe(.7,5.15,-.80,-.80,'#718382');
    stripe(5.14,5.64,-.25,.16,white);
    stripe(5.64,10.22,.16,.35,'#6d807d');
    stripe(10.22,10.58,.35,.81,white);
    stripe(10.58,17.22,.81,1.78,stone);
    stripe(17.22,17.54,1.78,1.86,'#d1c4a9');
    stripe(17.54,19.00,1.86,2.20,'#677b79');
    for(let i=0;i<bays;i++) {
      const u=(i+.022)/bays,v=(i+.978)/bays, tint=hallGlass[(i+f*3)%hallGlass.length];
      const panel=(lo,hi,offset0,offset1,color,mat=0)=>g.quad(orient(u,lo,offset0),orient(v,lo,offset0),
        orient(v,hi,offset1),orient(u,hi,offset1),color,mat);
      panel(1.00,3.69,-.77,-.77,tint,2);panel(3.82,5.02,-.77,-.77,tint,2);
      panel(5.83,8.38,.19,.33,tint,2);panel(8.52,10.13,.33,.39,tint,2);
      if(f===1 || f===3) {
        panel(11.15,16.95,.98,1.82,hallGlass[(i+2)%6],1);
        const post=orient(u,14.15,2.05);
        g.box(post[0],post[1],post[2],.44,6.35,.44,'#e1ded2');
      } else {
        for(let row=0;row<3;row++) {
          const bottom=10.65+row*2.16, top=bottom+2.10;
          const slope=h=>.86+(h-10.58)*.15;
          panel(bottom,top,slope(bottom),slope(top),limestone[(i*7+row+f)%limestone.length]);
        }
      }
      panel(17.68,18.88,1.95,2.25,tint,2);
      if(i%3===1 && (f===0||f===2)) {
        g.beam(orient(u,10.63,1.05),orient(u,17.25,2.06),.062,'#aa9c81',6);
      }
      if(i%2===0)g.beam(orient(u,.80,.14),orient(u,5.58,.14),.15,'#d2c8b3');
    }
  }
  // A shallow barrel vault with standing seams inside a wide, bright perimeter fascia.
  const w=94.0,d=76.0,zc=-15.1,step=d/20;
  const arch=z=>19.95+2.68*(1-Math.pow((z-zc)/(d/2),2));
  g.box(0,19.57,zc,w,.83,d,'#dadbd5');
  for(let j=0;j<20;j++){
    const z0=zc-d/2+j*step,z1=z0+step,h0=arch(z0),h1=arch(z1);
    g.quad([-w/2,h0,z0],[-w/2,h1,z1],[w/2,h1,z1],[w/2,h0,z0],roofTint[Math.floor(j/5)]);
    if(h0>19.96||h1>19.96)for(const side of [-1,1]) {
      const x=side*w/2;
      const a=[x,19.88,z0],b=[x,19.88,z1],c=[x,h1,z1],e=[x,h0,z0];
      g.quad(...(side===1?[b,a,e,c]:[a,b,c,e]),'#dadcd6');
    }
    for(let i=-6;i<=6;i++) {
      const x=i*6.79;
      g.quad([x-.043,h0+.045,z0],[x-.043,h1+.045,z1],[x+.043,h1+.045,z1],[x+.043,h0+.045,z0],'#bec4c0',6);
    }
    if(j%3===0)g.beam([-45.7,h0+.055,z0],[45.7,h0+.055,z0],.045,'#ecede7');
  }
  for(const side of [-1,1]){
    g.box(side*46.92,19.96,zc,.27,.29,d,'#ecece7');
    g.box(0,19.94,zc+side*(d/2-.12),w,.32,.30,'#ecece7');
  }

  // Lower glass gallery. Resting on its oblique roof are three banks of photovoltaic panels.
  const xMin=-44.0,xMax=44.0,zNorth=35.7,zSouth=52.2;
  const slope=z=>9.32-(z-zNorth)*.237;
  g.box(0,3.16,44.0,88.0,4.85,16.6,'#5d777b');
  g.quad([xMin,slope(zSouth),zSouth],[xMax,slope(zSouth),zSouth],
    [xMax,slope(zNorth),zNorth],[xMin,slope(zNorth),zNorth],'#a2a9aa',6);
  for(const x of [xMin,xMax]) {
    const pts=[[x,5.40,zSouth],[x,5.40,zNorth],[x,slope(zNorth),zNorth],[x,slope(zSouth),zSouth]];
    g.quad(...(x>0?pts:pts.reverse()),'#bac1bd');
  }
  g.quad([xMax,5.44,zNorth],[xMin,5.44,zNorth],[xMin,slope(zNorth),zNorth],
    [xMax,slope(zNorth),zNorth],'#aeb5b0');
  for(let j=0;j<29;j++){
    const x=-43.94+j*3.04;
    g.quad([x,.92,zSouth+.14],[x+2.94,.92,zSouth+.14],[x+2.94,5.35,zSouth+.14],
      [x,5.35,zSouth+.14],hallGlass[j%6],2);
  }
  const pv=['#273d5a','#304767','#2f435e','#354b68'];
  for(let row=0;row<6;row++)for(let j=0;j<36;j++) {
    if(j===11||j===23||(j>28&&row<3))continue;
    const x=-43.1+j*2.41, z=zNorth+.44+row*2.59;
    const on=(x,z,extra=0)=>[x,slope(z)+.09+extra,z];
    g.quad(on(x,z),on(x,z+2.48),on(x+2.34,z+2.48),on(x+2.34,z),pv[(j+row*3)%4],1);
    // Thin cell divisions break up the blue array when viewed from the hill.
    for(const t of [.33,.66]) {
      const zz=z+t*2.48;
      g.quad(on(x,zz,.018),on(x,zz+.035,.018),on(x+2.34,zz+.035,.018),
        on(x+2.34,zz,.018),'#566a7f');
    }
  }
  for(const x of [-32,33]) {
    g.box(x,8.65,37.2,5.3,2.3,3.0,'#bac2bf');
    g.box(x,9.91,37.2,5.7,.25,3.37,white);
  }

  // The open passage between the two volumes, and the covered east entrance.
  for(let j=-3;j<=3;j++) {
    g.box(j*12.2,2.18,31.0,.56,4.1,.56,'#c6ba9e');
    g.box(j*12.2,2.18,25.2,.56,4.1,.56,'#c6ba9e');
  }
  g.box(0,4.47,29.4,88.0,.52,5.0,'#b8aa94');
  for(let i=0;i<12;i++) {
    const z=-45+i*6.56;
    g.box(46.25,2.49,z,.53,4.5,.53,'#cbbd9f');
    g.box(46.22,4.84,z,.86,.22,.86,'#9e9484');
  }
  g.box(46.18,5.20,-9.0,4.72,.56,77.4,'#ded6c5');
  for(let i=0;i<4;i++)g.box(47.6+i*.40,.76-i*.13,-8.6,.51,.28,20.2,'#bcb3a2');
  for(const x of [-30,-22,-14,-6,6,14,22,30]) {
    g.box(x,1.8,-50.15,2.3,2.6,.15,'#314c53',2);
    g.box(x,1.85,-50.27,.075,2.65,.09,'#949c96',6);
  }
  g.box(0,5.25,-51.25,35.1,.61,5.0,'#d9d7cb');
  g.box(0,5.03,-53.62,35.1,.17,.26,'#ada78f',6);
  for(const x of [-15.8,15.8])g.box(x,2.63,-52.66,.48,4.77,.48,'#a4aaa2',6);
  g.sign([13.5,5.75,-50.47],[-13.5,5.75,-50.47],[-13.5,8.77,-50.47],
    [13.5,8.77,-50.47],'하니움문화스포츠센터','#355058','#f2ece0');
  g.sign([44.63,6.16,5],[44.63,6.16,-11],[44.63,8.30,-11],[44.63,8.30,5],
    '하니움 체육관','#42616a','#ece9dc');
}

/** Center is the mapped footprint's bounding-box centre with ground height in y. */
export function buildLandmark(mesh,sign,name,x,y,z) {
  if(name==='개미산전망대'){gaemisan(drawing(mesh,sign,x,y,z+lookoutZOffset));return true;}
  if(name==='하니움문화스포츠센터'){hanium(drawing(mesh,sign,x,y,z,.013));return true;}
  return false;
}
