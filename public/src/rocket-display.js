import {pose,distance} from './math.js'
import {buildProp} from './roadster-props.js'
import {buildRocketStage} from './rocket-scenery.js'
import {lineup,ramp} from './rocket-pad.js'

// The two saloons use their normal vehicle models. The three show-only
// obstacles use dedicated meshes and never enter the traffic pool.
export function drawRocketStage(actors,p){
  if(distance(p,ramp)>380)return
  const {r,w,atlas}=actors
  r.push(actors.geometry('rocket-stage',m=>buildRocketStage(m,w,atlas.writer(m))))
  for(const v of lineup){
    const d=distance(p,v)
    if(d>210)continue
    if(v.type==='model3'||v.type==='modely'){
      actors.vehicle(v,false,d)
      continue
    }
    const model=pose(v.x,w.height(v.x,v.z)+.045,v.z)
    const key='show-'+v.type
    r.push(actors.geometry(key,m=>buildProp(m,v.type),key),model,d<100)
    if(d<100)actors.shadow(model,v.width,v.length)
  }
}
