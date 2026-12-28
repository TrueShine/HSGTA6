// Drivable versions of the demonstration vehicles. Dimensions follow the meshes;
// acceleration, mass and handling are game tuning in the same units as the fleet.
import {buildShowBody} from './roadster-props.js'
export {buildShowWheel} from './roadster-props.js'

function car(type,name,year,spec,plates,tuning,mass,hood){
  return {name,make:'테슬라',year,spec,plates,tuning,mass,hood,build(m,color){
    buildShowBody(m,type,color)
    for(const [y,z] of [[plates[0],plates[1]],[plates[2],plates[3]]]){
      const side=Math.sign(z)
      m.box(0,y,z-side*.015,.54,.134,.026,'#31373a')
      m.box(0,y,z-side*.002,.52,.112,.003,'#eeede6')
    }
  }}
}
export const showCars={
  cybercab:car('cybercab','사이버캡','2024 · 시연형',
    {length:4.48,width:1.89,height:1.448,axleFront:1.40,axleRear:1.41,track:1.590,radius:.338},
    [.416,-2.273,.60,2.270],[47,6.4,1.05],1620,1.39),
  cybertruck:car('cybertruck','사이버트럭','2024 · 픽업',
    {length:5.694,width:2.062,height:1.806,axleFront:1.81,axleRear:1.82,track:1.872,radius:.434},
    [.448,-2.879,.607,2.872],[50,7.25,.84],3100,1.69),
  semi:car('semi','세미','2022 · 전기 트랙터',
    {length:7.24,width:2.524,height:3.790,axleFront:2.19,axleRear:2.74,extraRearAxles:[1.445],track:2.122,radius:.479},
    [.529,-3.643,.56,3.622],[31,3.25,.68],9400,2.57)
}
