import {VERSION,COUNTDOWN,CAPITAL,SHOP,BATTLE,MIN_CAPITAL,QUICK_AIM_DEFAULTS,BODY_HEIGHT,hitDamage,capitalBreakdown,ITEMS,BY_ID,THROWS,SHIELDS,SPECIALS,FALLBACK,PRACTICE,QUICK_COTTON,PHYSICS_RATE,newMatch,action,tick,view,hasAmmo,ammoCount,trajectory,aimEnvelope} from './engine.js';
import {avatarNames,avatarArt} from './avatars.js';
import {OnlineLink,LocalLink} from './net.js';

const app=document.querySelector('#app'),$=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const numberFormat=new Intl.NumberFormat('de-DE');
const fmt=n=>numberFormat.format(n);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const clock=t=>{let v=Math.max(0,Math.ceil(t));return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0')};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
let profile=read('ctd-profile',{name:'Spieler',avatar:0}),sound=read('ctd-sound',true),haptics=read('ctd-haptics',true);
if(!Number.isInteger(profile.avatar)||profile.avatar<0||profile.avatar>=avatarNames.length)profile.avatar=0;
let state=null,current=null,role=null,seat=0,net=null,phaseKey='',mode='',room='',guestToken=null,token='',connected=false,lastMessage=0,lastSent=0,lastPing=0,viewAt=0,angle=45,power=70,selected='practice',filter='throw',lastGrid='',optimistic=new Set(),lastEvent=0,frameId=0,tickAt=0,acc=0,wake=null,toastTimer,connectionNotice='',audioCtx=null,localStage='',lobbyStatus='',lobbyTab='online';
let scene=null,installPrompt=null,gameChoice=read('ctd-ruleset','classic')==='quick'?'quick':'classic',roomRuleset='classic';
const version='V'+VERSION;
function tell(msg){const el=$('toast');el.textContent=msg;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3200)}
function beep(kind='tap'){if(!sound)return;try{audioCtx||=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume().catch(()=>{});const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime;let [f,end,d]=kind==='hit'?[180,55,.18]:kind==='throw'?[420,170,.11]:kind==='bad'?[130,95,.1]:kind==='phase'?[440,740,.2]:[640,540,.045];o.type=kind==='hit'?'triangle':'sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);g.gain.setValueAtTime(.052,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(t+d)}catch{}}
// Android/andere Browser mit Vibration API: positive und negative Zahlen taktil unterscheiden.
function buzz(pattern=25){if(!haptics||typeof navigator.vibrate!=='function')return;try{navigator.vibrate(pattern)}catch{}}
function button(id,txt,cls=''){return '<button id="'+id+'" class="'+cls+'">'+txt+'</button>'}
function on(id,fn){const e=$(id);if(e)e.onclick=fn}
function header(title=''){return '<header class="page-head"><div class="brand">Crazy Throw Duell</div><div class="version">'+(title?esc(title)+' · ':'')+version+'</div></header>'}
function saveProfile(){const el=$('name');if(el)profile.name=el.value.trim().slice(0,20)||'Spieler';store('ctd-profile',profile)}
function newToken(){return Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-')}
function closeNet(){try{net?.close()}catch{}net=null;connected=false;guestToken=null}
function reset(){closeNet();state=null;current=null;role=null;mode='';phaseKey='';seat=0;scene=null;connectionNotice='';lastEvent=0;lastGrid='';optimistic.clear();releaseWake()}
function modeSelector(){return '<div class="game-mode-selector" role="group" aria-label="Spielmodus">'+button('chooseClassic','Klassisch',gameChoice==='classic'?'active':'')+button('chooseQuick','⚡ Schnellduell',gameChoice==='quick'?'active':'')+'</div><small class="game-mode-note" id="gameModeNote">'+(gameChoice==='quick'?'Nur Wattebäusche · 100 LP · kein Shop':'Zahlenspiel · Einkauf · Duell')+'</small>'}
function bindModeSelector(){
 for(const [id,value] of [['chooseClassic','classic'],['chooseQuick','quick']])on(id,()=>{gameChoice=value;store('ctd-ruleset',value);$('chooseClassic').classList.toggle('active',value==='classic');$('chooseQuick').classList.toggle('active',value==='quick');$('gameModeNote').textContent=value==='quick'?'Nur Wattebäusche · 100 LP · kein Shop':'Zahlenspiel · Einkauf · Duell';beep()});
}
function lockModeSelector(){for(const id of ['chooseClassic','chooseQuick']){const el=$(id);if(el)el.disabled=true}}
function home(){$('disconnectOverlay')?.remove();$('leaveOverlay')?.remove();reset();app.innerHTML='<section class="page">'+header()+
 '<div class="home-hero"><div><h1>Crazy Throw<span>Duell</span></h1><p>100 LP · Klassisches Duell oder Schnellduell</p></div><div class="hero-art">'+avatarArt(0,100)+'<b>⚡</b>'+avatarArt(8,100)+'</div></div>'+
 '<div class="home-grid"><section class="panel"><div class="row space"><h2>Deine Figur</h2><small>Number Rush</small></div><input id="name" maxlength="20" placeholder="Spielername" value="'+esc(profile.name)+'" aria-label="Spielername"><div class="avatars" id="avatars"></div></section>'+
 '<section class="panel"><h2>Duell starten</h2>'+modeSelector()+'<button class="primary mode-btn" id="multi"><span class="mode-icon">📱</span><span>2 Handys<small>WLAN, Hotspot oder online</small></span></button><button class="mode-btn" id="bot"><span class="mode-icon">🤖</span><span>Training gegen Bot<small>Alle Spielphasen alleine testen</small></span></button><button class="mode-btn" id="help"><span class="mode-icon">?</span><span>Spielregeln<small>So funktioniert Crazy Throw</small></span></button></section></div>'+
 '<footer class="footer"><button class="small ghost" id="sound">'+(sound?'🔊 Ton an':'🔇 Ton aus')+'</button><button class="small ghost" id="haptics" aria-pressed="'+haptics+'">'+(haptics?'📳 Vibration an':'📴 Vibration aus')+'</button><button class="small ghost" id="install">App installieren</button><span>Eigenständiges Number-Rush-Spiel</span></footer></section>';
 drawAvatars();bindModeSelector();$('name').onchange=saveProfile;on('multi',()=>{saveProfile();beep();lobby()});on('bot',()=>{saveProfile();beep();startBot()});on('help',()=>{saveProfile();help()});on('sound',()=>{sound=!sound;store('ctd-sound',sound);$('sound').textContent=sound?'🔊 Ton an':'🔇 Ton aus';beep()});on('haptics',()=>{haptics=!haptics;store('ctd-haptics',haptics);$('haptics').textContent=haptics?'📳 Vibration an':'📴 Vibration aus';$('haptics').setAttribute('aria-pressed',String(haptics));if(haptics){if(typeof navigator.vibrate==='function')buzz(45);else tell('Dieser Browser unterstützt keine Vibration.')}});on('install',install);
}
function drawAvatars(){const el=$('avatars');if(!el)return;el.innerHTML=avatarNames.map((n,i)=>'<button class="avatar '+(profile.avatar===i?'active':'')+'" data-ava="'+i+'" title="'+esc(n)+'" aria-label="'+esc(n)+'" aria-pressed="'+(profile.avatar===i)+'">'+avatarArt(i,50)+'<small>'+esc(n)+'</small></button>').join('');
 el.querySelectorAll('button').forEach(b=>b.onclick=()=>{saveProfile();profile.avatar=Number(b.dataset.ava);store('ctd-profile',profile);drawAvatars();beep()});
}
function help(){app.innerHTML='<section class="page narrow">'+header('Spielregeln')+'<div class="panel"><h2>So gewinnst du</h2><p>Beide starten mit 100 LP. Wer zuerst auf 0 fällt, verliert. Beide spielen gleichzeitig.</p><h3>Schnellduell</h3><p>Ohne Zahlenspiel, Shop oder Verteidigung: unbegrenzt Wattebäusche mit 1–5 LP Schaden und 1 Sekunde Nachladezeit. Wer zuerst auf 0 LP fällt, verliert. Kein Zeitlimit. Der Wind wechselt alle 8–12 Sekunden. Nach jedem Wurf springen Winkel und Stärke auf 45° und 55 % zurück.</p><h3>Klassisch · 1 · Kapitaljagd (30 s)</h3><p>Nach einem 3-2-1-Countdown positive Zahlen antippen und negative vermeiden. Alle drei Sekunden erscheinen neue Zahlen. Jeder erspielte Punkt ist direkt ein Einkaufspunkt. Liegt dein Ergebnis unter '+MIN_CAPITAL+' P, wird es durch einen angezeigten Mindestbudget-Bonus aufgestockt. Dein Restguthaben bleibt erhalten.</p><h3>2 · Geheimer Shop (ohne Zeitlimit)</h3><p>Angriffe, Schilde und Spezialgegenstände kaufen. Nicht ausgegebene Punkte und unbenutzte Gegenstände bleiben erhalten. Nehmt euch beim Einkaufen so viel Zeit wie nötig. Sind beide bereit, beginnt der Kampf.</p><h3>3 · Kampf (2 min)</h3><p>Winkel und Wurfstärke einstellen, Gegenstand wählen und werfen. Der Schaden hängt von Treffergenauigkeit und Stärke ab: Der kleine Zielkreis markiert die Treffer-Mitte. Mittig und ab 85 % Stärke ist der Maximalschaden möglich. Streiftreffer verursachen weniger Schaden. Das gilt auch für Schilde. Der grobe Zielkorridor zeigt die mögliche Flugkurve und den Landebereich ohne Hindernisse; die kaufbare Zielhilfe zeigt eine genaue Kurve. Der Wind ist in Blickrichtung angegeben. Fliegt ein Gegenstand zu hoch, kann er den Schild überwinden. Schilde bleiben bis zur Zerstörung aktiv.</p><p>Der kostenlose Test-Wattebausch ist immer auswählbar: unbegrenzt, ohne Schaden und ohne Nachladezeit. Ist dein Wurfinventar leer, erhältst du alle 8 Sekunden einen Notfall-Wattebausch (bis 2 LP). Nach 2 Minuten endet die Wurfphase; fliegende Geschosse und Folgeschäden werden noch ausgewertet.</p><p>Danach geht es wieder zur Kapitaljagd. Lebenspunkte werden nicht aufgefüllt. Der Abstand und Wind ändern sich je Kampfphase.</p>'+button('back','Zurück','primary')+'</div></section>';on('back',home)}
async function install(){if(installPrompt){await installPrompt.prompt();installPrompt=null}else tell('Android: Browser-Menü → App installieren. iPhone: Safari → Teilen → Zum Home-Bildschirm. Auf GitHub Pages öffnen.')}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
function lobby(tab=lobbyTab){closeNet();role=null;mode='';lobbyTab=tab;localStage='';lobbyStatus='';app.innerHTML='<section class="page narrow">'+header('Multiplayer')+'<div class="page-head"><h2>2 Handys koppeln</h2>'+button('back','Zurück','small ghost')+'</div><div class="lobby-mode">'+modeSelector()+'<small>Der Raumersteller legt den Spielmodus fest.</small></div><div class="tabs">'+button('onlineTab','Raumcode',tab==='online'?'active':'')+button('localTab','Lokal / Hotspot',tab==='local'?'active':'')+'</div><section class="panel" id="lobbyBody">'+(tab==='online'?'<h3>Mit Raumcode</h3><p>Öffnet dieselbe App-Version auf beiden Geräten. Der Verbindungsaufbau benötigt Internet; im gleichen WLAN oder Hotspot ist eine direkte WebRTC-Verbindung besonders wahrscheinlich.</p>'+button('host','Raum erstellen','primary')+'<div class="row"><input id="roomInput" inputmode="numeric" maxlength="6" placeholder="6-stelliger Raumcode" aria-label="Raumcode">'+button('join','Beitreten','accent')+'</div>':'<h3>Ohne Signalisierungsserver</h3><p>Beide Handys müssen im selben WLAN oder Hotspot sein. Tauscht die langen Kopplungscodes per Kopieren/Teilen aus. Funktioniert nur, wenn der Browser und das WLAN direkte WebRTC-Verbindungen zulassen.</p>'+button('localHost','Handy 1 · Einladung erstellen','primary')+button('localGuest','Handy 2 · Einladung eingeben','accent'))+'<div id="netStatus" class="status">Bereit</div></section><p>Bluetooth-Direktkopplung ist in dieser PWA nicht zuverlässig plattformübergreifend möglich.</p></section>';
 bindModeSelector();on('back',home);on('onlineTab',()=>lobby('online'));on('localTab',()=>lobby('local'));on('host',()=>onlineStart(true));on('join',()=>onlineStart(false));on('localHost',()=>localStart(true));on('localGuest',()=>localStart(false));
}
function status(msg){lobbyStatus=msg;const el=$('netStatus');if(el)el.textContent=msg}
function callbacks(){return {status,open:networkOpen,data:networkData,close:networkClose}}
function setRole(host,kind){roomRuleset=gameChoice;lockModeSelector();role=host?'host':'guest';seat=host?0:1;mode=kind;token=newToken();connected=false;guestToken=null;current=null;state=null;phaseKey='';lastEvent=0;lastMessage=Date.now();lastPing=0;lastSent=0;selected='practice'}
async function onlineStart(host){
 const input=$('roomInput');room=host?String(Math.floor(100000+Math.random()*900000)):input.value.trim();
 if(!/^\d{6}$/.test(room)){tell('Bitte sechs Ziffern eingeben.');return}
 closeNet();setRole(host,'online');const id=room;
 $('lobbyBody').innerHTML='<h3>'+(host?'Dein Raumcode · '+(roomRuleset==='quick'?'Schnellduell':'Klassisch'):'Raum '+id)+'</h3>'+(host?'<div class="room-code">'+id+'</div>'+button('copyRoom','Code kopieren','small'):'')+'<div class="spinner"></div><div class="status" id="netStatus">Verbindungsdienst wird geladen …</div>'+button('cancelConnect','Abbrechen','ghost');
 on('copyRoom',()=>copyText(id));on('cancelConnect',()=>lobby('online'));
 try{const n=new OnlineLink(callbacks());net=n;await n.open(host,id)}catch(e){if(role&&mode==='online')status(e.message)}
}
function localPanel(html){$('lobbyBody').innerHTML=html+'<div class="status" id="netStatus">'+esc(lobbyStatus||'Bereit')+'</div>'+button('cancelConnect','Abbrechen','ghost');on('cancelConnect',()=>lobby('local'))}
function codeBox(code){return '<textarea id="outCode" readonly aria-label="Kopplungscode">'+esc(code)+'</textarea><div class="row">'+button('copyCode','Code kopieren','small')+button('shareCode','Teilen','small')+'</div>'}
function codeButtons(code){on('copyCode',()=>copyText(code));on('shareCode',async()=>{if(navigator.share){try{await navigator.share({text:code,title:'Crazy Throw Kopplung'})}catch{}}else copyText(code)})}
async function copyText(s){try{await navigator.clipboard.writeText(s);tell('Kopiert')}catch{const t=document.createElement('textarea');t.value=s;document.body.append(t);t.select();try{document.execCommand('copy');tell('Kopiert')}catch{tell('Bitte Text manuell auswählen und kopieren.')}t.remove()}}
async function localStart(host){
 closeNet();setRole(host,'local');lobbyStatus='Bereit';localStage=host?'offer':'join';try{net=new LocalLink(callbacks())}catch(e){status(e.message);return}
 const n=net;
 if(host){localPanel('<h3>1 · Einladung wird erstellt · '+(roomRuleset==='quick'?'Schnellduell':'Klassisch')+'</h3><div class="spinner"></div>');try{
   const code=await n.offer();if(net!==n)return;
   localPanel('<h3>1 · Einladung an Handy 2 senden</h3>'+codeBox(code)+'<h3>2 · Antwort von Handy 2 einfügen</h3><textarea id="inCode" placeholder="Antwortcode"></textarea>'+button('acceptLocal','Verbinden','primary'));codeButtons(code);
   on('acceptLocal',async()=>{try{const answer=$('inCode').value;await n.accept(answer);status('Verbindung wird aufgebaut …')}catch(e){status(e.message)}});
  }catch(e){if(net===n)status(e.message)}
 }else{localPanel('<h3>1 · Einladung von Handy 1 einfügen</h3><textarea id="inCode" placeholder="Einladungscode"></textarea>'+button('makeAnswer','Antwort erstellen','primary'));
  on('makeAnswer',async()=>{try{const code=$('inCode').value;status('Antwort wird erstellt …');const answer=await n.answer(code);if(net!==n)return;localPanel('<h3>2 · Antwort an Handy 1 senden</h3>'+codeBox(answer)+'<p>Handy 1 fügt diesen Antwortcode ein. Danach startet das Duell automatisch.</p>');codeButtons(answer)}catch(e){status(e.message)}});
 }
}
function networkOpen(){if(!role||!net)return;lastMessage=Date.now();status('Verbunden · Spiel wird vorbereitet …');net.send({type:'hello',version:VERSION,profile,token});if(!state&&!current)connected=true;}
function networkClose(){if(!role||!net)return;connected=false;status('Verbindung unterbrochen. '+(mode==='online'?'Wiederverbindung läuft …':'Bitte WLAN/Hotspot prüfen.'));if(state)state.paused=true;connectionNotice='Verbindung unterbrochen';if(current&&current.phase!=='ended')showDisconnect()}
function networkData(m){
 if(!m||typeof m!=='object'||!role||!net)return;
 lastMessage=Date.now();
 if(m.type==='hello'){
  if(m.version!==VERSION){status('Unterschiedliche App-Versionen. Bitte neue Version auf beiden Geräten öffnen.');net.send({type:'error',message:'Unterschiedliche App-Versionen'});return}
  if(role==='guest'&&!connected){net.send({type:'hello',version:VERSION,profile,token});}
  if(role==='host'){
   if(guestToken&&guestToken!==m.token){net.send({type:'error',message:'Dieser Raum ist bereits belegt.'});return}
   if(!m.profile||typeof m.token!=='string')return;
   guestToken=m.token;connected=true;connectionNotice='';hideDisconnect();
   if(!state){state=newMatch([profile,m.profile],{ruleset:roomRuleset});beginMatch()}
   else state.paused=false;
   sendState(true);
  }
  return;
 }
 if(m.type==='error'){status(String(m.message||'Verbindungsfehler'));tell(String(m.message||'Verbindungsfehler'));return}
 if(m.type==='ping'){net.send({type:'pong'});return}
 if(m.type==='pong'){
  if(!connected)networkOpen();return
 }
 if(role==='host'&&state&&guestToken){
  if(m.type==='action'&&m.token===guestToken&&connected){action(state,1,m.action);sendState(true);return}
  if(m.type==='leave'&&m.token===guestToken){endByLeave();return}
 }
 if(role==='guest'&&m.type==='state'&&m.state&&Array.isArray(m.state.players)){
  connected=true;connectionNotice='';hideDisconnect();if(m.state.phase!=='ended')requestWake();setView(m.state);return;
 }
 if(m.type==='endedByLeave'){tell('Mitspieler hat das Duell verlassen.');home()}
}
function sendState(force=false){if(role==='host'&&state&&connected&&guestToken&&(force||Date.now()-lastSent>80)){lastSent=Date.now();net?.send({type:'state',state:view(state,1)})}}
function startBot(){reset();role='bot';mode='bot';seat=0;state=newMatch([profile,{name:'Chaos-Bot',avatar:(profile.avatar+8)%15}],{bot:true,ruleset:gameChoice});connected=true;beginMatch()}
function beginMatch(){lastEvent=0;phaseKey='';angle=45;power=70;selected=state.ruleset==='quick'?QUICK_COTTON.id:'practice';requestWake();setView(view(state,seat));beep('phase')}
function endByLeave(){tell('Mitspieler hat das Duell verlassen.');home()}
function leavePrompt(){
 if($('leaveOverlay'))return;
 const o=document.createElement('div');o.id='leaveOverlay';o.className='overlay';o.innerHTML='<div class="panel"><h2>Duell verlassen?</h2><p>Das laufende Spiel endet. Dein Fortschritt aus diesem Duell geht verloren.</p><div class="row">'+button('keepPlaying','Weiterspielen','primary grow')+button('leaveNow','Verlassen','ghost')+'</div></div>';document.body.append(o);on('keepPlaying',()=>o.remove());on('leaveNow',()=>{net?.send({type:role==='host'?'endedByLeave':'leave',token});o.remove();$('disconnectOverlay')?.remove();home()});
}
function showDisconnect(){
 if($('disconnectOverlay'))return;const o=document.createElement('div');o.id='disconnectOverlay';o.className='overlay';o.innerHTML='<div class="panel center"><div class="spinner"></div><h2>Verbindung unterbrochen</h2><p>Das Duell ist pausiert. '+(mode==='online'?'Die Verbindung wird automatisch erneut versucht, solange der Raum offen ist.':'Prüft WLAN bzw. Hotspot. Wenn die lokale Verbindung endgültig geschlossen ist, müsst ihr neu koppeln.')+'</p>'+button('leaveDisconnected','Duell verlassen','ghost')+'</div>';document.body.append(o);on('leaveDisconnected',leavePrompt)
}
function hideDisconnect(){$('disconnectOverlay')?.remove()}
async function requestWake(){try{if(wake||!('wakeLock'in navigator)||document.visibilityState!=='visible')return;wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>wake=null)}catch{}}
function releaseWake(){try{wake?.release()}catch{}wake=null}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&current&&current.phase!=='ended')requestWake()})
window.addEventListener('beforeunload',e=>{if(current&&current.phase!=='ended'){e.preventDefault();e.returnValue=''}});
function dispatch(a){
 if(!current||current.paused||!connected)return false;
 a={...a,phaseId:current.phaseId};
 if(role==='guest')return net?.send({type:'action',token,action:a})||false;
 const ok=action(state,seat,a);if(ok){setView(view(state,seat));sendState(true)}return ok;
}
function setView(s){
 if(!s)return;current=s;viewAt=performance.now();const key=s.phase+':'+s.phaseId;
 if(phaseKey!==key){
  phaseKey=key;lastGrid='';optimistic.clear();scene=null;
  if(s.phase!=='countdown')beep('phase');
  if(s.phase==='briefing')renderBriefing();
  else if(s.phase==='countdown')renderCountdown();
  else if(s.phase==='capital')renderCapital();
  else if(s.phase==='shop'){filter='throw';renderShop()}
  else if(s.phase==='battle')renderFight();
  else if(s.phase==='ended')renderEnd();
 }
 if(s.phase==='briefing')updateBriefing();
 else if(s.phase==='countdown')updateCountdown();
 else if(s.phase==='capital')updateCapital();
 else if(s.phase==='shop')updateShop();
 else if(s.phase==='battle')updateFight();
 if(s.paused&&!connected&&s.phase!=='ended')showDisconnect();
}
function renderBriefing(){
 const me=current.players[seat],other=current.players[1-seat],quick=current.ruleset==='quick';
 app.innerHTML='<section class="phase-page briefing-page"><header class="phase-head"><div class="grow"><div class="brand">Crazy Throw Duell</div><h2>'+(quick?'⚡ Schnellduell':'So funktioniert euer Duell')+'</h2></div>'+button('leave','✕','small ghost')+'</header>'+
 '<div class="brief-match"><div class="brief-player">'+avatarArt(me.avatar,50)+'<div><b>'+esc(me.name)+'</b><small id="briefMe">Noch nicht bereit</small></div></div><strong>100 LP · DUELL · 100 LP</strong><div class="brief-player enemy">'+avatarArt(other.avatar,50)+'<div><b>'+esc(other.name)+'</b><small id="briefOther">Noch nicht bereit</small></div></div></div>'+
 (quick?'<div class="brief-rules"><article class="brief-card"><span class="brief-icon">⚪</span><h3>Unbegrenzt werfen</h3><p>Jeder Wattebausch verursacht je nach Treffer und Stärke 1–5 LP Schaden. Nach 1 Sekunde kannst du erneut werfen.</p></article><article class="brief-card"><span class="brief-icon">🎯</span><h3>Zielen</h3><p>Wind wechselt alle 8–12 s. Regler springen nach jedem Wurf zurück. Volltreffer mit hoher Stärke bringen bis zu 5 LP.</p></article><article class="brief-card"><span class="brief-icon">🏆</span><h3>Mindestens 20 Treffer</h3><p>100 LP pro Spieler. Kein Shop, keine Schilde und kein Zeitlimit.</p></article></div>':'<div class="brief-rules"><article class="brief-card"><span class="brief-icon">🔢</span><h3>Zahlen sammeln</h3><p>30 Sekunden lang positive Zahlen antippen. 1 Punkt = 1 P im Shop. Negative Zahlen ziehen Punkte ab.</p></article><article class="brief-card"><span class="brief-icon">🛒</span><h3>Gegenstände kaufen</h3><p>Rüste dich ohne Zeitlimit aus. Beide bestätigen, bevor es losgeht.</p></article><article class="brief-card"><span class="brief-icon">🎯</span><h3>Werfen & schützen</h3><p>Winkel und Stärke einstellen. Mittige, kräftige Treffer bringen mehr Schaden. Teste die Flugrichtung mit dem kostenlosen Wattebausch. Nach 2 Minuten gibt es Nachschub.</p></article></div>')+
 '<div class="brief-footer"><p id="briefHint">Wer zuerst 0 LP hat, verliert.</p>'+button('briefReady','Bereit · Spiel starten','primary')+'</div></section>';
 on('leave',leavePrompt);on('briefReady',()=>{if(dispatch({type:'ready'})){beep();buzz(25)}});
}
function updateBriefing(){
 const me=current.players[seat],other=current.players[1-seat];
 $('briefMe').textContent=me.ready?'✓ Bereit':'Du · noch nicht bereit';
 $('briefOther').textContent=other.ready?'✓ Bereit':'Noch nicht bereit';
 $('briefMe').classList.toggle('is-ready',me.ready);$('briefOther').classList.toggle('is-ready',other.ready);
 $('briefReady').disabled=me.ready;$('briefReady').textContent=me.ready?'✓ Bereit':'Bereit · Spiel starten';
 $('briefHint').textContent=me.ready?'Warte auf den Mitspieler …':other.ready?'Mitspieler ist bereit.':'Wer zuerst 0 LP hat, verliert.';
}
function renderCountdown(){
 const quick=current.ruleset==='quick';
 app.innerHTML='<section class="phase-page countdown-page"><header class="phase-head"><div class="brand">Crazy Throw Duell</div>'+button('leave','✕','small ghost')+'</header><div class="count-stage"><div class="count-round">Runde '+(current.round+1)+' · '+(quick?'Schnellduell':'Kapitaljagd')+'</div><h2>Mach dich bereit!</h2><div class="count-ring" id="countRing"><div class="count-number" id="countNumber" aria-live="polite">3</div></div><p>'+(quick?'Unbegrenzt Wattebäusche · 5 LP pro Treffer':'Sammle Einkaufspunkte: Jede positive Zahl zählt direkt, negative zieht Punkte ab.')+'</p></div></section>';
 on('leave',leavePrompt);$('countNumber').dataset.value='';
}
function updateCountdown(){
 const n=Math.max(1,Math.min(COUNTDOWN,Math.ceil(current.left-1e-6))),el=$('countNumber');
 $('countRing').style.setProperty('--progress',((current.left/COUNTDOWN)*100)+'%');
 if(el.dataset.value!==String(n)){el.dataset.value=String(n);el.textContent=n;el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');beep('tap');buzz(24)}
}
function phaseHead(title,sub,shop=false){return '<header class="phase-head"><div class="grow"><div class="row"><span class="brand">Crazy Throw</span><span class="version">· Runde '+(current.round+1)+'</span></div><h2>'+title+'</h2><p>'+sub+'</p></div><div class="phase-pills"><div class="phase-pill"><small>'+(shop?'Bereit':'Zeit')+'</small><strong id="phaseTime">--</strong></div><div class="phase-pill"><small id="scoreLabel">Punkte</small><strong id="phaseScore">0</strong></div></div>'+button('leave','✕','small ghost')+'</header>'}
function ledgerText(ledger){
 const parts=[fmt(ledger.prior)+' P Rest', (ledger.earned<0?'− ':'+ ')+fmt(Math.abs(ledger.earned))+' P erspielt'];
 if(ledger.bonus>0)parts.push('+ '+fmt(ledger.bonus)+' P Mindestbudget-Bonus');
 return parts.join(' ');
}
function renderCapital(){app.innerHTML='<section class="phase-page">'+phaseHead('Kapitaljagd','1 erspielter Punkt = 1 Einkaufspunkt · alle 3 Sekunden neue Zahlen.')+'<div class="progress-track"><i id="phaseProgress"></i></div><div class="capital-grid" id="numberGrid"></div><footer class="capital-wallet"><div class="wallet-total"><small>Shop-Guthaben bei Ende</small><strong id="capitalWallet">0 P</strong></div><div class="wallet-detail" id="capitalHint"></div></footer></section>';on('leave',leavePrompt)}
function updateCapital(){
 const s=current,p=s.players[seat];
 const ledger=capitalBreakdown(p.score,p.money);
 $('phaseTime').textContent=clock(s.left);$('phaseScore').textContent=fmt(p.score);$('scoreLabel').textContent='Erspielt (P)';$('phaseProgress').style.width=(s.left/CAPITAL*100)+'%';
 $('capitalWallet').textContent=fmt(ledger.total)+' P';$('capitalHint').textContent=ledgerText(ledger);
 const key=s.phaseId+':'+s.gridId;
 if(lastGrid!==key){
  lastGrid=key;optimistic.clear();$('numberGrid').innerHTML=s.grid.map((v,i)=>'<button class="number" data-n="'+i+'" aria-label="'+v+'">'+v+'</button>').join('');
  $('numberGrid').querySelectorAll('button').forEach(b=>b.onclick=()=>{
   const i=Number(b.dataset.n);if(optimistic.has(i)||b.disabled)return;optimistic.add(i);b.disabled=true;const positive=s.grid[i]>=0;beep(positive?'tap':'bad');buzz(positive?28:[36,30,36]);if(!dispatch({type:'tap',gridId:s.gridId,index:i})){optimistic.delete(i);b.disabled=false;}
  });
 }
 $('numberGrid').querySelectorAll('button').forEach((b,i)=>{if(p.clicked.includes(i)||optimistic.has(i))b.disabled=true});
}
function renderShop(){
 app.innerHTML='<section class="phase-page">'+phaseHead('Geheimer Shop','Ohne Zeitlimit · kaufe für die nächsten 2 Minuten.',true)+'<div class="shop-ledger" id="shopLedger"></div><div class="tabs" id="shopTabs">'+button('tabThrow','Wurfgegenstände','active')+button('tabShield','Verteidigung')+button('tabSpecial','Spezial')+'</div><div class="shop-list" id="shopList"></div><div class="shop-bottom"><small id="shopHint"></small>'+button('ready','Bereit für Kampf','primary')+'</div></section>';
 on('leave',leavePrompt);on('ready',()=>{beep();dispatch({type:'ready'})});on('tabThrow',()=>shopTab('throw'));on('tabShield',()=>shopTab('shield'));on('tabSpecial',()=>shopTab('special'));renderShopItems();
}
function shopTab(k){filter=k;['Throw','Shield','Special'].forEach(x=>$('tab'+x).classList.toggle('active',x.toLowerCase()===k));renderShopItems();updateShop()}
function renderShopItems(){
 const el=$('shopList');if(!el)return;el.innerHTML=ITEMS.filter(x=>x.kind===filter).map(i=>'<article class="shop-item" data-id="'+i.id+'"><div class="item-top"><span class="emoji">'+i.e+'</span><div class="item-title"><b>'+i.name+'</b><small>'+(i.damage?'bis '+i.damage+' LP · '+i.cd+' s':i.hp?i.hp+' Schild-HP':i.desc)+'</small></div></div><small>'+esc(i.desc)+'</small><div class="purchase"><strong>'+fmt(i.cost)+' P</strong><button class="minus" aria-label="'+i.name+' zurückgeben">−</button><b class="qty">0</b><button class="plus primary" aria-label="'+i.name+' kaufen">+</button></div></article>').join('');
 el.querySelectorAll('article').forEach(card=>{card.querySelector('.plus').onclick=()=>{dispatch({type:'buy',id:card.dataset.id});beep()};card.querySelector('.minus').onclick=()=>{dispatch({type:'sell',id:card.dataset.id});beep()}})
}
function updateShop(){
 const s=current,p=s.players[seat],other=s.players[1-seat];$('phaseTime').textContent=s.players.filter(q=>q.ready).length+'/2';$('phaseScore').textContent=fmt(p.money);$('scoreLabel').textContent='Guthaben (P)';
 const ledger=p.capitalLedger;if(ledger){$('shopLedger').textContent='Startguthaben: '+fmt(ledger.total)+' P = '+ledgerText(ledger);}
 const estimate=THROWS.reduce((t,i)=>t+(p.inv[i.id]||0)*(i.cd+3),0);
 $('shopHint').textContent=p.ready?'✓ Einkauf abgeschlossen · warte auf den Gegner':(other.ready?'✓ Gegner ist bereit · ':'')+ammoCount(p)+' Würfe · ca. '+Math.round(estimate/60*10)/10+' min mit Ziel- & Nachladezeit · Rest bleibt erhalten';
 $('ready').disabled=p.ready;$('ready').textContent=p.ready?'✓ Bereit':'Bereit für Kampf';
 $('shopList').querySelectorAll('article').forEach(c=>{let item=BY_ID[c.dataset.id];c.querySelector('.qty').textContent=(p.inv[item.id]||0)+'×';c.querySelector('.minus').disabled=p.ready||!p.purchased[item.id];c.querySelector('.plus').disabled=p.ready||p.money<item.cost||(p.inv[item.id]||0)>=99;});
}
function renderFight(){
 const p=current.players[seat],other=current.players[1-seat],quick=current.ruleset==='quick';
 if(quick){selected=QUICK_COTTON.id;angle=QUICK_AIM_DEFAULTS.angle;power=QUICK_AIM_DEFAULTS.power;}else if(selected!=='practice'&&selected!=='emergency'&&!p.inv[selected])selected='practice';
 app.innerHTML='<section class="game '+(quick?'quick-game':'')+'"><header class="game-top"><div class="player-hud"><div class="hud-line"><span class="hud-name" id="meName"></span><span class="hud-lp" id="meLP"></span></div><div class="bar"><i id="meBar"></i></div><div class="shieldline" id="meShield" '+(quick?'hidden':'')+'></div></div><div class="timerbox"><small id="roundLabel">Kampf</small><strong id="battleTime">02:00</strong></div><div class="player-hud enemy"><div class="hud-line"><span class="hud-name" id="enemyName"></span><span class="hud-lp" id="enemyLP"></span></div><div class="bar"><i id="enemyBar"></i></div><div class="shieldline" id="enemyShield" '+(quick?'hidden':'')+'></div></div></header>'+
 '<div class="arena" id="arena"><canvas id="canvas" aria-label="Wurfspiel-Arena"></canvas><div class="arena-badge" id="arenaInfo"></div><div class="aim-mode" id="aimMode">Zielkorridor</div><div class="figure" id="meFig">'+avatarArt(p.avatar,100)+'</div><div class="figure" id="enemyFig">'+avatarArt(other.avatar,100)+'</div><div id="targetCenter" class="target-center" aria-hidden="true"></div><div class="impact-note"><span id="eventText" hidden></span></div>'+
 '<section class="controls" id="fieldControls" aria-label="Steuerung im Spielfeld"><div class="control-panel aim-control"><label class="sl-label" for="angle">Winkel <b id="angleValue">'+angle+'°</b></label><input id="angle" aria-label="Wurfwinkel" type="range" min="15" max="75" step="1" value="'+angle+'"><label class="sl-label" for="power">Wurfstärke <b id="powerValue">'+power+' %</b></label><input id="power" aria-label="Wurfstärke" type="range" min="10" max="100" step="1" value="'+power+'"></div>'+
 (quick?'<div class="control-panel inventory-control quick-inventory"><div class="shelf-label"><span>Schnellduell</span><span id="ammoLabel">∞ Würfe</span></div><div class="itemshelf quick-shelf" id="attackShelf"></div><small>1–5 LP · 1 s · Regler-Reset</small><span id="aimLabel" hidden></span><div id="defShelf" hidden></div></div>':'<div class="control-panel inventory-control"><div class="shelf-label"><span>Wurfgegenstände</span><span id="ammoLabel"></span></div><div class="itemshelf" id="attackShelf"></div><div class="shelf-label"><span>Schutz & Spezial</span><span id="aimLabel"></span></div><div class="itemshelf" id="defShelf"></div></div>')+
 '<div class="control-panel throwbox"><button id="throw" class="accent"><span id="throwEmoji">🍅</span><b id="throwText">WERFEN!</b><small id="throwInfo">Bereit</small></button><div class="subrow"><span id="connectionMode">'+(mode==='bot'?'BOT':'LIVE')+'</span><button id="leave" class="ghost">Verlassen</button></div></div></section></div></section>';
 $('angle').oninput=e=>{angle=Number(e.target.value);$('angleValue').textContent=angle+'°'};$('power').oninput=e=>{power=Number(e.target.value);$('powerValue').textContent=power+' %'};
 on('throw',()=>{if(dispatch({type:'throw',id:selected,angle,power})){beep('throw');buzz(20)}});on('leave',leavePrompt);
 scene={canvas:$('canvas'),ctx:$('canvas').getContext('2d'),controls:$('fieldControls'),size:'',inventoryKey:'',eventId:0,lastQuickThrows:p.throws};updateFight();
}
function shieldLabel(p){return p.shield?BY_ID[p.shield.id].e+' '+p.shield.hp+'/'+BY_ID[p.shield.id].hp+' HP':'Kein Schild'}
function buildInventory(p){
 const quick=current.ruleset==='quick',known=THROWS.filter(i=>p.inv[i.id]>0);const attacks=quick?[QUICK_COTTON]:[PRACTICE,...known,...(!known.length?[FALLBACK]:[])];if(!attacks.some(i=>i.id===selected))selected=attacks[0].id;
 const defs=quick?[]:[...SHIELDS,...SPECIALS].filter(i=>p.inv[i.id]>0);
 const key=attacks.map(i=>i.id+':'+(p.inv[i.id]||0)).join('|')+';'+defs.map(i=>i.id+':'+p.inv[i.id]).join('|')+';'+(p.shield?.id||'')+':'+(p.shield?.hp||'')+':'+p.aim;
 if(scene.inventoryKey!==key){
  const a=$('attackShelf'),d=$('defShelf'),aScroll=a.scrollLeft,dScroll=d.scrollLeft;
  a.innerHTML=attacks.map(i=>'<button class="itemchip '+(i.id==='practice'?'practice-chip ':'')+(i.id===selected?'active':'')+'" data-item="'+i.id+'" aria-label="'+esc(i.name)+'" title="'+esc(i.name)+' · bis '+i.damage+' LP · '+i.cd+'s"><span class="emoji">'+i.e+'</span><b>'+(i.id==='practice'||i.id==='emergency'||i.id===QUICK_COTTON.id?'∞':p.inv[i.id]+'×')+'</b><small>'+(i.id==='practice'?'TEST':i.id==='emergency'?'NOTFALL':'max. '+i.damage+' LP')+'</small></button>').join('');
  d.innerHTML=defs.length?defs.map(i=>'<button class="itemchip special-chip" data-item="'+i.id+'" title="'+esc(i.name+' · '+i.desc)+'"><span class="emoji">'+i.e+'</span><b>'+p.inv[i.id]+'×</b></button>').join(''):'<small>Keine Gegenstände</small>';
  a.scrollLeft=aScroll;d.scrollLeft=dScroll;
  a.querySelectorAll('button').forEach(b=>b.onclick=()=>{selected=b.dataset.item;beep();updateFight()});
  d.querySelectorAll('button').forEach(b=>b.onclick=()=>{const it=BY_ID[b.dataset.item];if(dispatch({type:it.kind==='shield'?'shield':'special',id:it.id}))beep();else tell(it.kind==='shield'?'Schild kann erst nach Zerstörung ersetzt werden.':'Spezialgegenstand derzeit nicht nutzbar.')});
  scene.inventoryKey=key;
 }
 $('attackShelf').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.item===selected));
 $('defShelf').querySelectorAll('button').forEach(b=>{const it=BY_ID[b.dataset.item];b.disabled=current.settling||(it.kind==='shield'&&!!p.shield)||(it.id==='aim'&&p.aim)||(it.id==='repair'&&(!p.shield||p.shield.hp>=BY_ID[p.shield.id].hp))});
}
function updateFight(){
 if(!scene)return;const s=current,p=s.players[seat],o=s.players[1-seat],quick=s.ruleset==='quick';
 // Only a host-confirmed damaging throw increments this counter. The guest therefore
 // resets on acknowledgement, not on a potentially rejected tap while reloading.
 if(quick&&p.throws>scene.lastQuickThrows){
  angle=QUICK_AIM_DEFAULTS.angle;power=QUICK_AIM_DEFAULTS.power;
  $('angle').value=String(angle);$('power').value=String(power);
  $('angleValue').textContent=angle+'°';$('powerValue').textContent=power+' %';
 }
 scene.lastQuickThrows=p.throws;
 $('meName').textContent='DU · '+p.name;$('enemyName').textContent=o.name;$('meLP').textContent=p.lp+' LP';$('enemyLP').textContent=o.lp+' LP';$('meBar').style.width=p.lp+'%';$('enemyBar').style.width=o.lp+'%';$('meShield').textContent=shieldLabel(p);$('enemyShield').textContent=shieldLabel(o);
 $('battleTime').textContent=quick?clock(Math.floor(s.phaseTime)):clock(s.left);$('roundLabel').textContent=quick?'Schnellduell · Zeit':s.settling?'Letzte Würfe':'Kampf '+s.round;
 const relativeWind=s.wind*(seat===0?1:-1),windIn=quick&&s.windNext!==null?Math.max(0,Math.ceil(s.windNext-s.time)):null;
 $('arenaInfo').textContent=s.dist+' m  ·  Wind '+(relativeWind===0?'still':relativeWind>0?'→ '+relativeWind+' m/s':'← '+(-relativeWind)+' m/s')+(windIn!==null?'  ·  ↻ '+windIn+' s':'');
 $('arenaInfo').title=windIn!==null?'Nächster Windwechsel in '+windIn+' Sekunden':'Entfernung und Wind';
 $('arenaInfo').classList.toggle('wind-warning',windIn!==null&&windIn<=2);
 buildInventory(p);const it=BY_ID[selected]||PRACTICE,practice=it.id==='practice',precise=p.aim&&!practice;
 $('ammoLabel').textContent=quick?'∞ Würfe':ammoCount(p)?ammoCount(p)+' Würfe':'Notfall verfügbar';$('aimLabel').textContent=p.aim?(practice?'🔭 Zielhilfe bereit':'🔭 Zielhilfe aktiv'):'';$('aimMode').textContent=precise?'🔭 Exakte Zielhilfe':practice?'Testwurf · Zielkorridor':'Zielkorridor';$('aimMode').classList.toggle('precise',precise);
 $('throwEmoji').textContent=it.e;$('throwText').textContent=s.settling?'WARTEN':practice?'TESTWERFEN':p.slow>0?'AUSGERUTSCHT':p.cooldown>0?'NACHLADEN':'WERFEN!';
 $('throwInfo').textContent=s.settling?'Letzte Treffer':practice?'Kostenlos · 0 LP':p.slow>0?Math.ceil(p.slow)+' s':p.cooldown>0?p.cooldown.toFixed(1)+' s':'bis '+hitDamage(it,power)+' LP';
 $('throw').classList.toggle('practice-throw',practice);
 $('throw').disabled=s.paused||!connected||s.settling||(s.left!==null&&s.left<=0)||(!practice&&(p.cooldown>0||p.slow>0));
 const newly=s.events.filter(e=>e.id>lastEvent);if(newly.length){lastEvent=newly.at(-1).id;const e=[...newly].reverse().find(e=>e.kind==='hit'||(e.kind==='shield'&&e.label.startsWith('−')))||newly.at(-1);$('eventText').textContent=e.label;$('eventText').hidden=false;if(newly.some(e=>e.kind==='hit'&&e.seat===seat)){beep('hit');buzz([45,25,45]);$('meFig').classList.remove('hit');void $('meFig').offsetWidth;$('meFig').classList.add('hit')}}
 if(!s.events.length||s.time-s.events.at(-1).time>2)$('eventText').hidden=true;
}
function renderEnd(){
 releaseWake();hideDisconnect();const s=current,p=s.players[seat],o=s.players[1-seat],won=s.winner===seat;
 app.innerHTML='<section class="page narrow">'+header('Ergebnis')+'<div class="panel center"><h1 style="font-size:clamp(2rem,7vw,3.8rem);color:'+(won?'var(--lime)':s.winner===-1?'var(--orange)':'var(--red)')+'">'+(won?'GEWONNEN!':s.winner===-1?'UNENTSCHIEDEN':'VERLOREN')+'</h1><div class="result-art">'+avatarArt(p.avatar,100)+'<span style="font-size:2rem">'+(won?'🏆':s.winner===-1?'🤝':'⚡')+'</span>'+avatarArt(o.avatar,100)+'</div><div class="result-table" style="width:100%"><b>'+esc(p.name)+'</b><small>Statistik</small><b>'+esc(o.name)+'</b><strong>'+p.lp+'</strong><small>Rest-LP</small><strong>'+o.lp+'</strong><strong>'+p.throws+'</strong><small>Würfe</small><strong>'+o.throws+'</strong><strong>'+p.hits+'</strong><small>Treffer</small><strong>'+o.hits+'</strong><strong>'+p.damage+'</strong><small>LP-Schaden</small><strong>'+o.damage+'</strong></div><p>'+(s.ruleset==='quick'?'⚡ Schnellduell':s.round+' Kampfphase(n)')+'</p>'+button('home','Hauptmenü','primary')+'</div></section>';on('home',home);beep('phase');
}
// Canvas: eigene Gartenarena, gespiegelt, damit beide ihr eigenes Team links sehen.
function drawScene(now){
 const s=current,sc=scene;if(!sc||!s||s.phase!=='battle')return;
 const canvas=sc.canvas,ctx=sc.ctx,rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;if(w<1||h<1)return;
 const dpr=Math.min(2,window.devicePixelRatio||1),skey=w+'x'+h+'@'+dpr;
 if(sc.size!==skey){sc.size=skey;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}else ctx.setTransform(dpr,0,0,dpr,0,0);
 const dockH=sc.controls?.offsetHeight||100,fieldH=Math.max(78,h-dockH-9);
 const ground=fieldH*.83,margin=Math.max(34,w*.12),scale=(w-2*margin)/s.dist;
 const X=x=>margin+(seat===0?x:s.dist-x)*scale;
 const Y=y=>ground-fieldH*.82*(1-Math.exp(-Math.max(0,y)/15));
 let grad=ctx.createLinearGradient(0,0,0,fieldH);grad.addColorStop(0,'#83c3df');grad.addColorStop(.7,'#e5f4ce');grad.addColorStop(1,'#a5cf78');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 // Sonne, Wolken und sanfte, räumlich gestaffelte Gartenhügel.
 ctx.fillStyle='#ffecac';ctx.beginPath();ctx.arc(w*.83,fieldH*.15,fieldH*.09,0,Math.PI*2);ctx.fill();
 function cloud(x,y,r){ctx.fillStyle='#f9ffff9e';[[0,0,1],[.8,-.25,.78],[1.5,.1,.7],[.25,-.6,.65]].forEach(([a,b,c])=>{ctx.beginPath();ctx.ellipse(x+r*a,y+r*b,r*c,r*c*.48,0,0,Math.PI*2);ctx.fill()})}
 cloud(w*.13,fieldH*.18,fieldH*.075);cloud(w*.57,fieldH*.28,fieldH*.055);
 function hill(color,base,amp,offset){ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,base);for(let x=0;x<=w+7;x+=7)ctx.lineTo(x,base+Math.sin((x/w*3+offset)*Math.PI)*amp+Math.sin(x/w*Math.PI*7)*amp*.25);ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=color;ctx.fill()}
 hill('#99bc8d',fieldH*.61,fieldH*.075,.3);hill('#76a568',fieldH*.7,fieldH*.065,1.1);hill('#568746',fieldH*.78,fieldH*.035,.1);
 ctx.fillStyle='#83b351';ctx.fillRect(0,ground,w,h-ground);ctx.fillStyle='#577c36';ctx.fillRect(0,ground+fieldH*.055,w,h-ground);ctx.fillStyle='#b9db80';ctx.fillRect(0,ground-3,w,3);
 for(let i=0;i<42;i++){let x=i*w/42+3,y=ground+fieldH*.035;ctx.strokeStyle=i%3?'#98c65f':'#c6e48f';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3,y-5);ctx.moveTo(x,y);ctx.lineTo(x+2,y-8);ctx.stroke()}
 // Distanzmarkierung am Boden.
 ctx.strokeStyle='#e8f3cdbb';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(X(0),ground+8);ctx.lineTo(X(s.dist),ground+8);ctx.stroke();
 for(let m=0;m<=s.dist;m+=10){ctx.beginPath();ctx.moveTo(X(m),ground+4);ctx.lineTo(X(m),ground+12);ctx.stroke()}
 ctx.fillStyle='#eaf4d6';ctx.font='600 10px system-ui';ctx.textAlign='center';ctx.fillText(s.dist+' m',w/2,Math.min(fieldH-2,ground+23));
 const fs=clamp(fieldH*.32,35,102);
 const targetCenter=$('targetCenter');if(targetCenter){targetCenter.style.left=X(seat===0?s.dist:0)+'px';targetCenter.style.top=Y(BODY_HEIGHT/2)+'px';}
 for(let i=0;i<2;i++){
  const p=s.players[i],x=i===0?0:s.dist,el=i===seat?$('meFig'):$('enemyFig');
  if(el){el.style.width=fs+'px';el.style.height=fs+'px';el.style.left=X(x)+'px';el.style.top=(ground+3)+'px'}
  if(p.shield){
   const item=BY_ID[p.shield.id],xx=X(x+(i===0?4:-4)),hh=clamp(ground-Y(item.height),22,90),sw=clamp(scale*2.7,18,40);
   ctx.fillStyle='#172c3b50';ctx.beginPath();ctx.ellipse(xx,ground+2,sw*.7,4,0,0,Math.PI*2);ctx.fill();
   ctx.font=Math.round(hh*1.12)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillText(item.e,xx,ground+2);
   ctx.fillStyle='#183642';ctx.fillRect(xx-sw/2,ground-hh-9,sw,5);ctx.fillStyle='#72dfd4';ctx.fillRect(xx-sw/2,ground-hh-9,sw*p.shield.hp/item.hp,5);
  }
 }
 // Show a rough flight corridor and projected ground band for every selected projectile.
 // Purchased aiming aid keeps its purpose: it reveals the precise unobstructed trajectory.
 const own=s.players[seat],item=BY_ID[selected]||PRACTICE,precise=own.aim&&item.id!=='practice';
 const previewKey=[s.dist,s.wind,seat,item.id,angle,power,!!precise].join(':');
 if(sc.previewKey!==previewKey){
  sc.previewKey=previewKey;
  sc.preview=precise?trajectory(s.dist,s.wind,seat,item,angle,power):aimEnvelope(s.dist,s.wind,seat,item,angle,power);
 }
 const path=pts=>{ctx.beginPath();pts.forEach((v,i)=>i?ctx.lineTo(X(v.x),Y(v.y)):ctx.moveTo(X(v.x),Y(v.y)))};
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 if(precise){
  const pts=sc.preview,land=X(pts.at(-1).x);
  ctx.strokeStyle='#165e7f';ctx.setLineDash([5,4]);ctx.lineWidth=2.4;path(pts);ctx.stroke();ctx.setLineDash([]);
  if(land>=6&&land<=w-6){ctx.fillStyle='#ffcb55';ctx.strokeStyle='#183c57';ctx.lineWidth=2;ctx.beginPath();ctx.arc(land,ground,5,0,Math.PI*2);ctx.fill();ctx.stroke()}
  else {ctx.font='bold 11px system-ui';ctx.textAlign=land>w?'right':'left';ctx.textBaseline='bottom';ctx.fillStyle='#143446';ctx.fillText(land>w?'Zu weit →':'← Zu kurz',land>w?w-8:8,ground-8)}
 }else{
  const {near,far,minX,maxX}=sc.preview;
  // The tapered, warm-colored ribbon is a coarse aiming aid, not shot randomness.
  path([...near,...far.slice().reverse()]);ctx.closePath();ctx.fillStyle='rgba(255,205,83,.24)';ctx.fill();
  ctx.strokeStyle='rgba(86,88,31,.70)';ctx.lineWidth=1.5;ctx.setLineDash([5,4]);path(near);ctx.stroke();path(far);ctx.stroke();ctx.setLineDash([]);
  const a=Math.min(X(minX),X(maxX)),b=Math.max(X(minX),X(maxX));
  if(b<5||a>w-5){
   ctx.font='bold 11px system-ui';ctx.textAlign=a>w-5?'right':'left';ctx.textBaseline='bottom';ctx.fillStyle='#243f33';ctx.fillText(a>w-5?'Landung außerhalb →':'← Landung außerhalb',a>w-5?w-8:8,ground-8);
  }else{
   const lo=clamp(a,5,w-5),hi=clamp(b,5,w-5),mid=(lo+hi)/2;
   ctx.fillStyle='rgba(255,207,75,.65)';ctx.fillRect(lo,ground-5,Math.max(3,hi-lo),9);
   ctx.strokeStyle='#5e5427';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(lo,ground-6);ctx.lineTo(lo,ground+5);ctx.moveTo(hi,ground-6);ctx.lineTo(hi,ground+5);ctx.stroke();
   ctx.font='600 10px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillStyle='#223d29';ctx.fillText('Landebereich',clamp(mid,40,w-40),ground-10);
  }
 }
 ctx.restore();
 const delta=s.paused?0:Math.min(.10,Math.max(0,(now-viewAt)/1000))*PHYSICS_RATE;
 for(const q of s.projectiles){
  const it=BY_ID[q.item],xx=q.x+q.vx*delta,yy=q.y+q.vy*delta;
  ctx.strokeStyle=q.item==='practice'?'#d9fbffdd':q.seat===seat?'#335c78a0':'#b2493ba0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(X(xx-q.vx*.12),Y(yy-q.vy*.12));ctx.lineTo(X(xx),Y(yy));ctx.stroke();
  ctx.save();ctx.translate(X(xx),Y(yy));ctx.rotate((q.age+delta)*3*(q.seat===seat?1:-1));ctx.font=clamp(fieldH*.1,15,30)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(it.e,0,0);ctx.restore();
 }
 for(const e of s.events){const age=s.time-e.time;if(e.x==null||age>1.3||!['hit','shield','break','special','miss','test'].includes(e.kind))continue;
  const x=X(e.x),y=Y(e.y||0);ctx.save();ctx.globalAlpha=Math.max(0,1-age/1.3);
  if(e.kind==='hit'||e.kind==='break'){ctx.fillStyle=e.kind==='hit'?'#ffbf57':'#f5fff0';for(let j=0;j<7;j++){const a=j*Math.PI*2/7,r=6+age*28;ctx.beginPath();ctx.arc(x+Math.cos(a)*r,y+Math.sin(a)*r,Math.max(1,4-age*2),0,Math.PI*2);ctx.fill()}}
  if(e.kind==='test'){ctx.fillStyle='#edffed';ctx.strokeStyle='#236151';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();ctx.stroke()}
  ctx.fillStyle=e.kind==='hit'?'#b53126':e.kind==='test'?'#236151':'#163342';ctx.strokeStyle='#fff9';ctx.lineWidth=3;ctx.font='bold '+clamp(fieldH*.07,11,17)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeText(e.label,x,y-12-age*22);ctx.fillText(e.label,x,y-12-age*22);ctx.restore();
 }
}
let lastRender=0;
function loop(now){
 if(!tickAt)tickAt=now;let dt=Math.min(.1,(now-tickAt)/1000);tickAt=now;
 if(state&&(role==='bot'||role==='host')){
  acc+=dt;while(acc>=1/60){tick(state,1/60);acc-=1/60;}
  if(now-lastRender>45){setView(view(state,seat));lastRender=now;sendState()}
 }
 if(net&&role&&Date.now()-lastPing>1200){lastPing=Date.now();net.send({type:'ping'})}
 if(net&&current&&current.phase!=='ended'&&Date.now()-lastMessage>5000&&connected)networkClose();
 if(scene)drawScene(now);
 frameId=requestAnimationFrame(loop);
}
home();frameId=requestAnimationFrame(loop);
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
