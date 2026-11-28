import {randomBytes,createHash,createCipheriv,createDecipheriv} from 'node:crypto';

export function createPasswordResets({db,now,origin,mailer,passwordHash,passwordOf,fail,emailOf,limit,token,digest}){
 db.exec(`CREATE TABLE IF NOT EXISTS password_resets(hash TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,expires INTEGER,used INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS reset_outbox(id TEXT PRIMARY KEY,reset_hash TEXT REFERENCES password_resets(hash) ON DELETE CASCADE,payload TEXT,attempts INTEGER DEFAULT 0,next_try INTEGER);`);
 if(!db.prepare('PRAGMA table_info(password_resets)').all().some(c=>c.name==='purpose'))db.exec("ALTER TABLE password_resets ADD COLUMN purpose TEXT DEFAULT 'reset'");
 const get=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a),all=(s,...a)=>db.prepare(s).all(...a);
 const key=mailer?createHash('sha256').update(mailer.secret).digest():null;
 function seal(payload){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);const encrypted=Buffer.concat([cipher.update(JSON.stringify(payload),'utf8'),cipher.final()]);return [iv,cipher.getAuthTag(),encrypted].map(b=>b.toString('base64url')).join('.');}
 function open(payload){const [iv,tag,data]=payload.split('.').map(s=>Buffer.from(s,'base64url'));const cipher=createDecipheriv('aes-256-gcm',key,iv);cipher.setAuthTag(tag);return JSON.parse(Buffer.concat([cipher.update(data),cipher.final()]).toString());}
 function queue(user,purpose){const raw=token(),hash=digest(raw),lifetime=purpose==='verify'?24*3600000:15*60000;db.exec('BEGIN IMMEDIATE');try{run('DELETE FROM password_resets WHERE user_id=? AND purpose=?',user.id,purpose);run('INSERT INTO password_resets(hash,user_id,expires,used,purpose) VALUES(?,?,?,0,?)',hash,user.id,now()+lifetime,purpose);run('INSERT INTO reset_outbox VALUES(?,?,?,0,?)',token(),hash,seal({to:user.email,url:origin+(purpose==='verify'?'/#verify?token=':'/#reset?token=')+raw,purpose}),now());db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
 async function handle({path,method,body,req}){
  if(method!=='POST'||!['/api/forgot-password','/api/reset-password','/api/recover','/api/verify-email'].includes(path))return;
  if(path==='/api/recover')fail(410,'Recovery keys have been replaced by email reset links. Request a new link.');
  if(path==='/api/forgot-password'){
   if(!mailer)fail(503,'Password-reset email is not connected yet. Please try again after the email service is enabled.');
   const email=emailOf(body.email);limit('reset-ip:'+req.clientAddress,20);limit('reset-email:'+req.clientAddress+':'+email,3);run('DELETE FROM password_resets WHERE expires<?',now());
   const user=get('SELECT * FROM users WHERE email=?',email);
   if(user?.password){const existing=get("SELECT expires FROM password_resets WHERE user_id=? AND purpose='reset' AND used=0 AND expires>?",user.id,now());if(!existing)queue(user,'reset');}
   return {message:'If this email belongs to an email/password account, a reset link will be sent shortly. Check your inbox and spam folder. Google accounts should use Google sign-in.'};
  }
  limit('token-check:'+req.clientAddress,60);if(typeof body.token!=='string'||!/^[\w-]{43}$/.test(body.token))fail(400,'This link is invalid or has expired. Request a new one.');
  const purpose=path==='/api/verify-email'?'verify':'reset';
  const hash=digest(body.token),record=get('SELECT * FROM password_resets WHERE hash=? AND expires>? AND used=0 AND purpose=?',hash,now(),purpose);if(!record)fail(400,'This link is invalid or has expired. Request a new one.');
  if(purpose==='verify'){db.exec('BEGIN IMMEDIATE');try{const changed=run('UPDATE password_resets SET used=1 WHERE hash=? AND used=0 AND expires>?',hash,now());if(!changed.changes)fail(400,'This verification link was already used or has expired.');run('UPDATE users SET email_verified=1 WHERE id=?',record.user_id);run('DELETE FROM password_resets WHERE hash=?',hash);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return {message:'Your email is verified. You can now join friends and parties.'};}
  const password=passwordOf(body.password);
  const encoded=await passwordHash(password);db.exec('BEGIN IMMEDIATE');try{const changed=run('UPDATE password_resets SET used=1 WHERE hash=? AND used=0 AND expires>?',hash,now());if(!changed.changes)fail(400,'This reset link was already used or has expired.');run('UPDATE users SET password=?,recovery=NULL,email_verified=1 WHERE id=?',encoded,record.user_id);run('DELETE FROM sessions WHERE user_id=?',record.user_id);run('DELETE FROM password_resets WHERE user_id=?',record.user_id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
  return {message:'Your password has been changed. Sign in with your new password.'};
 }
 let delivering=false;
 async function deliver(){if(!mailer||delivering)return;delivering=true;try{run('DELETE FROM password_resets WHERE expires<?',now());for(const item of all('SELECT o.* FROM reset_outbox o JOIN password_resets r ON o.reset_hash=r.hash WHERE o.next_try<=? AND o.attempts<3 AND r.used=0 AND r.expires>? LIMIT 10',now(),now())){try{await mailer.send(open(item.payload));run('DELETE FROM reset_outbox WHERE id=?',item.id);}catch{run('UPDATE reset_outbox SET attempts=attempts+1,next_try=? WHERE id=?',now()+60000*(item.attempts+1),item.id);console.error('Password-reset email delivery failed; check the configured email provider. Attempt:',item.attempts+1);}}}finally{delivering=false;}}
 return {handle,deliver,enabled:Boolean(mailer),queueVerification:user=>{if(!mailer)fail(503,'Verification email is not connected yet.');queue(user,'verify');}};
}
