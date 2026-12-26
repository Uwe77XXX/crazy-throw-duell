// Zweigeräte-Verbindung: PeerJS-Raumcode (mit Internet) oder manuelles lokales WebRTC.
const PREFIX='ctd-v06-';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let peerLoad;
function loadPeer(){
 if(window.Peer)return Promise.resolve(window.Peer);
 if(peerLoad)return peerLoad;
 peerLoad=new Promise((resolve,reject)=>{
  const el=document.createElement('script');el.src='https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js';el.async=true;
  const timer=setTimeout(()=>{el.remove();reject(Error('PeerJS nicht erreichbar. Nutze die lokale Kopplung.'))},10000);
  el.onload=()=>{clearTimeout(timer);window.Peer?resolve(window.Peer):reject(Error('PeerJS nicht geladen'))};
  el.onerror=()=>{clearTimeout(timer);el.remove();reject(Error('Internetverbindung bzw. PeerJS nicht erreichbar'))};document.head.append(el);
 }).catch(e=>{peerLoad=null;throw e});return peerLoad;
}
export class OnlineLink{
 constructor(callbacks){this.cb=callbacks;this.conn=null;this.peer=null;this.stopped=false;this.host=false;this.code='';this.reconnectTimer=null;}
 async open(host,code){
  this.host=host;this.code=code;const Peer=await loadPeer();if(this.stopped)return;
  this.peer=host?new Peer(PREFIX+code,{debug:0}):new Peer({debug:0});
  this.peer.on('open',()=>{if(this.stopped)return;this.cb.status(host?'Raum offen. Warte auf Mitspieler …':'Verbindung wird aufgebaut …');if(!host)this.dial();});
  this.peer.on('connection',c=>{if(!host||this.conn?.open){c.close();return}this.attach(c)});
  this.peer.on('disconnected',()=>{if(this.stopped)return;this.cb.status('Signalisierungsdienst getrennt …');try{this.peer.reconnect()}catch{}});
  this.peer.on('error',e=>{if(this.stopped)return;this.cb.status(e.type==='peer-unavailable'?'Raum nicht gefunden. Prüfe den Code.':e.type==='unavailable-id'?'Raumcode belegt, bitte neu erstellen.':'Verbindung: '+(e.type||e.message||'Fehler'));if(!host&&!this.conn?.open)this.schedule()});
 }
 dial(){if(this.stopped||this.host||this.conn?.open||!this.peer||this.peer.disconnected||this.peer.destroyed)return;this.attach(this.peer.connect(PREFIX+this.code,{reliable:true,serialization:'json'}))}
 attach(c){
  this.conn=c;
  c.on('open',()=>{if(this.stopped||this.conn!==c)return;clearTimeout(this.reconnectTimer);this.cb.open()});
  c.on('data',m=>{if(!this.stopped&&this.conn===c)this.cb.data(m)});
  const closed=()=>{if(this.conn!==c||this.stopped)return;this.conn=null;this.cb.close();if(!this.host)this.schedule()};
  c.on('close',closed);c.on('error',closed);
  setTimeout(()=>{if(this.conn===c&&!c.open&&!this.stopped){try{c.close()}catch{}closed()}},12000);
 }
 schedule(){if(this.stopped||this.host)return;clearTimeout(this.reconnectTimer);this.reconnectTimer=setTimeout(()=>this.dial(),2500)}
 send(m){if(this.conn?.open)try{this.conn.send(m);return true}catch{}return false}
 close(){this.stopped=true;clearTimeout(this.reconnectTimer);try{this.conn?.close();this.peer?.destroy()}catch{}}
}
// Ein rein lokaler Datentransport ohne STUN/TURN/Signalisierungsserver.
// Die zwei WebRTC-Beschreibungen werden über Kopieren/Teilen ausgetauscht.
const encode=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const decode=s=>JSON.parse(decodeURIComponent(escape(atob(s.trim().replace(/-/g,'+').replace(/_/g,'/')))));
export class LocalLink{
 constructor(callbacks){
  this.cb=callbacks;this.stopped=false;this.ch=null;
  if(!window.RTCPeerConnection)throw Error('Dieser Browser unterstützt kein WebRTC.');
  this.pc=new RTCPeerConnection({iceServers:[]});
  this.pc.ondatachannel=e=>this.attach(e.channel);
  this.pc.onconnectionstatechange=()=>{
   if(this.stopped)return;const st=this.pc.connectionState;
   if(st==='disconnected'||st==='failed'||st==='closed')this.cb.close();
   if(st==='connected'&&this.ch?.readyState==='open')this.cb.open();
  };
 }
 attach(ch){
  this.ch=ch;ch.onopen=()=>this.cb.open();ch.onmessage=e=>{try{this.cb.data(JSON.parse(e.data))}catch{}};
  ch.onclose=()=>{if(!this.stopped)this.cb.close()};
  ch.onerror=()=>{if(!this.stopped)this.cb.close()};
 }
 async gather(){
  for(let i=0;i<80&&this.pc.iceGatheringState!=='complete';i++)await sleep(100);
  if(this.pc.iceGatheringState!=='complete')throw Error('Netzwerkfreigabe dauert zu lange. Bitte erneut versuchen.');
  return 'CTD1-'+encode(this.pc.localDescription.toJSON());
 }
 async offer(){this.attach(this.pc.createDataChannel('crazy-throw',{ordered:true}));await this.pc.setLocalDescription(await this.pc.createOffer());return this.gather()}
 read(code,type){if(!code.trim().startsWith('CTD1-'))throw Error('Ungültiger Kopplungscode.');const o=decode(code.trim().slice(5));if(o.type!==type)throw Error('Falscher Code-Typ.');return o}
 async answer(code){await this.pc.setRemoteDescription(this.read(code,'offer'));await this.pc.setLocalDescription(await this.pc.createAnswer());return this.gather()}
 async accept(code){await this.pc.setRemoteDescription(this.read(code,'answer'))}
 send(m){if(this.ch?.readyState==='open')try{this.ch.send(JSON.stringify(m));return true}catch{}return false}
 close(){this.stopped=true;try{this.ch?.close();this.pc?.close()}catch{}}
}
