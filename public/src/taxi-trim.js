// A detachable roof light and door markings on the town taxi's K5 body.
export function buildTaxiTrim(m,sign){
  const yellow='#ffd448',navy='#172e40'
  m.box(0,1.442,.035,.58,.052,.20,navy)
  m.box(0,1.528,.035,.53,.133,.177,yellow,3)
  m.box(0,1.601,.035,.49,.014,.157,'#ffe691',3)
  for(const side of [-1,1]){
    const roof=(x,y)=>[side*x,y,.035+side*.09]
    sign(roof(-.223,1.469),roof(.223,1.469),roof(.223,1.589),roof(-.223,1.589),'TAXI',yellow,navy,true)
    const door=(z,y)=>[side*(.939-.016*z*z),y,side*-z]
    for(const [lo,hi,color] of [[.53,.56,navy],[.56,.69,yellow],[.69,.705,navy]]){
      for(let i=-4;i<4;i++){
        const a=i*.235,b=a+.235
        m.quad(door(a,lo),door(b,lo),door(b,hi),door(a,hi),color)
      }
    }
    const plate=(z,y)=>[side*.945,y,side*-z]
    sign(plate(-.39,.545),plate(.39,.545),plate(.39,.699),plate(-.39,.699),'화순택시',yellow,navy,true)
  }
}
