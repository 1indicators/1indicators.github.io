// Shared pieces for our own live room (J 7:29pm ET 17 Dec): talks to /api/rtc, which talks to Cloudflare Realtime (SFU).
// One Peer = one SFU session = one RTCPeerConnection. push() sends our tracks, pull() plays someone else's.
export const api = async (a, body = {}) => {
  let r, j; try { r = await fetch('/api/rtc', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a, ...body }) }); j = await r.json(); } catch { j = { error: 'net' }; }
  if (!r || !r.ok || j.error) { const e = new Error(j.detail || j.error || 'failed'); e.code = j.error; throw e; }
  return j;
};
export const state = async () => { try { const r = await fetch('/api/rtc', { credentials: 'same-origin' }); return await r.json(); } catch { return { error: 'net' }; } };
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
      await this.pc.setRemoteDescription(r.answer);
      tx.forEach((x, i) => { x._name = tracks[i].name; });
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

// THE STAGE: what members see. Scenes are drawn on each viewer's screen from the tracks the host sends,
// so switching scenes is instant and never depends on the host's tab staying in front.
export const SCENE_NAMES = { live: 'Live', screen: 'Screen only', cam: 'Camera only', brb: 'Be right back', soon: 'Starting soon' };
export function stage(box) {
  box.classList.add('lr-stage');
  box.innerHTML = `<video class="lr-scr" autoplay playsinline muted></video><video class="lr-cam" autoplay playsinline muted></video>
    <div class="lr-card"><img src="/assets/emblem-green.png" alt=""><b class="lr-ct"></b><span class="lr-cs"></span></div>`;
  const scr = box.querySelector('.lr-scr'), cam = box.querySelector('.lr-cam');
  return {
    set({ screen, cam: c }) { if (scr.srcObject !== screen) scr.srcObject = screen || null; if (cam.srcObject !== c) cam.srcObject = c || null; box.classList.toggle('has-scr', !!screen); box.classList.toggle('has-cam', !!c); },
    scene(s, title, sub) { box.dataset.scene = s; box.querySelector('.lr-ct').textContent = s === 'brb' ? 'Be right back' : s === 'soon' ? 'Starting soon' : ''; box.querySelector('.lr-cs').textContent = sub || title || ''; },
  };
}
