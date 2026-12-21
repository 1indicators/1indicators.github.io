// VOICE ROOM (J 7:29pm ET 17 Dec; 8:24pm "have a voice room as well ... a small button that you can be in voice chat from the dashboard").
// One voice connection for the whole visit (window.__vc): join from the Dashboard, keep talking while you move between tabs.
// mountVoice(el) draws the full panel (Livestream page); mountVoice(el, { compact: true }) draws the small Dashboard button.
// Everyone's sound plays from <audio> tags on <body>, so a tab switch never cuts it. Leaving the site leaves the room.
import { api, state, esc, uid8, Peer, meter, cleanMic, micOpts } from './rtc.js?v=19';

const VC = window.__vc || (window.__vc = {
  inVoice: false, myMuted: false, ptt: false, pttDown: false, hostMuted: false, mic: null, micStop: null, micMid: null, myLvl: null, peer: null,
  voice: new Map(), list: [], invited: false, msg: '', loud: false, hearOn: 0, uis: new Set(), skip: () => new Set(), vol: 1, t: 0, busy: false, vs: null, liveOn: false, watch: () => false,
});
const notify = () => VC.uis.forEach(f => { try { f(); } catch { /* gone */ } });
const msg = t => { VC.msg = t || ''; notify(); };
const ensurePeer = () => { if (!VC.peer) { const peer=VC.peer = new Peer(); peer.onstate = s => { if (VC.peer!==peer)return; if (s === 'failed') { try { VC.peer.end(); } catch { /* */ } VC.peer = null; dropAll(); if (VC.inVoice) {
      const studio=VC.studioMic;VC.pttDown=false;
      leave(true,true).then(()=>{if(studio){msg('Voice disconnected. Rejoin with your Studio microphone.');return;}return join(null,true)});
    } } }; } return VC.peer; };
const dropAll = () => { VC.voice.forEach(v => v.audio && v.audio.remove()); VC.voice.clear(); };
const hearing = () => VC.inVoice || VC.hearOn > 0;
const applyMic = () => { if (VC.mic) VC.mic.enabled = VC.inVoice && !VC.hostMuted && (VC.ptt ? VC.pttDown : !VC.myMuted) && !VC.gateShut; };
// MIC SENSITIVITY (J 10:09am ET 21 Dec "a volume mic adjuster for sensitivity in the voice room"): 0 = off (everything passes, as before).
// Above 0 the mic only opens while the sound is louder than the slider's level (a copy of the mic is measured, so a closed mic still gets measured),
// and stays open 450ms after. If the level can't be read (audio not started, tab in the background) the mic stays open, never stuck shut.
if (VC.sens == null) { try { VC.sens = Math.max(0, Math.min(100, Math.round(+localStorage.getItem('oneind_vc_sens') || 0))); } catch { VC.sens = 0; } }
const gateStop = () => { clearInterval(VC.gT); VC.gT = 0; try { VC.gClone && VC.gClone.stop(); } catch { /* gone */ } VC.gClone = null; VC.gLvl = null; VC.gateShut = false; };
const gateStart = () => { gateStop(); if (!VC.mic) return; try { const c = VC.mic.clone(); c.enabled = true; VC.gClone = c; VC.gLvl = meter(new MediaStream([c])); } catch { return; } let last = 0;
  VC.gT = setInterval(() => { const C = window.__rtcAC, ok = VC.sens > 0 && !document.hidden && C && C.state === 'running' && VC.gLvl && VC.gClone && VC.gClone.readyState === 'live'; let shut = false, lv = 0;
    if (ok) { const thr = (VC.sens / 100) ** 2 * 0.5, now = performance.now(); lv = VC.gLvl(); if (lv >= thr) last = now; shut = now - last > 450; }
    if (shut !== !!VC.gateShut) { VC.gateShut = shut; applyMic(); }
    document.querySelectorAll('.vcp-sens').forEach(l => { l.classList.toggle('open', VC.inVoice && VC.sens > 0 && !shut); }); }, 40); };
VC.gateStart = gateStart;
export const setSens = v => { VC.sens = Math.max(0, Math.min(100, Math.round(+v || 0))); try { localStorage.setItem('oneind_vc_sens', VC.sens); } catch { /* private */ } if (!VC.sens) { VC.gateShut = false; applyMic(); } };

// A separate audio connection keeps Discord out of the program/recording buses.
let link=null,linkURL='',linkNotice='',wanted=false,retryTimer=0,attempts=0;
function endBridge(){wanted=false;attempts=0;unlink()}
function maybeLink(){if(wanted&&VC.inVoice&&!VC.hostMuted&&!link&&!retryTimer&&linkURL)connectLink()}
function retryBridge(x){
 if(link!==x)return;
 unlink('Discord reconnecting · Cancel');
 if(!wanted||!VC.inVoice||VC.hostMuted)return;
 retryTimer=setTimeout(()=>{retryTimer=0;maybeLink()},Math.min(15000,1500*2**Math.min(attempts++,4)));
}
function unlink(reason=''){
 clearTimeout(retryTimer);retryTimer=0;const old=link;link=null;linkNotice=reason;
 if(old){old.ws?.close();old.node?.disconnect();old.src?.disconnect();old.ctx?.close().catch(()=>{})}notify();
}
function setLinkURL(url){if(url!==linkURL&&(link||retryTimer))unlink();linkURL=url||''}
async function connectLink(){
 if(link||!wanted)return;
 if(!linkURL||!VC.inVoice||VC.hostMuted||!VC.mic||!VC.peer?.session)return;
 const x=link={ready:false,send:false};linkNotice='';notify();
 const fail=()=>retryBridge(x);
 try{
  const ctx=x.ctx=new AudioContext({sampleRate:24000});await ctx.resume();if(link!==x)return;
  await ctx.audioWorklet.addModule('/assets/discord-voice-worklet.js?v=1');
  if(link!==x)return;
  x.src=ctx.createMediaStreamSource(new MediaStream([VC.mic]));x.node=new AudioWorkletNode(ctx,'voice-link',{channelCount:1,outputChannelCount:[1]});
  x.volume=ctx.createGain();x.volume.gain.value=VC.vol;x.src.connect(x.node).connect(x.volume).connect(ctx.destination);
  const ws=x.ws=new WebSocket(linkURL);ws.binaryType='arraybuffer';ws.onclose=ws.onerror=fail;
  x.node.onprocessorerror=fail;
  x.node.port.onmessage=e=>{if(link===x&&x.ready&&x.send&&VC.inVoice&&VC.mic?.enabled&&!VC.hostMuted&&ws.readyState===1&&ws.bufferedAmount<4800)ws.send(e.data)};
  ws.onmessage=async e=>{if(link!==x)return;try{
   if(typeof e.data!=='string'){if(x.ready&&VC.inVoice&&e.data.byteLength===960){x.received=Date.now();x.node.port.postMessage(e.data,[e.data])}return}
   const r=JSON.parse(e.data);if(r.nonce){const grant=await api('bridge_grant',{nonce:r.nonce,session:VC.peer.session});if(link===x&&ws.readyState===1)ws.send(JSON.stringify(grant))}
   else if(r.ready){attempts=0;x.ready=true;x.send=r.speak;notify()}
  }catch{fail()}};
 }catch{fail()}
}
let discordPeople=[],checkingRoom=false,nextRoom=0,roomUnavailable=false;
async function checkRoom(){
 if(checkingRoom||Date.now()<nextRoom)return;
 checkingRoom=true;nextRoom=Date.now()+4500;
 try{const r=await api('discord_roster',{});roomUnavailable=!!r.unavailable;discordPeople=Array.isArray(r.people)?r.people:[]}
 catch{discordPeople=[];roomUnavailable=true}
 finally{checkingRoom=false;notify()}
}
function drawRoom(box){
 const receiving=link?.ready&&Date.now()-link.received<3500;
 box.hidden=!discordPeople.length&&!roomUnavailable;
 if(box.hidden){box.replaceChildren();return}
 const title=document.createElement('div');title.style.cssText='font:600 11px system-ui;color:#aebafc;margin-bottom:3px';
 title.textContent=roomUnavailable?'Discord · reconnecting…':'Discord · '+discordPeople.length+(receiving?' · Receiving audio':'');
 box.replaceChildren(title);
 for(const person of discordPeople){
  const row=document.createElement('div'),name=document.createElement('bdi'),status=document.createElement('span');
  row.style.cssText='display:flex;align-items:center;gap:8px;justify-content:space-between;font:12px/1.6 system-ui;color:#eef2f6';
  name.style.cssText='white-space:nowrap;text-overflow:ellipsis;overflow:hidden';name.textContent=person.name;
  status.style.cssText='white-space:nowrap;font-size:11px;color:'+(person.state==='Speaking'?'#93fa76':person.state==='Linked'?'#55dfbc':'#adb4be');status.textContent=person.state;row.append(name,status);box.append(row);
 }
}
export function mountLink(el){
 const box=document.createElement('div');box.className='discord-room-list';box.style.cssText='flex:1 0 100%;width:100%;box-sizing:border-box;background:#121820;border:1px solid #28313c;border-radius:8px;padding:6px 9px;max-height:106px;overflow:auto;margin:4px 0';
 const show=el.matches('.vcp,.vc:not(.vc-c)');if(show)el.append(box);
 const b=document.createElement('button');b.type='button';b.className='btn ghost sm';b.hidden=true;b.style.cssText='max-width:100%;font-size:11px;margin:4px 0;white-space:normal';
 el.append(b);b.onclick=()=>{if(wanted)endBridge();else{wanted=true;maybeLink()}};
 const draw=()=>{if(show)drawRoom(box);b.hidden=!VC.inVoice||!linkURL||VC.hostMuted;b.textContent=link?(link.ready?('Discord · '+(!VC.mic?.enabled?'Muted':link.send?'Mic on':'Syncing')+' · Disconnect'):'Connecting · Cancel'):linkNotice||'Link Discord voice';b.style.color=link?.ready?'#93fa76':'';b.setAttribute('aria-pressed',String(!!link?.ready))};
 draw.el=el;VC.uis.add(draw);draw();return ()=>{VC.uis.delete(draw);b.remove()};
}
// The old document releases its peer. Never transfer mic permission or an open mic.
const handoffKey = 'oneind.room.handoff';
function suspendRoom() {
  const session = VC.peer?.session, me = VC.list.find(v => v.me);
  if (!VC.signingOut && VC.inVoice && me && session && me.sess === session && !VC.studioMic && matchMedia('(min-width: 768px)').matches) {
    try { sessionStorage.setItem(handoffKey, JSON.stringify({at: Date.now(), uid: me.uid, track: me.track, discord: wanted, ptt: VC.ptt || VC.resumePtt})); } catch {}
  }
  if (VC.inVoice && session) fetch('/api/rtc', { method:'POST', keepalive:true, credentials:'same-origin', headers:{'Content-Type':'application/json'}, body:JSON.stringify({a:'voice_leave',session}) }).catch(()=>{});
  endBridge();
  VC.inVoice = false; VC.pttDown = false; VC.hearOn = 0;
  gateStop(); VC.micStop?.(); VC.micStop = VC.mic = VC.micMid = VC.myLvl = null;
  clearInterval(VC.t); dropAll(); VC.peer?.end(); VC.peer = null; notify();
}
addEventListener('pageshow', e => { if(e.persisted && VC.uis.size) run(); });
export async function restoreVoice(saved, manual = false) {
  if (!saved?.uid || !saved.track || !(Date.now() - saved.at >= 0 && Date.now() - saved.at < (manual ? 300000 : 60000)) || VC.inVoice || VC.joining) return;
  VC.joining = true;
  const prompt = () => {
    if (VC.inVoice || document.querySelector('[data-voice-resume]')) return;
    const box = document.createElement('div'); box.dataset.voicePersist = box.dataset.voiceResume = '';
    box.style.cssText = 'position:fixed;left:16px;bottom:76px;z-index:9900;background:#11181c;padding:10px;border:1px solid #35443a;border-radius:14px;display:flex;gap:8px';
    box.innerHTML = '<button type="button" class="btn sm">Resume voice muted</button><button type="button" class="btn ghost sm">Dismiss</button>';
    box.firstChild.onclick = () => { box.remove(); unlock(); restoreVoice(saved, true); };
    box.lastChild.onclick = () => box.remove(); document.body.append(box);
    setTimeout(() => box.remove(), Math.max(0, saved.at + 300000 - Date.now()));
  };
  try {
    const r = await state();
    if (r?.error === 'net') return prompt();
    if (!r?.me || String(r.me.uid) !== String(saved.uid) || VC.inVoice) return;
    const existing = r.voice?.find(v => v.me);
    if (existing && existing.track !== saved.track) return;
    if (!manual) {
      const permission = await navigator.permissions.query({name:'microphone'}).catch(()=>null);
      if (permission?.state !== 'granted') return prompt();
    }
    if (VC.inVoice) return;
    VC.myMuted = true; VC.pttDown = false; VC.ptt = false; VC.resumePtt = !!saved.ptt;
    wanted = saved.discord === true;
    await join(null, true);
    if (!VC.inVoice) prompt();
  } catch { prompt(); } finally { VC.joining = false; }
}


// Serialize local mute changes. A later room poll repairs a lost write.
let muteJob=null;
function syncMute(){
 const peer=VC.peer, session=peer?.session;
 if(!VC.inVoice||!session)return;
 if(muteJob?.session===session)return muteJob.done;
 const job=muteJob={session};
 const current=()=>VC.inVoice&&VC.peer===peer&&peer.session===session;
 job.done=(async()=>{
   while(current()){
     const muted=VC.myMuted;
     try {await api('voice_mute',{session,muted});}
     catch {if(current()&&muted!==VC.myMuted)continue;
       if(current())msg('Syncing microphone…');return;}
     if(!current())return;
     if(VC.msg==='Syncing microphone…')msg('');
     if(muted===VC.myMuted)return;
   }
 })().finally(()=>{if(muteJob===job)muteJob=null});
 return job.done;
}
function resumeAudio(){
 if(!hearing()&&!VC.liveOn)return;
 if(link?.ctx?.state==='suspended')link.ctx.resume().catch(()=>{});
 for(const v of VC.voice.values())if(v.audio?.paused)v.audio.play().catch(()=>{});
}
if(!VC.recoveryEvents){VC.recoveryEvents=true;
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeAudio()});
 addEventListener('online',resumeAudio);
 addEventListener('pointerdown',resumeAudio,{passive:true});
}

async function sync(list) {
  VC.list = list;
  const mine = list.find(v => v.me);
  if (VC.inVoice && (!mine || mine.sess !== VC.peer?.session)) { await leave(true); msg('You were removed from the voice room.'); }
  if(VC.inVoice && mine && mine.sess===VC.peer?.session && !muteJob){
    if(!!mine.muted!==VC.myMuted)syncMute();
    else if(VC.msg==='Syncing microphone…')msg('');
  }
  VC.hostMuted = !!(mine && mine.hostMuted); if(VC.hostMuted&&(link||retryTimer))unlink();applyMic();maybeLink();
  const skip = VC.skip(), everyone = list.filter(v => !v.me && v.sess && v.track && !skip.has(v.uid)); // people on the stream are heard through the stream
  // VOICE ON STREAM (J 12:53am ET 18 Dec): while live, the voices the host put on the stream are heard by everyone watching it
  const vs = VC.vs, onStream = VC.liveOn && vs && VC.watch() ? everyone.filter(v => vs.all || vs.on.includes(v.uid)) : [];
  const others = hearing() ? everyone : onStream;
  if (!hearing() && !onStream.length) { if (VC.voice.size) { const mids = [...VC.voice.values()].map(v => v.mid).filter(Boolean); dropAll(); if (VC.peer && mids.length) VC.peer.close(mids); } return notify(); }
  const want = new Map(others.map(v => [v.uid, v]));
  for (const [u, v] of VC.voice) if (!want.has(u) || want.get(u).track !== v.track || want.get(u).sess !== v.session || v.remote?.readyState === 'ended') { v.audio && v.audio.remove(); if (v.mid && VC.peer) VC.peer.close([v.mid]); VC.voice.delete(u); }
  const add = others.filter(v => !VC.voice.has(v.uid));
  if (add.length) { const peer=ensurePeer();
    add.forEach(v => VC.voice.set(v.uid, { track:v.track,session:v.sess }));
    const got = await peer.pull(add.map(v => ({ session: v.sess, name: v.track }))).catch(() => []);
    if(VC.peer!==peer)return;
    add.forEach(v => { const g = got.find(x => x.name === v.track); const slot=VC.voice.get(v.uid);
      if(slot?.track!==v.track||slot.session!==v.sess||!g?.track||g.track.readyState==='ended'){
        if(g?.mid)peer.close([g.mid]);if(slot?.track===v.track&&slot.session===v.sess)VC.voice.delete(v.uid);return;
      }
      const s = new MediaStream([g.track]), a = new Audio(); a.dataset.voicePersist = ''; a.muted=!!(v.hostMuted||v.muted); a.autoplay = true; a.srcObject = s; a.volume = VC.vol; document.body.append(a); a.play().catch(() => {}); VC.voice.set(v.uid, { track: v.track, session:v.sess, remote:g.track, mid: g.mid, audio: a, lvl: meter(s) }); }); }
  others.forEach(v => { const x = VC.voice.get(v.uid); if (x && x.audio) {
    x.audio.muted = v.hostMuted || v.muted;
    if(x.audio.paused&&!x.audio.muted)x.audio.play().catch(()=>{});
  }});
  notify();
}
async function tick() {
  if(document.querySelector('.discord-room-list'))checkRoom();
  if (VC.busy) return; VC.busy = true;
  const before = VC.inVoice ? VC.peer?.session : null;
  try { const r = await state(); if (before === (VC.inVoice ? VC.peer?.session : null) && r && !r.error) { setLinkURL(r.voiceLink); VC.invited = !!(r.me && r.me.invited); VC.vs = r.vs || null; VC.liveOn = !!(r.live && r.live.on !== false); await sync(r.voice || []); } } catch { /* next time */ }
  VC.busy = false;
}
function run() { // poll while anyone looks at a voice panel, hears the room, or is in it
  clearInterval(VC.t);
  VC.t = setInterval(() => { [...VC.uis].forEach(f => { if (f.el && !f.el.isConnected) VC.uis.delete(f); }); if (!VC.joining && ![...VC.uis].some(f => !f.dock) && !VC.inVoice) { clearInterval(VC.t); VC.t = 0; VC.hearOn = 0; dropAll(); try { VC.peer && VC.peer.end(); } catch { /* */ } VC.peer = null; return; } if (!document.hidden || VC.inVoice) tick(); }, 2500);
}
// track: an existing mic track to use (the Studio passes its own, already cleaned)
export async function join(track,recover=false) {
  msg(''); if (VC.inVoice) return;
  try {
    VC.studioMic = !!track; let stopIt;
    if (track) { VC.mic = track.clone(); stopIt = () => VC.mic && VC.mic.stop(); }
    else { const cm = await cleanMic(await navigator.mediaDevices.getUserMedia({ audio: {...micOpts('', 'light'),autoGainControl:true} }), 'light'); VC.mic = cm.track; stopIt = cm.stop; VC.myLvl = meter(cm.stream); }
    VC.micStop = stopIt;
    gateStart();
    if (VC.myMuted || VC.hostMuted || VC.ptt) VC.mic.enabled = false;
    const name = 'v-' + uid8(); [VC.micMid] = await ensurePeer().push([{ track: VC.mic, name }]);
    const r = await api('voice_join', { session: VC.peer.session, track: name, mid: VC.micMid, muted: VC.myMuted });
    document.querySelector('[data-voice-resume]')?.remove(); if(!recover)wanted=true;setLinkURL(r.voiceLink);VC.inVoice = true; VC.loud = true; applyMic(); dock(); run(); await sync(r.voice || []);
    VC.voice.forEach(v => v.audio && v.audio.play().catch(() => {}));
  } catch (e) { msg(e.code === 'kicked' ? 'The host removed you from the voice room for now.' : e.code === 'full' ? 'The voice room is full right now.' : e.name === 'NotAllowedError' ? 'Allow the microphone in your browser to join.' : 'Could not join voice: ' + e.message); gateStop(); if (VC.micStop) VC.micStop(); VC.mic = null; VC.micStop = null; }
  notify();
}
export async function leave(quiet,recover=false) {
  if (!recover) VC.resumePtt = false; VC.inVoice = false; if(recover)unlink();else endBridge(); gateStop(); if (VC.micStop) VC.micStop(); VC.mic = null; VC.micStop = null; if (VC.micMid && VC.peer) VC.peer.close([VC.micMid]); VC.micMid = null; VC.myLvl = null;
  if (!quiet) await api('voice_leave', {session:VC.peer?.session}).catch(() => {});
  if (!hearing()) { dropAll(); try { VC.peer && VC.peer.end(); } catch { /* */ } VC.peer = null; }
  notify();
}
export const toggleMute = async () => { VC.myMuted = !VC.myMuted; VC.ptt = !VC.myMuted && !!VC.resumePtt; VC.resumePtt = false; VC.pttDown = false; applyMic(); notify(); await syncMute(); };
export const setWatch = f => { VC.watch = f || (() => false); };
export const setSkip = f => { VC.skip = f || (() => new Set()); };
export const unlock = () => { VC.loud = true; VC.voice.forEach(v => v.audio && v.audio.play().catch(() => {})); };
export const inVoice = () => VC.inVoice;
// volume of the other voices, 0-1 (the Dashboard voice box slider), kept for the visit and in this browser
export const setVol = v => { VC.vol = Math.max(0, Math.min(1, +v || 0)); if(link?.volume)link.volume.gain.value=VC.vol; VC.voice.forEach(x => { if (x.audio) x.audio.volume = VC.vol; }); try { localStorage.setItem('oneind_vc_vol', VC.vol); } catch { /* private */ } };
try { const v = localStorage.getItem('oneind_vc_vol'); if (v !== null && !VC.volRead) { VC.vol = Math.max(0, Math.min(1, +v)); } VC.volRead = 1; } catch { /* private */ }
// AUTO by default (J 12:55am ET 18 Dec "have a auto not push to talk"): browser noise suppression without a second speech gate. Push to talk only if you switch to it.
const pd = v => { if (!VC.inVoice || !VC.ptt) return; VC.pttDown = v; applyMic();notify(); };
export const setPtt = on => { VC.resumePtt = false; VC.ptt = !!on; VC.pttDown = false; VC.myMuted = false; applyMic(); notify(); syncMute(); };
if (!VC.keys) { VC.keys = 1;
  addEventListener('keydown', e => { if (e.code === 'Space' && VC.inVoice && VC.ptt && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); if (!e.repeat) pd(true); } });
  addEventListener('keyup', e => { if (e.code === 'Space' && VC.inVoice && VC.ptt) { e.preventDefault(); pd(false); } });
  addEventListener('pagehide', suspendRoom);
  document.addEventListener('click', e => { VC.signingOut = e.target.closest?.('a[href]')?.pathname === '/auth/logout' && !e.metaKey && !e.ctrlKey; }, true);
  addEventListener('blur', () => pd(false));
}

// bar: true (J 2:14am ET 18 Dec "for the voice room it should have a thing to join and say how many members are in it") = a join bar with the head count, under the live chat
// IN-VOICE BAR (J 6:10am ET 19 Dec "when you join voice and go to another page there should be something where you stay in voice that shows on the page"):
// a small bar at the bottom left of every Member Zone tab while you're in the voice room: who's in, Mute, Leave. Hidden where a voice box is already on screen.
function dock() {
  if (VC.dock && VC.dock.isConnected) return;
  const d = document.createElement('div'); d.className = 'vcdock'; d.hidden = true; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Voice room');
  d.innerHTML = `<a class="vcd-l" href="/members/" title="Open the voice room on the Dashboard"><i class="vcd-dot" aria-hidden="true"></i><span><b>In voice</b><small class="vcd-n"></small></span></a><span class="vcd-avs"></span><button type="button" class="vcd-m" title="Mute or unmute your mic"></button><button type="button" class="vcd-x" title="Leave the voice room">Leave</button><button type="button" class="vcd-c" title="Collapse or open this box" aria-expanded="true">–</button><span class="vcd-g" title="Drag to move" aria-hidden="true">⠿</span>`;
  document.body.append(d); VC.dock = d; mountLink(d);
  d.querySelector('.vcd-m').onclick = () => { if(VC.hostMuted) return; toggleMute(); };
  d.querySelector('.vcd-x').onclick = () => leave(false);
  d.querySelector('.vcd-l').onclick = e => { const a = document.querySelector('.subnav a[href="/members/"]'); if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); a.click(); } };
  // COLLAPSE + MOVE (J 9:29am ET 20 Dec "i want to be able to collapse it and move it"): – folds it to a small pill (dot + mute),
  // drag the ⠿ grip (or any empty part of the box) to put it anywhere; both remembered in this browser.
  const LS = 'oneind_vcdock'; let pos = {}; try { pos = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch { pos = {}; }
  const keep = () => { try { localStorage.setItem(LS, JSON.stringify(pos)); } catch { /* private */ } };
  const place = () => {
    if (d.hidden) return;
    if (pos.x == null || !matchMedia('(min-width:768px)').matches) { ['left','top','bottom','right'].forEach(k => d.style.removeProperty(k)); return; }
    const r = d.getBoundingClientRect(), x = Math.max(6, Math.min(innerWidth - r.width - 6, pos.x)), y = Math.max(6, Math.min(innerHeight - r.height - 6, pos.y));
    d.style.setProperty('left', x + 'px', 'important'); d.style.setProperty('top', y + 'px', 'important'); d.style.setProperty('bottom', 'auto', 'important'); };
  const fold = c => { pos.c = !!c; d.classList.toggle('vcd-min', pos.c); const b = d.querySelector('.vcd-c'); b.textContent = pos.c ? '▸' : '–'; b.setAttribute('aria-expanded', String(!pos.c)); b.title = pos.c ? 'Open this box' : 'Collapse this box'; };
  fold(pos.c); d.querySelector('.vcd-c').onclick = () => { fold(!pos.c); keep(); requestAnimationFrame(place); };
  d.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !matchMedia('(min-width:768px)').matches || (e.target.closest('button,a,input') && !e.target.closest('.vcd-g'))) return;
    const r = d.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top; let moved = false;
    const mv = ev => { if (!moved && Math.abs(ev.clientX - e.clientX) + Math.abs(ev.clientY - e.clientY) < 4) return; moved = true; d.classList.add('vcd-drag'); pos.x = ev.clientX - ox; pos.y = ev.clientY - oy; place(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); d.classList.remove('vcd-drag'); if (moved) keep(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); e.preventDefault(); });
  d.querySelector('.vcd-g').ondblclick = () => { delete pos.x; delete pos.y; keep(); place(); };
  addEventListener('resize', place);
  const style = document.createElement('style');
  style.textContent = '@media(min-width:768px){body>.vcdock:not([hidden]){display:flex!important;flex-wrap:wrap;position:fixed!important;bottom:76px!important;left:14px!important;z-index:9900!important;box-sizing:border-box;max-width:calc(100vw - 28px);border-radius:18px}body>.vcdock button[hidden]{display:none!important}}.vcdock .vcd-c{padding:8px 10px;min-width:30px}.vcdock .vcd-g{cursor:grab;color:#9fb0a4;font-size:16px;line-height:1;padding:0 2px;user-select:none;touch-action:none}.vcdock.vcd-drag{cursor:grabbing;user-select:none;opacity:.92}.vcdock.vcd-min .vcd-l span,.vcdock.vcd-min .vcd-avs,.vcdock.vcd-min .vcd-x{display:none!important}.vcdock.vcd-min{gap:6px;padding:6px 6px 6px 10px}@media(max-width:767px){.vcdock .vcd-g{display:none}}';
  document.head.append(style);
  const listen = document.createElement('button'); listen.type = 'button'; listen.textContent = 'Enable audio'; listen.hidden = true; d.append(listen);
  const wake = () => { if (!VC.inVoice) return; if (link?.ctx?.state === 'suspended') link.ctx.resume().catch(()=>{}); unlock(); };
  listen.onclick = wake;
  addEventListener('pointerdown', () => { if (!listen.hidden) wake(); }, {passive:true});
  const draw = () => {
    if (VC.inVoice && !d.isConnected) document.body.append(d);
    const panel = [...document.querySelectorAll('.vcp,.vc:not(.vc-c),.st-vcard')].some(x => x.offsetParent); /* J 9:58am 20 Dec: pop-up only on pages WITHOUT voice controls */
    d.hidden = !VC.inVoice || panel; if (d.hidden) return;
    listen.hidden = link?.ctx?.state !== 'suspended' && ![...VC.voice.values()].some(v=>v.audio?.paused);
    const n = VC.list.length;
    d.querySelector('.vcd-n').textContent = `${n} ${n === 1 ? 'person' : 'people'} in the room`;
    d.querySelector('.vcd-avs').innerHTML = VC.list.slice(0, 4).map(v => `<span class="vcd-av" title="${esc(v.name)}">${v.avatar ? `<img src="${esc(v.avatar)}" alt="">` : esc((v.name || '?')[0].toUpperCase())}</span>`).join('');
    const m = d.querySelector('.vcd-m'); m.disabled = VC.hostMuted; m.textContent = VC.hostMuted ? 'Host muted' : VC.ptt ? 'PTT · Mute' : VC.resumePtt ? 'Enable PTT' : VC.myMuted ? '🔇 Unmute' : '🎙️ Mute'; m.classList.toggle('on', VC.myMuted); place(); };
  draw.el = document.body; draw.dock = true; VC.uis.add(draw);
  addEventListener('mtab', () => setTimeout(draw, 50)); addEventListener('wgrelayout', () => setTimeout(draw, 50));
  draw(); addEventListener('sitepage', draw); setInterval(draw, 1500);
}

// DASHBOARD VOICE BOX (J 6:02am ET 19 Dec, his drawing): Join, a volume slider and Mute across the top, then a circle with the
// profile picture of everyone in the room (green ring = talking right now) and how many are in it.
async function joinFromUI(button, muted = false) {
  if (VC.inVoice || VC.joining) return;
  if (muted) { VC.myMuted = true; VC.ptt = VC.pttDown = false; }
  VC.joining = true; button.disabled = true;
  try { unlock(); await join(); } finally { VC.joining = false; button.disabled = false; }
}
function mountPanel(el) {
  const q = s => el.querySelector(s);
  el.innerHTML = `<div class="vcp"><div class="vcp-ctl"><button type="button" class="btn sm vc-join" title="Unmuted audio is shared with TRADING LIVESTREAMS">Join site + Discord</button><span class="vc-tip" tabindex="0" role="note" aria-label="On a phone, your mic pauses when you leave this page. You still hear the room. To talk while using other apps, join from the Discord app. It is the same room." data-tip="On a phone, your mic pauses when you leave this page. You still hear the room. To talk while using other apps, join from the Discord app. It is the same room.">ⓘ</span><button type="button" class="btn ghost sm vc-leave" hidden>Leave</button>
    <label class="vcp-vol" title="Volume of the voice room"><span aria-hidden="true">🔊</span><input type="range" min="0" max="100" step="1" aria-label="Voice room volume"></label>
    <label class="vcp-vol vcp-sens" title="Mic sensitivity. All the way left = off, your mic is always open. Slide right and your mic only opens when you are louder than that level, so background sound is cut. The icon turns green while your mic is open."><span aria-hidden="true">🎚️</span><input type="range" min="0" max="100" step="1" aria-label="Mic sensitivity"><small></small></label>
    <button type="button" class="btn ghost sm vc-mute" disabled title="Join first, then mute or unmute your mic">🎙️ Mute</button></div>
    <div class="vcp-avs"></div><p class="note vcp-msg" hidden></p><p class="note vc-inv" hidden>🎥 The host invited you on stream. <a href="/studio/">Open the Studio</a> to join with your camera, mic or screen.</p></div>`;
  const vol = q('.vcp-vol input'); vol.value = Math.round(VC.vol * 100); vol.oninput = () => setVol(vol.value / 100);
  { const sn = q('.vcp-sens input'), sv = q('.vcp-sens small'), lab = () => { sv.textContent = VC.sens ? 'Mic ' + VC.sens : 'Mic gate off'; }; sn.value = VC.sens || 0; lab(); sn.oninput = () => { setSens(sn.value); lab(); }; }
  const head = el.closest('[data-b]') && el.closest('[data-b]').querySelector('.vcp-n');
  const draw = () => {
    if (!el.isConnected) return;
    const n = VC.list.length;
    if(head)head.textContent=discordPeople.length? (n+' site · '+discordPeople.length+' Discord') : n ? `${n} in the room` : 'Empty';
    q('.vc-join').hidden = VC.inVoice; q('.vc-leave').hidden = !VC.inVoice;
    const mb = q('.vc-mute'); mb.disabled = !VC.inVoice || VC.hostMuted; mb.textContent = VC.hostMuted ? 'Host muted' : VC.myMuted ? '🔇 Unmute' : '🎙️ Mute'; mb.classList.toggle('on', VC.inVoice && VC.myMuted);
    el.classList.toggle('vc-on', VC.inVoice);
    const key = VC.list.map(v => v.uid + (v.avatar || '') + (v.muted || v.hostMuted ? 'm' : '')).join('|');
    if (key !== draw.k) { draw.k = key;
      q('.vcp-avs').innerHTML = n ? VC.list.map(v => `<span class="vcp-av${v.me ? ' me' : ''}" data-u="${esc(v.uid)}" title="${esc(v.name)}${v.me ? ' (you)' : ''}${v.host ? ' · host' : ''}">${v.avatar ? `<img src="${esc(v.avatar)}" alt="${esc(v.name)}">` : `<i>${esc((v.name || '?')[0].toUpperCase())}</i>`}${v.muted || v.hostMuted ? '<em aria-label="muted">🔇</em>' : ''}</span>`).join('')
        : '<p class="note">Join to talk from the website.</p>'; }
    const m = q('.vcp-msg'); m.hidden = !VC.msg; m.textContent = VC.msg; q('.vc-inv').hidden = !VC.invited;
  };
  mountLink(el.firstElementChild);draw.el = el; VC.uis.add(draw); run(); tick();
  q('.vc-join').onclick = () => joinFromUI(q('.vc-join'));
  q('.vc-leave').onclick = () => leave(false);
  q('.vc-mute').onclick = () => { if (VC.inVoice) toggleMute(); };
  const ringT = setInterval(() => { if (!el.isConnected) { clearInterval(ringT); return; }
    VC.voice.forEach((v, u) => { const r = el.querySelector(`.vcp-av[data-u="${CSS.escape(u)}"]`); if (r) r.classList.toggle('talk', !!(v.lvl && v.lvl() > .08)); });
    const me = el.querySelector('.vcp-av.me'); if (me) me.classList.toggle('talk', !!(VC.myLvl && VC.mic && VC.mic.enabled && VC.myLvl() > .08)); }, 150);
  return () => { VC.uis.delete(draw); };
}

export function mountVoice(el, { compact = false, hear = true, bar = false, startMuted = false, panel = false, onCount = null } = {}) {
  if (panel) return mountPanel(el);
  const q = s => el.querySelector(s);
  if (bar) compact = true;
  el.innerHTML = bar
    ? `<div class="vc vc-bar"><span class="vc-bi">🎙️</span><div class="vc-bt"><b>Voice room</b><small class="vc-n"></small></div><span class="vc-avs"></span><button type="button" class="btn sm vc-join">Join site + Discord</button><span class="vc-tip" tabindex="0" role="note" aria-label="On a phone, your mic pauses when you leave this page. You still hear the room. To talk while using other apps, join from the Discord app. It is the same room." data-tip="On a phone, your mic pauses when you leave this page. You still hear the room. To talk while using other apps, join from the Discord app. It is the same room.">ⓘ</span><button type="button" class="btn ghost sm vc-mute" hidden></button><button type="button" class="btn ghost sm vc-leave" hidden>Leave</button></div>`
    : compact
    ? `<span class="vc vc-c"><button type="button" class="vc-join" title="Join the website and TRADING LIVESTREAMS on Discord">Site + Discord <small class="vc-n"></small></button><button type="button" class="vc-mute" hidden title="Mute or unmute"></button><button type="button" class="vc-leave" hidden title="Leave the voice room">Leave</button></span>`
    : `<div class="vc"><div class="lr-vh"><b>Voice room</b><small class="vc-n"></small></div><div class="lr-vl vc-l"></div>
        <div class="lr-vb"><button type="button" class="btn sm vc-join" title="Unmuted audio is shared with TRADING LIVESTREAMS">Join site + Discord</button><span class="vc-tip" tabindex="0" role="note" aria-label="On a phone, your mic pauses when you leave this page. You still hear the room. To talk while using other apps, join from the Discord app. It is the same room." data-tip="On a phone, your mic pauses when you leave this page. You still hear the room. To talk while using other apps, join from the Discord app. It is the same room.">ⓘ</span><button type="button" class="btn ghost sm vc-mute" hidden>Mute</button><button type="button" class="btn ghost sm vc-mode" hidden title="Switch between voice activated and push to talk">🎙️ Auto</button><button type="button" class="btn ghost sm vc-ptt" hidden title="Hold to talk (or hold the space bar)">Hold to talk</button><button type="button" class="btn ghost sm vc-leave" hidden>Leave</button></div>
        <label class="lr-opt"><input type="checkbox" class="vc-hear"${hear ? ' checked' : ''}> Hear the voice room</label>
        <p class="lr-vmsg note vc-msg" hidden></p><p class="note vc-inv" hidden>🎥 The host invited you on stream. <a href="/studio/">Open the Studio</a> to join with your camera, mic or screen.</p></div>`;
  let hearing = !compact && hear; if (hearing) VC.hearOn++;
  const draw = () => {
    if (!el.isConnected) return;
    const n = VC.list.length; if (onCount) onCount(n);
    q('.vc-n').textContent = bar ? (VC.inVoice ? `You're in · ${n} ${n === 1 ? 'person' : 'people'} in it` : n ? `${n} ${n === 1 ? 'member' : 'members'} in it now` : 'Nobody in it yet, start the talk') : n ? (compact ? n : `${n} in voice`) : '';
    if (bar) { q('.vc-avs').innerHTML = VC.list.slice(0, 4).map(v => `<span class="lr-av" title="${esc(v.name)}">${v.avatar ? `<img src="${esc(v.avatar)}" alt="">` : esc((v.name || '?')[0])}</span>`).join('') + (n > 4 ? `<span class="lr-av more">+${n - 4}</span>` : ''); el.classList.toggle('vc-on', VC.inVoice); }
    q('.vc-join').hidden = VC.inVoice; q('.vc-leave').hidden = !VC.inVoice; q('.vc-mute').hidden = !VC.inVoice;
    q('.vc-mute').textContent = bar ? (VC.myMuted ? '🔇 Unmute' : '🎙️ Mute') : compact ? (VC.myMuted ? '🔇' : '🎙️') : VC.myMuted ? 'Unmute' : 'Mute'; q('.vc-mute').classList.toggle('on', VC.myMuted);
    if (bar && startMuted) q('.vc-n').textContent = VC.msg || (VC.inVoice ? (VC.hostMuted ? 'Muted by host' : VC.myMuted ? 'Muted' : 'Mic on') : 'Join muted · Discord linked');
    if (compact) { el.classList.toggle('vc-on', VC.inVoice); el.title = VC.msg || ''; if (VC.msg) q('.vc-join').title = VC.msg; return; }
    q('.vc-mode').hidden = !VC.inVoice; q('.vc-mode').textContent = VC.ptt ? '✋ Push to talk' : '🎙️ Auto (open mic)'; q('.vc-mode').classList.toggle('on', !VC.ptt);
    q('.vc-ptt').hidden = !VC.inVoice || !VC.ptt; q('.vc-ptt').classList.toggle('on', VC.ptt && VC.pttDown);
    const m = q('.vc-msg'); m.hidden = !VC.msg; m.textContent = VC.msg; q('.vc-inv').hidden = !VC.invited;
    q('.vc-l').innerHTML = n ? VC.list.map(v => `<div class="lr-vrow${v.me ? ' me' : ''}" data-u="${esc(v.uid)}"><span class="lr-av">${v.avatar ? `<img src="${esc(v.avatar)}" alt="">` : esc((v.name || '?')[0])}</span><b>${esc(v.name)}${v.me ? ' (you)' : ''}</b>${v.host ? '<small class="lr-hostt">HOST</small>' : ''}${v.muted || v.hostMuted ? '<small>🔇</small>' : ''}</div>`).join('') : '<p class="note">Join to talk from the website.</p>';
  };
  mountLink(el.firstElementChild);draw.el = el; VC.uis.add(draw); run(); tick();
  q('.vc-join').onclick = () => joinFromUI(q('.vc-join'), startMuted);
  q('.vc-leave').onclick = () => leave(false);
  q('.vc-mute').onclick = toggleMute;
  if (!compact) {
    q('.vc-hear').onchange = e => { const on = e.target.checked; if (on !== hearing) { hearing = on; VC.hearOn += on ? 1 : -1; unlock(); tick(); } };
    q('.vc-mode').onclick = () => setPtt(!VC.ptt);
    const ptb = q('.vc-ptt'); ptb.onpointerdown = () => pd(true); ptb.onpointerup = ptb.onpointerleave = () => pd(false);
    const ringT = setInterval(() => { if (!el.isConnected) { clearInterval(ringT); if (hearing) { VC.hearOn--; hearing = false; } return; }
      VC.voice.forEach((v, u) => { const r = el.querySelector(`.lr-vrow[data-u="${CSS.escape(u)}"]`); if (r) r.classList.toggle('talk', !!(v.lvl && v.lvl() > .08)); });
      const me = el.querySelector('.lr-vrow.me'); if (me) me.classList.toggle('talk', !!(VC.myLvl && VC.mic && VC.mic.enabled && VC.myLvl() > .08)); }, 150);
  }
  return () => { VC.uis.delete(draw); if (hearing) { VC.hearOn--; hearing = false; } };
}
export { dock as voiceDock };
