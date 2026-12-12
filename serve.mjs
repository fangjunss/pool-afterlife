import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const publicPaths = new Map([['/',['public/index.html','text/html']],['/index.html',['public/index.html','text/html']],
  ['/app.mjs',['public/app.mjs','application/javascript']],['/style.css',['public/style.css','text/css']],
  ['/model.mjs',['model.mjs','application/javascript']],['/snapshot.json',['public/snapshot.json','application/json']]]);
createServer(async (req,res)=>{
  const [path,mime]=publicPaths.get(req.url?.split('?')[0]) ?? [];
  if (!path || req.method!=='GET') {res.writeHead(404).end();return;}
  try {
    const body=await readFile(new URL(path,import.meta.url));
    res.writeHead(200,{'Content-Type':mime+'; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}).end(body);
  } catch{res.writeHead(404).end();}
}).listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('http://127.0.0.1:'+Number(process.env.PORT||4173)));
