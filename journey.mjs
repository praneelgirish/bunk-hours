import {randomUUID,randomBytes} from 'node:crypto';
import {findQuest,quests,stepFor,advance,ending} from './quests.mjs';

export const ageBands=['13-15','16-17','18+'];
export const prompts=[
 {id:'break',title:'An unexpected free period. Where do you drift?',options:[['wander','Find a new corner and make something creative'],['crew','Find my people and start laughing'],['keep','Save a small moment I’ll want to remember']]},
 {id:'role',title:'Your group’s plan changes. What sounds like you?',options:[['spark','Make up something funny on the spot'],['spot','Notice a detail nobody else saw'],['care','Make sure everyone feels included']]},
 {id:'souvenir',title:'Which souvenir would you keep from a good day?',options:[['laugh','An inside joke and a ridiculous playlist'],['find','A tiny discovery or a favourite photo'],['meaning','A kind message or a future memory']]}
];
const tags={wander:['photography','mystery'],crew:['friendship','humour'],keep:['nostalgia','kindness'],spark:['humour','friendship'],spot:['mystery','photography'],care:['kindness','friendship'],laugh:['humour','friendship'],find:['mystery','photography'],meaning:['nostalgia','kindness']};
const stageInfo=[
 ['The little detour','Every good story needs an ordinary place seen differently.'],
 ['The plot thickens','You found your opening scene. Now let a choice change the story.'],
 ['Something worth keeping','Between the unexpected bits, notice the people who made them good.'],
 ['The secret side of ordinary','There is another small discovery hiding in a familiar day.'],
 ['A different kind of main character','The next twist is about how you show up for each other.'],
 ['A note for the next chapter','Keep one little piece of this story before the next adventure begins.']
];
const categories=['adventure','story','memory','adventure','story','memory'];
export function createJourneys({db,now,fail,text,makeRun,viewRun,readState,crypto,requireVerifiedEmail}){
 const get=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),run=(s,...a)=>db.prepare(s).run(...a);
 db.exec(`CREATE TABLE IF NOT EXISTS play_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,answers TEXT,learn INTEGER DEFAULT 1,stage TEXT,updated INTEGER);
 CREATE TABLE IF NOT EXISTS parties(id TEXT PRIMARY KEY,name TEXT,code TEXT UNIQUE,owner TEXT REFERENCES users(id),created INTEGER,archived INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS party_members(party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,active INTEGER DEFAULT 1,joined INTEGER,PRIMARY KEY(party_id,user_id));
 CREATE TABLE IF NOT EXISTS chapters(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,number INTEGER,quest_id TEXT,title TEXT,intro TEXT,status TEXT DEFAULT 'open',created INTEGER);
 CREATE UNIQUE INDEX IF NOT EXISTS personal_chapter ON chapters(user_id,number) WHERE party_id IS NULL;
 CREATE UNIQUE INDEX IF NOT EXISTS party_chapter ON chapters(party_id,number) WHERE user_id IS NULL;
 CREATE TABLE IF NOT EXISTS chapter_runs(chapter_id TEXT REFERENCES chapters(id) ON DELETE CASCADE,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,run_id TEXT UNIQUE REFERENCES runs(id) ON DELETE SET NULL,complete INTEGER DEFAULT 0,passed INTEGER DEFAULT 0,PRIMARY KEY(chapter_id,user_id));
 CREATE TABLE IF NOT EXISTS party_memories(id TEXT PRIMARY KEY,chapter_id TEXT UNIQUE REFERENCES chapters(id) ON DELETE CASCADE,party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,number INTEGER,quest_id TEXT,title TEXT,summary TEXT,outcome_title TEXT,outcome_body TEXT,contributions TEXT,members TEXT,created INTEGER);
 CREATE TABLE IF NOT EXISTS what_if_explorations(id TEXT PRIMARY KEY,chapter_id TEXT REFERENCES chapters(id) ON DELETE CASCADE,party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,quest_id TEXT,original_choice TEXT,alternate_choice TEXT,outcome_title TEXT,outcome_body TEXT,steps TEXT,created INTEGER,UNIQUE(chapter_id,user_id,alternate_choice));
 CREATE TABLE IF NOT EXISTS party_collectibles(id TEXT PRIMARY KEY,party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,key TEXT NOT NULL,unlocked_at INTEGER,UNIQUE(party_id,key));
 CREATE TABLE IF NOT EXISTS party_capsules(id TEXT PRIMARY KEY,party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,creator_id TEXT REFERENCES users(id) ON DELETE CASCADE,title TEXT NOT NULL,description TEXT,unlock_at INTEGER NOT NULL,opened_at INTEGER DEFAULT 0,created INTEGER);
 CREATE TABLE IF NOT EXISTS party_capsule_contributions(capsule_id TEXT REFERENCES party_capsules(id) ON DELETE CASCADE,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,body TEXT NOT NULL,updated INTEGER,PRIMARY KEY(capsule_id,user_id));
 CREATE TABLE IF NOT EXISTS party_activities(id TEXT PRIMARY KEY,party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,type TEXT NOT NULL,message TEXT NOT NULL,link TEXT,dedupe_key TEXT UNIQUE,created INTEGER);
 CREATE INDEX IF NOT EXISTS party_activities_feed ON party_activities(party_id,created DESC);`);
 const COLLECTIBLES=[
  {key:'the_originals',title:'The Originals',description:'Every great friendship anthology starts with chapter one.',requirement:'Complete your party’s first chapter together.',category:'milestone',icon:'✦'},
  {key:'first_adventure',title:'First Adventure',description:'Stepped away from the usual routine for a shared quest.',requirement:'Complete your first Adventure or Story quest as a party.',category:'adventure',icon:'⌁'},
  {key:'full_house',title:'Full House',description:'Everyone showed up and added their voice to the chapter.',requirement:'Complete a chapter with 2+ members where everyone contributes (no passes).',category:'friendship',icon:'★'},
  {key:'story_makers',title:'Story Makers',description:'Plot twists are better when everyone has a hand on the wheel.',requirement:'Complete 2 or more Story quests together.',category:'story',icon:'✧'},
  {key:'memory_keepers',title:'Memory Keepers',description:'Collected multiple moments worth revisiting later.',requirement:'Save 2 or more group memories in your party.',category:'memory',icon:'✉'},
  {key:'adventure_seekers',title:'Adventure Seekers',description:'Explored different kinds of quests across campus life.',requirement:'Complete chapters across at least 2 different quest categories.',category:'exploration',icon:'◈'},
  {key:'time_travellers',title:'Time Travellers',description:'Sent a note forward in time and met it there together.',requirement:'Open a group time capsule after its unlock date.',category:'capsule',icon:'⌛'},
  {key:'the_unforgettable',title:'The Unforgettable',description:'A full shelf of shared stories, inside jokes, and keepsakes.',requirement:'Reach 5 total group memories and opened capsules.',category:'milestone',icon:'❖'}
 ];
 function recordActivity(partyId,actorId,type,message,link=null,dedupeKey=null){
  if(!partyId)return;
  run('INSERT OR IGNORE INTO party_activities(id,party_id,actor_id,type,message,link,dedupe_key,created) VALUES(?,?,?,?,?,?,?,?)',
   randomUUID(),partyId,actorId||null,type,message,link,dedupeKey,now());
 }
 function unlockCollectible(partyId,key){
  const def=COLLECTIBLES.find(c=>c.key===key);if(!def)return false;
  if(get('SELECT 1 FROM party_collectibles WHERE party_id=? AND key=?',partyId,key))return false;
  const res=run('INSERT OR IGNORE INTO party_collectibles(id,party_id,key,unlocked_at) VALUES(?,?,?,?)',randomUUID(),partyId,key,now());
  if(res.changes){recordActivity(partyId,null,'collectible_unlocked',`Your party unlocked a new collectible: “${def.title}”.`,`#party/${partyId}/collection`,`collectible:${partyId}:${key}`);return true;}
  return false;
 }
 function evaluateCollectibles(partyId){
  if(!partyId)return;
  const completed=all("SELECT * FROM chapters WHERE party_id=? AND status='complete'",partyId);
  const mems=all('SELECT * FROM party_memories WHERE party_id=?',partyId);
  const openedCaps=all('SELECT * FROM party_capsules WHERE party_id=? AND opened_at>0',partyId);
  if(completed.some(c=>c.number===1))unlockCollectible(partyId,'the_originals');
  const cats=new Set();let storyCount=0,hasAdvOrStory=false;
  for(const c of completed){const q=findQuest(c.quest_id);if(!q)continue;cats.add(q.category);if(q.category==='story')storyCount++;if(q.category==='adventure'||q.category==='story')hasAdvOrStory=true;}
  if(hasAdvOrStory)unlockCollectible(partyId,'first_adventure');
  if(storyCount>=2)unlockCollectible(partyId,'story_makers');
  if(mems.length>=2)unlockCollectible(partyId,'memory_keepers');
  if(cats.size>=2)unlockCollectible(partyId,'adventure_seekers');
  if(openedCaps.length>=1)unlockCollectible(partyId,'time_travellers');
  if(mems.length+openedCaps.length>=5)unlockCollectible(partyId,'the_unforgettable');
  for(const m of mems){
   const contribs=JSON.parse(m.contributions||'[]');
   if(contribs.length>=2&&contribs.every(c=>!c.passed)){unlockCollectible(partyId,'full_house');break;}
  }
 }
 const profile=id=>get('SELECT * FROM play_profiles WHERE user_id=?',id);
 const people=party=>all('SELECT u.id,u.username,u.code,u.age_band FROM party_members m JOIN users u ON u.id=m.user_id WHERE m.party_id=? AND m.active=1 ORDER BY m.joined',party);
 const display=u=>({id:u.id,username:u.username,name:u.username,friendCode:u.code});
 function partyFor(id,user){if(requireVerifiedEmail&&user.email&&!user.email_verified)fail(403,'Verify your email before joining friends.');const p=get('SELECT p.* FROM parties p JOIN party_members m ON p.id=m.party_id WHERE p.id=? AND m.user_id=? AND m.active=1 AND p.archived=0',id,user.id);if(!p)fail(404,'This party is private or you are no longer a member.');return p;}
 function weights(ids,partyId=null){const scores={};for(const id of ids){const u=get('SELECT preferences FROM users WHERE id=?',id);for(const tag of JSON.parse(u?.preferences||'[]'))scores[tag]=(scores[tag]||0)+3;const p=profile(id);if(p?.learn){const completed=partyId?all("SELECT r.id,r.quest_id,r.state FROM runs r JOIN chapter_runs cr ON cr.run_id=r.id JOIN chapters c ON c.id=cr.chapter_id WHERE cr.user_id=? AND c.party_id=? AND r.status='finished' ORDER BY r.rowid DESC LIMIT 18",id,partyId):all("SELECT r.id,r.quest_id,r.state FROM runs r JOIN members m ON r.id=m.run_id WHERE m.user_id=? AND r.status='finished' ORDER BY r.rowid DESC LIMIT 18",id);for(const r of completed){const q=findQuest(r.quest_id);if(!q)continue;scores[q.interest]=(scores[q.interest]||0)+1;if(q.category==='memory')continue;for(const h of readState(r).history||[]){for(const [tag,pattern] of [['humour',/funny|chaos|pigeon|dramatic|superhero|meme/i],['kindness',/include|thank|kind|seat|invite/i],['mystery',/clue|detail|mystery|find|secret/i],['photography',/photo|frame|colour|cover/i]])if(pattern.test(h.answer))scores[tag]=(scores[tag]||0)+.25;}}}}return scores;}
 function playStyle(scores){const top=Object.entries(scores).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([key])=>key);return top.length?top.join(' + '):'A little curiosity, a little possibility';}
 function scopeChapters(userId,partyId){return partyId?all('SELECT * FROM chapters WHERE party_id=? ORDER BY number',partyId):all('SELECT * FROM chapters WHERE user_id=? AND party_id IS NULL ORDER BY number',userId);}
 function createPartyMemory(chapter){
  if(!chapter.party_id||get('SELECT 1 FROM party_memories WHERE chapter_id=?',chapter.id))return;
  const party=get('SELECT * FROM parties WHERE id=?',chapter.party_id),q=findQuest(chapter.quest_id);
  if(!party||!q)return;
  const rows=all('SELECT cr.*,u.username FROM chapter_runs cr JOIN users u ON u.id=cr.user_id WHERE cr.chapter_id=? ORDER BY cr.rowid',chapter.id);
  const contributions=[];
  for(const r of rows){
   if(r.passed){contributions.push({username:r.username,passed:true,choices:[],outcomeTitle:'Passed this chapter',outcomeBody:''});continue;}
   if(!r.run_id)continue;
   const runRow=get('SELECT * FROM runs WHERE id=?',r.run_id);if(!runRow)continue;
   const state=readState(runRow),res=state.result||ending(q,{history:state.history||[]});
   if(q.category==='memory'){contributions.push({username:r.username,passed:false,choices:['Contributed a private keepsake'],outcomeTitle:res[0]||q.title,outcomeBody:''});}
   else{contributions.push({username:r.username,passed:false,choices:(state.history||[]).map(h=>h.answer),outcomeTitle:res[0]||q.title,outcomeBody:res[1]||''});}
  }
  const active=contributions.filter(c=>!c.passed&&c.choices.length),members=contributions.map(c=>c.username);
  let title,summary,outcomeTitle,outcomeBody;
  if(!active.length){
   title=`${chapter.title} — A Quiet Intermission`;
   outcomeTitle='Taking a breather together';
   outcomeBody=`Everyone in ${party.name} passed on “${q.title}” and kept the party moving to the next chapter.`;
   summary=`${party.name} paused briefly on Chapter ${chapter.number} before continuing together.`;
  }else if(q.category==='memory'){
   title=`${q.title.replace(/\.$/,'')} · ${party.name}`;
   outcomeTitle=`${active.length} keepsake${active.length===1?'':'s'} preserved`;
   outcomeBody=`${active.map(c=>'@'+c.username).join(', ')} each sealed a personal moment for “${q.title}”. Individual notes stay private in each member’s own scrapbook.`;
   summary=`${active.length} member${active.length===1?'':'s'} contributed private keepsakes to Chapter ${chapter.number}.`;
  }else{
   const counts={};for(const c of active)counts[c.outcomeTitle]=(counts[c.outcomeTitle]||0)+1;
   const topOutcome=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0];
   const featured=active.find(c=>c.outcomeTitle===topOutcome)||active.at(-1);
   title=`${featured.outcomeTitle.replace(/\.$/,'')} — ${q.title}`;
   outcomeTitle=featured.outcomeTitle;
   outcomeBody=featured.outcomeBody;
   summary=`In Chapter ${chapter.number} (“${q.title}”), ${active.map(c=>`@${c.username} chose “${c.choices.at(-1)}”`).join('; ')}.`;
  }
  const memId=randomUUID();
  const ins=run('INSERT OR IGNORE INTO party_memories(id,chapter_id,party_id,number,quest_id,title,summary,outcome_title,outcome_body,contributions,members,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
   memId,chapter.id,chapter.party_id,chapter.number,q.id,title,summary,outcomeTitle,outcomeBody,JSON.stringify(contributions),JSON.stringify(members),now());
  if(ins.changes){
   recordActivity(chapter.party_id,null,'quest_completed',`Your party completed Chapter ${chapter.number}: “${q.title}”.`,`#party-memory/${chapter.party_id}/${memId}`,`ch_done:${chapter.id}`);
   recordActivity(chapter.party_id,null,'memory_created',`A new group memory was added to Our Yearbook: “${title}”.`,`#party/${chapter.party_id}/yearbook`,`mem_yb:${chapter.id}`);
   evaluateCollectibles(chapter.party_id);
  }
 }
 function memoryView(m){
  const p=get('SELECT name FROM parties WHERE id=?',m.party_id),c=get('SELECT title FROM chapters WHERE id=?',m.chapter_id),q=findQuest(m.quest_id);
  return {id:m.id,chapterId:m.chapter_id,partyId:m.party_id,partyName:p?.name||'Party',number:m.number,questId:m.quest_id,questTitle:q?.title||m.quest_id,category:q?.category||'story',chapterTitle:c?.title||`Chapter ${m.number}`,title:m.title,summary:m.summary,outcomeTitle:m.outcome_title,outcomeBody:m.outcome_body,contributions:JSON.parse(m.contributions||'[]'),members:JSON.parse(m.members||'[]'),created:m.created};
 }
 function memoriesForUser(userId){
  const rows=all('SELECT pm.* FROM party_memories pm JOIN party_members m ON m.party_id=pm.party_id JOIN parties p ON p.id=pm.party_id WHERE m.user_id=? AND m.active=1 AND p.archived=0 ORDER BY pm.created DESC',userId);
  return rows.map(memoryView);
 }
 function syncChapter(chapter){const ids=chapter.party_id?people(chapter.party_id).map(p=>p.id):[chapter.user_id];if(ids.length&&ids.every(id=>get('SELECT complete FROM chapter_runs WHERE chapter_id=? AND user_id=?',chapter.id,id)?.complete)){run("UPDATE chapters SET status='complete' WHERE id=?",chapter.id);if(chapter.party_id)createPartyMemory(chapter);}}
 function ensure(user,partyId=null){let chapters=scopeChapters(user.id,partyId);if(chapters.at(-1)?.status==='open'){syncChapter(chapters.at(-1));chapters=scopeChapters(user.id,partyId);}if(!chapters.length||chapters.at(-1).status==='complete'){
  const number=chapters.length+1,index=(number-1)%6,partyPeople=partyId?people(partyId):[user],scores=weights(partyPeople.map(p=>p.id),partyId),younger=partyPeople.some(p=>p.age_band!=='18+'),profiles=partyPeople.map(p=>profile(p.id));const school=younger||profiles.some(p=>p?.stage==='school');
  let candidates=quests.filter(q=>q.category===categories[index]&&(!partyId||q.id!=='capsule')&&(school?q.audience==='school':q.audience!=='school'));
  const used=chapters.slice(Math.max(0,chapters.length-6)).map(c=>c.quest_id);const fresh=candidates.filter(q=>!used.includes(q.id));if(fresh.length)candidates=fresh;
  candidates.sort((a,b)=>(scores[b.interest]||0)-(scores[a.interest]||0)||quests.indexOf(a)-quests.indexOf(b));const q=candidates[0],id=randomUUID();let intro=stageInfo[index][1];if(number>1)intro=`After “${chapters.at(-1).title}”, ${intro.charAt(0).toLowerCase()+intro.slice(1)}`;
  run('INSERT INTO chapters(id,user_id,party_id,number,quest_id,title,intro,created) VALUES(?,?,?,?,?,?,?,?)',id,partyId?null:user.id,partyId,number,q.id,stageInfo[index][0],intro,now());chapters=scopeChapters(user.id,partyId);
 }return chapters;}
 function chapterView(c,user,partyId){const q=findQuest(c.quest_id),mine=get('SELECT * FROM chapter_runs WHERE chapter_id=? AND user_id=?',c.id,user.id),participants=partyId?people(partyId):[user],done=participants.filter(p=>get('SELECT complete FROM chapter_runs WHERE chapter_id=? AND user_id=?',c.id,p.id)?.complete).length;return {id:c.id,number:c.number,title:c.title,intro:c.intro,status:c.status,questId:q.id,questTitle:q.title,category:q.category,description:q.description,complete:Boolean(mine?.complete),passed:Boolean(mine?.passed),runId:mine?.run_id||null,done,total:participants.length,unlockNote:q.id==='capsule'?'Your letter will be sealed for seven days. You can pass this chapter instead.':null};}
 function timeline(user,partyId=null){if(!profile(user.id))return {onboardingRequired:true,prompts};const p=partyId?partyFor(partyId,user):null,chapters=ensure(user,partyId),members=p?people(p.id):[user],scores=weights(members.map(m=>m.id),partyId),memories=p?all('SELECT * FROM party_memories WHERE party_id=? ORDER BY number DESC',p.id).map(memoryView):[];return {onboardingRequired:false,learning:Boolean(profile(user.id)?.learn),party:p?{id:p.id,name:p.name,code:p.code,owner:p.owner,members:members.map(display)}:null,style:playStyle(scores),chapter:chapterView(chapters.at(-1),user,partyId),chapters:chapters.map(c=>chapterView(c,user,partyId)),memories,prompts};}
 function finishRun(row){const assignment=get('SELECT cr.*,c.party_id,c.number,c.quest_id FROM chapter_runs cr JOIN chapters c ON c.id=cr.chapter_id WHERE cr.run_id=?',row.id);if(!assignment)return;run('UPDATE chapter_runs SET complete=1 WHERE run_id=?',row.id);if(assignment.party_id){const u=get('SELECT username FROM users WHERE id=?',assignment.user_id);recordActivity(assignment.party_id,assignment.user_id,'member_completed',`@${u?.username||'A member'} completed their part of Chapter ${assignment.number}.`,`#party/${assignment.party_id}`,`member_done:${assignment.chapter_id}:${assignment.user_id}`);}const chapter=get('SELECT * FROM chapters WHERE id=?',assignment.chapter_id);if(chapter)syncChapter(chapter);}
 function capsuleView(c,user){
  const creator=get('SELECT username FROM users WHERE id=?',c.creator_id);
  const unlocked=now()>=c.unlock_at;
  const opened=Boolean(c.opened_at&&c.opened_at>0);
  const contribs=all('SELECT cc.*,u.username FROM party_capsule_contributions cc JOIN users u ON u.id=cc.user_id WHERE cc.capsule_id=? ORDER BY cc.updated',c.id);
  const mine=contribs.find(x=>x.user_id===user.id);
  return {
   id:c.id,partyId:c.party_id,title:c.title,description:c.description,
   creatorUsername:creator?.username||'member',
   unlockAt:c.unlock_at,openedAt:c.opened_at||0,created:c.created,
   unlocked,opened,canOpen:unlocked&&!opened,
   myContribution:mine?(crypto?crypto.open(mine.body,'pcapsule:'+c.id+':'+user.id):mine.body):null,
   contributorCount:contribs.length,
   contributors:contribs.map(x=>({username:x.username,updated:x.updated,body:opened?(crypto?crypto.open(x.body,'pcapsule:'+c.id+':'+x.user_id):x.body):null}))
  };
 }
 function chapterFor(id,user){const chapter=get('SELECT * FROM chapters WHERE id=?',id);if(!chapter)fail(404,'This chapter is unavailable.');if(chapter.party_id)partyFor(chapter.party_id,user);else if(chapter.user_id!==user.id)fail(404,'This chapter is private.');return chapter;}
 function handle({path,method,body,user,query=new URLSearchParams()}){
  if(method==='GET'&&path==='/api/onboarding')return {data:{prompts,ageBands,profile:profile(user.id)?{answers:JSON.parse(profile(user.id).answers),learn:Boolean(profile(user.id).learn),stage:profile(user.id).stage}:null}};
  if(method==='POST'&&path==='/api/onboarding'){const answers={};for(const p of prompts){if(!p.options.some(([id])=>id===body.answers?.[p.id]))fail(400,'Choose one answer for each little introduction.');answers[p.id]=body.answers[p.id];}if(!ageBands.includes(body.ageBand)||!['school','college','other'].includes(body.stage))fail(400,'Choose your age group and school or college context.');const counts={};for(const answer of Object.values(answers))for(const tag of tags[answer])counts[tag]=(counts[tag]||0)+1;const selected=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([tag])=>tag);run('INSERT INTO play_profiles VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET answers=excluded.answers,learn=excluded.learn,stage=excluded.stage,updated=excluded.updated',user.id,JSON.stringify(answers),body.learn===true?1:0,body.stage,now());run('UPDATE users SET preferences=?,age_band=? WHERE id=?',JSON.stringify(selected),body.ageBand,user.id);return {data:{ok:true,interests:selected,style:playStyle(counts)}};}
  if(method==='GET'&&path==='/api/timeline')return {data:timeline(user)};
  if(method==='GET'&&path==='/api/parties'){const rows=all('SELECT p.* FROM parties p JOIN party_members m ON p.id=m.party_id WHERE m.user_id=? AND m.active=1 AND p.archived=0 ORDER BY p.created DESC',user.id);return {data:{parties:rows.map(p=>{const current=scopeChapters(null,p.id).at(-1);return {id:p.id,name:p.name,members:people(p.id).length,chapter:current?.number||1,style:playStyle(weights(people(p.id).map(m=>m.id),p.id))};})}};}
  if(method==='POST'&&path==='/api/parties'){if(!profile(user.id))fail(409,'Tell us a little about your play style first.');if(get('SELECT count(*) AS count FROM party_members WHERE user_id=? AND active=1',user.id).count>=12)fail(400,'You can belong to up to 12 parties.');const id=randomUUID(),name=text(body.name,50),code=randomBytes(6).toString('hex').toUpperCase();run('INSERT INTO parties(id,name,code,owner,created) VALUES(?,?,?,?,?)',id,name,code,user.id,now());run('INSERT INTO party_members VALUES(?,?,1,?)',id,user.id,now());recordActivity(id,user.id,'party_created',`@${user.username} created “${name}”.`,`#party/${id}`,`party_created:${id}`);return {status:201,data:timeline(user,id)};}
  if(method==='POST'&&path==='/api/parties/join'){if(!profile(user.id))fail(409,'Tell us a little about your play style first.');const p=get('SELECT * FROM parties WHERE code=? AND archived=0',text(body.code,12).toUpperCase());if(!p)fail(404,'Check your private party code and try again.');const membership=get('SELECT active FROM party_members WHERE party_id=? AND user_id=?',p.id,user.id);if(membership?.active===-1)fail(403,'You were removed from this party. Ask its creator about joining another party.');if(!membership?.active){if(people(p.id).length>=12)fail(409,'This party is full (12 people).');if(get('SELECT count(*) AS count FROM party_members WHERE user_id=? AND active=1',user.id).count>=12)fail(400,'You can belong to up to 12 parties.');run('INSERT INTO party_members VALUES(?,?,1,?) ON CONFLICT(party_id,user_id) DO UPDATE SET active=1,joined=excluded.joined',p.id,user.id,now());recordActivity(p.id,user.id,'member_joined',`@${user.username} joined the party.`,`#party/${p.id}`,`joined:${p.id}:${user.id}:${now()}`);}return {data:timeline(user,p.id)};}
  if(method==='GET'&&path==='/api/party-memories')return {data:{memories:memoriesForUser(user.id)}};
  const memMatch=path.match(/^\/api\/parties\/([\w-]+)\/memories\/([\w-]+)$/);
  if(memMatch&&method==='GET'){partyFor(memMatch[1],user);const m=get('SELECT * FROM party_memories WHERE id=? AND party_id=?',memMatch[2],memMatch[1]);if(!m)fail(404,'This group memory could not be found.');return {data:{memory:memoryView(m)}};}
  const ybMatch=path.match(/^\/api\/parties\/([\w-]+)\/yearbook$/);
  if(ybMatch&&method==='GET'){
   const p=partyFor(ybMatch[1],user),catFilter=query.get('category')||'all',memberFilter=query.get('member')||'all';
   const memEntries=all('SELECT * FROM party_memories WHERE party_id=? ORDER BY number DESC',p.id).map(m=>{const v=memoryView(m);return {kind:'memory',id:v.id,partyId:p.id,number:v.number,title:v.title,description:v.outcomeBody,summary:v.summary,category:v.category,questTitle:v.questTitle,members:v.members,created:v.created,link:`#party-memory/${p.id}/${v.id}`};});
   const capEntries=all('SELECT * FROM party_capsules WHERE party_id=? AND opened_at>0 ORDER BY opened_at DESC',p.id).map(c=>{const v=capsuleView(c,user);return {kind:'capsule',id:v.id,partyId:p.id,number:null,title:v.title,description:v.description||'A group time capsule opened together.',summary:`${v.contributorCount} contribution${v.contributorCount===1?'':'s'} · Sealed ${new Date(v.created).toLocaleDateString('en-IN')}`,category:'capsule',questTitle:'Open Later Capsule',members:v.contributors.map(x=>x.username),created:v.openedAt,link:`#party/${p.id}/capsules`};});
   let items=[...memEntries,...capEntries].sort((a,b)=>b.created-a.created);
   if(catFilter!=='all')items=items.filter(i=>i.category===catFilter);
   if(memberFilter!=='all')items=items.filter(i=>i.members.includes(memberFilter));
   return {data:{party:{id:p.id,name:p.name,members:people(p.id).map(display)},items}};
  }
  const wiMatch=path.match(/^\/api\/parties\/([\w-]+)\/chapters\/([\w-]+)\/what-if$/);
  if(wiMatch){
   const [,partyId,chapterId]=wiMatch,p=partyFor(partyId,user),c=get('SELECT * FROM chapters WHERE id=? AND party_id=?',chapterId,partyId);
   if(!c||c.status!=='complete')fail(404,'What If? is available once a chapter is complete.');
   const q=findQuest(c.quest_id),mem=get('SELECT * FROM party_memories WHERE chapter_id=?',c.id);
   const saved=all('SELECT * FROM what_if_explorations WHERE chapter_id=? AND user_id=? ORDER BY created DESC',c.id,user.id).map(e=>({id:e.id,originalChoice:e.original_choice,alternateChoice:e.alternate_choice,outcomeTitle:e.outcome_title,outcomeBody:e.outcome_body,steps:JSON.parse(e.steps||'[]'),created:e.created}));
   if(!q||q.category==='memory'||!q.steps.some(s=>Array.isArray(s[2])&&s[2].length>1)){
    return {data:{supported:false,reason:'Memory chapters hold personal keepsakes rather than branching choices, so there isn’t an alternate branch to explore.',chapter:{id:c.id,number:c.number,title:c.title,questTitle:q?.title||c.quest_id},original:mem?memoryView(mem):null,explorations:saved}};
   }
   const memObj=mem?memoryView(mem):null;
   const originalChoices=memObj?memObj.contributions.filter(x=>!x.passed&&x.choices.length).flatMap(x=>x.choices):[];
   const branches=[];
   function walk(state){
    if(state.index>=q.steps.length){const res=ending(q,state);const last=state.history.at(-1)?.answer||'';branches.push({key:state.history.map(h=>h.answer).join(' → '),lastChoice:last,steps:state.history,outcomeTitle:res[0],outcomeBody:res[1],isOriginal:originalChoices.includes(last)});return;}
    const st=stepFor(q,state);for(const opt of (st[2]||[]))walk(advance(q,state,opt));
   }
   walk({index:0,history:[]});
   if(method==='GET')return {data:{supported:true,chapter:{id:c.id,number:c.number,title:c.title,questId:q.id,questTitle:q.title},original:memObj,branches,explorations:saved}};
   if(method==='POST'){
    const choiceKey=text(body.key,400);const chosen=branches.find(b=>b.key===choiceKey);if(!chosen)fail(400,'Choose one of the existing story branches.');
    const origText=memObj?.outcomeTitle||'Original chapter outcome';
    const exId=randomUUID();
    run('INSERT OR IGNORE INTO what_if_explorations(id,chapter_id,party_id,user_id,quest_id,original_choice,alternate_choice,outcome_title,outcome_body,steps,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
     exId,c.id,partyId,user.id,q.id,origText,chosen.key,chosen.outcomeTitle,chosen.outcomeBody,JSON.stringify(chosen.steps),now());
    const updated=all('SELECT * FROM what_if_explorations WHERE chapter_id=? AND user_id=? ORDER BY created DESC',c.id,user.id).map(e=>({id:e.id,originalChoice:e.original_choice,alternateChoice:e.alternate_choice,outcomeTitle:e.outcome_title,outcomeBody:e.outcome_body,steps:JSON.parse(e.steps||'[]'),created:e.created}));
    return {status:201,data:{exploration:chosen,explorations:updated}};
   }
  }
  const colMatch=path.match(/^\/api\/parties\/([\w-]+)\/collectibles$/);
  if(colMatch&&method==='GET'){
   const p=partyFor(colMatch[1],user);evaluateCollectibles(p.id);
   const unlockedRows=all('SELECT * FROM party_collectibles WHERE party_id=?',p.id);
   const items=COLLECTIBLES.map(def=>{const hit=unlockedRows.find(r=>r.key===def.key);return {...def,unlocked:Boolean(hit),unlockedAt:hit?hit.unlocked_at:null};});
   return {data:{party:{id:p.id,name:p.name},unlockedCount:unlockedRows.length,totalCount:COLLECTIBLES.length,collectibles:items}};
  }
  const capListMatch=path.match(/^\/api\/parties\/([\w-]+)\/capsules$/);
  if(capListMatch){
   const p=partyFor(capListMatch[1],user);
   if(method==='GET'){
    const rows=all('SELECT * FROM party_capsules WHERE party_id=? ORDER BY unlock_at ASC',p.id);
    return {data:{party:{id:p.id,name:p.name},serverNow:now(),capsules:rows.map(r=>capsuleView(r,user))}};
   }
   if(method==='POST'){
    const title=text(body.title,80),description=body.description?text(body.description,240):'',initialNote=body.message?text(body.message,1200):'';
    const unlockAt=Date.parse(body.unlockAt);
    if(!Number.isFinite(unlockAt)||unlockAt<now()+60000||unlockAt>now()+10*365*86400000)fail(400,'Choose a future unlock date (between 1 minute and 10 years from now).');
    const id=randomUUID();
    run('INSERT INTO party_capsules(id,party_id,creator_id,title,description,unlock_at,opened_at,created) VALUES(?,?,?,?,?,?,0,?)',id,p.id,user.id,title,description,unlockAt,now());
    if(initialNote){const sealed=crypto?crypto.seal(initialNote,'pcapsule:'+id+':'+user.id):initialNote;run('INSERT INTO party_capsule_contributions VALUES(?,?,?,?)',id,user.id,sealed,now());}
    recordActivity(p.id,user.id,'capsule_created',`@${user.username} created a group time capsule: “${title}”.`,`#party/${p.id}/capsules`,`cap_new:${id}`);
    return {status:201,data:{capsule:capsuleView(get('SELECT * FROM party_capsules WHERE id=?',id),user)}};
   }
  }
  const capActionMatch=path.match(/^\/api\/parties\/([\w-]+)\/capsules\/([\w-]+)\/(contribute|open)$/);
  if(capActionMatch&&method==='POST'){
   const [,partyId,capId,action]=capActionMatch,p=partyFor(partyId,user);
   const cap=get('SELECT * FROM party_capsules WHERE id=? AND party_id=?',capId,p.id);
   if(!cap)fail(404,'This time capsule could not be found.');
   if(action==='contribute'){
    if(cap.opened_at>0)fail(409,'This time capsule has already been opened.');
    if(now()>=cap.unlock_at)fail(409,'The unlock date has arrived — this capsule is ready to open.');
    const msg=text(body.message,1200);
    const sealed=crypto?crypto.seal(msg,'pcapsule:'+cap.id+':'+user.id):msg;
    run('INSERT INTO party_capsule_contributions VALUES(?,?,?,?) ON CONFLICT(capsule_id,user_id) DO UPDATE SET body=excluded.body,updated=excluded.updated',cap.id,user.id,sealed,now());
    return {data:{capsule:capsuleView(cap,user)}};
   }
   if(action==='open'){
    if(now()<cap.unlock_at)fail(403,'This time capsule is still locked until '+new Date(cap.unlock_at).toLocaleString('en-IN')+'.');
    if(!cap.opened_at){
     run('UPDATE party_capsules SET opened_at=? WHERE id=? AND opened_at=0',now(),cap.id);
     recordActivity(p.id,user.id,'capsule_opened',`@${user.username} opened the time capsule “${cap.title}” — now saved in Our Yearbook.`,`#party/${p.id}/yearbook`,`cap_open:${cap.id}`);
     evaluateCollectibles(p.id);
    }
    return {data:{capsule:capsuleView(get('SELECT * FROM party_capsules WHERE id=?',cap.id),user)}};
   }
  }
  const actMatch=path.match(/^\/api\/parties\/([\w-]+)\/activity$/);
  if(actMatch&&method==='GET'){
   const p=partyFor(actMatch[1],user),typeFilter=query.get('type')||'all';
   const limitNum=Math.min(50,Math.max(1,Number(query.get('limit'))||20));
   const offsetNum=Math.max(0,Number(query.get('offset'))||0);
   const before=Number(query.get('before'))||0;
   const clauses=['party_id=?'],params=[p.id];
   if(typeFilter!=='all'){clauses.push('type=?');params.push(typeFilter);}
   if(before>0){clauses.push('created<?');params.push(before);}
   const rows=all(`SELECT * FROM party_activities WHERE ${clauses.join(' AND ')} ORDER BY created DESC, rowid DESC LIMIT ? OFFSET ?`,...params,limitNum+1,offsetNum);
   const hasMore=rows.length>limitNum;
   return {data:{party:{id:p.id,name:p.name},hasMore,activities:rows.slice(0,limitNum).map(a=>({id:a.id,type:a.type,message:a.message,link:a.link,created:a.created}))}};
  }
  const partyMatch=path.match(/^\/api\/parties\/([\w-]+)(?:\/(leave|remove|rotate))?$/);
  if(partyMatch){const [,id,action]=partyMatch,p=partyFor(id,user);if(method==='GET'&&!action)return {data:timeline(user,id)};if(method==='POST'&&action){if(action==='rotate'){if(p.owner!==user.id)fail(403,'Only the party creator can replace the invitation code.');run('UPDATE parties SET code=? WHERE id=?',randomBytes(6).toString('hex').toUpperCase(),id);}else{const target=action==='leave'?user.id:text(body.userId,36);if(action==='remove'&&(p.owner!==user.id||target===user.id))fail(403,'Only the party creator can remove a member.');run('UPDATE party_members SET active=? WHERE party_id=? AND user_id=?',action==='remove'?-1:0,id,target);const remaining=people(id);if(!remaining.length)run('UPDATE parties SET archived=1 WHERE id=?',id);else if(target===p.owner)run('UPDATE parties SET owner=? WHERE id=?',remaining[0].id,id);const current=scopeChapters(null,id).at(-1);if(current)syncChapter(current);if(action==='leave')return {data:{ok:true}};}return {data:timeline(user,id)};}}
  const match=path.match(/^\/api\/chapters\/([\w-]+)\/(start|pass)$/);
  if(method==='POST'&&match){if(!profile(user.id))fail(409,'Complete your introduction first.');const [,id,action]=match,c=chapterFor(id,user),mine=get('SELECT * FROM chapter_runs WHERE chapter_id=? AND user_id=?',id,user.id);if(mine?.complete)fail(409,'Your part of this chapter is already complete.');if(c.status!=='open')fail(409,'This story has moved on to the next chapter.');if(action==='pass'){run('INSERT INTO chapter_runs VALUES(?,?,NULL,1,1) ON CONFLICT(chapter_id,user_id) DO UPDATE SET complete=1,passed=1',id,user.id);syncChapter(c);return {data:{ok:true}};}if(mine?.run_id){const row=get('SELECT * FROM runs WHERE id=?',mine.run_id);return {data:{run:viewRun(row,user)}};}const q=findQuest(c.quest_id),runId=makeRun(user,q,{index:0,history:[],interests:JSON.parse(user.preferences||'[]'),mode:c.party_id?'party':'solo',partyId:c.party_id,chapterNumber:c.number,unlockAt:q.id==='capsule'?now()+7*86400000:0});run('INSERT INTO chapter_runs VALUES(?,?,?,0,0) ON CONFLICT(chapter_id,user_id) DO UPDATE SET run_id=excluded.run_id,complete=0,passed=0',id,user.id,runId);if(c.party_id)recordActivity(c.party_id,user.id,'quest_started',`@${user.username} started Chapter ${c.number}: “${q.title}”.`,`#party/${c.party_id}`,`started:${c.id}`);return {status:201,data:{run:viewRun(get('SELECT * FROM runs WHERE id=?',runId),user)}};}
 }
 return {handle,profile,finishRun,timeline,memoriesForUser};
}
