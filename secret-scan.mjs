import {readdir,readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {join,extname} from 'node:path';
const root=process.cwd(),findings=[];
const textExtensions=new Set(['.mjs','.js','.json','.html','.css','.md','.yml','.yaml','.txt','.example','.toml','.ini']);
const rules=[['private key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],['OpenAI-style token',/\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{30,}\b/],['GitHub token',/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/],['Google API key',/\bAIza[A-Za-z0-9_-]{35}\b/],['AWS access identifier',/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],['Resend token',/\bre_[A-Za-z0-9_]{30,}\b/]];
function inspect(content,path,source){content=content.replace(/data:image\/[^;"'\s]+;base64,[A-Za-z0-9+/=]+/g,'[image data]');for(const [kind,pattern] of rules)if(pattern.test(content))findings.push({source,path,kind});}
let scannedFiles=0;
async function walk(path){for(const entry of await readdir(path,{withFileTypes:true})){if(entry.isSymbolicLink())continue;if(entry.isDirectory()){if(!['.git','data','node_modules','release','.playwright-mcp'].includes(entry.name))await walk(join(path,entry.name));}else if(entry.name!=='.env'&&!entry.name.startsWith('.env.')||entry.name==='.env.example'){if(textExtensions.has(extname(entry.name))||entry.name==='.gitignore'){const file=join(path,entry.name);inspect(await readFile(file,'utf8'),file.slice(root.length+1),'workspace');scannedFiles++;}}}}
await walk(root);
const git=(args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});
const tracked=git(['ls-files','-z']).split('\0').filter(Boolean);
for(const path of tracked)if(/(^|\/)(\.env(?:\..*)?|.*\.data-key|.*\.db(?:-wal|-shm)?)$/.test(path)&&!path.endsWith('.env.example'))findings.push({source:'Git index',path,kind:'private runtime file is tracked'});
const commits=git(['rev-list','--all']).trim().split('\n').filter(Boolean);
for(const commit of commits){const paths=git(['ls-tree','-r','--name-only','-z',commit]).split('\0').filter(Boolean);for(const path of paths){if(textExtensions.has(extname(path))||/(^|\/)\.env(?:\.[^/]+)?$/.test(path)){inspect(git(['show',`${commit}:${path}`]),path,`Git commit ${commit.slice(0,12)}`);}}}
let ignoredRuntimeFiles=true;for(const file of ['.env','data/bunk-hours.db','data/bunk-hours.data-key'])try{execFileSync('git',['check-ignore','-q','--',file],{cwd:root});}catch{ignoredRuntimeFiles=false;findings.push({source:'ignore rules',path:file,kind:'runtime file is not ignored'});}
const lock=JSON.parse(await readFile(join(root,'package-lock.json'),'utf8'));
const thirdPartyPackages=Object.keys(lock.packages||{}).filter(path=>path!=='').length;
console.log(JSON.stringify({scannedWorkspaceTextFiles:scannedFiles,trackedFiles:tracked.length,historyCommits:commits.length,ignoredRuntimeFiles,thirdPartyPackages,findings,scope:'Pattern-based local workspace and all reachable Git commits. No secret values are printed. Ignored runtime data and configuration are not sent anywhere.'},null,2));
if(findings.length)process.exitCode=1;
