import {readFileSync} from 'node:fs'
import {World} from '../public/src/world.js'

const read=name=>readFileSync(new URL('../public/data/'+name,import.meta.url))
const dem=read('elevation.bin')
export const world=new World(JSON.parse(read('hwasun.json')),JSON.parse(read('elevation-meta.json')),
  dem.buffer.slice(dem.byteOffset,dem.byteOffset+dem.byteLength))
