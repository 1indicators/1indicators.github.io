// LIVE ROOM, member side (J 7:29pm ET 17 Dec): our own stream (under a second of delay), with the site's live chat and the voice room beside it.
// Shown instead of the YouTube player while the host is live from the Studio. mount() returns a stop function.
import { stage, Program, Peer, state } from './rtc.js?v=23';
import { mountVoice, setSkip, setWatch, unlock } from './voice.js?v=16';
import { mount as mountChat } from './livechat.js?v=10';

export function mount(el, first, onEnd, opt = {}) {
  const PAGE = opt.page || 'live', MINI = !!opt.mini; // mini = stream only, inside the Dashboard's stream box (J 7:58pm ET 17 Dec)
  let dead = false, peer = null, L = null, loud = false;
  const TK = 'oneind_room_side'; let side = 'chat'; try { side = localStorage.getItem(TK) === 'voice' ? 'voice' : 'chat'; } catch { /* default */ }
  el.innerHTML = `<div class="lr${MINI ? ' mini' : ''}">
    <div class="lr-head"><span class="lvdot"><i></i>LIVE</span><b class="lr-title"></b><span class="lr-time"></span><span class="hmsp"></span><button type="button" class="btn ghost sm lr-fs" title="Full screen">⤢ Full screen</button></div>
    <div class="lr-grid"><div class="lr-wrap"><div class="lr-st"></div><button type="button" class="lvsnd lr-snd" hidden>🔊 Tap for sound</button><p class="lr-wait">Connecting…</p>
      <label class="lr-vol" title="Stream volume"><button type="button" class="lr-vmute" aria-label="Mute the stream">🔊</button><input type="range" min="0" max="100" step="1" aria-label="Stream volume"></label></div>
      ${MINI ? '' : `<aside class="lr-vc"><div class="lr-tabs" role="tablist"><button type="button" role="tab" data-s="chat">💬 Stream chat</button><button type="button" role="tab" data-s="voice">🎙️ Voice room <small class="lr-tn"></small></button></div>
        <div class="lr-pane" data-s="chat"></div><div class="lr-pane" data-s="voice"></div><div class="lr-vbar"></div></aside>`}</div></div>`;
  const q = s => el.querySelector(s), st = stage(q('.lr-st'));
  const prog = new Program(st, () => ensurePeer(), { box: el });
  // the people on the stream are heard through it, so their voice-room mic is skipped (no echo)
  const watching = () => !dead && (document.body.dataset.page === PAGE || !!opt.floating?.());
  setWatch(watching); /* voices put on the stream play while you watch */
  setSkip(() => new Set(L && watching() ? (L.people || []).map(p => p.uid) : []));
  if (!MINI) {
    const stopC = mountChat(q('.lr-pane[data-s=chat]'), { page: PAGE }), stopV = mountVoice(q('.lr-pane[data-s=voice]')), stopB = mountVoice(q('.lr-vbar'), { bar: true, onCount: n => { q('.lr-tn').textContent = n ? n : ''; } }); /* J 1:23am ET 18 Dec: the voice room is always on for members */
    el._side = [stopC, stopV, stopB]; q('.lr-vbar').onclick = e => { if (!e.target.closest('button')) pick('voice'); };
    const pick = s2 => { side = s2; el.querySelectorAll('.lr-tabs button').forEach(b => { b.classList.toggle('on', b.dataset.s === side); b.setAttribute('aria-selected', b.dataset.s === side); }); el.querySelectorAll('.lr-pane').forEach(p => { p.hidden = p.dataset.s !== side; }); q('.lr-vbar').hidden = side === 'voice'; try { localStorage.setItem(TK, side); } catch { /* private */ } };
    el.querySelectorAll('.lr-tabs button').forEach(b => b.onclick = () => pick(b.dataset.s)); pick(side);
  }
  // stream volume (J 8:00pm ET 17 Dec "have the option for the members to control the volume"), remembered per browser
  const VK = 'oneind_room_vol'; let vol = 1, vmuted = false; try { const sv = JSON.parse(localStorage.getItem(VK) || 'null'); if (sv) { vol = sv.v; vmuted = !!sv.m; } } catch { /* none */ }
  const vr = q('.lr-vol input'), vb = q('.lr-vmute');
  const applyVol = save => { vr.value = Math.round(vol * 100); vr.style.setProperty('--p', (vmuted ? 0 : vol * 100) + '%'); vb.textContent = vmuted || vol === 0 ? '🔇' : vol < .5 ? '🔉' : '🔊'; prog.setVolume(vmuted ? 0 : vol);
    if (save) try { localStorage.setItem(VK, JSON.stringify({ v: vol, m: vmuted })); } catch { /* private */ } };
  vr.oninput = () => { vol = vr.value / 100; vmuted = false; if (!loud) sound(); applyVol(true); };
  vb.onclick = () => { vmuted = !vmuted; if (!loud) sound(); applyVol(true); }; applyVol(false);
  const sound = () => { loud = true; q('.lr-snd').hidden = true; prog.unmute(); unlock(); };
  q('.lr-snd').onclick = sound;
  q('.lr-fs').onclick = () => { const w = q('.lr-wrap'); document.fullscreenElement ? document.exitFullscreen() : w.requestFullscreen && w.requestFullscreen(); };
  const ensurePeer = () => { if (!peer) { peer = new Peer(); peer.onstate = s => { if (s === 'failed' && !dead) { try { peer.end(); } catch { /* */ } peer = null; prog.stop(); } }; } return peer; };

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
  const clock = setInterval(paint, 1000);
  const tick = async r => {
    if (dead) return;
    if (!r || r.error) return;
    if (!r.live) { stop(); onEnd && onEnd(); return; }
    if (Number.isFinite(r.watching)) opt.count?.(r.watching);
    L = r.live; paint(); await pullStream().catch(() => {});
  };
  const poll = setInterval(async () => { if (!watching() || !el.isConnected) { stop(); return; } tick(await state('?watch=1')); }, 2000); /* leaving the page stops watching (voice stays on) */
  tick(first);
  function stop() { if (dead) return; dead = true; clearInterval(poll); clearInterval(clock); (el._side || []).forEach(f => f && f()); prog.stop(); try { peer && peer.end(); } catch { /* */ } }
  return stop;
}
