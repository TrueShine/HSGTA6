import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('launch recovery runs independently of the module tree and keeps a native retry link',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8')
  const listener=html.indexOf('src="/src/launch.js"')
  assert.ok(listener>0&&listener<html.indexOf('id="gameClient" type="module" src="/src/main.js"'))
  assert.match(html,/<a href="">다시 열기<\/a>/)
})

async function fail(t,type,onLine){
  const gameClient=new EventTarget(),message={},loading={classList:new Set()}
  let reloads=0
  for(const [key,value] of Object.entries({
    document:{getElementById:id=>({gameClient,message,loading})[id]},
    performance:{getEntriesByType:name=>name==='navigation'&&type?[{type}]:[]},
    location:{reload(){reloads++}},navigator:{onLine}
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]})
  }
  t.mock.method(globalThis,'setTimeout',fn=>fn())
  await import('../public/src/launch.js?'+type+'-'+onLine)
  assert.equal(reloads,0)
  gameClient.dispatchEvent(new Event('error'))
  gameClient.dispatchEvent(new Event('error'))
  return {reloads,failed:loading.classList.has('failed'),message:message.textContent}
}

test('a failed client import retries the same address at most once',async t=>{
  const result=await fail(t,'navigate',true)
  assert.equal(result.reloads,1)
  assert.equal(result.failed,false)
  assert.match(result.message,/다시 불러오는 중/)
})
for(const [type,onLine] of [['reload',true],['navigate',false],['back_forward',true],[null,true]]){
  test('no automatic reload loop on '+type+' with online='+onLine,async t=>{
    const result=await fail(t,type,onLine)
    assert.equal(result.reloads,0)
    assert.equal(result.failed,true)
    assert.match(result.message,/다시 열어/)
  })
}
