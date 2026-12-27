// SEMAS 2026-09 shop names and addresses, plus February 2025 street observations.
// Keep the observed geometry tied to both the address and a current ground-floor tenant.
const premises=new Map([
  ['광덕로 136',{tenants:['교촌치킨','샴푸보이','예인옷수선'],wall:'#d1c5b6'}],
  ['광덕로 138',{tenants:['한솥도시락'],wall:'#7c4438',brick:true,corner:true}],
  ['광덕로 140',{tenants:['요넥스'],wall:'#d1a198',brick:true}]
])

export function frontageProfile(b){
  if(b.type!=='shop'||b.floors!==2||b.height<6.7||b.clearance<.58)return null
  const profile=premises.get(b.address)
  if(!profile||!b.shops?.some(([name,,floor])=>profile.tenants.includes(name)&&Number(floor||1)===1))return null
  return profile
}

const black='#181a1b',gold='#f4b943',beige='#ddc5a0'
const aluminum='#d7dad7',sill='#a9a9a6'
export const shopPaint=new Map([
  ['한솥도시락',[black,gold,'#b88b58','#685849']],
  ['교촌치킨',['#fff7e8','#4c3629','#836091','#8e7e6b']],
  ['샴푸보이',['#fff9ec','#473348','#79567e','#807573']],
  ['예인옷수선',['#ffefcf','#74384d','#82548c','#95877d']],
  ['요넥스',['#174765','#f1f4ee','#47958e','#76858b']]
])

function upstairs(mesh,b,f,p,panel){
  const e=f.w/2,H=b.height
  const low=b.shops.some(s=>Number(s[2])===2)&&f.nx<-.9?H*.715:H*.587
  const high=H*.9
  const count=Math.max(2,Math.round(f.w/4.45)),span=(f.w-.76)/count
  for(let i=0;i<count;i++){
    const l=-e+.38+i*span+span*.115,r=l+span*.77
    panel(l-.06,r+.06,low-.074,high+.054,.035,'#534d46')
    panel(l,r,low,high,.055,aluminum,6)
    panel(l+.066,r-.066,low+.073,high-.070,.063,'#628089',2)
    const a=l+(r-l)*.333,c=l+(r-l)*.667
    if(i%2===0)panel(l+.09,a-.01,low+.108,high-.16,.071,'#b7b3a3',6)
    for(const u of [a,c])panel(u-.031,u+.031,low,high,.089,aluminum,6)
    panel(l,r,high-.342,high-.285,.091,aluminum,6)
    mesh.obox(...p((l+r)/2,low-.063,.108),r-l+.22,.105,.242,f.rx,f.rz,sill)
  }
}

// Both visible sides of the lunch shop share the same black band and gold lettering.
export function hansot(mesh,sign,p,panel,l,r,west){
  const end=r-l,mid=(l+r)/2
  panel(l,r,.015,2.56,.067,beige)
  const left=l+.13,right=r-end*(west?.185:.24),door=west?Math.min(1.2,end*.19):0
  const span=right-left-door
  panel(left,right,.105,2.485,.079,'#3e3831')
  panel(left+.063,right-.059,.224,2.402,.085,'#526866',2)
  const panes=Math.max(2,Math.round(span/1.32))
  for(let i=0;i<panes;i++){
    const a=left+i*span/panes,d=left+(i+1)*span/panes
    panel(a,a+.058,.137,2.467,.102,'#3b3933')
    panel(a+.061,d,.75,.884,.105,'#a68862')
    if(i%2===0){
      const u=(a+d)/2
      panel(u-.201,u+.201,1.259,1.876,.106,'#f0dec1')
      panel(u-.154,u+.153,1.64,1.784,.107,'#a95c31')
      panel(u-.116,u+.122,1.454,1.502,.107,'#6d643f')
    }
  }
  if(west){
    const a=right-door
    panel(a-.04,a+.035,.101,2.474,.126,'#35332e')
    panel(right-.222,right-.181,.87,1.52,.142,aluminum,6)
    sign(p(a+.08,1.69,.145),p(right-.089,1.69,.145),p(right-.089,1.97,.145),p(a+.08,1.97,.145),
      '한솥도시락',black,gold)
  }
  for(let i=1;i<5;i++){
    const u=right+(r-right)*i/5
    panel(u,u+.017,.06,2.483,.076,'#ab9173')
  }
  panel(l,r,.04,.145,.158,'#61564c')
  panel(l,r,2.484,3.525,.34,black)
  mesh.quad(p(l,3.525,.34),p(r,3.525,.34),p(r,3.525,0),p(l,3.525,0),'#343334')
  mesh.quad(p(l,2.484,0),p(r,2.484,0),p(r,2.484,.34),p(l,2.484,.34),'#282624')
  const label=Math.min(end*.44,2.58)
  sign(p(mid-label,2.55,.35),p(mid+label,2.55,.35),p(mid+label,3.458,.35),p(mid-label,3.458,.35),
    '한솥',black,gold)
}

// Draw a complete wall where the generic material would add windows behind the fascia.
export function observedWall(mesh,sign,b,f,profile){
  const {x,z,rx,rz,nx,nz,w}=f,e=w/2
  const west=nx<-.9,south=nz>.9
  if(w<7||w>26||!(west||south))return false
  const p=(u,h,v)=>[x+rx*u+nx*v,b.y+h,z+rz*u+nz*v]
  const panel=(a,c,h,k,v,col,mat=0)=>mesh.quad(p(a,h,v),p(c,h,v),p(c,k,v),p(a,k,v),col,mat)
  mesh.quad(p(-e,0,0),p(e,0,0),p(e,b.height,0),p(-e,b.height,0),profile.wall,profile.brick?18:14,w,b.height)
  upstairs(mesh,b,f,p,panel)
  if(south&&profile.corner){
    const right=-e+w*.743
    hansot(mesh,sign,p,panel,-e,right,false)
    // A miter at the southwest corner closes the two projecting fascia boards.
    mesh.obox(...p(-e-.163,3.004,.162),.363,1.043,.356,rx,rz,black,0,true)
    mesh.obox(...p(right,3.004,.17),.05,1.043,.34,rx,rz,black)
    panel(right+.345,e-.434,.088,2.546,.028,'#61534a')
    panel(right+.441,e-.53,.19,2.46,.046,'#526467',2)
    const u=(right+e)/2
    panel(u-.029,u+.029,.12,2.5,.055,sill,6)
  }else if(south){
    const count=Math.max(2,Math.round(w/4.85))
    for(let i=0;i<count;i++){
      const u=-e+w*(i+.5)/count,d=w/count*.31
      panel(u-d,u+d,.736,2.591,.045,aluminum,6)
      panel(u-d+.091,u+d-.091,.827,2.497,.054,'#5d777a',2)
      panel(u-.039,u+.039,.743,2.57,.069,sill,6)
    }
  }
  return true
}
