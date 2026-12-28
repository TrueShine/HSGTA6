import assert from 'node:assert/strict'
import test from 'node:test'
import {normalizePlate,PlatePreferences} from '../public/src/registration.js'
test('custom vehicle numbers use glyphs and layout supported by either private plate, EVs and regional buses',()=>{
  for(const id of ['sport','model3','cybertruck']){
    assert.equal(normalizePlate(id,'12가3456'),'12가 3456')
    assert.equal(normalizePlate(id,' 123 주 0001 '),'123주 0001')
    assert.equal(normalizePlate(id,'123거4567'.normalize('NFD')),'123거 4567')
    for(const bad of ['12사1234','12A3456','1234가5678','12가678','광주77사1234','<b>'])assert.equal(normalizePlate(id,bad),undefined)
  }
  for(const region of ['광주','전남'])for(const letter of '바사아자'){
    assert.equal(normalizePlate('bus',region+'72'+letter+'1234'),region+' 72'+letter+' 1234')
  }
  for(const bad of ['서울72바1234','전남12바1234','70바1234','광주78가1234'])assert.equal(normalizePlate('bus',bad),undefined)
})
test('model preferences survive reload and invalid edits, reset separately, and work without storage',()=>{
  const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
  const a=new PlatePreferences(storage)
  assert.ok(a.set('sport','12가3456'));assert.ok(a.set('model3','123주4567'))
  assert.equal(a.set('sport','123'),false)
  const b=new PlatePreferences(storage)
  assert.equal(b.get('sport'),'12가 3456');b.reset('sport')
  const c=new PlatePreferences(storage)
  assert.equal(c.get('sport'),undefined);assert.equal(c.get('model3'),'123주 4567')
  const unavailable=new PlatePreferences({getItem(){throw Error()},setItem(){throw Error()}})
  assert.ok(unavailable.set('bus','광주77바1234'))
  assert.equal(unavailable.get('bus'),'광주 77바 1234')
})
