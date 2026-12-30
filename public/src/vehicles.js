import {buildM4Wheel} from './m4-wheel.js'
import {buildRoadsterWheel} from './roadster-wheel.js'

// Vehicle bodies use metres. The front points toward -Z, and Y points up.
export const carSpec = Object.freeze({
  sport:   { axleFront: 1.48, axleRear: 1.37, track: 1.6215, radius: .33435, length: 4.905, width: 1.860, height: 1.445 },
  sedan:   { axleFront: 1.39, axleRear: 1.37, track: 1.55, radius: .325, length: 4.69, width: 1.82 },
  compact: { axleFront: 1.14, axleRear: 1.12, track: 1.44, radius: .30, length: 3.70, width: 1.70 },
  suv:     { axleFront: 1.42, axleRear: 1.40, track: 1.62, radius: .365, length: 4.78, width: 1.91 },
  truck:   { axleFront: 1.29, axleRear: 1.34, track: 1.43, radius: .33, length: 4.75, width: 1.72 },
});

const paint = 1, glass = 2, runningLight = 3, brakeLight = 4, headlight = 5, metal = 6;
const graphite = '#202630', rubber = '#14191d';
const lerp = (a, b, t) => a + (b - a) * t;

function shade(hex, amount) {
  const rgb = Number.parseInt(hex.slice(1), 16);
  const channel = n => Math.min(255, Math.max(0, Math.round(n * amount)));
  return '#' + [rgb >> 16, (rgb >> 8) & 255, rgb & 255]
    .map(v => channel(v).toString(16).padStart(2, '0')).join('');
}

// Hand-authored patches give each panel an outward winding, including mirrored panels.
function panel(mesh, points, outward, color, material = 0) {
  const [a, b, c] = points;
  const u = b.map((v, i) => v - a[i]);
  const v = (points.length === 4 ? points[3] : c).map((p, i) => p - a[i]);
  const n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
  if (n[0]*outward[0] + n[1]*outward[1] + n[2]*outward[2] < 0) points.reverse();
  if (points.length === 3) mesh.tri(...points, color, material);
  else mesh.quad(...points, color, material);
}

// Interpolate continuously between measured profile sections.
function profile(rows, z) {
  let upper = 1;
  while (upper < rows.length - 1 && rows[upper][0] < z) upper++;
  const a = rows[upper - 1], b = rows[upper];
  const t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((value, i) => lerp(value, b[i+1], t));
}

// The last fraction of both ends curls around the corners in plan view.
function corner(z, halfLength, lateralFraction) {
  const end = Math.max(0, Math.abs(z) / halfLength - .68) / .32;
  return z - Math.sign(z) * .19 * end * end * Math.pow(Math.abs(lateralFraction), 3);
}

const bodySections = [
  // Fraction of half length, half width, shoulder, crown, lower edge.
  [-1,   .82, .69, .75, .25], [-.93,.94,.76,.80,.21],
  [-.77,.985,.835,.835,.195],[-.61,1,.875,.865,.19],[-.45,.994,.87,.89,.18],
  [-.18,.974,.865,.91,.18],[.12,.976,.886,.94,.19],[.37,.998,.926,.955,.20],
  [.58,1,.971,.957,.21],[.78,.993,.949,.927,.21],[.92,.962,.896,.91,.225],
  [1,.89,.833,.894,.255]
];

function makeBody(mesh, color, spec, type, openCabin=false) {
  const hero = type === 'sport', compact = type === 'compact', suv = type === 'suv';
  const half = spec.length / 2, halfWidth = spec.width / 2;
  const lift = hero ? 0 : suv ? .17 : compact ? .035 : .025;
  function section(z) {
    const [width, shoulder, crown, lower] = profile(bodySections, z / half);
    if (hero) {
      const rise = Math.max(0, Math.min(1, (z / half - .20) / .74));
      return {width: width * halfWidth, shoulder: shoulder + .093 * rise,
        crown: crown + .119 * rise, lower};
    }
    return { width: width * halfWidth, shoulder: shoulder + lift, crown: crown + lift, lower };
  }
  const fenderRadius = spec.radius + (hero ? .079 : .06);
  const axles = [-spec.axleFront, spec.axleRear];
  function opening(z, lower) {
    const dz = Math.min(...axles.map(axle => Math.abs(z - axle)));
    return dz < fenderRadius
      ? Math.max(lower, spec.radius + Math.sqrt(fenderRadius*fenderRadius-dz*dz)) : lower;
  }
  const stations = new Set(bodySections.map(([z]) => +(z*half).toFixed(5)));
  if(openCabin)for(const t of [-.50,.66])stations.add(half*t);
  for (const axle of axles) {
    const divisions = hero ? 18 : 8;
    for (let i = 0; i <= divisions; i++) {
      const z = axle + fenderRadius * Math.cos(i * Math.PI / divisions);
      stations.add(+z.toFixed(5));
    }
    for (const dir of [-1,1]) {
      stations.add(+(axle + dir*(fenderRadius+.013)).toFixed(5));
      if(hero) stations.add(+(axle + dir*(fenderRadius-.002)).toFixed(5));
    }
  }
  const surface = (z, side) => {
    const { width, shoulder, crown, lower } = section(z);
    const foot = opening(z, lower), crease = Math.max(foot+.017, shoulder-.148);
    const support = Math.max(foot+.008, crease-.155);
    const t = Math.min(1, Math.max(0, (foot-lower)/.45));
    return [
      [.886+.105*t,foot], [.974+.018*t,support], [1.0,crease], [.988,shoulder-.034],
      [.942,shoulder], [.82,lerp(shoulder,crown,.56)+.007], [.61,crown+.014],
      [.32,crown+.011], [0,crown+.005]
    ].map(([f,y]) => [side*width*f, y, corner(z,half,f)]);
  };
  const cross = (z,side) => {
    const all = surface(z,side);
    return hero ? all : [all[0],all[2],all[3],all[4],all[6],all[8]];
  };
  // Each strip follows the surface in plan, keeping broad bumper faces gently curved.
  function cap(z,dir,side) {
    const points = surface(z,side);
    const width = section(z).width;
    const bottom = points[0][1];
    const outline = [[0,bottom],...points.map(([x,y])=>[Math.abs(x)/width,y])];
    const fractions = [...new Set(outline.map(p=>p[0]))].sort((a,b)=>a-b);
    const bounds = x => {
      const heights = [];
      for(let i=0;i<outline.length-1;i++) {
        const [xa,ya]=outline[i], [xb,yb]=outline[i+1];
        if(x>=Math.min(xa,xb)-1e-8 && x<=Math.max(xa,xb)+1e-8 && Math.abs(xb-xa)>1e-8){
          heights.push(lerp(ya,yb,(x-xa)/(xb-xa)));
        }
      }
      return [Math.min(...heights),Math.max(...heights)];
    };
    const at=(f,y) => [side*f*width,y,corner(z,half,f)];
    for(let i=0;i<fractions.length-1;i++){
      const a=fractions[i],b=fractions[i+1], [al,ah]=bounds(a), [bl,bh]=bounds(b);
      if(Math.abs(bh-bl)<1e-8) panel(mesh,[at(a,al),at(b,bl),at(a,ah)],[0,0,dir],color,paint);
      else panel(mesh,[at(a,al),at(b,bl),at(b,bh),at(a,ah)],[0,0,dir],color,paint);
    }
  }
  const list = [...stations].sort((a,b) => a-b);
  for (const side of [-1,1]) {
    let last = cross(list[0],side);
    for (const z of list.slice(1)) {
      const next = cross(z,side);
      const palette = hero ? [shade(color,.67),shade(color,.82),color,color,
        color,shade(color,1.02),color,color] : [suv ? '#384148' : shade(color,.82),color,color,color,color];
      for (let k = 0; k < next.length - 1; k++) {
        // The distant shell closes the entire body at belt height; leave an
        // inset passenger well between firewall and parcel shelf in the near car.
        if(openCabin && k>=5 && z>-.50*half && z<=.66*half)continue;
        panel(mesh,[last[k],next[k],next[k+1],last[k+1]],
          [side*(k<(hero?5:3) ? 1 : .1), k<(hero?3:2) ? .05 : 1,0],palette[k],suv&&k===0?0:paint);
      }
      last = next;
    }
    cap(-half,-1,side);
    cap(half,1,side);

    // A dark rolled edge, inner barrel and painted fender lip outline each wheel opening.
    for (const axle of axles) {
      const count = hero ? 22 : 10;
      function arch(a, radius, inset) {
        const z = axle + Math.cos(a)*radius;
        return [side*(section(z).width-inset), spec.radius+Math.sin(a)*radius,
          corner(z,half,1)];
      }
      for (let i=0;i<count;i++) {
        const a=i*Math.PI/count, b=(i+1)*Math.PI/count;
        panel(mesh,[arch(a,fenderRadius-.001,.006),arch(b,fenderRadius-.001,.006),
          arch(b,fenderRadius+(suv?.057:.027),.005),arch(a,fenderRadius+(suv?.057:.027),.005)],
          [side,0,0],suv?'#404950':shade(color,1.06),suv?0:paint);
        panel(mesh,[arch(a,fenderRadius-.001,.006),arch(b,fenderRadius-.001,.006),
          arch(b,fenderRadius-.016,.044),arch(a,fenderRadius-.016,.044)],
          [side,-Math.sin((a+b)/2),-Math.cos((a+b)/2)],rubber);
        if (hero) {
          panel(mesh,[arch(a,fenderRadius-.016,.044),arch(b,fenderRadius-.016,.044),
            arch(b,fenderRadius-.016,.22),arch(a,fenderRadius-.016,.22)],
            [0,-Math.sin((a+b)/2),-Math.cos((a+b)/2)],'#242831');
        }
      }
    }
    const sillFront = -spec.axleFront + fenderRadius + .05;
    const sillRear = spec.axleRear - fenderRadius - .04;
    const sillPoints = [
      [side*halfWidth*.92,.19,sillFront],[side*halfWidth*.998,.162,sillFront+.095],
      [side*halfWidth*.998,.172,sillRear],[side*halfWidth*.95,.298,sillRear+.02],
    ];
    panel(mesh,sillPoints,[side,0,0],graphite);
    panel(mesh,[sillPoints[1],sillPoints[2],[side*halfWidth*.90,.151,sillRear],
      [side*halfWidth*.90,.146,sillFront+.06]],[0,-1,0],rubber);
  }
  mesh.box(0,.205,0,halfWidth*1.48,.085,half*1.75,rubber);
  return { half, halfWidth, section, surface, hero, compact, suv, spec, color };
}

const sportCabin = [
  // z/halfLength, top half-width, top height, half-width at belt, belt height
  [-.53,.81,.925,.866,.898],[-.475,.798,1.033,.875,.904],[-.34,.750,1.238,.882,.910],
  [-.199,.718,1.378,.884,.918],[-.132,.711,1.404,.888,.920],[.075,.710,1.411,.893,.933],
  [.215,.718,1.393,.900,.946],[.33,.730,1.350,.902,.952],[.48,.749,1.252,.908,.976],
  [.63,.765,1.122,.900,.996],[.74,.782,1.028,.865,1.019]
];
const sedanCabin = [
  [-.54,.745,.95,.80,.92],[-.455,.735,1.06,.811,.923],[-.235,.636,1.455,.819,.933],
  [-.105,.635,1.493,.823,.94],[.20,.639,1.497,.829,.948],[.30,.661,1.461,.832,.954],
  [.51,.729,1.094,.828,.955],[.605,.754,.981,.812,.953]
];
const compactCabin = [
  [-.65,.72,.965,.785,.938],[-.59,.713,1.093,.809,.944],[-.32,.665,1.501,.818,.947],
  [-.237,.656,1.563,.821,.947],[.32,.657,1.58,.823,.959],[.51,.687,1.55,.821,.96],
  [.707,.713,1.417,.82,.961],[.887,.741,.985,.793,.96]
];

const suvCabin = [
  [-.61,.763,1.069,.83,1.045],[-.515,.747,1.241,.844,1.058],[-.286,.686,1.645,.854,1.063],
  [-.207,.678,1.703,.861,1.07],[.31,.679,1.727,.87,1.079],[.509,.689,1.706,.878,1.091],
  [.655,.708,1.662,.878,1.095],[.783,.767,1.423,.864,1.106],[.894,.794,1.115,.835,1.08]
];
function cabin(mesh, body, mode='shell') {
  const {hero, compact, suv, half, halfWidth, color} = body;
  const rows = hero ? sportCabin : suv ? suvCabin : compact ? compactCabin : sedanCabin;
  const topRail = hero ? .105 : .13;
  function sample(t) {
    const [topWidth,topY,beltWidth,beltY] = profile(rows,t);
    return { top:topWidth*halfWidth, belt:beltWidth*halfWidth, topY, beltY };
  }
  function roof(t, fraction, offset=0) {
    const s=sample(t);
    return [s.top*fraction, s.topY+.034*(1-fraction*fraction)+offset,t*half];
  }
  function sideWindow(t,fraction,side,offset=0) {
    const s=sample(t);
    return [side*(lerp(s.belt,s.top,fraction)+offset),
      lerp(s.beltY,s.topY,fraction), t*half];
  }
  const windshieldEnd=hero ? -.199 : suv ? -.286 : compact ? -.32 : -.235;
  const frontWindowStart=rows[0][0]+.019;
  const backWindowStart=hero ? .215 : suv ? .658 : compact ? .545 : .30;
  const rearWindowEnd=rows.at(-1)[0]-.022;
  const sections=[...new Set([...rows.map(row=>row[0]),frontWindowStart,windshieldEnd,
    backWindowStart,rearWindowEnd])].sort((a,b)=>a-b);
  for (let i=0;i<sections.length-1;i++) {
    const t=sections[i], u=sections[i+1], mid=(t+u)/2;
    const windshield=mid>frontWindowStart && mid<windshieldEnd;
    const hatch=mid>backWindowStart && mid<rearWindowEnd;
    const roofGlass=hero && mid>windshieldEnd && mid<backWindowStart;
    const trimColor = windshield || hatch ? '#23323e' : roofGlass ? '#29343d' : color;
    for (const side of [-1,1]) {
      const factors=[0,.42,1-topRail,1-topRail*.61,1];
      for (let j=0;j<factors.length-1;j++) {
        const a=side*factors[j],b=side*factors[j+1];
        const fill=j<2 ? trimColor : j===2 && (windshield || hatch || roofGlass) ? rubber : color;
        const mat=fill===trimColor && (windshield||hatch||roofGlass) ? glass : fill===rubber ? 0 : paint;
        const pane=j<2&&(windshield||hatch);
        if(mode==='glass'&&!pane||mode==='open'&&pane)continue;
        panel(mesh,[roof(t,a),roof(u,a),roof(u,b),roof(t,b)],[0,1,0],
          mode==='glass'?'#8aa8b0':fill,mode==='glass'?44:mat);
      }
      if(mode==='shell')panel(mesh,[sideWindow(t,0,side),sideWindow(u,0,side),sideWindow(u,1,side),sideWindow(t,1,side)],
        [side,0,0],color,paint);
    }
  }

  // Side daylight opening has a rising rear belt and a swept, solid rear pillar.
  const pillars = hero
    ? [[-.43,.52,.58],[-.34,.11,.86],[-.195,.07,.91],[-.09,.068,.92],
      [.069,.073,.918],[.101,.073,.916],[.207,.082,.905],[.32,.115,.863],
      [.432,.135,.822],[.53,.25,.76],[.576,.48,.67]]
    : [[rows[0][0]+.085,.43,.58],[windshieldEnd,.075,.9],[-.1,.075,.915],
      [.067,.075,.915],[.104,.075,.915],[.26,.083,.907],
      [(compact||suv)?.50:.355,.097,.888],[(compact||suv)?.679:.443,.215,.8],[(compact||suv)?.747:.51,.50,.65]];
  if(mode==='open'){
    // Cut the painted backing only inside the daylight opening. Both the paint
    // and rubber bead end on the same stamped A, B and C pillars.
    const cuts=[...new Set([...sections,...pillars.map(p=>p[0])])].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const t=cuts[i-1],u=cuts[i],outside=u<=pillars[0][0]||t>=pillars.at(-1)[0];
      const [lo,hi]=profile(pillars,t),[ll,hh]=profile(pillars,u);
      for(const side of [-1,1])for(const [a,b,c,d] of outside?[[0,0,1,1]]:[[0,0,ll,lo],[hi,hh,1,1]]){
        panel(mesh,[sideWindow(t,a,side),sideWindow(u,b,side),sideWindow(u,c,side),
          sideWindow(t,d,side)],[side,0,0],color,paint);
      }
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<pillars.length-1;i++){
      const [t,l,h]=pillars[i], [u,ll,hh]=pillars[i+1];
      const bands=[[l,ll,l+.027,ll+.027],[l+.027,ll+.027,h-.032,hh-.032],
        [h-.032,hh-.032,h,hh]];
      for(let j=0;j<bands.length;j++) {
        const [a,b,c,d]=bands[j];
        const pillar = t>.06 && u<.11;
        const fill= j===1 ? (pillar ? '#131b22' : '#243341') : j===0 ? '#333b40' : rubber;
        const pane=j===1&&!pillar;
        if(mode==='glass'&&!pane||mode==='open'&&pane)continue;
        panel(mesh,[sideWindow(t,a,side,.008),sideWindow(u,b,side,.008),
          sideWindow(u,d,side,.008),sideWindow(t,c,side,.008)], [side,0,0],mode==='glass'?'#7f9ca5':fill,mode==='glass'?44:pane?glass:0);
      }
    }
  }
  if(mode==='glass')return;
  if(hero) {
    // The polished upper window surround flares along the C pillar and sweeps under the backlight.
    const molding=[[-.47,.96,.014],[-.34,.965,.015],[-.199,.975,.017],[-.132,.973,.018],
      [.075,.97,.021],[.215,.96,.025],[.33,.94,.028],[.48,.88,.039],
      [.59,.79,.042],[.68,.71,.028],[.734,.58,.014]];
    for(const side of [-1,1]) {
      for(let i=1;i<molding.length;i++) {
        const [t,f,h]=molding[i-1], [u,g,k]=molding[i];
        const edge=(z,v,w)=>{const p=sideWindow(z,v,side,.008);p[1]+=w;return p;};
        panel(mesh,[edge(t,f,0),edge(u,g,0),edge(u,g,k),edge(t,f,h)],
          [side,.25,0],'#bbc4c9',metal);
      }
      const edge=sideWindow(.734,.58,side,.008);
      const across=(f)=>[side*Math.abs(edge[0])*f,edge[1]+.013*(1-f*f),edge[2]+.029*(1-f*f)];
      for(const [a,b] of [[0,.45],[.45,.80],[.80,1]]) {
        const l=across(a),r=across(b);
        panel(mesh,[l,r,[r[0],r[1]+.012,r[2]-.016],[l[0],l[1]+.012,l[2]-.016]],
          [0,1,.5],'#a6b1b8',metal);
      }
    }
    const foot=roof(.339,0,.002), tail=roof(.420,0,.004);
    const tip=[0,foot[1]+.060,foot[2]+.135];
    for(const side of [-1,1]) {
      const edge=[side*.032,foot[1]+.004,foot[2]+.117];
      panel(mesh,[foot,edge,tip],[side,1,-1],color,paint);
      panel(mesh,[tip,edge,tail],[side,1,1],color,paint);
    }
  }
  if(suv) {
    // Raised rails and a rear roof spoiler define the silhouette of the midsize SUV.
    for(const side of [-1,1]) {
      for(const t of [-.18,.26,.53]){
        const p=roof(t,side*.87,.028);
        mesh.box(...p,.066,.061,.113,'#3b454c');
      }
      const points=[[-.205,.016],[-.15,.064],[.40,.065],[.534,.028]];
      for(let i=0;i<points.length-1;i++){
        const [t,h]=points[i],[u,hh]=points[i+1];
        const a=roof(t,side*.87,h),b=roof(u,side*.87,hh);
        for(const dir of [-1,1]){
          panel(mesh,[[a[0]+dir*.021,a[1],a[2]],[b[0]+dir*.021,b[1],b[2]],
            [b[0]+dir*.021,b[1]+.033,b[2]],[a[0]+dir*.021,a[1]+.033,a[2]]],
            [dir,0,0],'#4f5a62',metal);
        }
        panel(mesh,[[a[0]-.021,a[1]+.033,a[2]],[b[0]-.021,b[1]+.033,b[2]],
          [b[0]+.021,b[1]+.033,b[2]],[a[0]+.021,a[1]+.033,a[2]]],[0,1,0],'#9ba4a7',metal);
      }
      panel(mesh,[roof(.62,0,.012),roof(.62,side*.99,.012),roof(.691,side*.98,.074),
        roof(.702,0,.083)],[0,1,0],color,paint);
    }
  }
  if(hero) {
    for(const side of [-1,1]){
      for(const axle of [-body.spec.axleFront,body.spec.axleRear]){
        // Calipers are attached to the car, so the brake rotor can spin behind them.
        mesh.box(side*(body.spec.track/2+.097),body.spec.radius+.021,axle+.145,
          .021,.107,.059,'#a6523b',metal);
      }
      // Long, shallow stamped shoulders pick up light along the hood.
      const ridges=[[-.906,.672,.013],[-.807,.641,.030],[-.686,.610,.032],[-.555,.563,.021]];
      const hood=(t,f,h)=>{
        const cross=body.surface(t*half,side);
        const target=body.section(t*half).width*f;
        for(let i=4;i<cross.length-1;i++){
          const a=cross[i],b=cross[i+1];
          if(target<=Math.abs(a[0])&&target>=Math.abs(b[0])){
            const weight=(target-Math.abs(a[0]))/(Math.abs(b[0])-Math.abs(a[0]));
            return [side*target,lerp(a[1],b[1],weight)+h,lerp(a[2],b[2],weight)];
          }
        }
        return cross[5];
      };
      for(let i=0;i<ridges.length-1;i++){
        const [t,f,w]=ridges[i],[u,ff,ww]=ridges[i+1];
        panel(mesh,[hood(t,f-w,.002),hood(u,ff-ww,.002),hood(u,ff,.011),hood(t,f,.011)],
          [0,1,0],shade(color,1.012),paint);
        panel(mesh,[hood(t,f,.011),hood(u,ff,.011),hood(u,ff+ww,.002),hood(t,f+w,.002)],
          [0,1,0],color,paint);
      }
    }
    // Thin rear demister strips follow the curved backlight.
    for(let i=0;i<6;i++){
      const t=.29+i*.070;
      const spans=[-.78,-.39,0,.39,.78];
      for(let j=0;j<spans.length-1;j++) {
        const a=spans[j],b=spans[j+1];
        panel(mesh,[roof(t,a,.0018),roof(t,b,.0018),roof(t+.0018,b,.0018),roof(t+.0018,a,.0018)],
          [0,1,0],'#39434a');
      }
    }
    // A flush high-mounted stop light sits above the rear glass.
    panel(mesh,[roof(.221,-.25,.003),roof(.221,.25,.003),roof(.231,.25,.003),
      roof(.231,-.25,.003)],[0,1,0],'#e63e30',brakeLight);
  }
}

// The DL3 lens is a smoked bridge with discrete emitters and a hooked outer light guide.
function dl3Ends(mesh,body,face,strip,rearBand) {
  const {half,halfWidth,color,section}=body;
  const rear=section(half).width, front=section(-half).width;
  rearBand([[0,.838,.928],[.38,.839,.932],[.70,.797,.938],[.87,.756,.932],[1,.790,.912]],
    paint,'#251a20',.016);
  rearBand([[0,.914,.925],[.46,.916,.930],[.76,.913,.934],[.90,.905,.930],[1,.899,.920]],
    0,'#7f211d',.022);
  for(const side of [-1,1]) {
    const line=(dir,points,mat,fill,depth)=>strip(points.map(([x,lo,hi])=>[side*x,lo,hi]),
      dir,mat,fill,depth);
    for(let i=0;i<10;i++) {
      const x=.004+i*.061, y=.918+.005*Math.sin(i*.21);
      line(1,[[x,y-.011,y+.006],[x+.048,y-.009,y+.006]],runningLight,'#ff5243',.031);
    }
    line(1,[[.60,.905,.930],[.70,.906,.931],[.744,.901,.929],[.788,.803,.838],
      [.817,.811,.843],[rear,.850,.873]],brakeLight,'#fb3930',.031);
    line(1,[[.70,.886,.899],[.735,.888,.899],[.781,.798,.808]],runningLight,'#cb2f2a',.034);
    for(let j=0;j<5;j++) {
      const x=.58+j*.026,y=.848-.005*j;
      line(1,[[x,y,y+.022],[x+.017,y-.002,y+.020]],metal,'#909094',.028);
    }
    const sideLens=[[rear,half-.19,.799,.913],[halfWidth*.940,half-.252,.799,.932],
      [halfWidth*.979,half-.378,.832,.944],[halfWidth*.986,half-.538,.904,.952]];
    for(let j=1;j<sideLens.length;j++) {
      const [x,z,l,h]=sideLens[j-1],[xx,zz,ll,hh]=sideLens[j];
      const p=(a,b,c)=>[side*a,b,c];
      panel(mesh,[p(x,l,z),p(xx,ll,zz),p(xx,hh,zz),p(x,h,z)],
        [side,0,.25],'#562225',paint);
      panel(mesh,[p(x+.003,h-.029,z+.002),p(xx+.003,hh-.027,zz+.002),
        p(xx+.003,hh-.005,zz+.002),p(x+.003,h-.005,z+.002)],
        [side,0,.25],'#f64035',brakeLight);
    }
    // Bumper shoulder has a thin horizontal reflector and a broad trapezoidal exhaust finisher.
    line(1,[[.267,.479,.488],[.52,.470,.483],[.764,.449,.467]],
      0,'#8f2528',.033);
    const exhaust=[[.444,.233],[.667,.251],[.741,.319],[.529,.319]];
    const cx=.601,cy=.280;
    const ring=(i,f,d)=>{
      const [x,y]=exhaust[i];return face(side*lerp(cx,x,f),lerp(cy,y,f),1,d);
    };
    for(let i=0;i<4;i++) {
      const j=(i+1)%4;
      panel(mesh,[ring(i,1,.040),ring(j,1,.040),ring(j,.84,.040),ring(i,.84,.040)],
        [0,0,1],'#b4babd',metal);
      panel(mesh,[ring(i,.84,.039),ring(j,.84,.039),face(side*cx,cy,1,.031)],
        [0,0,1],'#0b1014');
    }
    // Recessed upper grille and staggered diamond vanes, cut below the edge of the hood.
    line(-1,[[0,.547,.678],[.13,.544,.664],[.31,.557,.686],[.47,.598,.714]],
      0,'#10151b',.018);
    for(let row=0;row<2;row++) for(let j=0;j<8;j++) {
      const x=.018+j*.052+row*.018, y=.573+row*.038+.042*(x/.45)**2;
      line(-1,[[x,y,y+.010],[x+.022,y+.013,y+.022],[x+.043,y+.009,y+.014]],
        metal,'#455059',.025);
    }
    // Three small projector cells and the white pulse that turns up onto the fender.
    line(-1,[[.328,.589,.694],[.473,.583,.723],[.621,.607,.732],[.721,.633,.722],
      [front,.642,.702]],paint,'#16232c',.024);
    for(let i=0;i<3;i++) {
      const x=.397+i*.080,y=.624+i*.012;
      line(-1,[[x,y+.010,y+.039],[x+.020,y,y+.055],[x+.048,y+.006,y+.052],
        [x+.055,y+.024,y+.042]],headlight,'#e2eff6',.032);
    }
    line(-1,[[.331,.601,.613],[.454,.595,.608],[.621,.624,.640],
      [.731,.630,.646],[.690,.670,.685],[front*.990,.704,.718]],
      headlight,'#f1f6ff',.038);
    const lamp=[[front*.99,corner(-half,half,.99)-.035,.711],
      [halfWidth*.916,-half+.212,.735],[halfWidth*.963,-half+.334,.770],
      [halfWidth*.975,-half+.49,.782]];
    for(let j=1;j<lamp.length;j++) {
      const [x,z,y]=lamp[j-1],[xx,zz,yy]=lamp[j];
      panel(mesh,[[side*x,y-.010,z],[side*xx,yy-.007,zz],[side*xx,yy+.006,zz],[side*x,y+.009,z]],
        [side,.35,-.35],'#e8f6ff',headlight);
    }
    line(-1,[[0,.274,.421],[.35,.281,.428],[.51,.307,.416],[.583,.387,.411]],
      0,'#131a20',.020);
    line(-1,[[.527,.339,.450],[.628,.331,.502],[.743,.374,.542]],
      0,'#1b2229',.021);
    for(let i=0;i<3;i++) {
      const y=.307+i*.040;
      line(-1,[[0,y,y+.008],[.33,y+.007,y+.014],[.45,y+.020,y+.026]],
        metal,'#3f4850',.026);
    }
  }
  rearBand([[0,.607,.643],[.30,.611,.645],[.61,.648,.669],[.76,.709,.720]],
    paint,shade(color,.63),.014);
  rearBand([[0,.239,.359],[.29,.244,.376],[.55,.221,.405],[.81,.235,.439],[.94,.287,.413]],
    0,'#1c232a',.019);
  for(const x of [-.339,-.172,0,.172,.339]) {
    const z=face(x,0,1)[2]-.058;
    mesh.box(x,.247,z,.017,.045,.144,'#30373b');
  }
  for(const [dir,h] of [[1,.449],[-1,.500]]) {
    const z=dir*(half+.026);
    mesh.box(0,h,z,.534,.123,.007,'#242a2e');
    mesh.box(0,h,dir*(half+.029),.520,.110,.002,'#eff0e8');
  }
}

function endPanels(mesh, body) {
  const {hero, compact, suv, half, halfWidth, section, color} = body;
  const rearWidth = section(half).width, frontWidth=section(-half).width;
  const face = (x,y,dir,offset=.012) => {
    const width = dir>0 ? rearWidth : frontWidth;
    return [x, y+(suv?.17*Math.min(1,Math.max(0,(y-.25)/.54)):0), corner(dir*half,half,Math.min(1,Math.abs(x)/width))+dir*offset];
  };
  const strip = (points, dir, material, color, offset=.014) => {
    for(let i=0;i<points.length-1;i++){
      const [x,l,h]=points[i], [x2,l2,h2]=points[i+1];
      panel(mesh,[face(x,l,dir,offset),face(x2,l2,dir,offset),face(x2,h2,dir,offset),
        face(x,h,dir,offset)],[0,0,dir],color,material);
    }
  };
  const rearBand = (halfPoints, material, fill, offset) => {
    for (const sign of [-1,1]) strip(halfPoints.map(([x,l,h])=>[sign*x*rearWidth,l,h]),1,material,fill,offset);
  };
  if(hero){
    dl3Ends(mesh,body,face,strip,rearBand);
    return;
  } else {
    for(const s of [-1,1]){
      const y=compact?.785:.755;
      strip([[s*.49,y-.043,y+.029],[s*rearWidth*.82,y-.073,y+.058],[s*rearWidth*.985,y-.048,y+.057]],
        1,brakeLight,'#da382e',.024);
    }
    if(suv) for(const s of [-1,1]) {
      strip([[s*rearWidth*.81,.519,.734],[s*rearWidth*.91,.54,.777],[s*rearWidth*.965,.582,.782]],
        1,brakeLight,'#c63c33',.028);
      strip([[s*rearWidth*.84,.321,.345],[s*rearWidth*.941,.34,.365]],
        1,runningLight,'#bd3831',.027);
    }
    rearBand([[0,.251,.33],[.47,.251,.332],[.85,.267,.342],[.96,.294,.342]],0,graphite,.022);
    plate(mesh,face,1,.533);
  }
  for(const s of [-1,1]) {
    const x = frontWidth;
    const head=[[.317,.61,.665],[.55,.608,.696],[.85,.637,.72],[.976,.657,.707]];
    strip(head.map(([f,l,h])=>[s*x*f,l,h]),-1,0,graphite,.021);
    const drl=[[.332,.642,.651],[.55,.66,.675],[.85,.689,.706],[.972,.688,.701]];
    strip(drl.map(([f,l,h])=>[s*x*f,l,h]),-1,headlight,'#e6f4ff',.03);
    strip([[0,.278,.493],[s*x*.45,.283,.484],[s*x*.65,.319,.443],[s*x*.707,.389,.429]],
      -1,0,'#141c22',.018);

  }
  plate(mesh,face,-1,.545);
}

function plate(mesh,face,dir,height) {
  const corner=(x,y)=>face(x,y,dir,.029)
  panel(mesh,[corner(-.265,height-.061),corner(.265,height-.061),
    corner(.265,height+.061),corner(-.265,height+.061)],[0,0,dir],'#22282d')
}

function sideDetails(mesh,body) {
  const {hero,suv,half,halfWidth,surface,color} = body;
  for(const s of [-1,1]) {
    const at=(t,y,offset=0) => {
      const shell=surface(t*half,s);
      for(let i=0;i<4;i++){
        const a=shell[i],b=shell[i+1];
        if(y<Math.min(a[1],b[1]) || y>Math.max(a[1],b[1])) continue;
        const f=(y-a[1])/(b[1]-a[1]);
        return [lerp(a[0],b[0],f)+s*offset,y,lerp(a[2],b[2],f)];
      }
      return [shell[4][0]+s*offset,y,shell[4][2]];
    };
    if(hero) {
      const seams=[
        [[-.418,.871],[-.423,.772],[-.392,.473],[-.357,.319],[-.322,.299],
          [.018,.294],[.038,.338],[.065,.667],[.079,.895]],
        [[.018,.294],[.281,.308],[.327,.384],[.358,.54],[.435,.796],[.476,.95]]
      ];
      for(const cut of seams) for(let i=1;i<cut.length;i++) {
        const [z,y]=cut[i-1],[zz,yy]=cut[i], horizontal=Math.abs(yy-y)<.045;
        const d=horizontal?0:.0025, e=horizontal?.006:0;
        panel(mesh,[at(z,y,.006),at(zz,yy,.006),at(zz+d,yy+e,.006),at(z+d,y+e,.006)],
          [s,0,0],shade(color,.45));
      }
      for(const [t,y] of [[-.022,.833],[.373,.905]]) {
        panel(mesh,[at(t-.009,y-.010,.009),at(t+.076,y-.010,.012),
          at(t+.073,y+.020,.009),at(t,y+.017,.009)],[s,0,0],'#10161b');
        panel(mesh,[at(t,y,.020),at(t+.069,y+.003,.020),at(t+.061,y+.022,.017),
          at(t+.012,y+.021,.017)],[s,.2,0],'#9ca5ab',metal);
      }
    }
    const z=-half*(hero?.326:.347), x=halfWidth*(hero?.899:.875), y=hero?1.003:suv?1.20:1.045;
    mesh.box(s*x,y-.045,z+.006,.165,.035,.066,graphite);
    // Beveled mirror cap with separate reflective rear lens.
    const pts=[[.012,-.038,-.087],[.162,-.036,-.053],[.22,-.020,-.004],
      [.206,.016,.082],[.048,.013,.081],[.012,-.021,.059]];
    const point=(p,top)=>[s*(x+p[0]),y+p[1]+(top?.060:0),z+p[2]];
    const top=pts.map(p=>point(p,true));
    for(let i=1;i<top.length-1;i++) panel(mesh,[top[0],top[i],top[i+1]],[0,1,0],color,paint);
    for(let i=0;i<pts.length;i++){
      const j=(i+1)%pts.length;
      const a=point(pts[i],false),b=point(pts[j],false);
      const normal=[s*((pts[i][0]+pts[j][0])/2-.108),-.05,(pts[i][2]+pts[j][2])/2];
      panel(mesh,[a,b,top[j],top[i]],normal,i===3?'#70838a':i<3?color:graphite,i===3?glass:i<3?paint:0);
    }
  }
}

// Machined split spokes, aero inserts and smaller city-car alloys use the
// same hub and circular tyre envelope. The axle is X, base radius 0.34 m.
const wheelStyles = {
  urus:[5,.259,'fork'],revuelto:[6,.260,'fork'],aventador:[7,.254,'turbine'],sf90:[5,.253,'star'],f40:[5,.234,'star'],
  gt3rs:[10,.259,'forged'],mclaren:[5,.258,'fork'],r8:[5,.254,'fork'],fordgt:[10,.25,'forged'],
  chiron:[8,.258,'fork'],jesko:[5,.262,'forged'],nevera:[10,.256,'turbine'],taycan:[7,.261,'turbine'],
  phantom:[15,.236,'disc'],continental:[9,.254,'spindle'],dbs:[10,.252,'forged'],amggt:[10,.257,'fork'],
  ioniq6:[5,.238,'aero'],ev9:[4,.239,'aero'],model3:[9,.247,'turbine'],modely:[7,.238,'turbine'],
  sport:[5,.239,'split'], x5:[5,.246,'split'], countryman:[6,.240,'blade'],
  sportage:[5,.235,'blade'], rexton:[6,.219,'split'], morning:[7,.212,'blade'],
  avante:[5,.223,'blade'], sonata:[5,.238,'split'], grandeur:[10,.24,'spindle'],
  santafe:[6,.231,'block'], sorento:[5,.231,'block'], carnival:[8,.226,'spindle'],
  ioniq5:[5,.229,'aero'], ev6:[5,.237,'blade'], ray:[4,.218,'block'], casper:[4,.227,'aero'],
  truck:[6,.204,'steel'], porter:[6,.204,'steel'], bongo:[6,.207,'steel']
}
export function buildWheel(mesh,detail=true,type='sport',rear=false) {
  if(detail&&type==='m4')return buildM4Wheel(mesh,rear)
  if(detail&&type==='roadster')return buildRoadsterWheel(mesh,rear)
  const [spokes,rim,style]=detail?(wheelStyles[type]||[5,.222,'split']):[5,.225,'simple']
  const forged=['fork','forged','star','turbine','disc'].includes(style)
  const polished=type==='f40'||type==='r8'||type==='chiron'||type==='phantom'
  const steps=detail?36:12,tau=Math.PI*2,step=tau/steps
  const at=(a,r,x)=>[x,r*Math.cos(a),r*Math.sin(a)]
  function ring(x,r,xx,rr,c,m=0){
    for(let i=0;i<steps;i++){
      const a=i*step,b=a+step
      mesh.quad(at(a,r,x),at(b,r,x),at(b,rr,xx),at(a,rr,xx),c,m)
    }
  }
  function disk(x,r,c,m=0){
    for(let i=0;i<steps;i++)mesh.tri([x,0,0],at(i*step,r,x),at((i+1)*step,r,x),c,m)
  }
  const shoulder=detail?[[.116,rim-.003],[.121,rim+.022],[.119,.297],[.111,.317],[.099,.331],[.081,.34]]:
    [[.113,rim-.003],[.114,.298],[.081,.34]]
  ring(-.081,.34,.081,.34,'#26282a',19)
  for(const s of [-1,1]){
    for(let i=1;i<shoulder.length;i++){
      const [x,r]=shoulder[i-1],[xx,rr]=shoulder[i]
      ring(x*s,r,xx*s,rr,'#202326',19)
    }
    disk(.078*s,rim,'#13171b')
    ring(.081*s,rim-.018,.115*s,rim-.012,'#414a54')
    ring(.115*s,rim-.012,.121*s,rim-.006,'#80878c',6)
    ring(.121*s,rim-.006,.117*s,rim,forged&&!polished?'#5d626a':'#dce3e6',6)
    if(detail){
      disk(.085*s,rim*.74,'#54585a',6)
      ring(.086*s,rim*.70,.086*s,rim*.74,'#888987',6)
      ring(.086*s,rim*.43,.086*s,rim*.48,'#313639')
      disk(.094*s,.074,'#22272b')
      if(forged&&style!=='disc'){
        for(let j=0;j<32;j++){
          const a=tau*j/32,v=rim*(j%2?.655:.59)
          mesh.quad(at(a-.028,v-.004,.087*s),at(a+.028,v-.004,.087*s),at(a+.028,v+.004,.087*s),at(a-.028,v+.004,.087*s),'#171c20')
        }
      }
    }
    const pitch=tau/spokes
    for(let i=0;i<spokes;i++){
      const a=i*pitch
      // Angles relative to one spoke and radii relative to the rim.
      const q=(u,v,x)=>at(a+u*pitch,v*rim,x*s)
      const facet=(a,b,c,d,col,m=6)=>mesh.quad(q(...a),q(...b),q(...c),q(...d),col,m)
      const silver='#dce0e2',edge='#848d96',graphite='#32373f'
      if(!detail){
        facet([-.17,.17,.112],[.14,.17,.112],[.14,.97,.115],[.01,.97,.115],edge)
      }else if(forged){
        const alloy=polished?silver:type==='gt3rs'?'#bc9767':type==='fordgt'?'#909ca5':'#505862'
        const line=type==='gt3rs'?'#edc886':polished?'#e6e7e2':'#a7b0ba'
        if(style==='fork'){
          // A raised Y-spoke web with a split outer pair and machined lip.
          const toe=type==='urus'?.32:type==='revuelto'?.37:.25
          facet([-.145,.14,.111],[.145,.14,.111],[.061,.54,.125],[-.061,.54,.125],alloy)
          for(const t of [-1,1]){
            facet([0,.52,.123],[t*.066,.45,.122],[t*(toe+.061),.96,.117],[t*(toe-.039),.96,.117],alloy)
            facet([t*.065,.45,.123],[t*.074,.45,.123],[t*(toe+.077),.96,.118],[t*(toe+.052),.96,.118],line)
            facet([t*.074,.45,.123],[t*.086,.44,.106],[t*(toe+.10),.96,.102],[t*(toe+.077),.96,.118],graphite)
          }
        }else if(style==='disc'){
          facet([-.5,.18,.12],[.5,.18,.12],[.5,.69,.117],[-.5,.69,.117],alloy)
          facet([-.36,.57,.123],[.36,.57,.123],[.42,.97,.117],[-.42,.97,.117],silver)
          facet([-.40,.58,.125],[-.27,.58,.125],[-.25,.965,.118],[-.42,.965,.118],edge)
        }else{
          const turbine=style==='turbine',star=style==='star'
          const tip=turbine?.33:0,width=turbine?.23:star?.074:.093
          const root=star?.145:.235
          facet([-root,.16,.108],[root,.16,.108],[tip+width,.97,.12],[tip-width,.97,.12],alloy)
          facet([-root-.06,.18,.096],[-root,.16,.108],[tip-width,.97,.12],[tip-width-.046,.96,.105],graphite)
          facet([root*.69,.2,.112],[root,.2,.11],[tip+width,.965,.121],[tip+width*.56,.965,.121],line)
          if(turbine)facet([root,.24,.106],[.48,.34,.096],[.685,.935,.102],[tip+width,.95,.115],graphite)
        }
      }else if(style==='steel'){
        facet([-.50,.18,.121],[.50,.18,.121],[.50,.52,.103],[-.50,.52,.103],edge)
        facet([-.28,.51,.103],[.28,.51,.103],[.19,.89,.108],[-.19,.89,.108],'#98a1a5')
        facet([-.50,.86,.108],[.50,.86,.108],[.50,.96,.116],[-.50,.96,.116],edge)
      }else if(style==='aero'||style==='block'||style==='blade'){
        const swept=style==='blade',wide=style==='aero'
        const tip=swept?.35:.23,base=wide?-.42:-.23
        facet([-.34,.19,.107],[.25,.19,.107],[tip+.07,.96,.107],[base,.96,.107],graphite,0)
        facet([-.22,.20,.118],[.10,.20,.118],[tip,.96,.12],[tip-.14,.96,.12],silver)
        facet([-.22,.20,.118],[tip-.14,.96,.12],[tip-.20,.94,.11],[-.33,.23,.108],edge)
        facet([base,.94,.118],[tip,.94,.118],[tip-.07,.77,.114],[base+.05,.67,.114],wide?edge:silver)
        if(wide)facet([-.26,.34,.119],[-.14,.36,.119],[-.24,.76,.119],[-.36,.70,.119],silver)
      }else{
        const tip=style==='spindle'?.125:.215
        for(const t of [-1,1]){
          facet([0,.19,.12],[t*.225,.20,.12],[t*(tip+.075),.96,.119],[t*tip,.96,.119],silver)
          facet([t*.225,.20,.12],[t*.29,.23,.104],[t*(tip+.13),.93,.106],[t*(tip+.075),.96,.119],edge)
          facet([0,.19,.12],[t*tip,.96,.119],[t*(tip-.048),.94,.109],[0,.29,.108],graphite)
        }
      }
    }
    disk(.122*s,.052,forged?'#22292e':'#5e676d',6)
    if(detail){
      ring(.122*s,.053,.119*s,.063,'#a6adb3',6)
      disk(.124*s,.028,type==='f40'||type==='sf90'?'#f5b819':'#32373f',6)
      ring(.124*s,.028,.125*s,.032,'#c6c9cd',6)
      const lugs=type==='morning'||type==='ray'?4:type==='rexton'?6:5
      for(let j=0;j<lugs;j++){
        const [x,y,z]=at(j*tau/lugs,.043,.124*s)
        mesh.box(x,y,z,.006,.010,.010,'#e2e6e7',6)
      }
    }
  }
}

function pickup(mesh,color) {
  const spec=carSpec.truck, half=spec.length/2;
  // Cab-over light truck with an independent ribbed load bed and rectangular tailgate.
  mesh.box(0,.401,.02,1.125,.196,4.31,'#28323a');
  const arch=.388, axle=-spec.axleFront;
  const edges=[[-2.222,.529],[-2.161,.46],[axle-arch-.014,.46],[axle-arch,.33]];
  for(let i=1;i<12;i++) {
    const a=i*Math.PI/12;
    edges.push([axle-arch*Math.cos(a),spec.radius+arch*Math.sin(a)]);
  }
  edges.push([axle+arch,.33],[axle+arch+.014,.46],[-.49,.46]);
  for(const side of [-1,1]){
    for(let i=0;i<edges.length-1;i++) {
      const [z,y]=edges[i],[zz,yy]=edges[i+1];
      panel(mesh,[[side*.828,y,z],[side*.828,yy,zz],[side*.828,.953,zz],[side*.828,.953,z]],
        [side,0,0],color,paint);
      panel(mesh,[[side*.755,y-.024,z],[side*.755,yy-.024,zz],[side*.828,yy,zz],[side*.828,y,z]],
        [side,-1,0],graphite);
    }
    for(let i=0;i<12;i++){
      const pt=(index,r)=>[side*.835,spec.radius+r*Math.sin(index*Math.PI/12),axle-r*Math.cos(index*Math.PI/12)];
      panel(mesh,[pt(i,arch),pt(i+1,arch),pt(i+1,arch+.029),pt(i,arch+.029)],
        [side,0,0],'#37414a');
    }
    mesh.box(side*.744,.477,-.674,.220,.092,.321,graphite);
    mesh.box(side*.737,.501,-1.949,.203,.093,.397,graphite);
  }
  mesh.box(0,.721,-2.202,1.636,.417,.039,color,paint);
  mesh.box(0,.709,-.509,1.626,.479,.038,color,paint);
  const cabin=[
    [-2.22,.75,.90],[-2.16,.807,1.25],[-1.88,.773,1.81],[-1.76,.754,1.89],
    [-.68,.755,1.9],[-.57,.779,1.83],[-.505,.814,1.03]
  ];
  for (let i=0;i<cabin.length-1;i++) {
    const [z,w,h]=cabin[i],[zz,ww,hh]=cabin[i+1];
    const middle=(z+zz)/2, frontGlass=middle>-2.17&&middle<-1.87;
    for(const s of [-1,1]) {
      const tp=(side,width,height,depth)=>[s*side*width,height+(1-side)*.035,depth];
      for(const [a,b] of [[0,.91],[.91,1]]){
        panel(mesh,[tp(a,w,h,z),tp(a,ww,hh,zz),tp(b,ww,hh,zz),tp(b,w,h,z)],
          [0,1,frontGlass?-1:0],frontGlass&&a===0?'#354958':color,frontGlass&&a===0?glass:paint);
      }
      panel(mesh,[[s*.828,.935,z],[s*.828,.935,zz],tp(1,ww,hh,zz),tp(1,w,h,z)],
        [s,0,0],color,paint);
    }
  }
  for(const s of [-1,1]){
    const pt=(z,y)=>[s*(.836-(y-.95)*.067),y,z];
    const windows=[[-2.044,1.125],[-1.785,1.771],[-.731,1.774],[-.702,1.151]];
    panel(mesh,windows.map(([z,y])=>pt(z,y)),[s,0,0],'#314555',glass);
    panel(mesh,[pt(-1.74,1.135),pt(-1.70,1.135),pt(-1.70,1.775),pt(-1.74,1.775)],
      [s,0,0],graphite);
    mesh.box(s*.844,1.041,-.843,.019,.051,.145,graphite);
    mesh.box(s*.895,1.32,-1.937,.196,.048,.043,graphite);
    mesh.box(s*.993,1.369,-1.93,.085,.177,.127,graphite);
    mesh.box(s*.993,1.369,-1.864,.069,.15,.009,'#89969b',glass);

  }
  const end=(z,w,low,high,c,m) => panel(mesh,[[-w,low,z],[w,low,z],[w,high,z],[-w,high,z]],
    [0,0,Math.sign(z)],c,m);
  end(-2.224,.75,.716,1.0,color,paint);
  end(-.502,.812,.879,1.027,color,paint);
  const rearGlass=(x,y,offset)=>[x,y,-.505-.065*((y-1.03-.035*(1-Math.abs(x)/.80))/.8)+offset];
  /** @type {[number, number, number, number, string, number][]} */
  const rearFrames=[[.577,1.235,1.704,.011,rubber,0],[.555,1.257,1.68,.014,'#354852',glass]];
  for(const [w,lo,hi,offset,c,m] of rearFrames) {
    panel(mesh,[rearGlass(-w,lo,offset),rearGlass(w,lo,offset),rearGlass(w,hi,offset),
      rearGlass(-w,hi,offset)],[0,0,1],c,m);
  }
  mesh.box(0,.968,-.485,1.49,.035,.035,shade(color,.81),paint);
  mesh.box(0,.53,-2.202,1.68,.198,.148,'#424d54');
  mesh.box(0,.797,-2.242,.63,.134,.024,graphite);
  for(const s of [-1,1]){
    mesh.box(s*.587,.847,-2.231,.31,.173,.035,'#e0edf0',headlight);
    mesh.box(s*.758,.85,-2.22,.068,.128,.03,'#e8a248',runningLight);
  }
  mesh.box(0,.737,.901,1.70,.143,2.913,'#565d60',metal);
  mesh.box(0,.823,.90,1.59,.035,2.78,'#535b63');
  for(let j=-5;j<=5;j++) mesh.box(j*.126,.852,.925,.031,.022,2.66,'#687174',metal);
  for(const s of [-1,1]){
    mesh.box(s*.817,1.005,.909,.075,.455,2.91,color,paint);
    mesh.box(s*.817,1.251,.908,.095,.048,2.95,shade(color,1.10),metal);
    for(let j=0;j<4;j++) mesh.box(s*.862,1.008,-.435+j*.875,.027,.424,.053,shade(color,1.12),metal);
    mesh.box(s*.647,.60,2.306,.311,.12,.09,graphite);
    mesh.box(s*.653,.614,2.355,.245,.076,.012,'#e44729',brakeLight);
    mesh.box(s*.713,.61,1.78,.172,.32,.033,rubber);
  }
  for(const z of [-.53,2.328]) {
    mesh.box(0,1.009,z,1.70,.44,.061,color,paint);
    mesh.box(0,1.246,z,1.69,.04,.071,shade(color,1.13),metal);
  }
  for (let j=-1;j<=1;j++) mesh.box(0,1.004+j*.095,2.365,1.43,.016,.012,shade(color,.77),metal);
  const face=(x,y,dir,offset)=>[x,y,dir>0?half-.063+offset:-2.233-offset];
  plate(mesh,face,1,.618);
  plate(mesh,face,-1,.583);
}

/** Append one original vehicle body. Wheel meshes are independent so they can steer and spin. */
export function buildCar(mesh, color='#12161d', type='sport', openCabin=false) {
  if(type==='truck') {
    pickup(mesh,color);
    return;
  }
  const spec=Object.hasOwn(carSpec,type)?carSpec[type]:carSpec.sport;
  if(spec===carSpec.sport) type='sport';
  const open=openCabin&&type==='sport';
  const body=makeBody(mesh,color,spec,type,open);
  cabin(mesh,body,open?'open':'shell');
  endPanels(mesh,body);
  sideDetails(mesh,body);
}

// Reuse the exact bends and door-light boundaries of the opaque production shell.
export function buildK5Windows(mesh){
  const spec=carSpec.sport;
  cabin(mesh,{hero:true,half:spec.length*.5,halfWidth:spec.width*.5},'glass');
}
