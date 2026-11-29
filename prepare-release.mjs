import {mkdir,readdir,copyFile,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const root=process.cwd(),destination=resolve(root,'release');
if(destination!==join(root,'release'))throw Error('Invalid release destination.');
const files=['embarko.json','package.json','package-lock.json','server.mjs','http-app.mjs','security.mjs','content-crypto.mjs','backend.mjs','journey.mjs','quests.mjs','reset.mjs','mail.mjs','index.html','client.js','style.css','account.css','journey.css','theme.css','logo.svg','campus-dreamscape.jpg'];
await mkdir(destination,{recursive:true});
if((await lstat(destination)).isSymbolicLink())throw Error('Release destination cannot be a symbolic link.');
for(const item of await readdir(destination))if(!files.includes(item))throw Error('Release folder contains an unexpected file. Inspect it before packaging: '+item);
for(const file of files){const info=await lstat(join(root,file));if(!info.isFile()||info.isSymbolicLink())throw Error('Release inputs must be regular files.');await copyFile(join(root,file),join(destination,file));}
console.log(`Prepared ${files.length} allowlisted application files in release/. No .env, database, key, logs, screenshots, tests, or Git files included.`);
