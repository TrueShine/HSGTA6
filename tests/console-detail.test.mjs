import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from '../public/src/mesh.js'
import {armrest} from '../public/src/console-detail.js'
import {modelIds,designFor} from '../public/src/cabin-design.js'
import {gaugeState,reversing} from '../public/src/gauge-state.js'

function consoleMesh(id){
  const m=new Mesh()
  armrest(m,designFor(id),.38)
  return m
}

test('consoles retain the sightline to the display and stay within one small opaque batch',()=>{
  for(const id of modelIds){
    const m=consoleMesh(id)
    if(id==='bus'||id==='semi'){assert.equal(m.count,0);continue}
    assert.ok(m.count>150&&m.count/3<1000,id)
    for(let i=0;i<m.count*6;i+=6){
      const [x,y,z]=m.f.subarray(i,i+3)
      assert.ok(m.u[i+3]&0xffffff,id)
      assert.ok(x>0&&x<.514&&y<-.276&&y>-.845&&Math.abs(z)<.66,id)
      if(['revuelto','aventador','urus'].includes(id)&&z<-.25){
        assert.ok(y/z>.94,id+' clear lower edge of navigation')
      }
    }
  }
})

test('the reverse lamp and shift indicator agree at rest, while creeping and during braking',()=>{
  for(const id of ['m4','countryman','sportage','ev6','sorento','cabrio','x5']){
    const m=consoleMesh(id),selectors=new Set()
    for(let i=0;i<m.count*6;i+=6)if(m.u[i+3]>>>24===59)selectors.add((m.u[i+5]&65535)/1024)
    assert.deepEqual([...selectors].sort(),[0,1],id)
    for(const speed of [-12,-.051,-.05,0,.03,5,35]){
      const car={type:id,speed,braking:true}
      assert.equal(gaugeState(car,null,930).gear==='R',reversing(car))
      assert.equal(reversing(car),speed<-.05)
    }
  }
  for(const id of ['f40','model3','modely','ioniq5']){
    const m=consoleMesh(id)
    assert.ok(!m.u.some((n,i)=>i%6===3&&n>>>24===59),id+' no automatic console lever')
  }
})
