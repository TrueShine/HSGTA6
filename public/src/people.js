// Dimensions are metres. A person's local forward direction is -Z.
const TAU = Math.PI * 2;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const mix = (a, b, t) => a + (b - a) * t;
const add = (a, b) => a.map((n, i) => n + b[i]);
const sub = (a, b) => a.map((n, i) => n - b[i]);
const mul = (a, s) => a.map(n => n * s);
const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const normalize = a => mul(a, 1 / (Math.hypot(...a) || 1));
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const power = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
const palettes = [
  // jacket, sleeves, trim, trousers, shoes, accent, skin, hair
  ['#253f50','#ead9b7','#1a2c38','#42505c','#e5dfcc','#ec7c37','#c89375','#28242a'],
  ['#588887','#87aaa1','#364e56','#384753','#ece6d5','#e3be67','#d0a384','#26252a'],
  ['#b45e48','#ac5b49','#78423d','#485466','#dfcead','#f4c59c','#d4a487','#45302e'],
  ['#72795b','#777c5e','#454e44','#4d4f48','#755b48','#c7b683','#b98365','#3a302b'],
  ['#8daab8','#a0bac1','#556d7a','#53576c','#eee7cf','#eee1be','#c99677','#352a2b'],
  ['#c7a44a','#50585a','#665938','#4b5960','#655344','#e3c67a','#bc8b70','#45403c'],
  ['#948798','#ada1ae','#645969','#494856','#d9d9d7','#e4d6db','#c59986','#302a30'],
];

const wardrobe=[
  ['바시티 재킷',...palettes[0].slice(0,6)],
  ['코랄 반소매 티','#d86654','#e78266','#b94b45','#eee0c0','#e5dfcc','#fff0cd'],
  ['그레이 후드티','#adb4ad','#c1c6be','#727d77','#3c454b','#e5dfcc','#dfdbc4'],
  ['올리브 필드 재킷','#737952','#828866','#515b40','#574840','#e5dfcc','#bbad78'],
  ['연청 데님 재킷','#7396af','#89acc1','#425f77','#d9c7a5','#e5dfcc','#dfc49a'],
  ['네이비 트랙수트','#293d67','#344c79','#1f2d50','#293951','#e5dfcc','#bdf5db'],
];
const outfitPalettes=wardrobe.map(v=>[...v.slice(1),...palettes[0].slice(6)]);
export const outfits=wardrobe.map(([name,body,sleeve,,trousers])=>({name,colors:[body,sleeve,trousers]}));
const worn=outfit=>Number.isInteger(outfit)&&outfitPalettes[outfit]||outfitPalettes[0];
export function ridingClothes(outfit){
  const [body,sleeve,trim,pants,,accent,skin]=worn(outfit);
  return {body,sleeve,trim,pants,accent,forearm:outfit===1?skin:sleeve};
}

// y, horizontal radius, front/back radius, centre z
const jacketRings = [
  [.072,.154,.103,.010], [.101,.163,.108,.009], [.135,.178,.118,.007],
  [.278,.195,.128,.002], [.410,.217,.132,-.002], [.477,.224,.116,.000],
  [.513,.178,.099,.002], [.537,.083,.076,.000],
];
const faceRings = [
  [0,.034,.047,-.016], [.015,.050,.065,-.012], [.056,.073,.082,-.008],
  [.105,.081,.090,.000], [.153,.082,.092,.006], [.197,.074,.085,.009],
  [.221,.047,.056,.013],
];

// Cross sections start at the back. Connect them in outward-facing winding order.
function rings(mesh, transform, levels, sides, colors, exponent=.86, closeTop=false, closeBottom=false) {
  const loops = levels.map(([y,rx,rz,z=0]) => Array.from({length:sides}, (_,i) => {
    const t = i * TAU / sides;
    return transform([rx*power(Math.sin(t),exponent), y, z+rz*power(Math.cos(t),exponent)]);
  }));
  for (let j=1; j<loops.length; j++) {
    const color = typeof colors === 'string' ? colors : colors[j-1];
    for (let i=0; i<sides; i++) {
      const k=(i+1)%sides;
      mesh.quad(loops[j-1][i],loops[j-1][k],loops[j][k],loops[j][i],color);
    }
  }
  /** @type {[boolean, number, number][]} */
  const caps=[[closeBottom,0,-1],[closeTop,loops.length-1,1]];
  for (const [enabled,index,sign] of caps) {
    if (!enabled) continue;
    const [y,,,z=0]=levels[index], center=transform([0,y,z]);
    const color=typeof colors === 'string' ? colors : colors[Math.max(0,index-1)];
    for (let i=0;i<sides;i++) {
      const k=(i+1)%sides;
      mesh.tri(center,loops[index][sign===1?i:k],loops[index][sign===1?k:i],color);
    }
  }
  return loops;
}

// Construct a limb with its local y-axis running from the lower joint to the upper.
function frame(lower,upper) {
  const axis=normalize(sub(upper,lower)), right=normalize(cross(axis,[0,0,1]));
  const back=cross(right,axis), length=Math.hypot(...sub(upper,lower));
  return {length, map: ([x,y,z]) => add(lower,add(mul(right,x),add(mul(axis,y),mul(back,z))))};
}

function loftLimb(mesh,lower,upper,profile,sides,colors,closeTop=false) {
  const f=frame(lower,upper);
  rings(mesh,f.map,profile.map(([t,x,z])=>[t*f.length,x,z]),sides,colors,.86,closeTop);
  return f;
}

function panel(mesh,map,points,color,normal=1,material=0) {
  let twiceArea=0;
  for (let i=0;i<points.length;i++) {
    const a=points[i], b=points[(i+1)%points.length];
    twiceArea+=a[0]*b[1]-b[0]*a[1];
  }
  const verts=points.map(([x,y])=>map(x,y));
  if (twiceArea*normal<0) verts.reverse();
  for (let i=1;i<verts.length-1;i++) mesh.tri(verts[0],verts[i],verts[i+1],color,material);
}

function disc(mesh,map,x,y,rx,ry,side,color,count=14) {
  for(let i=0;i<count;i++) {
    const a=side*TAU*i/count,b=side*TAU*(i+1)/count;
    mesh.tri(map(x,y),map(x+rx*Math.cos(a),y+ry*Math.sin(a)),
      map(x+rx*Math.cos(b),y+ry*Math.sin(b)),color);
  }
}

function ribbon(mesh,map,a,b,width,color,side=1,material=0) {
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  const u=-dy/len*width*.5,v=dx/len*width*.5;
  panel(mesh,map,[[a[0]+u,a[1]+v],[a[0]-u,a[1]-v],[b[0]-u,b[1]-v],[b[0]+u,b[1]+v]],color,side,material);
}

function skinSurface(levels,x,y,exponent=.86) {
  let k=1;
  while (k<levels.length-1 && levels[k][0]<y) k++;
  const a=levels[k-1],b=levels[k],t=clamp((y-a[0])/(b[0]-a[0]),0,1);
  const rx=mix(a[1],b[1],t), rz=mix(a[2],b[2],t);
  const z=mix(a[3]||0,b[3]||0,t);
  // A slightly raised analytic surface follows the polygonal body shell.
  return [z,rz * Math.pow(Math.max(0,1-Math.pow(Math.abs(x)/rx,2/exponent)),exponent/2)];
}

function jacketDetails(mesh,body,sides,p,variant) {
  const hero=variant===0, trim=p[2],accent=p[5];
  const shell=(direction,offset) => (x,y) => {
    const [z,depth]=skinSurface(jacketRings,x,y,.76);
    return body([x,y,z+direction*(depth+offset)]);
  };
  const front=shell(-1,.0025), back=shell(1,.0045);
  const style=outfitPalettes.indexOf(p);
  if(style>0){
    // Stitch several short sections so a long seam follows the curved cloth.
    const seam=(map,a,b,width,color,sign)=>{
      const at=t=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
      for(let i=0;i<7;i++)ribbon(mesh,map,at(i/7),at((i+1)/7),width,color,sign);
    };
    if(style===1){
      // A crew neck, contrast shoulder tape and a stitched chest pocket.
      rings(mesh,body,[[.492,.094,.077],[.512,.088,.071],[.521,.079,.064]],sides,p[2],.8);
      for(const s of [-1,1])seam(back,[s*.064,.486],[s*.173,.462],.012,p[5],1);
      panel(mesh,front,[[.047,.390],[.116,.390],[.116,.325],[.081,.308],[.047,.325]],p[1],-1);
      ribbon(mesh,front,[.048,.385],[.115,.385],.006,p[5],-1);
    }else if(style===2){
      const hood=([x,y,z])=>body([x,y,z+.079]);
      rings(mesh,hood,[[.348,.040,.037],[.400,.108,.076],[.482,.120,.086],[.552,.099,.069]],
        10,[p[2],p[0],p[1]],.8,true,true);
      panel(mesh,front,[[-.125,.152],[.125,.152],[.123,.175],[.076,.235],[-.076,.235],[-.125,.175]],p[1],-1);
      for(const s of [-1,1])seam(front,[s*.045,.503],[s*.055,.405],.007,p[5],-1);
    }else if(style===5){
      for(const s of [-1,1]){
        for(const y of [.384,.415]){
          seam(front,[0,y-.055],[s*.183,y],.014,p[5],-1);
          seam(back,[0,y-.055],[s*.183,y],.014,p[5],1);
        }
      }
      seam(front,[0,.121],[0,.494],.009,p[2],-1);
      rings(mesh,body,[[.484,.107,.083],[.529,.081,.068],[.554,.067,.059]],sides,p[0],.86);
    }else{
      // Field pockets have boxed flaps. The denim yoke follows the shoulder curve.
      for(const s of [-1,1]){
        panel(mesh,front,[[s*.018,.490],[s*.087,.493],[s*.089,.448],[s*.050,.416]],p[1],-1);
        const heights=style===3?[.393,.258]:[.383];
        for(const y of heights){
          panel(mesh,front,[[s*.049,y],[s*.144,y],[s*.141,y-.069],[s*.090,y-.079],[s*.049,y-.068]],p[1],-1);
          panel(mesh,shell(-1,.008),[[s*.046,y+.004],[s*.147,y+.004],[s*.143,y-.022],[s*.093,y-.028],[s*.049,y-.021]],p[2],-1);
          disc(mesh,shell(-1,.012),s*.096,y-.013,.0048,.0048,-1,p[5],6);
        }
        seam(back,[0,.403],[s*.178,.447],style===4?.013:.007,p[5],1);
      }
      seam(front,[0,.113],[0,.500],.009,p[2],-1);
      for(let i=0;i<5;i++)disc(mesh,shell(-1,.012),0,.158+i*.074,.005,.005,-1,p[5],6);
    }
    return;
  }
  const zipper=hero?'#a7a99e':trim;
  for (let i=1;i<jacketRings.length-1;i++) {
    ribbon(mesh,front,[0,jacketRings[i-1][0]],[0,jacketRings[i][0]],hero?.009:.006,zipper,-1);
  }
  for (const sign of [-1,1]) {
    ribbon(mesh,front,[sign*.122,.173],[sign*.151,.239],hero?.013:.009,trim,-1);
  }
  if (!hero) {
    ribbon(mesh,front,[.071,.387],[.119,.387],.012,accent,-1);
    if(variant===1 || variant===6) {
      // A folded hood sits over the yoke and changes the back silhouette.
      const hood=([x,y,z])=>body([x,y,z+.072]);
      rings(mesh,hood,[[.394,.040,.043],[.449,.100,.078],[.515,.096,.066]],
        6,p[1],.78,true,true);
    }
    if(variant===2 || variant===4) {
      const bagColor=variant===2?'#715244':'#485662';
      for(const [u,v] of [[[.126,.485],[.062,.391]],[[.062,.391],[-.029,.280]],[[-.029,.280],[-.118,.153]]])
        ribbon(mesh,front,u,v,.015,bagColor,-1);
      const bag=([x,y,z])=>body([x-.092,y,z-.093]);
      rings(mesh,bag,[[.117,.063,.029],[.136,.077,.039],[.216,.075,.037],[.228,.062,.028]],6,bagColor,.60,true,true);
    }
    if(variant===3 || variant===5) {
      for(const sign of [-1,1]) {
        ribbon(mesh,front,[sign*.043,.282],[sign*.140,.282],.013,accent,-1);
        if(variant===5) {
          ribbon(mesh,front,[sign*.112,.308],[sign*.114,.462],.023,'#cec9a7',-1);
          ribbon(mesh,back,[sign*.112,.294],[sign*.112,.455],.025,'#cec9a7');
        }
      }
    }
    return;
  }
  // Split yoke across the back, following the actual shoulder curvature.
  for (const sign of [-1,1]) {
    panel(mesh,back,[[0,.455],[sign*.104,.460],[sign*.177,.487],[sign*.110,.498],[0,.473]],
      '#a9b9b2',1);
    ribbon(mesh,back,[sign*.10,.455],[sign*.173,.480],.006,accent);
    panel(mesh,front,[[sign*.084,.479],[sign*.178,.450],[sign*.187,.466],[sign*.118,.489]],
      '#9eadab',-1);
    ribbon(mesh,front,[sign*.136,.179],[sign*.155,.219],.0034,'#d9bf91',-1);
  }
  // Embroidered sunset and two ridges, drawn as a design in its own right.
  const print=shell(1,.009), ink=shell(1,.013);
  disc(mesh,print,0,.356,.055,.052,1,accent,20);
  panel(mesh,ink,[[-.113,.293],[-.074,.333],[-.058,.319],[-.030,.353],[.008,.307],[-.001,.298]],'#e9d9b7');
  panel(mesh,ink,[[-.012,.292],[.038,.344],[.058,.323],[.070,.331],[.111,.292]],'#d5c09a');
  panel(mesh,ink,[[-.075,.281],[-.039,.297],[.051,.296],[.090,.281]],'#dcd4b6');
  ribbon(mesh,back,[-.042,.264],[.039,.264],.0045,accent);
  for (let i=0;i<3;i++) {
    const x=.069+i*.016;
    panel(mesh,front,[[x,.393],[x+.009,.393],[x+.020,.416],[x+.011,.416]],
      i===0?accent:'#e6dbbd',-1);
  }
  // A contrasting zipper pull, raised enough to read in a three-quarter view.
  panel(mesh,shell(-1,.010),[[-.003,.402],[.008,.402],[.006,.380],[-.002,.378]],'#cdad76',-1,6);
  rings(mesh,body,[[.086,.158,.105,.010],[.091,.160,.106,.010]],sides,'#bd784a',.76);
  rings(mesh,body,[[.526,.095,.077],[.532,.090,.073]],sides,'#c3ae8a',.81);
}

function head(mesh,transform,p,variant,hero) {
  const skin=p[6],hair=p[7],sides=hero?12:8;
  rings(mesh,transform,faceRings,sides,skin,.82,!hero,true);
  const face=(x,y,depth=.002) => {
    const [z,d]=skinSurface(faceRings,x,y,.82);
    return transform([x,y,z-d-depth]);
  };
  // Ears sit behind the cheekbone; the cartilage stays visible below the hairline.
  for (const side of [-1,1]) {
    const earMap=([x,y,z])=>transform([side*.079+x,.091+y,.012+z]);
    rings(mesh,earMap,[[-.023,.006,.011],[-.007,.012,.017],[.015,.011,.017],[.021,.005,.012]],
      hero?6:4,skin,.96,true,true);
  }
  // Asymmetric cropped hair, with a low hairline at the nape and a side-swept fringe.
  const bob=variant===2||variant===6, cap=variant===3;
  const hairCount=hero?14:8;
  const rim=[],temple=[],crown=[],part=[];
  for(let i=0;i<hairCount;i++) {
    const t=TAU*i/hairCount, x=Math.sin(t), z=Math.cos(t), front=Math.max(0,-z);
    const bangs=(.5+.5*Math.sin(3*t+.2))*.012*front;
    const hairline=bob
      ? .015+.158*(1-Math.pow(1-front,3))-.005*Math.abs(x)-.4*bangs
      : .082+.097*front-.020*Math.abs(x)-bangs;
    rim.push(transform([.086*power(x,.82),hairline,.005+.096*power(z,.82)]));
    temple.push(transform([.089*power(x,.82),.162+.015*front,.007+.100*power(z,.82)]));
    crown.push(transform([-.006+.077*x,.207+.008*x,.010+.089*z]));
    part.push(transform([-.014+.053*x,.233+.007*x+.002*z,.016+.054*z]));
  }
  const peak=transform([-.019,.242,.014]);
  for(let i=0;i<hairCount;i++) {
    const j=(i+1)%hairCount;
    mesh.quad(rim[i],rim[j],temple[j],temple[i],hair);
    mesh.quad(temple[i],temple[j],crown[j],crown[i],hair);
    mesh.quad(crown[i],crown[j],part[j],part[i],hero&&i%5===2?'#393036':hair);
    mesh.tri(peak,part[i],part[j],hair);
  }
  if(hero) {
    const fringe=(x,y)=>face(x,y,.008);
    panel(mesh,fringe,[[-.069,.173],[-.023,.193],[.055,.177],[.036,.161],[-.021,.172]],'#332c31',-1);
    panel(mesh,fringe,[[-.061,.184],[-.018,.184],[.016,.176],[-.027,.173],[-.054,.150]],hair,-1);
  }
  const eye=(x,y)=>face(x,y,.006);
  if (hero) {
    for (const s of [-1,1]) {
      const lens=(scale,color,offset) => {
        const outline=[[.006,.132],[.019,.142],[.061,.139],[.073,.130],[.068,.111],[.055,.104],[.022,.107],[.012,.114]];
        panel(mesh,(x,y)=>face(x,y,offset),outline.map(([x,y])=>[s*(.039+(x-.039)*scale),.123+(y-.123)*scale]),color,-1,2);
      };
      lens(1,'#ada995',.008);
      lens(.83,'#283840',.012);
      ribbon(mesh,(x,y)=>face(x,y,.015),[s*.033,.134],[s*.051,.131],.002,'#829296',-1);
      // The temple curves backwards from the glasses into the cropped hair.
      const a=transform([s*.069,.135,-.065]),b=transform([s*.086,.128,.021]);
      mesh.quad(a,b,add(b,[0,-.007,0]),add(a,[0,-.006,0]),'#a89777',6);
    }
    ribbon(mesh,(x,y)=>face(x,y,.013),[-.012,.127],[.013,.127],.005,'#a89e87',-1,6);
    for (const s of [-1,1]) {
      ribbon(mesh,(x,y)=>face(x,y,.012),[s*.025,.148],[s*.056,.149],.0057,hair,-1);
    }
  } else {
    for (const s of [-1,1]) {
      panel(mesh,eye,[[s*.019,.125],[s*.027,.131],[s*.046,.131],[s*.056,.127],[s*.041,.123],[s*.027,.123]],'#ddc5af',-1);
      panel(mesh,(x,y)=>face(x,y,.008),[[s*.031,.123],[s*.040,.123],[s*.043,.130],[s*.032,.131]],hair,-1);
      ribbon(mesh,eye,[s*.019,.131],[s*.053,.132],.0028,hair,-1);
      ribbon(mesh,eye,[s*.021,.142],[s*.054,.144],.0044,hair,-1);
    }
  }
  const tip=face(0,.095,.019), top=face(0,.130,.002), left=face(-.013,.089,.001), right=face(.013,.089,.001);
  mesh.tri(tip,left,top,skin);mesh.tri(tip,top,right,skin);mesh.tri(tip,right,left,'#a77460');
  ribbon(mesh,eye,[-.020,.059],[.019,.059],hero?.0038:.003,'#925f56',-1);
  if (cap) {
    rings(mesh,transform,[[.144,.089,.098,.007],[.192,.090,.102,.006],[.223,.065,.069,.007]],
      8,p[2],.84,true);
    panel(mesh,(x,z)=>transform([x,.168-.021*Math.abs(x),z]),
      [[-.076,-.065],[-.065,-.127],[-.040,-.153],[.041,-.153],[.066,-.126],[.077,-.065]],p[0],-1);
  }
  if (variant===6) {
    rings(mesh,q=>transform([q[0],q[1],q[2]+.096]),[[.055,.023,.026],[.082,.034,.029],[.141,.031,.022]],
      6,hair,.9,false,true);
  }
}

function legPose(phase,stride,side,airborne) {
  const u=((phase/TAU+(side>0?0:.5))%1+1)%1;
  const stance=.63-.15*stride;
  const swinging=u>=stance;
  const t=swinging?(u-stance)/(1-stance):u/stance;
  const span=.373*stride, ease=t-Math.sin(TAU*t)/TAU;
  const travel=swinging?mix(span,-span,ease):mix(-span,span,t);
  let lift=swinging?Math.pow(Math.max(0,Math.sin(Math.PI*t)),1.35)*(.044+.220*stride)*stride:0;
  let pitch=stride*(swinging?mix(-.56,.25,t):.25*Math.pow(1-t,3)-.56*Math.pow(t,4));
  let z=travel+.012;
  if(airborne) { lift=side>0?.28:.17;z=side>0?-.100:.212;pitch=side>0?.04:-.33; }
  const sin=Math.sin(pitch), cos=Math.cos(pitch);
  // Keep the supporting toe or heel tangent to the ground as the shoe rolls.
  const ankleY=lift+.092*cos+Math.max(.090*sin,-.192*sin);
  const ankle=[side*(.095+.011*stride),ankleY,z];
  const yaw=-side*.083, cy=Math.cos(yaw),sy=Math.sin(yaw);
  const foot=([x,y,z])=>{
    const pz=y*sin+z*cos;
    return add(ankle,[x*cy+pz*sy,y*cos-z*sin,-x*sy+pz*cy]);
  };
  return {ankle,foot};
}

function kneeAt(hip,ankle,forward=[0,0,-1]) {
  const vector=sub(ankle,hip), dist=Math.hypot(...vector), dir=normalize(vector);
  const bend=normalize(sub(forward,mul(dir,dot(forward,dir))));
  const thigh=.431, shin=.417, along=clamp((thigh*thigh-shin*shin+dist*dist)/(2*dist),0,dist);
  return add(hip,add(mul(dir,along),mul(bend,Math.sqrt(Math.max(0,thigh*thigh-along*along)))));
}

function sneaker(mesh,foot,p,hero,side) {
  const sides=hero?10:6, shoe=p[4],sole=hero?'#bbab8e':'#a29c8b';
  const shoeShell=[[-.092,.055,.140,-.051],[-.076,.058,.140,-.049],[-.063,.059,.138,-.047],
    [-.038,.055,.128,-.043],[-.006,.049,.093,-.018],[.028,.041,.053,.005]];
  const [bottom]=rings(mesh,foot,hero?shoeShell:[shoeShell[0],shoeShell[1],shoeShell[3],shoeShell[5]],sides,
    hero?[sole,'#ded5bd',shoe,shoe,shoe]:[sole,shoe,shoe],.75,true,true);
  // The sole centre can meet a stair nosing between the rim vertices.
  bottom.push(foot([0,shoeShell[0][0],shoeShell[0][3]]));
  if (!hero) return bottom;
  // Project the tongue and laces onto the curved upper so they stay visible
  // throughout the foot's roll. Each section narrows above the toe box.
  const top=(x,z)=>{
    let lo=-.063, hi=.028;
    for(let n=0;n<9;n++) {
      const y=(lo+hi)/2,[center,radius]=skinSurface(shoeShell,x,y,.75);
      if(Math.abs(z-center)<radius) lo=y; else hi=y;
    }
    return foot([x,lo+.003,z]);
  };
  panel(mesh,top,[[-.024,-.118],[.024,-.118],[.027,-.071],[.015,-.055],[-.019,-.055]],'#7c817b',-1);
  for(let i=0;i<3;i++) {
    const z=-.111+i*.017;
    ribbon(mesh,(x,t)=>{const v=top(x,t);v[1]+=.002;return v;},[-.021,z],[.020,z+.004],.005,'#ded8c6',-1);
  }
  const heel=(x,y)=>{
    const [z,d]=skinSurface(shoeShell,x,y,.75);
    return foot([x,y,z+d+.004]);
  };
  panel(mesh,heel,[[-.029,-.064],[.029,-.064],[.026,-.037],[-.026,-.037]],p[5]);
  const lateral=(z,y)=>{
    const k=shoeShell.findIndex(level=>level[0]>=y);
    const a=shoeShell[Math.max(0,k-1)], b=shoeShell[Math.max(0,k)];
    const t=clamp((y-a[0])/((b[0]-a[0])||1),0,1);
    const rz=mix(a[2],b[2],t),center=mix(a[3],b[3],t);
    const x=mix(a[1],b[1],t)*Math.pow(Math.max(0,1-Math.pow(Math.abs(z-center)/rz,2/.75)),.75/2);
    return foot([side*(x+.004),y,z]);
  };
  panel(mesh,lateral,[[-.123,-.051],[-.099,-.057],[.037,-.030],[.047,-.017]],p[2],-side);
  panel(mesh,lateral,[[.014,-.058],[.066,-.061],[.062,-.044],[.032,-.045]],p[5],-side);
  return bottom;
}

function trousers(mesh,hip,pose,side,p,hero,kneeBend=undefined) {
  const {ankle,foot}=pose, knee=kneeAt(hip,ankle,kneeBend), sides=hero?9:6;
  const upper=loftLimb(mesh,knee,hip,hero?[
    [-.075,.067,.073],[.080,.076,.078],[.47,.086,.092],[.81,.096,.104],[1.05,.088,.099],
  ]:[[-.08,.064,.066],[.50,.080,.089],[1.05,.086,.095]],sides,p[3]);
  loftLimb(mesh,ankle,knee,hero?[
    [.067,.046,.047],[.113,.058,.057],[.19,.059,.062],[.48,.065,.066],[.83,.071,.071],[1.06,.067,.070],
  ]:[[.065,.046,.046],[.27,.058,.060],[1.06,.068,.068]],sides,hero?[p[2],p[3],p[3],p[3],p[3]]:p[3]);
  if(hero&&(p===outfitPalettes[0]||p===outfitPalettes[3])) {
    const cargo=(z,y)=>upper.map([side*(.085+.019*(y/upper.length-.5)),y,z]);
    panel(mesh,cargo,[[-.043,.137],[.049,.140],[.053,.228],[-.041,.231]],p===outfitPalettes[0]?'#384650':p[3],-side);
    panel(mesh,cargo,[[-.044,.224],[.052,.222],[.052,.246],[-.041,.249]],p===outfitPalettes[0]?'#54616a':p[2],-side);
    ribbon(mesh,cargo,[.027,.228],[.044,.227],.006,p[5],-side);
  }else if(p===outfitPalettes[5]){
    const seam=(z,y)=>upper.map([side*(.086+.019*(y/upper.length-.5)),y,z]);
    for(const z of [-.012,.012])ribbon(mesh,seam,[z,.087],[z,.348],.008,p[5],-side);
  }
  return sneaker(mesh,foot,p,hero,side);
}

function arm(mesh,body,phase,stride,side,p,hero,airborne) {
  const forward=Math.cos(phase+(side>0?0:Math.PI)-.22);
  const shoulder=body([side*(hero?.209:.193),.470,.0]);
  let upperAngle=(.79*forward-.10)*stride-.048+side*.045*(1-stride);
  let elbowFlex=.16+.72*stride+.25*stride*Math.max(0,-forward);
  if(airborne) {upperAngle=side>0?.38:-.76;elbowFlex=side>0?.65:1.18;}
  const elbow=add(shoulder,[side*(.044+.013*stride),-.274*Math.cos(upperAngle),.274*Math.sin(upperAngle)]);
  const lowerAngle=upperAngle-elbowFlex;
  const wrist=add(elbow,[-side*(.018+.009*stride),-.232*Math.cos(lowerAngle),.232*Math.sin(lowerAngle)]);
  const forearm=sleeves(mesh,shoulder,elbow,wrist,side,p,hero);
  relaxedHand(mesh,forearm,side,p,hero);
  return forearm;
}

// Fabric panels are visible on both faces. The dark ribs sit just under the
// canopy so the frame reads from street level under a shop or street light.
const umbrellaFabric=[
  ['#397871','#508d81'],['#975367','#b16876'],['#435e75','#59738a'],
  ['#b98c46','#cfaa65'],['#425465','#596674'],['#806780','#9c8399']
];
function umbrellaArm(mesh,body,p,variant,detail){
  const side=variant%3===0?-1:1;
  const shoulder=body([side*.193,.470,0]),elbow=body([side*.259,.224,-.061]);
  const wrist=body([side*.189,.333,-.236]);
  const grip=body([side*.171,.355,-.273]);
  sleeves(mesh,shoulder,elbow,wrist,side,p,false);
  const hand=q=>add(grip,[q[0]+side*.010,q[1],q[2]+.011]);
  rings(mesh,hand,[[-.039,.022,.024],[-.023,.035,.034],[.025,.039,.038],[.043,.026,.027]],
    6,p[6],.79,true,true);
  const accent='#48565a',metal='#93a19e',handle='#694a3b';
  const base=add(grip,[side*.012,-.094,-.016]),tip=add(grip,[-side*.105,.764,.118]);
  const pole=(a,b,r,color)=>{
    const axis=normalize(sub(b,a)),u=normalize(cross(axis,[0,0,1])),v=cross(axis,u);
    const point=(p,i)=>add(p,mul(i%2===0?u:v,i<2?r:-r));
    for(let i=0;i<4;i++)mesh.quad(point(a,i),point(a,(i+1)%4),point(b,(i+1)%4),point(b,i),color);
  };
  pole(base,tip,.009,metal);
  if(detail>1){
    const arc=[base,add(base,[side*.007,-.023,0]),add(base,[side*.029,-.029,0]),
      add(base,[side*.045,-.014,0]),add(base,[side*.044,.008,0])];
    for(let i=1;i<arc.length;i++)pole(arc[i-1],arc[i],.012,handle);
    pole(base,grip,.014,handle);
  }
  const [fabric,light]=umbrellaFabric[variant-1],sectors=8;
  const point=(index,radius,drop)=>{
    const a=index*TAU/sectors+variant*.25;
    const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
    return add(tip,[x,-drop+x*.056*side-z*.069,z]);
  };
  const hub=add(tip,[0,-.270,0]),cap=add(tip,[0,.029,0]);
  for(let i=0;i<sectors;i++){
    const j=i+1,k=i+.5,tone=i%3===1?light:fabric;
    const start=point(i,.314,.053),end=point(j,.314,.053);
    const bow=point(k,.337,.038),corner=point(i,.549,.223),next=point(j,.549,.223),
      hem=point(k,.526,.187);
    mesh.tri(tip,start,bow,tone);mesh.tri(tip,bow,end,tone);
    mesh.quad(start,corner,hem,bow,tone);mesh.quad(bow,hem,next,end,tone);
    if(detail>1){
      // Rib tips separate the scallops, with a short stretcher to the sliding hub.
      const underside=v=>add(v,[0,-.010,0]),s=underside(start),c=underside(corner);
      const edge=underside(point(i+.022,.313,.054));
      mesh.tri(hub,s,edge,accent);
      mesh.tri(underside(tip),edge,s,metal);
      mesh.tri(s,edge,c,metal);
    }
    mesh.tri(point(i,.017,0),cap,point(j,.017,0),accent);
  }
}

function shoppingTote(mesh,hand,side,variant){
  // A short gusset and loop handles hang from the hand throughout its swing.
  const bag=([x,y,z])=>add(hand,[x+side*(.015-y*.17),y,z]);
  const fabric=variant===3?'#ab7852':'#5c8077',hem=variant===3?'#d2ae85':'#aab799';
  for(const s of [-1,1]){
    const handle=(z,y)=>bag([s*(.011+.023*clamp(-y/.15,0,1)),y,z]);
    ribbon(mesh,handle,[-.078,-.155],[-.007,-.010],.014,hem,s);
    ribbon(mesh,handle,[.007,-.010],[.078,-.155],.014,hem,s);
  }
  rings(mesh,bag,[[-.405,.041,.099],[-.380,.065,.126],[-.176,.064,.136],[-.148,.052,.125]],
    6,[fabric,fabric,hem],.34,true,true);
}

function relaxedHand(mesh,forearm,side,p,hero) {
  const hand=([x,y,z])=>forearm.map([x,-.010+y,z-.004]);
  rings(mesh,hand,[[-.107,.017,.023],[-.090,.029,.033],[-.045,.032,.036],[-.006,.024,.025]],
    hero?7:5,p[6],.84,true,true);
  if (hero) {
    const thumb=q=>hand([q[0]-side*.022,q[1],q[2]-.021]);
    rings(mesh,thumb,[[-.066,.009,.009],[-.044,.012,.014],[-.021,.009,.012]],6,p[6],.86,true,true);
    for(let i=0;i<3;i++){
      const z=-.017+i*.014;
      ribbon(mesh,(z,y)=>hand([side*(.026-.21*Math.abs(z)),y,z]),[z,-.088],[z+.001,-.069],.0014,'#a87762',-side);
    }
  }
}

function sleeves(mesh,shoulder,elbow,wrist,side,p,hero) {
  const sides=hero?9:6;
  if(p===outfitPalettes[1]){
    loftLimb(mesh,elbow,shoulder,[[-.085,.048,.049],[.18,.052,.052],[.62,.060,.060]],sides,p[6]);
    loftLimb(mesh,elbow,shoulder,[[.35,.069,.068],[.40,.071,.070],[.89,.083,.084],[1.08,.061,.064],[1.14,.034,.036]],
      sides,[p[2],p[1],p[1],p[1]],true);
    return loftLimb(mesh,wrist,elbow,[[-.06,.027,.033],[.19,.035,.043],[.68,.054,.053],[1.09,.048,.048]],sides,p[6]);
  }
  const sleeve=loftLimb(mesh,elbow,shoulder,hero?[
    [-.09,.063,.066],[.15,.067,.073],[.56,.075,.079],[.87,.082,.085],[1.03,.077,.079],[1.10,.060,.064],[1.14,.032,.034],
  ]:[[-.10,.059,.064],[.66,.072,.077],[1.10,.046,.051]],sides,p[1],true);
  const forearm=loftLimb(mesh,wrist,elbow,hero?[
    [-.03,.042,.045],[.12,.044,.047],[.15,.053,.054],[.47,.059,.061],[.86,.065,.068],[1.07,.064,.066],
  ]:[[-.02,.039,.042],[.15,.047,.048],[1.07,.060,.064]],sides,hero?[p[2],p[5],p[1],p[1],p[1]]:[p[2],p[1]]);
  if(p===outfitPalettes[0]) {
    const sleevePatch=(z,y)=>sleeve.map([side*(.073+.015*(y/sleeve.length-.55)),y,z]);
    panel(mesh,sleevePatch,[[-.028,.139],[.024,.139],[.031,.184],[.021,.197],[-.022,.197],[-.030,.182]],p[2],-side);
    ribbon(mesh,sleevePatch,[-.016,.160],[.014,.177],.0066,p[5],-side);
    rings(mesh,forearm.map,[[.014,.044,.047],[.018,.045,.047]],sides,'#a38c6c');
  }else if(p===outfitPalettes[4]||p===outfitPalettes[2]){
    rings(mesh,forearm.map,[[.006,.046,.048],[.012,.051,.052],[.040,.054,.054],[.049,.050,.052]],sides,p[2],.85);
  }else if(p===outfitPalettes[5]){
    const seam=(z,y)=>sleeve.map([side*(.068+.017*y/sleeve.length),y,z]);
    for(const z of [-.013,.013])ribbon(mesh,seam,[z,.044],[z,.247],.008,p[5],-side);
  }
  return forearm;
}

/**
 * Append a posed adult to mesh. Variant 0 is the driver, 1–6 are town residents.
 * Phase is gait-cycle radians. Stride ranges from idle (0) to sprint (1).
 */
export function buildPerson(mesh,phase=0,stride=0,variant=0,airborne=false,outfit=0,rainGear=0) {
  stride=clamp(stride,0,1);
  variant=((Math.trunc(variant)%palettes.length)+palettes.length)%palettes.length;
  const hero=variant===0,p=hero?worn(outfit):palettes[variant],sides=hero?12:8;
  const soles=[];
  let soleScale=point=>point;
  if(!hero) {
    const [width,height,depth]=[[1,1,1],[.96,.981,1],[.91,.956,.96],[1.06,.970,1.08],
      [.93,.980,.97],[1.10,1.018,1.06],[.92,.949,.98]][variant];
    const scale=([x,y,z])=>[x*width,y*height,z*depth], target=mesh;
    soleScale=scale;
    mesh={
      tri(a,b,c,color,material=0) {target.tri(scale(a),scale(b),scale(c),color,material);},
      quad(a,b,c,d,color,material=0) {target.quad(scale(a),scale(b),scale(c),scale(d),color,material);},
    };
  }
  const sway=Math.cos(phase)*.013*stride, bounce=(.015+.016*stride)*stride*Math.cos(phase*2+.4);
  const hipY=.928-.051*stride+bounce-(airborne?.037:0);
  const yaw=Math.cos(phase+.10)*.112*stride, lean=-.115*stride-(airborne?.07:0);
  const body=([x,y,z])=>{
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(lean),sx=Math.sin(lean);
    const v=y*sx+z*cx;
    return [sway+x*cy+v*sy,hipY+y*cx-z*sx,-x*sy+v*cy];
  };
  rings(mesh,body,[[-.066,.128,.091,.009],[-.009,.151,.108,.010],[.101,.145,.103,.010]],sides,p[3],.80);
  for(const side of [-1,1]) {
    const hip=[sway+side*.092,hipY,.010];
    // Cache the actual lower rim of each animated shoe in model space.
    const sole=trousers(mesh,hip,legPose(phase,stride,side,airborne),side,p,hero);
    soles.push(...sole.map(soleScale));
  }
  jacket(mesh,body,sides,p,variant);
  const umbrella=!hero&&!airborne&&rainGear>0,umbrellaSide=variant%3===0?-1:1;
  for(const side of [-1,1]){
    if(umbrella&&side===umbrellaSide){umbrellaArm(mesh,body,p,variant,rainGear);continue;}
    const tote=!hero&&!airborne&&rainGear>=0&&(variant===3||variant===6)&&side===1;
    const forearm=arm(mesh,body,phase,tote?stride*.55:stride,side,p,hero,airborne);
    if(tote)shoppingTote(mesh,forearm.map([.009,-.081,-.009]),side,variant);
  }
  const headBase=body([0,.609,-.003]);
  const scale=variant===2||variant===6?.96:1;
  const ny=yaw*.32,cy=Math.cos(ny),sy=Math.sin(ny);
  head(mesh,([x,y,z])=>add(headBase,[scale*(x*cy+z*sy),scale*y,scale*(-x*sy+z*cy)]),p,variant,hero);
  return soles;
}

function easeStrike(start,end,t) {
  const k=clamp((t-start)/(end-start),0,1);
  return k*k*(3-2*k);
}

// The glove-free hand closes around the same wrist that anchors the jacket cuff.
function strikeArm(mesh,body,side,p,raised,reach,kick) {
  const shoulder=body([side*.209,.470,0]);
  const throwArm=side>0&&!kick, guard=raised+reach;
  const upper=.048-side*.045 + (throwArm?.07:.56)*raised + (throwArm?1.77:kick?-.26:.82)*reach;
  const flex=.16 + (throwArm?1.85:1.97)*raised + (throwArm?.16:kick?1.31:1.99)*reach;
  const spread=.044+.077*raised+(throwArm?.086:kick?.092:.019)*reach;
  const elbow=add(shoulder,[side*spread,-.274*Math.cos(upper),-.274*Math.sin(upper)]);
  const foreAngle=upper+flex;
  const wrist=add(elbow,[-side*(.018+.045*guard),-.232*Math.cos(foreAngle),-.232*Math.sin(foreAngle)]);
  const forearm=sleeves(mesh,shoulder,elbow,wrist,side,p,true);
  const hand=([x,y,z])=>forearm.map([x,y-.008,z-.002]);
  rings(mesh,hand,[[mix(-.106,-.080,guard),.023,.030],[-.066,.039,.040],
    [-.033,.041,.039],[-.006,.026,.026]],8,p[6],.78,true,true);
  const thumb=q=>hand([q[0]-side*.029,q[1]-.036,q[2]-.014]);
  rings(mesh,thumb,[[-.025,.011,.014],[0,.015,.020],[.020,.009,.012]],6,p[6],.88,true,true);
}

// Pose in avatar space, with the supporting shoe at y=0 and forward at -Z.
export function buildStrikePose(mesh,kind,t,firstPerson=false,outfit=0) {
  const kick=kind==='kick',p=worn(outfit);
  t=clamp(t,0,1);
  const chamber=easeStrike(0,.20,t)*(1-easeStrike(.20,.46,t));
  const retract=easeStrike(.46,.69,t)*(1-easeStrike(.69,1,t));
  const raised=chamber+.76*retract;
  const reach=easeStrike(.20,.46,t)*(1-easeStrike(.46,.69,t));
  const active=raised+reach;
  const hipY=.928-.047*raised-(kick?.025:.051)*reach;
  const sway=kick?-.079*active:-.041*reach+.018*raised;
  const drift=kick?.026*reach:-.076*reach+.026*raised;
  const yaw=(kick?-.20:-.28)*raised+(kick?-.14:.62)*reach;
  const lean=(kick?.23:-.20)*reach-.047*raised;
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(lean),sx=Math.sin(lean);
  const body=([x,y,z])=>{
    const v=y*sx+z*cx;
    return [sway+x*cy+v*sy,hipY+y*cx-z*sx,drift-x*sy+v*cy];
  };
  const soles=[];
  if(!firstPerson)rings(mesh,body,[[-.066,.128,.091,.009],[-.009,.151,.108,.010],[.101,.145,.103,.010]],12,p[3],.8);
  for(const side of [-1,1]){
    const hip=[sway+side*.092,hipY,.010+drift*.35];
    let shoe=legPose(0,0,side,false),bend;
    if(kick&&side>0){
      const ankle=[.095+.125*active,.092+.56*raised+1.194*reach,.012-.143*raised-.721*reach];
      const pitch=.30*raised+.67*reach;
      const foot=([x,y,z])=>add(ankle,[x,y*Math.cos(pitch)-z*Math.sin(pitch),y*Math.sin(pitch)+z*Math.cos(pitch)]);
      shoe={ankle,foot};
      // Keep the knee on the same side of the leg as the ankle rises past hip height.
      bend=[0,hip[2]-ankle[2],ankle[1]-hip[1]];
    }else if(!kick&&side>0&&active>0){
      const rest=shoe,pivot=rest.foot([0,-.092,-.191]),angle=.32*reach+.07*raised;
      const roll=point=>{
        const [x,y,z]=sub(point,pivot);
        return add(pivot,[x,y*Math.cos(angle)+z*Math.sin(angle),z*Math.cos(angle)-y*Math.sin(angle)]);
      };
      shoe={ankle:roll(rest.ankle),foot:q=>roll(rest.foot(q))};
    }
    if(!firstPerson||(kick&&side>0))soles.push(...trousers(mesh,hip,shoe,side,p,true,bend));
    else for(const [x,z] of [[-.055,-.051],[.055,-.051],[0,-.191],[0,.089],[0,-.051]]){
      soles.push(shoe.foot([x,-.092,z]));
    }
  }
  if(!firstPerson){
    jacket(mesh,body,12,p,0);
    const chin=body([0,.609,-.003]),a=yaw*.23;
    head(mesh,([x,y,z])=>add(chin,[x*Math.cos(a)+z*Math.sin(a),y,-x*Math.sin(a)+z*Math.cos(a)]),p,0,true);
  }
  for(const side of [-1,1])strikeArm(mesh,body,side,p,raised,reach,kick);
  return soles;
}

function jacket(mesh,body,sides,p,variant) {
  const hero=variant===0;
  rings(mesh,body,[[.042,.147,.100,.010],[.080,.157,.107,.009],[.107,.151,.101,.010]],sides,
    hero?'#d1cab7':p[2],.79);
  const levels=hero?jacketRings:[jacketRings[0],jacketRings[2],jacketRings[4],jacketRings[6],jacketRings[7]];
  rings(mesh,body,levels,sides,hero?[p[2],p[0],p[0],p[0],p[0],p[0],p[2]]:[p[2],p[0],p[0],p[0]],.76,true,true);
  rings(mesh,body,[[.505,.073,.064],[.542,.064,.058],[.610,.050,.052,-.003]],sides,p[6],.90);
  if (hero&&p!==outfitPalettes[1]) {
    rings(mesh,body,[[.491,.101,.083],[.518,.100,.083],[.542,.081,.067]],sides,p[2],.81);
  }
  jacketDetails(mesh,body,sides,p,variant);
}

// The seated pose is relative to the driver's hips. Keep the walking avatar's
// jacket, glasses and haircut, with the spine reclined but the head upright.
const seated=([x,y,z])=>[x,y*.976-z*.218,y*.218+z*.976];
export const steeringHub=[0,.319,-.419];
export function buildSeatedDriver(mesh,outfit=0,passenger=false) {
  const p=worn(outfit);
  rings(mesh,seated,[[-.066,.139,.090],[-.014,.163,.101],[.105,.147,.108]],10,p[3]);
  for(const side of [-1,1]){
    const hip=[side*.093,0,0],knee=[side*.122,.070,-.374],ankle=[side*.115,-.132,-.714];
    loftLimb(mesh,knee,hip,[[-.09,.060,.059],[.1,.073,.070],[.8,.092,.083],[1.08,.087,.081]],8,p[3],true);
    loftLimb(mesh,ankle,knee,[[.01,.049,.047],[.64,.063,.062],[1.1,.068,.068]],8,p[3],true);
    sneaker(mesh,v=>add(ankle,v),p,false,side);
    if(passenger){
      const shoulder=seated([side*.209,.470,0]),elbow=[side*.231,.213,.070],wrist=[side*.130,.099,-.153];
      relaxedHand(mesh,sleeves(mesh,shoulder,elbow,wrist,side,p,true),side,p,true);
    }
  }
  jacket(mesh,seated,12,p,0);
  // In a reclined seat the jaw is forward of the upright collar. Carry
  // the nape into the base of the skull, including on passenger profiles.
  rings(mesh,seated,[[.545,.059,.052],[.604,.050,.054,-.014],[.658,.046,.044,-.048]],12,p[6],.90);
  const chin=seated([0,.590,-.067]);
  head(mesh,v=>add(chin,v),p,0,true);
  const belt=(x,y)=>{
    const [z,r]=skinSurface(jacketRings,x,y,.76);
    return seated([x,y,z-r-.009]);
  };
  for(let i=0;i<9;i++){
    const point=t=>[(passenger?-1:1)*mix(-.145,.134,t),mix(.510,.106,t)];
    ribbon(mesh,belt,point(i/9),point((i+1)/9),.046,'#20262a',-1);
  }
}

// Wheel-local coordinates let the exterior and the cockpit share a grip.
// A two-link solve bends the elbows down and out as the wrists follow the rim.
export function buildDrivingArms(mesh,turn,outfit=0) {
  const p=worn(outfit);
  for(const side of [-1,1]){
    const a=turn+side*.24,c=Math.cos(a),s=Math.sin(a);
    const grip=([x,y,z])=>{
      const h=(side*.132+x)*s+y*c;
      return [(side*.132+x)*c-y*s,h,z-h*.26];
    };
    const wrist=grip([side*.026,-.038,.069]);
    const shoulder=sub(seated([side*.209,.470,0]),steeringHub);
    const delta=sub(wrist,shoulder),axis=normalize(delta),d=Math.hypot(...delta);
    const out=[side*.46,-1,0],bend=normalize(sub(out,mul(axis,dot(out,axis))));
    const along=(d*d+.294**2-.264**2)/(2*d);
    const elbow=add(shoulder,add(mul(axis,along),mul(bend,Math.sqrt(Math.max(0,.294**2-along**2)))));
    sleeves(mesh,shoulder,elbow,wrist,side,p,true);
    loftLimb(mesh,grip([side*.013,0,.015]),wrist,[[-.32,.027,.034],[.14,.033,.042],[.98,.026,.029]],8,p[6],true);
    for(let i=0;i<4;i++){
      const y=.029-i*.018;
      rings(mesh,([x,h,z])=>grip([x+side*.009,y+h,z-.006]),
        [[-.009,.021,.019],[0,.029,.022],[.009,.023,.021]],8,p[6],.85,true,true);
    }
    rings(mesh,([x,y,z])=>grip([x-side*.014,y,z+.021]),
      [[-.028,.012,.010],[.008,.016,.013],[.038,.012,.011],[.045,.006,.006]],7,p[6],.8,true,true);
  }
}
