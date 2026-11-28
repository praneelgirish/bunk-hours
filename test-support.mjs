import {Readable} from 'node:stream';
export function client(app,ip='127.0.0.1'){
 let cookie='',csrf='';
 return async(path,method='GET',body,headers={})=>{
  const req=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);
  Object.assign(req,{url:path,method,headers:{origin:'http://localhost:4173','content-type':'application/json',cookie,'x-csrf-token':csrf,...headers},socket:{remoteAddress:ip}});
  const output={status:200,headers:{},body:''};
  const res={headersSent:false,writableEnded:false,setHeader:(k,v)=>output.headers[k.toLowerCase()]=v,getHeader:k=>output.headers[k.toLowerCase()],writeHead:(s,h={})=>{output.status=s;res.headersSent=true;for(const [k,v] of Object.entries(h))output.headers[k.toLowerCase()]=v;},end:s=>{res.writableEnded=true;output.body=s?.toString()||'';}};
  await app.handle(req,res);
  for(const value of [output.headers['set-cookie']].flat().filter(Boolean))if(value.startsWith('bh_session='))cookie=value.split(';')[0];
  try{output.data=JSON.parse(output.body);if(output.data.csrf)csrf=output.data.csrf;}catch{}
  return output;
 };
}
export const account=name=>({name,username:name.toLowerCase()+'_test',ageBand:'18+',email:name.toLowerCase()+'@example.com',password:'A long test password 123!'});
