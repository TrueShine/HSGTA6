import assert from 'node:assert/strict'
import test from 'node:test'
import {buildCockpit} from '../public/src/cockpit.js'

for(const kind of ['car','sport','suv','bus']){
  test(kind+' cockpit keeps the centre windscreen clear and moving parts independently bounded',()=>{
    const {cabin,wheel,needle,wheelPivot,needlePivot}=buildCockpit(kind,'#334455')
    for(const [mesh,origin] of [[cabin,[0,0,0]],[wheel,wheelPivot],[needle,needlePivot]]){
      assert.ok(mesh.count>0&&mesh.count%3===0)
      for(let i=0;i<mesh.count*6;i+=6){
        const x=mesh.f[i]+origin[0],y=mesh.f[i+1]+origin[1],z=mesh.f[i+2]+origin[2]
        assert.ok(Number.isFinite(x+y+z)&&z<0)
        if(Math.abs(x/-z)<.18)assert.ok(y/-z<-.22)
      }
    }
    assert.ok((cabin.count+wheel.count+needle.count)/3<2300)
    assert.ok(needlePivot[2]<wheelPivot[2]&&needlePivot[1]>wheelPivot[1])
  })
}
