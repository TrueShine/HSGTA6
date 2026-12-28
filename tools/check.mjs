// Dependency-free static checks for the source tree and the deployed directory.
import {execFileSync} from 'node:child_process'
import {readFileSync, readdirSync, statSync} from 'node:fs'
import {dirname, resolve, relative, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const pub=join(root,'public')
const read=path=>readFileSync(path,'utf8')
const files=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const path=join(dir,entry.name)
  assert.ok(!entry.isSymbolicLink(),'Unexpected symbolic link '+path)
  return entry.isDirectory()?files(path):[path]
})
const deployed=files(pub)
const modules=[...deployed,...files(join(root,'worker')),...files(join(root,'tools')),...files(join(root,'tests'))].filter(file=>/\.m?js$/.test(file))
for(const path of modules){
  execFileSync(process.execPath,['--check',path])
  for(const [,name] of read(path).matchAll(/^import\s+.*?\bfrom\s*['"]([^'"]+)/gm)){
    if(name.startsWith('node:'))continue
    assert.ok(name.startsWith('.'),name+' must be served locally')
    assert.ok(statSync(resolve(dirname(path),name)).isFile())
  }
}
for(const path of deployed) {
  const name=relative(pub,path)
  assert.match(name,/^(?:\.assetsignore|_headers|(?:index|credits)\.html|icon\.svg|hwasun-symbol\.gif|game\.css|src\/[\w-]+\.js|fonts\/[\w-]+\.(?:woff2|txt|ttf)|data\/[\w-]+\.(?:bin|json))$/)
  assert.ok(statSync(path).size>0,name+' is empty')
  if(!/\.(?:css|html)$/.test(path))continue
  for(const [,ref] of read(path).matchAll(/(?:href="|src="|url\()\/(?!\/)([^"?#)]*)/g)){
    if(ref)assert.ok(deployed.includes(join(pub,ref)),name+' refers to a missing file '+ref)
  }
}
const html=read(join(pub,'index.html'))
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
assert.equal(ids.length,new Set(ids).size,'Duplicate DOM ID')
for(const id of ['game','loading','minimap','bigmap','menu','nav','digits'])assert.ok(ids.includes(id))
const data=JSON.parse(read(join(pub,'data/hwasun.json')))
const grid=JSON.parse(read(join(pub,'data/elevation-meta.json')))
assert.equal(statSync(join(pub,'data/elevation.bin')).size,grid.width*grid.height*2)
assert.equal(data.stats.buildings,data.buildings.length)
assert.equal(data.stats.stops,Object.keys(data.stops).length)
for(const [route,destination,stops,path] of data.lines){
  assert.ok(route&&destination&&stops.length>1&&path.length%2===0)
  for(const id of stops)assert.ok(data.stops[id],route+' has a missing stop')
}
console.log('Checked '+modules.length+' JS modules, '+deployed.length+' static files and the local map.')
