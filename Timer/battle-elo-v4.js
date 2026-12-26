window.club=(()=>{
 const account=$('account'),rooms=$('rooms'),msg=m=>$('netStatus').textContent=m;
 let user=load('twist-account',null),room=null,busy=false,pending=load('twist-pending',null);
 let queueMode=null,queueCategory='casual',queueBusy=false,elo=400;
 const cubeConnected=()=>!!window.twistSmartConnected?.();
 async function battle(op,mode,category){
  const res=await fetch('/.netlify/functions/battle',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+user.key},body:JSON.stringify({op,mode,category}),cache:'no-store',signal:AbortSignal.timeout(20000)});
  const data=await res.json();if(!res.ok||data.error)throw Error(data.error||'Błąd wyszukiwania.');return data;
 }
 async function updateQueue(data){
  if(Number.isFinite(data.elo))elo=data.elo;
  if(data.state==='matched'&&data.code){
   queueMode=null;queueCategory=data.category||'casual';
   const joined=await call('poll',{code:data.code});
   remember(joined);msg('Znaleziono przeciwnika!');
  }else if(data.state==='waiting'){queueMode=data.mode;queueCategory=data.category||'casual';elo=data.elo??elo;renderRoom();msg('Szukamy przeciwnika…')}
  else{queueMode=null;renderRoom()}
 }
 async function quickMatch(mode,category='casual'){
  if(mode==='smart'&&!cubeConnected())return say('Najpierw połącz Smart Cube przez Bluetooth.');
  if(queueBusy||busy)return;
  queueBusy=true;
  try{
   if(mode==='smart')msg('Smart Cube: połącz kostkę w ustawieniach pomiaru przed rozpoczęciem rundy.');
   await updateQueue(await battle('join',mode,category));
  }catch(e){say(e.message)}finally{queueBusy=false}
 }
 async function cancelMatch(){
  if(queueBusy)return;queueBusy=true;
  try{await updateQueue(await battle('cancel'))}catch(e){say(e.message)}finally{queueBusy=false}
 }
 const active=()=>$('clubView').classList.contains('active');
 function openAccount(){
  const dialog=$('modal'),body=$('modalBody');
  if(dialog.open)return;
  body.replaceChildren();
  const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Zamknij okno konta');close.title='Zamknij';
  close.style.cssText='position:absolute;top:12px;left:12px;width:17px;height:17px;border-radius:50%;border:1px solid #d34b42;background:#ff5f57;color:#66110b;font-size:15px;line-height:12px;cursor:pointer;padding:0;z-index:2';
  close.onclick=()=>dialog.close();body.append(close);
  account.hidden=false;
  body.append(account);
  render();
  dialog.addEventListener('close',()=>{
   $('clubView').append(account);
   account.hidden=true;
   body.replaceChildren();
  },{once:true});
  dialog.showModal();
 }
 const button=(id,label,p=false)=>'<button class="btn '+(p?'primary':'')+'" id="'+id+'">'+label+'</button>';
 function say(m){msg(m);if(!active())toast(m)}
 async function call(op,body={},key=user?.key){
  const res=await fetch('/.netlify/functions/twist',{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:JSON.stringify({op,...body}),cache:'no-store',signal:AbortSignal.timeout(20000)});
  const data=await res.json().catch(()=>({error:'Serwer online jest niedostępny. Otwórz twistcube.netlify.app.'}));
  if(!res.ok||data.error)throw Error(data.error||'Błąd serwera.');return data
 }
 async function run(fn){
  if(busy)return;busy=true;msg('Łączenie…');
  try{await fn();if($('netStatus').textContent==='Łączenie…')msg('')}catch(e){say(e instanceof TypeError?'Sprawdź połączenie z internetem.':e.message)}finally{busy=false}
 }
 function persist(){store('twist-account',user)}
 async function sync(){
  if(T.playing()||state!=='idle'||inspectAt)return msg('Najpierw zakończ trening.');
  if(!confirm('Połączyć sesje i wyniki z tego urządzenia z kontem? Kopia obejmuje notatki i rekonstrukcje. Usunięte lokalnie wyniki z chmury wrócą.'))return msg('Anulowano.');
  const {snapshot,rev}=await call('read');
  const combine=(a,b)=>Array.from(new Map([...a,...b].map(x=>[x.id,x])).values());
  const ss=combine(snapshot.sessions,sessions).map(x=>({id:String(x.id),name:String(x.name)}));
  const results=combine(snapshot.solves,solves).sort((a,b)=>b.date-a.date);
  if(results.some(s=>!Number.isFinite(s.ms)||s.ms<0||s.ms>86400000||(s.date!=null&&(!Number.isFinite(s.date)||Math.abs(s.date)>=8640000000000000))||!Object.hasOwn(EVENTS,s.ev)||typeof s.id!=='string'||typeof s.note!=='string'||typeof s.scramble!=='string'||!ss.some(x=>x.id===s.session)))throw Error('Nieprawidłowa kopia.');
  const now=JSON.stringify(solves),names=JSON.stringify(sessions);
  const old=localStorage.getItem('twist-solves');
  try{localStorage.setItem('twist-solves',JSON.stringify(results));localStorage.setItem('twist-solves',old||'[]')}catch{throw Error('Za mało miejsca na urządzeniu.')}
  await call('write',{rev,snapshot:{sessions:ss,solves:results}});
  if(JSON.stringify(solves)!==now||JSON.stringify(sessions)!==names||state!=='idle'||T.playing())return say('Dane lokalne zmieniły się podczas zapisu. Ponów synchronizację.');
  solves=results;sessions=ss;save();syncSessionSelect();renderAll();say('Zsynchronizowano · '+results.length+' wyników.')
 }
 function render(){
  if(!user){
   account.innerHTML='<h2>Konto Twist</h2><p class="small muted">Konto otworzysz kluczem zamiast hasła. Zapisz klucz w bezpiecznym miejscu. Nie udostępniaj go innym. Nie ma możliwości odzyskania go e-mailem.</p><div class="row2"><input id="nick" placeholder="Pseudonim" aria-label="Pseudonim" maxlength="24">'+button('createUser','Utwórz konto',true)+'</div><h3>Mam już konto</h3><div class="row2"><input type="password" id="loginKey" placeholder="Klucz konta" aria-label="Klucz konta" autocomplete="off">'+button('login','Zaloguj')+'</div>';
   rooms.innerHTML='<h2>Battle · 1v1</h2><p>Załóż prywatny pokój lub zagraj 1 na 1. Każdy dostaje taki sam scramble 3×3. Ranking pokazuje najpierw wygrane, potem najlepszy czas.</p><p class="small muted">Po zalogowaniu możesz dołączyć kodem pokoju. Konto jest potrzebne do gry online.</p>'+button('battleLogin','Zaloguj się lub utwórz konto',true);$('battleLogin').onclick=openAccount;
   $('createUser').onclick=()=>run(async()=>{user=await call('create',{name:$('nick').value.trim()});elo=400;persist();render();$('keyInfo').open=true;msg('Konto utworzone. Zapisz swój prywatny klucz.')});
   $('login').onclick=()=>run(async()=>{const key=$('loginKey').value.trim();user={...await call('login',{},key),key};elo=user.elo??400;persist();render();msg('Zalogowano. Wybierz „Synchronizuj”, aby połączyć wyniki.')});return
  }
  account.innerHTML='<h2>'+esc(user.name)+'</h2><p class="muted small">Synchronizacja na żądanie łączy historię i sesje. Przy tym samym identyfikatorze pierwszeństwo ma kopia lokalna. Tło i wygląd zostają na urządzeniu.</p><div class="row2">'+button('sync','Synchronizuj',true)+button('logout','Wyloguj')+'</div><details id="keyInfo"><summary>Prywatny klucz do logowania</summary><code id="personalKey"></code><p class="small">Skopiuj go tylko na własne urządzenie. Wylogowanie pozostawia historię lokalną.</p>'+button('erase','Usuń konto i kopię online')+'</details>';
  $('personalKey').textContent=user.key;$('sync').onclick=()=>run(sync);
  const logout=()=>{if(user)battle('cancel').catch(()=>{});queueMode=null;room=user=pending=null;store('twist-pending',null);persist();render();msg('Wylogowano. Wyniki lokalne pozostały na urządzeniu.')};
  $('logout').onclick=()=>{if(!busy&&confirm('Czy klucz jest zapisany? Bez niego nie odzyskasz konta.'))logout()};
  $('erase').onclick=()=>run(async()=>{if(!confirm('Trwale usunąć konto i kopię online? Dane lokalne pozostaną. Wyniki udostępnione w innych pokojach wygasną z pokojami.'))return;if(room)await call('leave',{code:room.code});await call('erase');logout();msg('Usunięto konto.')});
  if(user.code&&!room)run(async()=>{try{room=await call('poll',{code:user.code})}catch(e){if(/wygasł|Dołącz/.test(e.message)){delete user.code;persist()}throw e}finally{renderRoom()}});
  call('rating').then(d=>{elo=d.elo;renderRoom()}).catch(()=>{});
  renderRoom()
 }
 function remember(r){if(Number.isFinite(r?.elo))elo=r.elo;room=r;user.code=r?.code;persist();renderRoom()}
 async function submit(s,r){
  pending={code:r.code,round:r.n,ms:s.dnf?null:Math.max(100,Math.round(val(s)))};store('twist-pending',pending);
  openView('club');await sendPending()
 }
 function sendPending(){return run(async()=>{const data=await call('score',pending);store('twist-pending',null);pending=null;remember(data);msg('Wynik zapisany w pokoju.')})}
 function renderRoom(){
  if(!user)return;
  if(!room){
   rooms.innerHTML='<h2>Battle · szybki pojedynek</h2><p class="small muted">Twój ranking: <strong>'+elo+' ELO</strong> · początek: 400. Dobieranie według ELO w obu trybach.</p><div class="row2">'+(queueMode?'<strong>Szukamy przeciwnika · '+(queueCategory==='ranked'?'Rankingowy':'Podstawowy')+' · '+(queueMode==='smart'?'Smart Cube':'Zwykła kostka')+'</strong>'+button('cancelMatch','Anuluj') :button('quickRegular','Podstawowy',true)+button('quickRanked','Rankingowy')+button('quickSmart','Smart Cube · podstawowy')+button('quickSmartRanked','Smart Cube · rankingowy'))+'</div><p class="small muted">Podstawowy: bez zmiany ELO. Rankingowy: ELO zmienia się po rundzie. Smart Cube dostępny tylko po połączeniu. Podejrzanie szybkie wyniki rankingowe nie przyznają ELO do czasu weryfikacji.</p><h3>Prywatny pokój</h3><p class="small muted">Tylko osoby z kodem zobaczą pseudonimy i wyniki rozegranych rund. Kod wygasa po 7 dniach. Podawaj znajomym wyłącznie kod pokoju.</p><div class="row2">'+button('duel','Pojedynek 1 na 1',true)+button('group','Pokój do 12 osób')+'</div><div class="row2"><input id="invite" placeholder="Kod pokoju" aria-label="Kod pokoju" maxlength="18">'+button('join','Dołącz')+'</div>';
   if($('quickRegular'))$('quickRegular').onclick=()=>quickMatch('regular','casual');
   if($('quickRanked'))$('quickRanked').onclick=()=>quickMatch('regular','ranked');
   if($('quickSmart')){$('quickSmart').disabled=!cubeConnected();$('quickSmart').title=cubeConnected()?'Smart Cube połączona':'Połącz Smart Cube w ustawieniach pomiaru';$('quickSmart').onclick=()=>quickMatch('smart','casual')}
   if($('quickSmartRanked')){$('quickSmartRanked').disabled=!cubeConnected();$('quickSmartRanked').onclick=()=>quickMatch('smart','ranked')}
   if($('cancelMatch'))$('cancelMatch').onclick=cancelMatch;
   for(const k of ['duel','group'])$(k).onclick=()=>run(async()=>remember(await call('room',{duel:k==='duel'})));
   $('join').onclick=()=>run(async()=>remember(await call('join',{code:$('invite').value.trim().toLowerCase()})));return
  }
  const r=room,me=r.users.find(x=>x.me),wait=me?.ms!==undefined,rank=[...r.users].sort((a,b)=>b.wins-a.wins||(a.best??Infinity)-(b.best??Infinity));
  const retry=pending?.code===r.code&&pending.round===r.n&&!wait;
  rooms.innerHTML='<h2>'+(r.limit===2?'Pojedynek':'Pokój prywatny')+' · runda '+r.n+'</h2>'+(r.ranked?'<p class="small">Rankingowy · '+elo+' ELO'+(r.review?' · wynik do weryfikacji':r.eloChange!==null&&r.eloChange!==undefined?' · zmiana '+(r.eloChange>0?'+':'')+r.eloChange:'')+'</p>':'')+'<small class="muted">Kod dla znajomych · '+r.users.length+' / '+r.limit+'</small><code>'+esc(r.code)+'</code><p>'+esc(r.alg)+'</p><div class="row2">'+(retry?button('retry','Ponów wysyłkę',true):wait?'':button('playRoom','Start rundy',true))+(r.host&&r.done?button('next','Następna runda',true):'')+button('leave','Opuść pokój')+'</div><h3>Ranking znajomych</h3><small class="muted">Miejsce · gracz · wygrane · rekord · bieżąca runda</small>'+rank.map((x,i)=>'<div class="panel-row"><b>'+(i+1)+'. '+esc(x.name)+(x.me?' (Ty)':'')+'</b><span>'+x.wins+' · '+(x.best?fmt(x.best):'—')+' · '+(x.ms===undefined?'czeka':x.ms===null?'DNF':fmt(x.ms))+'</span></div>').join('')+'<p class="small muted">'+(r.users.length===1?'Przekaż znajomemu kod pokoju.':r.done?'Runda zakończona. Gospodarz może rozpocząć następną.':'Start rundy włączy wspólny scramble i automatyczne udostępnienie czasu lub DNF.')+'</p>';
  if($('playRoom')){$('playRoom').disabled=r.users.length<2;$('playRoom').onclick=()=>T.begin({kind:'room',alg:r.alg,label:'Pokój · '+r.n,submit:s=>submit(s,r)})}
  if($('retry'))$('retry').onclick=sendPending;
  if($('next'))$('next').onclick=()=>run(async()=>remember(await call('next',{code:r.code,round:r.n})));
  $('leave').onclick=()=>run(async()=>{if(T.playing())return msg('Najpierw zakończ trening.');await call('leave',{code:r.code});await battle('cancel').catch(()=>{});remember(null)})
 }
 setInterval(async()=>{
  if(!user||!active()||document.hidden||queueBusy||busy||room)return;
  queueBusy=true;
  try{const data=await battle('status');if(data.state==='matched'||data.state==='waiting'||queueMode)await updateQueue(data)}
  catch(e){say(e.message)}finally{queueBusy=false}
 },5000);
 setInterval(async()=>{if(!room||busy||!active()||document.hidden)return;let r=room;try{const next=await call('poll',{code:r.code});if(room===r&&!busy&&JSON.stringify(next)!==JSON.stringify(r)){room=next;if(Number.isFinite(next.elo))elo=next.elo;renderRoom();if(next.ranked&&next.done)call('rating').then(d=>{elo=d.elo;renderRoom()}).catch(()=>{})}}catch(e){msg(e.message);if(/wygasł|Dołącz/.test(e.message))remember(null)}},5000);
 window.addEventListener('twist-smart-change',()=>{if(user&&!room)renderRoom()});
 return {render,openAccount}
})();
