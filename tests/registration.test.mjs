import test from 'node:test'
import assert from 'node:assert/strict'
import { registrationFor, buildPlates } from '../public/src/registration.js'
import { Atlas } from '../public/src/atlas.js'

test('each vehicle family has the right number range and non-repeating game registrations',()=>{
  const all=new Set()
  for(let i=0;i<2500;i++)for(const [type,route,police,min,max,expected] of [
    ['sport','',false,100,699,''],['x5','',false,100,699,''],['morning','',false,1,69,''],
    ['sportage','',false,1,69,''],['truck','',false,800,979,''],['rexton','',false,800,979,''],
    ['bus','1003',false,70,79,'광주'],['bus','220',false,70,79,'전남'],
    ['sedan','',true,998,999,'']]) {
    const reg=registrationFor(type,route,police)
    const match=/^(?:(전남|광주) )?(\d{2,3})([가-힣]) (\d{4})$/.exec(reg)
    assert.ok(match)
    assert.equal(match[1]||'',expected)
    assert.ok(Number(match[2])>=min&&Number(match[2])<=max)
    if(type==='bus')assert.match(match[3],/[바사아자]/)
    assert.ok(!all.has(reg));all.add(reg)
  }
})
function fakeAtlas(){
  const atlas=Object.create(Atlas.prototype),letters=[]
  Object.assign(atlas,{ctx:{fillRect(){},fillText(ch,...args){letters.push([ch,...args])}},keys:new Map(),version:0})
  return {atlas,letters}
}
test('both plate faces share one slot, point outward and clear their mounting surfaces',()=>{
  const {atlas,letters}=fakeAtlas(),quads=[],mesh={quad(...args){quads.push(args)}}
  const reg='327너 2941'
  buildPlates(mesh,atlas,'sport',reg)
  assert.equal(quads.length,2)
  const [front,rear]=quads
  assert.deepEqual(front.slice(4),rear.slice(4))
  assert.equal(front[5],9)
  assert.ok(front[0][0]>front[1][0] && rear[0][0]<rear[1][0])
  assert.ok(Math.abs(front[0][2]+2.4875)<1e-6 && Math.abs(rear[0][2]-2.4875)<1e-6)
  assert.ok(Math.abs(rear[2][0]-rear[0][0]-.52)<1e-6 && Math.abs(rear[2][1]-rear[0][1]-.11)<1e-6)
  assert.deepEqual(letters.slice(-8).map(a=>a[0]),[...'327너2941'])
  const version=atlas.version
  buildPlates(mesh,atlas,'sport',reg)
  assert.equal(version,atlas.version)
})
test('after the full plate cache fills extra vehicles retain unique glyphs without consuming atlas slots',()=>{
  const {atlas}=fakeAtlas(),quads=[]
  const m={quad(...args){quads.push(args)}}
  for(let i=0;i<256;i++)buildPlates(m,atlas,'sport','123가 '+(1000+i))
  const version=atlas.version
  assert.ok(version<280)
  function layout(id){
    quads.length=0
    buildPlates(m,atlas,'bus',id)
    assert.ok(quads.length>4)
    return quads.map(q=>q.slice(6))
  }
  const a=layout('광주 72바 1223'),b=layout('광주 72바 1224')
  assert.notDeepEqual(a,b)
  assert.deepEqual(layout('광주 72바 1223'),a)
  assert.equal(atlas.version,version)
})
