(()=>{
 const toggle=document.getElementById('twistMenuToggle'),menu=document.getElementById('twistMenu');
 if(!toggle||!menu)return;
 function setMenu(open){toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Zamknij menu':'Otwórz menu');menu.classList.toggle('open',open);menu.inert=!open;menu.style.setProperty('visibility',open?'visible':'hidden','important');menu.style.setProperty('opacity',open?'1':'0','important');menu.style.setProperty('pointer-events',open?'auto':'none','important')}
 toggle.addEventListener('click',()=>setMenu(toggle.getAttribute('aria-expanded')!=='true'));
 menu.addEventListener('click',e=>{if(e.target.closest('[data-view]'))setMenu(false)});
 document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!toggle.contains(e.target))setMenu(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){setMenu(false);toggle.focus()}});
 const steps=[['Witaj w Twist!','Twój timer do speedcubingu. Logo w lewym górnym rogu otwiera wszystkie zakładki.'],['Timer','Przytrzymaj spację lub ekran, a następnie puść, aby rozpocząć pomiar. Tryb pomiaru zmienisz w ustawieniach.'],['Historia i analiza','Przeglądaj wyniki, rekordy i średnie oraz organizuj sesje.'],['Battle','Graj online w trybie podstawowym lub rankingowym. Konto jest potrzebne tylko do funkcji online.'],['Bluetooth i ustawienia','Połącz kompatybilną kostkę lub timer Bluetooth i dostosuj wygląd aplikacji.']];
 const dialog=document.createElement('dialog');dialog.className='welcomeTwist';dialog.setAttribute('aria-labelledby','welcomeTitle');dialog.innerHTML='<small id="welcomeProgress" class="muted"></small><h2 id="welcomeTitle"></h2><p id="welcomeText"></p><div class="row2"><button class="btn" id="welcomeSkip">Pomiń</button><button class="btn" id="welcomeBack">Wstecz</button><button class="btn primary" id="welcomeNext">Dalej</button></div>';document.body.append(dialog);
 let i=0;const get=id=>document.getElementById(id);
 function paint(){get('welcomeProgress').textContent=(i+1)+' / '+steps.length;get('welcomeTitle').textContent=steps[i][0];get('welcomeText').textContent=steps[i][1];get('welcomeBack').disabled=i===0;get('welcomeNext').textContent=i===steps.length-1?'Zaczynamy':'Dalej'}
 function finish(){try{localStorage.setItem('twist-welcome-v1','1')}catch{}if(dialog.open)dialog.close()}
 get('welcomeSkip').onclick=finish;get('welcomeBack').onclick=()=>{if(i>0)i--;paint()};get('welcomeNext').onclick=()=>{if(i===steps.length-1)finish();else{i++;paint()}};dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});
 function start(){i=0;paint();if(!dialog.open)dialog.showModal()}
 const replay=document.createElement('button');replay.className='btn';replay.textContent='Pokaż tutorial';replay.onclick=start;document.getElementById('settingsView')?.append(replay);
 let seen=false;try{seen=!!localStorage.getItem('twist-welcome-v1')}catch{}if(!seen)start();
})();