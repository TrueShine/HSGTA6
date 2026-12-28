import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './fixture.mjs'
import {Traffic} from '../public/src/traffic.js'

test('all hospital routes operate with staggered service on their shared approach',()=>{
  const sim=new Traffic(world),observer={x:2012,z:92,heading:0,speed:0,type:'sport'}
  sim.reset(observer)
  const services=sim.paths.filter(path=>path.stops.some(s=>s.name==='화순전남대병원'))
  assert.equal(services.length,8)
  for(const path of services)assert.ok(sim.buses.some(v=>v.service===path))
  const local=sim.paths.find(p=>p.route==='200')
  assert.equal(sim.buses.filter(v=>v.service===local).length,Math.ceil(local.length/2450))
  const count=()=>sim.buses.filter(v=>Math.hypot(v.x-observer.x,v.z-observer.z)<150).length
  assert.equal(count(),1,'one visible bus at the hospital on arrival')
  let total=0,peak=0
  for(let i=0;i<3000;i++){
    sim.update(observer,.1,i*.1)
    const buses=count();total+=buses;peak=Math.max(peak,buses)
  }
  assert.ok(peak<=3,'peak '+peak)
  assert.ok(total/3000<1.35,'time-averaged nearby buses '+total/3000)
})
