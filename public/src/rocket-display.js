import {distance} from './math.js'
import {buildRocketStage} from './rocket-scenery.js'
import {ramp} from './rocket-pad.js'

// Traffic owns the cars so the contact patch moves with each loaner.
export function drawRocketStage(actors,p){
  if(distance(p,ramp)>380)return
  const {r,w,atlas}=actors
  r.push(actors.geometry('rocket-stage',m=>buildRocketStage(m,w,atlas.writer(m))))
}
