// Cloudflare Build Output v1. The Worker is native ESM with no bundling step.
import {cp,mkdir,rm,writeFile} from 'node:fs/promises'
import {basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import config from '../cloudflare.config.ts'

const root=fileURLToPath(new URL('../',import.meta.url))
const output=join(root,'.cloudflare/output/v1')
const target=join(output,'workers/default')
const {entrypoint,...worker}=config.worker
const modules=[basename(entrypoint),'protocol.js']
const manifest={type:'complete',mainModule:modules[0],
  modules:Object.fromEntries(modules.map(name=>[name,{type:'esm'}]))}
// Clean only this project's generated Worker. No source files or local DO data.
await rm(target,{recursive:true,force:true})
await mkdir(join(target,'bundle'),{recursive:true})
await writeFile(join(output,'config.json'),JSON.stringify({
  producer:{name:'hwasun-drive',version:'1'},buildContext:{isPreview:false}
}))
await writeFile(join(target,'worker.config.json'),JSON.stringify({...worker,manifest}))
for(const name of modules)await cp(join(root,'worker',name),join(target,'bundle',name))
await cp(join(root,'public'),join(target,'assets'),{recursive:true})
