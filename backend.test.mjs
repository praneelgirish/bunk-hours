import test from 'node:test';
import assert from 'node:assert/strict';
import {client,account} from './test-support.mjs';
import {createBackend} from './backend.mjs';
import {quests,findQuest,advance,ending,stepFor} from './quests.mjs';
import {generateKeyPairSync,sign} from 'node:crypto';
import {mkdtempSync,rmSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('Accounts, private friends, shared voting, persistence, gifts and sealed capsules',async()=>{
 let clock=Date.now();const dir=mkdtempSync(join(tmpdir(),'bunk-hours-test-')),path=join(dir,'test.db');let app=createBackend({databasePath:path,now:()=>clock});
 try{const alice=client(app),bob=client(app),eve=client(app);const a=await alice('/api/signup','POST',account('Alice')),b=await bob('/api/signup','POST',account('Bob'));await eve('/api/signup','POST',account('Eve'));assert.equal(a.status,201);assert.equal(a.data.recoveryCode,undefined);assert.ok(!app.db.prepare('SELECT password FROM users WHERE id=?').get(a.data.user.id).password.includes('long test'));
 assert.equal((await alice('/api/profile','PATCH',{name:'Intruder'},{origin:'https://other.example'})).status,403);
 assert.equal((await alice('/api/profile','PATCH',{name:'Intruder'},{'x-csrf-token':'wrong'})).status,403);
 await alice('/api/friends','POST',{code:b.data.user.friendCode});const incoming=await bob('/api/friends');assert.equal(incoming.data.friends[0].incoming,true);assert.equal(incoming.data.friends[0].email,undefined);await bob('/api/friends','PATCH',{id:a.data.user.id,action:'accept'});
 let room=(await alice('/api/runs','POST',{category:'story',mode:'room',questId:'fest',minutes:5})).data.run;await bob('/api/rooms/join','POST',{code:room.code});assert.equal((await eve('/api/runs/'+room.id)).status,404);room=(await alice('/api/runs/'+room.id)).data.run;room=(await alice(`/api/runs/${room.id}/start`,'POST',{version:room.version})).data.run;
 const first=room.step.options[0],second=room.step.options[1];room=(await alice(`/api/runs/${room.id}/answer`,'POST',{version:room.version,answer:first})).data.run;assert.equal((await alice(`/api/runs/${room.id}/answer`,'POST',{version:room.version,answer:first})).status,409);room=(await bob(`/api/runs/${room.id}/answer`,'POST',{version:room.version,answer:second})).data.run;assert.equal(room.step.number,1);assert.equal(room.voteCount,2);room=(await alice(`/api/runs/${room.id}/resolve`,'POST',{version:room.version,answer:second})).data.run;assert.ok(room.step.title.includes('principal'));
 const answer=room.step.options[0];room=(await alice(`/api/runs/${room.id}/answer`,'POST',{version:room.version,answer})).data.run;room=(await bob(`/api/runs/${room.id}/answer`,'POST',{version:room.version,answer})).data.run;assert.equal(room.status,'finished');let entries=(await alice('/api/entries')).data.entries;assert.equal(entries.length,1);assert.equal((await bob('/api/entries')).data.entries.length,1);assert.equal((await eve('/api/entries')).data.entries.length,0);
 assert.equal((await alice('/api/gifts','POST',{entryId:entries[0].id,friendCode:b.data.user.friendCode})).status,200);assert.equal((await bob('/api/entries')).data.entries.length,2);
 const unlockAt=new Date(clock+120000).toISOString();let capsule=(await alice('/api/runs','POST',{category:'memory',mode:'solo',questId:'capsule',minutes:5,unlockAt})).data.run;const secret='Only future me should see this.';capsule=(await alice(`/api/runs/${capsule.id}/answer`,'POST',{answer:secret,version:capsule.version})).data.run;assert.equal(capsule.locked,true);assert.ok(!JSON.stringify(capsule).includes(secret));assert.ok(!JSON.stringify((await alice('/api/runs')).data).includes(secret));entries=(await alice('/api/entries')).data.entries;assert.equal(entries.find(e=>e.locked).text,null);assert.ok(!JSON.stringify(entries).includes(secret));clock+=180000;assert.ok(JSON.stringify((await alice('/api/entries')).data).includes(secret));
 assert.equal((await alice('/api/recover','POST',{})).status,410);
 app.close();app=createBackend({databasePath:path,now:()=>clock});const resumed=client(app);assert.equal((await resumed('/api/login','POST',{email:account('Alice').email,password:account('Alice').password})).status,200);assert.equal((await resumed('/api/entries')).data.entries.length,2);
 }finally{app.close();for(const suffix of ['','-wal','-shm'])rmSync(path+suffix,{force:true});rmSync(join(dir,'bunk-hours.data-key'),{force:true});rmdirSync(dir);}
});

test('All fifteen authored quests terminate; story branches and interests stay in category',()=>{assert.equal(quests.length,15);for(const q of quests){let state={index:0,history:[]};while(state.index<q.steps.length){const step=stepFor(q,state);state=advance(q,state,step[2]?.[0]||'A thoughtful little moment.');}assert.ok(ending(q,state)[0]);}assert.throws(()=>advance(findQuest('fest'),{index:0,history:[]},'invented option'));});

test('A visitor can finish the sample without an account and invalid choices are rejected',async()=>{const app=createBackend();try{const visitor=client(app);assert.equal((await visitor('/api/me')).data.user,null);let sample=(await visitor('/api/demo')).data;const first=sample.step.options[0];sample=(await visitor('/api/demo','POST',{answers:[first]})).data;sample=(await visitor('/api/demo','POST',{answers:[first,sample.step.options[0]]})).data;assert.equal(sample.result[0],'Snack-time superhero');assert.equal((await visitor('/api/demo','POST',{answers:['invented']})).status,400);assert.equal(app.db.prepare('SELECT count(*) AS count FROM users').get().count,0);}finally{app.close();}});

test('Email reset links are private, expiring, one-use, and revoke existing sessions',async()=>{
 let clock=Date.now();const deliveries=[];const app=createBackend({now:()=>clock,mailer:{secret:'test-only-mail-secret',send:async mail=>deliveries.push(mail)}});
 try{const a=client(app),otherDevice=client(app),visitor=client(app);await a('/api/signup','POST',account('Alice'));await otherDevice('/api/login','POST',account('Alice'));
 const known=await visitor('/api/forgot-password','POST',{email:'alice@example.com'}),unknown=await visitor('/api/forgot-password','POST',{email:'nobody@example.com'});assert.deepEqual(known.data,unknown.data);assert.equal(deliveries.length,0);await app.deliverResetEmails();assert.equal(deliveries.length,1);const link=new URL(deliveries[0].url),raw=new URLSearchParams(link.hash.split('?')[1]).get('token');assert.ok(raw);assert.ok(!JSON.stringify(app.db.prepare('SELECT * FROM password_resets').all()).includes(raw));assert.ok(!JSON.stringify(app.db.prepare('SELECT * FROM reset_outbox').all()).includes(raw));
 const changed='A brand new long password 456!';assert.equal((await visitor('/api/reset-password','POST',{token:raw,password:changed})).status,200);assert.equal((await otherDevice('/api/me')).data.user,null);assert.equal((await visitor('/api/reset-password','POST',{token:raw,password:changed})).status,400);assert.equal((await visitor('/api/login','POST',{email:'alice@example.com',password:changed})).status,200);
 await visitor('/api/forgot-password','POST',{email:'alice@example.com'});await app.deliverResetEmails();const expired=new URLSearchParams(new URL(deliveries[1].url).hash.split('?')[1]).get('token');clock+=16*60000;assert.equal((await a('/api/reset-password','POST',{token:expired,password:changed})).status,400);
 }finally{app.close();}
 const disabled=createBackend();try{assert.equal((await client(disabled)('/api/forgot-password','POST',{email:'alice@example.com'})).status,503);}finally{disabled.close();}
});

test('Personal chapters and permanent parties support asynchronous individual play without leaking identities',async()=>{
 const app=createBackend();try{
  const a=client(app),b=client(app),outsider=client(app);const aa=await a('/api/signup','POST',{...account('Alice'),name:'Private Alice Name',username:'pixel_chai',ageBand:'13-15'}),bb=await b('/api/signup','POST',{...account('Bob'),name:'Private Bob Name',username:'quiet_pigeon',ageBand:'16-17'});await outsider('/api/signup','POST',account('Eve'));
  assert.equal((await a('/api/signup','POST',{...account('Other'),username:'PIXEL_CHAI'})).status,409);assert.equal((await outsider('/api/signup','POST',{...account('Young'),ageBand:'under13'})).status,400);
  assert.equal((await a('/api/timeline')).data.onboardingRequired,true);
  const intro={answers:{break:'wander',role:'spot',souvenir:'find'},ageBand:'13-15',stage:'school',learn:true};assert.equal((await a('/api/onboarding','POST',intro)).status,200);await b('/api/onboarding','POST',{...intro,ageBand:'16-17',answers:{break:'crew',role:'spark',souvenir:'laugh'}});
  const personal=(await a('/api/timeline')).data;assert.equal(findQuest(personal.chapter.questId).audience,'school');assert.equal(personal.chapter.number,1);
  const party=(await a('/api/parties','POST',{name:'The Chai Cinematic Universe'})).data.party;await b('/api/parties/join','POST',{code:party.code});assert.equal((await outsider('/api/parties/'+party.id)).status,404);let shared=(await a('/api/parties/'+party.id)).data;assert.ok(!JSON.stringify(shared).includes('Private Alice'));assert.ok(!JSON.stringify(shared).includes('Private Bob'));assert.ok(!JSON.stringify(shared.party.members).includes('age_band'));assert.equal(shared.party.members[0].username,'pixel_chai');
  const start=await a('/api/chapters/'+shared.chapter.id+'/start','POST',{});let ra=start.data.run;const rb=(await b('/api/chapters/'+shared.chapter.id+'/start','POST',{})).data.run;assert.notEqual(ra.id,rb.id);assert.equal((await b('/api/runs/'+ra.id)).status,404);
  while(ra.status!=='finished'){const r=await a('/api/runs/'+ra.id+'/answer','POST',{version:ra.version,answer:ra.step.options?.[0]||'Private contribution'});assert.equal(r.status,200,JSON.stringify(r.data));ra=r.data.run;}
  shared=(await a('/api/parties/'+party.id)).data;assert.equal(shared.chapter.number,1);assert.equal(shared.chapter.done,1);assert.equal(shared.chapter.complete,true);assert.ok(!JSON.stringify((await b('/api/parties/'+party.id)).data).includes('history'));
  await b('/api/chapters/'+shared.chapter.id+'/pass','POST',{});shared=(await a('/api/parties/'+party.id)).data;assert.equal(shared.chapter.number,2);assert.equal(shared.chapters[0].status,'complete');assert.equal(findQuest(shared.chapter.questId).audience,'school');assert.ok(shared.chapter.intro.includes('The little detour'));
  await a('/api/parties/'+party.id+'/remove','POST',{userId:bb.data.user.id});assert.equal((await b('/api/parties/'+party.id)).status,404);assert.equal((await b('/api/parties/join','POST',{code:party.code})).status,403);assert.equal((await a('/api/parties')).data.parties[0].id,party.id);assert.equal(aa.data.user.name,'Private Alice Name');
 }finally{app.close();}
});

test('Long shared memories keep every contribution and finish when an unvoted player leaves',async()=>{const app=createBackend();try{const a=client(app),b=client(app),c=client(app);await a('/api/signup','POST',account('Alice'));await b('/api/signup','POST',account('Bob'));await c('/api/signup','POST',account('Carol'));let room=(await a('/api/runs','POST',{category:'memory',mode:'room',questId:'thanks',minutes:5})).data.run;await b('/api/rooms/join','POST',{code:room.code});await c('/api/rooms/join','POST',{code:room.code});room=(await a('/api/runs/'+room.id)).data.run;room=(await a(`/api/runs/${room.id}/start`,'POST',{version:room.version})).data.run;room=(await a(`/api/runs/${room.id}/answer`,'POST',{version:room.version,answer:'A'.repeat(1200)})).data.run;room=(await b(`/api/runs/${room.id}/answer`,'POST',{version:room.version,answer:'B'.repeat(1200)})).data.run;assert.equal(room.status,'playing');assert.ok(app.db.prepare('SELECT answer FROM votes WHERE run_id=? LIMIT 1').get(room.id).answer.startsWith('enc:v1:'));await c(`/api/runs/${room.id}/leave`,'POST',{});room=(await a('/api/runs/'+room.id)).data.run;assert.equal(room.status,'finished');assert.equal(room.result[1].length,2402);assert.ok(room.result[1].endsWith('B'.repeat(1200)));}finally{app.close();}});

test('Google OIDC checks signed token, audience, nonce and one-time state',async()=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});let app,nonce='',aud='client-id';const fetchImpl=async(url)=>{if(url.includes('/certs'))return {ok:true,json:async()=>({keys:[{...publicKey.export({format:'jwk'}),kid:'test-key'}]})};const payload={iss:'https://accounts.google.com',aud,sub:'google-person',email:'google@example.com',email_verified:true,name:'Google Friend',nonce,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600};const header=Buffer.from(JSON.stringify({alg:'RS256',kid:'test-key'})).toString('base64url'),body=Buffer.from(JSON.stringify(payload)).toString('base64url'),jwt=header+'.'+body;return {ok:true,json:async()=>({id_token:jwt+'.'+sign('RSA-SHA256',Buffer.from(jwt),privateKey).toString('base64url')})};};app=createBackend({google:{clientId:'client-id',clientSecret:'test-secret'},fetchImpl});
 try{const c=client(app);let start=await c('/auth/google');let cookie=start.headers['set-cookie'].split(';')[0],state=new URL(start.headers.location).searchParams.get('state');nonce=app.db.prepare('SELECT nonce FROM oauth').get().nonce;let result=await c('/auth/google/callback?state='+state+'&code=test','GET',undefined,{cookie});assert.equal(result.headers.location,'/#campus');assert.equal((await c('/api/me')).data.user.provider,'google');assert.equal((await c('/auth/google/callback?state='+state+'&code=test','GET',undefined,{cookie})).headers.location.startsWith('/#login?error='),true);
 start=await c('/auth/google');cookie=start.headers['set-cookie'].split(';')[0];state=new URL(start.headers.location).searchParams.get('state');nonce=app.db.prepare('SELECT nonce FROM oauth').get().nonce;aud='wrong-app';result=await c('/auth/google/callback?state='+state+'&code=test','GET',undefined,{cookie});assert.ok(result.headers.location.startsWith('/#login?error='));
 }finally{app.close();}
});

test('Group memory reveal creates one deduplicated memory when all party members finish',async()=>{
 const app=createBackend();try{
  const a=client(app),b=client(app),outsider=client(app);
  await a('/api/signup','POST',{...account('Alice'),username:'chai_alice',ageBand:'18+'});
  await b('/api/signup','POST',{...account('Bob'),username:'chai_bob',ageBand:'18+'});
  await outsider('/api/signup','POST',{...account('Eve'),username:'eve_outsider',ageBand:'18+'});
  const intro={answers:{break:'crew',role:'spark',souvenir:'laugh'},ageBand:'18+',stage:'college',learn:true};
  await a('/api/onboarding','POST',intro);await b('/api/onboarding','POST',intro);
  const party=(await a('/api/parties','POST',{name:'Courtyard Crew'})).data.party;
  await b('/api/parties/join','POST',{code:party.code});
  let shared=(await a('/api/parties/'+party.id)).data;
  assert.equal(shared.memories.length,0);
  let ra=(await a('/api/chapters/'+shared.chapter.id+'/start','POST',{})).data.run;
  while(ra.status!=='finished'){ra=(await a('/api/runs/'+ra.id+'/answer','POST',{version:ra.version,answer:ra.step.options?.[0]||'Note'})).data.run;}
  shared=(await a('/api/parties/'+party.id)).data;
  assert.equal(shared.memories.length,0,'single member completion must not trigger reveal');
  let rb=(await b('/api/chapters/'+shared.chapter.id+'/start','POST',{})).data.run;
  while(rb.status!=='finished'){rb=(await b('/api/runs/'+rb.id+'/answer','POST',{version:rb.version,answer:rb.step.options?.at(-1)||'Note'})).data.run;}
  shared=(await a('/api/parties/'+party.id)).data;
  assert.equal(shared.chapter.number,2);
  assert.equal(shared.memories.length,1);
  const mem=shared.memories[0];
  assert.equal(mem.partyName,'Courtyard Crew');
  assert.equal(mem.contributions.length,2);
  assert.deepEqual(mem.members,['chai_alice','chai_bob']);
  assert.equal((await a('/api/entries')).data.partyMemories.length,1);
  assert.equal((await b('/api/party-memories')).data.memories.length,1);
  assert.equal((await a(`/api/parties/${party.id}/memories/${mem.id}`)).status,200);
  assert.equal((await outsider(`/api/parties/${party.id}/memories/${mem.id}`)).status,404);
  shared=(await a('/api/parties/'+party.id)).data;
  assert.equal(shared.memories.length,1,'revisiting party must not duplicate memory');
 }finally{app.close();}
});

test('Yearbook, What If?, Collectibles, Open Later Capsules, and Activity Feed work together securely',async()=>{
 let clock=Date.now();
 const app=createBackend({now:()=>clock});
 try{
  const a=client(app),b=client(app),outsider=client(app);
  await a('/api/signup','POST',{...account('Alice'),username:'yb_alice',ageBand:'18+'});
  await b('/api/signup','POST',{...account('Bob'),username:'yb_bob',ageBand:'18+'});
  await outsider('/api/signup','POST',{...account('Eve'),username:'yb_eve',ageBand:'18+'});
  const intro={answers:{break:'crew',role:'spark',souvenir:'laugh'},ageBand:'18+',stage:'college',learn:true};
  await a('/api/onboarding','POST',intro);await b('/api/onboarding','POST',intro);
  const party=(await a('/api/parties','POST',{name:'Five Feature Crew'})).data.party;
  await b('/api/parties/join','POST',{code:party.code});

  // Complete Chapter 1 (adventure) and Chapter 2 (story) with both members
  for(const chNum of [1,2]){
   const shared=(await a('/api/parties/'+party.id)).data;
   assert.equal(shared.chapter.number,chNum);
   let ra=(await a('/api/chapters/'+shared.chapter.id+'/start','POST',{})).data.run;
   while(ra.status!=='finished'){ra=(await a('/api/runs/'+ra.id+'/answer','POST',{version:ra.version,answer:ra.step.options?.[0]||'Note'})).data.run;}
   let rb=(await b('/api/chapters/'+shared.chapter.id+'/start','POST',{})).data.run;
   while(rb.status!=='finished'){rb=(await b('/api/runs/'+rb.id+'/answer','POST',{version:rb.version,answer:rb.step.options?.[0]||'Note'})).data.run;}
  }

  // Complete Chapter 3 (memory) to test What If? unsupported message
  const ch3=(await a('/api/parties/'+party.id)).data.chapter;
  let r3a=(await a('/api/chapters/'+ch3.id+'/start','POST',{})).data.run;
  r3a=(await a('/api/runs/'+r3a.id+'/answer','POST',{version:r3a.version,answer:'Private memory note A'})).data.run;
  let r3b=(await b('/api/chapters/'+ch3.id+'/start','POST',{})).data.run;
  r3b=(await b('/api/runs/'+r3b.id+'/answer','POST',{version:r3b.version,answer:'Private memory note B'})).data.run;

  const after=(await a('/api/parties/'+party.id)).data;
  const ch2=after.chapters.find(c=>c.number===2);
  const ch3Done=after.chapters.find(c=>c.number===3);

  // 1. Yearbook
  const yb=(await a(`/api/parties/${party.id}/yearbook`)).data;
  assert.equal(yb.items.length,3);
  assert.equal((await a(`/api/parties/${party.id}/yearbook?category=story`)).data.items.length,1);
  assert.equal((await a(`/api/parties/${party.id}/yearbook?member=yb_alice`)).data.items.length,3);
  assert.equal((await outsider(`/api/parties/${party.id}/yearbook`)).status,404);

  // 2. What If?
  const wi=(await a(`/api/parties/${party.id}/chapters/${ch2.id}/what-if`)).data;
  assert.equal(wi.supported,true);
  assert.ok(wi.branches.length>=2);
  const alt=wi.branches.find(x=>!x.isOriginal)||wi.branches[1];
  const exp=await a(`/api/parties/${party.id}/chapters/${ch2.id}/what-if`,'POST',{key:alt.key});
  assert.equal(exp.status,201);
  assert.equal(exp.data.explorations.length,1);
  assert.equal((await a(`/api/parties/${party.id}/yearbook`)).data.items.length,3,'What If must not add to Yearbook');
  const wiMem=(await a(`/api/parties/${party.id}/chapters/${ch3Done.id}/what-if`)).data;
  assert.equal(wiMem.supported,false);

  // 3. Collectibles
  const cols=(await a(`/api/parties/${party.id}/collectibles`)).data;
  const unlockedKeys=cols.collectibles.filter(c=>c.unlocked).map(c=>c.key);
  assert.ok(unlockedKeys.includes('the_originals'));
  assert.ok(unlockedKeys.includes('first_adventure'));
  assert.ok(unlockedKeys.includes('full_house'));
  assert.ok(unlockedKeys.includes('adventure_seekers'));
  assert.ok(unlockedKeys.includes('memory_keepers'));
  assert.ok(!unlockedKeys.includes('time_travellers'));
  assert.equal((await outsider(`/api/parties/${party.id}/collectibles`)).status,404);

  // 4. Open Later (Group Time Capsule)
  const unlockAt=new Date(clock+3600000).toISOString();
  const capCreate=await a(`/api/parties/${party.id}/capsules`,'POST',{title:'Semester Finale',description:'Open after finals',unlockAt,message:'Alice secret note'});
  assert.equal(capCreate.status,201);
  const capId=capCreate.data.capsule.id;
  await b(`/api/parties/${party.id}/capsules/${capId}/contribute`,'POST',{message:'Bob secret note'});
  const lockedList=(await a(`/api/parties/${party.id}/capsules`)).data;
  assert.equal(lockedList.capsules[0].unlocked,false);
  assert.equal(lockedList.capsules[0].contributors[0].body,null,'locked capsule must hide contribution bodies');
  assert.equal((await a(`/api/parties/${party.id}/capsules/${capId}/open`,'POST',{})).status,403);
  assert.equal((await outsider(`/api/parties/${party.id}/capsules`)).status,404);

  // Advance clock past unlockAt and open capsule
  clock+=3600001;
  const opened=await b(`/api/parties/${party.id}/capsules/${capId}/open`,'POST',{});
  assert.equal(opened.status,200);
  assert.equal(opened.data.capsule.opened,true);
  assert.ok(opened.data.capsule.contributors.some(c=>c.body==='Alice secret note'));
  assert.ok(opened.data.capsule.contributors.some(c=>c.body==='Bob secret note'));
  assert.equal((await a(`/api/parties/${party.id}/yearbook`)).data.items.length,4,'opened capsule appears in Yearbook');
  const colsAfter=(await a(`/api/parties/${party.id}/collectibles`)).data;
  assert.ok(colsAfter.collectibles.find(c=>c.key==='time_travellers').unlocked);

  // 5. Activity Feed
  const feed=(await a(`/api/parties/${party.id}/activity?limit=5`)).data;
  assert.equal(feed.activities.length,5);
  assert.equal(feed.hasMore,true);
  const nextPage=(await a(`/api/parties/${party.id}/activity?limit=5&offset=5`)).data;
  assert.ok(nextPage.activities.length>=1);
  assert.equal((await outsider(`/api/parties/${party.id}/activity`)).status,404);
 }finally{app.close();}
});
