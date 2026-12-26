import {getDatabase} from '@netlify/database';
import {randomBytes,randomUUID,createHash,randomInt} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
function check(ok,msg='Nieprawidłowe dane.',status=400){if(!ok)throw Object.assign(Error(msg),{status})}
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
function scramble(){
 let last=-1,seq=[];
 for(let i=0;i<20;i++){let axis;do{axis=randomInt(3)}while(last===axis);last=axis;seq.push('UDRLFB'[axis*2+randomInt(2)]+['',"'",'2'][randomInt(3)])}
 return seq.join(' ')
}
let db;
export default async function handle(request){
 let client;
 try{
  check(request.method==='POST'&&request.headers.get('content-type')?.startsWith('application/json'));
  const raw=await request.text();check(raw.length<3400000,'Kopia jest zbyt duża. Wyeksportuj JSON.');
  let b;try{b=JSON.parse(raw)}catch{}check(b&&typeof b.op==='string');
  db??=getDatabase();client=await db.pool.connect();
  const query=async(q,...args)=>(await client.query(q,args)).rows[0];
  const op=b.op;
  if(op==='create'){
   check(typeof b.name==='string'&&/^[\p{L}\p{N}_. -]{2,24}$/u.test(b.name.trim()),'Wybierz pseudonim (2–24 znaki).');
   const key=randomBytes(32).toString('hex'),uid=randomUUID();
   await query('INSERT INTO twist_accounts (uid,credential,nickname) VALUES ($1,$2,$3)',uid,hash(key),b.name.trim());
   return reply({uid,key,name:b.name.trim()})
  }
  const key=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  const me=key&&await query('SELECT uid,nickname,rev FROM twist_accounts WHERE credential=$1',hash(key));
  check(me,'Sprawdź klucz konta.',401);
  const uid=me.uid,name=me.nickname;
  if(op==='login')return reply({uid,name});
  if(op==='read')return reply(await query('SELECT snapshot,rev FROM twist_accounts WHERE uid=$1',uid));
  if(op==='write'){
   const d=b.snapshot;
   check(d&&Array.isArray(d.solves)&&Array.isArray(d.sessions)&&Number.isInteger(b.rev));
   const result=await query('UPDATE twist_accounts SET snapshot=$1,rev=rev+1 WHERE uid=$2 AND rev=$3 RETURNING rev',JSON.stringify(d),uid,b.rev);
   check(result,'Dane zmieniły się na innym urządzeniu. Ponów synchronizację.',409);return reply(result)
  }
  if(op==='erase'){
   await query('DELETE FROM twist_accounts WHERE uid=$1',uid);return reply({ok:true})
  }
  const make=op==='room',code=make?randomBytes(9).toString('hex'):b.code;
  check(typeof code==='string'&&/^[a-f0-9]{18}$/.test(code),'Sprawdź kod pokoju.');
  await client.query('BEGIN');
  const r=make?{host:uid,limit:b.duel?2:12,n:1,alg:scramble(),users:{}}:(await query('SELECT data FROM twist_rooms WHERE code=$1 AND expires>now() FOR UPDATE',code))?.data;
  check(r,'Pokój nie istnieje lub wygasł.',404);
  if(make||op==='join'){
   check(r.users[uid]||Object.keys(r.users).length<r.limit,'Pokój jest pełny.');
   r.users[uid]??={name,wins:0,best:null};
  }
  const u=r.users[uid];check(u,'Dołącz do pokoju.',403);
  if(op==='score'){
   check(b.round===r.n&&u.ms===undefined,'Ten wynik został już zapisany lub runda się zmieniła.');
   check(b.ms===null||(Number.isInteger(b.ms)&&b.ms>=100&&b.ms<=86400000));
   u.ms=b.ms;if(u.ms!==null)u.best=Math.min(u.best??Infinity,u.ms);
  }
  const users=Object.values(r.users);
  if(users.length>=2&&users.every(x=>x.ms!==undefined)&&!r.done){
   r.done=true;const best=Math.min(...users.map(x=>x.ms??Infinity));
   for(const x of users)if(x.ms===best)x.wins++;
  }
  if(op==='next'){
   check(uid===r.host&&r.n===b.round&&r.done,'Poczekaj na wyniki wszystkich osób.');
   for(const x of users)delete x.ms;r.n++;r.alg=scramble();r.done=false;
  }
  if(op==='leave'){
   delete r.users[uid];if(uid===r.host)r.host=Object.keys(r.users)[0];
  }
  if(make)await query('INSERT INTO twist_rooms (code,data) VALUES ($1,$2)',code,JSON.stringify(r));
  else if(op==='leave'&&!r.host)await query('DELETE FROM twist_rooms WHERE code=$1',code);
  else if(op!=='poll')await query('UPDATE twist_rooms SET data=$1 WHERE code=$2',JSON.stringify(r),code);
  await client.query('COMMIT');
  return reply({code,n:r.n,limit:r.limit,alg:r.alg,host:r.host===uid,done:!!r.done,users:Object.entries(r.users).map(([id,v])=>({...v,me:id===uid}))})
 }catch(e){
  if(client)await client.query('ROLLBACK').catch(()=>{});
  return reply({error:e.status?e.message:'Serwer synchronizacji jest chwilowo niedostępny.'},e.status||503)
 }finally{client?.release()}
}
export const config={rateLimit:{windowLimit:80,windowSize:60,aggregateBy:['ip','domain'],action:'rate_limit'}};
