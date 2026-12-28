import {hyundaiSedans} from './hyundai-sedans.js'
import {koreanSuvs} from './korean-suvs.js'
import {urbanCars} from './urban-cars.js'
import {casper} from './casper.js'
import {koreanTrucks} from './korean-trucks.js'
import {britishGrand} from './british-grand.js'
import {trackSpecials} from './track-specials.js'
import {italianExotics} from './italian-exotics.js'
import {teslaCars} from './tesla.js'
import {koreanElectric} from './korean-electric.js'
import {hypercars} from './hypercars.js'
import {m4} from './m4.js'
import {roadster} from './roadster.js'
import {showCars} from './show-cars.js'
import {aircraft} from './aircraft-models.js'
import {groundSpecials} from './special-ground.js'
import {convertibles} from './convertibles.js'

// Geometry, dimensions, plate locations and driving parameters travel together.
export const regularFleet={m4,...hyundaiSedans,...koreanSuvs,...urbanCars,casper,...koreanTrucks,...teslaCars,...koreanElectric}
export const exotics={...italianExotics,...trackSpecials,...britishGrand,...hypercars}
export const isExotic=type=>Object.hasOwn(exotics,type)
// The demonstration car has its own bay at the circuit, outside the commuter pool.
export const fleet={roadster,...showCars,...regularFleet,...exotics,...convertibles}
export const specialFleet={...aircraft,...groundSpecials}
export const isAircraft=id=>Object.hasOwn(aircraft,id)
export const isSpecial=id=>Object.hasOwn(specialFleet,id)
export const isConvertible=id=>Object.hasOwn(convertibles,id)
export const canLoop=id=>!isSpecial(id)||id==='bike'
export const vehicleField=field=>Object.fromEntries(Object.entries({...fleet,...specialFleet}).map(([id,car])=>[id,car[field]]))
// Inverter pitch, rotor pitch and relative volume. Presence in this table also
// controls the electric plates, drive indicator and garage filter.
export const motors={ioniq5:[19,6.9,.55],ev6:[22,6.9,.55],ioniq6:[18,6.5,.46],ev9:[16,5.6,.52],
  cybercab:[21,7.6,.48],cybertruck:[16,6.1,.62],semi:[10,4.3,.7],
  model3:[20,7.6,.48],modely:[18.5,7.1,.49],roadster:[15.5,8.8,.83],taycan:[14,8.4,.84],nevera:[17,9.1,.89]}
export const electricCar=type=>Object.hasOwn(motors,type)
export const flatbed=type=>type==='porter'||type==='bongo'
