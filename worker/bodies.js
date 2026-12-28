// Build-time input. Ship dimensions and inertia, without the mesh generators.
import {specs} from '../public/src/actors.js'
import {mass} from '../public/src/impact.js'

const heights={bus:3.4,truck:2.05,suv:1.76,x5:1.76,sportage:1.65}
export const bodies=Object.fromEntries(Object.entries(specs).map(([type,s])=>{
  const {width,length}=s,kg=mass[type],height=('height' in s?s.height:undefined)??heights[type]??1.52
  if(!(width>0&&length>0&&kg>0))throw Error('Incomplete vehicle physics for '+type)
  return [type,{width,length,height,kg,inertia:kg*(width*width+length*length)/12}]
}))
