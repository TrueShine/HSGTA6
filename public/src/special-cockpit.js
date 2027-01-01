import {pose,multiply,clamp} from './math.js'
import {isAircraft,specialFleet} from './fleet.js'
import {buildAircraftCockpit} from './aircraft-cockpit.js'
import {drawFighterCockpit} from './fighter-cockpit.js'
import {buildGroundCockpit} from './ground-cockpit.js'
import {Mesh} from './mesh.js'
import {digitalNumerals,drawDigits} from './cockpit-trim.js'

// These interiors are built in the pilot's eye frame, just like the car interiors.
// Keep a single painted cockpit while switching through the special fleet.
export function drawSpecialCockpit(a,v,seat){
  if(v.type==='fighter')return drawFighterCockpit(a,v,seat)
  const air=isAircraft(v.type),bike=v.type==='bike',key=v.type+v.color+(bike?'-'+(v.outfit||0):'')
  if(a.interior?.key!==key){
    if(a.interior)for(const part of a.interior.parts)a.r.dispose(part)
    const mesh=new Mesh(),build=air?buildAircraftCockpit:buildGroundCockpit
    build(mesh,v.type,v.color,v.outfit)
    const digits=bike?digitalNumerals(.024):[]
    a.interior={key,parts:[mesh,...digits].map(m=>a.r.upload(m))}
  }
  a.r.push(a.interior.parts[0],seat,false)
  if(bike)drawDigits(a.r,seat,a.interior.parts,1,[.037,-.363,-.618],.018,Math.min(999,Math.round(Math.abs(v.speed)*3.6)))
  if(!air)return
  const needle=a.geometry('airspeed',m=>{
    m.beam([0,-.008,0],[0,.041,0],.0022,'#ffb969',3)
    m.box(0,0,.001,.009,.009,.003,'#d9e1df',6)
  })
  const [x,y,z]=v.type==='plane'?[-.015,-.255,-.756]:[0,-.275,-.706]
  const fraction=clamp(Math.abs(v.speed)/specialFleet[v.type].tuning[0],0,1)
  a.r.push(needle,multiply(seat,pose(x,y,z,0,0,2.35-4.7*fraction)),false)
}
