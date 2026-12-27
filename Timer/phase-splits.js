/* Manual split timing for an ordinary cube. Independent of smart-cube traces. */
'use strict';
const PhaseSplits=(()=>{
 const presets={
  cfop:['Cross','F2L','OLL','PLL'],
  zz:['EOLine','F2L','OLL','PLL'],
  roux:['FB','SB','CMLL','LSE'],
  detailed:['Cross','F2L 1','F2L 2','F2L 3','F2L 4','OLL','PLL']
 };
 const methods={cfop:'CFOP',zz:'ZZ',roux:'Roux',detailed:'CFOP – F2L 1–4',custom:'Własne etapy'};
 const count=n=>Math.min(8,Math.max(2,Math.round(Number(n)||4)));
 function plan(o,english=false){
  const method=Object.hasOwn(methods,o.phaseMethod)?o.phaseMethod:'cfop';
  const names=method==='custom'?Array.from({length:count(o.phaseCount)},(_,i)=>String(Array.isArray(o.phaseNames)?o.phaseNames[i]??'':'').trim().slice(0,32)||((english?'Phase ':'Etap ')+(i+1))):[...presets[method]];
  return {method,names};
 }
 function create(method,names){
  let end=0;
  const splits=[];
  return {method,names:[...names],splits,record(elapsed){
   if(splits.length>=names.length||!Number.isFinite(elapsed))return null;
   const ms=Math.max(end,Math.round(elapsed));
   splits.push({name:names[splits.length],ms:ms-end});end=ms;
   return {done:splits.length===names.length,ms,data:{method,splits:splits.map(x=>({...x}))}};
  }};
 }
 function valid(s){
  const p=s?.manualPhases;
  if(!p||!Object.hasOwn(methods,p.method)||!Array.isArray(p.splits)||p.splits.length<2||p.splits.length>8||!Number.isFinite(s.ms))return null;
  if(!p.splits.every(x=>x&&typeof x.name==='string'&&x.name.trim()&&x.name.length<=32&&Number.isFinite(x.ms)&&x.ms>=0))return null;
  if(Math.abs(p.splits.reduce((sum,x)=>sum+x.ms,0)-s.ms)>1)return null;
  return p;
 }
 let active=null;
 const get=id=>document.getElementById(id);
 function allowed(){return opts.phaseEnabled&&opts.inputMode==='touch'&&event==='333'&&!window.T?.playing()&&!bleActive}
 function setup(){
  get('phaseEnabled').onchange=()=>{opts.phaseEnabled=get('phaseEnabled').checked;save();sync()};
  get('phaseMethod').onchange=()=>{opts.phaseMethod=get('phaseMethod').value;save();sync()};
  get('phaseCount').onchange=()=>{opts.phaseCount=count(get('phaseCount').value);save();sync()};
  get('phaseBeep').onchange=()=>{opts.phaseBeep=get('phaseBeep').checked;save()};
  sync();
 }
 function sync(){
  const p=plan(opts);
  get('phaseEnabled').checked=!!opts.phaseEnabled;
  get('phaseMethod').value=p.method;
  get('phaseCount').value=count(opts.phaseCount);
  get('phaseBeep').checked=!!opts.phaseBeep;
  get('phaseConfig').hidden=!opts.phaseEnabled;
  get('phaseCustom').hidden=p.method!=='custom';
  get('phasePreview').hidden=p.method==='custom';
  get('phasePreview').textContent=p.method==='custom'?'':p.names.join(' · ');
  const box=get('phaseNames');box.replaceChildren();
  if(p.method==='custom')for(let i=0;i<p.names.length;i++){
   const input=document.createElement('input');input.type='text';input.maxLength=32;
   input.placeholder='Etap '+(i+1);input.setAttribute('aria-label','Etap '+(i+1));
   input.value=Array.isArray(opts.phaseNames)?String(opts.phaseNames[i]??'').slice(0,32):'';
   input.addEventListener('input',()=>{
    if(!Array.isArray(opts.phaseNames))opts.phaseNames=[];
    opts.phaseNames[i]=input.value;save();
   });
   box.append(input);
  }
 }
 function restore(o){if(typeof o.phaseEnabled==='boolean')opts.phaseEnabled=o.phaseEnabled;if(typeof o.phaseBeep==='boolean')opts.phaseBeep=o.phaseBeep;if(Object.hasOwn(methods,o.phaseMethod))opts.phaseMethod=o.phaseMethod;if(o.phaseCount!=null)opts.phaseCount=count(o.phaseCount);if(Array.isArray(o.phaseNames))opts.phaseNames=o.phaseNames.slice(0,8).map(x=>String(x??'').slice(0,32))}
 function renderActive(){
  const box=get('phaseLive');if(!box)return;
  box.hidden=!active;if(!active){box.replaceChildren();return}
  const i=active.splits.length,n=active.names.length;
  box.innerHTML='<span class="phase-number">'+(i+1)+' / '+n+'</span><strong class="phase-current">'+esc(active.names[i])+'</strong><span class="phase-action">'+(i===n-1?'Dotknij / spacja: zakończ':'Dotknij / spacja: kolejny etap')+'</span><div class="phase-progress" aria-hidden="true">'+active.names.map((_,j)=>'<i class="'+(j<i?'complete':j===i?'current':'')+'"></i>').join('')+'</div>';
  get('tapTimer').textContent=i===n-1?'Stop':'Następny etap';
  get('tapTimer').setAttribute('aria-label',i===n-1?'Zakończ pomiar':'Zapisz etap');
  hint('');
 }
 function begin(){
  active=null;
  if(allowed()){const p=plan(opts,document.documentElement.lang==='en');active=create(p.method,p.names)}
  renderActive();
 }
 function press(elapsed){
  if(!active)return null;
  const result=active.record(elapsed);
  if(!result)return null;
  if(opts.phaseBeep)beep(result.done?920:740,true);
  if(!result.done)renderActive();
  return result;
 }
 function cancel(){active=null;renderActive();const b=get('tapTimer');if(b&&opts.inputMode==='touch')b.setAttribute('aria-label','Uruchom lub zatrzymaj pomiar')}
 function rows(splits,total){
  return '<div class="phase-chart">'+splits.map(x=>{const pct=total>0?Math.round(x.ms/total*100):0;return '<div class="phase-row"><span class="phase-label">'+esc(x.name)+'</span><strong>'+fmt(x.ms)+' s</strong><small>'+pct+'%</small><div class="phase-track"><i style="width:'+Math.min(100,pct)+'%"></i></div></div>'}).join('')+'</div>';
 }
 function detail(s){
  const p=valid(s),box=get('manualPhaseDetail');if(!box)return;
  box.hidden=!p;if(!p)return;
  box.innerHTML='<h3>Ręczny pomiar etapów</h3><div class="phase-method">'+esc(methods[p.method])+'</div>'+rows(p.splits,s.ms)+(s.plusTwo||s.dnf?'<p class="small muted">Etapy pokazują czas bez kary.</p>':'');
 }
 function summary(solves){
  const box=get('manualPhaseSummary');if(!box)return;
  const groups=new Map();
  for(const s of solves){if(s.dnf)continue;const p=valid(s);if(!p)continue;
   const key=JSON.stringify([p.method,p.splits.map(x=>x.name)]);
   let g=groups.get(key);if(!g){g={method:p.method,n:0,total:0,splits:p.splits.map(x=>({name:x.name,ms:0}))};groups.set(key,g)}
   g.n++;g.total+=s.ms;p.splits.forEach((v,i)=>g.splits[i].ms+=v.ms);
  }
  if(!groups.size){box.innerHTML='<p class="empty">Brak pomiarów etapów w wybranym okresie.</p>';return}
  box.innerHTML=[...groups.values()].map(g=>'<div class="phase-group"><div class="phase-group-head"><strong>'+esc(methods[g.method])+'</strong><span class="muted small">'+g.n+' ×</span></div>'+rows(g.splits.map(x=>({...x,ms:x.ms/g.n})),g.total/g.n)+'</div>').join('');
 }
 return {presets,plan,create,valid,setup,sync,restore,begin,press,cancel,detail,summary,active:()=>!!active};
})();
globalThis.PhaseSplits=PhaseSplits;
