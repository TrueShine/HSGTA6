import {vehicleField,electricCar,flatbed} from './fleet.js'

// Per-session non-repeating game registrations. A mixed-radix counter needs no set of past vehicles.
const privateLetters='가나다라마거너더러머버서어저고노도로모보소오조구누두루무부수우주'
const privateTypes={
  passenger:{start:100,count:600,letters:privateLetters},old:{start:1,count:69,letters:privateLetters},
  cargo:{start:800,count:180,letters:privateLetters},police:{start:998,count:2,letters:privateLetters}
}
const categories={...privateTypes,전남:{start:70,count:10,letters:'바사아자'},광주:{start:70,count:10,letters:'바사아자'}}
const counters=new Map()

export function registrationFor(type,route='',police=false) {
  const isBus=type==='bus'&&!police
  const family=police?'police':isBus?(['228','1003'].includes(String(route))?'광주':'전남')
    :type==='rexton'||type==='truck'||flatbed(type)?'cargo':type==='morning'||type==='sportage'?'old':'passenger'
  const {start,count,letters}=categories[family]
  const capacity=count*letters.length*9000
  let state=counters.get(family)
  if(!state){state={issued:0,offset:Math.floor(Math.random()*capacity)};counters.set(family,state)}
  if(state.issued>=capacity)throw new RangeError('차종의 게임용 등록번호가 모두 발급됐습니다.')
  // 7919 is coprime to each category size, so every combination occurs once.
  const index=(state.offset+state.issued++*7919)%capacity
  // Each lower digit group rotates the next, so nearby cars don't all share a letter.
  // Given the suffix and series these rotations remain reversible and unique.
  const suffix=index%9000,code=(Math.floor(index/9000)+37*suffix)%count
  const series=String(start+code).padStart(2,'0')
  const letter=letters[(Math.floor(index/(9000*count))+17*suffix+13*code)%letters.length]
  return (isBus?family+' ':'')+series+letter+' '+(1000+index%9000)
}

// Centres of the existing physical plate faces (front Y/Z, rear Y/Z).
const faces={
  ...vehicleField('plates'),
  sport:[.500,-2.4825,.449,2.4825],morning:[.411,-1.8275,.433,1.8275],
  x5:[.550,-2.466,.833,2.466],countryman:[.491,-2.1485,.735,2.1485],
  sportage:[.571,-2.238,.756,2.238],rexton:[.587,-2.5775,.535,2.5775],
  sedan:[.545,-2.382,.533,2.382],compact:[.545,-1.887,.533,1.887],
  suv:[.638,-2.427,.622,2.427],truck:[.583,-2.272,.618,2.348],
  bus:[.6695,-5.394,.743,5.396]
}
export function buildPlates(m,atlas,type,registration) {
  if(!registration)return
  const [fy,fz,ry,rz]=faces[type]||faces.sedan
  for(const [dir,y,z] of [[-1,fy,fz],[1,ry,rz]]) {
    const point=(u,v)=>[dir*(u-.5)*.520,y+(.5-v)*.110,z+dir*.005]
    atlas.plate(m,registration,point,electricCar(type))
  }
}
