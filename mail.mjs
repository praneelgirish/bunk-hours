import {createHash} from 'node:crypto';
export function createResetMailer({apiKey,from,fetchImpl=fetch}={}){
 if(!apiKey||!from)return null;
 return {secret:apiKey,async send({to,url,purpose='reset'}){
  const verifying=purpose==='verify';
  const message=verifying?`Confirm that this email belongs to your Bunk Hours account.\n\nVerify your email: ${url}\n\nThis link expires in 24 hours and works once. If you did not create this account, ignore this email.\n\nBunk Hours`:`Someone requested a password reset for your Bunk Hours account.\n\nChoose a new password: ${url}\n\nThis private link expires in 15 minutes and works once. If you did not request this, ignore this email. Your password has not changed.\n\nBunk Hours`;
  const response=await fetchImpl('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json','Idempotency-Key':createHash('sha256').update(url).digest('hex')},body:JSON.stringify({from,to:[to],subject:verifying?'Verify your Bunk Hours email':'Reset your Bunk Hours password',text:message}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Email provider rejected delivery');const result=await response.json();if(!result.id)throw Error('Email provider did not confirm acceptance');
 }};
}
