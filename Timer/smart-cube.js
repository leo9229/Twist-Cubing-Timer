(()=>{
 const supported=!!navigator.bluetooth?.requestDevice;
 const buttons=[$('cubePair'),$('cubeConnect')];
 const unavailable='Brak Web Bluetooth. Użyj Chrome na Androidzie, Windows lub macOS. Safari na iPadzie nie obsługuje tej funkcji natywnie.';
 let prefixes=[],trace=null,latest=null;
 let api,loading=false,link=null,pattern=null,target=null,targetText='',armed=false,custom=false,battery='',lastMove='',message='';
 window.twistSmartConnected=()=>!!link?.cube;
 const selected=()=>opts.inputMode==='cube';
 const active=()=>selected()&&event==='333'&&$('timerView').classList.contains('active')&&!editing&&!document.querySelector('dialog[open]');
 // Orientation is display-only. Never route sensor frames through receive().
 const toggle=document.createElement('input'),label=document.createElement('label');
 const title=document.createElement('span'),note=document.createElement('small');
 const center=document.createElement('button');
 toggle.type='checkbox';toggle.id='cubeGyro';toggle.checked=localStorage.getItem('twist-gyro')!=='off';
 label.className='inline';label.append(toggle,title);
 $('cubeSettings').append(label,note);
 center.id='gyroCenter';center.className='btn';center.type='button';
 $('cubeFeedback').after(center);
 let base=null,last=null,frame=0,mode='idle';
 function gyroUI(){
  const en=document.documentElement.lang==='en';
  title.textContent=en?'Gyroscope · 3D view':'Żyroskop · widok 3D';
  center.textContent=en?'Recenter 3D':'Wycentruj 3D';
  center.hidden=!last||!toggle.checked;
  center.style.display=center.hidden?'none':'';
  note.textContent=!toggle.checked?(en?'Off':'Wyłączony'):({
   idle:en?'Connect a cube to check support.':'Połącz kostkę, aby sprawdzić obsługę.',
   waiting:en?'Waiting for orientation data…':'Czekam na dane o położeniu…',
   missing:en?'No orientation data. Fixed view.':'Brak danych z żyroskopu. Widok nieruchomy.',
   active:en?'Following cube orientation.':'Widok reaguje na obrót kostki.'
  })[mode];
 }
 new MutationObserver(gyroUI).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 function resetGyro(next){
  cancelAnimationFrame(frame);frame=0;base=last=null;mode=next;
  window.T?.orient(null);gyroUI();
 }
 function sample(q){
  if(!toggle.checked||!q)return;
  const a=[q.w,q.x,q.y,q.z],len=Math.hypot(...a);
  if(!a.every(Number.isFinite)||len<.001)return;
  last=a.map(v=>v/len);
  if(!base){base=last;mode='active';gyroUI()}
  if(frame)return;
  frame=requestAnimationFrame(()=>{
   frame=0;
   // Inverse of the centered pose times the current unit quaternion.
   const [a,b,c,d]=base,[w,x,y,z]=last;
   window.T?.orient([a*w+b*x+c*y+d*z,a*x-b*w-c*z+d*y,a*y+b*z-c*w-d*x,a*z-b*y+c*x-d*w]);
  });
 }
 center.onclick=()=>{base=last;window.T?.orient(null)};
 function enableGyro(){
  const local=link;
  clearTimeout(local?.gyroTimeout);
  if(!local?.cube||!toggle.checked)return resetGyro('idle');
  const cube=local.cube;
  if(!cube.events.orientation||cube.capabilities?.orientation===false)return resetGyro('missing');
  resetGyro('waiting');
  const missing=()=>{if(link===local&&!last)resetGyro('missing')};
  local.gyroTimeout=setTimeout(missing,5000);
  try{Promise.resolve(cube.commands.setGyro?.(true)).catch(missing)}catch{missing()}
 }
 function follow(local){
  const stream=local.cube.events.orientation;
  enableGyro();
  if(!stream||local.cube.capabilities?.orientation===false)return;
  const missing=()=>{if(link===local)resetGyro('missing')};
  try{
   local.subs.push(stream.subscribe({
    next:e=>{if(link===local)sample(e?.quaternion)},
    error:missing,
    complete:missing
   }));
  }catch{missing()}
 }
 toggle.onchange=()=>{
  localStorage.setItem('twist-gyro',toggle.checked?'on':'off');
  enableGyro();
 };
 gyroUI();
 function same(a,b){
  return !!a&&!!b&&['CORNERS','EDGES','CENTERS'].every(k=>{
   const x=a.patternData[k],y=b.patternData[k];
   return x.pieces.every((v,i)=>y.pieces[i]===v)&&(k==='CENTERS'||x.orientation.every((v,i)=>y.orientation[i]===v));
  });
 }
 function solved(p){return p.experimentalIsSolved({ignorePuzzleOrientation:true,ignoreCenterOrientation:true})}
 function cancel(){trace=null;armed=custom=false;target=null;targetText='';prefixes=[]}
 function matches(){
  if(!pattern||!currentScramble)return false;
  if(targetText!==currentScramble){
   targetText=currentScramble;target=null;
   try{
    let next=pattern.kpuzzle.defaultPattern();prefixes=[next];
    for(const move of targetText.trim().split(/\s+/)){next=next.applyAlg(move);prefixes.push(next)}
    target=next;
   }catch{prefixes=[]}
  }
  return same(pattern,target)&&!solved(pattern);
 }
 function prepare(manual){
  if(manual&&window.T?.locked(''))return;if(!active()||!pattern||state!=='idle'||!currentScramble||solved(pattern))return;
  armed=true;custom=manual;if(!manual)window.T?.progress(prefixes.length-1,[],pattern,prefixes);
  if(opts.inspect&&!inspectAt)pressStart();
 }
 function draw(){
  if(!selected())return;
  if(supported&&!api&&!loading){
   loading=true;
   import('./btcube-2.0.1.mjs').then(m=>{api=m;draw()}).catch(()=>{message='Nie wczytano modułu. Odśwież stronę z dostępem do internetu.';draw()});
  }
  const connected=!!link?.cube, busy=!!link&&!connected, running=state==='running';
  const name=link?.cube?.device?.name||'Smart Cube · 3×3';
  const note=!supported?unavailable:message||(!api?'Ładowanie…':busy?'Wybierz kostkę i poczekaj na połączenie.':connected?'Połączono · '+name:'Wybudź kostkę i wybierz ją z listy Bluetooth.');
  $('cubeMessage').textContent=note;
  $('cubeName').textContent=name+battery+(lastMove?' · Ruch '+lastMove:'');
  for(const b of buttons){
   b.disabled=!api||!supported||running||editing;
   b.textContent=busy?'Anuluj':connected?'Rozłącz':'Połącz kostkę';
  }
  $('cubeAddress').disabled=!!link;
  const btn=$('tapTimer'),wrong=event!=='333';
  let text=wrong?'Wybierz konkurencję 3×3×3.':!connected?note:running?'Ułóż kostkę, aby zakończyć pomiar.':armed?'Gotowa · pierwszy ruch uruchomi pomiar.':!pattern?'Oczekiwanie na stan kostki…':!currentScramble?'Generowanie scramble’a…':'Wykonaj scramble lub wybierz własne pomieszanie.';
  if(connected&&pattern&&!wrong&&!armed&&!running&&prefixes.length>1&&currentScramble===targetText){
   const n=prefixes.findIndex(p=>same(pattern,p)),turns=targetText.trim().split(/\s+/);
   window.T?.progress(n,turns,pattern,prefixes);
   if(n<0)text='Ruch poza sekwencją · cofnij ruch lub użyj własnego pomieszania.';
   if(n>=0&&n<turns.length)text='Scramble '+n+'/'+turns.length+' · następny ruch: '+turns[n];
  }
  $('cubeFeedback').textContent=text;
  $('cubeArm').hidden=!connected||!pattern||wrong||running||armed||solved(pattern)||!currentScramble;
  $('cubeHelp').disabled=running||!!inspectAt;
  btn.disabled=running||(!wrong&&(!supported||!api||busy||(connected&&!armed)));
  btn.textContent=wrong?'Wybierz 3×3':!connected?'Połącz kostkę':armed?'Anuluj':'Smart Cube';
  btn.setAttribute('aria-label',btn.textContent);
  $('timer-wrap').setAttribute('aria-label',text);
  if(!inspectAt)hint(text);
  if(!running&&!inspectAt)status(armed?'Gotowa':connected?'Smart Cube · połączono':'Smart Cube');
 }
 function receive(p,facelets){const before=latest;latest=facelets;window.T?.live(facelets);
  const old=pattern;pattern=p;
  if(!active()||!currentScramble){if(armed)cancel();draw();return}
  const changed=old&&!same(old,p);
  if(armed&&changed&&state==='idle'){
   armed=false;start();
   if(state!=='running')return;
   if(custom)solveScramble='';trace=before?[{f:before,t:0}]:null;
   document.body.classList.add('ble-running');
  }
  if(state==='running'&&changed&&trace&&facelets){
    let turn='?';
    for(const f of 'URFDLBMES'){for(const k of ['',"'","2"]){if(same(old.applyMove(f+k),p)){turn=f+k;break}}if(turn!=='?')break}
    trace.push({f:facelets,t:Math.round(performance.now()-startAt),m:turn});
   }
   if(state==='running'&&solved(p)){
   const ms=performance.now()-startAt;
   const note='Smart Cube'+(custom?' · własne pomieszanie':'');
   const frames=trace;cancel();
   if(ms>=100)finish(ms,note,frames);else{reset();toast('Pomiar zbyt krótki. Spróbuj ponownie.')}
  }else if(!armed&&state==='idle'&&matches())prepare(false);
  draw();
 }
 function leave(reason=''){
  const prev=link;if(!prev)return;
  clearTimeout(prev.gyroTimeout);link=null;resetGyro("idle");window.dispatchEvent(new Event('twist-smart-change'));latest=null;window.T?.live(null);message=reason;cancel();pattern=null;battery=lastMove='';
  prev.subs.forEach(s=>s.unsubscribe());prev.abort.abort();
  prev.cube?.commands.disconnect().catch(()=>{});
  if(state==='running'||inspectAt)reset();
  if(selected()){draw();if(reason)toast(reason)}
 }
 function help(){openView('settings');$('cubeSettings').scrollIntoView({block:'center'})}
 async function pair(){
  if(link)return leave();
  if(!selected()||!api||editing||state!=='idle'||inspectAt)return;
  const raw=$('cubeAddress').value.trim(),hex=raw.replace(/[: -]/g,'');
  if(raw&&!/^[a-f0-9]{12}$/i.test(hex)){message='Sprawdź adres MAC kostki.';draw();help();return}
  const local=link={abort:new AbortController(),subs:[]};message='';draw();
  try{
   const cube=await api.connectSmartCube({signal:local.abort.signal,macAddress:hex?hex.match(/../g).join(':'):undefined,
    requestMacAddress:async device=>{if(link!==local)return null;return prompt('Podaj adres Bluetooth kostki '+device.name+' (np. AA:BB:CC:DD:EE:FF). Adres pozostaje w przeglądarce.')||null}});
   if(link!==local){await cube.commands.disconnect();return}
   local.cube=cube;window.dispatchEvent(new Event('twist-smart-change'));
   const lost=()=>{if(link===local)leave('Utracono połączenie z kostką. Połącz ponownie.')};
   const watch=(stream,fn,onComplete)=>{if(stream&&link===local)local.subs.push(stream.subscribe({next:e=>{if(link===local)fn(e)},error:lost,complete:onComplete}))};
   openView('timer');
   watch(cube.events.connection,e=>{if(e.type==='disconnected')lost()});
   watch(cube.events.info,e=>{if(e.type==='battery'&&Number.isFinite(e.battery)){battery=' · '+e.battery+'%';draw()}});
   watch(cube.events.moves,e=>{lastMove=e.move;draw()});
   watch(cube.events.diagnostics,e=>{if(e.type==='gap'&&(armed||state==='running')){reset();toast('Brak części ruchów. Pomiar anulowany.')}});
   watch(cube.events.state,e=>receive(e.pattern,e.facelets),lost);
   if(link===local)follow(local);
   if(link===local){draw();toast('Połączono z kostką')}
  }catch(e){if(link===local)leave(e.name==='NotFoundError'?'Nie wybrano kostki.':'Połączenie nieudane. Sprawdź model, adres MAC i inne aplikacje Bluetooth.')}
 }
 function tap(){
  if(editing||state!=='idle')return;
  if(event!=='333'){$('event').value='333';$('event').onchange();return}
  if(!link)return pair();
  if(armed)reset();
 }
 smart={draw,cancel,leave,tap};
 for(const b of buttons)b.onclick=pair;
 $('cubeHelp').onclick=help;
 $('cubeArm').onclick=()=>{prepare(true);draw()};
 $('bleCancel').addEventListener('click',()=>{if(selected()&&state==='running')reset()});
 draw();
})();
