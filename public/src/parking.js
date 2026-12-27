// Game parking bays outside the carriageways. The church register lists eight spaces.
export const bays=[
  {x:1119.4,z:330.25,heading:Math.PI,type:'suv',length:6.4},
  {x:1119.4,z:323.6,heading:Math.PI,type:'morning',length:6.4},
  ...['countryman','sportage','rexton','morning','x5'].map((type,i)=>({
    x:[-99,-82,-75,-19,18][i],z:770.16+([-99,-82,-75,-19,18][i]+43)*.009,
    heading:-Math.PI/2+.009,type,length:6.3
  })),
  ...['sport',null,'x5','morning',null,'sportage'].map((type,i)=>({
    x:-171.55+i*2.65,z:616.25,heading:i%2?Math.PI:0,type,length:5.3
  })),
  {x:-152.7,z:634.4,heading:Math.PI/2,type:'countryman',length:5.3},
  {x:-152.7,z:637.05,heading:Math.PI/2,type:null,length:5.3}
]

export function paintParking(g,x,z,r){
  if(Math.abs(x+162)<r+21&&Math.abs(z-633)<r+27){
    g.fillStyle='#9f9d94'
    g.beginPath();g.moveTo(-181,611);g.lineTo(-144,611);g.lineTo(-144,644)
    g.lineTo(-152,651);g.lineTo(-180,660);g.closePath();g.fill()
  }
  if(Math.abs(x-1119)<r+4&&Math.abs(z-327)<r+10){
    g.fillStyle='#9b9c99';g.fillRect(1117.15,319,4.25,17.1)
  }
  if(Math.abs(x+43)<r+14&&Math.abs(z-766)<r+11){
    g.fillStyle='#a7a29b';g.fillRect(-54.2,755.1,22.1,17.4)
    // Leave room for the two gate lanes. The public-street crossing is drawn
    // after the mapped driveway by roadArt, so its stripes remain visible.
    g.fillStyle='#92928d';g.fillRect(-49.15,755.1,12.85,17.0)
  }
  for(const bay of bays){
    if(Math.abs(x-bay.x)>r+4||Math.abs(z-bay.z)>r+4)continue
    g.save();g.translate(bay.x,bay.z);g.rotate(-bay.heading)
    g.lineWidth=.095;g.strokeStyle='#e9e6d8';g.strokeRect(-1.30,-bay.length/2,2.6,bay.length)
    g.restore()
  }
}
