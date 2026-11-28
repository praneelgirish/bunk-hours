import {randomBytes,scrypt as deriveCallback,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {isIP} from 'node:net';
const deriveAsync=promisify(deriveCallback);
const parameters={N:16384,r:8,p:5,maxmem:32*1024*1024};
let activeHashes=0;
export function httpError(status,message){return Object.assign(new Error(message),{status});}
async function derive(password,salt,options){if(activeHashes>=4)throw httpError(503,'Sign-in is busy. Please try again shortly.');activeHashes++;try{return await deriveAsync(password,salt,64,options);}finally{activeHashes--;}}
export async function passwordHash(password){const salt=randomBytes(16).toString('hex');const key=await derive(password,salt,parameters);return `scrypt$v1$16384$8$5$${salt}$${key.toString('hex')}`;}
export async function passwordMatches(password,stored){
 const modern=typeof stored==='string'&&stored.startsWith('scrypt$v1$');let salt='0'.repeat(32),hash='0'.repeat(128),options=parameters,valid=false;
 if(modern){const p=stored.split('$');if(p.length===7&&p[2]==='16384'&&p[3]==='8'&&p[4]==='5'&&/^[a-f0-9]{32}$/.test(p[5])&&/^[a-f0-9]{128}$/.test(p[6])){salt=p[5];hash=p[6];valid=true;}}
 else if(typeof stored==='string'&&/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(stored)){[salt,hash]=stored.split(':');options={...parameters,p:1};valid=true;}
 const actual=await derive(password,salt,options);return valid&&timingSafeEqual(actual,Buffer.from(hash,'hex'));
}
export function clientAddress(req,trustedProxies=[]){const remote=req.socket?.remoteAddress||'unknown';if(!trustedProxies.includes(remote))return remote;const raw=req.headers['x-forwarded-for'];if(typeof raw!=='string')return remote;const chain=raw.split(',').map(ip=>ip.trim());if(chain.length>10||chain.some(ip=>!isIP(ip)))return remote;for(let i=chain.length-1;i>=0;i--)if(!trustedProxies.includes(chain[i]))return chain[i];return remote;}
export function setSecurityHeaders(res,origin){
 const policy=["default-src 'none'","script-src 'self'","script-src-attr 'none'","style-src 'self' https://fonts.googleapis.com","font-src 'self' https://fonts.gstatic.com","img-src 'self' data: blob:","connect-src 'self'","base-uri 'none'","object-src 'none'","frame-ancestors 'none'","form-action 'self'"];
 if(origin.startsWith('https:')){policy.push('upgrade-insecure-requests');res.setHeader('Strict-Transport-Security','max-age=31536000');}
 for(const [name,value] of Object.entries({'Content-Security-Policy':policy.join('; '),'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()','X-XSS-Protection':'0','Cache-Control':'no-store','Vary':'Origin'}))res.setHeader(name,value);
}
export function plainText(value,max=1200,{empty=false}={}){if(typeof value!=='string'||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value))throw httpError(400,'Please check the text you entered.');const result=value.normalize('NFC').trim();if(!empty&&!result)throw httpError(400,'Please enter some text.');return result;}
