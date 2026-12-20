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

function breakScreen(host){
 const root=host.attachShadow({mode:'open'}),css=document.createElement('style'),card=document.createElement('div');
 css.textContent=":host{container-type:inline-size;overflow:hidden}*{box-sizing:border-box}#scene{position:absolute;inset:0;overflow:hidden;z-index:5;isolation:isolate;background:radial-gradient(ellipse at 74% 50%,#17432f 0%,#09180f 37%,#05090a 71%);--lime:#a0ff49;--aqua:#14edb6;color:#f8fcfd;font-family:Inter,system-ui}#scene.brb{background:radial-gradient(ellipse at 21% 55%,#123e40,#07191c 36%,#05090c 72%);--lime:#65ffcf;--aqua:#52cfff}#scene:before{content:'';position:absolute;inset:0;background:linear-gradient(#9afec009 1px,transparent 1px),linear-gradient(90deg,#9afec009 1px,transparent 1px);background-size:5cqw 5cqw;mask-image:linear-gradient(0deg,#000,transparent 90%)}.art{position:absolute;right:-1%;top:5%;width:57%;height:90%;object-fit:contain;filter:drop-shadow(0 0 2cqw #44ff452b);animation:breathe 6s ease-in-out infinite;z-index:1}.brb .art{right:auto;left:-3%;width:53%;filter:hue-rotate(47deg) drop-shadow(0 0 2cqw #2affd020)}.orbit{position:absolute;width:39cqw;aspect-ratio:1;top:50%;left:72%;transform:translate(-50%,-50%);border:1px solid #75ff9b47;border-radius:100%;box-shadow:0 0 4cqw #4dff651a,inset 0 0 4cqw #4dff651a}.brb .orbit{left:23%;border-color:#44f7e450}.orbit:before,.orbit:after{content:'';position:absolute;inset:-3%;border-radius:100%;background:repeating-conic-gradient(var(--lime) 0 .25deg,transparent .25deg 3deg);mask:radial-gradient(closest-side,transparent 97%,black 97%);opacity:.5;animation:spin 84s linear infinite}.orbit:after{background:conic-gradient(transparent 66%,var(--aqua),transparent 94%);mask:radial-gradient(closest-side,transparent 99%,black 99%);animation:spin 9s linear infinite}.copy{position:absolute;top:50%;left:5.2%;transform:translateY(-50%);z-index:4}.brb .copy{left:49%}.copy h1{font:950 8.65cqw/.92 Inter,system-ui;letter-spacing:-.53cqw;text-transform:uppercase;text-align:left;color:white;margin:1.6cqw 0 1.8cqw;padding:0;text-shadow:0 0 3cqw #051409;animation:arrive .7s ease-out both}.copy h1 span{background:linear-gradient(100deg,var(--lime),var(--aqua));background-clip:text;color:transparent;text-shadow:none}.brb .copy h1{font-size:8.1cqw}.mono{font:700 1.12cqw ui-monospace,monospace;letter-spacing:.19cqw;text-transform:uppercase}.eyebrow{color:var(--lime);display:flex;align-items:center;gap:.8cqw}.eyebrow:before{content:'';width:2.8cqw;height:.19cqw;background:var(--lime)}.subtitle{color:#d3dfdf;font:550 1.82cqw Inter,system-ui;letter-spacing:-.05cqw}.cap,.base{position:absolute;left:5.2%;right:5.2%;top:6%;display:flex;align-items:center;gap:.8cqw;z-index:6}.cap img{width:3.8cqw}.cap strong{font:900 1.65cqw Inter,system-ui;letter-spacing:-.08cqw}.cap time,.base>span:last-child{margin-left:auto}.cap time{color:#e3efe8}.base{top:auto;bottom:6%;color:#d0dbd8}.base i{width:.65cqw;height:.65cqw;border-radius:100%;background:var(--lime);box-shadow:0 0 1.3cqw var(--lime);animation:glow 2.3s ease-in-out infinite}.base:before{content:'';position:absolute;bottom:2.7cqw;width:100%;height:1px;background:#b1e9c72b}.base:after{content:'';position:absolute;bottom:2.65cqw;width:20%;height:.17cqw;background:linear-gradient(90deg,transparent,var(--aqua),transparent);animation:sweep 6s ease-in-out infinite alternate}.spark{mask-image:linear-gradient(90deg,#0003 35%,#000 62%);position:absolute;inset:0;width:100%;height:100%;opacity:.48;z-index:0}.spark path{stroke-dasharray:170 1160;animation:trace 8s linear infinite}.brb .spark{transform:scaleX(-1)}.counter{display:flex;align-items:center;gap:1.2cqw;margin-top:2cqw;font:800 3.1cqw monospace;color:var(--lime)}.counter[hidden]{display:none}.counter small{font-size:1.2cqw;color:white}.counter:before{content:'';width:2cqw;height:2cqw;border:2px solid var(--aqua);border-right-color:transparent;border-radius:50%;animation:spin 4s linear infinite}.brief{font-size:11px;color:#9ca8b0;text-align:center;margin-top:10px} @keyframes breathe{50%{transform:translateY(-.8cqw) scale(1.025)}}@keyframes spin{to{transform:rotate(360deg)}}@keyframes sweep{to{transform:translateX(400%)}}@keyframes glow{50%{opacity:.35}}@keyframes trace{to{stroke-dashoffset:-1330}}@keyframes arrive{from{opacity:0;transform:translateY(1.2cqw)}}#scene .fx{position:absolute;inset:0;pointer-events:none;overflow:hidden}#scene:not(.look0) .spark,#scene:not(.look0) .orbit{display:none}.fx svg{width:100%;height:100%}#scene .fx .dust{animation:floatUp 6s linear infinite;transform-box:fill-box;transform-origin:center}#scene .fx .run{stroke-dasharray:120 1400;animation:lineRun 4s linear infinite}#scene .fx .scan{animation:scanDown 4s ease-in-out infinite alternate}#scene .fx .beam{animation:beams 5s ease-in-out infinite alternate;transform-origin:50% 50%}\n#scene.look1{--lime:#ff84fc;--aqua:#75eaff;background:radial-gradient(ellipse at 50% 73%,#381376,#120b2e 54%,#050617 86%)}#scene.look1.brb{--lime:#78e8ff;--aqua:#fc82fe;background:radial-gradient(ellipse at 50% 70%,#163071,#121339 51%,#050617 84%)}.look1 .art{width:34%;height:43%;top:6%;right:33%;filter:hue-rotate(123deg) saturate(1.6) drop-shadow(0 0 1.7cqw #a848ec);z-index:2}.look1.brb .art{width:40%;height:43%;top:7%;left:30%;filter:hue-rotate(74deg) drop-shadow(0 0 1.5cqw #33acff)}.look1 .copy,.look1.brb .copy{top:61%;left:0;width:100%;text-align:center}.look1 .eyebrow{display:none}.look1 .copy h1,.look1.brb .copy h1{font:950 italic 7.95cqw/1 Inter,system-ui;white-space:nowrap;letter-spacing:-.46cqw;text-align:center;margin:0 0 1.1cqw;text-shadow:0 .4cqw 0 #4a2981,0 0 1.4cqw #ba43f883}.look1 .copy h1 br,.look2 .copy h1 br{display:none}.look1 .copy h1 span,.look2 .copy h1 span{margin-left:1.5cqw}.look1 .subtitle{font:bold 1.36cqw monospace;text-transform:uppercase;letter-spacing:.3cqw}.look1 .counter,.look2 .counter{justify-content:center;margin-top:1cqw}.sunset{position:absolute;background:linear-gradient(#ffb980,#ff47b2 50%,#8b36ee);width:30%;aspect-ratio:1;left:35%;top:9%;border-radius:50%;mask-image:repeating-linear-gradient(#000 0 6%,transparent 6% 7.2%);opacity:.8}.floor{position:absolute;inset:0;perspective:27cqw;overflow:hidden;mask-image:linear-gradient(transparent 55%,black 78%)}.floor:before{content:'';position:absolute;width:240%;height:160%;left:-70%;top:28%;transform:rotateX(66deg);background:linear-gradient(90deg,#9374fa88 1px,transparent 1px),linear-gradient(#ff62ef99 1px,transparent 1px);background-size:6cqw 4cqw;animation:drive 2.6s linear infinite}\n#scene.look2{--lime:#ffe6af;--aqua:#c89447;background:radial-gradient(ellipse at 50% 30%,#372713 0%,#100e0b 45%,#050607 75%)}#scene.look2.brb{--lime:#f7f6ff;--aqua:#a3bad6;background:radial-gradient(ellipse at 50% 30%,#1b2b3b,#0a1017 44%,#04060a 78%)}.look2 .art,.look2.brb .art{top:11%;left:39%;width:22%;height:33%;filter:drop-shadow(0 0 1.4cqw #edba5944)}.look2.brb .art{filter:grayscale(1) brightness(1.45) drop-shadow(0 0 2cqw #c8dbfa77)}.look2 .copy,.look2.brb .copy{left:0;top:62%;text-align:center;width:100%}.look2 .copy h1,.look2.brb .copy h1{font:500 7cqw/1 Georgia,serif;letter-spacing:-.26cqw;text-align:center;text-shadow:0 .4cqw 1cqw black;margin:1.3cqw 0}.look2 .eyebrow{justify-content:center;letter-spacing:.46cqw}.look2 .eyebrow:after{content:'';width:2.8cqw;height:.19cqw;background:var(--lime)}.look2 .subtitle{font:italic 1.8cqw Georgia,serif;color:#dbd6c8}.look2 .cap img{filter:grayscale(1)}.halo{position:absolute;left:50%;top:27%;transform:translate(-50%,-50%);width:21cqw;aspect-ratio:1;border:1px solid var(--lime);box-shadow:0 0 3cqw #ffc47330,inset 0 0 2cqw #ffc47330;border-radius:50%}.halo:before{content:'';position:absolute;inset:-6%;border-radius:50%;border:1px dashed var(--aqua);animation:spin 100s linear infinite}\n#scene.look3{--lime:#ffbd51;--aqua:#ff3424;background:linear-gradient(110deg,#110707 12%,#260b0d 58%,#b72810 100%)}#scene.look3.brb{--lime:#fff26f;--aqua:#ff9b19;background:linear-gradient(110deg,#733111,#1f1005 48%,#0e0d0a 72%)}.look3 .copy h1,.look3.brb .copy h1{font-style:italic;line-height:.96;letter-spacing:-.48cqw;transform:skewX(-6deg)}.look3 .art{width:59%;right:-7%;top:8%;filter:grayscale(1) sepia(1) saturate(5) hue-rotate(315deg) contrast(1.25) drop-shadow(0 0 1cqw #ff493755)}.look3.brb .art{left:-6%;width:55%;filter:grayscale(1) sepia(1) saturate(4) contrast(1.2)}.look3 .cap img{filter:grayscale(1)}.look3 .fx:after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(120deg,transparent 0 12px,#ffcc553b 12px 14px);clip-path:polygon(53% 0,56% 0,22% 100%,19% 100%);opacity:.7}\n#scene.look4{--lime:#91faff;--aqua:#378dff;background:radial-gradient(ellipse at 74% 48%,#0c315a,#050f20 51%,#030815)}#scene.look4.brb{--lime:#adff64;--aqua:#39f7b3;background:radial-gradient(ellipse at 26% 48%,#06382e,#061b19 46%,#030c09)}.look4 .art,.look4.brb .art{width:40%;height:66%;top:17%;right:6%;filter:hue-rotate(102deg) saturate(1.5) drop-shadow(0 0 1cqw #3ba6ee88);mask:repeating-linear-gradient(#000 0 3px,#000a 3px 4px)}.look4.brb .art{left:5%;filter:drop-shadow(0 0 1cqw #35de6988)}.look4 .copy h1,.look4.brb .copy h1{font:900 8.2cqw/.96 monospace;letter-spacing:-.44cqw}.look4 .subtitle{font:1.65cqw monospace}.look4 .eyebrow:before{width:.75cqw;height:1.15cqw;animation:glow 1s infinite}.look4 .fx:after{content:'';position:absolute;inset:0;background:linear-gradient(transparent 0%,var(--lime) 50%,transparent 100%);height:12%;opacity:.07;animation:scanDown 5s linear infinite}\n@keyframes scanDown{from{transform:translateY(0)}to{transform:translateY(48cqw)}}@keyframes floatUp{0%{opacity:0;transform:translateY(5cqw)}40%{opacity:.85}100%{opacity:0;transform:translateY(-8cqw)}}@keyframes beams{to{transform:scale(1.06) translateX(-1.4cqw)}}@keyframes drive{to{background-position:0 4cqw}}@keyframes lineRun{to{stroke-dashoffset:-1520}}.subtitle{max-width:43cqw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.look1 .subtitle,.look2 .subtitle{max-width:94cqw;margin:auto}.counter[hidden]{display:none!important}@media(prefers-reduced-motion:reduce){#scene *,#scene *:before,#scene *:after{animation:none!important}}";
 card.id='scene';root.append(css,card);let last='',name='',t=0,phase='';
 function buildFX(i,br){const fx=document.createElement('div');fx.className='fx';let svg='',extra='',x=br?250:740;const color='var(--lime)';if(i===1)extra='<div class="sunset"></div><div class="floor"></div>';if(i===2){extra='<div class="halo"></div>';svg='<path d="M0 152H374M626 152H1000M0 156H345M655 156H1000" stroke="var(--aqua)" opacity=".5"/>'}
if(i===3){for(let n=0;n<28;n++){const yy=n*27;svg+='<path class="run" d="M-150 '+yy+' l1450 -235" stroke="var(--lime)" stroke-width="'+(n%5?1:4)+'" opacity=".55" style="animation-delay:-'+n*.67+'s;animation-duration:'+(1.5+n%3)+'s"/>'}svg+='<g class="beam" transform="skewX(-26)"><path d="M'+(x-92)+' -100l-333 800h122l334 -800z" fill="var(--aqua)" opacity=".25"/><path d="M'+(x+212)+' -100l-333 800h22l334 -800z" fill="var(--lime)" opacity=".6"/></g>'}
if(i===4){svg+='<g fill="none" stroke="var(--lime)" opacity=".58"><path d="M'+x+' 0v562 M0 281h1000" opacity=".3" stroke-dasharray="5 7"/><g transform="translate('+x+' 281)"><circle r="196" stroke-dasharray="1 7" stroke-width="7"/><circle r="178"/><circle r="139" stroke-dasharray="2 5"/><path d="M-190 -125v-65h65M125 -190h65v65M190 125v65h-65M-125 190h-65v-65" stroke-width="3"/><g style="animation:spin 6s linear infinite"><path d="M0 0L-88 -152A176 176 0 0 1 0 -176Z" fill="var(--aqua)" opacity=".22"/><path d="M0 0V-176" stroke-width="2"/></g></g></g>'}
if(i>0)for(let n=0;n<85;n++)svg+='<circle class="dust" cx="'+((n*237)%1000)+'" cy="'+((n*137)%562)+'" r="'+(.55+(n%4)*.37)+'" fill="'+color+'" style="animation-delay:-'+(n*.71)+'s;animation-duration:'+(4+n%6)+'s"/>';
fx.innerHTML=extra+'<svg viewBox="0 0 1000 562" aria-hidden="true">'+svg+'</svg>';card.prepend(fx)}

 const clock=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'});
 function tick(){if(!host.isConnected||!phase){clearInterval(t);t=0;return}const seconds=Math.max(0,Math.ceil(Number(host.dataset.until||0)-Date.now()/1000));card.querySelector('#clock').textContent=clock.format(new Date())+' ET';card.querySelector('#counter').hidden=!seconds;card.querySelector('#remain').textContent=(seconds>=3600?Math.floor(seconds/3600)+':'+String(Math.floor(seconds/60)%60).padStart(2,'0'):Math.floor(seconds/60))+':'+String(seconds%60).padStart(2,'0');}
 return (s,title,ov)=>{
   phase=s==='soon'||s==='brb'?s:'';if(!phase){if(t)clearInterval(t);t=0;return}
   const br=s==='brb',n=ov?.[s+'Style']??(br?3:1);
   if(last!==s+n){last=s+n;card.className=s+' look'+n;
   card.innerHTML='<svg class="spark" viewBox="0 0 1000 562" fill="none"><defs><path id="trace" d="M-10 444L45 401 80 431 121 390 156 415 211 361 255 385 315 332 371 365 402 343 457 375 510 291 568 317 625 208 682 233 740 182 776 213 826 132 875 165 949 80 982 102 1012 55"/></defs><use href="#trace" stroke="var(--aqua)" stroke-width="2"/></svg><div class="orbit"></div><img class="art" alt="" src="/assets/anim/'+(br?'bust':'charge')+'.webp"><div class="cap"><img src="/assets/emblem-green.png" alt=""><strong>#1 INDICATORS</strong><time class="mono" id="clock"></time></div><div class="copy"><div class="eyebrow mono">'+(br?'Session break':'Pre-market coverage')+'</div><h1>'+(br?'BE RIGHT<br><span>BACK.</span>':'STARTING<br><span>SOON.</span>')+'</h1><div class="subtitle"></div><div class="counter" id="counter" hidden><small>'+(br?'BACK IN':'STARTS IN')+'</small><strong id="remain"></strong></div></div><div class="base mono"><i></i><span>Chat is open</span><span>1INDICATORS.COM</span></div>';
   buildFX(n,br);card.querySelector('.art').src=n===2?'/assets/emblem-gold.png':'/assets/anim/'+(br?['bust','charge','','stand','bust']:['charge','head','','charge','head'])[n]+'.webp';card.querySelector('.eyebrow').textContent=(br?['Session break','Stand by','Intermission','Pit stop','Stand by  /  02']:['Pre-market coverage','Futures live','The opening session','Market open prep','Initializing  /  01'])[n]
   }
   if(title!==undefined)name=title;card.querySelector('.subtitle').textContent=name||'';
   host.dataset.until=ov?.sceneClock?.scene===s?ov.sceneClock.until:0;tick();if(!t)t=setInterval(tick,500);
 };
}

export function stage(box) {
  box.classList.add('lr-stage');
  box.innerHTML = `<div class="lr-scrs"><video class="lr-scr" autoplay playsinline muted></video></div><div class="lr-cams"></div>
    <div class="lr-card"></div>
    <div class="lr-ovs"><img class="lr-logo" src="/assets/emblem-green.png" alt=""><div class="lr-tmr"><small></small><b></b></div>
      <div class="lr-msg"><b></b><span></span></div><div class="lr-ban"><img class="lr-blg" src="/assets/emblem-green.png" alt=""><div><b></b><span></span></div></div><div class="lr-tick"><img class="lr-blg" src="/assets/emblem-green.png" alt=""><span></span></div><div class="lr-anim"></div></div>`;
  const scr = box.querySelector('.lr-scr'), scrsEl = box.querySelector('.lr-scrs'), camsEl = box.querySelector('.lr-cams'), vids = new Map();
  let cur = { screen: null, screens: [], cams: [] }; const updateScene=breakScreen(box.querySelector('.lr-card'));
  // two or more screens side by side (J 8:24pm ET 17 Dec "an option to share both screens")
  const drawScreens = () => { const list = cur.screens.filter(x => x.stream); scrsEl.dataset.n = Math.max(1, list.length);
    const vs = [...scrsEl.querySelectorAll('video')];
    while (vs.length < Math.max(1, list.length)) { const v = document.createElement('video'); v.className = 'lr-scr'; v.autoplay = v.playsInline = v.muted = true; scrsEl.append(v); vs.push(v); }
    scrsEl.classList.toggle('tiles', !!cur.tiles); scrsEl.dataset.lay = cur.tiles ? 'grid' : cur.lay || 'auto';
    { const f = cur.frac || {}, n = list.length, lay = scrsEl.dataset.lay, two = v => `minmax(0,${v}fr) minmax(0,${1 - v}fr)`; let gc = '', gr = ''; /* dragged dividers (J 5:15pm ET 20 Dec): tiles bigger or smaller, same structure */
      if (lay === 'grid') { if (f.c && n >= 2) gc = two(f.c); if (f.r && n > 2) gr = two(f.r); } else if (lay === 'split' && n === 2 && f.c) gc = two(f.c); else if (lay === 'focus' && n >= 2 && f.c) gc = two(f.c); else if (lay === 'stack' && n === 2 && f.r) gr = two(f.r);
      // 2x2: the top row and the bottom row each have their own left-right line (J 5:21pm ET 20 Dec "top and bottom screens should be independent of each other in length")
      let cells = null; if (lay === 'grid' && n === 4 && (f.c || f.c2)) { const c1 = f.c || 0.5, c2 = f.c2 == null ? c1 : f.c2; if (Math.abs(c1 - c2) > 0.002) { const a = Math.min(c1, c2), b = Math.abs(c1 - c2), d = 1 - Math.max(c1, c2); gc = `minmax(0,${a}fr) minmax(0,${b}fr) minmax(0,${d}fr)`; cells = [c1 > c2 ? '1 / 3' : '1 / 2', c1 > c2 ? '3 / 4' : '2 / 4', c2 > c1 ? '1 / 3' : '1 / 2', c2 > c1 ? '3 / 4' : '2 / 4']; } }
      scrsEl.style.gridTemplateColumns = gc; scrsEl.style.gridTemplateRows = gr; scrsEl._cells = cells; }
    const free = !cur.tiles && cur.lay === 'free', nFree = list.length, cols = Math.ceil(Math.sqrt(nFree || 1)), rows = Math.ceil((nFree || 1) / cols);
    vs.forEach((v, i) => { { const id = list[i] ? String(list[i].id || '') : '', nk = id.includes(':') ? id : (() => { const [u, n] = id.split('#'); return u + ':screen' + (n || ''); })(), c = list[i] && !list[i].cam && cur.crop ? (cur.crop[id] || cur.crop[nk]) : null; /* crop: only that part of the screen shows (J 5:25pm ET 20 Dec) */
        if (c) { v.dataset.crop = [c.x, c.y, c.w, c.h].join(','); v.style.objectViewBox = `inset(${c.y * 100}% ${(1 - c.x - c.w) * 100}% ${(1 - c.y - c.h) * 100}% ${c.x * 100}%)`; } else { delete v.dataset.crop; v.style.objectViewBox = ''; } }
      { const cc = scrsEl._cells; v.style.gridColumn = cc && cc[i] ? cc[i] : ''; v.style.gridRow = cc && cc[i] ? (i < 2 ? '1' : '2') : ''; } if (list[i]) { v.classList.toggle('cam', !!list[i].cam); v.dataset.name = list[i].name || ''; v.dataset.sid = list[i].id || '';
        // Free layout (J 9:08pm ET 17 Dec "grab and resize the screen"): saved spot, else a neat grid to start from
        const pp = !cur.tiles && cur.lay === 'pip' && i > 0 && list[i] && (cur.spos || {})[list[i].id]; /* J 12:14am ET 18 Dec: drag + resize the small picture in picture */
        if (pp) { v.style.left = pp.x + '%'; v.style.top = pp.y + '%'; v.style.width = pp.w + '%'; v.style.right = v.style.bottom = 'auto'; v.style.zIndex = '3'; }
        else if (free) { const sp = (cur.spos || {})[list[i].id] || { x: (i % cols) * (100 / cols), y: Math.floor(i / cols) * (100 / rows), w: 100 / Math.max(cols, rows) };
          v.style.left = sp.x + '%'; v.style.top = sp.y + '%'; v.style.width = sp.w + '%'; if (sp.h) { v.style.height = sp.h + '%'; v.style.aspectRatio = 'auto'; v.style.objectFit = 'cover'; } else v.style.height = v.style.aspectRatio = v.style.objectFit = ''; /* own height = cropped to the box (J 5:03pm ET 20 Dec) */ const zk = Object.keys(cur.spos || {}).indexOf(list[i].id); v.style.zIndex = String(zk < 0 ? i + 1 : 20 + zk); } else { v.style.left = v.style.top = v.style.width = v.style.zIndex = v.style.right = v.style.bottom = v.style.height = v.style.aspectRatio = v.style.objectFit = ''; } } const s2 = list[i] ? list[i].stream : null; if (i >= Math.max(1, list.length)) { v.remove(); return; } if (v.srcObject !== s2) { v.srcObject = s2; if (s2) v.play().catch(() => {}); } }); };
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
      if (fr) { el.style.left = fr.x + '%'; el.style.top = fr.y + '%'; el.style.width = fr.w + '%'; if (fr.h) { el.style.height = fr.h + '%'; el.style.aspectRatio = 'auto'; } else el.style.height = el.style.aspectRatio = ''; } else { el.style.left = el.style.top = el.style.width = el.style.height = el.style.aspectRatio = ''; }
      const k = c.corner || 'br'; per[k] = (per[k] || 0) + 1;
      el.dataset.c = k; el.style.setProperty('--i', per[k] - 1); el.style.order = i;
      if (el.parentNode !== camsEl) camsEl.append(el);
    });
  };
  // OVERLAYS: banner / ticker / chat message / logo / countdown (fade in and out)
  const ovEl = box.querySelector('.lr-ovs'), q = s => ovEl.querySelector(s); let tmrT = 0, ovCur = null;
  // ANIMATIONS (J 10:07pm ET 17 Dec "custom animations that have to do with the website and the bull"): played once on every screen
  let animAt = null, animT = 0;
  if(!document.getElementById('indSignalStyles')){const styles=document.createElement('style');styles.id='indSignalStyles';styles.textContent='@keyframes indPulse{from{transform:scaleY(.3);opacity:.5}to{transform:scaleY(1);opacity:1}}';document.head.append(styles)}
  const playAnim = an => {
    const el = q('.lr-anim'), A = '/assets/anim/', B = '/assets/emblem-green.png', G = '/assets/emblem-gold.png', t = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), tx = an.text ? t(an.text) : '';
    const lt = (tone, kick, title, sub, img = B) => `<div class="l3 ${tone.split(' ').map(x => 'l3-' + x).join(' ')}"><i class="l3-bar"></i><div class="l3-p"><span class="l3-ic"><i class="l3-ring"></i><img src="${img}" alt=""></span><div class="l3-tx"><small>${kick}</small><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div><i class="l3-shine"></i></div></div>`;
    const signalCard=(tone,heading,label,symbol)=>[4.8,lt(tone,heading,label,tx,tone==='gold'?G:B).replace('<i class="l3-shine">','<span style="display:inline-flex;align-items:center;gap:.3cqw;padding:0 1.3cqw;color:'+(tone==='red'?'#ff727c':tone==='gold'?'#ffce67':'#81ff89')+';font:800 2.9cqw system-ui"><b>'+symbol+'</b>'+[1,2,3].map(j=>'<i style="width:.24cqw;height:'+(symbol==='↘'?4-j:symbol==='―'?1:j)*.64+'cqw;background:currentColor;animation:indPulse .9s '+(.12*j)+'s alternate infinite"></i>').join('')+'</span><i class="l3-shine">')];
    const T = {
      tap:signalCard('gold','KEY LEVEL','LEVEL TOUCHED','◎'),
      breakout:signalCard('green','PRICE ACTION','BREAKOUT','↗'),
      reject:signalCard('red','PRICE ACTION','LEVEL REJECTED','↘'),
      partial:signalCard('green','TRADE UPDATE','PARTIAL EXIT','◔'),
      trail:signalCard('gold','RISK UPDATE','STOP ADJUSTED','⇡'),
      flat:signalCard('green','TRADE UPDATE','POSITION CLOSED','―'),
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
    ovCur = ov || {}; updateScene(box.dataset.scene,undefined,ovCur); const o = ovCur, col = o.color || '#39ff14';
    ovEl.style.setProperty('--brand', col); ovEl.dataset.style = o.style || 'brand'; ovEl.dataset.ban = o.banAt || 'bl'; ovEl.dataset.tick = o.tickAt || 'bottom'; ovEl.dataset.blg = o.banLogo ? '1' : '0'; box.dataset.names = o.names === false ? '0' : '1';
    { const te = q('.lr-tick'); if (!te.classList.contains('drag')) { if (o.tickY != null) Object.assign(te.style, { top: o.tickY + '%', bottom: 'auto' }); else te.style.top = te.style.bottom = ''; } }
    { const be = q('.lr-ban'), xy = o.banXY; if (be.classList.contains('drag')) { /* being dragged in the Studio */ } else if (xy) { ovEl.dataset.ban = 'free'; Object.assign(be.style, { left: xy.x + '%', top: xy.y + '%', right: 'auto', bottom: 'auto', translate: 'none' }); } else for (const k of ['left', 'top', 'right', 'bottom', 'translate']) be.style[k] = ''; }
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
    set(o) { const screens = o.screens || (o.screen ? [{ id: 'scr', stream: o.screen }] : []); cur = { lay: o.lay || 'auto', spos: o.spos || null, frac: o.frac || null, crop: o.crop || null, tiles: !!o.tiles, screen: (screens.find(x => x.stream) || {}).stream || null, screens, cams: o.cams || (o.cam ? [{ id: 'cam', stream: o.cam, corner: 'br' }] : []) }; drawScreens(); draw(); },
    scene(s,title) {box.dataset.scene=s;updateScene(s,title,ovCur);draw();},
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
      if (t.music && (p.uid === L.hostUid || L.room)) want.set(p.uid + ':music', { session: p.session, name: t.music });
      if (t.sys && ((p.uid === L.main && this.sys) || L.room)) want.set(p.uid + ':sys', { session: p.session, name: t.sys });
      if (this.extra) (this.extra() || []).forEach(id => { const u = String(id).split('#')[0], k = scrKey(id); if (u === p.uid && t[k]) want.set(p.uid + ':' + k, { session: p.session, name: t[k] }); }); /* screens the vertical shows that the main layout does not */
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
    this.shown.forEach((v, k) => { if (!/:(mic|sys|music)$/.test(k) || this.audio.has(k)) return;
      const a = new Audio(); a.autoplay = true; a.muted = !this.loud; a.volume = this.vol; a.srcObject = new MediaStream([v.track]); this.box.append(a); a.play().catch(() => {}); this.audio.set(k, a); });
    this.mutes = new Set(L.mutes || []); this.audio.forEach((a, k) => { a.muted = !this.loud || this.hushed(k); });
    const loc = this.local() || {}, ms = t => (t ? (t._ms || (t._ms = new MediaStream([t]))) : null);
    const pick = (uid, k) => (uid === this.me ? ms(loc[k]) : this.shown.has(uid + ':' + k) ? ms(this.shown.get(uid + ':' + k).track) : null);
    const names = Object.fromEntries(people.map(p => [p.uid, p.name]));
    if (this.stg.overlay) this.stg.overlay(L.ov);
    if (L.tiles) { this.stg.set({ tiles: true, frac: L.frac || null, crop: L.crop || null, screens: L.tiles.map(x => ({ id: x.uid + ':' + x.k, cam: x.k === 'cam', name: names[x.uid] || '', stream: pick(x.uid, x.k) })), cams: (L.cams || []).map(c => ({ id: c.uid, corner: c.corner, show: c.show, free: c.free, shape: c.shape, mirror: c.mirror, size: c.size, name: names[c.uid], stream: pick(c.uid, 'cam') })) }); return; }
    this.stg.set({ lay: L.lay || (L.split ? 'split' : 'auto'), spos: L.spos || null, frac: L.frac || null, crop: L.crop || null, screens: (L.screens || (L.main ? [L.main] : [])).map(u => ({ id: u, stream: pick(u.split('#')[0], scrKey(u)) })), cams: (L.cams || []).map(c => ({ id: c.uid, corner: c.corner, show: c.show, free: c.free, shape: c.shape, mirror: c.mirror, size: c.size, name: people.length > 1 ? names[c.uid] : '', stream: pick(c.uid, 'cam') })) });
  }
  has(kind) { return [...this.shown.keys()].some(k => k.endsWith(':' + kind)) || (kind === 'video' && !!(this.L && this.me && (this.local().screen || this.local().cam))); }
  stop() { this.audio.forEach(a => a.remove()); this.audio.clear(); this.shown.clear(); }
}
