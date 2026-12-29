import {flatbed,fleet} from './fleet.js'

// A tune belongs to a physical vehicle. Only explicit garage saves write a
// favourite for that model. Borrowing someone else's car never replaces it.
export const canTune=id=>id!=='semi'&&!flatbed(id)&&
  (Object.hasOwn(fleet,id)||['sport','sedan','compact','suv','x5','countryman','rexton','sportage','morning'].includes(id))

const fields={rim:[0,3],aero:[2,2],wrap:[4,3],glow:[6,4],engine:[9,3],brake:[11,3],tires:[13,3],boost:[15,3]}
export const validTune=n=>Number.isInteger(n)&&n>=0&&n<131072&&(n>>2&3)<3&&(n>>6&7)<5
export const normalizeTune=n=>validTune(n)?n:0
export function tunePart(n,key,value){
  const [shift,max]=fields[key]
  if(!Number.isInteger(value)||value<0||value>max)return n
  return n&~((max===4?7:3)<<shift)|value<<shift
}
export function tuneParts(value){
  const n=normalizeTune(value)
  return {rim:n&3,aero:n>>2&3,wrap:n>>4&3,glow:n>>6&7,
    engine:n>>9&3,brake:n>>11&3,tires:n>>13&3,boost:n>>15&3}
}
export const glowColors=['','#4ae4ff','#c589ff','#ff8b35','#a9ef46']
const storageKey='hs-garage-v1'
const validColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)
export class GaragePreferences{
  constructor(storage=undefined){
    this.cars=new Map()
    try{
      this.storage=storage===undefined?globalThis.window?.localStorage:storage
      const saved=JSON.parse(this.storage?.getItem(storageKey)||'{}')
      for(const [id,car] of Object.entries(saved)){
        if(canTune(id)&&validColor(car?.color)&&validTune(car?.tune))
          this.cars.set(id,{color:car.color,tune:car.tune})
      }
    }catch{}
  }
  get(id){return this.cars.get(id)}
  save(id,color,tune){
    if(!canTune(id)||!validColor(color)||!validTune(tune))return false
    this.cars.set(id,{color,tune})
    try{
      if(!this.storage)return false
      this.storage.setItem(storageKey,JSON.stringify(Object.fromEntries(this.cars)))
      return true
    }catch{return false}
  }
}
export const garagePreferences=new GaragePreferences()
