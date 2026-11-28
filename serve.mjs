import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import worker from './dist/_worker.js';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'};
const ASSETS={fetch: async (req)=>{ let p=new URL(req.url).pathname; if(p==='/')p='/index.html'; const f=path.join('dist',p); if(!fs.existsSync(f)) return new Response('nf',{status:404}); return new Response(fs.readFileSync(f),{headers:{'content-type':types[path.extname(f)]||'application/octet-stream'}}); }};
http.createServer(async(rq,rs)=>{ let b=[];for await(const c of rq)b.push(c); const r=await worker.fetch(new Request('http://localhost:8788'+rq.url,{method:rq.method,body:rq.method==='POST'?Buffer.concat(b):undefined,headers:rq.headers}),{ASSETS,GEMINI_API_KEY:process.env.GEMINI_API_KEY}); rs.writeHead(r.status,Object.fromEntries(r.headers)); rs.end(Buffer.from(await r.arrayBuffer())); }).listen(8788);
