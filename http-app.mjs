import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {setSecurityHeaders} from './security.mjs';
const publicFiles={'/':['index.html','text/html; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/account.css':['account.css','text/css; charset=utf-8'],'/journey.css':['journey.css','text/css; charset=utf-8'],'/theme.css':['theme.css','text/css; charset=utf-8'],'/client.js':['client.js','text/javascript; charset=utf-8'],'/logo.svg':['logo.svg','image/svg+xml'],'/campus-dreamscape.jpg':['campus-dreamscape.jpg','image/jpeg']};
export function createHttpHandler({backend,origin}){return async(req,res)=>{
 setSecurityHeaders(res,origin);
 try{
  if(await backend.handle(req,res))return;
  const file=publicFiles[new URL(req.url,origin).pathname];
  if(!file){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Not found');return;}
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD','Content-Type':'text/plain; charset=utf-8'});res.end('Method not allowed');return;}
  const content=await readFile(new URL(file[0],import.meta.url));res.writeHead(200,{'Content-Type':file[1],'Content-Length':String(content.length)});res.end(req.method==='HEAD'?undefined:content);
 }catch{console.error('An HTTP request failed.');if(!res.headersSent)res.writeHead(500,{'Content-Type':'application/json; charset=utf-8'});if(!res.writableEnded)res.end(JSON.stringify({error:'The request could not be completed. Please try again.'}));}
};}
export function createHttpServer(options){const server=http.createServer({maxHeaderSize:8192,requestTimeout:15000,headersTimeout:10000,keepAliveTimeout:5000},createHttpHandler(options));server.maxConnections=100;server.maxRequestsPerSocket=100;server.on('clientError',(_error,socket)=>{if(socket.writable)socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');});return server;}
