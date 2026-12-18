// LIVE ROOM, member side (J 7:29pm ET 17 Dec): our own stream (under a second of delay) + a voice room, on the Livestream page.
// Shown instead of the YouTube player while the host is live from the Studio. mount() returns a stop function.
import { api, state, esc, uid8, Peer, meter, stage, Program, cleanMic, micOpts } from './rtc.js?v=5';

export function mount(el, first, onEnd, opt = {}) {
  const PAGE = opt.page || 'live', MINI = !!opt.mini; // mini = stream only, inside the Dashboard's stream box (J 7:58pm ET 17 Dec)
  let dead = false, peer = null, L = null, loud = false, inVoice = false, mic = null, micMid = null, myMuted = false, ptt = false, hostMuted = false;
  const voice = new Map(); // uid -> { track, mid, audio, lvl }
  el.innerHTML = `<div class="lr${MINI ? ' mini' : ''}">
    <div class="lr-head"><span class="lvdot"><i></i>LIVE</span><b class="lr-title"></b><span class="lr-time"></span><span class="hmsp"></span><button type="button" class="btn ghost sm lr-fs" title="Full screen">⤢ Full screen</button></div>
    <div class="lr-grid"><div class="lr-wrap"><div class="lr-st"></div><button type="button" class="lvsnd lr-snd" hidden>🔊 Tap for sound</button><p class="lr-wait">Connecting…</p>
      <label class="lr-vol" title="Stream volume"><button type="button" class="lr-vmute" aria-label="Mute the stream">🔊</button><input type="range" min="0" max="100" step="1" aria-label="Stream volume"></label></div>
      <aside class="lr-vc"><div class="lr-vh"><b>Voice room</b><small class="lr-vn"></small></div>
        <div class="lr-vl"></div>
        <div class="lr-vb"><button type="button" class="btn sm lr-join">🎙️ Join voice</button><button type="button" class="btn ghost sm lr-mute" hidden>Mute</button><button type="button" class="btn ghost sm lr-ptt" hidden title="Hold to talk (or hold the space bar)">Hold to talk</button><button type="button" class="btn ghost sm lr-leave" hidden>Leave</button></div>
        <label class="lr-opt"><input type="checkbox" class="lr-hear" checked> Hear the voice room</label>
        <p class="lr-vmsg note" hidden></p></aside></div></div>`;
  const q = s => el.querySelector(s), st = stage(q('.lr-st'));
  const prog = new Program(st, () => ensurePeer(), { box: el });
  // stream volume (J 8:00pm ET 17 Dec "have the option for the members to control the volume"), remembered per browser
  const VK = 'oneind_room_vol'; let vol = 1, vmuted = false; try { const sv = JSON.parse(localStorage.getItem(VK) || 'null'); if (sv) { vol = sv.v; vmuted = !!sv.m; } } catch { /* none */ }
  const vr = q('.lr-vol input'), vb = q('.lr-vmute');
  const applyVol = save => { vr.value = Math.round(vol * 100); vr.style.setProperty('--p', (vmuted ? 0 : vol * 100) + '%'); vb.textContent = vmuted || vol === 0 ? '🔇' : vol < .5 ? '🔉' : '🔊'; prog.setVolume(vmuted ? 0 : vol);
    if (save) try { localStorage.setItem(VK, JSON.stringify({ v: vol, m: vmuted })); } catch { /* private */ } };
  vr.oninput = () => { vol = vr.value / 100; vmuted = false; if (!loud) sound(); applyVol(true); };
  vb.onclick = () => { vmuted = !vmuted; if (!loud) sound(); applyVol(true); }; applyVol(false);
  const vmsg = t => { const m = q('.lr-vmsg'); m.hidden = !t; m.textContent = t || ''; };
  const sound = () => { loud = true; q('.lr-snd').hidden = true; voice.forEach(v => v.audio && v.audio.play().catch(() => {})); prog.unmute(); };
  q('.lr-snd').onclick = sound;
  q('.lr-fs').onclick = () => { const w = q('.lr-wrap'); document.fullscreenElement ? document.exitFullscreen() : w.requestFullscreen && w.requestFullscreen(); };
  const ensurePeer = () => { if (!peer) { peer = new Peer(); peer.onstate = s => { if (s === 'failed' && !dead) { restart(); } }; } return peer; };
  const restart = () => { try { peer && peer.end(); } catch { /* */ } peer = null; prog.stop(); voice.forEach(v => v.audio && v.audio.remove()); voice.clear(); if (inVoice) leave(true); };

  // everyone on stream: pull what the stage needs (the program does the bookkeeping)
  async function pullStream() {
    if (!L) return;
    await prog.update(L);
    const vid = [...prog.shown.keys()].some(k => /:(screen|cam)$/.test(k));
    q('.lr-wait').hidden = vid; if (!loud) q('.lr-snd').hidden = !prog.needsTap();
  }
  const paint = () => {
    if (!L) return; q('.lr-title').textContent = L.title || ''; st.scene(L.scene || 'live', L.title, L.scene === 'soon' ? 'We start in a moment' : L.scene === 'brb' ? 'Stay here, we\'ll be right back' : '');
    const t = Math.max(0, Math.floor(Date.now() / 1000 - (L.started || 0))), p = v => String(v).padStart(2, '0');
    q('.lr-time').textContent = `${p(Math.floor(t / 3600))}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}`;
  };

  // voice room
  async function syncVoice(list, me) {
    const others = list.filter(v => !v.me && v.sess && v.track);
    q('.lr-vn').textContent = list.length ? `${list.length} in voice` : '';
    const mine = list.find(v => v.me);
    if (inVoice && !mine) { leave(true); vmsg('You were removed from the voice room.'); }
    hostMuted = !!(mine && mine.hostMuted); applyMic();
    q('.lr-vl').innerHTML = list.length ? list.map(v => `<div class="lr-vrow${v.me ? ' me' : ''}" data-u="${esc(v.uid)}"><span class="lr-av">${v.avatar ? `<img src="${esc(v.avatar)}" alt="">` : esc((v.name || '?')[0])}</span><b>${esc(v.name)}${v.me ? ' (you)' : ''}</b>${v.host ? '<small class="lr-hostt">HOST</small>' : ''}${v.muted || v.hostMuted ? '<small>🔇</small>' : ''}</div>`).join('') : '<p class="note">Nobody is talking yet. Join voice to talk with the host and the room.</p>';
    if (!q('.lr-hear').checked && !inVoice) { voice.forEach(v => { v.audio && v.audio.remove(); if (v.mid && peer) peer.close([v.mid]); }); voice.clear(); return; }
    const want = new Map(others.map(v => [v.uid, v]));
    for (const [u, v] of voice) if (!want.has(u) || want.get(u).track !== v.track) { v.audio && v.audio.remove(); if (v.mid && peer) peer.close([v.mid]); voice.delete(u); }
    const add = others.filter(v => !voice.has(v.uid));
    if (add.length) { add.forEach(v => voice.set(v.uid, { track: v.track }));
      const got = await ensurePeer().pull(add.map(v => ({ session: v.sess, name: v.track }))).catch(() => []);
      got.forEach(g => { const v = add.find(x => x.track === g.name); if (!v || !g.track) { if (v) voice.delete(v.uid); return; } const s = new MediaStream([g.track]), a = new Audio(); a.autoplay = true; a.srcObject = s; el.append(a); if (loud) a.play().catch(() => {}); voice.set(v.uid, { track: v.track, mid: g.mid, audio: a, lvl: meter(s) }); }); }
    others.forEach(v => { const x = voice.get(v.uid); if (x && x.audio) x.audio.muted = v.hostMuted || v.muted; });
  }
  const applyMic = () => { if (mic) mic.enabled = inVoice && !hostMuted && (ptt ? pttDown : !myMuted); const b = q('.lr-mute'); b.textContent = myMuted ? 'Unmute' : 'Mute'; b.classList.toggle('on', myMuted); };
  let pttDown = false, myLvl = null;
  async function join() {
    vmsg(''); q('.lr-join').disabled = true;
    try {
      const cm = await cleanMic(await navigator.mediaDevices.getUserMedia({ audio: micOpts('', 'rnnoise') }), 'rnnoise'); /* Discord-style noise cleanup */
      mic = cm.track; mic._stop = cm.stop; myLvl = meter(cm.stream);
      const name = 'v-' + uid8(); [micMid] = await ensurePeer().push([{ track: mic, name }]);
      const r = await api('voice_join', { session: peer.session, track: name, mid: micMid, muted: myMuted });
      inVoice = true; sound(); applyMic(); await syncVoice(r.voice || [], true);
    } catch (e) { vmsg(e.code === 'kicked' ? 'The host removed you from the voice room for now.' : e.code === 'full' ? 'The voice room is full right now.' : e.name === 'NotAllowedError' ? 'Allow the microphone in your browser to join.' : 'Could not join voice: ' + e.message); if (mic) (mic._stop || (() => mic.stop()))(); mic = null; }
    q('.lr-join').disabled = false; vbtns();
  }
  async function leave(quiet) {
    inVoice = false; if (mic) { (mic._stop || (() => mic.stop()))(); mic = null; } if (micMid && peer) peer.close([micMid]); micMid = null; myLvl = null;
    if (!quiet) await api('voice_leave').catch(() => {}); vbtns();
  }
  const vbtns = () => { q('.lr-join').hidden = inVoice; ['.lr-mute', '.lr-ptt', '.lr-leave'].forEach(s => { q(s).hidden = !inVoice; }); };
  q('.lr-join').onclick = join; q('.lr-leave').onclick = () => leave(false);
  q('.lr-mute').onclick = async () => { myMuted = !myMuted; ptt = false; q('.lr-ptt').classList.remove('on'); applyMic(); await api('voice_mute', { muted: myMuted }).catch(() => {}); };
  const pd = v => { if (!inVoice) return; ptt = true; pttDown = v; q('.lr-ptt').classList.toggle('on', v); applyMic(); };
  const ptb = q('.lr-ptt'); ptb.onpointerdown = () => pd(true); ptb.onpointerup = ptb.onpointerleave = () => pd(false);
  const kd = e => { if (e.code === 'Space' && inVoice && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); if (!e.repeat) pd(true); } };
  const ku = e => { if (e.code === 'Space' && inVoice && ptt) { e.preventDefault(); pd(false); } };
  addEventListener('keydown', kd); addEventListener('keyup', ku);

  // speaking rings
  const ringT = setInterval(() => { voice.forEach((v, u) => { const r = el.querySelector(`.lr-vrow[data-u="${CSS.escape(u)}"]`); if (r) r.classList.toggle('talk', !!(v.lvl && v.lvl() > .08)); });
    const me = el.querySelector('.lr-vrow.me'); if (me) me.classList.toggle('talk', !!(myLvl && mic && mic.enabled && myLvl() > .08)); paint(); }, 150);

  const tick = async r => {
    if (dead) return;
    if (!r || r.error) return;
    if (!r.live) { stop(); onEnd && onEnd(); return; }
    L = r.live; paint(); await pullStream().catch(() => {}); if (!MINI) await syncVoice(r.voice || []).catch(() => {});
  };
  const poll = setInterval(async () => { if (document.body.dataset.page !== PAGE || !el.isConnected) { stop(); return; } tick(await state()); }, 2000); /* leaving the page leaves the room */
  tick(first);
  function stop() { if (dead) return; dead = true; clearInterval(poll); clearInterval(ringT); removeEventListener('keydown', kd); removeEventListener('keyup', ku); if (inVoice) api('voice_leave').catch(() => {}); if (mic) (mic._stop || (() => mic.stop()))(); prog.stop(); try { peer && peer.end(); } catch { /* */ } el.querySelectorAll('audio').forEach(a => a.remove()); }
  addEventListener('pagehide', () => { if (inVoice) navigator.sendBeacon && fetch('/api/rtc', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{"a":"voice_leave"}' }); });
  return stop;
}
