// Twist Cube Timer — Cloudflare Worker + D1
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const ensure=(test,message='Nieprawidłowe dane.',status=400)=>{if(!test)fail(message,status)};
const hex=(bytes)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const random=(size)=>hex(crypto.getRandomValues(new Uint8Array(size)));
const hash=async(s)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const scramble=()=>{let a=-1,out=[];for(let i=0;i<20;i++){let b;do{b=Math.floor(Math.random()*3)}while(b===a);a=b;out.push('UDRLFB'[b*2+Math.floor(Math.random()*2)]+['',"'",'2'][Math.floor(Math.random()*3)])}return out.join(' ')};
const parse=(s)=>JSON.parse(s);
const now=()=>Date.now();
const ratingFloor=elo=>elo<600?8000:elo<900?6500:elo<1200?5000:3500;
const ratingChange=(a,b,result)=>Math.round(24*(result-1/(1+Math.pow(10,(b-a)/400))));
async function rating(db,uid){await db.prepare('INSERT OR IGNORE INTO twist_ratings(uid,elo) VALUES(?,400)').bind(uid).run();return (await db.prepare('SELECT elo FROM twist_ratings WHERE uid=?').bind(uid).first()).elo}
async function settle(db,code,r){
 if(!r.ranked||!r.done||r.rated)return;
 const ids=Object.keys(r.users);if(ids.length!==2)return;
 const a=r.users[ids[0]],b=r.users[ids[1]];
 const ra=await rating(db,ids[0]),rb=await rating(db,ids[1]);
 const suspicious=ids.some(id=>r.users[id].ms!==null&&r.users[id].ms<ratingFloor(id===ids[0]?ra:rb));
 if(suspicious){r.review=true;r.rated=true;return}
 const result=a.ms===b.ms ? 0.5 :(a.ms===null?0:b.ms===null?1:a.ms<b.ms?1:0);
 const da=ratingChange(ra,rb,result),dbb=ratingChange(rb,ra,1-result);
 const token=random(16);
 await db.batch([
 db.prepare('INSERT OR IGNORE INTO twist_rating_rounds(code,round,token) VALUES(?,?,?)').bind(code,r.n,token),
 db.prepare('UPDATE twist_ratings SET elo=MAX(100,elo+?),played=played+1,wins=wins+? WHERE uid=? AND EXISTS(SELECT 1 FROM twist_rating_rounds WHERE code=? AND round=? AND token=?)').bind(da,result===1?1:0,ids[0],code,r.n,token),
 db.prepare('UPDATE twist_ratings SET elo=MAX(100,elo+?),played=played+1,wins=wins+? WHERE uid=? AND EXISTS(SELECT 1 FROM twist_rating_rounds WHERE code=? AND round=? AND token=?)').bind(dbb,result===0?1:0,ids[1],code,r.n,token)
 ]);
 r.rated=true;r.eloChange={[ids[0]]:da,[ids[1]]:dbb};
}
async function account(db,req){
 const token=req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(!token)fail('Zaloguj się do konta Twist.',401);
 const me=await db.prepare('SELECT uid,nickname,rev,snapshot FROM twist_accounts WHERE credential=?').bind(await hash(token)).first();
 ensure(me,'Sprawdź klucz konta.',401);return me;
}
function view(code,r,uid){return {code,n:r.n,limit:r.limit,alg:r.alg,host:r.host===uid,done:!!r.done,users:Object.entries(r.users).map(([id,v])=>({...v,me:id===uid}))}}
async function roomOp(db,b,me){
 const op=b.op,uid=me.uid,name=me.nickname,make=op==='room';
 const code=make?random(9):b.code;
 ensure(typeof code==='string'&&/^[a-f0-9]{18}$/.test(code),'Sprawdź kod pokoju.');
 let r;
 if(make){r={host:uid,limit:b.duel?2:12,n:1,alg:scramble(),users:{}}}
 else{const row=await db.prepare('SELECT data FROM twist_rooms WHERE code=? AND expires>?').bind(code,now()).first();ensure(row,'Pokój nie istnieje lub wygasł.',404);r=parse(row.data)}
 if(make||op==='join'){ensure(r.users[uid]||Object.keys(r.users).length<r.limit,'Pokój jest pełny.');r.users[uid]??={name,wins:0,best:null}}
 const u=r.users[uid];ensure(u,'Dołącz do pokoju.',403);
 if(op==='score'){ensure(b.round===r.n&&u.ms===undefined,'Ten wynik został już zapisany lub runda się zmieniła.');ensure(b.ms===null||(Number.isInteger(b.ms)&&b.ms>=100&&b.ms<=86400000));u.ms=b.ms;if(u.ms!==null)u.best=Math.min(u.best??Infinity,u.ms)}
 const users=Object.values(r.users);
 if(users.length>=2&&users.every(x=>x.ms!==undefined)&&!r.done){r.done=true;const best=Math.min(...users.map(x=>x.ms??Infinity));for(const x of users)if(x.ms===best)x.wins++}
 if(op==='next'){ensure(uid===r.host&&r.n===b.round&&r.done,'Poczekaj na wyniki wszystkich osób.');for(const x of users)delete x.ms;r.n++;r.alg=scramble();r.done=false;delete r.rated;delete r.review;delete r.eloChange}
 if((op==='score'||op==='poll')&&r.done&&!r.rated){await settle(db,code,r);if(r.rated&&op==='poll')await db.prepare('UPDATE twist_rooms SET data=? WHERE code=?').bind(JSON.stringify(r),code).run();}
 if(op==='leave'){delete r.users[uid];if(uid===r.host)r.host=Object.keys(r.users)[0]}
 if(make)await db.prepare('INSERT INTO twist_rooms(code,data,expires) VALUES(?,?,?)').bind(code,JSON.stringify(r),now()+7*86400000).run();
 else if(op==='leave'&&!r.host)await db.prepare('DELETE FROM twist_rooms WHERE code=?').bind(code).run();
 else if(op!=='poll')await db.prepare('UPDATE twist_rooms SET data=? WHERE code=?').bind(JSON.stringify(r),code).run();
 return {...view(code,r,uid),elo:await rating(db,uid),ranked:!!r.ranked,review:!!r.review,eloChange:r.eloChange?.[uid]??null};
}
async function twist(db,b,req){
 const op=b.op;
 if(op==='create'){
  ensure(typeof b.name==='string'&&/^[\p{L}\p{N}_. -]{2,24}$/u.test(b.name.trim()),'Wybierz pseudonim (2–24 znaki).');
  const key=random(32),uid=crypto.randomUUID(),name=b.name.trim();
  await db.prepare('INSERT INTO twist_accounts(uid,credential,nickname,snapshot) VALUES(?,?,?,?)').bind(uid,await hash(key),name,JSON.stringify({sessions:[],solves:[]})).run();
  return {uid,key,name};
 }
 const me=await account(db,req),uid=me.uid;
 if(op==='login')return {uid,name:me.nickname,elo:await rating(db,uid)};
 if(op==='read')return {snapshot:parse(me.snapshot),rev:me.rev};
 if(op==='rating')return {elo:await rating(db,uid)};
 if(op==='write'){
  ensure(b.snapshot&&Array.isArray(b.snapshot.solves)&&Array.isArray(b.snapshot.sessions)&&Number.isInteger(b.rev));
  const snapshot=JSON.stringify(b.snapshot);ensure(snapshot.length<3000000,'Kopia jest zbyt duża.');
  const result=await db.prepare('UPDATE twist_accounts SET snapshot=?,rev=rev+1 WHERE uid=? AND rev=?').bind(snapshot,uid,b.rev).run();
  ensure(result.meta.changes>0,'Dane zmieniły się na innym urządzeniu. Ponów synchronizację.',409);
  return {rev:b.rev+1};
 }
 if(op==='erase'){await db.prepare('DELETE FROM twist_accounts WHERE uid=?').bind(uid).run();return {ok:true}}
 ensure(['room','join','poll','score','next','leave'].includes(op),'Nieznana operacja.');
 return roomOp(db,b,me);
}
async function battle(db,b,req){
 const op=b.op;ensure(['join','status','cancel','rematch'].includes(op),'Nieznana operacja.');
 const me=await account(db,req),uid=me.uid;
 await db.prepare('CREATE TABLE IF NOT EXISTS twist_ratings(uid TEXT PRIMARY KEY REFERENCES twist_accounts(uid) ON DELETE CASCADE,elo INTEGER NOT NULL DEFAULT 400,played INTEGER NOT NULL DEFAULT 0,wins INTEGER NOT NULL DEFAULT 0)').run();
 await db.prepare("ALTER TABLE twist_battle_queue ADD COLUMN category TEXT NOT NULL DEFAULT 'casual'").run().catch(()=>{});
 const myElo=await rating(db,uid);
 await db.prepare('DELETE FROM twist_battle_queue WHERE joined_at<? AND room_code IS NULL').bind(now()-180000).run();
 const own=await db.prepare('SELECT mode,room_code,category FROM twist_battle_queue WHERE uid=?').bind(uid).first();
 if(op==='cancel'){await db.prepare('DELETE FROM twist_battle_queue WHERE uid=?').bind(uid).run();return {state:'cancelled'}}
 if(op==='status'){if(own&&!own.room_code)await db.prepare('UPDATE twist_battle_queue SET joined_at=? WHERE uid=?').bind(now(),uid).run();return own?{state:own.room_code?'matched':'waiting',mode:own.mode,category:own.category,code:own.room_code,elo:myElo}:{state:'idle',elo:myElo}}
 const mode=op==='rematch'?own?.mode:b.mode,category=op==='rematch'?own?.category:(b.category==='ranked'?'ranked':'casual');ensure(['regular','smart'].includes(mode),'Wybierz rodzaj pojedynku.');
 if(own?.room_code&&op!=='rematch')return {state:'matched',mode:own.mode,category:own.category,code:own.room_code,elo:myElo};
 if(own?.mode===mode&&own.category===category&&!own.room_code)return {state:'waiting',mode,category,elo:myElo};
 if(own)await db.prepare('DELETE FROM twist_battle_queue WHERE uid=?').bind(uid).run();
 const opponent=await db.prepare('SELECT q.uid,a.nickname FROM twist_battle_queue q JOIN twist_accounts a ON a.uid=q.uid LEFT JOIN twist_ratings rt ON rt.uid=q.uid WHERE q.mode=? AND q.category=? AND q.room_code IS NULL AND q.uid<>? ORDER BY ABS(COALESCE(rt.elo,400)-?),q.joined_at LIMIT 1').bind(mode,category,uid,myElo).first();
 if(opponent){
  const code=random(9),r={host:opponent.uid,ranked:category==='ranked',limit:2,n:1,alg:scramble(),users:{[opponent.uid]:{name:opponent.nickname,wins:0,best:null},[uid]:{name:me.nickname,wins:0,best:null}}};
  // D1 batch executes in one transaction. Conditional queue claim prevents duplicate matching.
  const statements=[
   db.prepare('UPDATE twist_battle_queue SET room_code=? WHERE uid=? AND room_code IS NULL').bind(code,opponent.uid),
   db.prepare('INSERT INTO twist_rooms(code,data,expires) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM twist_battle_queue WHERE uid=? AND room_code=?)').bind(code,JSON.stringify(r),now()+7*86400000,opponent.uid,code),
   db.prepare('INSERT INTO twist_battle_queue(uid,mode,room_code,joined_at,category) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM twist_battle_queue WHERE uid=? AND room_code=?)').bind(uid,mode,code,now(),category,opponent.uid,code)
  ];
  const result=await db.batch(statements);
  if(result[0].meta.changes===1)return {state:'matched',mode,category,code,elo:myElo};
 }
 await db.prepare('INSERT OR REPLACE INTO twist_battle_queue(uid,mode,room_code,joined_at,category) VALUES(?,?,NULL,?,?)').bind(uid,mode,now(),category).run();
 return {state:'waiting',mode,category,elo:myElo};
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname!=='/.netlify/functions/twist'&&url.pathname!=='/.netlify/functions/battle')return env.ASSETS.fetch(request);
  if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Nieprawidłowe żądanie.'},405);
  if(!env.DB)return json({error:'Baza D1 nie jest jeszcze połączona. Dodaj binding DB w Cloudflare.'},503);
  try{
   const raw=await request.text();ensure(raw.length<3400000,'Zbyt duże żądanie.',413);
   const b=JSON.parse(raw);ensure(b&&typeof b.op==='string');
   await env.DB.prepare('CREATE TABLE IF NOT EXISTS twist_ratings(uid TEXT PRIMARY KEY REFERENCES twist_accounts(uid) ON DELETE CASCADE,elo INTEGER NOT NULL DEFAULT 400,played INTEGER NOT NULL DEFAULT 0,wins INTEGER NOT NULL DEFAULT 0)').run();
   await env.DB.prepare('CREATE TABLE IF NOT EXISTS twist_rating_rounds(code TEXT NOT NULL,round INTEGER NOT NULL,token TEXT NOT NULL,PRIMARY KEY(code,round))').run();
   return json(url.pathname.endsWith('/battle')?await battle(env.DB,b,request):await twist(env.DB,b,request));
  }catch(e){return json({error:e.status?e.message:'Serwer online jest chwilowo niedostępny.'},e.status||503)}
 }
};
