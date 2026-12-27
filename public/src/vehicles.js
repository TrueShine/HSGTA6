// Vehicle bodies use metres. The front points toward -Z, and Y points up.
export const carSpec = Object.freeze({
  sport:   { axleFront: 1.34, axleRear: 1.32, track: 1.62, radius: .34, length: 4.54, width: 1.94 },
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

function makeBody(mesh, color, spec, type) {
  const hero = type === 'sport', compact = type === 'compact', suv = type === 'suv';
  const half = spec.length / 2, halfWidth = spec.width / 2;
  const lift = hero ? 0 : suv ? .17 : compact ? .035 : .025;
  function section(z) {
    const [width, shoulder, crown, lower] = profile(bodySections, z / half);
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
  [-.53,.778,.925,.805,.896],[-.48,.755,1.017,.81,.901],[-.34,.704,1.234,.817,.904],
  [-.199,.665,1.397,.821,.91],[-.135,.65,1.416,.823,.913],[.10,.655,1.421,.826,.926],
  [.205,.662,1.404,.828,.933],[.327,.68,1.34,.833,.938],[.48,.708,1.206,.84,.939],
  [.636,.735,1.065,.84,.94],[.727,.746,.963,.827,.935]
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
function cabin(mesh, body) {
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
        panel(mesh,[roof(t,a),roof(u,a),roof(u,b),roof(t,b)],[0,1,0],fill,mat);
      }
      panel(mesh,[sideWindow(t,0,side),sideWindow(u,0,side),sideWindow(u,1,side),sideWindow(t,1,side)],
        [side,0,0],color,paint);
    }
  }

  // Side daylight opening has a rising rear belt and a swept, solid rear pillar.
  const pillars = hero
    ? [[-.43,.52,.58],[-.34,.11,.86],[-.195,.07,.91],[-.09,.068,.92],
      [.069,.073,.918],[.101,.073,.916],[.207,.082,.905],[.32,.115,.863],
      [.432,.235,.811],[.53,.53,.68]]
    : [[rows[0][0]+.085,.43,.58],[windshieldEnd,.075,.9],[-.1,.075,.915],
      [.067,.075,.915],[.104,.075,.915],[.26,.083,.907],
      [(compact||suv)?.50:.355,.097,.888],[(compact||suv)?.679:.443,.215,.8],[(compact||suv)?.747:.51,.50,.65]];
  for(const side of [-1,1]){
    for(let i=0;i<pillars.length-1;i++){
      const [t,l,h]=pillars[i], [u,ll,hh]=pillars[i+1];
      const bands=[[l,ll,l+.027,ll+.027],[l+.027,ll+.027,h-.032,hh-.032],
        [h-.032,hh-.032,h,hh]];
      for(let j=0;j<bands.length;j++) {
        const [a,b,c,d]=bands[j];
        const pillar = t>.06 && u<.11;
        const fill= j===1 ? (pillar ? '#131b22' : '#243341') : j===0 ? '#333b40' : rubber;
        panel(mesh,[sideWindow(t,a,side,.008),sideWindow(u,b,side,.008),
          sideWindow(u,d,side,.008),sideWindow(t,c,side,.008)], [side,0,0],fill,j===1&&!pillar?glass:0);
      }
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
    rearBand([[0,.662,.792],[.39,.66,.792],[.67,.651,.796],[.91,.642,.803],[1,.688,.797]],
      0,'#1d232a',.017);
    rearBand([[0,.748,.768],[.39,.748,.768],[.67,.75,.772],[.91,.765,.786],[1,.769,.788]],
      runningLight,'#f44130',.025);
    for(const sign of [-1,1]) {
      const tail=[[.615,.710,.719],[.73,.704,.722],[.91,.699,.726],[.992,.725,.749]];
      strip(tail.map(([x,l,h])=>[x*rearWidth*sign,l,h]),1,brakeLight,'#ff4030',.027);
      const lens = (x,y,z)=>[sign*x,y,z];
      const z0=corner(half,half,1);
      const coords=[[rearWidth,z0+.016,.776],[halfWidth*.936,z0-.065,.784],
        [halfWidth*.96,z0-.16,.797],[halfWidth*.97,z0-.256,.807]];
      for(let i=0;i<coords.length-1;i++){
        const [x,z,y]=coords[i], [xx,zz,yy]=coords[i+1];
        panel(mesh,[lens(x,y-.018,z),lens(xx,yy-.012,zz),lens(xx,yy+.012,zz),lens(x,y+.012,z)],
          [sign,0,.3],'#f24635',runningLight);
      }
    }
    // Molded bumper, full-width diffuser and individual vertical air strakes.
    rearBand([[0,.205,.37],[.36,.205,.389],[.64,.215,.459],[.86,.249,.438],[.972,.30,.339]],
      0,'#263039',.019);
    rearBand([[0,.202,.223],[.36,.202,.221],[.64,.215,.24],[.86,.248,.273],[.972,.29,.31]],
      metal,'#4b5053',.023);
    for(const x of [-.55,-.30,-.1,.1,.30,.55]) {
      mesh.box(x,.219,face(x,0,1)[2]-.061,.023,.087,.184,rubber);
    }
    for(const s of [-1,1]) {
      strip([[s*.70,.366,.385],[s*.77,.385,.406],[s*.79,.408,.421]],1,runningLight,'#ad3029',.027);
      const x=s*.643, z=face(x,0,1)[2]+.023;
      pipe(mesh,x,.272,z,.089,.045);
    }
    // Integrated ducktail follows the top edge and drops at the ends.
    for(const s of [-1,1]){
      const stations=[[0,.904,.047],[.36,.907,.047],[.64,.906,.049],[.84,.872,.052],[.94,.849,.018]];
      for(let j=0;j<stations.length-1;j++){
        const [x,y,d]=stations[j],[xx,yy,dd]=stations[j+1];
        const a=face(s*x*rearWidth,y,1,.016),b=face(s*xx*rearWidth,yy,1,.016);
        const c=[b[0],b[1]+.008,b[2]-dd],e=[a[0],a[1]+.008,a[2]-d];
        panel(mesh,[a,b,c,e],[0,1,0],shade(color,.95),paint);
        panel(mesh,[a,b,[b[0],b[1]-.022,b[2]-.002],[a[0],a[1]-.022,a[2]-.002]],
          [0,0,1],shade(color,.64),paint);
      }
    }
    rearBand([[0,.426,.595],[.29,.426,.595],[.386,.462,.574]],0,'#36363a',.019);
    plate(mesh,face,1,.509,true);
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
    plate(mesh,face,1,.533,false);
  }
  for(const s of [-1,1]) {
    const x = frontWidth;
    const head=[[.317,.61,.665],[.55,.608,.696],[.85,.637,.72],[.976,.657,.707]];
    strip(head.map(([f,l,h])=>[s*x*f,l,h]),-1,0,graphite,.021);
    const drl=[[.332,.642,.651],[.55,.66,.675],[.85,.689,.706],[.972,.688,.701]];
    strip(drl.map(([f,l,h])=>[s*x*f,l,h]),-1,headlight,'#e6f4ff',.03);
    if(hero){
      for(const f of [.62,.78]){
        strip([[s*x*f,.632,.656],[s*x*(f+.075),.642,.663]],-1,headlight,'#bad8e1',.032);
      }
      strip([[s*x*.73,.339,.492],[s*x*.84,.338,.536],[s*x*.96,.397,.536]],-1,0,rubber,.021);
    }
    strip([[0,.278,.493],[s*x*.45,.283,.484],[s*x*.65,.319,.443],[s*x*.707,.389,.429]],
      -1,0,'#141c22',.018);
    if (hero) for(let j=0;j<4;j++) {
      const y=.313+j*.037;
      strip([[0,y,y+.01],[s*x*.39,y+.004,y+.014],[s*x*.53,y+.018,y+.025]],-1,metal,'#43505a',.021);
    }
  }
  plate(mesh,face,-1,.545,hero);
}

// Elliptical metal exhaust surround and a recessed dark bore.
function pipe(mesh,x,y,z,rx,ry) {
  const p=(i,scale,dz)=>[x+rx*scale*Math.cos(i*Math.PI/6),y+ry*scale*Math.sin(i*Math.PI/6),z+dz];
  for(let i=0;i<12;i++){
    panel(mesh,[p(i,1,0),p(i+1,1,0),p(i+1,.79,.001),p(i,.79,.001)],[0,0,1],'#a3a09c',metal);
    panel(mesh,[[x,y,z-.009],p(i,.79,.001),p(i+1,.79,.001)],[0,0,1],'#11171b');
  }
}

const segments = [
  [[0,1],[.58,1]], [[.58,1],[.58,.5]], [[.58,.5],[.58,0]], [[0,0],[.58,0]],
  [[0,.5],[0,0]], [[0,1],[0,.5]], [[0,.5],[.58,.5]],
];
const digits = ['012345','12','01643','01236','5612','05623','054623','012','0123456','012356'];
function plate(mesh,face,dir,height,detailed) {
  function rect(x1,y1,x2,y2,fill,offset,material=0) {
    panel(mesh,[face(x1,y1,dir,offset),face(x2,y1,dir,offset),face(x2,y2,dir,offset),
      face(x1,y2,dir,offset)],[0,0,dir],fill,material);
  }
  rect(-.256,height-.058,.256,height+.058,'#151b20',.029);
  rect(-.249,height-.051,.249,height+.051,'#e5e7dc',.033);
  const orient=dir>0?1:-1;
  // Readable Korean-format mock registration, 329하 0827, drawn without a font or texture.
  rect(-.244*orient,height-.048,-.213*orient,height+.048,'#285593',.035);
  if(!detailed) {
    for(let i=0;i<7;i++) rect((-.179+i*.052)*orient,height-.018,(-.16+i*.052)*orient,height+.021,'#475056',.036);
    return;
  }
  let dx=-.193;
  for(const ch of '329하 0827') {
    if(ch===' ') {dx+=.017;continue;}
    const strokes=ch==='하'
      ? [[[0,.82],[.39,.82]],[[.12,1],[.27,1]],[[.035,.59],[.34,.59]],
        [[.035,.59],[.035,.15]],[[.34,.59],[.34,.15]],[[.035,.15],[.34,.15]],
        [[.53,.98],[.53,0]],[[.53,.56],[.72,.56]]]
      : [...digits[Number(ch)]].map(n=>segments[Number(n)]);
    const scale=.055, bottom=height-.028;
    for (const [from,to] of strokes) {
      const x1=dx+from[0]*scale, x2=dx+to[0]*scale;
      const y1=bottom+from[1]*scale, y2=bottom+to[1]*scale;
      rect((Math.min(x1,x2)-.0023)*orient,Math.min(y1,y2)-.0023,
        (Math.max(x1,x2)+.0023)*orient,Math.max(y1,y2)+.0023,'#21282b',.037);
    }
    dx+=.048;
  }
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
      const cut=[[-.365,.859],[-.344,.776],[-.329,.535],[-.292,.34],
        [-.251,.305],[.12,.314],[.19,.352],[.253,.55],[.313,.84],[.321,.892]];
      for(let i=0;i<cut.length-1;i++) {
        const [z,y]=cut[i],[zz,yy]=cut[i+1], horizontal=Math.abs(yy-y)<.065;
        const d=horizontal?0:.0028, e=horizontal?.006:0;
        panel(mesh,[at(z,y,.004),at(zz,yy,.004),at(zz+d,yy+e,.004),at(z+d,y+e,.004)],
          [s,0,0],shade(color,.44));
      }
      for(const [t,y] of [[.205,.835]]) {
        panel(mesh,[at(t,y,.008),at(t+.073,y+.007,.007),at(t+.077,y+.026,.007),at(t+.009,y+.026,.008)],
          [s,0,0],shade(color,.53),metal);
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

/** Append a wheel centered on the origin. Its base radius is 0.34 m and axle is X. */
export function buildWheel(mesh, detail=true) {
  const count=detail?13:10;
  const ring=(i,r,x) => [x,-Math.cos(i*Math.PI*2/count)*r,-Math.sin(i*Math.PI*2/count)*r];
  const profile = [[-.112,.245],[-.114,.299],[-.072,.34],[.072,.34],[.114,.299],[.112,.245]];
  for(let j=0;j<profile.length-1;j++) {
    const [x,r]=profile[j],[xx,rr]=profile[j+1];
    for(let i=0;i<count;i++){
      const mid=(i+.5)*Math.PI*2/count + Math.PI;
      panel(mesh,[ring(i,r,x),ring(i+1,r,x),ring(i+1,rr,xx),ring(i,rr,xx)],
        [Math.sign((x+xx)/2),Math.cos(mid),Math.sin(mid)],j===2?'#282a2a':'#222528');
    }
  }
  for(const s of [-1,1]) {
    const outer = .113*s;
    for(let i=0;i<count;i++){
      panel(mesh,[ring(i,.245,outer),ring(i+1,.245,outer),ring(i+1,.217,outer),ring(i,.217,outer)],
        [s,0,0],'#959fa1',metal);
      panel(mesh,[[s*.085,0,0],ring(i,.22,s*.085),ring(i+1,.22,s*.085)],[s,0,0],'#383e42');
      if(detail) panel(mesh,[[s*.087,0,0],ring(i,.164,s*.087),ring(i+1,.164,s*.087)],
        [s,0,0],'#737678',metal);
    }
    const spokes=detail?6:5;
    const spoke=(a,r,d) => [s*d,Math.cos(a)*r,Math.sin(a)*r];
    for(let i=0;i<spokes;i++){
      const a=i*Math.PI*2/spokes;
      panel(mesh,[spoke(a-.37,.049,.121),spoke(a+.038,.049,.121),spoke(a+.35,.223,.111),
        spoke(a+.15,.22,.113)],[s,0,0],detail?'#b2bbbf':'#939b9f',metal);
      if(detail) panel(mesh,[spoke(a+.018,.095,.12),spoke(a+.09,.092,.116),
        spoke(a-.064,.213,.111),spoke(a-.186,.212,.112)],[s,0,0],'#798790',metal);
      panel(mesh,[[s*.123,0,0],spoke(a,.052,.123),spoke(a+Math.PI*2/spokes,.052,.123)],
        [s,0,0],'#697781',metal);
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
  plate(mesh,face,1,.618,false);
  plate(mesh,face,-1,.583,false);
}

/** Append one original vehicle body. Wheel meshes are independent so they can steer and spin. */
export function buildCar(mesh, color='#ff4b21', type='sport') {
  if(type==='truck') {
    pickup(mesh,color);
    return;
  }
  const spec=Object.hasOwn(carSpec,type)?carSpec[type]:carSpec.sport;
  if(spec===carSpec.sport) type='sport';
  const body=makeBody(mesh,color,spec,type);
  cabin(mesh,body);
  endPanels(mesh,body);
  sideDetails(mesh,body);
}
