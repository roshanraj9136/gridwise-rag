import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const types={js:'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2',txt:'text/plain'}
const port=Number(process.env.PORT||4173)
createServer(async(req,res)=>{
  const path=req.url==='/'?'index.html':req.url.slice(1)
  const type=types[path.split('.').pop()]
  if(path==='api/status'){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{"local":false}')}
  if(type&&/^[\w.-]+$/.test(path)){
    try{
      const bytes=await readFile(new URL('../docs/'+path,import.meta.url))
      res.writeHead(200,{'Content-Type':type})
      return res.end(bytes)
    }catch{}
  }
  res.writeHead(404); res.end()
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))