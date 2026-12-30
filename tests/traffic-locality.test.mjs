import test from 'node:test'
import assert from 'node:assert/strict'
import {Path,Traffic} from '../public/src/traffic.js'
import {rng} from '../public/src/math.js'
import {collisions} from '../public/src/driver.js'

test('a cached shared route selects the same incoming segment at corners, duplicate endpoints and far seeks',()=>{
  const path=new Path([{x:0,z:0},{x:4,z:0},{x:4,z:0},{x:4,z:9},{x:4,z:12},{x:-2,z:12}],false,false)
  const random=rng(407)
  for(const s of [4,9,4,0,-12,13,22,50,...Array.from({length:280},()=>random()*40-7)]){
    let i=1
    while(i<path.points.length-1&&path.points[i].s<s)i++
    const a=path.points[i-1],b=path.points[i],u=Math.max(0,Math.min(1,(s-a.s)/(b.s-a.s||1)))
    assert.deepEqual(path.sample(s),{x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,
      heading:Math.atan2(b.x-a.x,a.z-b.z)})
  }
})

test('the local signal lookup includes every reachable approach, including diagonal corners and new signal lists',()=>{
  const signals=[{x:-65,z:63,s:{width:11}},{x:64,z:-63,s:{width:80}},{x:3500,z:1500,s:{width:12}}]
  const sim=Object.assign(Object.create(Traffic.prototype),{w:{signals}})
  for(const signal of signals){
    const side=signal.s.width/2+1
    for(let i=0;i<32;i++){
      const heading=i*Math.PI/16,c=Math.cos(heading),s=Math.sin(heading)
      for(const lateral of [-side,0,side]){
        const pos={x:signal.x-s*40-c*lateral,z:signal.z+c*40-s*lateral}
        assert.ok(sim.nearbySignals(pos).includes(signal))
      }
    }
  }
  assert.ok(!sim.nearbySignals(signals[0]).includes(signals[2]))
  const extra={x:63,z:-63,s:{width:16}}
  sim.w.signals=[extra]
  assert.deepEqual(sim.nearbySignals(extra),[extra])
})

test('the swept-path broad phase matches exhaustive body tests at oblique intersections',()=>{
  const random=rng(531)
  let meetings=0,clear=0
  for(let i=0;i<300;i++){
    const approach=(x,z,angle,order)=>{
      const path=new Path([{x,z},{x:x+Math.sin(angle)*60,z:z-Math.cos(angle)*60}],false,false)
      return {...path.sample(0),path,at:0,order,type:random()<.6?'bus':'sport',speed:5+random()*7,lift:0}
    }
    const a=approach(0,0,0,1),b=approach(random()*64-32,random()*57-36,.8+random()*4.2,2)
    a.others=[b];b.others=[a]
    const sim=Object.assign(Object.create(Traffic.prototype),{reservations:new Map()})
    sim.crossingPriorities([a,b],0,{})
    let firstA=Infinity,firstB=Infinity
    for(const p of a.preview)for(const q of b.preview)if(collisions(p,q,.20)){
      firstA=Math.min(firstA,p.ahead);firstB=Math.min(firstB,q.ahead)
    }
    const reservation=sim.reservations.get('1:2')
    if(firstA===Infinity){
      clear++
      assert.equal(reservation,undefined)
    }else{
      meetings++
      assert.ok(reservation)
      const waiter=reservation.first===a?b:a
      assert.equal(waiter.yieldAt,Math.max(0,(waiter===a?firstA:firstB)-3.45))
    }
  }
  assert.ok(meetings>60&&clear>60)
})
