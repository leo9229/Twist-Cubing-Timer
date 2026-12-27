window.T=(()=>{
 const fonts={auto:'system-ui',mono:'ui-monospace,Menlo,monospace',round:'ui-rounded,"Arial Rounded MT Bold",system-ui',serif:'Georgia,serif'};
 const themes=['night','light','oled','ocean','violet','rose'];
 const clamp=(v,n,d)=>Number.isFinite(v)?Math.max(0,Math.min(v,n)):d;
 function style(o){return {theme:themes.includes(o.theme)?o.theme:'night',accent:/^#[0-9a-f]{6}$/i.test(o.accent)?o.accent:null,digits:Object.hasOwn(fonts,o.digits)?o.digits:'auto',alpha:clamp(o.alpha,75,18),soft:clamp(o.soft,30,0),celebrate:o.celebrate!==false}}
 function appearance(){
  const o=style(opts),root=document.documentElement.style;
  root.setProperty('--digits',fonts[o.digits]);root.setProperty('--soft',o.soft+'px');root.setProperty('--surface',100-o.alpha+'%');
  $('digits').value=o.digits;$('soft').value=o.soft;$('alpha').value=o.alpha;$('celebrate').checked=o.celebrate;
  $('alphaVal').textContent=o.alpha+'%';$('blurVal').textContent=o.soft+' px';
 }
 function restore(o){Object.assign(opts,style(o));if(Array.isArray(o.looks))opts.looks=o.looks.filter(x=>x&&typeof x.name==='string').slice(0,30).map(x=>({...style(x),name:x.name.slice(0,24)}));listLooks();appearance()}
 function listLooks(){opts.looks??=[];$('looks').innerHTML=opts.looks.map((o,i)=>'<option value="'+i+'">'+esc(o.name)+'</option>').join('')||'<option>Brak motywów</option>';$('applyLook').disabled=$('removeLook').disabled=!opts.looks.length}
 restore(opts);
 for(const k of ['alpha','digits','soft','celebrate'])$(k).oninput=()=>{opts[k]=k==='digits'?$(k).value:k==='celebrate'?$(k).checked:+$(k).value;appearance();save()};
 $('saveLook').onclick=()=>{const name=$('lookName').value.trim();if(!name)return toast('Wpisz nazwę motywu');if(opts.looks.length>=30)return toast('Zapisano już 30 motywów');opts.looks.unshift({name,...style(opts)});listLooks();save();$('lookName').value='';toast('Motyw zapisany')};
 $('removeLook').onclick=()=>{opts.looks.splice(+$('looks').value,1);listLooks();save()};
 $('applyLook').onclick=()=>{Object.assign(opts,style(opts.looks[+$('looks').value]));syncSettings();save();toast('Zastosowano motyw')};
 function zen(on){if(on){if(job)return toast('Tryb Zen jest dostępny poza rundą.');openView('timer');if(!layout.config.timer.visible)return toast('Włącz widżet stopera');if(opts.inputMode==='cube'&&!window.twistSmartConnected?.()||opts.inputMode==='ble'&&!bleActive)return toast('Najpierw połącz urządzenie')}
 document.body.classList.toggle('zen',on);$('timer-wrap').focus({preventScroll:true})}
 $('minimal').onclick=()=>zen(true);$('leaveZen').onclick=()=>zen(false);
 function day(date=new Date(),shift=0){const d=new Date(date);d.setDate(d.getDate()+shift);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
 const metric=(name,value)=>'<div><div class="big2">'+esc(value)+'</div><small>'+esc(name)+'</small></div>';
 function activity(){
  const counts={},ok=solves.filter(s=>!s.dnf);
  for(const s of ok)if(s.date){const k=day(s.date);counts[k]=(counts[k]||0)+1}
  const today=day(),total=ok.length,days=Object.keys(counts).length;
  let streak=0;const offset=counts[today]?0:1;while(counts[day(new Date(),-streak-offset)])streak++;
  const target=k=>5+Number(k.replaceAll('-',''))%6;
  const challenges=Object.entries(counts).filter(([k,n])=>n>=target(k)).length;
  const xp=total*10+challenges*50;
  const badges=[['Pierwszy start',total>0],['Setka',total>=100],['Tydzień z rzędu',streak>=7],['Sub 20 · 3×3',ok.some(s=>s.ev==='333'&&val(s)<20000)],['Mistrz wyzwań',challenges>=5],['Smart Cube',ok.some(s=>s.trace?.length)]];
  $('awards').innerHTML='<div class="metrics">'+metric('Poziom',1+Math.floor(xp/500))+metric('Doświadczenie',xp+' XP')+metric('Seria dni',streak)+metric('Aktywne dni',days)+metric('Ukończone wyzwania',challenges)+'</div><div class="progress"><i style="width:'+xp%500/5+'%"></i></div><div class="row2">'+badges.map(([l,v])=>'<span class="tag '+(v?'lit':'')+'">'+(v?'✓ ':'○ ')+l+'</span>').join('')+'</div><small class="muted">10 XP za ważny wynik · 50 XP za wyzwanie · 500 XP na poziom</small>';
  const n=counts[today]||0,goal=target(today);
  $('daily').innerHTML='<div class="big2">'+n+' / '+goal+'</div><p>'+(n>=goal?'Ukończono · +50 XP':'Zapisz dziś '+goal+' poprawnych ułożeń.')+'</p><div class="progress"><i style="width:'+Math.min(100,n/goal*100)+'%"></i></div>';
  $('goal2').innerHTML=goalHTML(mine())+'<small class="muted">Bieżąca sesja · '+esc(EVENTS[event])+'</small>';
  for(const el of $('targets').children)el.classList.toggle('chosen',+el.textContent.split(' ')[1]===opts.goal);
  $('lastCard').disabled=!solves.length;
  return counts
 }
 $('targets').onclick=e=>{if(e.target.tagName==='BUTTON'){$('goal').value=e.target.textContent.split(' ')[1];$('goal').onchange();activity()}};
 function range(a){
  const c=activity(),today=new Date(),end=(7-today.getDay())%7;let h='';
  for(let i=end-363;i<=end;i++){
   const k=day(today,i),n=c[k]||0;
   h+=i>0?'<i></i>':'<button data-day="'+k+'" title="'+k+' · '+n+'" aria-label="'+k+' · '+n+' ułożeń" style="background:color-mix(in srgb,var(--accent) '+(n?Math.min(100,20+Math.sqrt(n)*15):0)+'%,var(--line))"></button>';
  }
  $('calendar').innerHTML='<strong>Aktywność · 52 tygodnie</strong> <small class="muted">Wszystkie sesje · wybierz dzień, aby filtrować wykres</small><div class="heat">'+h+'</div>';
  const l=$('dateA').value,r=$('dateB').value;
  return !l&&!r?a:a.filter(s=>s.date&&(!l||day(s.date)>=l)&&(!r||day(s.date)<=r))
 }
 function dates(l,r){$('dateA').value=l;$('dateB').value=r;renderAnalysis()}
 $('dateA').onchange=$('dateB').onchange=()=>{if($('dateA').value&&$('dateB').value&&$('dateA').value>$('dateB').value)return dates($('dateB').value,$('dateA').value);renderAnalysis()};
 $('month').onclick=()=>dates(day(new Date(),-29),day());$('allDates').onclick=()=>dates('','');$('calendar').onclick=e=>{if(e.target.dataset.day)dates(e.target.dataset.day,e.target.dataset.day)};
 const inv=alg=>alg.split(' ').reverse().map(x=>x.endsWith('2')?x:x.endsWith("'")?x.slice(0,-1):x+"'").join(' ');
 const faces='URFDLB';
 const family=$('family'),picker=$('caseNo'),grid=$('algGrid'),filter=$('algFilter');
 const english=()=>document.documentElement.lang==='en';
 let entries=[];
 const current=()=>entries[+picker.value];
 const ollNames='Runway|Zamboni|Anti-Pinwheel|Pinwheel|Lefty Square|Righty Square|Lightning|Reverse Lightning|Kite|Anti-Kite|Downstairs|Upstairs|Gun|Anti-Gun|Squeegee|Anti-Squeegee|Slash|Crown|Bunny|Checkers|Double Sune|Pi|Headlights|Chameleon|Bowtie|Anti-Sune|Sune|Stealth|Spotted Chameleon|Anti-Spotted Chameleon|Couch|Anti-Couch|Key|City|Fish Salad|Wario|Mounted Fish|Mario|Fung|Anti-Fung|Awkward Fish|Lefty Awkward Fish|Anti-P|P|T|C Headlights|Anti-Breakneck|Breakneck|Right Back Squeezy|Right Front Squeezy|Bottlecap|Rice Cooker|Frying Pan|Anti-Frying Pan|Highway|Streetlights|Mummy'.split('|');
 function drillName(group,id){
  if(group==='PLL')return id+' Perm';
  if(group==='OLL')return ollNames[id-1]+' · OLL '+id;
  if(group==='ZBLL')return 'ZBLL '+id;
  const type=id<=4?'Easy':id<=8?'Reposition Edge':id<=14?'Reposition Both':id<=18?'Split Pair':id<=22?'Pair Must Split':id<=24?'Special':id<=30?'Corner in Slot':id<=36?'Edge in Slot':'Both in Slot';
  return type+' · F2L '+id;
 }
 const normalizeCase=s=>s.toUpperCase().replaceAll('’',"'").replace(/[\s·-]/g,'');
 function matchesCase(item,q){
  const name=normalizeCase(item.name);
  return name.includes(q)||normalizeCase(item.alg).includes(q)||
   (item.group==='PLL'&&['U','A','J','R','G','N'].some(l=>q===l+'PERM'&&name.startsWith(l)));
 }
 // Training orientation: yellow up, green front (half turn around the F/B axis).
 const trainingPalette=Object.fromEntries(Object.entries({U:'D',D:'U',L:'R',R:'L'}).map(([a,b])=>[FACES[a][3],FACES[b][3]]));
 function diagram({alg,group}){
  const stickers=scrambled(3,inv(alg)),colours=Object.keys(FACES);
  const a=[];
  for(const {p,n,color} of stickers){
   const f=colours.find(k=>dot(n,FACES[k][0])===1);
   const [,right,down]=FACES[f];
   a['URFDLB'.indexOf(f)*9+4+dot(p,right)/2+3*dot(p,down)/2]=colours.find(k=>FACES[k][3]===(trainingPalette[color]??color));
  }
  if(group==='F2L')return renderCube(a.join(''));
  let svg='<svg viewBox="0 0 84 84" aria-hidden="true">';
  function tile(i,x,y,w=18,h=18){
   const fill=group==='OLL'&&a[i]!=='D'?'#475569':FACES[a[i]][3];
   svg+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+fill+'" stroke="#101827" stroke-width=".8"/>';
  }
  for(let i=0;i<9;i++)tile(i,13+i%3*20,13+Math.floor(i/3)*20);
  for(let i=0;i<3;i++){
   const pos=13+i*20;
   tile(47-i,pos,2,18,8);tile(18+i,pos,74,18,8);
   tile(38-i,2,pos,8);tile(9+i,74,pos,8,18);
  }
  return svg+'</svg>';
 }
 function labels(){
  const en=english();
  filter.placeholder=en?'Name or moves':'Nazwa lub ruchy';
  filter.setAttribute('aria-label',filter.placeholder);
  $('randomCase').textContent=en?'Random':'Losuj';
  picker.setAttribute('aria-label',en?'Case':'Przypadek');
  $('algCount').textContent=family.value+' · '+(grid.children.length?grid.children.length:(en?'No matches':'Brak wyników'))+(family.value==='ZBLL'&&!filter.value?' (472 + 21 PLL)':'');
 }
 function showCase(){
  const entry=current();
  $('caseVisual').innerHTML=cubeSVG(3,inv(entry.alg),trainingPalette);$('algorithm').textContent=entry.alg;$('answer').open=true;
  const a=solves.filter(s=>s.drill===entry.key),best=Math.min(...a.map(val));
  $('caseStats').textContent=entry.name+' · '+(english()?'Attempts: ':'Próby: ')+a.length+(english()?' · Best: ':' · Najlepszy czas: ')+(isFinite(best)?fmt(best):'—');
  grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
  const card=grid.querySelector('[data-case="'+picker.value+'"]');
  card?.setAttribute('aria-pressed','true');

 }
 function listCases(){
  const query=normalizeCase(filter.value);
  const nodes=document.createDocumentFragment();
  for(const [i,item] of entries.entries()){
   if(query&&!matchesCase(item,query))continue;
   const card=document.createElement('button');
   card.type='button';card.dataset.case=i;card.setAttribute('aria-pressed',String(i===+picker.value));
   card.innerHTML='<span class="algThumb">'+(item.svg??=diagram(item))+'</span><span><b>'+item.name+'</b><span class="algMoves">'+esc(item.alg)+'</span></span>';
   nodes.append(card);
  }
  grid.replaceChildren(nodes);labels();
 }
 function chooseCase(){
  if(filter.value){filter.value='';listCases()}
  showCase();
 }
 grid.onclick=e=>{
  const card=e.target.closest('button[data-case]');if(!card)return;
  picker.value=card.dataset.case;showCase();
  $('doCase').focus({preventScroll:true});
  $('algTrainer').scrollIntoView({block:'start'});
 };
 filter.oninput=listCases;
 family.onchange=()=>{
  entries=(family.value==='ZBLL'?['ZBLL','PLL']:[family.value]).flatMap(group=>
   drills[group].map((alg,i)=>{
    const id=drillIds[group][i];
    return {alg,group,id,key:group+' '+(i+1),name:drillName(group,id)};
   }).sort((a,b)=>String(a.id).localeCompare(String(b.id),'en',{numeric:true})));
  picker.replaceChildren(...entries.map((item,i)=>new Option(item.name,i)));
  filter.value='';listCases();showCase();
 };
 picker.onchange=chooseCase;family.onchange();
 $('randomCase').onclick=()=>{picker.selectedIndex=Math.floor(Math.random()*entries.length);chooseCase()};
 new MutationObserver(()=>{labels();showCase()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 let job=null,lastRound=load('twist-round',null);
 function wca(a){
  const times=a.map(s=>val(s)<600000?Math.floor(val(s)/10)*10:Math.round(val(s)/1000)*1000).sort((a,b)=>a-b);
  if(a.length!==5)return '—';const avg=mean(times.slice(1,4));return isFinite(avg)?(avg<600000?(Math.round(avg/10)/100).toFixed(2):Math.round(avg/1000)+' s'):'DNF'
 }
 function roundInfo(){
  const a=lastRound?solves.filter(s=>s.round===lastRound).reverse():[];
  $('roundStats').innerHTML=a.length?'<div class="row2">'+a.map((s,i)=>'<button class="btn" data-at="'+i+'">'+txt(s)+'</button>').join('')+'</div><p>Ao5 · <b>'+wca(a)+'</b></p>':'';
  $('roundStats').onclick=e=>{if(e.target.dataset.at)detailDialog(a[+e.target.dataset.at].id)}
 }
 const drillPanel=document.createElement('section');
 drillPanel.id='repPanel';drillPanel.hidden=true;
 $('board').parentElement.after(drillPanel);
 function setupPractice(){
  const en=english(),j=job;
  j.reps=[];j.goal=5;
  document.body.classList.add('practice');
  drillPanel.hidden=false;
  const mode={touch:en?'Space / touch':'Spacja / dotyk',manual:en?'Manual':'Ręcznie',cube:'Smart Cube',ble:'Bluetooth'};
  $('mission').innerHTML=`
   <div class="repTop"><button class="btn" id="cancelMission">‹ ${en?'Finish':'Zakończ'}</button><strong>${esc(j.label)}</strong><small>${mode[opts.inputMode]}</small></div>
   <div class="repCase">${current().svg}<div><small>${en?'ALGORITHM':'ALGORYTM'} · ${j.moves} HTM</small><b>${esc(current().alg)}</b></div></div>
   <div class="repSetup"><small>${en?'SETUP':'USTAWIENIE'}</small><b>${esc(j.alg)}</b></div>
   <div class="repOptions"><div><button id="repFree" aria-pressed="true">${en?'Reps':'Powtórzenia'}</button><button id="repBeat" aria-pressed="false">${en?'Metronome':'Metronom'}</button></div>
   <label id="tempoWrap" hidden><input type="number" id="repTempo" min="30" max="300" value="120"> BPM</label>
   <label>${en?'Target':'Cel'} <input id="repGoal" type="number" step=".1" min=".1" max="999" value="5"> s</label></div>`;
  $('cancelMission').onclick=()=>{
   if(state!=='idle')return toast(en?'Stop the timer first':'Najpierw zatrzymaj pomiar');
   reset();end();generate(true);openView('training');$('algTrainer').scrollIntoView();
  };
  $('repGoal').onchange=e=>{
   if(e.target.valueAsNumber>=.1&&e.target.valueAsNumber<=999)j.goal=e.target.valueAsNumber;
   e.target.value=j.goal;repStats();
  };
  function tempo(on){
   clearInterval(j.beat);
   $('repFree').setAttribute('aria-pressed',String(!on));$('repBeat').setAttribute('aria-pressed',String(on));
   $('tempoWrap').hidden=!on;
   if(on){
    const bpm=Math.min(300,Math.max(30,Number($('repTempo').value)||120));
    $('repTempo').value=bpm;armSound();
    const click=()=>{
     if(document.hidden)return;
     $('repBeat').animate([{opacity:.45},{opacity:1}],{duration:140});
     if(opts.beeps&&audioContext){
      const o=audioContext.createOscillator(),g=audioContext.createGain(),t=audioContext.currentTime;
      o.frequency.value=960;g.gain.setValueAtTime(.08,t);g.gain.exponentialRampToValueAtTime(.0001,t+.04);
      o.connect(g);g.connect(audioContext.destination);o.start();o.stop(t+.05);
     }
    };
    click();j.beat=setInterval(click,60000/bpm);
   }
   $('timer-wrap').focus({preventScroll:true});
  }
  $('repTempo').onchange=$('repBeat').onclick=()=>tempo(true);
  $('repFree').onclick=()=>tempo(false);
  repStats();window.scrollTo(0,0);$('timer-wrap').focus({preventScroll:true});
 }
 function repStats(){
  const j=job,en=english(),a=j.reps,goal=j.goal*1000;
  const times=a.map(val).filter(Number.isFinite),best=times.length?Math.min(...times):null;
  const tps=s=>(s.trace?.length>1?s.trace.length-1:j.moves)*1000/s.ms;
  const speeds=a.filter(s=>isFinite(val(s))&&s.ms>0).map(tps);
  let streak=0;while(streak<a.length&&val(a[streak])<=goal)streak++;
  const metrics=[[en?'Best':'Rekord',showAvg(best)],['Ao5',showAvg(avg(a,5))],['Ao12',showAvg(avg(a,12))],[en?'Mean':'Średnia',showAvg(mean(times))],[en?'Best TPS':'Maks. TPS',speeds.length?Math.max(...speeds).toFixed(2):'—'],[en?'Streak':'Seria',streak]];
  const last=a[0],diff=last?val(last)-goal:null;
  const msg=!last?(en?'Ready for the first rep':'Czas na pierwszą próbę'):!isFinite(diff)?'DNF':tps(last).toFixed(2)+' TPS · '+(diff===0?(en?'On target':'Cel osiągnięty'):(Math.abs(diff)/1000).toFixed(2)+' s '+(diff<0?(en?'under target':'poniżej celu'):(en?'over target':'powyżej celu')));
  const points=a.slice(0,50).reverse().map(val),valid=points.filter(Number.isFinite);
  const lo=Math.min(goal,...valid),hi=Math.max(goal,...valid);
  const y=t=>hi===lo?48:84-72*(t-lo)/(hi-lo);
  const x=i=>points.length===1?320:10+620*i/(points.length-1);
  let plot='<path stroke="var(--accent)" opacity=".55" stroke-dasharray="6 5" d="M0 '+y(goal)+'h640"/>';
  points.forEach((v,i)=>{
   if(!isFinite(v)){plot+='<text x="'+x(i)+'" y="86" text-anchor="middle" fill="#ff798c">×</text>';return}
   if(isFinite(points[i-1]))plot+='<line x1="'+x(i-1)+'" y1="'+y(points[i-1])+'" x2="'+x(i)+'" y2="'+y(v)+'" stroke="currentColor" opacity=".65" stroke-width="2"/>';
   plot+='<circle cx="'+x(i)+'" cy="'+y(v)+'" r="4" fill="'+(v<=goal?'#48dca0':'#ff8294')+'"><title>'+fmt(v)+'</title></circle>';
  });
  drillPanel.innerHTML=`<div class="repResult" aria-live="polite">${msg}${last&&isFinite(diff)&&a.slice(1).every(s=>val(s)>val(last))?(en?' · New best!':' · Rekord serii!'):''}</div>
   <div class="repLine"><b>${en?'Reps':'Powtórzenia'} · ${a.length}</b></div>
   <div class="repMetrics">${metrics.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')}</div>
   <svg viewBox="0 0 640 96" role="img" aria-label="${en?'Recent times':'Ostatnie czasy'}">${plot}</svg>
   <div class="repLegend"><small>${en?'Last 50 reps':'Ostatnie 50 prób'}</small><small>${en?'Target':'Cel'} · ${j.goal} s</small></div>`;
 }
 function controls(){
  for(const k of ['event','session','newSession','newScramble','previousScramble','nextScramble','customScramble','inspect','manual','quickMode','restore','settingsEdit','doRound','doCase'])$(k).disabled=!!job;
  modeRadios.forEach(el=>el.disabled=!!job);
  $('mission').hidden=!job;
  if(!job){renderScramble();return}
  if(job.kind==='drill'){if(!job.reps)setupPractice();return}
  $('mission').innerHTML='<strong>'+esc(job.label)+'</strong><span>'+esc(job.kind==='round'?'Próba '+(job.count+1)+' z 5 · inspekcja 15 s':job.kind==='drill'?'Wykonaj scramble, a następnie rozwiąż przypadek.':'Wspólny scramble · wynik trafi do pokoju')+'</span><button class="btn" id="cancelMission">Zakończ</button>';
  $('cancelMission').onclick=()=>{if(state!=='idle')return toast('Najpierw zatrzymaj pomiar');reset();end();generate(true)}
 }
 function end(){
  if(!job)return;
  if(job.kind==='round'){opts.inspect=job.old;store('twist-round-active',null)}
  if(job.kind==='drill'){clearInterval(job.beat);document.body.classList.remove('practice');drillPanel.hidden=true;$('mission').replaceChildren();applyLayout()}
  job=null;save();syncSettings();controls();roundInfo()
 }
 if(load('twist-round-active',null)!==null){opts.inspect=load('twist-round-active',false);store('twist-round-active',null);save();syncSettings()}
 function begin(j){
  if(job||state!=='idle'||editing||inspectAt)return toast('Najpierw zakończ bieżący trening.');
  if((opts.inputMode==='ble'&&!bleActive)||(opts.inputMode==='cube'&&!window.twistSmartConnected?.()))return toast('Najpierw połącz urządzenie lub wybierz spację / dotyk.');
  if(opts.inputMode==='manual'&&j.kind!=='drill')return toast('Wybierz spację / dotyk albo urządzenie Bluetooth.');
  if(j.kind==='round'&&opts.inputMode==='ble')return toast('Wybierz spację / dotyk lub Smart Cube, aby użyć inspekcji.');
  if(event!=='333'){$('event').value='333';$('event').onchange()}
  if(j.kind==='round'){j.old=opts.inspect;store('twist-round-active',j.old);opts.inspect=true;lastRound=id();store('twist-round',lastRound)}
  request++;job=j;openView('timer');reset();setScramble(j.alg,'custom');controls()
 }
 $('doCase').onclick=()=>begin({kind:'drill',label:current().name,key:current().key,moves:current().alg.trim().split(/\s+/).length,alg:inv($('algorithm').textContent)});
 $('doRound').onclick=()=>begin({kind:'round',label:'Runda 3×3',count:0,alg:fallbackScramble('333')});
 function capture(s){if(job?.kind==='room')s.note='Runda online';if(job?.kind==='drill')s.drill=job.key;if(job?.kind==='round')s.round=lastRound}
 function after(s){
  if(job?.kind!=='drill'&&opts.celebrate!==false&&isFinite(val(s))&&!mine().some(v=>v!==s&&val(v)<=val(s))){
   const el=$('record');el.textContent='✦ Rekord sesji · '+txt(s);el.classList.remove('showPB');void el.offsetWidth;el.classList.add('showPB')
  }
  if(!job)return false;
  const j=job;
  if(j.kind==='drill'){j.reps.unshift(s);repStats();if(opts.inputMode==='touch')hint(english()?'Hold, then release on green · Space or touch':IDLE);setScramble(j.alg,'custom',false);return true}
  if(j.kind==='round'&&++j.count<5){j.alg=fallbackScramble('333');setScramble(j.alg,'custom');controls();return true}
  end();
  if(j.kind==='room')j.submit(s);
  if(j.kind==='round')setTimeout(()=>{if(state==='idle'){openView('training');$('roundStats').scrollIntoView({block:'center'})}},150);
  return false
 }
 function blocked(){if(job&&(currentScramble!==job.alg||event!=='333')){toast('Przywrócono scramble treningowy');setScramble(job.alg,'custom');return true}return false}
 function locked(t){if(job&&job.alg!==t){toast('Najpierw zakończ trening');return true}return false}
 function view(v){if(v==='training'){activity();showCase();roundInfo()}if(v==='club')window.club?.render();if(v==='settings')appearance();if(job)controls()}
 function refresh(){if($('trainingView').classList.contains('active'))view('training')}

 function valid(f){return typeof f==='string'&&/^[URFDLB]{54}$/.test(f)}
 function renderCube(f,yaw=.65,q=null){
  if(!valid(f))return '';
  const c=Math.cos(yaw),s=Math.sin(yaw),pitch=.51,h=Math.sin(pitch),v=Math.cos(pitch);
  const rotate=([a,b,d])=>{
   if(!q)return [a,b,d];
   const [w,x,y,z]=q,i=2*(y*d-z*b),j=2*(z*a-x*d),k=2*(x*b-y*a);
   return [a+w*i+y*k-z*j,b+w*j+z*i-x*k,d+w*k+x*j-y*i];
  };
  const pt=([x,y,z])=>[x*c-z*s,h*(x*s+z*c)-v*y];
  let out='';
  for(let i=0;i<54;i++){
   const [n,r,d]=FACES[faces[Math.floor(i/9)]];
   const [x,y,z]=rotate(n);
   if(v*(x*s+z*c)+h*y<=1e-6)continue;
   const points=[[-.49,-.49],[.49,-.49],[.49,.49],[-.49,.49]].map(([u,v])=>pt(rotate(n.map((a,j)=>a*1.5+(i%3-1+u)*r[j]+(Math.floor(i%9/3)-1+v)*d[j]))).map(x=>x.toFixed(3)).join(',')).join(' ');
   out+='<polygon points="'+points+'" fill="'+FACES[f[i]][3]+'" stroke="#0b1019" stroke-width=".054" stroke-linejoin="round"/>'
  }
  return '<svg viewBox="-2.65 -2.65 5.3 5.3" role="img" aria-label="Stan kostki 3D">'+out+'</svg>'
 }
 let pose=null,liveState=null;
 function orient(q){
  pose=q;
  if(valid(liveState))$('liveCube').innerHTML=renderCube(liveState,.65,q);
 }
 function live(f){liveState=f;const h=renderCube(f,.65,pose);$('liveCube').innerHTML=h;document.body.classList.toggle('hasCube',!!h);if(!h){progress(0,[]);renderScramble();if(job&&opts.inputMode==='cube'){end();toast('Przerwano trening. Połącz ponownie kostkę.')}}}
 function progress(n,turns,p,prefixes){
  const nodes=[...$('scramble').querySelectorAll('.move')];
  let bad=n<0;
  if(bad){
   n=Number($('scramble').dataset.done||0);
   if(turns[n]?.endsWith('2')&&prefixes[n]){
    const f=turns[n][0];
    bad=![f,f+"'"].some(x=>prefixes[n].applyMove(x).isIdentical(p))
   }
  }else $('scramble').dataset.done=n;
  $('cubeFeedback').classList.toggle('wrong',bad);
  nodes.forEach((el,i)=>{el.classList.toggle('good',i<n);el.classList.toggle('bad',bad&&n===i)})
 }
 function phases(frames,total){
  const flags=frames.map(({f})=>{
   const match=i=>f[i]===f[9*Math.floor(i/9)+4];
   const cross=[28,30,32,34,16,25,43,52].every(match);
   const f2=cross&&[...f].every((_,i)=>i<9||(Math.floor(i/9)!==3&&i%9<3)||match(i));
   const oll=f2&&[...f.slice(0,9)].every(x=>x===f[4]);
   return [cross,f2,oll]
  });
  const ends=[0,1,2].map(j=>{let i=0;while(i<flags.length-1&&!flags[i][j])i++;return i?frames[i].t:0});
  ends.push(total);return ends.map((v,i)=>Math.max(0,v-(ends[i-1]||0)))
 }
 let playback;
 $('modal').addEventListener('close',()=>clearTimeout(playback));
 function detail(s){
  const box=$('replay');clearTimeout(playback);
  box.innerHTML='<button id="card" class="btn">Grafika wyniku</button>';
  $('card').onclick=()=>share(s);
  const a=s.trace;
  if(!Array.isArray(a)||a.length<2||!a.every(x=>x&&valid(x.f)&&Number.isFinite(x.t)))return;
  const times=phases(a,s.ms),turns=a.length-1;
  box.insertAdjacentHTML('beforeend','<div class="row2"><strong>'+turns+' ruchów · '+(turns*1000/s.ms).toFixed(2)+' TPS</strong></div><div class="row2">'+times.map((v,i)=>'<span class="tag">'+['Cross','F2L','OLL','PLL'][i]+' '+(v/1000).toFixed(2)+'</span>').join('')+'</div><small class="muted">Szacunek CFOP dla krzyża na dole (D). Przeciągnij, by obrócić widok.</small><div id="stage"></div><div class="row2"><button class="btn" id="play">▶ Odtwórz</button><input id="seek" aria-label="Numer ruchu w rekonstrukcji" type="range" min="0" max="'+turns+'" value="0"><select id="speed" aria-label="Prędkość"><option>0.25</option><option>0.5</option><option selected>1</option><option>2</option><option>4</option></select>× <span id="stamp"></span></div><div class="sequence" id="sequence"></div>');
  let angle=.65,drag=null,playing=false;
  const draw=()=>{const i=+$('seek').value;$('stage').innerHTML=renderCube(a[i].f,angle);$('stamp').textContent=i+' / '+turns+' · '+fmt(a[i].t);$('sequence').innerHTML=a.slice(1).map((v,j)=>j===i-1?'<b>'+esc(v.m)+'</b>':esc(v.m)).join(' ')};
  const stop=()=>{clearTimeout(playback);playing=false;$('play').textContent='▶ Odtwórz'};
  function stepFrame(){
   draw();let i=+$('seek').value;if(i>=turns)return stop();
   playback=setTimeout(()=>{if(!$('seek'))return;$('seek').value=++i;stepFrame()},Math.max(15,(a[i+1].t-a[i].t)/+$('speed').value))
  }
  $('play').onclick=()=>{if(playing)return stop();if(+$('seek').value>=turns)$('seek').value=0;playing=true;$('play').textContent='Pauza';stepFrame()};
  $('seek').oninput=()=>{stop();draw()};$('speed').onchange=()=>{if(playing){clearTimeout(playback);stepFrame()}};
  $('stage').onpointerdown=e=>{drag=e.clientX;$('stage').setPointerCapture(e.pointerId)};
  $('stage').onpointermove=e=>{if(drag!==null){angle+=(e.clientX-drag)/70;drag=e.clientX;draw()}};
  $('stage').onlostpointercapture=()=>drag=null;draw()
 }
 function share(s){
  clearTimeout(playback);
  const c=document.createElement('canvas');c.width=c.height=1080;const g=c.getContext('2d');
  const grad=g.createLinearGradient(0,0,1080,1080);grad.addColorStop(0,'#1c3440');grad.addColorStop(1,'#0b0f1b');g.fillStyle=grad;g.fillRect(0,0,1080,1080);
  g.textAlign='center';const line=(text,y,size,color='#f3f6ff')=>{g.fillStyle=color;g.font='bold '+size+'px system-ui';g.fillText(text,540,y,960)};
  line('Twist   /   '+EVENTS[s.ev],142,52,'#a7f3d0');
  for(let i=0;i<9;i++){g.fillStyle=['#a7f3d0','#72b4ff','#fce39a'][i%3];g.fillRect(462+i%3*54,240+Math.floor(i/3)*54,47,47)}
  line(txt(s),650,215);line(s.trace?.length>1?((s.trace.length-1)*1000/s.ms).toFixed(2)+' TPS · '+(s.trace.length-1)+' ruchów':'Speedcubing',745,42,'#a7f3d0');
  line(s.date?new Date(s.date).toLocaleDateString('pl-PL'):'',886,36);line('twistcube.netlify.app',995,32,'#b3c2d6');
  const src=c.toDataURL();modal('<img id="shareImage" alt="Grafika wyniku" src="'+src+'"><div class="row2"><a class="btn primary" download="Twist.png" href="'+src+'">Pobierz PNG</a><button class="btn" id="shareNative">Udostępnij</button><button class="btn" data-close>Zamknij</button></div>');
  $('shareNative').hidden=!navigator.share;
  $('shareNative').onclick=()=>c.toBlob(async blob=>{const files=[new File([blob],'Twist.png',{type:'image/png'})];try{await navigator.share(navigator.canShare?.({files})?{files}:{text:'Twist · '+txt(s),url:'https://twistcube.netlify.app'})}catch(e){if(e.name!=='AbortError')toast('Pobierz grafikę PNG.')}})
 }
 $('lastCard').onclick=()=>share(solves[0]);
 return {view,range,begin,appearance,restore,blocked,locked,capture,refresh,after,zen,detail,live,orient,progress,phases,wca,noManual:()=>job&&job.kind!=='drill',playing:()=>!!job,saved:()=>{}}
})();
