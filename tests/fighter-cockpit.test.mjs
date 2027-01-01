import assert from 'node:assert/strict'
import test from 'node:test'
import {ID,pose} from '../public/src/math.js'
import {fighter} from '../public/src/fighter.js'
import {drawSpecialCockpit} from '../public/src/special-cockpit.js'

function rig(){
  const calls=[],retired=[],r={contacts:[],upload:mesh=>mesh,dispose:mesh=>retired.push(mesh),push(mesh,matrix){calls.push({mesh,matrix})}}
  const actors={r}
  const draw=(overrides={},seat=ID)=>{
    calls.length=0;r.contacts.length=0
    drawSpecialCockpit(actors,{type:'fighter',color:'#748995',...overrides},seat)
    return actors.interior
  }
  return {calls,r,draw,retired}
}

function readouts(calls,kit){
  const groups=[[],[],[]]
  for(const {mesh,matrix} of calls){
    const digit=kit.digits.indexOf(mesh)
    if(digit<0)continue
    groups[matrix[14]>-.7?2:matrix[12]<0?0:1].push(digit)
  }
  return groups.map(digits=>Number(digits.join('')))
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b)

test('HS-21 panel reads actual velocity, surface clearance and wrapped heading',()=>{
  const {calls,draw}=rig()
  const kit=draw()
  assert.deepEqual(readouts(calls,kit),[0,0,0])
  draw({speed:36,lift:208,flight:{height:6},heading:-Math.PI/2})
  assert.deepEqual(readouts(calls,kit),[130,6,270])
  draw({speed:132,lift:260,heading:2*Math.PI})
  assert.deepEqual(readouts(calls,kit),[475,260,0])
  draw({speed:-2,lift:60,flight:{height:0}})
  assert.deepEqual(readouts(calls,kit),[7,0,0])
})

test('attitude cues, compass, engine dials and stick respond to bank, pitch, heading and thrust',()=>{
  const {draw,calls}=rig(),kit=draw()
  const mat=mesh=>calls.find(entry=>entry.mesh===mesh).matrix
  const idle={ball:mat(kit.ball),needle:mat(kit.needle),grip:mat(kit.grip),reference:mat(kit.reference)}
  for(const direction of [-1,1]){
    const pitch=.23*direction,roll=.77*direction
    draw({speed:88,throttle:.92,steer:.7*direction,heading:1.37,pitch,roll})
    near(mat(kit.card)[0],Math.cos(1.37))
    near(mat(kit.ball)[1],-Math.sin(roll))
    assert.equal(Math.sign(mat(kit.ball)[13]-idle.ball[13]),-direction)
    assert.notDeepEqual(mat(kit.needle),idle.needle)
    assert.notDeepEqual(mat(kit.grip),idle.grip)
    assert.deepEqual(mat(kit.reference),idle.reference)
    const strokes=calls.filter(c=>c.mesh===kit.stroke)
    assert.ok(strokes.length>=1)
    for(const {matrix:m} of strokes){
      near(Math.atan2(m[1],m[0]),-roll)
      for(const t of [-.5,.5]){
        assert.ok(Math.abs(m[12]+t*m[0])<=.07701)
        const y=m[13]+t*m[1]
        assert.ok(y>=-.12301&&y<=.05501)
      }
    }
  }
})

test('the jet nose lines up with the pilot eye, glazing is separate, cockpit meshes stay cached',()=>{
  const {draw,calls,r,retired}=rig(),seat=pose(15,63,-32),kit=draw({},seat)
  const airframe=calls.find(c=>c.mesh===kit.airframe).matrix
  for(let i=0;i<3;i++)near(airframe[12+i],seat[12+i]-fighter.eye[i])
  assert.deepEqual(r.contacts,[{mesh:kit.pane,model:seat,glazing:true,inside:true}])
  let nose=0,solid=0,canopy=0
  for(const mesh of [kit.panel,kit.airframe]){
    const eye=mesh===kit.airframe?fighter.eye:[0,0,0]
    for(let k=0;k<mesh.count*6;k+=6){
      const x=mesh.f[k]-eye[0],y=mesh.f[k+1]-eye[1],z=mesh.f[k+2]-eye[2]
      assert.ok(Number.isFinite(x+y+z))
      if(z<-.1&&Math.abs(x/-z)<.12&&y/-z>-.055&&y/-z<.26)solid++
      if(z<-3.9&&Math.abs(x)<.3&&y<0)nose++
      if(z<0&&y>.1&&Math.abs(x)>.12)canopy++
    }
  }
  assert.equal(solid,0,'central view through the windshield')
  assert.ok(nose>0&&canopy>0)
  assert.ok(calls.length<35&&kit.parts.reduce((count,m)=>count+m.count/3,0)<7000)
  assert.equal(draw({speed:13}),kit)
  assert.equal(retired.length,0)
  const next=draw({color:'#e5e4e2'})
  assert.notEqual(next,kit)
  assert.deepEqual(retired,kit.parts)
})
