// The collection belongs to this browser. Only a successful boarding can add a car.
import {exotics,isExotic} from './fleet.js'
import {distance,pick} from './math.js'

const saveKey='hs-drive-collection-v1'
const models=Object.keys(exotics)
export const collectionSize=models.length
export const fullName=id=>exotics[id].make+' '+exotics[id].name

export class Discoveries {
  constructor(random=Math.random,storage=undefined){
    this.random=random
    this.found=new Map()
    try{
      this.storage=storage===undefined?globalThis.localStorage:storage
      const saved=JSON.parse(this.storage?.getItem(saveKey)||'{}')
      for(const id of models){
        const color=saved?.[id]
        if(typeof color==='string'&&/^#[a-f0-9]{6}$/i.test(color))this.found.set(id,color)
      }
    }catch{} // Play and collect for this session even with local storage disabled.
    this.active=null
    this.previous=''
    this.wait=8+random()*36
    this.idle=0
  }
  available(id){return !isExotic(id)||this.found.has(id)}
  collect(car){
    if(this.active===car)this.clear()
    if(!isExotic(car.type)||this.found.has(car.type))return false
    this.found.set(car.type,car.color)
    try{this.storage?.setItem(saveKey,JSON.stringify(Object.fromEntries(this.found)))}catch{}
    return true
  }
  clear(){
    if(!this.active)return
    this.active=null
    this.idle=0
    this.wait=40+this.random()*56
  }
  choose(){
    const choices=models.filter(id=>id!==this.previous)
    const newOnes=choices.filter(id=>!this.found.has(id))
    return pick(newOnes.length&&this.random()<.85?newOnes:choices,this.random)
  }
  // Use simulation time so the clock freezes with the game. A quick drive
  // covers more ground, but parking the player also lets a car come to them.
  update(traffic,player,dt){
    if(this.active){
      const v=this.active
      const range=distance(v,player)
      this.idle=range>155?this.idle+dt:0
      if(v.done||!traffic.cars.includes(v)&&!traffic.parked.includes(v)||this.idle>18)this.clear()
      return
    }
    this.wait-=dt*(1+Math.min(.6,Math.abs(player.speed||0)/40))
    if(this.wait>0||player.pursuit?.level)return
    const id=this.choose()
    const car=traffic.spawnRare(player,id,this.random)
    if(!car){this.wait=4+this.random()*4;return}
    this.previous=id
    this.active=car
  }
  canHail(player){
    const v=this.active
    return !!(v?.path&&!v.done&&!v.impact&&Math.abs((v.lift||0)-(player.lift||0))<2.4&&distance(v,player)<85)
  }
  hail(player){
    if(!this.canHail(player))return false
    this.active.pullOver=20
    return true
  }
}
