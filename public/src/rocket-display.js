import {distance} from './math.js'
import {buildRocketStage} from './rocket-scenery.js'
import {buildLoop} from './loop-scenery.js'
import {loop} from './loop.js'
import {ramp} from './rocket-pad.js'

// Traffic owns the cars so the contact patch moves with each loaner.
export function drawRocketStage(actors,p){
  const {r,w,atlas}=actors
  if(distance(p,loop)<480)
    r.push(actors.geometry('vertical-loop',m=>buildLoop(m,w,atlas.writer(m))))
  if(distance(p,ramp)<380)r.push(actors.geometry('rocket-stage',m=>buildRocketStage(m,w,atlas.writer(m))))
}
