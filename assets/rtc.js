// Shared pieces for our own live room (J 7:29pm ET 17 Dec): talks to /api/rtc, which talks to Cloudflare Realtime (SFU).
// One Peer = one SFU session = one RTCPeerConnection. push() sends our tracks, pull() plays someone else's.
export const api = async (a, body = {}) => {
  let r, j; try { r = await fetch('/api/rtc', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a, ...body }) }); j = await r.json(); } catch { j = { error: 'net' }; }
  if (!r || !r.ok || j.error) { const e = new Error(j.detail || j.error || 'failed'); e.code = j.error; throw e; }
  return j;
};
export const state = async (q = '') => { try { const r = await fetch('/api/rtc' + q, { credentials: 'same-origin' }); return await r.json(); } catch { return { error: 'net' }; } };
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid8 = () => Math.random().toString(36).slice(2, 10);

export class Peer {
  constructor() {
    this.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }], bundlePolicy: 'max-bundle' });
    this.q = Promise.resolve(); this.waiting = new Map(); this.got = new Map();
    this.pc.ontrack = e => { const mid = e.transceiver.mid, f = this.waiting.get(mid); this.got.set(mid, e.track); if (f) { f(e.track); this.waiting.delete(mid); } };
    this.onstate = null;
    this.pc.onconnectionstatechange = () => this.onstate && this.onstate(this.pc.connectionState);
  }
  run(fn) { const p = this.q.then(fn, fn); this.q = p.catch(() => {}); return p; } // one SDP exchange at a time
  async open() { if (!this.session) this.session = (await api('session')).session; return this.session; }
  // tracks: [{ track, name }] -> mids
  push(tracks) {
    return this.run(async () => {
      await this.open();
      const tx = tracks.map(t => this.pc.addTransceiver(t.track, { direction: 'sendonly' }));
      await this.pc.setLocalDescription(await this.pc.createOffer());
      const r = await api('push', { session: this.session, offer: { type: 'offer', sdp: this.pc.localDescription.sdp }, tracks: tx.map((x, i) => ({ mid: x.mid, name: tracks[i].name })) });
      await this.pc.setRemoteDescription({ type: 'answer', sdp: opusHi(r.answer.sdp) });
      tx.forEach((x, i) => { x._name = tracks[i].name; if (tracks[i].track.kind === 'audio') audioHi(x.sender); });
      return tx.map(x => x.mid);
    });
  }
  // replace what an already-sent transceiver carries (e.g. a new camera) without a new negotiation
  async swap(mid, track) { const x = this.pc.getTransceivers().find(t => t.mid === mid); if (x) await x.sender.replaceTrack(track); }
  // list: [{ session, name }] -> [{ name, mid, track }]
  pull(list) {
    return this.run(async () => {
      await this.open();
      const r = await api('pull', { session: this.session, tracks: list.map(t => ({ session: t.session, name: t.name })) });
      const out = (r.tracks || []).filter(t => !t.errorCode && t.mid).map(t => ({ name: t.trackName, mid: t.mid, track: this.got.get(t.mid) ? Promise.resolve(this.got.get(t.mid)) : new Promise(res => this.waiting.set(t.mid, res)) }));
      if (r.renegotiate && r.offer) {
        await this.pc.setRemoteDescription(r.offer);
        await this.pc.setLocalDescription(await this.pc.createAnswer());
        await api('answer', { session: this.session, answer: { type: 'answer', sdp: this.pc.localDescription.sdp } });
      }
      const t0 = Date.now();
      return Promise.all(out.map(async o => ({ ...o, track: await Promise.race([o.track, new Promise(res => setTimeout(() => res(null), 15000 - (Date.now() - t0)))]) })));
    });
  }
  close(mids) { if (!mids.length || !this.session) return Promise.resolve(); return this.run(() => api('close', { session: this.session, mids }).catch(() => {})); }
  end() { try { this.pc.close(); } catch { /* closed */ } }
}

// how loud a stream is right now (0-1), for the "speaking" ring
export function meter(stream) {
  try {
    const C = window.__rtcAC || (window.__rtcAC = new (window.AudioContext || window.webkitAudioContext)());
    const src = C.createMediaStreamSource(stream), an = C.createAnalyser(); an.fftSize = 256; src.connect(an);
    const buf = new Uint8Array(an.frequencyBinCount);
    return () => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); return m / 128; };
  } catch { return () => 0; }
}

// SOUND (J 8:01pm ET 17 Dec "the sound quality is awful can you make it like discords cleanup"):
// 1) voice sent at up to 128 kbps Opus with loss repair (WebRTC's default is ~32 kbps), 2) RNNoise noise cleanup
// (the open-source cousin of Discord's Krisp: removes keyboard, fans, hum) + a low-cut and a gentle leveller.
function opusHi(sdp) {
  const m = /a=rtpmap:(\d+) opus\/48000/i.exec(sdp); if (!m) return sdp;
  if (!new RegExp('a=fmtp:' + m[1] + ' ').test(sdp)) sdp = sdp.replace(m[0], m[0] + '\r\na=fmtp:' + m[1] + ' minptime=10');
  return sdp.replace(new RegExp('a=fmtp:' + m[1] + ' ([^\\r\\n]*)'), (all, p) => {
    const kv = Object.fromEntries(p.split(';').filter(Boolean).map(x => x.trim().split('=')));
    Object.assign(kv, { maxaveragebitrate: '128000', maxplaybackrate: '48000', 'sprop-maxcapturerate': '48000', useinbandfec: '1', usedtx: '0' });
    return 'a=fmtp:' + m[1] + ' ' + Object.entries(kv).map(([k, v]) => k + '=' + v).join(';');
  });
}
async function audioHi(sender) { try { const p = sender.getParameters(); p.encodings = p.encodings && p.encodings.length ? p.encodings : [{}]; p.encodings[0].maxBitrate = 128000; p.encodings[0].priority = 'high'; p.encodings[0].networkPriority = 'high'; await sender.setParameters(p); } catch { /* browser keeps its own */ } }
const AC48 = () => { const C = window.__rtcAC48 || (window.__rtcAC48 = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 }));
  if (C.state !== 'running' && !C._wk) { C._wk = 1; const go = () => C.resume().catch(() => {}); go(); ['pointerdown', 'keydown'].forEach(e => addEventListener(e, go, { passive: true })); } return C; };
const nsMod = () => import('/assets/ns/index.js');
const nsLoad = (C, kind) => { C.__ns = C.__ns || {}; return C.__ns[kind] || (C.__ns[kind] = (async () => { const m = await nsMod();
  if (kind === 'rnnoise') { const bin = await m.loadRnnoise({ url: '/assets/ns/rnnoise.wasm', simdUrl: '/assets/ns/rnnoise_simd.wasm' }); await C.audioWorklet.addModule('/assets/ns/rnnoise-worklet.js'); return { m, bin }; }
  if (kind === 'gtcrn') { const bin = await m.loadGtcrn({ url: '/assets/ns/gtcrn.wasm' }); await C.audioWorklet.addModule('/assets/ns/gtcrn-worklet.js'); return { m, bin }; }
  await C.audioWorklet.addModule('/assets/ns/autogate.js'); return { m }; })()); };
// SOUND MODES (J 8:19pm ET 17 Dec "better on natural but we can hear background"):
//   natural = the mic untouched · gate = untouched voice, background cut in the gaps between words (recommended)
//   light = the browser's own light noise suppression · ai = GTCRN, a newer AI cleanup that keeps more of the voice than RNNoise
//   rnnoise = Discord-style strong cleanup (used for members in the voice room)
// J 8:22pm "can we do it EXACTLY like discord": discord = Discord's chain as close as open tools get: noise removal (RNNoise; Discord's Krisp is
// their own licensed tech) + "automatically determine input sensitivity" (the self-learning gate) + gentle levelling.
export const SOUND_MODES = { discord: 'Like Discord: noise removal + auto sensitivity (recommended)', gate: 'Natural voice + auto sensitivity', natural: 'Natural: no processing', ai: 'AI cleanup (keeps more voice)', light: 'Light cleanup (browser)' };
// mic options to ask the browser for. The browser's echo cancelling is what muffles a voice most, so with headphones it goes off.
export const micOpts = (deviceId, mode, phones = false) => { mode = mode === true ? 'rnnoise' : mode === false ? 'natural' : mode;
  return { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), echoCancellation: !phones, autoGainControl: mode === 'rnnoise' || mode === 'discord', noiseSuppression: mode === 'light', channelCount: 1, sampleRate: 48000, sampleSize: 16 }; };
// raw mic stream -> { track (processed), stream, stop() }. Falls back to the raw track if the browser can't run it.
// sens = how far above the room's noise a sound must be to pass (dB, 6-20) for the auto sensitivity modes
export async function cleanMic(raw, mode = 'rnnoise', gateDb = 10) {
  mode = mode === true ? 'rnnoise' : mode === false ? 'natural' : mode;
  const rawT = raw.getAudioTracks()[0], plain = { track: rawT, stream: raw, stop: () => raw.getTracks().forEach(t => t.stop()) };
  if (mode === 'natural' || mode === 'light') return plain;
  try {
    const C = AC48(), kind = mode === 'gate' ? 'gate' : mode === 'ai' ? 'gtcrn' : 'rnnoise', { m, bin } = await nsLoad(C, kind);
    const auto = (mode === 'gate' || mode === 'discord') ? (await nsLoad(C, 'gate'), new AudioWorkletNode(C, 'oneind-autogate', { channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1] })) : null;
    if (auto) auto.port.postMessage({ sens: gateDb });
    const src = C.createMediaStreamSource(raw), hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70; hp.channelCount = 1; hp.channelCountMode = 'explicit';
    const out = C.createMediaStreamDestination(); out.channelCount = 1;
    const ns = kind === 'gate' ? auto
      : kind === 'gtcrn' ? new m.GtcrnWorkletNode(C, { maxChannels: 1, wasmBinary: bin }) : new m.RnnoiseWorkletNode(C, { maxChannels: 1, wasmBinary: bin });
    const nodes = [src, hp, ns]; if (auto && ns !== auto) nodes.push(auto);
    if (kind === 'rnnoise') { const comp = C.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 10; comp.ratio.value = 2.5; comp.attack.value = 0.006; comp.release.value = 0.2; const g = C.createGain(); g.gain.value = 1.1; nodes.push(comp, g); }
    nodes.push(out); for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    const track = out.stream.getAudioTracks()[0]; track.contentHint = 'speech';
    return { track, stream: out.stream, setSens: v => auto && auto.port.postMessage({ sens: v }), stop: () => { try { nodes.forEach(n => n.disconnect && n.disconnect()); ns.destroy && ns.destroy(); } catch { /* gone */ } raw.getTracks().forEach(t => t.stop()); } };
  } catch (e) { console.warn('sound processing off:', e); return plain; }
}

export const SCENE_NAMES = { live: 'Live', screen: 'Screen only', cam: 'Camera only', brb: 'Be right back', soon: 'Starting soon' };
export const CORNER_NAMES = { tl: '↖', tr: '↗', bl: '↙', br: '↘' };
// THE STAGE: what members see. Scenes are drawn on each viewer's screen from the tracks the people on stream send,
// so switching scenes is instant and never depends on the host's tab staying in front.
// set({ screen: MediaStream|null, cams: [{ id, stream, corner: tl|tr|bl|br, show, name }] })
// Be right back / Starting soon backdrop: a row of slow breathing candles (J 10:29pm ET 17 Dec "make them cooler")
const CANDLES = (() => { let v = 30, out = ''; for (let i = 0; i < 34; i++) { const up = (Math.sin(i * 1.7) + Math.sin(i * .63) * .8 + .35) > 0; v = Math.max(12, Math.min(88, v + (up ? 4 : -3) + ((i * 37) % 7) - 3));
  out += `<i class="${up ? 'u' : 'd'}" style="--h:${v}%;--t:${((i * 0.29) % 3).toFixed(2)}s"></i>`; } return out; })();
export function stage(box) {
  box.classList.add('lr-stage');
  box.innerHTML = `<div class="lr-scrs"><video class="lr-scr" autoplay playsinline muted></video></div><div class="lr-cams"></div>
    <div class="lr-card"><div class="lr-cbg">${CANDLES}</div><div class="lr-cscan"></div><div class="lr-ctop"><span class="lr-cpill"><i></i><em>#1INDICATORS</em></span><span class="lr-cclk"></span></div><div class="lr-cmid"><div class="lr-cring"><img src="/assets/emblem-green.png" alt=""></div><b class="lr-ct"></b><span class="lr-cs"></span><div class="lr-cbar"><i></i></div></div><div class="lr-cfoot"><span>1INDICATORS.COM</span><span class="lr-cchat">💬 Chat is open</span></div></div>
    <div class="lr-ovs"><img class="lr-logo" src="/assets/emblem-green.png" alt=""><div class="lr-tmr"><small></small><b></b></div>
      <div class="lr-msg"><b></b><span></span></div><div class="lr-ban"><img class="lr-blg" src="/assets/emblem-green.png" alt=""><div><b></b><span></span></div></div><div class="lr-tick"><img class="lr-blg" src="/assets/emblem-green.png" alt=""><span></span></div><div class="lr-anim"></div></div>`;
  const scr = box.querySelector('.lr-scr'), scrsEl = box.querySelector('.lr-scrs'), camsEl = box.querySelector('.lr-cams'), vids = new Map();
  let cur = { screen: null, screens: [], cams: [] }; let clkT = 0;
  // two or more screens side by side (J 8:24pm ET 17 Dec "an option to share both screens")
  const drawScreens = () => { const list = cur.screens.filter(x => x.stream); scrsEl.dataset.n = Math.max(1, list.length);
    const vs = [...scrsEl.querySelectorAll('video')];
    while (vs.length < Math.max(1, list.length)) { const v = document.createElement('video'); v.className = 'lr-scr'; v.autoplay = v.playsInline = v.muted = true; scrsEl.append(v); vs.push(v); }
    scrsEl.classList.toggle('tiles', !!cur.tiles); scrsEl.dataset.lay = cur.tiles ? 'grid' : cur.lay || 'auto';
    const free = !cur.tiles && cur.lay === 'free', nFree = list.length, cols = Math.ceil(Math.sqrt(nFree || 1)), rows = Math.ceil((nFree || 1) / cols);
    vs.forEach((v, i) => { if (list[i]) { v.classList.toggle('cam', !!list[i].cam); v.dataset.name = list[i].name || ''; v.dataset.sid = list[i].id || '';
        // Free layout (J 9:08pm ET 17 Dec "grab and resize the screen"): saved spot, else a neat grid to start from
        const pp = !cur.tiles && cur.lay === 'pip' && i > 0 && list[i] && (cur.spos || {})[list[i].id]; /* J 12:14am ET 18 Dec: drag + resize the small picture in picture */
        if (pp) { v.style.left = pp.x + '%'; v.style.top = pp.y + '%'; v.style.width = pp.w + '%'; v.style.right = v.style.bottom = 'auto'; v.style.zIndex = '3'; }
        else if (free) { const sp = (cur.spos || {})[list[i].id] || { x: (i % cols) * (100 / cols), y: Math.floor(i / cols) * (100 / rows), w: 100 / Math.max(cols, rows) };
          v.style.left = sp.x + '%'; v.style.top = sp.y + '%'; v.style.width = sp.w + '%'; const zk = Object.keys(cur.spos || {}).indexOf(list[i].id); v.style.zIndex = String(zk < 0 ? i + 1 : 20 + zk); } else { v.style.left = v.style.top = v.style.width = v.style.zIndex = v.style.right = v.style.bottom = ''; } } const s2 = list[i] ? list[i].stream : null; if (i >= Math.max(1, list.length)) { v.remove(); return; } if (v.srcObject !== s2) { v.srcObject = s2; if (s2) v.play().catch(() => {}); } }); };
  const draw = () => {
    const sc = box.dataset.scene || 'live', hasScr = !!cur.screen;
    box.classList.toggle('has-scr', hasScr);
    const withV = cur.cams.filter(c => c.stream), shown = withV.filter(c => c.show !== false);
    const grid = sc === 'cam' || (!hasScr && (sc === 'live' || sc === 'screen'));
    const list = grid ? (shown.length ? shown : withV) : sc === 'live' && !cur.tiles ? shown : []; /* 2x2 grid: cameras are tiles, no corner boxes */
    box.classList.toggle('has-cam', list.length > 0);
    camsEl.className = 'lr-cams ' + (grid ? 'grid' : 'pip'); camsEl.dataset.n = list.length;
    const keep = new Set(list.map(c => c.id)), per = {};
    vids.forEach((v, id) => { if (!keep.has(id)) { v.remove(); vids.delete(id); } });
    list.forEach((c, i) => {
      let el = vids.get(c.id);
      if (!el) { el = document.createElement('div'); el.className = 'lr-cb'; el.innerHTML = '<video autoplay playsinline muted></video><i class="lr-rs"></i><span></span>'; vids.set(c.id, el); }
      const v = el.firstChild; if (v.srcObject !== c.stream) { v.srcObject = c.stream; v.play().catch(() => {}); }
      el.lastChild.textContent = c.name || ''; el.classList.toggle('named', (list.length > 1 || !!c.name && grid) && box.dataset.names !== '0');
      // J 9:07pm ET 17 Dec: cameras moved anywhere, shapes, mirror, sizes
      const fr = !grid && c.free; el.classList.toggle('free', !!fr); el.dataset.shape = c.shape || 'round'; el.dataset.size = c.size || 'm'; el.classList.toggle('mir', !!c.mirror); el.dataset.u = c.id;
      if (fr) { el.style.left = fr.x + '%'; el.style.top = fr.y + '%'; el.style.width = fr.w + '%'; } else { el.style.left = el.style.top = el.style.width = ''; }
      const k = c.corner || 'br'; per[k] = (per[k] || 0) + 1;
      el.dataset.c = k; el.style.setProperty('--i', per[k] - 1); el.style.order = i;
      if (el.parentNode !== camsEl) camsEl.append(el);
    });
  };
  // OVERLAYS: banner / ticker / chat message / logo / countdown (fade in and out)
  const ovEl = box.querySelector('.lr-ovs'), q = s => ovEl.querySelector(s); let tmrT = 0, ovCur = null;
  // ANIMATIONS (J 10:07pm ET 17 Dec "custom animations that have to do with the website and the bull"): played once on every screen
  let animAt = null, animT = 0;
  const playAnim = an => {
    const el = q('.lr-anim'), A = '/assets/anim/', B = '/assets/emblem-green.png', G = '/assets/emblem-gold.png', t = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), tx = an.text ? t(an.text) : '';
    const lt = (tone, kick, title, sub, img = B) => `<div class="l3 ${tone.split(' ').map(x => 'l3-' + x).join(' ')}"><i class="l3-bar"></i><div class="l3-p"><span class="l3-ic"><i class="l3-ring"></i><img src="${img}" alt=""></span><div class="l3-tx"><small>${kick}</small><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div><i class="l3-shine"></i></div></div>`;
    const T = {
      intro: [5.2, `<div class="ti"><i class="ti-grid"></i><i class="ti-line"></i><img class="ti-bull" src="${B}" alt=""><b class="ti-word"><span>#1</span> INDICATORS</b><span class="ti-live"><i></i>LIVE${tx ? ' · ' + tx : ''}</span></div><div class="sg sg-out"><i></i><i></i><i></i></div>`],
      open: [5, `<i class="la-edge"></i>` + lt('green', '9:30 ET · NEW YORK', 'MARKET IS OPEN', tx || "Let's work.")],
      charge: [1.9, `<div class="sg"><i></i><i></i><i></i><img src="${B}" alt=""></div>`],
      target: [5, `<i class="la-edge"></i>` + lt('green', 'TRADE UPDATE', 'TARGET HIT', tx)],
      stop: [5, `<i class="la-edge la-red"></i>` + lt('red', 'TRADE UPDATE', 'STOPPED OUT', tx || 'Risk managed. Next one.')],
      aplus: [5.4, `<i class="la-edge la-gold"></i>` + lt('gold', 'SETUP ALERT', 'A+ SETUP', tx)],
      rain: [3.6, `<div class="cb"><span class="cb-ic"><i class="l3-ring"></i><i class="l3-ring r2"></i><img src="${B}" alt=""></span>${Array.from({ length: 26 }, (_, i) => `<i class="cb-p" style="--a:${(i * 360 / 26 + (i % 3) * 5).toFixed(0)}deg;--r:${(26 + (i * 17) % 16)}cqw;--s:${(0.5 + (i % 4) * 0.25).toFixed(2)};--dl:${((i % 5) * 0.03).toFixed(2)}s"></i>`).join('')}${tx ? `<b class="cb-t">${tx}</b>` : ''}</div>`],
      cta: [9, lt('green cta', 'MEMBERS GET MORE', '1INDICATORS.COM', tx || 'Join the Member Zone')],
      // ---- pack 2 (J 10:33pm ET 17 Dec "a bunch more, with the theme of what we've created"): the circuit bulls + neon looks from the live thumbnails ----
      welive: [5.6, `<div class="wl"><i class="wl-bg"></i><img class="wl-bull" src="${A}charge.webp" alt=""><div class="wl-tx"><span class="pk-live"><i></i><span>LIVE</span></span><b class="pk-gl" data-t="WE'RE">WE'RE</b><b class="pk-gl pk-g" data-t="LIVE.">LIVE.</b>${tx ? `<em class="wl-sub">${tx}</em>` : ''}<div class="pk-btn"><small>FULL STREAM ON</small><span>1INDICATORS.COM</span></div></div><i class="pk-frame"></i></div>`],
      grid: [5.2, `<div class="gd"><img class="gd-bull" src="${A}head.webp" alt=""><i class="gd-sun"></i><img class="gd-floor" src="${A}grid.webp" alt=""><b class="gd-live">LIVE</b><div class="gd-url"><span>${tx || '1INDICATORS.COM'}</span></div><i class="pk-frame"></i></div>`],
      onair: [4.6, `<div class="oa"><div class="oa-sign"><b>ON AIR</b></div><span class="oa-sub">${tx || "WE'RE TRADING LIVE"}</span></div>`],
      locked: [4.6, `<div class="lk"><img class="lk-bull" src="${A}bust.webp" alt=""><i class="lk-c c1"></i><i class="lk-c c2"></i><i class="lk-c c3"></i><i class="lk-c c4"></i><i class="lk-ring"></i><i class="lk-ring r2"></i><i class="lk-h"></i><i class="lk-v"></i><span class="lk-rec"><i></i><span>REC · LIVE TRADING</span></span><b class="lk-t pk-gl" data-t="LOCKED IN.">LOCKED IN.</b><span class="lk-u">${tx || '1INDICATORS.COM'}</span></div>`],
      bulllive: [5.4, `<div class="bl"><i class="bl-bg"></i><img class="bl-bull" src="${A}stand.webp" alt=""><div class="bl-tx"><span class="pk-live"><i></i><span>LIVE</span></span><b>THE BULL</b><b class="pk-g">IS LIVE.</b>${tx ? `<em>${tx}</em>` : ''}</div></div>`],
      soaw: [5.6, `<div class="sw"><i class="sw-bg"></i><img class="sw-bull" src="${A}stand.webp" alt=""><div class="sw-tx"><span class="pk-live"><i></i><span>LIVE</span></span><b>MARKET'S OPEN.</b><b class="pk-g">SO ARE WE.</b><div class="pk-btn"><small>WATCH LIVE ON</small><span>${tx || '1INDICATORS.COM'}</span></div></div></div>`],
      long: [4.8, `<div class="tc tc-long"><div class="tc-chart"><i class="tc-k k1"></i><i class="tc-k k2"></i><i class="tc-k k3"></i><i class="tc-k k4"></i><i class="tc-k k5"></i><i class="tc-arr">▲</i></div><div class="tc-tx"><small>TRADE CALL</small><b>LONG</b>${tx ? `<span>${tx}</span>` : '<span>Entry is in.</span>'}</div><i class="tc-shine"></i></div>`],
      short: [4.8, `<div class="tc tc-short"><div class="tc-chart"><i class="tc-k k1"></i><i class="tc-k k2"></i><i class="tc-k k3"></i><i class="tc-k k4"></i><i class="tc-k k5"></i><i class="tc-arr">▼</i></div><div class="tc-tx"><small>TRADE CALL</small><b>SHORT</b>${tx ? `<span>${tx}</span>` : '<span>Entry is in.</span>'}</div><i class="tc-shine"></i></div>`],
      be: [5, `<i class="la-edge la-gold"></i>` + lt('gold', 'TRADE UPDATE', 'STOP TO BREAKEVEN', tx || 'Risk off. Free trade.')],
      levels: [5, `<div class="lv">${[18, 34, 52, 68, 84].map((y, i) => `<i class="lv-l ${i % 2 ? 'lv-r' : ''}" style="--y:${y}%;--i:${i}"></i>`).join('')}<div class="lv-card"><img src="${B}" alt=""><div><small>#1STRAT</small><b>LEVELS LOADED</b>${tx ? `<span>${tx}</span>` : ''}</div></div></div>`],
      news: [5.4, `<div class="nw"><i class="nw-haz"></i><div class="nw-bar"><span class="nw-ic">⚠</span><b>NEWS ALERT</b><span class="nw-t">${tx || 'Big numbers coming. Expect a fast move.'}</span></div><i class="nw-haz b"></i></div>`],
      run: [2.6, `<div class="rn"><i class="rn-l"></i><i class="rn-l l2"></i><i class="rn-l l3"></i><i class="rn-wash"></i><img class="rn-bull" src="${A}charge.webp" alt=""></div>`],
      green: [5.8, `<div class="gr"><img class="gr-bull" src="${A}bust.webp" alt=""><div class="gr-k">${Array.from({ length: 22 }, (_, i) => `<i style="--h:${(18 + ((i * 29) % 22) + i * 2.6).toFixed(0)}%;--i:${i}" class="${i % 5 === 3 ? 'd' : ''}"></i>`).join('')}</div><small class="gr-s">SESSION CLOSED</small><b class="gr-t">GREEN DAY</b><span class="gr-u">${tx || 'See you tomorrow. 1INDICATORS.COM'}</span></div>`],
    }[an.k];
    if (!T) return; clearTimeout(animT); el.classList.remove('on'); el.dataset.k = an.k; el.classList.toggle('lr-anbox', !T[1].includes('class="l3 ')); el.innerHTML = T[1]; el.style.setProperty('--d', T[0] + 's'); void el.offsetWidth; el.classList.add('on');
    animT = setTimeout(() => { el.classList.remove('on'); el.innerHTML = ''; }, T[0] * 1000);
  };
  const overlay = ov => {
    ovCur = ov || {}; const o = ovCur, col = o.color || '#39ff14';
    ovEl.style.setProperty('--brand', col); ovEl.dataset.style = o.style || 'brand'; ovEl.dataset.ban = o.banAt || 'bl'; ovEl.dataset.tick = o.tickAt || 'bottom'; ovEl.dataset.blg = o.banLogo ? '1' : '0'; box.dataset.names = o.names === false ? '0' : '1';
    const ban = (o.banners || []).find(b => b.id === o.show);
    q('.lr-ban').classList.toggle('on', !!ban && !o.scroll); q('.lr-tick').classList.toggle('on', !!ban && !!o.scroll);
    if (ban) { q('.lr-ban b').textContent = ban.text; q('.lr-ban span').textContent = ban.sub || ''; q('.lr-ban span').hidden = !ban.sub;
      const t = q('.lr-tick span'), txt = ban.text + (ban.sub ? '  ·  ' + ban.sub : ''), sp = o.speed || 5; if (t.dataset.t !== txt + sp) { t.dataset.t = txt + sp; t.textContent = (txt + '      ★      ').repeat(4); t.style.animationDuration = (Math.max(12, txt.length * 0.45) * 5 / sp).toFixed(1) + 's'; } }
    { const st = ovEl.style, bg = o.banBg ? `color-mix(in srgb, ${o.banBg} ${o.banOp ?? 100}%, transparent)` : '';
      st.setProperty('--bz', (o.banSz || 100) / 100); st.setProperty('--bpd', (o.banPad || 100) / 100); st.setProperty('--brd', (o.banRad ?? 10) + 'px'); st.setProperty('--bw', o.banW ? o.banW + '%' : 'auto');
      const sp = (k, v) => v ? st.setProperty(k, v) : st.removeProperty(k); sp('--btx', o.banTxt); sp('--bsb', o.banSub || o.banTxt); sp('--bbg', bg);
      ovEl.dataset.btx = o.banTxt ? '1' : ''; ovEl.dataset.bsb = (o.banSub || o.banTxt) ? '1' : ''; ovEl.dataset.bbg = o.banBg ? '1' : ''; ovEl.dataset.bw = o.banW ? '1' : '';
      ovEl.dataset.bfont = o.banFont || 'inter'; ovEl.dataset.balign = o.banAlign || 'left'; ovEl.dataset.bup = o.banUp ? '1' : ''; ovEl.dataset.bit = o.banIt ? '1' : '';
      st.setProperty('--bsz2', (o.banSubSz || 100) / 100); st.setProperty('--bls', ((o.banLs || 0) / 100) + 'em'); sp('--bbd', o.banBd || ''); st.setProperty('--bbdw', (o.banBdw || 0) + 'px');
      ovEl.dataset.bbd = o.banBd && o.banBdw ? '1' : ''; ovEl.dataset.bglow = o.banGlow ? '1' : ''; ovEl.dataset.bshd = o.banShd === false ? '0' : '1'; ovEl.dataset.bpulse = o.banAnim ? '1' : ''; }
    q('.lr-msg').classList.toggle('on', !!o.msg); if (o.msg) { q('.lr-msg b').textContent = o.msg.name; q('.lr-msg span').textContent = o.msg.text; }
    if (o.anim && o.anim.at !== animAt) { const fresh = animAt !== null || Date.now() / 1000 - o.anim.at < 20; animAt = o.anim.at; if (fresh && Math.abs(Date.now() / 1000 - o.anim.at) < 30) playAnim(o.anim); } else if (!o.anim && animAt === null) animAt = 0;
    const lg = q('.lr-logo'); lg.classList.toggle('on', !!o.logo); lg.dataset.at = o.logoAt || 'tr';
    clearInterval(tmrT); const tm = q('.lr-tmr'), tick = () => { const left = o.timer ? Math.max(0, Math.round(o.timer.until - Date.now() / 1000)) : 0;
      tm.classList.toggle('on', left > 0); if (left > 0) { tm.querySelector('small').textContent = o.timer.label || 'Back in'; tm.querySelector('b').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; } else clearInterval(tmrT); };
    if (o.timer) { tick(); tmrT = setInterval(tick, 500); } else tm.classList.remove('on');
  };
  return {
    overlay,
    set(o) { const screens = o.screens || (o.screen ? [{ id: 'scr', stream: o.screen }] : []); cur = { lay: o.lay || 'auto', spos: o.spos || null, tiles: !!o.tiles, screen: (screens.find(x => x.stream) || {}).stream || null, screens, cams: o.cams || (o.cam ? [{ id: 'cam', stream: o.cam, corner: 'br' }] : []) }; drawScreens(); draw(); },
    scene(s, title, sub) { box.dataset.scene = s; clearInterval(clkT); if (s === 'brb' || s === 'soon') { const c = box.querySelector('.lr-cclk'), f = () => { c.textContent = new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }) + ' ET'; }; f(); clkT = setInterval(f, 15000); } box.querySelector('.lr-ct').textContent = s === 'brb' ? 'Be right back' : s === 'soon' ? 'Starting soon' : ''; box.querySelector('.lr-cs').textContent = sub || title || ''; draw(); },
  };
}

// PROGRAM: keeps a Peer pulling exactly what the stage needs from everyone on stream, and plays their sound.
// me = the uid whose tracks are local (a studio), or null (a member watching). local() -> { screen, cam } MediaStreamTracks.
// up to 4 screens each: share id "uid" = screen, "uid#2" = screen2 ...
export const SCR_KEYS = ['screen', 'screen2', 'screen3', 'screen4'];
export const scrKey = id => { const n = +(String(id).split('#')[1] || 1); return n > 1 ? 'screen' + n : 'screen'; };
export class Program {
  constructor(stg, peer, { me = null, local = () => ({}), sys = true, box = document.body } = {}) {
    Object.assign(this, { stg, peer, me, local, sys, box }); this.shown = new Map(); this.audio = new Map(); this.vol = 1; this.loud = false; this.busy = null; this.L = null;
  }
  setVolume(v) { this.vol = v; this.audio.forEach(a => { a.volume = v; }); }
  unmute() { this.loud = true; this.audio.forEach((a, k) => { a.muted = this.hushed(k); a.play().catch(() => {}); }); }
  hushed(k) { return !!(this.mutes && /:mic$/.test(k) && this.mutes.has(k.split(':')[0])); }
  needsTap() { return !this.loud && this.audio.size > 0; }
  async update(L) {
    this.L = L; if (this.busy) { this.again = true; return this.busy; }
    this.busy = this._update().finally(() => { this.busy = null; if (this.again) { this.again = false; this.update(this.L); } });
    return this.busy;
  }
  async _update() {
    const L = this.L; if (!L) return;
    const people = L.people || [], want = new Map();
    people.forEach(p => { if (p.uid === this.me) return; const t = p.tracks || {};
      const scr = L.tiles ? L.tiles.filter(x => x.uid === p.uid).map(x => x.k) : (L.screens || [L.main]).filter(x => x && x.split('#')[0] === p.uid).map(scrKey);
      SCR_KEYS.forEach(k => { if (t[k] && scr.includes(k)) want.set(p.uid + ':' + k, { session: p.session, name: t[k] }); });
      if (t.sys && p.uid === L.main && this.sys) want.set(p.uid + ':sys', { session: p.session, name: t.sys });
      if (t.cam) want.set(p.uid + ':cam', { session: p.session, name: t.cam });
      if (t.mic) want.set(p.uid + ':mic', { session: p.session, name: t.mic }); });
    const peer = this.peer();
    if (peer) {
      const gone = [...this.shown].filter(([k, v]) => !want.has(k) || want.get(k).name !== v.name || want.get(k).session !== v.session);
      gone.forEach(([k, v]) => { this.shown.delete(k); const a = this.audio.get(k); if (a) { a.remove(); this.audio.delete(k); } });
      if (gone.length) peer.close(gone.map(([, v]) => v.mid).filter(Boolean));
      const add = [...want].filter(([k]) => !this.shown.has(k));
      if (add.length) {
        const got = await peer.pull(add.map(([, v]) => v)).catch(() => []);
        add.forEach(([k, v]) => { const g = got.find(x => x.name === v.name); if (g && g.track) this.shown.set(k, { ...v, mid: g.mid, track: g.track }); });
      }
    }
    // sound: everyone's mic + the main screen's sound
    this.shown.forEach((v, k) => { if (!/:(mic|sys)$/.test(k) || this.audio.has(k)) return;
      const a = new Audio(); a.autoplay = true; a.muted = !this.loud; a.volume = this.vol; a.srcObject = new MediaStream([v.track]); this.box.append(a); a.play().catch(() => {}); this.audio.set(k, a); });
    this.mutes = new Set(L.mutes || []); this.audio.forEach((a, k) => { a.muted = !this.loud || this.hushed(k); });
    const loc = this.local() || {}, ms = t => (t ? (t._ms || (t._ms = new MediaStream([t]))) : null);
    const pick = (uid, k) => (uid === this.me ? ms(loc[k]) : this.shown.has(uid + ':' + k) ? ms(this.shown.get(uid + ':' + k).track) : null);
    const names = Object.fromEntries(people.map(p => [p.uid, p.name]));
    if (this.stg.overlay) this.stg.overlay(L.ov);
    if (L.tiles) { this.stg.set({ tiles: true, screens: L.tiles.map(x => ({ id: x.uid + ':' + x.k, cam: x.k === 'cam', name: names[x.uid] || '', stream: pick(x.uid, x.k) })), cams: (L.cams || []).map(c => ({ id: c.uid, corner: c.corner, show: c.show, free: c.free, shape: c.shape, mirror: c.mirror, size: c.size, name: names[c.uid], stream: pick(c.uid, 'cam') })) }); return; }
    this.stg.set({ lay: L.lay || (L.split ? 'split' : 'auto'), spos: L.spos || null, screens: (L.screens || (L.main ? [L.main] : [])).map(u => ({ id: u, stream: pick(u.split('#')[0], scrKey(u)) })), cams: (L.cams || []).map(c => ({ id: c.uid, corner: c.corner, show: c.show, free: c.free, shape: c.shape, mirror: c.mirror, size: c.size, name: people.length > 1 ? names[c.uid] : '', stream: pick(c.uid, 'cam') })) });
  }
  has(kind) { return [...this.shown.keys()].some(k => k.endsWith(':' + kind)) || (kind === 'video' && !!(this.L && this.me && (this.local().screen || this.local().cam))); }
  stop() { this.audio.forEach(a => a.remove()); this.audio.clear(); this.shown.clear(); }
}
