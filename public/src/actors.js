import {pose,multiply,clamp} from './math.js'
import {Mesh} from './mesh.js'
import {buildCar,buildWheel,carSpec} from './vehicles.js'
import {buildBus,buildBusWheel,busSpec} from './buses.js'
import {buildPerson} from './people.js'

export const specs={...carSpec,bus:busSpec}
export const vehicleNames={
  sport:'패스트백',sedan:'세단',compact:'경차',suv:'SUV',truck:'1톤 트럭',bus:'화순 버스'
}
export const paints=['#ff5221','#f2f0e9','#202b36','#2d71b7','#ffd039','#95a6ac','#198269','#993644']
export const paintNames=['감귤','진주','흑연','바다','유채','은빛','청록','체리']

function groundPose(w,x,z,heading,bodyRoll=0,bodyPitch=0){
  const dx=Math.sin(heading),dz=-Math.cos(heading)
  const sx=dx*1.42,sz=dz*1.42
  const front=w.height(x+sx,z+sz),rear=w.height(x-sx,z-sz)
  const pitch=Math.atan((front-rear)/2.84)
  const roll=Math.atan((w.height(x-dz,z+dx)-w.height(x+dz,z-dx))*.5)
  return pose(x,(front+rear)/2+.045,z,heading,pitch+bodyPitch,roll+bodyRoll)
}

export class Actors {
  constructor(r,world,atlas){
    this.r=r;this.w=world;this.atlas=atlas
    this.cache=new Map()
  }
  geometry(key,build) {
    if(!this.cache.has(key)){
      const mesh=new Mesh()
      build(mesh)
      this.cache.set(key,this.r.upload(mesh))
    }
    return this.cache.get(key)
  }
  shadow(model,w,l) {
    const m=this.geometry('shade'+w+'x'+l,m=>{
      const a=w*.68,b=l*.625
      m.quad([-a,.048,b],[a,.048,b],[a,.048,-b],[-a,.048,-b],0,16)
    })
    this.r.contacts.push({model,mesh:m})
  }
  vehicle(v,hero=false,dist=0){
    const {x,z,heading,type,color}=v,spec=specs[type]
    const isBus=type==='bus'
    const key=isBus?'bus'+v.route+v.destination:type+color
    const mesh=this.geometry(key,m=>{
      if(isBus)buildBus(m,v.route||'220',v.destination||'주도리',this.atlas.writer(m,true))
      else buildCar(m,color,type)
    })
    const model=groundPose(this.w,x,z,heading)
    const body=hero?multiply(model,pose(0,0,0,0,v.pitch||0,v.roll||0)):model
    this.r.push(mesh,body,dist<100,v.braking?1:0)
    if(dist<100)this.shadow(model,spec.width,spec.length)
    const wheel=this.geometry(isBus?'buswheel':hero?'wheel':'trafficwheel',m=>isBus?buildBusWheel(m):buildWheel(m,hero))
    for(const side of [-1,1])for(const front of [true,false]){
      const steer=front?(v.steer||0)*.37:0
      const transform=pose(side*spec.track*.5,spec.radius,front?-spec.axleFront:spec.axleRear,steer,-(v.wheel||0),0,spec.radius/.34)
      this.r.push(wheel,multiply(model,transform),dist<65)
    }
  }
  person(v,variant=0,dist=0){
    const hero=variant===0
    const stride=(v.stride||0)>.09?(v.stride>.68?1:.51):0
    const air=(v.jump||0)>.03,frames=hero?32:12
    const frame=stride?Math.round((v.phase||0)/(2*Math.PI)*frames)%frames:0
    const mesh=this.geometry('person'+[variant,frame,stride,air].join('/'),m=>buildPerson(m,frame*2*Math.PI/frames,stride,variant,air))
    const y=this.w.height(v.x,v.z)
    const model=pose(v.x,y+(v.jump||0)+.05,v.z,v.heading)
    this.r.push(mesh,model,dist<90)
    if(dist<60)this.shadow(pose(v.x,y+.035,v.z),.86,.92)
  }
}
