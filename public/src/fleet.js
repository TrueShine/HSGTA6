import {hyundaiSedans} from './hyundai-sedans.js'
import {koreanSuvs} from './korean-suvs.js'
import {urbanCars} from './urban-cars.js'
import {casper} from './casper.js'
import {koreanTrucks} from './korean-trucks.js'

// Geometry, dimensions, plate locations and driving parameters travel together.
export const fleet={...hyundaiSedans,...koreanSuvs,...urbanCars,casper,...koreanTrucks}
export const vehicleField=field=>Object.fromEntries(Object.entries(fleet).map(([id,car])=>[id,car[field]]))
export const electricCar=type=>type==='ioniq5'||type==='ev6'
export const flatbed=type=>type==='porter'||type==='bongo'
