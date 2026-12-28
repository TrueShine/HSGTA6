import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver} from '../public/src/driver.js'
import {Online} from '../public/src/online.js'
import {SharedRides} from '../public/src/rides.js'
import {Traffic} from '../public/src/traffic.js'
import {rocketBay} from '../public/src/rocket-pad.js'

const base={x:0,y:20,z:0,heading:0,lift:0,type:'m4c',color:'#135342',outfit:3,rev:0,life:1,solid:true}
const walk={...base,x:-1.8,walking:true,type:'x5',registration:'201나 7477',parked:[28,20,6,1,0],rev:1,life:4}
const host={id:'driver',name:'푸름'}
function scene(){
  const sent=[],notes=[]
  const online=new Online()
  online.id='me'
  online.send=wire=>{sent.push(JSON.parse(wire));return true}
  const w={height:()=>20,blocked:()=>false,data:{lines:[]}}
  const player=new Driver(w,null)
  player.teleport(base)
  player.traffic={near:[],parked:[],userParked:[],reset(){}}
  player.outfit=1;player.type='m4c';player.interact()
  const game={online,player,games:{mode:''},input:{clear(){}},journey:{clear(){}},
    cam:{mode:3,snap(){}},ui:{updateControls(){},toast:t=>notes.push(t)}}
  const rides=new SharedRides(game)
  const receive=(mode,state)=>online.receive({...host,op:'ride',mode,state})
  return {p:player,w,rides,online,sent,notes,game,receive}
}

test('if both press F for one car, only the successful driver keeps it, including after a local vehicle switch',()=>{
  for(const localSwitch of [false,true]){
    const {p,rides,online,sent,receive}=scene()
    const old=p.car
    rides.follow()
    if(localSwitch)p.traffic.parked.push({...base,x:p.x-.94,type:'sport'})
    p.interact()
    assert.equal(p.walking,false)
    assert.equal(p.traffic.userParked.includes(old),localSwitch)
    p.speed=5;p.z=-.4
    receive('swap',walk)
    assert.ok(p.walking)
    assert.deepEqual([p.x,p.z,p.speed,p.life,p.outfit],[walk.x,walk.z,0,walk.life,1])
    assert.deepEqual([p.car.x,p.car.z,p.car.type,p.car.registration],[28,6,'x5',walk.registration])
    assert.ok(!p.traffic.userParked.includes(old)&&!p.traffic.parked.includes(old))
    online.broadcast(p,true,2000)
    const s=sent.at(-1).state
    assert.ok(s.walking)
    assert.deepEqual(s.parked,walk.parked)
    receive('swap',{...walk,x:400,type:'sport'})
    assert.equal(p.x,walk.x)
    assert.equal(p.type,'x5')
  }
})

test('the guest retains their outfit, a separate parked car, and a clear exit even beside other online cars',()=>{
  const {p,online,rides,game,receive,sent}=scene()
  p.car.x=25
  const own=p.car
  online.add({...host,state:base})
  assert.equal(rides.near()?.seat,'passenger')
  assert.ok(rides.interact(null))
  assert.deepEqual(sent.at(-1),{op:'board',to:host.id,seat:'passenger',life:1})
  const guest={...walk,x:0,type:p.type,parked:[25,20,0,0,0],solid:false,riding:host.id}
  receive('passenger',guest)
  assert.equal(rides.pending,false)
  assert.equal(p.riding,host.id)
  assert.equal(p.car,own)
  const h=online.peers.get(host.id)
  h.z=-10;rides.follow()
  assert.deepEqual([p.x,p.z,game.cam.mode,h.passengerOutfit],[0,-10,0,1])
  p.outfit=4;rides.follow()
  assert.equal(h.passengerOutfit,4)
  online.add({id:'next',name:'단풍',state:{...walk,x:-1.82,z:-10,parked:[1.8,20,-10,0,0]}})
  assert.ok(rides.interact(null))
  assert.deepEqual(sent.at(-1),{op:'unride'})
  receive('exit',{...guest,x:1.8,z:-10,rev:2,life:5,solid:true,riding:undefined})
  assert.ok(!p.riding&&p.walking&&!rides.host&&p.car===own)
  assert.ok(p.x<0&&Math.abs(p.z+10)>=.68)
  assert.deepEqual([game.cam.mode,p.outfit,p.life],[3,4,5])
})

test('a parked showcase car transfers its slot and reappears only when the slot is free',()=>{
  const {p,w,online,rides,receive,sent}=scene()
  const exhibit={...walk,type:'model3',exhibit:true,parked:[0,20,0,0,0]}
  p.car.x=25
  online.add({...host,state:exhibit})
  assert.equal(rides.near()?.seat,'drive')
  const traffic=new Traffic(w)
  traffic.peers=online.peers
  traffic.syncExhibits(rocketBay)
  const count=()=>traffic.parked.filter(v=>v.showSlot==='model3').length
  assert.equal(count(),0)
  receive('drive',{...base,type:'model3',exhibit:true,rev:1,life:4})
  assert.equal(p.showSlot,'model3')
  online.peers.clear()
  traffic.syncExhibits({...rocketBay,showSlot:p.showSlot})
  assert.equal(count(),0)
  online.broadcast(p,true,3000)
  assert.equal(sent.at(-1).state.exhibit,true)
  traffic.syncExhibits(rocketBay);traffic.syncExhibits(rocketBay)
  assert.equal(count(),1)
})

test('a disconnect returns the passenger to the ground and clears the next boarding request',()=>{
  const {p,online,rides,receive}=scene()
  p.car.x=20
  online.add({...host,state:base})
  receive('passenger',{...walk,riding:host.id,solid:false})
  rides.interact(null)
  assert.equal(rides.pending,true)
  online.clear()
  assert.ok(!rides.pending&&!rides.host&&!p.riding&&p.walking)
  assert.ok(p.x>1&&p.y===20)
})
