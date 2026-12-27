import http from 'node:http'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../public/',import.meta.url))
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.bin':'application/octet-stream','.webp':'image/webp',
  '.png':'image/png','.gif':'image/gif','.txt':'text/plain; charset=utf-8','.woff2':'font/woff2','.ttf':'font/ttf'}
const port=Number(process.env.PORT||47169)
http.createServer(async (req,res)=>{
  try{
    const route=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    const file=path.resolve(root,'.'+(route==='/'?'/index.html':route==='/credits'?'/credits.html':route))
    if(!file.startsWith(root)||!types[path.extname(file)])throw new Error()
    const data=await readFile(file)
    res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store'})
    res.end(data)
  }catch{
    res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found')
  }
}).listen(port,'127.0.0.1',()=>console.log('Hwasun Drive http://127.0.0.1:'+port))
