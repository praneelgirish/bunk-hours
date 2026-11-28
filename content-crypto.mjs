import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync,chmodSync} from 'node:fs';
import {dirname,join} from 'node:path';
export function contentCrypto(databasePath,providedKey){
 let key;
 if(providedKey){key=Buffer.isBuffer(providedKey)?providedKey:Buffer.from(providedKey,'base64');if(key.length!==32)throw Error('DATA_ENCRYPTION_KEY must contain a base64-encoded 32-byte key.');}
 else if(databasePath===':memory:')key=randomBytes(32);
 else{const path=join(dirname(databasePath),'bunk-hours.data-key');if(!existsSync(path)){const created=randomBytes(32);try{writeFileSync(path,created,{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}}key=readFileSync(path);if(key.length!==32)throw Error('The data encryption key is invalid. Restore the original key before starting.');if(process.platform!=='win32')chmodSync(path,0o600);}
 function seal(value,context){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(context));const result=Buffer.concat([cipher.update(String(value),'utf8'),cipher.final()]);return 'enc:v1:'+Buffer.concat([iv,cipher.getAuthTag(),result]).toString('base64url');}
 function open(value,context){if(!String(value).startsWith('enc:v1:'))return String(value);const input=Buffer.from(value.slice(7),'base64url');if(input.length<28)throw Error('Encrypted content is invalid');const cipher=createDecipheriv('aes-256-gcm',key,input.subarray(0,12));cipher.setAAD(Buffer.from(context));cipher.setAuthTag(input.subarray(12,28));return Buffer.concat([cipher.update(input.subarray(28)),cipher.final()]).toString('utf8');}
 return {seal,open};
}
