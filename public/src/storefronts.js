import {hansot,shopPaint} from './shop-corners.js'
import {roomFamily,shopGlass,windowReveal} from './shop-interior.js'

// Signs use clockwise ground-plan outlines. Along each facade +u reads left to right
// from the street and +v runs from the glass towards the pavement.
/** @type {Array<[string, RegExp, string, string, string, string, string]>} */
const styles=[
  // type, industry match, fascia, lettering, trim, display background, fictitious shop
  ['property',/부동산|공인중개/,'#f3e9ca','#263e55','#c39941','#779094','새길 공인중개사'],
  ['fabric',/침구|커튼|블라인드|브라인드/,'#e0cdb4','#493d3a','#966c6b','#9b9087','소담 커튼'],
  ['salon',/미용|이용원|이발|네일|피부 관리|마사지/,'#ded7c9','#413c42','#b78983','#7a7774','봄빛 미용실'],
  ['fashion',/의류|옷수선|패션|신발|가방/,'#eae1d4','#413e40','#94746a','#9c8f80','옷장 수선실'],
  ['sport',/운동용품|스포츠|자전거/,'#283c43','#e4edde','#9fb35b','#708489','한길 운동용품'],
  ['tools',/철물|공구|열쇠|자동차|오토바이|타이어/,'#295b74','#fff0cb','#dfad50','#727d79','대성 철물'],
  ['health',/약국|의원|한의|치과|병원|의료기|건강보조|보청기/,'#f4f0de','#2d6466','#527f87','#9ab0aa','늘봄 약국'],
  ['cafe',/카페|빵|도넛|제과|떡\/한과|차 전문|커피/,'#4c6154','#f4e7ca','#bb9b6e','#857c68','찻집 마루'],
  ['chicken',/치킨|피자|닭강정/,'#eed9b0','#873e32','#b44c37','#887463','들녘 치킨'],
  ['pub',/주점|생맥주|술집|호프|포차/,'#403939','#f2cdb0','#ac6450','#6d6057','소담 포차'],
  ['grill',/구이|족발|보쌈|곱창|정육/,'#803f36','#f9e8c8','#c09465','#796c60','솔밭 숯불구이'],
  ['dining',/백반|한정식|도시락|분식|음식|식당|국수|찌개|일식|중국집|경양식|김밥|요리|해장국|냉면/,'#f1dfb8','#503e2a','#bb7342','#898578','은하 밥집'],
  ['grocer',/슈퍼|편의점|농산|식료품|청과|반찬|수산/,'#356f63','#fff0c7','#d7b75e','#788579','우리동네 상회'],
  ['office',/학원|중개|법무|회계|설계|디자인|사무|컨설팅|행정|연구|대행/,'#e3e4d9','#385878','#8a9bad','#829397','다온 교습소'],
  ['retail',/.*/,'#50626d','#f3e9d5','#c0ab85','#819393','한결 생활용품']
]
function styleFor(name,category){
  return styles.find(([,match])=>match.test(category||name))
}
function floorOf(value){
  const s=String(value??'').trim()
  if(/^(?:[Bb]|지하)/.test(s))return -(Number.parseInt(s.replace(/^(?:[Bb]|지하)\s*/,''),10)||1)
  return Number.parseInt(s.replace(/^지상\s*/,''),10)||1
}

export function storefront(mesh,sign,b,face,rnd,body,profile=null){
  const {x,z,rx,rz,nx,nz,w}=face
  if(w<2.3||b.height<1.35||b.clearance<.07)return
  const depth=Math.min(profile?.corner?1:1.08,b.clearance-.055)
  const height=Math.min(1,(b.height-.13)/3.48)
  const p=(u,h,v)=>[x+rx*u+nx*v*depth,b.y+h*height,z+rz*u+nz*v*depth]
  const panel=(l,r,lo,hi,v,col,mat=0)=>mesh.quad(p(l,lo,v),p(r,lo,v),p(r,hi,v),p(l,hi,v),col,mat)
  const block=(u,h,v,width,tall,d,col,mat=0)=>mesh.obox(...p(u,h,v),width,tall*height,d*depth,rx,rz,col,mat)
  const label=(l,r,lo,hi,v,txt,bg,fg)=>sign(p(l,lo,v),p(r,lo,v),p(r,hi,v),p(l,hi,v),txt,bg,fg)
  const entries=(b.shops||[]).filter(s=>Array.isArray(s)&&typeof s[0]==='string'&&s[0].trim())
  const unique=entries.filter((s,i)=>entries.findIndex(other=>s[0]===other[0]&&floorOf(s[2])===floorOf(other[2]))===i)
  const upper=unique.filter(s=>floorOf(s[2])!==1)
  let ground=unique.filter(s=>floorOf(s[2])===1)
  // The lunch shop wraps from the south end of the west facade onto Ilsim 4-gil.
  if(profile?.corner)ground.sort((a,b)=>Number(a[0]==='한솥도시락')-Number(b[0]==='한솥도시락'))
  if(!unique.length){
    const named=b.name&&!/^\d|^상가동$/.test(b.name)
    const style=named?styleFor(b.name,''):styles[Math.floor(rnd()*styles.length)%styles.length]
    ground=[[named?b.name:style[6],'',1,style]]
  }
  const limit=Math.max(1,Math.min(4,Math.floor(w/2.55)))
  const front=ground.length?ground.slice(0,limit):[['공동 출입구','사무',1]]
  const count=front.length,span=(w-.16)/count,compact=count>=3

  function furnish(kind,l,r,accent){
    const width=r-l
    const U=t=>l+t*width
    const paper='#e7e2cb',metal='#c5c3ac'
    const tile=(a,c,lo,hi,tint,mat=0)=>panel(U(a),U(c),lo,hi,.124,tint,mat)
    const shape=(points,fill,v=.132)=>{ // Convex display pieces in the shop window.
      const point=([u,h])=>p(U(u),h,v)
      for(let i=1;i<points.length-1;i++)mesh.tri(point(points[0]),point(points[i]),point(points[i+1]),fill)
    }
    if(kind==='property'||kind==='office'){
      tile(.04,.96,.75,1.91,'#516362')
      for(let row=0;row<2;row++)for(let i=0;i<(compact?2:3);i++){
        const n=compact?2:3,u=.08+i*.87/n,y=.85+row*.51
        panel(U(u),U(u+.75/n),y,y+.38,.143,paper)
        panel(U(u+.015),U(u+.70/n),y+.27,y+.32,.149,row?'#718997':'#ad7760')
        panel(U(u+.025),U(u+.48/n),y+.10,y+.145,.149,'#9c9e8c')
      }
    }else if(kind==='fabric'){
      for(let i=0;i<4;i++){
        const start=.06+i*.218,finish=start+.18
        tile(start,finish,.65+i%2*.2,2.07,['#d9c5a7','#898575','#a78987','#b8aea0'][i])
        for(let k=0;k<3;k++)panel(U(start),U(finish),1.15+k*.20,1.18+k*.20,.14,'#746d62')
      }
    }else if(kind==='salon'){
      for(const t of (compact?[.5]:[.28,.73])){
        shape([[t-.145,.95],[t+.145,.95],[t+.145,1.91],[t+.089,2.1],[t-.089,2.1],[t-.145,1.91]],metal)
        shape([[t-.112,1.0],[t+.112,1.0],[t+.112,1.84],[t+.071,2.02],[t-.071,2.02],[t-.112,1.84]],'#a6b9b7',.140)
        panel(U(t-.17),U(t+.17),.88,.97,.145,'#b59b83')
        panel(U(t-.105),U(t+.105),.49,.83,.15,'#604e4b')
      }
    }else if(kind==='fashion'||kind==='sport'){
      tile(.08,.92,1.99,2.04,metal)
      for(const [i,t] of (compact?[.30,.71]:[.21,.50,.79]).entries()){
        const trim=[accent,'#e5d4b5','#526974'][i],y=1.82-i%2*.05
        shape([[t-.065,y],[t+.065,y],[t+.093,.97],[t-.093,.97]],trim)
        shape([[t-.065,y],[t-.05,y-.19],[t-.10,y-.33],[t-.14,y-.19]],trim)
        shape([[t+.065,y],[t+.14,y-.19],[t+.10,y-.33],[t+.05,y-.19]],trim)
      }
    }else if(kind==='dining'||kind==='grill'||kind==='pub'||kind==='cafe'||kind==='chicken'){
      tile(.03,.97,.79,.94,'#b99b76')
      const pendants=compact?1:2
      for(let i=0;i<pendants;i++){
        const t=(i+.5)/pendants
        tile(t-.008,t+.008,1.89,2.27,'#58574f')
        shape([[t-.11,1.72],[t+.11,1.72],[t+.046,1.91],[t-.046,1.91]],kind==='grill'?metal:'#debd7f')
        panel(U(t-.09),U(t+.09),1.70,1.74,.145,'#f0d39e',5)
      }
      if(kind==='pub'||kind==='cafe'){
        for(let i=0;i<(compact?3:5);i++){
          const t=.12+i*(compact?.29:.18),top=1.22+(i%2)*.13
          tile(t,t+.078,.95,top,['#78855e','#b08d5e','#a4a790'][i%3])
          tile(t+.023,t+.055,top,top+.09,metal)
        }
      }else{
        for(const t of [.22,.54,.80])shape([[t-.10,1.04],[t+.10,1.04],[t+.075,.956],[t-.075,.956]],paper)
      }
    }else if(kind==='health'){
      tile(.04,.96,.77,1.29,'#c8d8cc')
      panel(U(.43),U(.57),1.39,1.99,.142,'#65928c')
      panel(U(.31),U(.69),1.60,1.77,.145,'#65928c')
    }else{
      for(let row=0;row<2;row++){
        const y=.77+row*.58
        for(let i=0;i<(compact?3:4);i++){
          const n=compact?3:4,t=.07+i*.87/n
          tile(t,t+.65/n,y+.05,y+.23+(i%3)*.07,[accent,'#b39c75','#85977f','#b07860'][(i+row)%4])
        }
        panel(U(.035),U(.965),y-.04,y+.039,.15,kind==='tools'?'#868e87':paper)
      }
    }
    // Lit transom and diagonal reflection leave the display readable.
    tile(.025,.975,2.22,2.25,'#b9b395',5)
    shape([[.05,1.99],[.08,2.12],[.31,2.12],[.27,1.99]],'#a7b7af')
  }

  for(let j=0;j<count;j++){
    const [name,category,,override]=front[j]
    const style=override||styleFor(name,category),kind=style[0]
    const observed=profile?.tenants.includes(name)
    const [bg,fg,accent,inside]=observed?shopPaint.get(name):style.slice(2)
    const wrap=profile?.corner&&count===2
    const l=wrap&&j===1?-w*.165:-w/2+.1+j*span
    const r=wrap&&j===0?-w*.165:l+span-.045,sw=r-l,mid=(l+r)*.5
    if(observed&&name==='한솥도시락'){
      hansot(mesh,sign,p,panel,l,w/2,true)
      continue
    }
    const leftDoor=(j+Math.floor((b.i||0)%2))%2===0
    const doorSize=Math.min(1.24,sw*.32)
    const dl=leftDoor?l+.09:r-.09-doorSize,dr=dl+doorSize
    const wl=leftDoor?dr+.065:l+.08,wr=leftDoor?r-.08:dl-.065
    panel(l,r,.03,2.64,.016,body||'#d5cbbb')
    panel(l+.033,r-.033,.12,2.57,.040,'#8c9994',6)
    const family=roomFamily(kind),seed=(b.i||0)+j*3
    shopGlass(mesh,p,wl,wr,.30,2.35,.074,inside,family,seed,(wr-wl)/2.65)
    windowReveal(mesh,p,wl,wr,.30,2.35,.074,.169)
    panel(wl,wr,.15,.35,.145,'#717e76')
    if(wr-wl>.55)furnish(kind,wl,wr,accent)
    if(observed&&name==='요넥스'){
      // Two small rackets in the window, in front of the sportswear.
      for(const u of [wl+.388,wr-.381]){
        const rim=(k,t)=>p(u+Math.cos(k*Math.PI/6)*.157*t,1.56+Math.sin(k*Math.PI/6)*.205*t,.172)
        for(let k=0;k<12;k++)mesh.quad(rim(k,1),rim(k+1,1),rim(k+1,.868),rim(k,.868),'#e6e7cd')
        panel(u-.014,u+.014,1.054,1.374,.171,'#dae6d5')
        panel(u-.032,u+.032,1.023,1.195,.172,'#4d605f')
      }
    }
    panel(dl,dr,.11,2.44,.11,'#a9b4ac',6)
    shopGlass(mesh,p,dl+.06,dr-.06,.16,2.36,.143,'#6e7974',family,seed+1)
    panel(dl+.07,dr-.07,.79,.87,.16,'#bfc8b8')
    const handleX=dr-doorSize*.19+.018
    panel(handleX-.018,handleX+.018,.95,1.49,.228,'#d9dacc',6)
    for(const side of [-1,1]){
      const a=handleX+side*.018
      mesh.quad(p(a,.95,.205),p(a,.95,.228),p(a,1.49,.228),p(a,1.49,.205),'#8b958e',6)
    }
    for(const h of [.98,1.46])mesh.quad(p(handleX-.016,h,.15),p(handleX+.016,h,.15),
      p(handleX+.016,h,.207),p(handleX-.016,h,.207),'#7d8580',6)
    panel(l+.06,r-.06,2.41,2.49,.19,'#bcc2b7',6)
    for(const u of [l+.04,r-.04,wl+(wr-wl)*.66])panel(u-.027,u+.027,.20,2.4,.177,'#aaaFA4',6)
    block(mid,2.975,.142,sw,.88,.215,bg)
    panel(l+.02,r-.02,2.545,2.61,.252,accent)
    const len=Math.max(2,Array.from(name).length)
    const labelW=Math.min(sw-.14,Math.max(1.3,len*.61+.14))
    label(mid-labelW/2,mid+labelW/2,2.67,3.27,.256,name,bg,fg)

    // Soft fabric valances on food premises. Shop signs remain above eye level.
    if(observed&&['chicken','salon','fashion'].includes(kind)){
      const a=dl-.063,c=dr+.078
      mesh.quad(p(a,2.58,.078),p(c,2.58,.078),p(c,2.381,.75),p(a,2.381,.75),accent)
      panel(a,c,2.22,2.39,.75,accent)
      panel(a,c,2.222,2.255,.754,'#e0cddd')
      for(const u of [a,c])mesh.tri(p(u,2.22,.75),p(u,2.22,.079),p(u,2.58,.079),accent)
    }else if(['dining','chicken','cafe','pub','grill','grocer'].includes(kind)&&sw>2.7){
      mesh.quad(p(l+.04,2.53,.12),p(r-.04,2.53,.12),p(r-.04,2.37,.73),p(l+.04,2.37,.73),accent)
      panel(l+.04,r-.04,2.22,2.38,.73,accent)
      if(kind==='cafe'||kind==='chicken'){
        for(let i=1;i<5;i++){
          const u=l+i*sw/5,ww=sw*.043
          mesh.quad(p(u,2.54,.12),p(u+ww,2.54,.12),p(u+ww,2.38,.731),p(u,2.38,.731),'#e9dec3')
          panel(u,u+ww,2.22,2.38,.733,'#e9dec3')
        }
      }
    }
    // A low timber A-board is tucked underneath the display, outside the door swing.
    if(!compact&&sw>4.1&&depth>.66&&['cafe','chicken','dining','pub','grill'].includes(kind)){
      const u=leftDoor?wr-.38:wl+.38
      const board=[p(u-.24,.18,.75),p(u+.24,.18,.75),p(u+.24,1.04,.55),p(u-.24,1.04,.55)]
      mesh.quad(...board,'#a38a6d')
      mesh.quad(p(u-.20,.25,.742),p(u+.20,.25,.742),p(u+.20,.98,.572),p(u-.20,.98,.572),'#484e48')
      for(let i=0;i<3;i++)panel(u-.14,u+.11,.47+i*.13,.50+i*.13,.69-i*.027,'#d3c9ac')
    }
  }

  // The floor number sets the sign's real level. Basement and overflow tenants
  // are listed next to the entrance when there is room for a directory.
  const floorH=b.height/Math.max(1,b.floors||1),levels=new Map()
  const directory=ground.slice(limit)
  for(const shop of upper){
    const level=floorOf(shop[2])
    if(level>1&&level<=b.floors&&floorH>=2.2){
      if(!levels.has(level))levels.set(level,[])
      levels.get(level).push(shop)
    }else directory.push(shop)
  }
  for(const [level,rows] of levels){
    const n=Math.min(rows.length,Math.max(1,Math.min(5,Math.floor(w/2.0))))
    const h=Math.min(b.height-.14,(level-1)*floorH+Math.min(1.4,floorH*.4))/height
    const tall=Math.min(.97/height,(h-3.45)*.78)
    if(tall<.39){directory.push(...rows);continue}
    for(let i=0;i<n;i++){
      const [name,cat]=rows[i],[,,bg,fg,accent]=styleFor(name,cat)
      const u0=-w/2+.12+i*(w-.24)/n,u1=-w/2+.12+(i+1)*(w-.24)/n-.035
      block((u0+u1)/2,h-tall/2,.115,u1-u0,tall,.16,bg)
      panel(u0,u1,h-tall,h-tall+.065,.201,accent)
      label(u0+.045,u1-.045,h-tall+.09,h-.034,.205,name,bg,fg)
    }
    directory.push(...rows.slice(n))
  }
  if(directory.length){
    const n=Math.min(directory.length,4),u=w/2-.16,boardW=Math.min(2.55,w*.28)
    for(let i=0;i<n;i++){
      const [name,cat,floor]=directory[i],[,,bg,fg]=styleFor(name,cat),y=1.90-i*.34,fl=floorOf(floor)
      label(u-boardW,u,y,y+.31,.192,(fl<0?'B'+Math.abs(fl):fl+'F')+' '+name,bg,fg)
    }
  }

  const address=typeof b.address==='string'&&b.address.match(/(?:로|길)\s*(\d+(?:-\d+)?)\s*$/)
  if(address&&w>=4.5){
    const l=-w/2+.10
    label(l,l+.49,2.02,2.29,.218,address[1],'#345a83','#f4f1de')
  }

  if(!profile&&depth>.53&&w>4.7&&b.height>4.65){
    const [name,cat,,override]=front[0],[kind,,bg,fg]=override||styleFor(name,cat)
    const words={property:'부동산',fabric:'커튼',salon:'미용',fashion:'의류',sport:'스포츠',tools:'철물',health:'의료',
      cafe:'카페',chicken:'치킨',pub:'주점',grill:'구이',dining:'식당',grocer:'상회',office:'안내',retail:'매장'}
    const u=-w/2+.31,top=Math.min(5.45,b.height-.2)/height,lo=top-.68/height
    block(u,top-.07,.39,.09,.09,.70,'#78817e',6)
    block(u,(top+lo)/2,.58,.17,top-lo,.71,bg)
    for(const side of [-1,1]){
      const pos=(a,h)=>p(u+side*.092,h,.58-side*a)
      sign(pos(-.33,lo+.05),pos(.33,lo+.05),pos(.33,top-.05),pos(-.33,top-.05),words[kind],bg,fg)
    }
    if(!compact&&(!levels.size||w>9)){
      const cx=w*.5-.65,y=Math.min(4.06,b.height-.47)/height
      block(cx,y,.20,.78,.47,.34,'#d2d3c8')
      panel(cx-.27,cx+.12,y-.164,y+.163,.378,'#7e8880')
      for(let i=0;i<4;i++)panel(cx-.27,cx+.12,y-.13+i*.075,y-.105+i*.075,.384,'#b0b6a9')
    }
  }
}
