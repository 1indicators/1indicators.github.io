// STUDIO (J 7:29pm ET 17 Dec): go live straight from the browser. Camera + mic + screen share, scenes, voice room moderation.
// Head admin and employees only. Members watch on the Livestream page (assets/liveroom.js).
import { api, state, esc, uid8, Peer, meter, stage, SCENE_NAMES } from './rtc.js?v=1';

const $ = s => document.querySelector(s);
const box = $('#studio');
const S = { cam: null, mic: null, screen: null, sys: null }; // local MediaStreamTracks
const names = {}, mids = {};
let peer = null, live = false, scene = 'soon', started = 0, beatT = 0, voiceT = 0, muted = false, autoMute = true;
const voice = new Map(); // uid -> { mid, audio, row }

const ui = () => {
  box.innerHTML = `<div class="st-top"><span class="st-dot off" id="stDot"><i></i><b id="stState">OFFLINE</b></span><input id="stTitle" maxlength="80" value="The Morning Breakdown" aria-label="Stream title">
      <button class="btn" id="stGo" type="button">Go live</button></div>
    <div class="st-grid">
      <div class="st-main"><div id="stStage"></div>
        <div class="st-scenes" role="group" aria-label="Scenes">${Object.entries(SCENE_NAMES).map(([k, n]) => `<button type="button" data-sc="${k}">${n}</button>`).join('')}</div>
        <p class="note">Members see the scene you pick right away. Be right back and Starting soon cover the screen with a card; your mic mutes on those unless you untick the box below.</p></div>
      <aside class="st-side">
        <h4>Sources</h4>
        <div class="st-src"><label>Camera</label><select id="stCamSel"><option value="">Off</option></select></div>
        <div class="st-src"><label>Microphone</label><select id="stMicSel"><option value="">Off</option></select><button type="button" class="btn ghost sm" id="stMute">Mute</button></div>
        <div class="st-meter"><i id="stLvl"></i></div>
        <div class="st-src"><label>Screen</label><button type="button" class="btn ghost sm" id="stScr">Share screen</button></div>
        <label class="st-chk"><input type="checkbox" id="stAuto" checked> Mute my mic on Be right back / Starting soon</label>
        <h4>Voice room <small id="stVn"></small></h4>
        <div id="stVoice" class="st-voice"><p class="note">Members who join voice show up here. You hear them, and they hear you through the stream.</p></div>
        <p class="lvmsg" id="stMsg" hidden></p>
      </aside></div>`;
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

let stg;
const preview = () => { stg.set({ screen: S.screen ? new MediaStream([S.screen]) : null, cam: S.cam ? new MediaStream([S.cam]) : null }); stg.scene(scene, $('#stTitle').value); };

// send a source: first time = push a new track; later = swap what the same track carries
async function send(kind, track) {
  if (!live) return;
  if (mids[kind]) { await peer.swap(mids[kind], track); }
  else if (track) { const n = kind + '-' + uid8(); const [m] = await peer.push([{ track, name: n }]); mids[kind] = m; names[kind] = n; }
  await api('tracks', { session: peer.session, tracks: trackNames() });
}
const trackNames = () => Object.fromEntries(Object.keys(S).map(k => [k, S[k] && names[k] ? names[k] : null]));

async function setCam() {
  const id = $('#stCamSel').value; if (S.cam) S.cam.stop(); S.cam = null;
  if (id) try { S.cam = (await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: id }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } })).getVideoTracks()[0]; } catch { say('That camera could not start. Is another app using it?', true); }
  preview(); await send('cam', S.cam).catch(e => say('Camera: ' + e.message, true));
}
let lvl = null;
async function setMic() {
  const id = $('#stMicSel').value; if (S.mic) S.mic.stop(); S.mic = null; lvl = null;
  if (id) try { const st = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: id }, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); S.mic = st.getAudioTracks()[0]; lvl = meter(st); } catch { say('That microphone could not start.', true); }
  applyMute(); await send('mic', S.mic).catch(e => say('Mic: ' + e.message, true));
}
const applyMute = () => { const off = muted || (autoMute && (scene === 'brb' || scene === 'soon')); if (S.mic) S.mic.enabled = !off; const b = $('#stMute'); b.textContent = muted ? 'Unmute' : 'Mute'; b.classList.toggle('on', muted); };
async function toggleScreen() {
  if (S.screen) { S.screen.stop(); S.screen = null; if (S.sys) { S.sys.stop(); S.sys = null; } }
  else try {
    const st = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 }, width: { ideal: 1920 } }, audio: true });
    S.screen = st.getVideoTracks()[0]; S.screen.contentHint = 'detail'; S.sys = st.getAudioTracks()[0] || null;
    S.screen.onended = () => { if (S.screen) toggleScreen(); };
  } catch { return; }
  $('#stScr').textContent = S.screen ? 'Stop sharing' : 'Share screen'; $('#stScr').classList.toggle('on', !!S.screen);
  preview(); await send('screen', S.screen).catch(e => say('Screen: ' + e.message, true)); if (live) await send('sys', S.sys).catch(() => {});
}

async function pickScene(s) {
  scene = s; box.querySelectorAll('[data-sc]').forEach(b => b.classList.toggle('on', b.dataset.sc === s)); applyMute(); preview();
  if (live) await api('scene', { scene: s }).catch(e => say(e.message, true));
}

async function goLive() {
  if (live) { if (!confirm('End the stream for everyone?')) return; await api('end').catch(() => {}); stopAll(); return; }
  if (!S.cam && !S.screen) { say('Turn on a camera or share your screen first.', true); return; }
  say('Going live…'); $('#stGo').disabled = true;
  try {
    peer = new Peer(); peer.onstate = st => { if (st === 'failed' && live) say('The connection dropped. End the stream and go live again.', true); };
    const list = Object.entries(S).filter(([, t]) => t).map(([k, t]) => { names[k] = k + '-' + uid8(); return { k, track: t, name: names[k] }; });
    const m = await peer.push(list.map(x => ({ track: x.track, name: x.name }))); list.forEach((x, i) => { mids[x.k] = m[i]; });
    await api('go_live', { session: peer.session, tracks: trackNames(), scene, title: $('#stTitle').value });
    live = true; started = Date.now(); say('');
    beatT = setInterval(() => api('scene', {}).catch(() => {}), 15000);
  } catch (e) { say(e.code === 'setup' ? 'The live room is not switched on yet: RTC_APP_ID and RTC_APP_SECRET need adding in Cloudflare.' : 'Could not go live: ' + e.message, true); stopAll(); }
  $('#stGo').disabled = false; paint();
}
function stopAll() { live = false; clearInterval(beatT); if (peer) peer.end(); peer = null; Object.keys(mids).forEach(k => delete mids[k]); voice.forEach(v => v.audio && v.audio.remove()); voice.clear(); paint(); }
function paint() {
  $('#stGo').textContent = live ? 'End stream' : 'Go live'; $('#stGo').classList.toggle('end', live);
  $('#stDot').classList.toggle('off', !live);
  const t = live ? Math.floor((Date.now() - started) / 1000) : 0, p = v => String(v).padStart(2, '0');
  $('#stState').textContent = live ? `LIVE ${p(Math.floor(t / 3600))}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}` : 'OFFLINE';
}

// voice room: hear the members, mute or kick them
async function voicePoll() {
  const r = await state(); if (!r || r.error) return;
  const list = (r.voice || []).filter(v => !v.me);
  $('#stVn').textContent = list.length ? `· ${list.length}` : '';
  const el = $('#stVoice');
  if (!list.length) { el.innerHTML = '<p class="note">Members who join voice show up here. You hear them, and they hear you through the stream.</p>'; }
  else el.innerHTML = list.map(v => `<div class="st-vrow" data-u="${esc(v.uid)}"><span class="lr-av">${v.avatar ? `<img src="${esc(v.avatar)}" alt="">` : esc(v.name[0] || '?')}</span><b>${esc(v.name)}</b>${v.muted ? '<small>muted</small>' : ''}${v.hostMuted ? '<small class="bad">muted by host</small>' : ''}
      <button type="button" class="btn ghost sm" data-m="${v.hostMuted ? 'unmute' : 'mute'}">${v.hostMuted ? 'Unmute' : 'Mute'}</button><button type="button" class="btn ghost sm" data-m="kick">Kick</button></div>`).join('');
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => { const u = b.closest('[data-u]').dataset.u; if (b.dataset.m === 'kick' && !confirm('Kick them from the voice room for an hour?')) return; await api('mod', { uid: u, act: b.dataset.m }).catch(e => say(e.message, true)); voicePoll(); });
  if (!live || !peer) return;
  // play new voices, drop the ones that left
  const want = new Map(list.map(v => [v.uid, v]));
  for (const [u, v] of voice) if (!want.has(u) || want.get(u).track !== v.track) { v.audio && v.audio.remove(); if (v.mid) peer.close([v.mid]); voice.delete(u); }
  const add = list.filter(v => !voice.has(v.uid) && v.sess && v.track);
  if (add.length) { add.forEach(v => voice.set(v.uid, { track: v.track }));
    const got = await peer.pull(add.map(v => ({ session: v.sess, name: v.track }))).catch(() => []);
    got.forEach(g => { const v = add.find(x => x.track === g.name); if (!v || !g.track) return; const a = new Audio(); a.autoplay = true; a.srcObject = new MediaStream([g.track]); document.body.append(a); a.play().catch(() => {}); voice.set(v.uid, { track: v.track, mid: g.mid, audio: a }); }); }
  list.forEach(v => { const x = voice.get(v.uid); if (x && x.audio) x.audio.muted = v.hostMuted; });
}

export async function start() {
  const r = await state();
  if (r.error === 'signin') { box.innerHTML = '<p class="note">Log in first.</p>'; return; }
  if (!r.me || !r.me.host) { box.innerHTML = '<p class="note">The studio is for the head admin and employees.</p>'; return; }
  ui(); stg = stage($('#stStage'));
  if (!r.setup) say('Not switched on yet: RTC_APP_ID and RTC_APP_SECRET need adding in Cloudflare (Settings > Variables and Secrets). You can still test your camera, mic and scenes here.', true);
  if (r.live) say('A stream is already marked live (maybe from another tab). Going live here takes it over.');
  $('#stCamSel').onchange = setCam; $('#stMicSel').onchange = setMic; $('#stScr').onclick = toggleScreen;
  $('#stMute').onclick = () => { muted = !muted; applyMute(); };
  $('#stAuto').onchange = e => { autoMute = e.target.checked; applyMute(); };
  box.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => pickScene(b.dataset.sc));
  $('#stGo').onclick = goLive;
  $('#stTitle').onchange = () => live && api('scene', { title: $('#stTitle').value }).catch(() => {});
  pickScene('soon');
  setInterval(() => { paint(); const l = $('#stLvl'); if (l) l.style.width = Math.min(100, (lvl ? lvl() : 0) * 260) + '%'; }, 120);
  voiceT = setInterval(voicePoll, 3000); voicePoll();
  addEventListener('beforeunload', e => { if (live) { e.preventDefault(); e.returnValue = ''; } });
  await devices().catch(() => say('Allow camera and microphone in the browser to use them.', true));
}
start();
