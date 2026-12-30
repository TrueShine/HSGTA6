import assert from 'node:assert/strict'
import test from 'node:test'
import {gaugeState} from '../public/src/gauge-state.js'
import {InstrumentPanel,paintInstruments} from '../public/src/instruments.js'
import {designFor,modelIds} from '../public/src/cabin-design.js'
import {garageCar} from '../public/src/actors.js'
import {Sound} from '../public/src/sound.js'
import {CabinDisplays} from '../public/src/rear-view.js'

function context(){
  const labels=[],strokes=[]
  const gradient={addColorStop(){}}
  const ctx={save(){},restore(){},beginPath(){},fill(){},stroke(){},
    createLinearGradient(){return gradient},createRadialGradient(){return gradient},
    fillText(value,x,y){assert.ok(Number.isFinite(x+y));labels.push(String(value))}}
  for(const method of ['arc','moveTo','lineTo','fillRect','translate','scale','closePath']){
    ctx[method]=(...args)=>{
      assert.ok(args.every(Number.isFinite),method+' '+args.join(','))
      strokes.push(args)
    }
  }
  return {ctx,labels,strokes}
}

test('every instrument face renders the live speed, reverse selection and valid finite geometry',()=>{
  for(const id of modelIds){
    const d=designFor(id),car={...garageCar(id,'#334455'),speed:-10,boost:.425,throttle:.6,braking:true}
    const s=gaugeState(car,null,21*60+7)
    assert.equal(s.speed,36,id)
    assert.equal(s.gear,'R')
    assert.equal(s.clock,'21:07')
    assert.equal(s.boost,43)
    assert.ok(s.lights&&s.maxSpeed>70)
    const {ctx,labels,strokes}=context()
    paintInstruments(ctx,d,s)
    for(const text of ['36','R','km/h'])assert.ok(labels.includes(text),id+' '+text)
    assert.ok(strokes.length>3)
    assert.ok(!labels.some(v=>/NaN|undefined/.test(v)))
  }
})

test('the engine still changes gears when muted in a combustion cockpit, without starting audio',()=>{
  for(const type of ['m4','x5','countryman','sonata','morning']){
    const sound=new Sound(),car={type,speed:0,throttle:.8,cockpit:true}
    sound.enabled=false
    for(let i=0;i<180;i++){
      car.speed=Math.min(32,i*.4)
      sound.update(car,1/30)
    }
    assert.equal(sound.vehicle,type)
    assert.ok(!sound.context)
    assert.ok(sound.gear>0&&sound.rpm>900&&sound.rpm<=sound.redline,type)
    const s=gaugeState(car,sound,900)
    assert.equal(s.gear,String(sound.gear+1))
    assert.equal(s.redline,sound.redline)
    assert.ok(Math.abs(s.level-sound.rpm/(1000*s.maxRPM))<=1/360+.00001)
    assert.equal(gaugeState({...car,speed:0},sound,900).gear,'D')
    assert.equal(gaugeState({...car,speed:-1},sound,900).gear,'R')
  }
})

test('EV power, boost and regenerative braking use electric instruments even after changing cars',()=>{
  const prior={vehicle:'m4',gear:3,rpm:6700,redline:7400}
  for(const type of ['model3','roadster','ev6','taycan','nevera','bus','ioniq5']){
    const car={type,speed:20,throttle:.88,boost:1.2,boosting:true}
    const moving=gaugeState(car,prior,980)
    assert.equal(moving.ev,true,type)
    assert.ok(moving.level>.83&&moving.level<=1)
    assert.equal(moving.gear,'D')
    assert.equal(moving.boost,100)
    const brake=gaugeState({...car,braking:true,boost:-.5},prior,985)
    assert.ok(brake.level<0)
    assert.equal(brake.boost,0)
    const {ctx,labels}=context()
    paintInstruments(ctx,designFor(type),brake)
    assert.ok(!labels.includes('×1000'))
    if(type==='taycan'||type==='ev6')assert.ok(labels.includes('CHG'))
  }
})

test('one gauge texture is reused, rate limited and invalidated after a model change, clock change or rewind',()=>{
  const {ctx,labels}=context(),canvas={width:720,height:240}
  const panel=Object.assign(Object.create(InstrumentPanel.prototype),{last:-Infinity,ctx,canvas})
  const car={type:'x5',speed:0}
  assert.equal(panel.update(car,null,930,1,1),canvas)
  assert.ok(labels.includes('X5')&&labels.includes('15:30'))
  assert.equal(panel.update(car,null,930,1.25,1),undefined)
  car.speed=31
  assert.equal(panel.update(car,null,930,1.26,1),canvas)
  car.speed=32
  assert.equal(panel.update(car,null,930,1.28,1),undefined)
  assert.equal(panel.update(car,null,930,1.30,1),canvas)
  assert.equal(panel.update(car,null,931,1.35,0),undefined)
  assert.equal(panel.update(car,null,931,1.4,0),canvas)
  Object.assign(car,{type:'sedan',patrol:true})
  assert.equal(panel.update(car,null,931,1.4,0),canvas)
  assert.ok(labels.includes('POLICE'))
  assert.equal(panel.update(car,null,931,0,0),canvas)
  const uploads=[]
  const gl={bindTexture(){},texImage2D(){uploads.push('full')},texSubImage2D(){uploads.push('update')}}
  const screens=Object.assign(Object.create(CabinDisplays.prototype),{panel,gl})
  const send=(speed,t)=>screens.instruments({...car,speed},null,932,t,1)
  send(10,1);send(10,1.5);send(12,1.7)
  screens.instruments({type:'sport',speed:42},null,933,2,1)
  assert.deepEqual(uploads,['full','update'])
})
