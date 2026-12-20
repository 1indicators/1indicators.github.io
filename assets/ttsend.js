// SEND TO TIKTOK (J 11:42am ET 20 Dec "can we set it up in the studio so we can go tik tok live here").
// TikTok LIVE is vertical (1080x1920) and only takes RTMP. This tab paints the Studio preview (same painter as
// Send to YouTube) into a vertical frame, encodes H.264 + AAC with WebCodecs, packs them as RTMP messages and
// sends them over a WebSocket to /api/ttrelay, which holds the TCP connection to TikTok and the stream key.
import { painter } from './ytsend.js?v=18';

const W = 1080, H = 1920, FPS = 30, GOP = FPS * 2, VBR = 3500000, ABR = 128000, RATE = 44100, CHUNK = 4096;

const vCfg = (codec, hw) => ({ codec, width: W, height: H, bitrate: VBR, framerate: FPS, latencyMode: 'realtime', avc: { format: 'avc' }, hardwareAcceleration: hw });
const aCfg = () => ({ codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: ABR });
async function pickVideo() {
  if (!('VideoEncoder' in window)) return null;
  for (const c of ['avc1.640028', 'avc1.4d4028', 'avc1.640032']) for (const hw of ['prefer-hardware', 'no-preference']) {
    try { if ((await VideoEncoder.isConfigSupported(vCfg(c, hw))).supported) return vCfg(c, hw); } catch { /* next */ }
  }
  return null;
}
export async function support() {
  if (!('VideoEncoder' in window)) return { ok: false, why: 'This browser can\'t send vertical live video. Use Chrome or Edge.' };
  if (!(await pickVideo())) return { ok: false, why: 'This computer can\'t encode vertical H.264 video in the browser.' };
  const a = 'AudioEncoder' in window && (await AudioEncoder.isConfigSupported(aCfg()).catch(() => ({}))).supported;
  if (!a) return { ok: false, why: 'This browser can\'t make the live sound (AAC). Use Chrome or Edge on Windows or Mac.' };
  return { ok: true };
}

// ---------- RTMP / FLV packing ----------
const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let p = 0; a.forEach(x => { o.set(x, p); p += x.length; }); return o; };
export function rtmpMsg(csid, type, msid, ts, body, size = CHUNK) {
  ts = Math.max(0, Math.round(ts)) >>> 0;
  const ext = ts >= 0xffffff, t = ext ? 0xffffff : ts, parts = [];
  const h = new Uint8Array(12 + (ext ? 4 : 0)), dv = new DataView(h.buffer);
  h[0] = csid & 63; h[1] = t >> 16; h[2] = (t >> 8) & 255; h[3] = t & 255;
  h[4] = body.length >> 16; h[5] = (body.length >> 8) & 255; h[6] = body.length & 255; h[7] = type; dv.setUint32(8, msid, true);
  if (ext) dv.setUint32(12, ts);
  for (let o = 0; o < body.length; o += size) {
    if (o) { const c = new Uint8Array(1 + (ext ? 4 : 0)); c[0] = 0xc0 | (csid & 63); if (ext) new DataView(c.buffer).setUint32(1, ts); parts.push(c); } else parts.push(h);
    parts.push(body.subarray(o, o + size));
  }
  return cat(...parts);
}
const te = new TextEncoder();
const aStr = s => { const b = te.encode(s); return cat(Uint8Array.of(2, b.length >> 8, b.length & 255), b); };
const aNum = n => { const b = new Uint8Array(9); new DataView(b.buffer).setFloat64(1, n); return b; };
const aBool = v => Uint8Array.of(1, v ? 1 : 0);
const aEcma = o => { const e = Object.entries(o), n = new Uint8Array(5); n[0] = 8; new DataView(n.buffer).setUint32(1, e.length);
  return cat(n, ...e.map(([k, v]) => { const kb = te.encode(k); return cat(Uint8Array.of(kb.length >> 8, kb.length & 255), kb, typeof v === 'boolean' ? aBool(v) : typeof v === 'number' ? aNum(v) : aStr(String(v))); }), Uint8Array.of(0, 0, 9)); };
const vTag = (key, seq, data) => cat(Uint8Array.of(key ? 0x17 : 0x27, seq ? 0 : 1, 0, 0, 0), data);
const aTag = (seq, data) => cat(Uint8Array.of(0xaf, seq ? 0 : 1), data);

// ---------- vertical frame ----------
// LOOK PER APP (J 12:45pm ET 20 Dec "show the tik and insta format so we can customize it separately"): each app has its own
// settings, saved in this browser (localStorage oneind_vert_tt / _ig) and read every frame, so changes show live while sending.
export const DEF = { layout: 'middle', y: 330, zoom: 1, cx: 0.5, head: '#1 INDICATORS', live: true, foot: '1INDICATORS.COM', sub: 'Full stream, chat, and much more at', bg: 'blur', camY: 0.5, cy: 0.5, showCam: true, cards: true, banOn: true, animOn: true, scrs: null, crops: null, boxes: null };
const OPTS = {};
export function loadOpts(p) { if (!OPTS[p]) { let o = {}; try { o = JSON.parse(localStorage.getItem('oneind_vert_' + p) || '{}') || {}; } catch { /* */ } if (o.sub === 'Full stream + chat on the website') o.sub = DEF.sub; OPTS[p] = { ...DEF, ...o }; } return OPTS[p]; }
export function saveOpts(p, o) { OPTS[p] = { ...DEF, ...o }; try { localStorage.setItem('oneind_vert_' + p, JSON.stringify(OPTS[p])); } catch { /* private */ } }
export const SIZE = { W, H };
// which part of the 16:9 stream the vertical's stream window shows, as fractions of the stream (for the box drawn on the Studio stream)
export function cropFrac(o, r) { if (!r || !r.w || !r.h) return null; const br = r.w / r.h, sr = 16 / 9, z = Math.max(1, +o.zoom || 1);
  let fw = 1, fh = 1; if (sr > br) fw = br / sr; else fh = sr / br; fw /= z; fh /= z;
  const cx = Math.max(0, Math.min(1, +o.cx || 0.5)), cy = Math.max(0, Math.min(1, o.cy == null ? 0.5 : +o.cy));
  return { x: Math.max(0, Math.min(1 - fw, cx - fw / 2)), y: Math.max(0, Math.min(1 - fh, cy - fh / 2)), w: fw, h: fh, base: { fw: fw * z, fh: fh * z } }; }

export function verticalPainter(box, getOpts = () => DEF, camTrack = () => null, scrTracks = () => null) {
  // OWN SCREENS (J 4:50pm ET 20 Dec "we can each share a different screen on vertical"): scrTracks() = the shared screens picked for the vertical
  // (any of them, whatever the main stream layout shows). They are stacked top to bottom in the stream box, each kept whole (zoom still crops).
  const scrVs = new Map(), scrList = () => { const ts = (scrTracks() || []).filter(t => t && t.readyState === 'live').slice(0, 4); for (const [id, v] of scrVs) if (!ts.some(t => t.id === id)) { v.srcObject = null; scrVs.delete(id); }
    return ts.map(t => { let v = scrVs.get(t.id); if (!v) { v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = new MediaStream([t]); v.play().catch(() => {}); scrVs.set(t.id, v); } v._sid = t._sid || t.id; return v; }).filter(v => v.videoWidth); };
  // when the vertical shows its own camera, leave the main stream's camera bubbles out of the stream picture (J 1:28pm ET 20 Dec)
  /* camTrack may give one camera or a list: everyone on the stream shares the camera box (J 4:19pm ET 20 Dec "i can only see me and he can only see him on vertical") */
  const camList = () => [].concat(camTrack() || []).filter(t => t && t.readyState === 'live').slice(0, 4), camVs = new Map();
  const ownCam = () => { const o = getOpts() || DEF; return camList().length > 0 && (o.layout === 'cam' || (o.layout === 'custom' && o.showCam !== false && !!(o.boxes && o.boxes.cam))); };
  const animOn = () => (getOpts() || DEF).animOn !== false, paintAn = painter(box, { animOnly: true, size: { w: W, h: H } }), animV = () => { if (!animOn()) return; const c = paintAn(); if (paintAn.has) ctx.drawImage(c, 0, 0); };
  const paint = painter(box, { noCams: ownCam, noBan: () => true, noAnim: animOn }), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { alpha: false });
  const small = document.createElement('canvas'); small.width = 54; small.height = 96; const sx = small.getContext('2d');
  const camV = document.createElement('video'); camV.muted = true; camV.playsInline = true; let camId = '';
  // draw part of the 16:9 picture into a box: zoom crops it, cx moves the crop left/right
  let cyNow = 0.5, SRC = null, scrNow = [];
  // one shared screen, whole, inside a box (zoom still crops it)
  const cropOf = v => { const cs = (getOpts() || DEF).crops, id = String(v._sid || ''), nk = id.includes(':') ? id : (() => { const [u, n] = id.split('#'); return u + ':screen' + (n || ''); })(), c = cs && (cs[nk] || cs[id]); return c && c.w > 0 && c.h > 0 ? c : null; }; /* the vertical's own crop of each screen (J 5:25pm ET 20 Dec), separate from the livestream's */
  const putV = (v, x, y, w, h, zoom, cx) => { const c = cropOf(v), ox = c ? c.x * v.videoWidth : 0, oy = c ? c.y * v.videoHeight : 0, vw = c ? c.w * v.videoWidth : v.videoWidth, vh = c ? c.h * v.videoHeight : v.videoHeight, cw = vw / zoom, chh = vh / zoom, sx0 = ox + Math.max(0, Math.min(vw - cw, cx * vw - cw / 2)), sy0 = oy + Math.max(0, Math.min(vh - chh, cyNow * vh - chh / 2));
    const k = Math.min(w / cw, h / chh), dw = cw * k, dh = chh * k; ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h); ctx.drawImage(v, sx0, sy0, cw, chh, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); };
  let tiles = [];
  const put = (src, x, y, w, h, zoom, cx) => { const own = src === SRC ? scrNow : null; tiles = [];
    if (own && own.length) { const n = own.length, gap = n > 1 ? 8 : 0, th = (h - gap * (n - 1)) / n; ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h);
      own.forEach((v, i) => { const ty = Math.round(y + i * (th + gap)); tiles.push({ id: v._sid, x, y: ty, w, h: Math.round(th) }); putV(v, x, ty, w, Math.round(th), zoom, cx); if (i) { ctx.fillStyle = '#39ff14'; ctx.fillRect(x, ty - gap / 2 - 2, w, 4); } });
      return; }
    const sr = src.width / src.height, br = w / h; let sw = src.width, sh = src.height;
    if (sr > br) sw = sh * br; else sh = sw / br;
    sw /= zoom; sh /= zoom;
    const sx0 = Math.max(0, Math.min(src.width - sw, cx * src.width - sw / 2)), sy0 = Math.max(0, Math.min(src.height - sh, cyNow * src.height - sh / 2));
    ctx.drawImage(src, sx0, sy0, sw, sh, x, y, w, h);
  };
  // every piece is drawn by name and its box kept in frame.rects (1080x1920 px), so the Studio preview can drag and resize it
  let R = {};
  const txt = (key, t, x, y, px, weight, color, s = 1) => { if (!t) return; const sz = Math.round(px * s); ctx.font = `${weight} ${sz}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(t, x + 3, y + 3); ctx.fillStyle = color; ctx.fillText(t, x, y);
    const w = ctx.measureText(t).width; R[key] = { x: x - w / 2, y: y - sz * 0.6, w, h: sz * 1.2, cx: x, cy: y, s }; };
  // LIVE badge blinks like a real one (J 1:48pm ET 20 Dec): the dot fades on/off each second, soft red glow pulses
  const pill = (x, y, s = 1) => { const lw = 150 * s, lh = 48 * s, ph = (performance.now() / 1000) % 1, on = ph < 0.55, pulse = 0.5 + 0.5 * Math.cos(ph * Math.PI * 2);
    ctx.save(); ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = (10 + 22 * pulse) * s; ctx.font = `800 ${Math.round(30 * s)}px Inter, system-ui, sans-serif`; ctx.fillStyle = '#ff2d55';
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x - lw / 2, y - lh / 2, lw, lh, lh / 2); ctx.fill(); } else ctx.fillRect(x - lw / 2, y - lh / 2, lw, lh);
    ctx.restore(); ctx.font = `800 ${Math.round(30 * s)}px Inter, system-ui, sans-serif`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
    const tw = ctx.measureText('LIVE').width, dr = 8 * s, gx = x - (tw + dr * 2 + 10 * s) / 2;
    ctx.globalAlpha = on ? 1 : 0.18; ctx.beginPath(); ctx.arc(gx + dr, y, dr, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillText('LIVE', gx + dr * 2 + 10 * s, y + 1); ctx.textAlign = 'center'; R.live = { x: x - lw / 2, y: y - lh / 2, w: lw, h: lh, cx: x, cy: y, s }; };
  // camera into a box (cover crop, camY moves it up/down); round = rounded corners + green edge. Preview shows a stand-in if no camera.
  const camBox = (o, r, round, preview) => {
    const ts = camList(); for (const [id, v] of camVs) if (!ts.some(t => t.id === id)) { v.srcObject = null; camVs.delete(id); }
    const vids = ts.map(t => { let v = camVs.get(t.id); if (!v) { v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = new MediaStream([t]); v.play().catch(() => {}); camVs.set(t.id, v); } return v; }).filter(v => v.videoWidth);
    const ok = vids.length > 0;
    if (!ok && !preview) return false;
    ctx.save(); if (round && ctx.roundRect) { ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 28); ctx.clip(); }
    if (ok) { const n = vids.length, cols = n === 1 ? 1 : 2, rows = n > 2 ? 2 : 1, cw = r.w / cols, ch = r.h / rows, cy = Math.max(0, Math.min(1, +o.camY || 0.5));
      vids.forEach((v, k) => { const bx = r.x + (k % cols) * cw, by = r.y + Math.floor(k / cols) * ch, vr = v.videoWidth / v.videoHeight, br = cw / ch; let sw = v.videoWidth, shh = v.videoHeight;
        if (vr > br) sw = shh * br; else shh = sw / br; ctx.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - shh) * cy, sw, shh, bx, by, cw, ch); }); }
    else { ctx.fillStyle = '#1b241d'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.font = '700 40px Inter, system-ui, sans-serif'; ctx.fillStyle = '#8a948d'; ctx.fillText('Camera', r.x + r.w / 2, r.y + r.h / 2); }
    ctx.restore();
    if (round) { ctx.strokeStyle = '#39ff14'; ctx.lineWidth = 5; if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 28); ctx.stroke(); } else ctx.strokeRect(r.x, r.y, r.w, r.h); }
    R.cam = { ...r }; return true;
  };
  // VERTICAL BREAK SCREENS (J 1:15pm ET 20 Dec "specific be right back and starting soon screen for vertical that take over the whole stream"):
  // when the Studio scene is Starting soon or Be right back, the whole 9:16 frame becomes its own branded card (green = soon, gold = BRB)
  // with the stream title, countdown, ET clock and the bull. Turn off with "Own break screens" in the vertical look.
  const bull = { g: new Image(), y: new Image() }; bull.g.src = '/assets/emblem-green.png'; bull.y.src = '/assets/emblem-gold.png';
  const breakScene = () => { const c = box.querySelector('.lr-card'), sc = c && c.shadowRoot && c.shadowRoot.querySelector('#scene'); if (!sc || !c.getClientRects().length || getComputedStyle(c).display === 'none') return null;
    const k = sc.classList.contains('brb') ? 'brb' : sc.classList.contains('soon') ? 'soon' : ''; if (!k) return null;
    const q = s => { const n = sc.querySelector(s); return n && !n.hidden ? n.textContent.trim() : ''; };
    // follow the main card's theme (J 2:19pm ET 20 Dec): look 0-4 + its colors + its bull art
    const id = Number((sc.className.match(/look(\d)/) || [])[1]) || 0, cs = getComputedStyle(sc), art = sc.querySelector('.art');
    return { k, id, A: cs.getPropertyValue('--lime').trim(), A2: cs.getPropertyValue('--aqua').trim(), art, title: q('.subtitle'), remain: sc.querySelector('#counter') && !sc.querySelector('#counter').hidden ? q('#remain') : '' }; };
  // background colors of each main-card look (same as the .lr-card CSS in rtc.js): [center, middle, edge]
  const LOOKBG = { soon: [['#17432f', '#09180f', '#05090a'], ['#381376', '#120b2e', '#050617'], ['#372713', '#100e0b', '#050607'], ['#b72810', '#260b0d', '#110707'], ['#0c315a', '#050f20', '#030815']],
    brb: [['#123e40', '#07191c', '#05090c'], ['#163071', '#121339', '#050617'], ['#1b2b3b', '#0a1017', '#04060a'], ['#733111', '#1f1005', '#0e0d0a'], ['#06382e', '#061b19', '#030c09']] };
  const fitText = (s, max, px, weight) => { let z = px; ctx.font = `${weight} ${z}px Inter, system-ui, sans-serif`; while (z > 20 && ctx.measureText(s).width > max) { z -= 2; ctx.font = `${weight} ${z}px Inter, system-ui, sans-serif`; } return z; };
  const breakCard = (o, b) => {
    const br = b.k === 'brb', A = b.A || (br ? '#65ffcf' : '#a0ff49'), A2 = b.A2 || (br ? '#52cfff' : '#14edb6'), t = performance.now() / 1000, bgc = LOOKBG[b.k][b.id] || LOOKBG[b.k][0];
    const g = ctx.createRadialGradient(W / 2, 680, 0, W / 2, 680, 1300); g.addColorStop(0, bgc[0]); g.addColorStop(0.5, bgc[1]); g.addColorStop(1, bgc[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // drifting candles along the bottom half
    ctx.save(); ctx.globalAlpha = 0.16; for (let i = 0; i < 26; i++) { const x = ((i * 52 + t * 30) % (W + 60)) - 30, base = 1250 + Math.sin(i * 1.7) * 120 - i * 6, h = 70 + (i * 37 % 110), up = (i * 7) % 3 !== 0;
      ctx.fillStyle = up ? A : '#ff4d5e'; ctx.fillRect(x, base - h, 26, h); ctx.fillRect(x + 12, base - h - 30, 3, h + 60); } ctx.restore();
    // #1 INDICATORS pill
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 40px Inter, system-ui, sans-serif'; const pw = ctx.measureText('#1 INDICATORS').width + 80;
    ctx.fillStyle = '#00000088'; ctx.strokeStyle = A; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W / 2 - pw / 2, 150, pw, 80, 40) : ctx.rect(W / 2 - pw / 2, 150, pw, 80); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText('#1 INDICATORS', W / 2, 192);
    // bull + spinning ring
    const cy = 620, img = b.art && b.art.complete && b.art.naturalWidth ? b.art : b.id === 2 ? bull.y : bull.g; ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(t * 0.6); ctx.strokeStyle = A; ctx.lineWidth = 8; ctx.setLineDash([4, 22]); ctx.beginPath(); ctx.arc(0, 0, 250, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(-t * 1.4); ctx.setLineDash([120, 60]); ctx.lineWidth = 3; ctx.strokeStyle = A2; ctx.beginPath(); ctx.arc(0, 0, 222, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.shadowColor = A; ctx.shadowBlur = 60; ctx.fillStyle = '#00000066'; ctx.beginPath(); ctx.arc(W / 2, cy, 200, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    if (img.complete && img.naturalWidth) { const s = (img === b.art ? 380 : 300) + Math.sin(t * 2) * 8, r = img.naturalWidth / img.naturalHeight, ww = Math.min(s * r, 560), hh = ww / r;
      ctx.save(); if (img === b.art) { const f = getComputedStyle(img).filter; ctx.filter = (f && f.split('drop-shadow')[0].trim()) || 'none'; } ctx.drawImage(img, W / 2 - ww / 2, cy - hh / 2, ww, hh); ctx.restore(); }
    // title
    const l1 = br ? 'BE RIGHT' : 'STARTING', l2 = br ? 'BACK' : 'SOON';
    ctx.save(); ctx.shadowColor = '#000'; ctx.shadowBlur = 20; ctx.fillStyle = '#fff'; fitText(l1, W - 120, 150, 900); ctx.fillText(l1, W / 2, 1010);
    ctx.fillStyle = A; ctx.shadowColor = A; ctx.shadowBlur = 40; fitText(l2, W - 120, 190, 900); ctx.fillText(l2, W / 2, 1180); ctx.restore();
    let y = 1330;
    if (b.title) { ctx.fillStyle = '#d7e3da'; fitText(b.title, W - 140, 46, 600); ctx.fillText(b.title, W / 2, y); y += 90; }
    if (b.remain) { ctx.fillStyle = '#fff'; ctx.font = '800 110px Inter, system-ui, sans-serif'; ctx.fillText(b.remain, W / 2, y + 40); y += 150; }
    // loading bar
    const bw = 640, bx = W / 2 - bw / 2, by = Math.max(y, 1460); ctx.fillStyle = '#ffffff1a'; ctx.fillRect(bx, by, bw, 12);
    const f = (t * 0.35) % 1, seg = 220; ctx.fillStyle = A; ctx.fillRect(bx + Math.max(0, f * (bw + seg) - seg), by, Math.min(seg, f * (bw + seg), bw - Math.max(0, f * (bw + seg) - seg)), 12);
    ctx.fillStyle = '#9fb0a5'; ctx.font = '700 40px Inter, system-ui, sans-serif'; ctx.fillText(new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).format(new Date()) + ' ET', W / 2, by + 80);
    // footer
    if (o.sub) { ctx.fillStyle = '#d7e3da'; fitText(o.sub, W - 120, 36, 600); ctx.fillText(o.sub, W / 2, 1730); }
    ctx.fillStyle = A; fitText(o.foot || '1INDICATORS.COM', W - 120, 64, 800); ctx.fillText(o.foot || '1INDICATORS.COM', W / 2, 1800);
  };
  // END CARDS IN VERTICAL (J 2:00pm ET 20 Dec "each ending animation should be ratioed for the vertical"): when the Studio's
  // end card (.lr-yte, any style) is up, the vertical shows the whole 16:9 card uncropped in the middle, framed for 9:16:
  // blurred card behind, #1 INDICATORS pill, THANKS FOR WATCHING, the card's own countdown, site link. Accent follows the style.
  const endCardV = (o) => { const y = box.querySelector('.lr-yte'); if (!y || y.hidden || getComputedStyle(y).display === 'none') return false;
    // VERTICAL END CARD v2 (J 2:11pm ET 20 Dec "a different design, that one sucks"): made for 9:16, not a squeezed 16:9 card.
    const v = (y.className.match(/v-(\w+)/) || [])[1] || 'cine', A = v === 'gold' ? '#ffc94a' : v === 'news' || v === 'split' ? '#ff4d5e' : '#39ff14', A2 = v === 'gold' ? '#ff9f1c' : v === 'news' || v === 'split' ? '#ff9f1c' : '#14edb6';
    const t = performance.now() / 1000, F = (px, w = 800) => `${w} ${px}px Inter, system-ui, sans-serif`, rr = (x, yy, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, yy, w, h, r) : ctx.rect(x, yy, w, h); };
    // background: deep gradient + slow light beams + rising candles
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#020403'); g.addColorStop(0.45, v === 'gold' ? '#1d1504' : v === 'news' || v === 'split' ? '#1c0608' : '#04190d'); g.addColorStop(1, '#010201');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) { const x = W * (0.2 + 0.3 * i) + Math.sin(t * 0.4 + i * 2) * 120, gr = ctx.createRadialGradient(x, 820, 0, x, 820, 520); gr.addColorStop(0, A + '22'); gr.addColorStop(1, A + '00'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.13; for (let i = 0; i < 22; i++) { const x = (i * 51) % W, rise = (t * 40 + i * 97) % 600, h = 60 + (i * 41 % 140), base = H - 80 - rise * 0.3;
      ctx.fillStyle = (i % 4) ? A : '#ff4d5e'; ctx.fillRect(x, base - h, 24, h); ctx.fillRect(x + 11, base - h - 26, 3, h + 52); } ctx.restore();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // top: countdown pill
    const n = y.querySelector('.yte-n'), cd = n && n.textContent.trim();
    ctx.font = F(36); const lab = cd ? `ENDING HERE IN ${cd}` : 'ENDING HERE', pw = ctx.measureText(lab).width + 110;
    ctx.fillStyle = '#ffffff10'; ctx.strokeStyle = '#ffffff30'; ctx.lineWidth = 2; rr(W / 2 - pw / 2, 120, pw, 76, 38); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 3)); ctx.fillStyle = '#ff2d55'; ctx.beginPath(); ctx.arc(W / 2 - pw / 2 + 40, 158, 10, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#e8efe9'; ctx.fillText(lab, W / 2 + 18, 160);
    // bull in a glowing ring
    const cy = 470, img = v === 'gold' ? bull.y : bull.g;
    ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(t * 0.5); ctx.strokeStyle = A; ctx.lineWidth = 6; ctx.setLineDash([3, 18]); ctx.beginPath(); ctx.arc(0, 0, 200, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(-t * 1.2); ctx.setLineDash([90, 50]); ctx.lineWidth = 3; ctx.strokeStyle = A2; ctx.beginPath(); ctx.arc(0, 0, 178, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.shadowColor = A; ctx.shadowBlur = 70; ctx.fillStyle = '#000000aa'; ctx.beginPath(); ctx.arc(W / 2, cy, 160, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    if (img.complete && img.naturalWidth) { const s = 240 + Math.sin(t * 2) * 6, r = img.naturalWidth / img.naturalHeight; ctx.drawImage(img, W / 2 - s * r / 2, cy - s / 2, s * r, s); }
    // headline
    ctx.save(); ctx.shadowColor = '#000'; ctx.shadowBlur = 20; ctx.fillStyle = '#9fb0a5'; fitText('THE STREAM', W - 140, 64, 800); ctx.fillText('THE STREAM', W / 2, 770);
    ctx.fillStyle = '#fff'; fitText('KEEPS GOING', W - 100, 150, 900); ctx.fillText('KEEPS GOING', W / 2, 880); ctx.restore();
    ctx.fillStyle = '#cfdad2'; ctx.font = F(40, 600); ctx.fillText('Live right now on our website', W / 2, 990);
    // arrows pulsing down to the link
    for (let i = 0; i < 3; i++) { const ph = (t * 1.6 - i * 0.25) % 1, a = Math.max(0, Math.sin(ph * Math.PI)); ctx.globalAlpha = 0.25 + 0.75 * a; ctx.strokeStyle = A; ctx.lineWidth = 8; ctx.lineCap = 'round';
      const yy = 1060 + i * 34; ctx.beginPath(); ctx.moveTo(W / 2 - 34, yy); ctx.lineTo(W / 2, yy + 26); ctx.lineTo(W / 2 + 34, yy); ctx.stroke(); } ctx.globalAlpha = 1;
    // the link: glowing pill with a shine sweep
    const url = o.foot || '1INDICATORS.COM', uw = W - 140, uh = 150, ux = 70, uy = 1200;
    ctx.save(); ctx.shadowColor = A; ctx.shadowBlur = 50 + 25 * Math.sin(t * 2.5); const lg = ctx.createLinearGradient(ux, 0, ux + uw, 0); lg.addColorStop(0, A); lg.addColorStop(1, A2); ctx.fillStyle = lg; rr(ux, uy, uw, uh, 75); ctx.fill(); ctx.restore();
    ctx.save(); rr(ux, uy, uw, uh, 75); ctx.clip(); const sx0 = ux - 300 + ((t * 0.45) % 1) * (uw + 600); const sg = ctx.createLinearGradient(sx0, 0, sx0 + 240, 0); sg.addColorStop(0, '#ffffff00'); sg.addColorStop(0.5, '#ffffff66'); sg.addColorStop(1, '#ffffff00'); ctx.fillStyle = sg; ctx.fillRect(ux, uy, uw, uh); ctx.restore();
    ctx.fillStyle = '#04110a'; fitText(url, uw - 80, 86, 900); ctx.fillText(url, W / 2, uy + uh / 2 + 3);
    // what's there
    const items = ['Live levels', 'Trade calls', 'Voice room', 'Members chat']; ctx.font = F(38, 700);
    items.forEach((s, i) => { const col = i % 2, row = Math.floor(i / 2), x = W / 2 + (col ? 40 : -440), yy = 1470 + row * 86, on = ((t * 0.8) % 4) >= i;
      ctx.fillStyle = on ? A : '#ffffff40'; ctx.beginPath(); ctx.arc(x + 22, yy, 20, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#04110a'; ctx.font = F(26, 900); ctx.fillText('✓', x + 22, yy + 1);
      ctx.fillStyle = '#e8efe9'; ctx.font = F(38, 700); ctx.textAlign = 'left'; ctx.fillText(s, x + 60, yy + 2); ctx.textAlign = 'center'; });
    // bottom
    ctx.fillStyle = '#fff'; ctx.font = F(44, 800); ctx.fillText('#1 INDICATORS', W / 2, 1770);
    ctx.fillStyle = '#9fb0a5'; ctx.font = F(32, 600); ctx.fillText('See you there', W / 2, 1830);
    return true; };
  // BANNERS IN THE VERTICAL (J 2:38pm ET 20 Dec "the banners should also be ratioed to the vertical screen and their placement is separate"):
  // the main stream's banner / ticker is left out of the stream picture and drawn here at 9:16 size, at its own spot o.ban {x, y, s}.
  const vis = n => !!(n && n.getClientRects().length && getComputedStyle(n).display !== 'none');
  const wrap = (t, max) => { const out = []; let line = ''; for (const w of t.split(/\s+/)) { const tryL = line ? line + ' ' + w : w; if (line && ctx.measureText(tryL).width > max) { out.push(line); line = w; } else line = tryL; } if (line) out.push(line); return out.slice(0, 3); };
  const banV = (o, preview) => {
    if (o.banOn === false) return; /* J 4:06pm ET 20 Dec: the banner can be turned off on the vertical */
    const p = { x: W / 2, y: 1560, s: 1, ...(o.ban || {}) }, s = Math.max(0.4, Math.min(3, +p.s || 1)), el = box.querySelector('.lr-ban.on'), tk = box.querySelector('.lr-tick.on');
    const rr = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
    ctx.save(); ctx.textBaseline = 'middle';
    if (vis(tk)) { const cs = getComputedStyle(tk), sp = tk.querySelector('span'), raw = sp ? sp.textContent : '', one = raw.split('      ★      ')[0] || raw, h = Math.round(86 * s), y = Math.round(p.y - h / 2);
      ctx.fillStyle = /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) ? '#0b0f0dee' : cs.backgroundColor; ctx.fillRect(0, y, W, h);
      ctx.font = `800 ${Math.round(40 * s)}px Inter, system-ui, sans-serif`; ctx.fillStyle = cs.color; ctx.textAlign = 'left';
      const unit = one + '   ★   ', uw = ctx.measureText(unit).width || 1, off = (performance.now() / 1000 * 140 * s) % uw;
      for (let x = -off; x < W; x += uw) ctx.fillText(unit, x, y + h / 2);
      R.ban = { x: 0, y, w: W, h, cx: W / 2, cy: p.y, s }; ctx.restore(); return; }
    if (!vis(el)) { if (preview) { const w = 640 * s, h = 120 * s; ctx.setLineDash([10, 8]); ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 3; rr(p.x - w / 2, p.y - h / 2, w, h, 18 * s); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = `700 ${Math.round(30 * s)}px Inter, system-ui, sans-serif`; ctx.fillStyle = '#ffffff77'; ctx.textAlign = 'center'; ctx.fillText('Banner spot', p.x, p.y); R.ban = { x: p.x - w / 2, y: p.y - h / 2, w, h, cx: p.x, cy: p.y, s }; }
      ctx.restore(); return; }
    const cs = getComputedStyle(el), b = el.querySelector('b'), sp = el.querySelector('span'), t1 = b ? b.textContent.trim() : '', t2 = sp && !sp.hidden ? sp.textContent.trim() : '';
    const bs = b ? getComputedStyle(b) : cs, ss = sp ? getComputedStyle(sp) : cs, f1 = Math.round(54 * s), f2 = Math.round(34 * s), pad = Math.round(30 * s), lg = el.querySelector('.lr-blg'), logo = vis(lg) && lg.complete && lg.naturalWidth ? lg : null;
    const fam = bs.fontFamily || 'Inter, system-ui, sans-serif', up = bs.textTransform === 'uppercase', T1 = up ? t1.toUpperCase() : t1, logoW = logo ? Math.round(86 * s) : 0, maxT = W - 80 - pad * 2 - (logoW ? logoW + pad * 0.6 : 0);
    ctx.font = `${bs.fontStyle === 'italic' ? 'italic ' : ''}${bs.fontWeight} ${f1}px ${fam}`; const L1 = wrap(T1, maxT); let tw = Math.max(...L1.map(l => ctx.measureText(l).width), 0);
    ctx.font = `${ss.fontWeight} ${f2}px ${ss.fontFamily || fam}`; const L2 = t2 ? wrap(t2, maxT) : []; tw = Math.max(tw, ...L2.map(l => ctx.measureText(l).width), 0);
    const th = L1.length * f1 * 1.15 + (L2.length ? 8 * s + L2.length * f2 * 1.25 : 0), w = Math.round(tw + pad * 2 + (logoW ? logoW + pad * 0.6 : 0)), h = Math.round(Math.max(th, logoW) + pad * 1.4);
    const x = Math.round(Math.max(20, Math.min(W - 20 - w, p.x - w / 2))), y = Math.round(Math.max(10, Math.min(H - 10 - h, p.y - h / 2))), rad = Math.min(h / 2, (parseFloat(cs.borderTopLeftRadius) || 10) * 2.2 * s);
    ctx.shadowColor = '#0009'; ctx.shadowBlur = 30 * s; ctx.shadowOffsetY = 10 * s; ctx.fillStyle = /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) ? '#0b0f0dee' : cs.backgroundColor; rr(x, y, w, h, rad); ctx.fill(); ctx.shadowColor = 'transparent';
    const bl = parseFloat(cs.borderLeftWidth) || 0; if (bl) { ctx.save(); rr(x, y, w, h, rad); ctx.clip(); ctx.fillStyle = cs.borderLeftColor; ctx.fillRect(x, y, Math.round(bl * 2 * s), h); ctx.restore(); }
    let tx = x + pad; if (logo) { ctx.drawImage(logo, tx, y + (h - logoW) / 2, logoW, logoW); tx += logoW + pad * 0.6; }
    ctx.textAlign = 'left'; let ty = y + (h - th) / 2 + f1 * 0.575;
    ctx.font = `${bs.fontStyle === 'italic' ? 'italic ' : ''}${bs.fontWeight} ${f1}px ${fam}`; ctx.fillStyle = bs.color; for (const l of L1) { ctx.fillText(l, tx, ty); ty += f1 * 1.15; }
    if (L2.length) { ty += 8 * s - f1 * 0.575 + f2 * 0.6; ctx.font = `${ss.fontWeight} ${f2}px ${ss.fontFamily || fam}`; ctx.fillStyle = ss.color; ctx.globalAlpha = parseFloat(ss.opacity) || 1; for (const l of L2) { ctx.fillText(l, tx, ty); ty += f2 * 1.25; } ctx.globalAlpha = 1; }
    R.ban = { x, y, w, h, cx: p.x, cy: p.y, s }; ctx.restore(); };
  function frame(preview) {
    const o = getOpts() || DEF; R = {};
    if (o.cards !== false) { const b = breakScene(); if (b) { breakCard(o, b); banV(o, preview); animV(); frame.rects = R; return cv; } if (endCardV(o)) { banV(o, preview); animV(); frame.rects = R; return cv; } } /* banners show over the break screens too, like on the main stream (J 2:45pm ET 20 Dec) */
    const src = paint(); SRC = src; scrNow = scrList(); const nScr = scrNow.length;
    // background
    if (o.bg === 'black') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
    else if (o.bg === 'brand') { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#04140a'); g.addColorStop(0.5, '#000'); g.addColorStop(1, '#052012'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    else { sx.drawImage(src, (src.width - src.height * 9 / 16) / 2, 0, src.height * 9 / 16, src.height, 0, 0, 54, 96); ctx.imageSmoothingEnabled = true; ctx.drawImage(small, 0, 0, W, H); ctx.fillStyle = 'rgba(0,0,0,.8)'; ctx.fillRect(0, 0, W, H); }
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    const zoom = Math.max(1, +o.zoom || 1), cx = Math.max(0, Math.min(1, +o.cx || 0.5)); cyNow = Math.max(0, Math.min(1, o.cy == null ? 0.5 : +o.cy));
    // CUSTOM (J 1:05pm ET 20 Dec "customize the layout of the vertical"): every piece where it was dragged to
    if (o.layout === 'custom' && o.boxes && o.boxes.stream) {
      const b = o.boxes, st = b.stream;
      ctx.strokeStyle = '#39ff14'; ctx.lineWidth = 4;
      if (nScr > 1) { // EVERY SCREEN ITS OWN PIECE (J 5:03pm ET 20 Dec "he should have his own draggable screen for the vertical"): the first sits in the stream box, each other one in its own box 's:<share id>'
        let prev = st; scrNow.forEach((v, i) => { const key = 's:' + v._sid, bx = i ? (b[key] || { x: prev.x, y: Math.min(H - 200, prev.y + prev.h + 12), w: prev.w, h: Math.round(prev.w * 9 / 16) }) : st;
          putV(v, bx.x, bx.y, bx.w, bx.h, zoom, cx); ctx.strokeRect(bx.x - 2, bx.y - 2, bx.w + 4, bx.h + 4); R[i ? key : 'stream'] = { ...bx }; prev = bx; }); }
      else { ctx.fillStyle = '#000'; ctx.fillRect(st.x, st.y, st.w, st.h); put(src, st.x, st.y, st.w, st.h, zoom, cx); ctx.strokeRect(st.x - 2, st.y - 2, st.w + 4, st.h + 4); R.stream = { ...st }; }
      if (o.showCam !== false && b.cam) camBox(o, b.cam, true, preview);
      const T = (k, d) => b[k] || d;
      const h = T('head', { x: W / 2, y: 190, s: 1 }), lv = T('live', { x: W / 2, y: 269, s: 1 }), f = T('foot', { x: W / 2, y: H - 245, s: 1 }), sb = T('sub', { x: W / 2, y: H - 305, s: 1 });
      txt('head', o.head, h.x, h.y, 64, 800, '#ffffff', h.s);
      if (o.live) pill(lv.x, lv.y, lv.s);
      txt('foot', o.foot, f.x, f.y, 52, 800, '#39ff14', f.s);
      txt('sub', o.sub, sb.x, sb.y, 32, 600, '#d7e3da', sb.s);
      banV(o, preview); animV(); frame.rects = R; return cv;
    }
    let bottom;
    if (o.layout === 'fill') { put(src, 0, 0, W, H, zoom, cx); bottom = H - 330; R.stream = { x: 0, y: 0, w: W, h: H }; }
    else {
      const sh = nScr > 1 ? Math.round(Math.min(H - Math.min(+o.y || 0, 400) - 300, nScr * W * 9 / 16 + (nScr - 1) * 8)) : Math.round(W * 9 / 16 * (o.layout === 'tall' ? 1.6 : 1)), y = Math.max(0, Math.min(H - sh, +o.y || 0));
      ctx.fillStyle = '#000'; ctx.fillRect(0, y, W, sh); put(src, 0, y, W, sh, zoom, cx);
      ctx.fillStyle = '#39ff14'; ctx.fillRect(0, y - 4, W, 4); ctx.fillRect(0, y + sh, W, 4);
      R.stream = { x: 0, y, w: W, h: sh }; bottom = y + sh;
      if (o.layout === 'cam') { // camera under the picture
        const top = bottom + 4, ch = Math.min(H - top - 260, W * 0.9);
        if (ch > 100 && camBox(o, { x: 0, y: top, w: W, h: ch }, false, preview)) { ctx.fillStyle = '#39ff14'; ctx.fillRect(0, top + ch, W, 4); bottom = top + ch + 4; }
      }
    }
    if (tiles.length > 1) tiles.forEach((t, i) => { R[i ? 's:' + t.id : 'stream'] = { x: t.x, y: t.y, w: t.w, h: t.h }; }); /* stacked screens: each one can be grabbed on its own */
    // texts
    txt('head', o.head, W / 2, 190, 64, 800, '#ffffff');
    if (o.live) pill(W / 2, o.head ? 269 : 194);
    const fy = Math.min(H - 220, bottom + 90);
    // "Full stream, chat, and much more at" sits ABOVE 1INDICATORS.COM (J 2:03pm ET 20 Dec)
    txt('sub', o.sub, W / 2, fy - 5, 32, 600, '#d7e3da');
    txt('foot', o.foot, W / 2, fy + 55, 52, 800, '#39ff14');
    banV(o, preview); animV(); frame.rects = R; return cv;
  }
  frame.rects = R; return frame;
}

// ---------- the sender ----------
// on(state): { status: 'starting'|'live'|'error'|'off', msg, kbps }
export function start({ box, tracks, on = () => {}, p = 'tt', cam = () => null, scr = () => null }) {
  const name = p === 'yv' ? 'YouTube' : p === 'ig' ? 'Instagram' : 'TikTok', url = '/api/ttrelay?p=' + p, where = p === 'yv' ? 'YouTube Studio (Go live, Stream)' : p === 'ig' ? 'Instagram Live Producer' : 'TikTok LIVE Producer';
  let stopped = false, ws = null, venc = null, aenc = null, ac = null, reader = null, tick = null, sync = null, sid = 1;
  let frameN = 0, vSeq = false, aSeq = false, needKey = true, sent = 0, sentAt = 0;
  const t0 = performance.now(); let aBase = null;
  const paint = verticalPainter(box, () => loadOpts(p), cam, scr), srcs = new Map();
  const fail = m => { if (stopped) return; on({ status: 'error', msg: m }); stop(); };
  const out = b => { if (!ws || ws.readyState !== 1) return; ws.send(b); sent += b.length; };
  const busy = () => ws && ws.bufferedAmount > 3e6;

  const why = e => ({ nokey: `No ${name} Server URL and Stream Key saved yet.`, denied: `${name} refused the stream key. Copy a fresh Stream Key from ${where} and save it again.`, connect: `Could not reach ${name}'s server. Check the Server URL.`, timeout: `${name} did not answer. Try again in a minute.`, 'tiktok-closed': `${name} ended the stream.`, signin: 'Sign in again.', host: `Only hosts can send to ${name}.` }[e] || `${name} stopped: ` + e);

  async function encoders() {
    const vc = await pickVideo(); if (!vc) return fail('This computer can\'t encode vertical H.264 video in the browser.');
    venc = new VideoEncoder({
      output: (chunk, meta) => {
        if (stopped) return;
        const ms = chunk.timestamp / 1000;
        if (meta && meta.decoderConfig && meta.decoderConfig.description && !vSeq) {
          const desc = new Uint8Array(meta.decoderConfig.description instanceof ArrayBuffer ? meta.decoderConfig.description : meta.decoderConfig.description.buffer.slice(meta.decoderConfig.description.byteOffset, meta.decoderConfig.description.byteOffset + meta.decoderConfig.description.byteLength));
          out(rtmpMsg(6, 9, sid, ms, vTag(true, true, desc))); vSeq = true;
        }
        if (!vSeq) return;
        const key = chunk.type === 'key';
        if (busy()) { needKey = true; return; } /* slow upload: drop frames until the next key frame */
        if (needKey && !key) return; needKey = false;
        const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d);
        out(rtmpMsg(6, 9, sid, ms, vTag(key, false, d)));
      },
      error: e => fail('Video encoder stopped: ' + e.message),
    });
    venc.configure(vc);
    ac = new AudioContext({ sampleRate: RATE }); const dest = ac.createMediaStreamDestination(); dest.channelCount = 2;
    const keep = ac.createConstantSource(); keep.offset.value = 0; keep.connect(dest); keep.start();
    const mix = () => { const want = new Map((tracks() || []).filter(t => t && t.readyState === 'live').map(t => [t.id, t]));
      srcs.forEach((n, k) => { if (!want.has(k)) { n.disconnect(); srcs.delete(k); } });
      want.forEach((t, k) => { if (!srcs.has(k)) { const n = ac.createMediaStreamSource(new MediaStream([t])); n.connect(dest); srcs.set(k, n); } }); };
    mix(); sync = setInterval(mix, 1000);
    aenc = new AudioEncoder({
      output: (chunk, meta) => {
        if (stopped) return;
        const ms = chunk.timestamp / 1000;
        if (!aSeq) { const asc = meta && meta.decoderConfig && meta.decoderConfig.description ? new Uint8Array(meta.decoderConfig.description instanceof ArrayBuffer ? meta.decoderConfig.description : meta.decoderConfig.description.buffer) : Uint8Array.of(0x12, 0x10); out(rtmpMsg(4, 8, sid, ms, aTag(true, asc))); aSeq = true; }
        if (busy()) return;
        const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); out(rtmpMsg(4, 8, sid, ms, aTag(false, d)));
      },
      error: e => fail('Sound encoder stopped: ' + e.message),
    });
    aenc.configure(aCfg());
    reader = new MediaStreamTrackProcessor({ track: dest.stream.getAudioTracks()[0] }).readable.getReader();
    (async () => { while (!stopped) { const { value, done } = await reader.read().catch(() => ({ done: true })); if (done) break;
      if (aBase === null) aBase = value.timestamp - (performance.now() - t0) * 1000;
      if (aenc.state === 'configured') {
        const n = value.numberOfFrames, ch = value.numberOfChannels, planar = value.format.endsWith('planar'), buf = new Float32Array(n * ch);
        if (planar) for (let p = 0; p < ch; p++) value.copyTo(buf.subarray(p * n, (p + 1) * n), { planeIndex: p, format: 'f32-planar' });
        else value.copyTo(buf, { planeIndex: 0, format: 'f32' });
        const f = new AudioData({ format: planar ? 'f32-planar' : 'f32', sampleRate: value.sampleRate, numberOfFrames: n, numberOfChannels: ch, timestamp: value.timestamp - aBase, data: buf });
        aenc.encode(f); f.close();
      }
      value.close(); } })();
    const wk = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${Math.round(1000 / FPS)})`], { type: 'text/javascript' })));
    tick = wk; let last = -1;
    wk.onmessage = () => {
      if (stopped || venc.state !== 'configured') return;
      const us = Math.round((performance.now() - t0) * 1000), slot = Math.floor(us / (1e6 / FPS));
      if (slot === last) return; last = slot;
      if (venc.encodeQueueSize > 3) return;
      const fr = new VideoFrame(paint(), { timestamp: us });
      venc.encode(fr, { keyFrame: frameN % GOP === 0 }); fr.close(); frameN++;
      if (frameN % FPS === 0) { const s = (performance.now() - sentAt) / 1000; on({ status: 'live', msg: busy() ? 'Upload is slow: skipping frames.' : '', kbps: s > 0 ? Math.round(sent * 8 / s / 1000) : 0 }); }
    };
  }

  on({ status: 'starting', msg: `Connecting to ${name}…` });
  try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + url); } catch (e) { fail(`Could not open the ${name} relay.`); return { stop }; }
  ws.binaryType = 'arraybuffer';
  ws.onmessage = e => { if (typeof e.data !== 'string') return; let m = {}; try { m = JSON.parse(e.data); } catch { /* */ }
    if (m.error) return fail(why(m.error));
    if (m.ok && !venc) { sid = m.sid || 1; sentAt = performance.now();
      out(rtmpMsg(5, 18, sid, 0, cat(aStr('@setDataFrame'), aStr('onMetaData'), aEcma({ width: W, height: H, framerate: FPS, videocodecid: 7, videodatarate: VBR / 1000, audiocodecid: 10, audiodatarate: ABR / 1000, audiosamplerate: RATE, audiosamplesize: 16, stereo: true, encoder: '1indicators studio' }))));
      on({ status: 'live', msg: '' }); encoders().catch(x => fail('Could not start: ' + x.message)); } };
  ws.onclose = () => { if (!stopped) fail(`The connection to ${name} closed.`); };
  ws.onerror = () => {};

  function stop() {
    if (stopped) return; stopped = true;
    if (tick) tick.terminate(); if (sync) clearInterval(sync);
    try { reader && reader.cancel(); } catch { /* */ }
    try { venc && venc.state !== 'closed' && venc.close(); } catch { /* */ }
    try { aenc && aenc.state !== 'closed' && aenc.close(); } catch { /* */ }
    if (ac) ac.close().catch(() => {});
    try { ws && ws.close(); } catch { /* */ }
    on({ status: 'off', msg: '' });
  }
  return { stop };
}
