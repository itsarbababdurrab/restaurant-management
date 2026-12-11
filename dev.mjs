import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {restaurantApplication} from './server/application.mjs';
import {memoryStore} from './server/memory.mjs';

const store=memoryStore();
const settings={
 RESTAURANT_ADMIN_EMAIL:'admin@ember.example',
 RESTAURANT_ADMIN_PASSWORD:'Ember-local-demo-2026',
 RESTAURANT_SESSION_SECRET:randomBytes(40).toString('base64url'),
 RESTAURANT_SAMPLE_DATA:'1',
 ...process.env
};
const staticFiles={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/ui.js':'ui.js','/qr.js':'qr.js'};
const mime={html:'text/html',css:'text/css',js:'text/javascript'};
const cliPort=process.argv.indexOf('--port');
const cliHost=process.argv.indexOf('--host');
const port=Number(cliPort>=0?process.argv[cliPort+1]:process.env.PORT??4273);
const host=cliHost>=0&&process.argv[cliHost+1]&&!process.argv[cliHost+1].startsWith('--')?process.argv[cliHost+1]:'127.0.0.1';
createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost:'+port);
  if(url.pathname==='/api/restaurant'){
   if(!['GET','POST'].includes(req.method)){res.writeHead(405);res.end();return;}
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>24000){res.writeHead(413);res.end();return;}chunks.push(chunk);}
   const headers=new Headers(req.headers);
   const response=await restaurantApplication(new Request(url,{method:req.method,headers,...(size?{body:Buffer.concat(chunks)}:{})}),store,settings,req.socket.remoteAddress);
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
  }
  const file=/^\/table\/\d+\/?$/.test(url.pathname)?'index.html':staticFiles[url.pathname];
  if(!file){res.writeHead(404);res.end();return;}
  const content=await readFile(new URL('./public/'+file,import.meta.url));
  res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]+'; charset=utf-8'});res.end(content);
 }catch(error){console.error(error.message);res.writeHead(503);res.end('Local server unavailable.');}
}).listen(port,host,()=>console.log('Local demo at http://127.0.0.1:'+port));
