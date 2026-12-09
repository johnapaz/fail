import http from 'node:http';
import {readFile} from 'node:fs/promises';
const appRoot=new URL('./',import.meta.url);
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',mjs:'text/javascript; charset=utf-8',json:'application/json; charset=utf-8'};
const security={
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'
};
const entries=new Set(['index.html','styles.css','main.mjs','store.mjs','domain.mjs','fixtures.mjs','csv.mjs']);
export function serve(port=4173){
  return http.createServer(async(req,res)=>{
    try{
      // The socket binds only to IPv4 loopback. Host checking also rejects DNS rebinding.
      const host=req.headers.host??'';
      if(!/^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/.test(host)){res.writeHead(403,security).end('Local host required');return;}
      if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{...security,Allow:'GET, HEAD'}).end();return;}
      const p=new URL(req.url,'http://localhost').pathname;
      const file=p==='/'?'index.html':p.slice(1);
      const isContract=file==='opportunity-atlas.v1.schema.json';
      if(!entries.has(file)&&!isContract){res.writeHead(404,security).end('Not found');return;}
      const body=await readFile(isContract?new URL('../contracts/'+file,appRoot):new URL(file,appRoot));
      res.writeHead(200,{...security,'Content-Type':mime[file.split('.').at(-1)]});
      res.end(req.method==='HEAD'?undefined:body);
    }catch{res.writeHead(500,security).end('Could not serve this local page');}
  }).listen(port,'127.0.0.1');
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
  const p=Number(process.env.PORT??4173);
  if(!Number.isInteger(p)||p<1||p>65535) throw new Error('PORT must be from 1–65535.');
  const server=serve(p);
  server.on('listening',()=>console.log('FAIL: http://127.0.0.1:'+p));
}
