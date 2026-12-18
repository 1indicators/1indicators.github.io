// STUDIO (J 7:29pm ET 17 Dec): go live straight from the browser. Camera + mic + screen share, scenes, voice room moderation.
// Head admin and employees only. Members watch on the Livestream page (assets/liveroom.js).
// MULTISTREAM (J 7:59pm ET 17 Dec): whoever presses Go live is the lead. Other employees who open the Studio while the stream is on
// get "Join the stream": their camera shows in a corner the lead picks, and when they share their screen it becomes the big picture.
// SOUND (J 8:01-8:19pm): sound modes (rtc.js SOUND_MODES), default = natural voice + noise gate; sent at high quality.
import { api, state, esc, uid8, Peer, meter, stage, Program, cleanMic, micOpts, SOUND_MODES, SCENE_NAMES, CORNER_NAMES } from './rtc.js?v=8';
import { join as vJoin, leave as vLeave, inVoice as vIn, toggleMute as vMute } from './voice.js?v=3';
import { mount as mountChat } from './livechat.js?v=3';
import { start as ytStart, support as ytSupport } from './ytsend.js?v=1';
// LAYOUT (J 8:22pm ET 17 Dec "have the sources and stuff on the left and a live chat on the right"): sources | stream | live chat.
// VOICE (J 8:24pm "when you are in the voice room and live you can choose if youre in both or not"): Go live and Talk in the voice room are separate switches.

const $ = s => document.querySelector(s);
const box = $('#studio');
const S = { cam: null, mic: null, screen: null, sys: null, screen2: null }; // local MediaStreamTracks
const names = {}, mids = {};
let isStaff = true, peer = null, role = null /* null | 'lead' | 'guest' */, scene = 'soon', started = 0, beatT = 0, muted = false, autoMute = true, snd = 'discord', gateDb = 10, micSens = null, phones = false, hearA = null, me = null, lastLive = null, isHead = false;
const voice = new Map(); // uid -> { mid, audio, row }
const live = () => !!role;

// STUDIO v3 (J 8:53pm ET 17 Dec "put all the important source stuff on the left. now make it modern and advanced"):
// sources dock on the left (live thumbnails, mic meter, 2 screens, scenes, layout), the stream big in the middle, chat on the right,
// the rest (who's on stream, sound, voice room, YouTube) in cards under the stream.
const ui = () => {
  box.innerHTML = `<div class="st-top"><span class="st-dot off" id="stDot"><i></i><b id="stState">OFFLINE</b></span><input id="stTitle" maxlength="80" value="The Morning Breakdown" aria-label="Stream title">
      <span class="st-kpi" id="stKpi" hidden></span>
      <button class="btn ghost" id="stJoin" type="button" hidden>Join the stream</button><button class="btn" id="stGo" type="button">Go live</button></div>
    <p class="st-banner" id="stBan" hidden></p>
    <p class="lvmsg" id="stMsg" hidden></p>
    <div class="st-grid st-v3" id="stGrid">
      <aside class="st-dock">
        <div class="st-dh">SOURCES</div>
        <div class="st-sc" id="stScCam"><div class="st-th"><video id="stThCam" muted playsinline autoplay></video><span class="st-thx">📷</span></div>
          <div class="st-scb"><b>Camera</b><select id="stCamSel" aria-label="Camera"><option value="">Off</option></select></div></div>
        <div class="st-sc" id="stScMic"><div class="st-th st-thm"><div class="st-meter"><i id="stLvl"></i></div><span class="st-thx">🎙️</span></div>
          <div class="st-scb"><b>Microphone <small class="note" id="stMicInfo"></small></b><select id="stMicSel" aria-label="Microphone"><option value="">Off</option></select>
            <div class="st-row"><button type="button" class="st-ib" id="stMute" title="Mute">Mute</button><button type="button" class="st-ib" id="stHear" title="Hear yourself as members do">🎧 Hear</button></div></div></div>
        <div class="st-sc" id="stScS1"><div class="st-th"><video id="stThScr" muted playsinline autoplay></video><span class="st-thx">🖥️</span></div>
          <div class="st-scb"><b>Screen 1 <small>with sound</small></b><button type="button" class="st-ib wide" id="stScr">Share screen</button></div></div>
        <div class="st-sc" id="stScS2"><div class="st-th"><video id="stThScr2" muted playsinline autoplay></video><span class="st-thx">🖥️</span></div>
          <div class="st-scb"><b>Screen 2</b><button type="button" class="st-ib wide" id="stScr2">Share 2nd screen</button></div></div>
        <div class="st-dh">SCENES</div>
        <div class="st-scenes" role="group" aria-label="Scenes">${Object.entries(SCENE_NAMES).map(([k, n]) => `<button type="button" data-sc="${k}"><i>${{ live: '◉', screen: '🖥️', cam: '📷', brb: '☕', soon: '⏳' }[k] || '•'}</i>${n}</button>`).join('')}</div>
        <label class="st-chk"><input type="checkbox" id="stAuto" checked> Mute my mic on Be right back / Starting soon</label>
        <div id="stLayW" hidden><div class="st-dh">LAYOUT</div><div id="stLay"></div></div>
      </aside>
      <div class="st-main"><div id="stStage"></div>
        <p class="note" id="stScNote">Members see the scene you pick right away. Be right back and Starting soon cover the screen with a card.</p>
        <div class="st-below">
          <div class="st-card st-people" id="stPeople" hidden><h4>On stream</h4><div id="stPl"></div>
            <p class="note">Pick a corner for each camera, or hide it. The big picture is the screen of whoever shared last, unless you pin one.</p></div>
          <div class="st-card"><h4>Sound</h4>
            <div class="st-src"><label>Cleanup</label><select id="stSnd">${Object.entries(SOUND_MODES).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></div>
            <div class="st-src" id="stGateW"><label>Sensitivity</label><input type="range" id="stGate" min="4" max="20" step="1" aria-label="How much louder than the room a sound must be to pass"><small class="note" id="stGateV"></small></div>
            <label class="st-chk"><input type="checkbox" id="stPhones"> I'm wearing headphones (clearer voice: turns off echo cancelling)</label></div>
          <div class="st-card"><h4>Voice room <small id="stVn"></small></h4>
            <div class="st-vbtns"><button type="button" class="btn ghost sm" id="stVJoin">🎙️ Talk in the voice room</button><button type="button" class="btn ghost sm" id="stVMute" hidden>Mute in voice</button></div>
            <p class="note st-vnote" id="stVNote">You can be live, in the voice room, or both. Members on the stream page hear you once either way.</p>
            <div id="stVoice" class="st-voice"><p class="note">Members who join voice show up here.</p></div></div>
          <div class="st-card" id="stYtG" hidden><h4>YouTube</h4><div id="stYt"></div></div>
        </div></div>
      <aside class="st-chatw"><button type="button" class="st-chatt" id="stChatT" title="Hide or show the live chat"><span>💬</span><b>Hide chat</b></button><div class="st-chat" id="stChat"></div></aside>
    </div>`;
};
const say = (t, bad) => { const m = $('#stMsg'); m.hidden = !t; m.textContent = t || ''; m.classList.toggle('bad', !!bad); };

async function devices() {
  try { const t = await navigator.mediaDevices.getUserMedia({ audio: true, video: true }); t.getTracks().forEach(x => x.stop()); } catch { /* asked below */ }
  const ds = await navigator.mediaDevices.enumerateDevices();
  const fill = (sel, kind) => { const v = sel.value; sel.innerHTML = '<option value="">Off</option>' + ds.filter(d => d.kind === kind).map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || (kind === 'videoinput' ? 'Camera ' : 'Mic ') + (i + 1))}</option>`).join(''); sel.value = v; };
  fill($('#stCamSel'), 'videoinput'); fill($('#stMicSel'), 'audioinput');
  if (!$('#stCamSel').value && $('#stCamSel').options[1]) { $('#stCamSel').selectedIndex = 1; await setCam(); }
  if (!$('#stMicSel').value && $('#stMicSel').options[1]) { $('#stMicSel').selectedIndex = 1; await setMic(); }
}

let stg, prog;
const msOf = t => (t ? (t._ms || (t._ms = new MediaStream([t]))) : null);
const localOnly = () => stg.set({ screens: [S.screen, S.screen2].filter(Boolean).map((t, i) => ({ id: 'me' + i, stream: msOf(t) })), cams: S.cam ? [{ id: me || 'me', stream: msOf(S.cam), corner: 'br' }] : [] });
// our own latest tracks win over what the server last said (it lags a poll behind)
const LAYS = ['auto', 'split', 'focus', 'pip', 'stack', 'grid'];
const withMe = L => { const r = withMe0(L), shares = [];
  (r.people || []).forEach(p => { const t = p.tracks || {}; if (t.screen) shares.push(p.uid); if (t.screen2) shares.push(p.uid + '#2'); });
  let main = r.pin && shares.includes(r.pin) ? r.pin : r.main; if (main && !shares.includes(main)) main = null; if (!main) main = shares[0] || null;
  const raw = r.layout || {}; let lay = LAYS.includes(r.lay) ? r.lay : LAYS.includes(raw.lay) ? raw.lay : r.grid ? 'grid' : r.split ? 'split' : 'auto';
  if (lay !== 'grid' && shares.length < 2) lay = 'auto';
  const tiles = []; if (lay === 'grid') (r.people || []).forEach(p => ['screen', 'screen2', 'cam'].forEach(k => { if (p.tracks && p.tracks[k]) tiles.push({ uid: p.uid, k }); }));
  const ordered = main ? [main, ...shares.filter(x => x !== main)] : shares;
  r.main = main; r.lay = lay; r.split = lay === 'split'; r.grid = lay === 'grid'; r.tiles = lay === 'grid' && tiles.length > 1 ? tiles.slice(0, 4) : null;
  r.screens = lay === 'auto' || lay === 'grid' ? (main ? [main] : []) : lay === 'split' || lay === 'stack' ? shares.slice(0, 4) : ordered.slice(0, 4); r.nShares = shares.length; return r; };
// LAYOUT in the dock: Auto (one big screen) / Side by side (every screen) / 2x2 grid (screens + cameras as 4 tiles)
function layoutBox() { // J 9:01pm ET 17 Dec "have it so how many screen we are sharing have layouts"
  const w = $('#stLayW'); if (!w) return; const L = live() && lastLive ? withMe(lastLive) : null, can = role === 'lead' || isHead;
  w.hidden = !L; if (!L) return;
  const n = L.nShares || 0, srcs = (L.people || []).reduce((t, p) => t + ['screen', 'screen2', 'cam'].filter(k => p.tracks && p.tracks[k]).length, 0);
  const ic = k => `<span class="st-li st-li-${k}" data-n="${Math.min(4, Math.max(2, n))}">${'<i></i>'.repeat(k === 'auto' ? 1 : k === 'grid' ? 4 : Math.min(4, Math.max(2, n)))}</span>`;
  const opts = [['auto', n > 1 ? 'One big' : 'Full screen']];
  if (n === 2) opts.push(['split', 'Side by side'], ['focus', 'Big + small'], ['pip', 'Picture in picture'], ['stack', 'Top + bottom']);
  if (n >= 3) opts.push(['split', n === 3 ? 'Row of 3' : 'Grid of 4'], ['focus', `Big + ${Math.min(3, n - 1)}`], ['pip', 'Big + small corners']);
  if (srcs >= 2) opts.push(['grid', '2x2 with cameras']);
  const dis = can ? '' : 'disabled';
  const html = `<small class="note st-lan">${n ? `${n} screen${n > 1 ? 's' : ''} shared` : 'No screens shared'}</small><div class="st-lays">` + opts.map(([k, t]) => `<button type="button" data-lay="${k}" class="${L.lay === k ? 'on' : ''}" title="${t}" ${dis}>${ic(k)}<b>${t}</b></button>`).join('') + '</div>';
  const el = $('#stLay'); if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html;
  el.querySelectorAll('[data-lay]').forEach(b => b.onclick = async () => {
    try { const r = await api('layout', { lay: b.dataset.lay }); lastLive = r.live; preview(); people(); } catch (e) { say(e.message, true); } });
}
const withMe0 = L => { const people = (L.people || []).map(p => (p.uid === me ? { ...p, tracks: { ...trackNames() } } : p));
  let main = L.main; const mine = people.find(p => p.uid === me);
  if (mine && !mine.tracks.screen && main === me) main = (people.find(p => p.tracks.screen) || {}).uid || null;
  if (mine && mine.tracks.screen && !main) main = me;
  let cams = (L.cams || []).filter(c => c.uid !== me || (mine && mine.tracks.cam));
  if (mine && mine.tracks.cam && !cams.some(c => c.uid === me)) cams = cams.concat({ uid: me, corner: 'br', show: true });
  return { ...L, people, main, cams }; };
const curScene = () => (role === 'guest' && lastLive ? lastLive.scene : scene);
// the preview: what members see. Before going live, just your own sources; on stream, everyone, laid out the way members get it.
const preview = () => { if (live() && lastLive) prog.update(withMe(lastLive)); else localOnly(); stg.scene(curScene(), $('#stTitle').value); thumbs(); layoutBox(); };

// send a source: first time = push a new track; later = swap what the same track carries
async function send(kind, track) {
  if (!live()) return;
  if (mids[kind]) { await peer.swap(mids[kind], track); }
  else if (track) { const n = kind + '-' + uid8(); const [m] = await peer.push([{ track, name: n }]); mids[kind] = m; names[kind] = n; }
  const r = await api(role === 'guest' ? 'guest' : 'tracks', { session: peer.session, tracks: trackNames() });
  if (r.live) { lastLive = r.live; preview(); people(); }
}
const trackNames = () => Object.fromEntries(Object.keys(S).map(k => [k, S[k] && names[k] ? names[k] : null]));

async function setCam() {
  const id = $('#stCamSel').value; if (S.cam) S.cam.stop(); S.cam = null;
  if (id) try { S.cam = (await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: id }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } })).getVideoTracks()[0]; } catch { say('That camera could not start. Is another app using it?', true); }
  preview(); await send('cam', S.cam).catch(e => say('Camera: ' + e.message, true));
}
let lvl = null, micStop = null;
async function setMic() {
  const id = $('#stMicSel').value; if (micStop) micStop(); micStop = null; S.mic = null; lvl = null;
  if (id) try { const raw = await navigator.mediaDevices.getUserMedia({ audio: micOpts(id, snd, phones) }); const st = raw.getAudioTracks()[0].getSettings();
    const info = $('#stMicInfo'); if (info) info.textContent = st.sampleRate ? `${Math.round(st.sampleRate / 1000)} kHz${st.sampleRate < 32000 ? ' · this mic is low quality (phone-call sound). A USB or 3.5mm headset/mic will sound much better.' : ''}` : '';
    const cm = await cleanMic(raw, snd, gateDb); S.mic = cm.track; micStop = cm.stop; micSens = cm.setSens; lvl = meter(cm.stream); if (hearA) hearA.srcObject = new MediaStream([S.mic]); } catch { say('That microphone could not start.', true); }
  applyMute(); await send('mic', S.mic).catch(e => say('Mic: ' + e.message, true));
}
const applyMute = () => { const s = curScene(), off = muted || (autoMute && (s === 'brb' || s === 'soon')); if (S.mic) S.mic.enabled = !off; const b = $('#stMute'); b.textContent = muted ? 'Unmute' : 'Mute'; b.classList.toggle('on', muted); };
async function toggleScreen() {
  if (S.screen) { S.screen.stop(); S.screen = null; if (S.sys) { S.sys.stop(); S.sys = null; } }
  else try {
    const st = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 }, width: { ideal: 1920 } }, audio: true });
    S.screen = st.getVideoTracks()[0]; S.screen.contentHint = 'detail'; S.sys = st.getAudioTracks()[0] || null;
    S.screen.onended = () => { if (S.screen) toggleScreen(); };
  } catch { return; }
  $('#stScr').textContent = S.screen ? 'Stop sharing' : 'Share screen'; $('#stScr').classList.toggle('on', !!S.screen);
  preview(); await send('screen', S.screen).catch(e => say('Screen: ' + e.message, true)); if (live()) await send('sys', S.sys).catch(() => {});
}

async function toggleScreen2() { // J 8:52pm "share 2 screens from each person"
  if (S.screen2) { S.screen2.stop(); S.screen2 = null; }
  else try { const st = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 }, width: { ideal: 1920 } }, audio: false });
    S.screen2 = st.getVideoTracks()[0]; S.screen2.contentHint = 'detail'; S.screen2.onended = () => { if (S.screen2) toggleScreen2(); }; } catch { return; }
  preview(); await send('screen2', S.screen2).catch(e => say('Screen 2: ' + e.message, true));
}
// the little live pictures on each source
function thumbs() {
  [['#stThCam', S.cam], ['#stThScr', S.screen], ['#stThScr2', S.screen2]].forEach(([q, t]) => { const v = $(q); if (!v) return; const ms = msOf(t); if (v.srcObject !== ms) { v.srcObject = ms; if (ms) v.play().catch(() => {}); } v.closest('.st-sc').classList.toggle('on', !!t); });
  const b1 = $('#stScr'), b2 = $('#stScr2'); b1.textContent = S.screen ? 'Stop sharing' : 'Share screen'; b1.classList.toggle('on', !!S.screen); b2.textContent = S.screen2 ? 'Stop sharing' : 'Share 2nd screen'; b2.classList.toggle('on', !!S.screen2);
  $('#stScMic').classList.toggle('on', !!S.mic && !muted);
}
async function pickScene(s) {
  if (role === 'guest') return;
  scene = s; box.querySelectorAll('[data-sc]').forEach(b => b.classList.toggle('on', b.dataset.sc === s)); applyMute(); preview();
  if (role === 'lead') await api('scene', { scene: s }).catch(e => say(e.message, true));
}

async function startPeer() {
  peer = new Peer(); peer.onstate = st => { if (st === 'failed' && live()) say('The connection dropped. Leave and join again.', true); };
  const list = Object.entries(S).filter(([, t]) => t).map(([k, t]) => { names[k] = k + '-' + uid8(); return { k, track: t, name: names[k] }; });
  if (list.length) { const m = await peer.push(list.map(x => ({ track: x.track, name: x.name }))); list.forEach((x, i) => { mids[x.k] = m[i]; }); } else await peer.open();
}
// a source switched on while "Going live…" was still connecting: send it now
async function catchUp() { for (const k of Object.keys(S)) if (live() && (S[k] ? !mids[k] : mids[k])) await send(k, S[k]).catch(() => {}); }
async function goLive() {
  if (role === 'guest') { await api('guest_leave').catch(() => {}); stopAll('You left the stream.'); return; }
  if (role === 'lead') { if (!confirm('End the stream for everyone?')) return; await api('end').catch(() => {}); stopAll(); return; }
  if (!S.cam && !S.screen) { say('Turn on a camera or share your screen first.', true); return; }
  if (lastLive && !confirm(`${lastLive.host || 'Someone'} is live right now. Take over as the lead? (To be on their stream instead, press Join the stream.)`)) return;
  say('Going live…'); $('#stGo').disabled = true;
  try {
    await startPeer();
    const r = await api('go_live', { session: peer.session, tracks: trackNames(), scene, title: $('#stTitle').value });
    role = 'lead'; started = Date.now(); lastLive = r.live; say('');
    beatT = setInterval(() => api('scene', {}).catch(e => { if (e.code === 'notlead') stopAll('Someone else took over the stream.'); }), 15000);
    await catchUp();
    if (ytWant) ytGo();
  } catch (e) { say(e.code === 'setup' ? 'The live room is not switched on yet: RTC_APP_ID and RTC_APP_SECRET need adding in Cloudflare.' : 'Could not go live: ' + e.message, true); stopAll(); }
  $('#stGo').disabled = false; paint(); preview(); people(); ytPaint();
}
async function joinStream() {
  if (!S.cam && !S.screen && !S.mic) { say('Turn on a camera, mic or screen first.', true); return; }
  say('Joining…'); $('#stJoin').disabled = true;
  try {
    await startPeer();
    const r = await api('guest', { session: peer.session, tracks: trackNames() });
    role = 'guest'; started = r.live && r.live.started ? r.live.started * 1000 : Date.now(); lastLive = r.live; say('');
    await catchUp();
    beatT = setInterval(() => api('guest_beat').catch(e => { if (e.code === 'removed') stopAll('The lead took you off the stream.'); else if (e.code === 'off') stopAll('The stream ended.'); }), 10000);
  } catch (e) { say(e.code === 'full' ? 'The stream already has 4 guests.' : 'Could not join: ' + e.message, true); stopAll(); }
  $('#stJoin').disabled = false; paint(); preview(); people();
}
function stopAll(msg) {
  if (ytS) { ytS.stop(); ytS = null; }
  role = null; clearInterval(beatT); if (peer) peer.end(); peer = null; prog.stop(); Object.keys(mids).forEach(k => delete mids[k]);
  voice.forEach(v => v.audio && v.audio.remove()); voice.clear(); if (msg) say(msg); paint(); preview(); people();
}
function vPaint() { const on = vIn(), b = $('#stVJoin'); b.textContent = on ? 'Leave the voice room' : '🎙️ Talk in the voice room'; b.classList.toggle('on', on); $('#stVMute').hidden = !on;
  $('#stVMute').textContent = (window.__vc && window.__vc.myMuted) ? 'Unmute in voice' : 'Mute in voice'; }
function paint() {
  const other = !role && lastLive; // someone else is live
  $('#stGo').textContent = role === 'lead' ? 'End stream' : role === 'guest' ? 'Leave the stream' : other ? 'Take over' : 'Go live';
  $('#stGo').classList.toggle('end', !!role); $('#stGo').classList.toggle('ghost', !!other);
  const elsewhere = other && (lastLive.hostUid === me || (lastLive.people || []).some(p => p.uid === me)); // this account is on the stream from another tab or computer
  $('#stJoin').hidden = !other || elsewhere; $('#stGo').hidden = (!isStaff && !role) || elsewhere;
  $('#stDot').classList.toggle('off', !role);
  const t = role ? Math.max(0, Math.floor((Date.now() - started) / 1000)) : 0, p = v => String(v).padStart(2, '0');
  $('#stState').textContent = role ? `${role === 'guest' ? 'ON STREAM' : 'LIVE'} ${p(Math.floor(t / 3600))}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}` : 'OFFLINE';
  const ban = $('#stBan');
  ban.hidden = !(other || role === 'guest');
  ban.textContent = role === 'guest' ? `You're on ${lastLive ? lastLive.host + "'s" : 'the'} stream. They pick the scenes and where your camera goes. Share your screen and it becomes the big picture.`
    : elsewhere ? 'You\'re already on the stream in another Studio tab or on another computer. Use that one, or close it, wait a minute and reload this page to go live from here.'
    : other ? `${lastLive.host || 'Someone'} is live right now. Press Join the stream to be on it with your camera, mic or screen.` : '';
  box.querySelectorAll('[data-sc]').forEach(b => { b.disabled = role === 'guest'; b.classList.toggle('on', b.dataset.sc === curScene()); });
  $('#stTitle').disabled = role === 'guest';
}

// "On stream": everyone's camera corner, hide, and whose screen is the big picture (the lead and the head admin can change it)
function people() {
  const wrap = $('#stPeople'), L = live() && lastLive ? withMe(lastLive) : null;
  wrap.hidden = !L;
  if (!L) return;
  const can = role === 'lead' || isHead, cams = Object.fromEntries((L.cams || []).map(c => [c.uid, c]));
  const dis = can ? '' : 'disabled', nm = Object.fromEntries((L.people || []).map(p => [p.uid, p.uid === me ? 'My' : p.name + "'s"]));
  const shares = []; (L.people || []).forEach(p => { const t = p.tracks || {}; if (t.screen) shares.push(p.uid); if (t.screen2) shares.push(p.uid + '#2'); });
  const lbl = k => { const [u, two] = k.split('#'); return `${nm[u] || ''} ${two ? '2nd screen' : 'screen'}`; };
  $('#stPl').innerHTML = (shares.length > 1 && !['split', 'stack', 'grid'].includes(L.lay) ? `<div class="st-pin">Big picture: <button type="button" data-pin="" class="${!L.pin ? 'on' : ''}" ${dis}>Last to share</button>${shares.map(k => `<button type="button" data-pin="${esc(k)}" class="${L.pin === k ? 'on' : ''}" ${dis}>${esc(lbl(k))}</button>`).join('')}</div>` : '')
    + (L.people || []).map(p => { const c = cams[p.uid], t = p.tracks || {};
      return `<div class="st-prow" data-u="${esc(p.uid)}"><b>${esc(p.uid === me ? p.name + ' (you)' : p.name)}</b>${p.lead ? '<small class="lr-hostt">LEAD</small>' : ''}
        <span class="st-icons">${t.cam ? '📷' : ''}${t.mic ? '🎙️' : ''}${t.screen ? `🖥️${L.main === p.uid && !L.split && !L.tiles ? '<em>big</em>' : ''}` : ''}${t.screen2 ? `🖥️²${L.main === p.uid + '#2' && !L.split && !L.tiles ? '<em>big</em>' : ''}` : ''}</span>
        ${c ? `<span class="st-corners">${Object.entries(CORNER_NAMES).map(([k, n]) => `<button type="button" data-cn="${k}" class="${c.corner === k && c.show ? 'on' : ''}" title="Camera in this corner" ${dis}>${n}</button>`).join('')}<button type="button" data-hide class="${c.show ? '' : 'on'}" title="Hide this camera" ${dis}>Hide</button></span>` : '<span class="st-corners"><small>no camera</small></span>'}
        ${can && !p.lead && p.uid !== me ? '<button type="button" class="btn ghost sm" data-kick>Remove</button>' : ''}</div>`; }).join('');
  if (!can) return;
  const act = async body => { try { const r = await api('layout', body); lastLive = r.live; preview(); people(); } catch (e) { say(e.message, true); } };
  $('#stPl').querySelectorAll('[data-pin]').forEach(b => b.onclick = () => act({ pin: b.dataset.pin || null }));
    $('#stPl').querySelectorAll('[data-cn]').forEach(b => b.onclick = () => act({ cam: { uid: b.closest('[data-u]').dataset.u, corner: b.dataset.cn, show: true } }));
  $('#stPl').querySelectorAll('[data-hide]').forEach(b => b.onclick = () => { const u = b.closest('[data-u]').dataset.u, c = cams[u]; act({ cam: { uid: u, show: !(c && c.show) } }); });
  $('#stPl').querySelectorAll('[data-kick]').forEach(b => b.onclick = async () => { if (!confirm('Take them off the stream?')) return; try { const r = await api('guest_kick', { uid: b.closest('[data-u]').dataset.u }); lastLive = r.live; preview(); people(); } catch (e) { say(e.message, true); } });
}

// every 3s: the stream's state (who's on, layout), plus the voice room: hear the members, mute or kick them
async function poll() {
  const r = await state(); if (!r || r.error) return;
  const sig = L => JSON.stringify(L && [L.people, L.cams, L.main, L.pin, L.scene, L.split, L.screens]), was = sig(lastLive);
  lastLive = r.live || null;
  { const k = $('#stKpi'); k.hidden = !(role && typeof r.watching === 'number'); if (!k.hidden) k.textContent = `👁 ${r.watching} watching`; }
  if (role === 'lead' && lastLive && lastLive.hostUid !== me) { stopAll('Someone else took over the stream.'); return; }
  if (role === 'guest' && !lastLive) { stopAll('The stream ended.'); return; }
  if (role === 'guest' && !(lastLive.people || []).some(p => p.uid === me)) { stopAll('The lead took you off the stream.'); return; }
  if (role && was !== sig(lastLive)) { preview(); people(); applyMute(); }
  paint();
  const list = (r.voice || []).filter(v => !v.me);
  $('#stVn').textContent = list.length ? `· ${list.length}` : '';
  const el = $('#stVoice');
  if (!list.length) { el.innerHTML = '<p class="note">Members who join voice show up here. You hear them, and they hear you through the stream.</p>'; }
  else { const inv = new Set(r.invites || []), onS = new Set(((lastLive && lastLive.people) || []).map(p => p.uid)), can = isStaff && (role === 'lead' || isHead) && lastLive;
    el.innerHTML = list.map(v => `<div class="st-vrow" data-u="${esc(v.uid)}"><span class="lr-av">${v.avatar ? `<img src="${esc(v.avatar)}" alt="">` : esc(v.name[0] || '?')}</span><b>${esc(v.name)}</b>${v.host ? '<small class="lr-hostt">HOST</small>' : ''}${v.muted ? '<small>muted</small>' : ''}${v.hostMuted ? '<small class="bad">muted by host</small>' : ''}
      ${can && !v.host && !onS.has(v.uid) ? `<button type="button" class="btn ghost sm" data-m="${inv.has(v.uid) ? 'uninvite' : 'invite'}" title="${inv.has(v.uid) ? 'Cancel the invite' : 'Let them join the stream with camera, mic or screen'}">${inv.has(v.uid) ? 'Invited ✕' : '🎥 Put on stream'}</button>` : ''}
      ${isStaff ? `<button type="button" class="btn ghost sm" data-m="${v.hostMuted ? 'unmute' : 'mute'}">${v.hostMuted ? 'Unmute' : 'Mute'}</button><button type="button" class="btn ghost sm" data-m="kick">Kick</button>` : ''}</div>`).join(''); }
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => { const u = b.closest('[data-u]').dataset.u, m = b.dataset.m; if (m === 'kick' && !confirm('Kick them from the voice room for an hour?')) return;
    if (m === 'invite' || m === 'uninvite') await api(m, { uid: u }).then(() => say(m === 'invite' ? 'Invited. They get a link to the Studio in their voice room panel.' : '')).catch(e => say(e.message, true));
    else await api('mod', { uid: u, act: m }).catch(e => say(e.message, true)); poll(); });
  vPaint();
  if (!live() || !peer || vIn()) { if (vIn() && voice.size) { voice.forEach(v => { v.audio && v.audio.remove(); if (v.mid && peer) peer.close([v.mid]); }); voice.clear(); } return; } /* in the voice room, it plays them already */
  // play new voices, drop the ones that left
  const want = new Map(list.map(v => [v.uid, v]));
  for (const [u, v] of voice) if (!want.has(u) || want.get(u).track !== v.track) { v.audio && v.audio.remove(); if (v.mid) peer.close([v.mid]); voice.delete(u); }
  const add = list.filter(v => !voice.has(v.uid) && v.sess && v.track);
  if (add.length) { add.forEach(v => voice.set(v.uid, { track: v.track }));
    const got = await peer.pull(add.map(v => ({ session: v.sess, name: v.track }))).catch(() => []);
    got.forEach(g => { const v = add.find(x => x.track === g.name); if (!v || !g.track) return; const a = new Audio(); a.autoplay = true; a.srcObject = new MediaStream([g.track]); document.body.append(a); a.play().catch(() => {}); voice.set(v.uid, { track: v.track, mid: g.mid, audio: a }); }); }
  list.forEach(v => { const x = voice.get(v.uid); if (x && x.audio) x.audio.muted = v.hostMuted; });
}

// ---- SEND TO YOUTUBE (J 8:38pm ET 17 Dec "i want a send to youtube"): assets/ytsend.js, functions/api/ytpush.js ----
let ytHas = false, ytWant = false, ytS = null, ytSt = { status: 'off', msg: '' }, ytEdit = false;
const ytTracks = () => [S.mic, S.sys, ...[...prog.audio.values()].map(a => a && a.srcObject && a.srcObject.getAudioTracks()[0])].filter(Boolean);
async function ytGo() {
  if (ytS || role !== 'lead') return;
  const sp = await ytSupport(); if (!sp.ok) { ytWant = false; ytSt = { status: 'error', msg: sp.why }; ytPaint(); return; }
  ytS = ytStart({ box: $('#stStage'), tracks: ytTracks, on: st => { ytSt = st; if (st.status === 'off' || st.status === 'error') { ytS = null; if (st.status === 'error') ytWant = false; } ytPaint(); } });
  ytPaint();
}
function ytStop() { ytWant = false; if (ytS) ytS.stop(); ytS = null; ytPaint(); }
function ytPaint() {
  const el = $('#stYt'); if (!el) return;
  const help = '<p class="note">In YouTube: Go live, then Stream, then Select stream key, then <b>Create new stream key</b> and pick <b>HLS</b>. Copy the <b>Stream URL</b> (it starts with https) and paste it here. It is saved on the site only and never shown again.</p>';
  if (!ytHas || ytEdit) {
    el.innerHTML = isHead ? `${help}<div class="st-src"><input type="password" id="stYtUrl" autocomplete="off" placeholder="Paste the HLS Stream URL" aria-label="YouTube HLS stream URL"><button type="button" class="btn sm" id="stYtSave">Save</button></div>${ytHas ? '<button type="button" class="btn ghost sm" id="stYtCancel">Cancel</button>' : ''}`
      : '<p class="note">The head admin needs to save a YouTube stream URL here first.</p>';
    const sv = $('#stYtSave'); if (sv) sv.onclick = async () => { const url = $('#stYtUrl').value.trim(); if (!url) return;
      try { await api('yt_key', { url }); ytHas = true; ytEdit = false; say('YouTube stream URL saved.'); } catch (e) { say(e.code === 'ytkey' ? 'That doesn\'t look like a YouTube HLS Stream URL.' : e.message, true); } ytPaint(); };
    const cc = $('#stYtCancel'); if (cc) cc.onclick = () => { ytEdit = false; ytPaint(); };
    return;
  }
  const on = !!ytS, st = ytSt.status;
  const line = on ? (st === 'live' ? `● Sending to YouTube${ytSt.kbps ? ` · ${(ytSt.kbps / 1000).toFixed(1)} Mbps` : ''}${ytSt.behind > 1 ? ` · ${ytSt.behind} pieces waiting (slow upload)` : ''}` : 'Starting…') : ytWant ? 'Starts when you go live.' : 'Off';
  el.innerHTML = `<div class="st-vbtns"><button type="button" class="btn ${on || ytWant ? '' : 'ghost'} sm" id="stYtGo">${on ? '■ Stop YouTube' : ytWant ? 'Cancel' : role === 'lead' ? '▶ Send to YouTube' : '▶ Send to YouTube when live'}</button>${isHead ? '<button type="button" class="btn ghost sm" id="stYtKey">Change key</button>' : ''}</div>
    <p class="note st-yts ${on && st === 'live' ? 'ok' : ''}">${esc(line)}</p>${ytSt.msg ? `<p class="note ${st === 'error' ? 'bad' : ''}">${esc(ytSt.msg)}</p>` : ''}
    <p class="note">This tab mixes what members see (with everyone's sound, not the voice room) and sends it to YouTube. YouTube runs about 10 to 20 seconds behind. Keep this window open; it can sit behind other windows.</p>`;
  $('#stYtGo').onclick = () => { if (ytS || ytWant) { ytStop(); return; } ytWant = true; ytSt = { status: 'off', msg: '' }; if (role === 'lead') ytGo(); else ytPaint(); };
  const k = $('#stYtKey'); if (k) k.onclick = () => { ytEdit = true; ytPaint(); };
}

export async function start() {
  const r = await state();
  if (r.error === 'signin') { box.innerHTML = '<p class="note">Log in first.</p>'; return; }
  if (!r.me || !(r.me.host || r.me.invited)) { box.innerHTML = '<p class="note">The studio is for the head admin and employees, and for members the host invites on stream.</p>'; return; }
  me = r.me.uid; isHead = !!r.me.head; isStaff = !!r.me.host; lastLive = r.live || null;
  ui(); stg = stage($('#stStage')); mountChat($('#stChat'), { title: 'Live chat' });
  // J 8:46pm ET 17 Dec "stream as big as it can be ... settings below ... a collapsable live chat on the right"
  const chatSet = c => { $('#stGrid').classList.toggle('nochat', c); $('#stChatT b').textContent = c ? 'Chat' : 'Hide chat'; try { localStorage.setItem('oneind_studio_chat', c ? '0' : '1'); } catch { /* private */ } };
  chatSet(localStorage.getItem('oneind_studio_chat') === '0'); $('#stChatT').onclick = () => chatSet(!$('#stGrid').classList.contains('nochat'));
  if (!isStaff) { box.querySelector('.st-scenes').hidden = true; $('#stScNote').hidden = true; }
  else { ytHas = !!r.me.yt; $('#stYtG').hidden = false; ytPaint(); }
  $('#stVJoin').onclick = async () => { if (vIn()) await vLeave(false); else { if (!S.mic) { say('Pick a microphone first.', true); return; } await vJoin(S.mic); } vPaint(); poll(); };
  $('#stVMute').onclick = async () => { await vMute(); vPaint(); };
  prog = new Program(stg, () => peer, { me, local: () => S, sys: false }); prog.unmute(); /* the studio hears the others on stream, never its own mic or screen sound */
  if (!r.setup) say('Not switched on yet: RTC_APP_ID and RTC_APP_SECRET need adding in Cloudflare (Settings > Variables and Secrets). You can still test your camera, mic and scenes here.', true);
  $('#stCamSel').onchange = setCam; $('#stMicSel').onchange = setMic; $('#stScr').onclick = toggleScreen; $('#stScr2').onclick = toggleScreen2;
  $('#stMute').onclick = () => { muted = !muted; applyMute(); };
  $('#stAuto').onchange = e => { autoMute = e.target.checked; applyMute(); };
  // sound settings remembered per browser (J 8:12pm ET 17 Dec)
  try { const sv = JSON.parse(localStorage.getItem('oneind_studio_snd3') || 'null'); if (sv) { snd = SOUND_MODES[sv.mode] ? sv.mode : 'discord'; phones = !!sv.phones; gateDb = Math.max(4, Math.min(20, +sv.sens || 10)); } } catch { /* none */ }
  const gateUi = () => { $('#stGateW').hidden = !(snd === 'gate' || snd === 'discord'); $('#stGate').value = gateDb; $('#stGateV').textContent = `${gateDb} · right cuts more background, left if words get cut`; };
  $('#stSnd').value = snd; $('#stPhones').checked = phones; gateUi();
  const saveSnd = () => { try { localStorage.setItem('oneind_studio_snd3', JSON.stringify({ mode: snd, phones, sens: gateDb })); } catch { /* private */ } gateUi(); setMic(); };
  $('#stSnd').onchange = e => { snd = e.target.value; saveSnd(); };
  $('#stGate').oninput = e => { gateDb = +e.target.value; if (micSens) micSens(gateDb); $('#stGateV').textContent = `${gateDb} · right cuts more background, left if words get cut`; };
  $('#stGate').onchange = () => { try { localStorage.setItem('oneind_studio_snd3', JSON.stringify({ mode: snd, phones, sens: gateDb })); } catch { /* private */ } };
  $('#stPhones').onchange = e => { phones = e.target.checked; saveSnd(); };
  // hear yourself exactly as members will (wear headphones for this)
  $('#stHear').onclick = () => { if (hearA) { hearA.remove(); hearA = null; $('#stHear').classList.remove('on'); $('#stHear').textContent = '🎧 Hear my mic'; return; }
    if (!S.mic) return; hearA = new Audio(); hearA.srcObject = new MediaStream([S.mic]); hearA.play().catch(() => {}); document.body.append(hearA); $('#stHear').classList.add('on'); $('#stHear').textContent = 'Stop hearing'; };
  box.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => pickScene(b.dataset.sc));
  $('#stGo').onclick = goLive; $('#stJoin').onclick = joinStream;
  $('#stTitle').onchange = () => role === 'lead' && api('scene', { title: $('#stTitle').value }).catch(() => {});
  pickScene('soon'); paint();
  setInterval(() => { paint(); const l = $('#stLvl'); if (l) l.style.width = Math.min(100, (lvl ? lvl() : 0) * 260) + '%'; }, 250);
  setInterval(poll, 3000); poll();
  addEventListener('beforeunload', e => { if (live()) { e.preventDefault(); e.returnValue = ''; } });
  addEventListener('pagehide', () => { if (role === 'guest') fetch('/api/rtc', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{"a":"guest_leave"}' }); });
  await devices().catch(() => say('Allow camera and microphone in the browser to use them.', true));
}
start();
