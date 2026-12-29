import {specs,paints} from './actors.js'
import {flatbed} from './fleet.js'

const boardingSpeed=1.35
const rememberedLimit=8

export function distanceToDoor(driver,car) {
  const spec=specs[car?.type]
  if(!spec||Math.abs((driver.lift||0)-(car.lift||0))>=2.4||car.impact||car.done||Math.abs(car.speed||0)>boardingSpeed) return Infinity
  const dx=driver.x-car.x,dz=driver.z-car.z
  if(Math.abs(dx)>8||Math.abs(dz)>8) return Infinity
  const heading=car.heading||0,c=Math.cos(heading),s=Math.sin(heading)
  const along=dx*s-dz*c,side=dx*c+dz*s
  if(car.type==='bus') {
    // The front boarding door and the exit door both open on the curb side.
    const curb=Math.abs(side-spec.width/2)
    const doorway=Math.min(Math.abs(along-4.08),Math.abs(along+1.28))
    return Math.hypot(curb,Math.max(0,doorway-.80))
  }
  // The usable door sill spans both rows in ordinary passenger vehicles.
  const cab=flatbed(car.type)||car.type==='truck'
  const length=cab?.68:car.type==='rexton'?1.13:spec.length*.32
  const center=cab?spec.axleFront:car.type==='rexton'?.55:.15
  return Math.hypot(Math.abs(Math.abs(side)-spec.width/2),Math.max(0,Math.abs(along-center)-length))
}

function available(driver,v) {
  if(!v||!driver.walking||driver.impact||v.impact||v.wreck)return false
  if(v===driver.car || driver.traffic?.parked?.includes(v))return true
  const t=driver.traffic
  if(!t?.near?.includes(v))return false
  if(!Array.isArray(t.cars)&&!Array.isArray(t.buses))return true
  return Boolean(t.cars?.includes(v)||t.buses?.includes(v)||t.patrolCars?.includes(v))
}

export function nearestVehicle(driver) {
  if(!driver.walking||driver.impact)return null
  const own=driver.car,t=driver.traffic
  // The usual exit position leaves the driver beside the original door.
  let chosen=null,best=2.4
  for(const car of new Set([own,...(t?.parked||[]),...(t?.near||[])])) {
    if(!available(driver,car))continue
    const d=distanceToDoor(driver,car)
    const bias=car===own?.14:0
    if(d<=2.4&&d-bias<=best){best=d-bias;chosen=car}
  }
  return chosen
}

function remove(list,value) {
  if(!Array.isArray(list))return
  for(let i=list.length-1;i>=0;i--)if(list[i]===value)list.splice(i,1)
}

function keepPrevious(traffic,car) {
  if(!traffic||!car)return
  const saved=traffic.userParked??=[],parked=traffic.parked??=[]
  remove(saved,car);remove(parked,car)
  car.speed=0
  saved.push(car);parked.push(car)
  while(saved.length>rememberedLimit) {
    const oldest=saved.shift()
    remove(parked,oldest)
  }
}

export function boardVehicle(driver,target) {
  // Revalidate because a nearby NPC or a generated parking spot may have changed.
  if(!available(driver,target)||distanceToDoor(driver,target)>2.4)return false
  const old=driver.car,t=driver.traffic
  if(t) {
    for(const list of [t.parked,t.forecourt,t.userParked,t.cars,t.buses,t.near,t.patrolCars])remove(list,target)
    if(old&&old!==target)keepPrevious(t,old)
  }
  const {x,z}=target,heading=target.heading||0
  Object.assign(driver,{
    x,z,heading,roof:target.roof||null,lift:target.lift||0,y:driver.w.height(x,z)+(target.lift||0),type:target.type,registration:target.registration,
    showSlot:target.showSlot,patrol:!!target.patrol,siren:false,taxi:!!target.taxi,
    tune:target.tune||0,departed:false,parkResult:null,
    canopy:target.canopy||0,canopyTarget:target.canopyTarget||0,
    smoking:!!target.smoking,crush:target.crush||0,ignition:target.ignition||0,wreck:null,
    color:target.color??paints[0],route:target.route??(target.type==='bus'?'220':''),
    destination:target.destination??'',damage:Array.from(target.damage||[]).slice(-16),
    wheel:target.wheel||0,rearWheel:target.rearWheel||0,boost:target.boost??1,car:null,walking:false,
    speed:0,lateral:0,roll:0,pitch:0,steer:0,jump:0,vy:0,skid:0,stride:0,strike:0,
    throttle:0,braking:false,boosting:false,impact:null,lastSafe:target.roof?driver.lastSafe:{x,z,heading,lift:target.lift||0}
  })
  return true
}
