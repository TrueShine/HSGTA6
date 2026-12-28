import test from 'node:test'
import assert from 'node:assert/strict'
import {Driver} from '../public/src/driver.js'

function scene(){
  const events=[]
  const p=new Driver({height:()=>8,blocked:()=>false},null,e=>events.push(e))
  p.teleport({x:0,z:0,heading:0})
  p.traffic={near:[],parked:[],people:[]}
  const pedestrian=(x,z,y=8)=>({x:p.x+x,z:p.z+z,y,heading:0,lift:0,jump:0})
  return {events,p,pedestrian}
}

for(const [name,roll,duration] of [['punch',.15,.48],['kick',.8,.68]]){
  test(name+' is chosen once, hits the nearest pedestrian ahead once, and ends on time',t=>{
    const {events,p,pedestrian}=scene()
    p.interact()
    const queued=t.mock.method(Math,'random',()=>roll)
    p.stride=1;p.speed=5
    p.attack(0);p.attack(Math.PI);p.leap()
    assert.equal(queued.mock.callCount(),1)
    assert.deepEqual(events,['door',name])
    assert.deepEqual([p.heading,p.stride,p.speed,p.vy],[0,0,0,0])
    const near=pedestrian(.08,-.9),far=pedestrian(0,-1.02)
    const misses=[far,pedestrian(.51,-.6),pedestrian(0,.75),pedestrian(0,-.8,12)]
    p.traffic.people=[...misses,near]
    for(let i=0;i<Math.ceil(duration*60);i++){
      p.update({forward:1,turn:1},1/60,Math.PI)
      if((i+1)/60<duration*.45)assert.ok(!near.impact)
    }
    assert.equal(p.strike,0)
    assert.ok(near.impact?.vz<0)
    assert.ok(misses.every(v=>!v.impact))
    assert.equal(events.filter(e=>e==='bump').length,1)
  })
}

test('walking attacks require footing, respect walls, and are cancelled by boarding',t=>{
  const {events,p,pedestrian}=scene()
  p.attack()
  assert.equal(p.strike,0)
  p.interact()
  for(const [key,value] of Object.entries({jump:1,vy:2,riding:'host',impact:{},fall:{},wreck:{}})){
    const before=p[key]
    p[key]=value;p.attack();p[key]=before
    assert.equal(p.strike,0)
  }
  const target=pedestrian(0,-1.2)
  p.traffic.people=[target]
  t.mock.method(Math,'random',()=>.7)
  p.w.blocked=()=>true
  p.attack();p.swing(.34)
  assert.ok(!target.impact)
  p.w.blocked=()=>false
  p.interact()
  assert.equal(p.walking,false)
  assert.equal(p.strike,0)
  assert.deepEqual(events,['door','kick','door'])
})
