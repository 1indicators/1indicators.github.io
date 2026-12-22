// LIVE ROOM, member side (J 7:29pm ET 17 Dec): our own stream (under a second of delay), with the site's live chat and the voice room beside it.
// Shown instead of the YouTube player while the host is live from the Studio. mount() returns a stop function.
import { stage, Program, Peer, state } from './rtc.js?v=32';
import { mountVoice, setSkip, setWatch, unlock } from './voice.js?v=19';
import { mount as mountChat } from './livechat.js?v=10';

export function mount(el, first, onEnd, opt = {}) {
  const PAGE = opt.page || 'live', MINI = !!opt.mini; // mini = stream only, inside the Dashboard's stream box (J 7:58pm ET 17 Dec)
  let dead = false, peer = null, L = null, loud = false;
  const TK = 'oneind_room_side'; let side = 'chat'; try { side = localStorage.getItem(TK) === 'voice' ? 'voice' : 'chat'; } catch { /* default */ }
  el.innerHTML = `<div class="lr${MINI ? ' mini' : ''}">
    <div class="lr-head"><span class="lvdot"><i></i>LIVE</span><b class="lr-title"></b><span class="lr-time"></span><span class="hmsp"></span><button type="button" class="btn ghost sm lr-vt" hidden title="Watch the tall phone version or the wide one">📱 Vertical</button><button type="button" class="btn ghost sm lr-fs" title="Full screen">⤢ Full screen</button></div>
    <div class="lr-grid"><div class="lr-wrap"><div class="lr-st"></div><button type="button" class="lvsnd lr-snd" hidden>🔊 Tap for sound</button><p class="lr-wait">Connecting…</p>
      <button type="button" class="lr-fsb" title="Full screen" aria-label="Full screen">⤢</button><label class="lr-vol" title="Stream volume"><button type="button" class="lr-vmute" aria-label="Mute the stream">🔊</button><input type="range" min="0" max="100" step="1" aria-label="Stream volume"></label></div>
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
  // Full screen (J 8:12am ET 22 Dec "a way to go full screen with the stream on the dashboard on mobile"): a ⤢ button on the picture itself
  // (the Dashboard box has no header). iPhones have no real full screen for a page element, so there the picture fills the window
  // instead and turns sideways while the phone is held upright.
  const fsx = on => { const w = q('.lr-wrap'); w.classList.toggle('fsx', on); document.documentElement.classList.toggle('lr-fsx-on', on); q('.lr-fsb').textContent = on ? '✕' : '⤢'; q('.lr-fsb').title = on ? 'Close full screen' : 'Full screen'; };
  const fsGo = () => { const w = q('.lr-wrap');
    if (w.classList.contains('fsx')) return fsx(false);
    if (document.fullscreenElement) return document.exitFullscreen();
    if (w.requestFullscreen) { const pr = w.requestFullscreen(); if (pr && pr.catch) pr.catch(() => fsx(true)); } else fsx(true); };
  q('.lr-fs').onclick = fsGo; q('.lr-fsb').onclick = e => { e.stopPropagation(); fsGo(); };
  const fsKey = e => { if (e.key === 'Escape' && q('.lr-wrap') && q('.lr-wrap').classList.contains('fsx')) fsx(false); }; addEventListener('keydown', fsKey);
  const fsCh = () => { const b = q('.lr-fsb'); if (b && !q('.lr-wrap').classList.contains('fsx')) b.textContent = document.fullscreenElement ? '✕' : '⤢'; }; document.addEventListener('fullscreenchange', fsCh);
  // PHONES ONLY: Wide or Vertical (J 5:06pm ET 20 Dec "have an option on mobile only if you want to watch the horizontal or vertical stream").
  // Vertical = the same 9:16 picture the hosts set up in the Studio (their vertical look), drawn here from the stream.
  const VTK = 'oneind_room_vert', phone = () => matchMedia('(max-width: 820px), (pointer: coarse) and (max-width: 1100px)').matches; let vOn = false, vCv = null, vLook = null, vRaf = 0, vT = 0, vAt = 0;
  prog.extra = () => { if (!vOn || !L) return []; const out = []; (L.people || []).forEach(p => ['screen', 'screen2', 'screen3', 'screen4'].forEach((k, i) => { if (p.tracks && p.tracks[k]) out.push(i ? p.uid + '#' + (i + 1) : p.uid); })); return out; }; /* vertical shows every shared screen as its own box, so pull them all */
  const scrKeyOf = id => { const n = +String(id).split('#')[1] || 1; return n > 1 ? 'screen' + n : 'screen'; };
  const vertSet = async on => { vOn = on; const w = q('.lr-wrap'), b = q('.lr-vt'); b.textContent = on ? '🖥 Wide' : '📱 Vertical'; w.classList.toggle('vert', on); try { localStorage.setItem(VTK, on ? '1' : ''); } catch { /* */ }
    if (!on) { cancelAnimationFrame(vRaf); if (vCv) vCv.remove(); vCv = null; return; }
    try { const m = await import('./ttsend.js?v=22'); if (!vOn || dead) return;
      const look = () => ({ ...m.DEF, ...(vLook || {}) });
      const cams = () => [...prog.shown.entries()].filter(([k, x]) => /:cam$/.test(k) && x && x.track).sort((a, c) => a[0] < c[0] ? -1 : 1).map(([, x]) => x.track);
      const scrs = () => { const o = look(), all = [...prog.shown.keys()].filter(k => /:screen\d?$/.test(k)).sort((a, c) => { const ord = (L && L.layout && L.layout.ord) || [], oi = k => { const i = ord.indexOf(k.replace(/:screen1$/, ':screen')); return i < 0 ? 999 : i; }; return oi(a) - oi(c) || (a < c ? -1 : 1); }).map(k => { const [u, s2] = k.split(':'), n = +s2.replace('screen', '') || 1; return n > 1 ? u + '#' + n : u; });
        let ids = Array.isArray(o.scrs) && o.scrs.length ? o.scrs : null; if (!ids) { const own = o.layout === 'cam' || (o.layout === 'custom' && o.showCam !== false && !!(o.boxes && o.boxes.cam)); if (all.length < 2 && !(all.length && own && el.querySelector('.lr-st .lr-scrs.tiles'))) return null; ids = all; }
        const t = ids.map(id => { const x = prog.shown.get(String(id).split('#')[0] + ':' + scrKeyOf(id)), tr = x && x.track; if (tr) { try { tr._sid = id; } catch { /* */ } } return tr; }).filter(x => x && x.readyState === 'live'); return t.length ? t : null; };
      const frame = m.verticalPainter(q('.lr-st'), look, cams, scrs), draw = t => { if (!vOn || dead) return; vRaf = requestAnimationFrame(draw); if (t - vT < 50) return; vT = t;
        if (Date.now() - vAt > 15000) { vAt = Date.now(); fetch('/api/rtc?vlook=1', { credentials: 'same-origin' }).then(r => r.json()).then(r => { try { vLook = r.vlook ? JSON.parse(r.vlook) : null; } catch { /* */ } }).catch(() => {}); }
        try { const c = frame(false); if (!vCv) { vCv = c; c.className = 'lr-vcv'; w.prepend(c); } } catch { /* next frame */ } };
      vRaf = requestAnimationFrame(draw); } catch { vOn = false; w.classList.remove('vert'); b.textContent = '📱 Vertical'; } };
  { const b = q('.lr-vt'), fit = () => { const p = phone(); b.hidden = !p || MINI; if (!p && vOn) vertSet(false); }; fit(); addEventListener('resize', fit); b.onclick = () => vertSet(!vOn); let was = false; try { was = localStorage.getItem(VTK) === '1'; } catch { /* */ } if (was && phone() && !MINI) vertSet(true); }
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
  function stop() { if (dead) return; dead = true; document.documentElement.classList.remove('lr-fsx-on'); removeEventListener('keydown', fsKey); document.removeEventListener('fullscreenchange', fsCh); cancelAnimationFrame(vRaf); clearInterval(poll); clearInterval(clock); (el._side || []).forEach(f => f && f()); prog.stop(); try { peer && peer.end(); } catch { /* */ } }
  return stop;
}
