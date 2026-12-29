import test from 'node:test'
import assert from 'node:assert/strict'
import {canTune,GaragePreferences,normalizeTune,tunePart,tuneParts,validTune} from '../public/src/tuning.js'
import {drivePower,setupFor} from '../public/src/powertrain.js'
import {specs} from '../public/src/actors.js'
import {Driver} from '../public/src/driver.js'
import {boardVehicle} from '../public/src/boarding.js'
import {Challenges} from '../public/src/challenges.js'

const stock={rim:0,aero:0,wrap:0,glow:0,engine:0,brake:0,tires:0,boost:0}
const maximum={rim:3,aero:2,wrap:3,glow:4,engine:3,brake:3,tires:3,boost:3}
const encode=parts=>Object.entries(parts).reduce((code,[key,value])=>tunePart(code,key,value),0)
const full=encode(maximum)
const trim=encode({rim:3,aero:2,wrap:3,glow:4})
const road={height:()=>0,streetAt:()=>({s:{width:8},d:0}),blocked:()=>'',inside:()=>true}
const surface=type=>Object.assign(new Driver(road,null),{type})
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' vs '+expected)
const sim=(car,input,seconds)=>{for(let i=0;i<60*seconds;i++)drivePower(car,input,1/60)}

function memoryStorage(){
  const map=new Map()
  return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)}
}

test('tuning is available on all 47 passenger chassis and electric pickups',()=>{
  const compatible=Object.keys(specs).filter(canTune)
  assert.equal(compatible.length,47)
  for(const type of ['sport','rexton','urus','dawn','cybertruck','roadster','ioniq5','m4'])assert.ok(compatible.includes(type))
  for(const type of ['police','truck','bus','semi','porter','bongo','bike','apc','tank','plane','helicopter','unknown','__proto__']){
    assert.equal(canTune(type),false,type)
  }
})

test('every valid equipment code decodes and re-encodes to the same value',()=>{
  let valid=0
  for(let code=0;code<131072;code++){
    if(!validTune(code))continue
    const parts=tuneParts(code)
    for(const key of Object.keys(stock))assert.ok(parts[key]>=0&&parts[key]<=maximum[key])
    assert.equal(encode(parts),code)
    valid++
  }
  assert.equal(valid,Object.values(maximum).reduce((count,highest)=>count*(highest+1),1))
  assert.deepEqual(tuneParts(full),maximum)
  for(const key of Object.keys(stock)){
    assert.deepEqual(tuneParts(tunePart(full,key,0)),{...maximum,[key]:0})
    for(const bad of [-1,.5,maximum[key]+1])assert.equal(tunePart(full,key,bad),full)
  }
  for(const invalid of [NaN,-1,131072,Infinity,1.2,'9',12,320,448]){
    assert.equal(validTune(invalid),false)
    assert.equal(normalizeTune(invalid),0)
    assert.deepEqual(tuneParts(invalid),stock)
  }
})

test('per-model saves survive reloads and reject invalid colours, equipment and chassis',()=>{
  const storage=memoryStorage(),prefs=new GaragePreferences(storage)
  assert.ok(prefs.save('sport','#1b2430',trim))
  assert.ok(prefs.save('m4','#228877',full))
  assert.ok(prefs.save('sport','#aaccee',0))
  for(const args of [['sport','#fff',trim],['sport','invalid',trim],['sport','#aabbee',131072],['tank','#667788',full]]){
    assert.equal(prefs.save(...args),false)
  }
  const reloaded=new GaragePreferences(storage)
  assert.deepEqual(reloaded.get('sport'),{color:'#aaccee',tune:0})
  assert.deepEqual(reloaded.get('m4'),{color:'#228877',tune:full})
  assert.equal(reloaded.get('tank'),undefined)
  const badRecords={sport:{color:'#abc',tune:trim},m4:{color:'#111111',tune:12},taycan:{color:'#ffffff',tune:0},unknown:null}
  const recovered=new GaragePreferences({getItem:()=>JSON.stringify(badRecords)})
  assert.equal(recovered.get('sport'),undefined)
  assert.equal(recovered.get('m4'),undefined)
  assert.deepEqual(recovered.get('taycan'),badRecords.taycan)
})

test('unavailable or damaged browser storage still permits equipping upgrades in memory',()=>{
  const denied=()=>{throw new Error('Storage unavailable')}
  for(const storage of [null,{getItem:denied,setItem:denied},{getItem:()=>'{',setItem:denied}]){
    const prefs=new GaragePreferences(storage)
    assert.equal(prefs.get('m4'),undefined)
    assert.equal(prefs.save('m4','#ffffff',full),false)
    assert.deepEqual(prefs.get('m4'),{color:'#ffffff',tune:full})
  }
})

test('garage performance values reflect independent levels for each chassis and ignore cosmetics',()=>{
  for(const type of Object.keys(specs).filter(canTune)){
    const base=setupFor(type)
    assert.deepEqual(setupFor(type,trim),base)
    for(const level of [1,2,3]){
      const engine=setupFor(type,tunePart(trim,'engine',level))
      assert.deepEqual(engine,{...base,limit:base.limit*(1+.06*level),accel:base.accel*(1+.12*level)})
      assert.deepEqual(setupFor(type,tunePart(trim,'brake',level)),{...base,brake:1+.14*level})
      assert.deepEqual(setupFor(type,tunePart(trim,'tires',level)),{...base,grip:base.grip*(1+.055*level)})
      assert.deepEqual(setupFor(type,tunePart(trim,'boost',level)),{...base,thrust:base.thrust+.14*level,
        burn:base.burn/(1+.15*level),charge:base.charge*(1+.14*level)})
    }
    assert.deepEqual(setupFor(type,131072),base)
  }
  for(const type of Object.keys(specs).filter(type=>!canTune(type)))assert.deepEqual(setupFor(type,full),setupFor(type))
})

test('tuned car reaches its upgraded road speed, eases down to 70% on dirt, and brakes to a standstill',()=>{
  for(const type of ['sport','ev6','rexton','gt3rs']){
    const car=surface(type)
    car.tune=full
    const limit=setupFor(type).limit*1.18
    sim(car,{forward:1},50)
    close(car.speed,limit)
    car.offroad=true
    drivePower(car,{forward:1,sprint:true},1/60)
    assert.ok(car.speed<limit&&car.speed>limit*.7)
    sim(car,{forward:1,sprint:true},20)
    close(car.speed,limit*.7)
    assert.equal(car.boosting,false)
    sim(car,{footBrake:true,forward:-1},10)
    assert.equal(car.speed,0)
    sim(car,{forward:-1},5)
    assert.equal(car.speed,-10)
    sim(car,{footBrake:true},3)
    assert.equal(car.speed,0)
  }
})

test('successive performance levels affect acceleration, cornering, stopping distance and usable boost',()=>{
  for(const type of ['sport','ioniq5']){
    let lastAccel=0,lastTurn=0,lastBrake=Infinity,lastBoost=0,lastRecharge=0
    for(const level of [0,1,2,3]){
      const car=surface(type)
      car.tune=encode({engine:level,brake:level,tires:level,boost:level})
      sim(car,{forward:1},1)
      assert.ok(car.speed>lastAccel);lastAccel=car.speed
      car.speed=12;car.heading=0;car.steer=1
      car.drive({forward:0,turn:1},1/60,0)
      assert.ok(car.heading>lastTurn);lastTurn=car.heading
      car.speed=23
      let distance=0
      for(let i=0;i<600&&car.speed>0;i++){drivePower(car,{footBrake:true},1/60);distance+=car.speed/60}
      assert.equal(car.speed,0)
      assert.ok(distance<lastBrake);lastBrake=distance
      car.speed=6;car.boost=1
      let frames=0
      do{drivePower(car,{forward:1,sprint:true},1/60);frames++}while(car.boosting&&frames<800)
      assert.ok(frames>lastBoost&&frames<800);lastBoost=frames
      car.boost=0;sim(car,{forward:0},1)
      assert.ok(car.boost>lastRecharge);lastRecharge=car.boost
    }
  }
})

test('parked vehicles retain their own equipment when a driver borrows another car of the same model',()=>{
  const p=surface('sport')
  p.teleport({x:0,z:0,heading:0,lift:0})
  p.tune=full
  p.interact()
  assert.ok(p.walking)
  const original=p.car
  assert.equal(original.tune,full)
  const loaner={...original,x:20,tune:trim}
  p.traffic={parked:[loaner],near:[]}
  p.x=loaner.x+1.9;p.z=loaner.z
  assert.ok(boardVehicle(p,loaner))
  assert.equal(p.tune,trim)
  assert.ok(p.traffic.userParked.includes(original))
  p.interact()
  assert.equal(p.car.tune,trim)
  p.x=original.x+1.9;p.z=original.z
  p.interact()
  assert.equal(p.tune,full)
  assert.equal(p.walking,false)
})

test('taxi and tag start on standard equipment and return the original car with its upgrades',()=>{
  const player=surface('m4')
  player.tune=full;player.color='#357945'
  const noop=()=>{}
  const game={player,cam:{mode:0,yaw:0,snap:noop},lobby:{dialog:{open:false}},patrol:{reset:noop},
    journey:{clear:noop},ui:{updateControls:noop,rocketHUD:noop}}
  const challenges=Object.assign(Object.create(Challenges.prototype),{game,panel:noop})
  const doc=Object.getOwnPropertyDescriptor(globalThis,'document')
  const node={classList:{add:noop,remove:noop}}
  Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:()=>node}})
  try{
    for(const mode of ['solo','taxi','tag']){
      challenges.begin(mode,0)
      assert.equal(player.tune,0)
      challenges.car(mode==='tag')
      assert.equal(player.tune,0)
      challenges.restore()
      assert.equal(player.type,'m4')
      assert.equal(player.color,'#357945')
      assert.equal(player.tune,full)
    }
  }finally{
    if(doc)Object.defineProperty(globalThis,'document',doc)
    else delete globalThis.document
  }
})
