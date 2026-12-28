// Local metres, with +Z towards the apron. Each model can be cached in one draw.
const zinc='#9eafb0',steel='#51626b',graphite='#354650'
const enamel='#e8e7d9',teal='#376368',ochre='#edab44',lamp='#fff2ca'
const windowGlass='#64929c',concrete='#a5a79d'

function frontPanel(m,left,bottom,right,top,z,color,material=0){
  m.quad([left,bottom,z],[right,bottom,z],[right,top,z],[left,top,z],color,material)
}

// A wing flanking a single runway stripe lets the hangar be read from the air.
function wingMark(m,x,y,z){
  for(const side of [-1,1]){
    const at=(u,v)=>[x+u*side,y+v,z]
    const stripe=(a,b,c,d,color)=>side>0?m.quad(d,c,b,a,color):m.quad(a,b,c,d,color)
    stripe(at(.14,.20),at(1.02,.47),at(.78,.07),at(.14,-.065),enamel)
    stripe(at(.14,-.15),at(.66,-.02),at(.49,-.24),at(.14,-.33),ochre)
  }
  frontPanel(m,x-.08,y-.39,x+.08,y+.34,z,enamel)
}

export function buildHangar(m){
  const eave=5.55,ridge=7.12,half=11.8,depth=7.85
  m.box(0,.10,0,24.1,.20,16.15,concrete)
  m.box(0,(eave+.2)/2,0,half*2,eave-.2,depth*2,'#a8b6b5')
  // Sloping roof and full gable end caps keep the shed closed from above.
  for(const side of [-1,1]){
    const x=side*12.16
    m.quad([0,ridge,-8.10*side],[0,ridge,8.10*side],[x,eave+.04,8.10*side],[x,eave+.04,-8.10*side],zinc,6)
    m.box(x,eave,0,.15,.18,16.30,steel,6)
    m.tri([-half*side,eave,depth*side],[half*side,eave,depth*side],[0,ridge,depth*side],teal)
    m.beam([x,eave-.015,8.13],[0,ridge,8.13],.075,enamel,6)
    m.beam([x,eave-.015,-8.13],[0,ridge,-8.13],.075,enamel,6)
    for(let z=-7.42;z<8;z+=1.56)m.beam([.04*side,ridge+.01,z],[x,eave+.06,z],.025,steel,6)
    // Steel collar, clerestory windows and downpipes around the side.
    m.box(side*(half+.03),2.97,0,.06,.28,15.59,teal)
    for(let j=0;j<5;j++){
      const z=-6.15+j*3.03
      m.box(side*(half+.05),3.91,z,.08,1.06,2.19,graphite)
      for(const offset of [-.52,.52]){
        m.box(side*(half+.10),3.92,z+offset,.045,.82,.93,windowGlass,2)
      }
    }
    for(const z of [-7.27,7.08])m.box(side*(half+.15),2.88,z,.17,5.25,.14,zinc,6)
  }
  // Closed sliding doors. Recessed glazing, guide rail, latches and tall stiffeners.
  m.box(0,2.82,depth+.035,18.95,5.20,.07,graphite)
  for(const side of [-1,1]){
    const x=side*4.62,z=depth+.105
    m.box(x,2.79,z,9.14,5.02,.13,'#cdd7d2')
    for(let i=0;i<7;i++){
      const u=side*(.44+i*1.33)
      m.box(u,2.81,z+.082,.072,4.90,.04,zinc,6)
    }
    m.box(x,3.77,z+.09,8.9,.79,.12,graphite)
    for(let i=0;i<5;i++){
      const u=side*(.94+i*1.78)
      frontPanel(m,u-.82,3.46,u+.82,4.07,z+.157,'#7399a0',2)
    }
    m.box(x,1.06,z+.108,9.12,.22,.038,teal)
    m.box(side*.20,1.4,z+.20,.065,.33,.07,graphite,6)
    m.box(side*9.64,2.79,depth+.05,.25,5.34,.22,enamel)
    m.box(side*9.91,4.67,depth+.13,.40,.19,.18,steel)
    m.box(side*9.91,4.66,depth+.235,.30,.12,.045,lamp,5)
  }
  m.box(0,5.44,depth+.12,19.63,.16,.28,steel,6)
  wingMark(m,0,6.06,depth+.035)
  // Walk-in door, card reader, service handcart and wheel chocks.
  m.box(10.64,1.32,depth+.07,1.12,2.25,.12,graphite)
  m.box(10.64,1.32,depth+.14,.96,2.09,.07,teal)
  frontPanel(m,10.35,1.42,10.92,2.13,depth+.181,windowGlass,2)
  m.box(10.97,1.2,depth+.20,.06,.20,.08,zinc,6)
  m.box(11.41,1.46,depth+.09,.13,.22,.10,steel)
  m.box(-10.62,.64,depth+.08,1.36,.81,.33,ochre)
  m.box(-10.62,.98,depth+.24,1.22,.11,.11,graphite)
  for(const x of [-11.10,-10.12])m.box(x,.29,depth+.17,.20,.23,.25,graphite)
}

function octagon(half,cut,height){
  return [[-half+cut,height,half],[half-cut,height,half],[half,height,half-cut],
    [half,height,-half+cut],[half-cut,height,-half],[-half+cut,height,-half],
    [-half,height,-half+cut],[-half,height,half-cut]]
}

function octagonalBand(m,lower,upper,color,material){
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    m.quad(lower[i],lower[j],upper[j],upper[i],color,material)
  }
}

export function buildTower(m){
  m.box(0,.11,0,5.36,.22,5.32,concrete)
  m.box(0,2.45,0,4.54,4.50,4.44,enamel)
  m.box(0,1.03,0,4.59,.25,4.49,teal)
  m.box(0,1.67,2.245,1.18,2.65,.09,graphite)
  m.box(0,1.67,2.33,1.04,2.44,.10,teal)
  frontPanel(m,-.39,1.54,.39,2.66,2.39,windowGlass,2)
  m.box(.39,1.33,2.42,.06,.28,.08,zinc,6)
  m.box(0,.33,2.55,1.72,.22,.72,concrete)
  m.box(0,.11,2.94,1.85,.22,.76,concrete)
  for(const x of [-1.46,1.46]){
    m.box(x,3.58,2.26,.97,1.08,.1,graphite)
    frontPanel(m,x-.42,3.10,x+.42,4.03,2.32,windowGlass,2)
  }
  for(const side of [-1,1]){
    for(const z of [-.94,.94]){
      m.box(side*2.30,2.76,z,.11,1.37,1.36,graphite)
      m.box(side*2.37,2.76,z,.045,1.21,1.19,windowGlass,2)
    }
  }

  // Panoramic canted glass above the narrower shaft and wraparound catwalk.
  const balcony=octagon(3.38,.90,4.85),rail=octagon(3.30,.88,5.64)
  octagonalBand(m,octagon(3.38,.90,4.55),balcony,steel,6)
  const sill=octagon(2.72,.81,5.66),upper=octagon(3.0,.92,7.70)
  octagonalBand(m,octagon(2.62,.78,4.84),sill,teal,0)
  octagonalBand(m,sill,upper,windowGlass,2)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    m.tri([0,4.85,0],balcony[i],balcony[j],zinc,6)
    m.beam(rail[i],rail[j],.046,zinc,6)
    m.beam(balcony[i],rail[i],.044,zinc,6)
    m.beam(sill[i],upper[i],.078,graphite,6)
    m.beam(sill[i],sill[j],.061,steel,6)
    if(!(i%2)){
      const midpoint=(a,b)=>a.map((v,k)=>(v+b[k])*.5)
      m.beam(midpoint(sill[i],sill[j]),midpoint(upper[i],upper[j]),.044,graphite,6)
      m.beam(midpoint(balcony[i],balcony[j]),midpoint(rail[i],rail[j]),.035,zinc,6)
    }
  }
  const cap=octagon(3.44,1.02,8.02),crown=octagon(2.81,.82,8.29)
  octagonalBand(m,octagon(3.44,1.02,7.70),cap,graphite,6)
  octagonalBand(m,cap,crown,zinc,6)
  for(let i=0;i<8;i++)m.tri([0,8.29,0],crown[i],crown[(i+1)%8],zinc,6)
  for(const x of [-1.35,1.35])m.box(x,7.85,3.455,.26,.13,.10,lamp,5)
  m.box(-1.15,8.48,-.88,.36,.38,.36,graphite,6)
  m.beam([-1.15,8.56,-.88],[-1.15,9.89,-.88],.035,zinc,6)
  for(const h of [9.23,9.54])m.beam([-1.52,h,-.88],[-.78,h,-.88],.022,steel,6)
  m.box(.95,8.43,.42,.30,.28,.30,graphite,6)
  m.box(.95,8.65,.42,.19,.20,.19,'#fa754a',5)
  // Yellow emergency cabinet beside the service entrance.
  m.box(-1.75,.92,2.29,.57,1.05,.22,ochre)
  m.box(-1.75,1.20,2.424,.30,.11,.046,graphite)
}

export function buildWindsock(m){
  m.box(0,.10,0,.91,.2,.91,concrete)
  m.box(0,.26,0,.35,.13,.35,graphite,6)
  m.beam([0,.27,0],[0,4.99,0],.057,zinc,6)
  for(const y of [1.18,2.05,2.92])m.box(0,y,0,.118,.41,.118,enamel)
  m.box(0,4.67,0,.18,.48,.17,ochre)
  // Fabric hangs from a bridle, bends under its own weight and is open at both ends.
  const rings=[[.45,4.57,.42,0],[1.02,4.56,.378,.015],[1.58,4.48,.32,.047],
    [2.12,4.34,.255,.085],[2.64,4.18,.193,.14],[3.12,4.02,.13,.21]]
  const point=(i,k)=>{
    const [x,y,r,z]=rings[i],a=k*Math.PI/6
    return [x,y+Math.cos(a)*r,z+Math.sin(a)*r]
  }
  for(let i=0;i<rings.length-1;i++)for(let k=0;k<12;k++){
    m.quad(point(i,k),point(i,k+1),point(i+1,k+1),point(i+1,k),i%2?enamel:'#f06d30')
  }
  for(let k=0;k<12;k++)m.beam(point(0,k),point(0,k+1),.014,zinc,6)
  for(const k of [1,5,9])m.beam([0,4.7,0],point(0,k),.009,graphite,6)
  m.beam([0,5,0],[0,5.24,0],.022,steel,6)
  m.beam([-.44,5.10,0],[.41,5.10,0],.021,steel,6)
  m.tri([-.56,5.10,0],[-.30,5.20,0],[-.30,5.0,0],ochre)
  m.quad([.21,5.08,0],[.49,5.06,0],[.49,5.29,0],[.21,5.16,0],teal)
}
