import {getDatabase} from '@netlify/database';
import {createHash,randomBytes,randomInt} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const respond=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
function scramble(){let last=-1,seq=[];for(let i=0;i<20;i++){let axis;do{axis=randomInt(3)}while(axis===last);last=axis;seq.push('UDRLFB'[axis*2+randomInt(2)]+['',"'",'2'][randomInt(3)])}return seq.join(' ')}
export default async function handle(request){
 let client,transaction=false;
 try{
  if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json'))return respond({error:'Nieprawidłowe żądanie.'},405);
  const raw=await request.text();if(raw.length>2048)return respond({error:'Zbyt duże żądanie.'},413);
  const b=JSON.parse(raw),op=b?.op;
  if(!['join','status','cancel','rematch'].includes(op))return respond({error:'Nieznana operacja.'},400);
  const key=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(!key)return respond({error:'Zaloguj się do konta Twist.'},401);
  const db=getDatabase();client=await db.pool.connect();
  const me=(await client.query('SELECT uid,nickname FROM twist_accounts WHERE credential=$1',[hash(key)])).rows[0];
  if(!me)return respond({error:'Nieprawidłowy klucz konta.'},401);
  await client.query('BEGIN');transaction=true;
  // Serialize all queue changes to prevent duplicate matches under concurrent requests.
  await client.query('SELECT pg_advisory_xact_lock($1)',[732119]);
  await client.query("DELETE FROM twist_battle_queue WHERE joined_at < now() - interval '3 minutes' AND room_code IS NULL");
  const own=(await client.query('SELECT mode,room_code FROM twist_battle_queue WHERE uid=$1',[me.uid])).rows[0];
  if(op==='cancel'){
   await client.query('DELETE FROM twist_battle_queue WHERE uid=$1 AND room_code IS NULL',[me.uid]);
   await client.query('COMMIT');transaction=false;return respond({state:'cancelled'});
  }
  if(op==='status'){
   await client.query("UPDATE twist_battle_queue SET joined_at=now() WHERE uid=$1 AND room_code IS NULL",[me.uid]);
   await client.query('COMMIT');transaction=false;
   return respond(own?{state:own.room_code?'matched':'waiting',mode:own.mode,code:own.room_code}:{state:'idle'});
  }
  const mode=op==='rematch'?own?.mode:b.mode;
  if(!['regular','smart'].includes(mode))return respond({error:'Wybierz rodzaj pojedynku.'},400);
  if(op==='rematch'&&own?.room_code)await client.query('DELETE FROM twist_battle_queue WHERE uid=$1',[me.uid]);
  else if(own?.room_code){await client.query('COMMIT');transaction=false;return respond({state:'matched',mode:own.mode,code:own.room_code})}
  else if(own?.mode===mode){await client.query('COMMIT');transaction=false;return respond({state:'waiting',mode})}
  else if(own)await client.query('DELETE FROM twist_battle_queue WHERE uid=$1',[me.uid]);
  const opponent=(await client.query("SELECT q.uid,a.nickname FROM twist_battle_queue q JOIN twist_accounts a ON a.uid=q.uid WHERE q.mode=$1 AND q.room_code IS NULL AND q.uid<>$2 ORDER BY q.joined_at LIMIT 1",[mode,me.uid])).rows[0];
  if(opponent){
   const code=randomBytes(9).toString('hex');
   const room={host:opponent.uid,limit:2,n:1,alg:scramble(),users:{[opponent.uid]:{name:opponent.nickname,wins:0,best:null},[me.uid]:{name:me.nickname,wins:0,best:null}}};
   await client.query('INSERT INTO twist_rooms (code,data) VALUES ($1,$2)',[code,JSON.stringify(room)]);
   await client.query('UPDATE twist_battle_queue SET room_code=$1 WHERE uid=$2',[code,opponent.uid]);
   await client.query('INSERT INTO twist_battle_queue(uid,mode,room_code) VALUES ($1,$2,$3)',[me.uid,mode,code]);
   await client.query('COMMIT');transaction=false;return respond({state:'matched',mode,code});
  }
  await client.query('INSERT INTO twist_battle_queue(uid,mode) VALUES ($1,$2)',[me.uid,mode]);
  await client.query('COMMIT');transaction=false;return respond({state:'waiting',mode});
 }catch(e){if(transaction&&client)await client.query('ROLLBACK').catch(()=>{});return respond({error:'Matchmaking jest chwilowo niedostępny.'},503)}
 finally{client?.release()}
}
export const config={rateLimit:{windowLimit:100,windowSize:60,aggregateBy:['ip','domain'],action:'rate_limit'}};
