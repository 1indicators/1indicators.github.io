// The daily digest laid out as web sections (data from the digest's .json, made by export_web.py).
// Same facts as the PDF; the page draws its own tiles and charts.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rich = s => esc(s).replace(/&lt;(\/?)b&gt;/g, '<$1b>');            // keep only <b>
const ROLE = {
  APLUS: ['A+', '#00e0ef'], LONG: ['Long', '#4a9dff'], CAUTION: ['Caution long', '#ffb020'],
  RECLAIM: ['Reclaim', '#c084fc'], SHORT: ['Short', '#ff4d4d'],
};
const TONE = { g: '#39ff14', a: '#ffb020', r: '#ff4d4d' };
const num = (v, d = 2) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const dec = k => (k === 'CL' || k === 'DXY' ? 2 : k === 'ZB' ? 3 : k === 'GC' ? 1 : k === 'YM' || k === 'BTC' ? 0 : 2);
const zb = v => { const w = Math.floor(v), t = Math.round((v - w) * 32); return `${w}-${String(t).padStart(2, '0')}`; };

function spark(vals, color) {
  const w = 160, h = 40, lo = Math.min(...vals), hi = Math.max(...vals), r = hi - lo || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(h - 3 - (v - lo) / r * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg class="spk" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

function gauge(value, label, asof) {
  const a = Math.PI * (1 - value / 100), cx = 80, cy = 74, r = 60;
  const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a);
  const seg = (f, t, c) => { const a1 = Math.PI * (1 - f / 100), a2 = Math.PI * (1 - t / 100);
    return `<path d="M${cx + r * Math.cos(a1)} ${cy - r * Math.sin(a1)} A${r} ${r} 0 0 1 ${cx + r * Math.cos(a2)} ${cy - r * Math.sin(a2)}" stroke="${c}" stroke-width="12" fill="none"/>`; };
  return `<svg viewBox="0 0 160 84" class="gauge" role="img" aria-label="Fear and Greed ${value}, ${esc(label)}">
    ${seg(0, 24.5, '#ff4d4d')}${seg(25.5, 44.5, '#ff9a3c')}${seg(45.5, 54.5, '#8a948c')}${seg(55.5, 74.5, '#9be15d')}${seg(75.5, 100, '#39ff14')}
    <line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="5" fill="#fff"/></svg>
    <div class="gv">${value}</div><div class="gl">${esc(label)}</div><small class="note">as of ${esc(asof)}</small>`;
}

// Candles. opts: ahead (empty slots right, plan levels ahead of price), sessions, aplus band,
// emas {period: values}, gaps [{kind,lo,hi,i}], vp [[price, volume]] (profile bars from the left).
const EMA_C = { 9: '#b78cff', 20: '#39ff14', 50: '#ff9a3c', 200: '#ff4d4d' };
// Heat colours from the PDF builder (brief_es.py HEAT); alpha blends into the chart background
const HEAT = [[0, [150, 215, 255]], [0.30, [40, 120, 235]], [0.55, [70, 200, 120]], [0.75, [255, 214, 0]], [0.90, [255, 130, 20]], [1, [255, 30, 30]]];
export function heat(t, alpha = 1, bg = [15, 20, 17]) {
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < HEAT.length; i++) { const [a0, c0] = HEAT[i - 1], [a1, c1] = HEAT[i];
    if (t <= a1) { const f = (t - a0) / (a1 - a0); return '#' + c0.map((c, k) => Math.round(bg[k] + (c + (c1[k] - c) * f - bg[k]) * alpha).toString(16).padStart(2, '0')).join(''); } }
  return '#ff1e1e';
}
export const heatKey = () => `<svg width="70" height="6" style="vertical-align:middle">${Array.from({ length: 70 }, (_, i) => `<rect x="${i}" y="0" width="1.2" height="6" fill="${heat(i / 69)}"/>`).join('')}</svg>`;

function candles(bars, levels, opts = {}) {
  const W = opts.w || 760, H = opts.h || 360, padR = levels.length ? 150 : 46, padL = 8, padT = 10, padB = 20;
  const n = bars.length, ahead = opts.ahead || 0, full = n + ahead;
  const [va, vb] = opts.view || [0, full], slots = vb - va;   // visible window in bar slots (zoom / pan)
  const vis = bars.slice(Math.max(0, Math.floor(va)), Math.max(0, Math.ceil(vb)));
  let prices = (opts.view && vis.length ? vis : bars).flatMap(b => [b[1], b[2]]).concat(opts.view ? [] : levels.map(l => l.price));
  let lo = Math.min(...prices), hi = Math.max(...prices);
  if (opts.view) { const r = (hi - lo) || 1, fp = opts.fitPad || .08; levels.forEach(l => { if (l.price > lo - r * fp && l.price < hi + r * fp) { lo = Math.min(lo, l.price); hi = Math.max(hi, l.price); } }); }
  (opts.gaps || []).forEach(g => { if (g.hi > lo - (hi - lo) * .15 && g.lo < hi + (hi - lo) * .15) { lo = Math.min(lo, g.lo); hi = Math.max(hi, g.hi); } });
  const pad = (hi - lo) * 0.04; lo -= pad; hi += pad;
  if (opts.yr) { lo = opts.yr[0]; hi = opts.yr[1]; }   // price range set by hand (dragged)
  const y = p => padT + (hi - p) / (hi - lo) * (H - padT - padB);
  const cw = (W - padL - padR) / slots, bw = Math.max(1.2, cw * 0.62), X = i => padL + (i - va) * cw + cw / 2;
  const cid = 'cc' + (++CLIPN);
  let g = '';
  for (let i = 0; i <= 4; i++) { const p = lo + (hi - lo) * i / 4; g += `<line x1="${padL}" x2="${W - padR}" y1="${y(p)}" y2="${y(p)}" stroke="#16201a"/>`;
    if (!levels.length) g += `<text x="${W - padR + 4}" y="${y(p) + 4}" fill="#5f6b63" font-size="10">${num(p, 0)}</text>`; }
  if (opts.vp) { // the PDF's heat map: full-width bands light blue (cool) to red (hot), volume profile on top
    const mx = Math.max(...opts.vp.map(v => v[1]));
    opts.vp.forEach(([p, v]) => { const t = Math.pow(v / mx, 0.6);
      g += `<rect x="${padL}" y="${y(p + 1)}" width="${W - padL - padR}" height="${Math.max(0.6, y(p) - y(p + 1) + 0.6)}" fill="${heat(t, 0.18 + 0.22 * t)}" shape-rendering="crispEdges"/>`; });
    opts.vp.forEach(([p, v]) => { const t = v / mx;
      g += `<rect x="${padL}" y="${y(p + 1)}" width="${Math.max(1.5, t * (W - padL - padR) * 0.31)}" height="${Math.max(0.6, y(p) - y(p + 1) + 0.4)}" fill="${heat(Math.pow(t, 0.6))}" shape-rendering="crispEdges"/>`; }); }
  (opts.gaps || []).forEach(gp => { const x0 = Math.max(padL, gp.i < 0 ? padL : X(gp.i) - cw / 2); if (x0 > W - padR) return;
    g += `<rect x="${x0}" y="${y(gp.hi)}" width="${W - padR - x0}" height="${Math.max(1, y(gp.lo) - y(gp.hi))}" fill="${gp.kind === 'bull' ? '#c9d1cb' : '#5b6560'}" fill-opacity="${gp.kind === 'bull' ? .14 : .22}"/>`; });
  (opts.sessions || []).forEach(s => { const x = padL + (s.i - va) * cw; if (x < padL - 1 || x > W - padR) return; g += `<text x="${x + 4}" y="${H - 6}" fill="#6f7a74" font-size="10">${esc(s.label)}</text>`; });
  g += `<g clip-path="url(#${cid})">`;
  // Earlier days' levels (J 8:55am ET 14 Dec): dimmed, no labels, drawn only across their own session
  (opts.past || []).forEach(pd => { const x0 = Math.max(padL, X(pd.i) - cw / 2), x1 = Math.min(W - padR, X(pd.end) - cw / 2); if (x1 <= x0) return;
    (pd.levels || []).forEach(l => { const yy = y(l.price); if (yy < padT || yy > H - padB) return;
      g += `<line x1="${x0.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" stroke="${l.color || (ROLE[l.role] || [0, '#8a948c'])[1]}" stroke-opacity=".3" stroke-width="1" ${l.dash ? 'stroke-dasharray="4 4"' : ''}/>`; }); });
  bars.forEach((b, i) => {
    if (i < va - 1 || i > vb) return;
    const [o, h, l, c] = b, x = X(i), up = c >= o, col = up ? '#39ff14' : '#ff4d4d';
    g += `<line x1="${x}" x2="${x}" y1="${y(h)}" y2="${y(l)}" stroke="${col}" stroke-opacity=".8"/>`;
    g += `<rect x="${x - bw / 2}" y="${Math.min(y(o), y(c))}" width="${bw}" height="${Math.max(1, Math.abs(y(o) - y(c)))}" fill="${col}" fill-opacity=".85"/>`;
  });
  Object.entries(opts.emas || {}).forEach(([p, vals]) => { const pts = vals.map((v, i) => v == null ? '' : `${X(i).toFixed(1)},${y(v).toFixed(1)}`).filter(Boolean).join(' ');
    g += `<polyline points="${pts}" fill="none" stroke="${EMA_C[p]}" stroke-width="1.3" stroke-opacity=".6"/>`; });
  if (opts.aplus) { const a = opts.aplus, ax = Math.max(padL, X(n) - cw); g += `<rect x="${ax}" y="${y(a.level)}" width="${Math.max(0, W - padR - ax)}" height="${Math.max(2, y(a.flush) - y(a.level))}" fill="#00e0ef" fill-opacity=".16"/>`; }
  (opts.paths || []).forEach((pa, k) => { // scenario paths in the space ahead of price: zig-zag through the waypoints, arrow at the end
    const pts = pa.pts || []; if (pts.length < 2 || !ahead) return;
    const x0 = X(n - 1), x1 = X(n + ahead - 1.5), q = pts.map((p, i) => [x0 + (x1 - x0) * i / (pts.length - 1), y(p)]);
    const d = q.map(([x, yy], i) => (i ? 'L' : 'M') + x.toFixed(1) + ',' + yy.toFixed(1)).join(' ');
    const [ax, ay] = q[q.length - 1], [bx, by] = q[q.length - 2], an = Math.atan2(ay - by, ax - bx), h = 7;
    g += `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="4.5" stroke-linejoin="round"/><path class="ppath" d="${d}" fill="none" stroke="${pa.color}" stroke-width="2" stroke-dasharray="6 4" stroke-linejoin="round" stroke-linecap="round"/>`;
    g += `<path d="M${ax},${ay} L${(ax - h * Math.cos(an - .45)).toFixed(1)},${(ay - h * Math.sin(an - .45)).toFixed(1)} L${(ax - h * Math.cos(an + .45)).toFixed(1)},${(ay - h * Math.sin(an + .45)).toFixed(1)} Z" fill="${pa.color}"/>`;
    q.slice(1, -1).forEach(([x, yy]) => { g += `<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="2.6" fill="#0a0d0a" stroke="${pa.color}" stroke-width="1.4"/>`; });
  });
  g += '</g>';
  // Labels (J 8:58pm ET 14 Dec "a better view of the lines"): placed in price order and spread 12px apart so they never sit on
  // top of each other or swap places; a level above or below the screen gets a dim ▲/▼ label at the edge instead of a line.
  const top = padT + 4, bot = H - padB, gapL = 12, on = [], off = [];
  levels.forEach(l => { const yy = y(l.price); (yy < padT - 2 || yy > H - padB + 2 ? off : on).push(l); });
  const lab = on.map(l => ({ l, ty: y(l.price) + 4 })).sort((p, q) => p.ty - q.ty);
  for (let i = 1; i < lab.length; i++) lab[i].ty = Math.max(lab[i].ty, lab[i - 1].ty + gapL);
  if (lab.length && lab[lab.length - 1].ty > bot) { lab[lab.length - 1].ty = bot; for (let i = lab.length - 2; i >= 0; i--) lab[i].ty = Math.min(lab[i].ty, lab[i + 1].ty - gapL); }
  const TY = new Map(lab.map(x => [x.l, x.ty]));
  off.sort((p, q) => q.price - p.price).forEach(l => { const up = y(l.price) < padT; const [name, col] = ROLE[l.role] || [l.role, l.color || '#fff'];
    const ty = up ? top + 8 + off.filter(o => y(o.price) < padT && o.price < l.price).length * gapL : bot - 4 - off.filter(o => y(o.price) > H - padB && o.price > l.price).length * gapL;
    g += `<text x="${W - padR + 10}" y="${ty}" fill="${l.color || col}" fill-opacity=".55" font-size="10.5" font-weight="700">${up ? '▲' : '▼'} ${esc(num(l.price, l.price % 1 ? 2 : 0))}</text><text x="${W - padR + 72}" y="${ty}" fill="#6f7a74" font-size="10">${esc(l.label || name)}</text>`; });
  on.forEach(l => {
    const [name, col] = ROLE[l.role] || [l.role, l.color || '#fff'];
    const yy = y(l.price), x0 = opts.ahead ? Math.min(W - padR, Math.max(padL, X(n) - cw)) : padL;
    g += `<line x1="${x0}" x2="${W - padR + 6}" y1="${yy}" y2="${yy}" stroke="${l.color || col}" stroke-width="${l.role === 'APLUS' ? 2 : 1.2}" ${l.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
    const ty = TY.get(l);
    g += `<text x="${W - padR + 10}" y="${ty}" fill="${l.color || col}" font-size="11.5" font-weight="700">${esc(num(l.price, l.price % 1 ? 2 : 0))}</text><text x="${W - padR + 62}" y="${ty}" fill="#8a948c" font-size="10.5">${esc(l.label || name)}</text>`;
    // Hover / tap a level (its line or its label) to read the plan's comment on it (J 4:15pm ET 13 Dec)
    if (l.note) g += `<g class="lvh" data-p="${esc(num(l.price, l.price % 1 ? 2 : 0))}" data-n="${esc(l.tag || name)}" data-r="${esc(name)}" data-c="${esc(l.color || col)}" data-note="${esc(l.note)}"><line x1="${x0}" x2="${W - padR + 6}" y1="${yy}" y2="${yy}" stroke="transparent" stroke-width="12"/><rect x="${W - padR + 6}" y="${ty - 11}" width="${padR - 8}" height="14" fill="transparent"/></g>`;
  });
  return `<svg class="cchart" viewBox="0 0 ${W} ${H}" data-lo="${lo}" data-hi="${hi}" role="img" aria-label="${esc(opts.label || 'chart')}"><defs><clipPath id="${cid}"><rect x="${padL}" y="0" width="${W - padL - padR}" height="${H}"/></clipPath></defs>${g}</svg>`;
}
let CLIPN = 0;
// Zoomable chart: scroll to zoom, drag to pan, double-click (or ⟲) to reset. J 11:59pm ET 12-12.
const ZC = {};
const PHONE = { prevday: 600, gameplan: 560, daily: 300, h4: 300 };   // chart heights drawn for a phone-width (430) chart
// Schedule as a week timeline: one day badge per day, events with time pill + impact colour (J 12:14am ET 13 Dec)
function schedTimeline(items, startDay) {
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], IMP = { r: 'High impact', a: 'Watch', g: 'Quiet' };
  const m = /^(\w{3})\w*\s+(\w{3})\w*\s+(\d+)/.exec(startDay || ''), base = m ? new Date(`${m[2]} ${m[3]} 2000 12:00`) : null;
  const d0 = m ? DAYS.indexOf(m[1]) : -1, groups = [];
  items.forEach(it => { const [dw, ...t] = String(it.when || '').split(' '), last = groups[groups.length - 1];
    const ev = { ...it, time: t.join(' ').replace(/(am|pm)$/i, x => ' ' + x.toUpperCase()) };
    if (last && last.day === dw) last.ev.push(ev); else groups.push({ day: dw, ev: [ev] }); });
  const dateOf = dw => { const k = DAYS.indexOf(dw); if (!base || k < 0 || d0 < 0) return ''; const d = new Date(base); d.setDate(d.getDate() + ((k - d0 + 7) % 7)); return d.getDate(); };
  return `<div class="stl">${groups.map(g => `<div class="stday"><div class="stbadge"><small>${esc(g.day)}</small><b>${dateOf(g.day)}</b></div><div class="stevs">${g.ev.map(e =>
    `<div class="stev t-${e.tone || 'g'}" style="--c:${TONE[e.tone] || '#8a948c'}"><div class="sttop"><span class="sttime">${esc(e.time || 'All day')}</span><span class="stimp">${IMP[e.tone] || ''}</span></div><b>${esc(e.what)}</b>${e.note ? `<span>${esc(e.note)}</span>` : ''}</div>`).join('')}</div></div>`).join('')}
    <div class="stkey"><span style="--c:${TONE.r}">High impact</span><span style="--c:${TONE.a}">Watch</span><span style="--c:${TONE.g}">Quiet</span></div></div>`;
}
// Timeframe buttons (J 13 Dec): bigger timeframes are built by merging the saved bars, so nothing finer than the saved bars exists.
const TFS = { gameplan: [['1H', 1], ['2H', 2], ['4H', 4]] }; // J 4:12pm ET 13 Dec: timeframe buttons on the game plan chart only
// Merge every k bars into one, counted back from the newest bar so the last candle is always complete.
function tfMerge(bars, opts, k) {
  if (k <= 1) return { bars, opts };
  const n = bars.length, off = n % k, out = [];
  const pos = i => off ? (i <= off ? i / off : 1 + (i - off) / k) : i / k;   // old slot -> new slot
  for (let a = 0; a < n;) { const b = Math.min(n, a + (a === 0 && off ? off : k)), g = bars.slice(a, b);
    out.push([g[0][0], Math.max(...g.map(x => x[1])), Math.min(...g.map(x => x[2])), g[g.length - 1][3]]); a = b; }
  const o = { ...opts, ahead: opts.ahead ? Math.max(4, Math.ceil(opts.ahead / k)) : 0 };
  if (opts.sessions) o.sessions = opts.sessions.map(x => ({ ...x, i: pos(x.i) }));
  if (opts.past) o.past = opts.past.map(x => ({ ...x, i: pos(x.i), end: pos(x.end) }));
  if (opts.gaps) o.gaps = opts.gaps.map(x => ({ ...x, i: x.i < 0 ? x.i : Math.floor(pos(x.i)) }));
  delete o.emas;   // the saved EMAs belong to the saved timeframe only
  return { bars: out, opts: o };
}
function zchart(key, bars, levels, opts) {
  if (typeof matchMedia === 'function' && matchMedia('(max-width: 700px)').matches) opts = { ...opts, w: 430, h: PHONE[key] || opts.h };
  const tfs = TFS[key]; let k = 1;
  try { const sv = +localStorage.getItem('oneind_tf_' + key); if (tfs && tfs.some(t => t[1] === sv)) k = sv; } catch { /* private mode */ }
  const m = tfMerge(bars, opts, k);
  ZC[key] = { src: { bars, opts }, k, bars: m.bars, levels, opts: m.opts, full: m.bars.length + (m.opts.ahead || 0) };
  const tfb = tfs ? `<div class="ztf" role="group" aria-label="Timeframe">${tfs.map(t => `<button type="button" data-tf="${t[1]}"${t[1] === k ? ' class="on"' : ''}>${t[0]}</button>`).join('')}</div>` : '';
  return `<div class="zc" data-zc="${key}"><div class="zbtns"><button type="button" data-z="lock" class="zlock" aria-pressed="true" title="Locked. Click to unlock and move the chart">🔒</button><button type="button" data-z="in" title="Zoom in">+</button><button type="button" data-z="out" title="Zoom out">−</button><button type="button" data-z="reset" title="Reset">⟲</button>${tfb}</div>${candles(m.bars, levels, m.opts)}</div>`;
}
function zwire(root) {
  root.querySelectorAll('.zc').forEach(box => {
    const c = ZC[box.dataset.zc]; if (!c || box.dataset.wired) return; box.dataset.wired = 1;
    // Home view: everything; on phones the last three sessions (older ones are a drag away)
    const home = () => { const ss = c.opts.sessions || [], hs = c.opts.homeSessions || 3; return ss.length > hs && (c.opts.homeSessions || (c.opts.w || 760) <= 430) ? [ss[ss.length - hs].i, c.full] : [0, c.full]; };
    let locked = true; box.classList.add('locked');   // charts start locked: unlock to pan/zoom (J 11:56am 14 Dec)
    let v = home(), yr = null;   // yr: price range once it has been dragged by hand (null = fits the candles on screen)
    const draw = () => { const svg = box.querySelector('svg'); svg.outerHTML = candles(c.bars, c.levels, v[0] === 0 && v[1] === c.full && !yr ? c.opts : { ...c.opts, view: v, yr }); };
    const yNow = () => { const d = box.querySelector('svg').dataset; return [+d.lo, +d.hi]; };
    const onAxis = ev => { const r = box.querySelector('svg').getBoundingClientRect(), W = c.opts.w || 760, padR = c.levels.length ? 150 : 46; return (ev.clientX - r.left) / r.width * W > W - padR; };
    if (v[0] !== 0) draw();
    const plotFrac = ev => { const r = box.querySelector('svg').getBoundingClientRect(), W = c.opts.w || 760, padR = c.levels.length ? 150 : 46;
      return Math.max(0, Math.min(1, ((ev.clientX - r.left) / r.width * W - 8) / (W - 8 - padR))); };
    const zoom = (f, at) => { const len = v[1] - v[0], nl = Math.max(8, Math.min(c.full * 1.2, len * f)), mid = v[0] + len * at;
      let a = mid - nl * at, b = a + nl; const lo = 4 - nl, hi = c.full - 4 + nl;
      if (a < lo) { b += lo - a; a = lo; } if (b > hi) { a -= b - hi; b = hi; } v = [a, b]; draw(); };
    box.addEventListener('wheel', ev => { if (locked) return; ev.preventDefault();
      if (onAxis(ev)) { const [lo, hi] = yr || yNow(), m = (lo + hi) / 2, h = (hi - lo) / 2 * (ev.deltaY > 0 ? 1.12 : 1 / 1.12); yr = [m - h, m + h]; draw(); return; }   // wheel on the price scale stretches it
      zoom(ev.deltaY > 0 ? 1.15 : 1 / 1.15, plotFrac(ev)); }, { passive: false });
    box.addEventListener('dblclick', () => { if (locked) return; v = home(); yr = null; draw(); });
    // A box asks its chart to be exactly this many px tall (dashboard free layout)
    box.addEventListener('zsize', ev => { const W = c.opts.w || 760, cw = box.clientWidth; if (!cw) return; c.opts.h = Math.max(120, Math.round(ev.detail * W / cw)); draw(); });
    // Layout asks a chart to grow/shrink by px so its card lines up with the card beside it
    box.addEventListener('zfit', ev => { const r = box.querySelector('svg').getBoundingClientRect(), W = c.opts.w || 760;
      if (!r.width) return; c.opts.h = Math.max(c.base || (c.base = c.opts.h), Math.round(c.opts.h + ev.detail * W / r.width)); draw(); });
    box.querySelector('.zbtns').addEventListener('click', ev => { const tf = +ev.target.dataset.tf;
      if (tf) { ev.stopPropagation(); const m = tfMerge(c.src.bars, c.src.opts, tf); c.k = tf; c.bars = m.bars; c.opts = { ...m.opts, h: c.opts.h, w: c.opts.w }; c.full = m.bars.length + (m.opts.ahead || 0); v = home(); yr = null; draw();
        box.querySelectorAll('.ztf button').forEach(b => b.classList.toggle('on', +b.dataset.tf === tf)); try { localStorage.setItem('oneind_tf_' + box.dataset.zc, tf); } catch { /* private mode */ } return; }
      const z = ev.target.dataset.z; if (!z) return; ev.stopPropagation();
      if (z === 'lock') { locked = !locked; box.classList.toggle('locked', locked); const b = ev.target; b.textContent = locked ? '🔒' : '🔓'; b.setAttribute('aria-pressed', locked); b.title = locked ? 'Locked. Click to unlock and move the chart' : 'Unlocked. Click to lock the chart'; return; }
      // + / − / ⟲ always work: the lock only stops the mouse wheel and dragging from hijacking the page (J 17 Dec button check)
      if (z === 'reset') { v = home(); yr = null; draw(); } else zoom(z === 'in' ? 0.7 : 1 / 0.7, 0.5); });
    let drag = null, tipFor = null;
    const tip = document.createElement('div'); tip.className = 'lvtip'; tip.hidden = true; box.appendChild(tip);
    const showTip = (h, ev, pinned) => {
      if (!h) { if (!pinned) { tip.hidden = true; tipFor = null; } return; }
      const d = h.dataset;
      tip.innerHTML = `<div class="lvtt"><b style="color:${d.c}">${d.p}</b><span>${d.n}</span>${pinned ? '<button type="button" class="lvx" aria-label="Close">✕</button>' : ''}</div><p>${d.note}</p>`;
      tip.hidden = false; tipFor = h.dataset.p;
      const br = box.getBoundingClientRect(), tw = Math.min(300, br.width - 16);
      tip.style.width = tw + 'px';
      let x = ev.clientX - br.left - tw - 14; if (x < 8) x = Math.min(br.width - tw - 8, ev.clientX - br.left + 14);
      tip.style.left = Math.max(8, x) + 'px';
      const th = tip.offsetHeight; let y = ev.clientY - br.top - th - 12; if (y < 8) y = ev.clientY - br.top + 16;
      tip.style.top = Math.max(8, Math.min(br.height - th - 8, y)) + 'px';
      tip.classList.toggle('pin', !!pinned);
    };
    // the note text is already escaped in the data attribute; reading .dataset un-escapes it, so escape again before innerHTML
    const _esc = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const lvAt = ev => { const h = ev.target.closest && ev.target.closest('.lvh'); return h ? { dataset: Object.fromEntries(Object.entries(h.dataset).map(([k, x]) => [k, _esc(x)])) } : null; };
    box.addEventListener('pointermove', ev => { if (drag || ev.pointerType !== 'mouse' || tip.classList.contains('pin')) return; showTip(lvAt(ev), ev, false); });
    box.addEventListener('pointerleave', () => { if (!tip.classList.contains('pin')) tip.hidden = true; });
    tip.addEventListener('pointerdown', ev => ev.stopPropagation());
    tip.addEventListener('click', ev => { if (ev.target.closest('.lvx')) { tip.hidden = true; tip.classList.remove('pin'); tipFor = null; } });
    box.addEventListener('pointerdown', ev => { if (ev.target.closest('.zbtns') || ev.target.closest('.lvtip')) return; drag = { x: ev.clientX, y: ev.clientY, v: v.slice(), lv: lvAt(ev), yr: yr || yNow(), axis: onAxis(ev), mouse: ev.pointerType !== 'touch', vert: !!yr }; box.setPointerCapture(ev.pointerId); box.classList.add('dragging'); });
    box.addEventListener('pointermove', ev => { if (!drag || locked) return; const r = box.querySelector('svg').getBoundingClientRect(), W = c.opts.w || 760, padR = c.levels.length ? 150 : 46;
      const len = drag.v[1] - drag.v[0], d = -(ev.clientX - drag.x) / (r.width * (W - 8 - padR) / W) * len;
      // Free pan like a trading chart (J 8:58am ET 14 Dec): drag any direction; drag the price scale to stretch it.
      // Touch keeps to sideways so the page can still scroll up and down.
      const dy = ev.clientY - drag.y, H = c.opts.h || 360, ppx = r.height * (H - 30) / H, [l0, h0] = drag.yr;
      if (drag.axis) { if (!drag.mouse) return; const m = (l0 + h0) / 2, hh = (h0 - l0) / 2 * Math.exp(dy / 220); yr = [m - hh, m + hh]; draw(); return; }
      if (drag.mouse && (drag.vert || Math.abs(dy) > 6)) { drag.vert = true; const dp = dy / ppx * (h0 - l0); yr = [l0 + dp, h0 + dp]; }
      let a = drag.v[0] + d; a = Math.max(4 - len, Math.min(c.full - 4, a)); v = [a, a + len]; draw(); });
    const end = ev => {
      // a tap (no real drag) on a level pins its comment; a tap elsewhere closes it
      if (drag && ev && ev.type === 'pointerup' && Math.abs(ev.clientX - drag.x) < 6 && Math.abs(ev.clientY - drag.y) < 6) {
        if (drag.lv && !(tip.classList.contains('pin') && tipFor === drag.lv.dataset.p)) showTip(drag.lv, ev, true);
        else { tip.hidden = true; tip.classList.remove('pin'); tipFor = null; }
      }
      drag = null; box.classList.remove('dragging'); };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  });
}

function areaSpark(vals, color, prev) {
  const w = 220, h = 54, lo = Math.min(...vals, prev ?? Infinity), hi = Math.max(...vals, prev ?? -Infinity), r = hi - lo || 1;
  const Y = v => h - 3 - (v - lo) / r * (h - 6), pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${Y(v).toFixed(1)}`);
  return `<svg class="aspk" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    ${prev != null ? `<line x1="0" x2="${w}" y1="${Y(prev)}" y2="${Y(prev)}" stroke="#ffffff" stroke-opacity=".25" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>` : ''}
    <polygon points="0,${h} ${pts.join(' ')} ${w},${h}" fill="${color}" fill-opacity=".12"/>
    <polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>`;
}

function vixGauge(v, chg) {
  const lo = 10, hi = 40, f = Math.max(0, Math.min(1, (v - lo) / (hi - lo))), a = Math.PI * (1 - f), cx = 80, cy = 74, r = 60;
  const seg = (f1, f2, c) => { const a1 = Math.PI * (1 - f1), a2 = Math.PI * (1 - f2);
    return `<path d="M${cx + r * Math.cos(a1)} ${cy - r * Math.sin(a1)} A${r} ${r} 0 0 1 ${cx + r * Math.cos(a2)} ${cy - r * Math.sin(a2)}" stroke="${c}" stroke-width="12" fill="none"/>`; };
  return `<svg viewBox="0 0 160 84" class="gauge" role="img" aria-label="VIX ${v}">${seg(0, .33, '#39ff14')}${seg(.34, .66, '#ffb020')}${seg(.67, 1, '#ff4d4d')}
    <line x1="${cx}" y1="${cy}" x2="${(cx + r * Math.cos(a)).toFixed(1)}" y2="${(cy - r * Math.sin(a)).toFixed(1)}" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="5" fill="#fff"/></svg>`;
}

function tfNote(t, name) {
  const last = t.bars[t.bars.length - 1][3], e = k => t.emas[k] && t.emas[k][t.emas[k].length - 1];
  const above = t.gaps.filter(g => g.lo >= last).sort((a, b) => a.lo - b.lo)[0], below = t.gaps.filter(g => g.hi <= last).sort((a, b) => b.hi - a.hi)[0];
  const ems = [9, 20, 50, 200].map(k => `<b style="color:${EMA_C[k]}">${k}: ${num(e(k), 2)}</b>`).join(' · ');
  const under = [9, 20, 50, 200].filter(k => last < e(k)).length;
  return `<p class="tfn">${name} close <b>${num(last)}</b>, ${under === 4 ? 'below all four EMAs' : under === 0 ? 'above all four EMAs' : `under ${under} of 4 EMAs`}. ${ems}.
    ${above ? `Nearest open gap above <b>${num(above.lo)}–${num(above.hi)}</b>.` : ''} ${below ? `Below <b>${num(below.hi)}–${num(below.lo)}</b>.` : ''}</p>`;
}

// Live tiles: free TradingView embeds can't show CME futures, so each future maps to its cash / ETF twin.
const LIVE = [['ES', 'OANDA:SPX500USD'], ['NQ', 'OANDA:NAS100USD'], ['YM', 'OANDA:US30USD'], ['GC', 'OANDA:XAUUSD'],
  ['CL', 'TVC:USOIL'], ['ZB', 'NASDAQ:TLT'], ['DXY', 'CAPITALCOM:DXY']];
const ICON = { Bias: '🧭', 'Looking for': '🔎', 'On strength': '🚀', Timing: '⏱️' };
const PLANI = { Lean: '⚖️', Bull: '🐂', Bear: '🐻', Rule: '📏' };

function fgMeter(v, label, asof) {
  return `<div class="fg"><div class="fgtop"><b>${v}</b><span>${esc(label)}</span></div>
    <div class="fgbar"><i style="left:${Math.max(1, Math.min(99, v))}%"></i></div>
    <div class="fgl"><span>Extreme fear</span><span>Neutral</span><span>Extreme greed</span></div><small class="note">CNN Fear &amp; Greed · ${esc(asof)}</small></div>`;
}

export function digestSections(w) {
  const t = w.tickers || [], liveOf = Object.fromEntries(LIVE);
  const rail = t.map(x => {
    const up = x.pts >= 0, d = dec(x.k), last = x.k === 'ZB' ? zb(x.last) : num(x.last, d);
    const prev = x.last - x.pts;
    return `<div class="rt" style="--c:${x.color}"><div class="rth"><b>${esc(x.k)}</b><small>${esc(x.title)}</small><em>${esc(x.bias)}</em></div>
      <div class="rtv"><span>${last}</span><span class="${up ? 'up' : 'dn'}">${up ? '+' : ''}${x.pct.toFixed(2)}% <small>${up ? '+' : ''}${x.k === 'ZB' ? (x.pts * 32).toFixed(0) + '/32' : num(x.pts, d)}</small></span></div>
      ${areaSpark(x.spark, x.color, prev)}<p>${rich(x.note)}</p>
      </div>
</div>`;
  }).join('');
  const news = (w.news || []).map(n => `<div class="nwi"><b>${rich(n.title)}</b> ${toned(rich(n.body))}</div>`).join('');
  const sched = (w.schedule || []).map(s => `<div class="sci" style="--c:${TONE[s.tone] || '#8a948c'}"><small><i></i>${esc(s.when)}</small><b>${esc(s.what)}</b><span>${esc(s.note)}</span></div>`).join('');
  const vix = w.vix || {}, prev = w.prev || {};
  const prevLv = (prev.levels || []).map(l => ({ ...l })).concat(prev.longLine ? [{ price: prev.longLine, role: 'CLOSE', color: '#e8eaf0', label: 'close', dash: true }] : []);
  const lv = w.levels || [];
  const planLv = lv.map(l => ({ price: l.price, role: l.role, label: l.tag || (ROLE[l.role] || [])[0], note: l.note, tag: l.tag }))
    .concat([{ price: w.longLine, role: 'CLOSE', color: '#e8eaf0', label: 'close · long line', dash: true }]);
  const outlook = (w.outlook || []).map(o => `<div class="olp"><small>${esc(o.k)}</small><p>${rich(o.text)}</p></div>`).join('');
  const plan = (w.plan || []).map(p => `<p class="plp"><b>${esc(p.k)}.</b> ${rich(p.text)}</p>`).join('') + (w.targets ? `<p class="plp"><b>Targets.</b> ${w.targets.join(' → ')}</p>` : '');
  const expect = (w.expect || []).map(e => `<div class="exi"><small>${esc(e.k)}</small><span>${rich(e.text)}</span></div>`).join('');

  return `
  <section class="dcard pg"><div class="pgh"><div><b>The day at the close</b><small>${esc(w.head || '')}</small></div></div>
    <div class="p1">
      <div class="p1main">
        <div class="p1top">
          <div class="box"><div class="dh"><b>News of the day</b><small>why it moved</small></div><div class="nws">${news}</div></div>
          <div class="p1g">
            <div class="box gbox"><div class="dh"><b>Fear &amp; Greed</b></div>${gauge(w.fearGreed.value, w.fearGreed.label, w.fearGreed.asof)}</div>
            <div class="box gbox"><div class="dh"><b>VIX</b><small>close</small></div>${vixGauge(vix.value)}<div class="gv">${num(vix.value)}</div>
              <div class="gl ${vix.change < 0 ? 'up' : 'dn'}">${vix.change > 0 ? '+' : ''}${num(vix.change)}</div><small class="note">${vix.value >= 20 ? 'Above 20: wider ranges.' : 'Under 20: calmer ranges.'}</small></div>
          </div>
        </div>
        <div class="box"><div class="dh"><b>Tomorrow's schedule</b><small>${esc(w.scheduleDay || '')}</small></div><div class="scs">${sched}</div></div>
        ${prev.m15 ? `<div class="box"><div class="dh"><b>${esc(prev.day)} against its levels</b><small>15-minute candles · volume profile · ${esc(prev.day)}'s plan levels</small></div>
          ${candles(prev.m15, prevLv, { h: 640, vp: prev.vp, label: 'Session candles with volume profile and the plan levels' })}</div>` : ''}
      </div>
      <aside class="rail">${rail}</aside>
    </div>
  </section>

  <section class="dcard pg"><div class="pgh"><div><b>Tomorrow</b><small>${esc(w.planDay || '')}</small></div></div>
    <div class="box"><div class="dh"><b>ES outlook for tomorrow</b><small>what we are looking for</small></div><div class="ol4">${outlook}</div></div>
    <div class="p2">
      <div class="box"><div class="dh"><b>${esc((w.planDay || '').split(' ')[0])}'s game plan</b><small>1H candles</small></div>
        ${w.h1 ? candles(w.h1.bars, planLv, { ahead: 12, sessions: w.h1.sessions, aplus: w.aplus, h: 560, label: 'Game plan levels' }) : ''}
        <div class="lgd">${Object.values(ROLE).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}<span><i style="background:#e8eaf0"></i>Close</span></div></div>
      <div class="p2r">
        ${w.daily ? `<div class="box"><div class="dh"><b>Daily</b><small>${w.daily.bars.length} sessions</small></div>${candles(w.daily.bars, [], { emas: w.daily.emas, gaps: w.daily.gaps, h: 250, w: 520, label: 'Daily chart' })}${tfNote(w.daily, 'Daily')}</div>` : ''}
        ${w.h4 ? `<div class="box"><div class="dh"><b>4-hour</b><small>${w.h4.sessions.length} sessions</small></div>${candles(w.h4.bars, [], { emas: w.h4.emas, gaps: w.h4.gaps, h: 250, w: 520, label: '4-hour chart' })}${tfNote(w.h4, '4-hour')}</div>` : ''}
      </div>
    </div>
    <div class="p2b">
      <div class="box"><div class="dh"><b>The plan</b></div>${plan}</div>
      <div class="box"><div class="dh"><b>What to expect</b></div><div class="exs">${expect}</div></div>
    </div>
  </section>`;
}


// The digest as separate dashboard widgets: [{id, title, sub, html}]
// News text with the digest's NEWS_LINKS phrases turned into links to the source article (first match per line)
// News: colour a move green or red from the verb in front of it ("rose 6.6%" green, "fell about 6%" red, "up 42.50" green).
// Levels ("to about 4.88%", "near $77") and numbers with no direction word stay white.
const UPW = /^(up|rose|rises?|rising|jump(ed|s)?|gain(ed|s)?|add(ed|s)?|rall(y|ied|ies)|climb(ed|s)?|surg(ed|es?)|soar(ed|s)?|advanc(ed|es?)|rebound(ed|s)?|higher|grew|pop(ped|s)?|spik(ed|es?))$/;
const DNW = /^(down|fell|falls?|falling|lost|los(es?|ing)|slip(ped|s)?|sank|sinks?|drop(ped|s)?|declin(ed|es?)|slid|slides?|tumbl(ed|es?)|shed|sheds|lower|plung(ed|es?)|dipp?(ed|s)?|eased|slump(ed|s)?)$/;
const LEVELW = /^(to|from|at|near|above|below|under|over|around|hit|a|the)$/;
function toned(html) {
  let dir = 0, recent = [];
  return String(html).split(/(<[^>]+>)/).map(part => {
    if (part.startsWith('<')) return part;
    return part.replace(/(\d[\d,]*(?:\.\d+)?%?)|([A-Za-z']+)|([.;:!?](?=\s|$))/g, (m, n, w, end) => {
      if (end) { dir = 0; recent = []; return m; }
      if (w) { const k = w.toLowerCase(); if (UPW.test(k)) dir = 1; else if (DNW.test(k)) dir = -1; recent.push(k); if (recent.length > 3) recent.shift(); return m; }
      const pct = n.endsWith('%'), prev = recent[recent.length - 1] || '';
      const level = recent.slice(-2).some(x => LEVELW.test(x) && x !== 'a' && x !== 'the') && !(prev === 'than');
      const ok = dir && !level && (pct || prev === 'up' || prev === 'down');
      recent = [];
      return ok ? `<span class="${dir > 0 ? 'nup' : 'ndn'}">${n}</span>` : n;
    });
  }).join('');
}
// Outlook & plan text: a price that is one of the day's levels takes that level's indicator colour (A+ cyan, long blue,
// caution amber, reclaim purple, short red). "7210–15" is coloured when a level sits inside that zone; "A+" is always cyan.
function lvcol(html, levels) {
  const L = (levels || []).filter(l => ROLE[l.role]).map(l => [Number(l.price), ROLE[l.role][1]]);
  const hit = (lo, hi) => { const m = L.find(([p]) => p >= lo - 1e-9 && p <= hi + 1e-9); return m && m[1]; };
  return String(html).split(/(<[^>]+>)/).map(part => part.startsWith('<') ? part
    : part.replace(/(\d{4,5}(?:\.\d+)?)(?:([–-])(\d{1,5}(?:\.\d+)?))?|A\+/g, (m, a, dash, b) => {
      if (m === 'A+') return `<span class="lvc" style="--lc:${ROLE.APLUS[1]}">A+</span>`;
      let lo = Number(a), hi = lo;
      if (dash) { hi = b.length < a.split('.')[0].length ? Number(a.split('.')[0].slice(0, -b.split('.')[0].length) + b) : Number(b); if (!(hi > lo)) return m; }
      const c = hit(lo, hi);
      return c ? `<span class="lvc" style="--lc:${c}">${m}</span>` : m;
    })).join('');
}
// Possible paths for the game plan chart, read off the plan: the flush-and-recover long, the reclaim path on strength,
// and the breakdown. The nightly export can send its own as w.paths = [{name, color, pts:[price…]}]; otherwise derived here.
// Earlier sessions on the game plan chart with the levels that were in play that day.
// w.past = [{session:'Fri Dec 11', levels:[{price, role}], longLine}] from the nightly export; without it, yesterday's levels (w.prev) go on the last session.
function pastLevels(w) {
  const ss = (w.h1 && w.h1.sessions) || [], n = w.h1 ? w.h1.bars.length : 0; if (!ss.length) return [];
  const src = w.past || (w.prev && w.prev.levels ? [{ session: ss[ss.length - 1].label, levels: w.prev.levels, longLine: w.prev.longLine }] : []);
  return src.map(pd => { const k = ss.findIndex(x => x.label === pd.session); if (k < 0) return null;
    return { i: ss[k].i, end: k + 1 < ss.length ? ss[k + 1].i : n,
      levels: (pd.levels || []).concat(pd.longLine ? [{ price: pd.longLine, color: '#e8eaf0', dash: true }] : []) }; }).filter(Boolean);
}
function planPaths(w) {
  if (Array.isArray(w.paths) && w.paths.length) return w.paths.filter(p => p && Array.isArray(p.pts) && p.pts.length > 1);
  const close = Number(w.longLine), L = (w.levels || []).map(l => ({ ...l, price: Number(l.price) })), a = w.aplus;
  if (!close || !L.length) return [];
  // Steps up = every target, reclaim and short/target level above the close. The dip anchor = the nearest long level under the close
  // (the A+ when it is that level). A stale A+ or targets far under the close must never leave the chart with no paths.
  const up = [...new Set([...(w.targets || []).map(Number), ...L.filter(l => l.role === 'RECLAIM' || l.role === 'SHORT').map(l => l.price)])].filter(p => p > close).sort((x, y) => x - y);
  const sup = L.filter(l => (l.role === 'LONG' || l.role === 'APLUS') && l.price < close).map(l => l.price).concat(a && a.level < close ? [Number(a.level)] : []).sort((x, y) => y - x);
  const an = sup.length ? sup[0] : null, isA = a && an === Number(a.level), fl = an == null ? null : (isA && a.flush != null ? Number(a.flush) : an - 4);
  const out = [], stairs = (from, steps) => { const pts = [from]; let cur = from; steps.forEach((t, i) => { pts.push(t); if (i < steps.length - 1) pts.push(t - (t - cur) * .35); cur = t; }); return pts; };
  if (an != null && up.length) out.push({ name: 'Flush & recover', color: '#39ff14', pts: [close, fl, an + (close - an) * .25, ...stairs(an + (close - an) * .25, up.slice(0, 3)).slice(1)] });
  if (up.length) out.push({ name: 'On strength', color: '#e8eaf0', pts: [close, close - (up[0] - close) * .5, ...stairs(close, up).slice(1)] });
  if (an != null) { const dn = [...new Set(L.filter(l => l.price < an).map(l => l.price))].sort((x, y) => y - x).slice(0, 2);
    const tail = dn.length ? dn.flatMap((p, i) => i < dn.length - 1 ? [p, p + (an - p) * .4] : [p]) : [fl - (close - an) * .35];
    out.push({ name: 'Breakdown', color: '#ff4d4d', pts: [close, an, an + (close - an) * .3, fl, ...tail] }); }
  return out;
}
function linked(text, links) {
  const hits = [];
  let t = String(text ?? '');
  (links || []).forEach(l => {
    if (!l || !l.text || !/^https:\/\//.test(l.url || '')) return;
    const at = t.indexOf(l.text);
    if (at < 0) return;
    t = t.slice(0, at) + `\u0001${hits.length}\u0001` + t.slice(at + l.text.length);
    hits.push(l);
  });
  return rich(t).replace(/\u0001(\d+)\u0001/g, (_, i) => `<a class="nlink" href="${esc(hits[i].url)}" target="_blank" rel="noopener nofollow">${rich(hits[i].text)}</a>`);
}

export function digestWidgets(w, o = {}) {
  const t = w.tickers || [], liveOf = Object.fromEntries(LIVE);
  // The PDF's ticker tile (close price, change, area spark, note). data-k lets a live feed update price/change/spark in place.
  const tiles = t.map(x => {
    const up = x.pts >= 0, d = dec(x.k), last = x.k === 'ZB' ? zb(x.last) : num(x.last, d), prev = x.last - x.pts;
    return `<div class="rt" style="--c:${x.color}" data-k="${esc(x.k)}"><div class="rth"><b>${esc(x.k)}</b><small>${esc(x.title)}</small><em>${esc(x.bias)}</em></div>
      <div class="rtv"><span class="rtp">${last}</span><span class="rtc ${up ? 'up' : 'dn'}">${up ? '+' : ''}${x.pct.toFixed(2)}% <small>${up ? '+' : ''}${x.k === 'ZB' ? (x.pts * 32).toFixed(0) + '/32' : num(x.pts, d)}</small></span></div>
      <div class="rts">${areaSpark(x.spark, x.color, prev)}</div><p>${rich(x.note)}</p></div>`;
  }).join('');
  const vix = w.vix || {}, prev = w.prev || {}, fg = w.fearGreed || {}, lv = w.levels || [];
  const prevLv = (prev.levels || []).map(l => ({ ...l })).concat(prev.longLine ? [{ price: prev.longLine, role: 'CLOSE', color: '#e8eaf0', label: 'close', dash: true }] : []);
  const planLv = lv.map(l => ({ price: l.price, role: l.role, label: l.tag || (ROLE[l.role] || [])[0], note: l.note, tag: l.tag }))
    .concat([{ price: w.longLine, role: 'CLOSE', color: '#e8eaf0', label: 'close · long line', dash: true }]);
  const pday = (w.planDay || '').split(' ')[0];
  const out = [
    { id: 'markets', title: 'Markets at the close', sub: w.head || '',
      html: `<div class="rail wrail">${tiles}</div>` },
    { id: 'news', title: 'News of the day', sub: '',
      html: `<div class="nws">${(w.news || []).map(n => `<div class="nwi"><b>${linked(n.title, w.newsLinks)}</b> ${toned(linked(n.body, w.newsLinks))}</div>`).join('')}</div>`
        + ((w.sources || []).length ? `<details class="nsrc"><summary>Sources</summary>${w.sources.filter(x => /^https:\/\//.test(x.url)).map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener nofollow">${esc(x.title)}</a>`).join('')}</details>` : '') },
    { id: 'gauges', title: 'Fear & Greed · VIX', sub: '',
      html: `<div class="p1g wg2"><div class="gbox">${gauge(fg.value, fg.label, fg.asof)}</div>
        <div class="gbox">${vixGauge(vix.value)}<div class="gv">${num(vix.value)}</div><div class="gl ${vix.change < 0 ? 'up' : 'dn'}">${vix.change > 0 ? '+' : ''}${num(vix.change)}</div>
        <small class="note">VIX ${vix.value >= 20 ? 'above 20: wider ranges.' : 'under 20: calmer ranges.'}</small></div></div>` },
    { id: 'schedule', title: "Tomorrow's schedule", sub: w.scheduleDay || '',
      html: schedTimeline(w.schedule || [], w.scheduleDay) },
  ];
  if (prev.m15) out.push({ id: 'prevday', title: `${prev.day} against its levels`, sub: '15m · volume profile · heat map', key: (() => { const poc = (prev.vp || []).reduce((a, b) => b[1] > a[1] ? b : a, [0, 0])[0]; return `${heatKey()} most traded ${poc}–${poc + 1}`; })(),
    html: zchart('prevday', prev.m15, prevLv, { h: 640, vp: prev.vp, label: 'Session candles with volume profile and the plan levels' }) });
  // One box: the outlook and the plan side by side across the page (J 12:01am ET 13 Dec)
  out.push({ id: 'outlook', title: `ES outlook & the plan for ${pday}`, sub: '',
    html: `<div class="opl"><div class="ol4">${(w.outlook || []).map(o => `<div class="olp"><small>${esc(o.k)}</small><p>${lvcol(rich(o.text), w.levels)}</p></div>`).join('')}</div>
      <div class="ol4 olplan">${(w.plan || []).map(p => `<div class="olp"><small>${esc(p.k)}</small><p>${lvcol(rich(p.text), w.levels)}</p></div>`).join('')}${w.targets ? `<div class="olp"><small>Targets</small><p>${w.targets.map(t => `<b>${lvcol(esc(t), w.levels)}</b>`).join(' → ')}</p></div>` : ''}</div></div>` });
  if (w.h1) out.push({ id: 'gameplan', title: `${pday}'s game plan`, sub: '1H candles',
    html: (pp => zchart('gameplan', w.h1.bars, planLv, { homeSessions: 2, fitPad: .35, ahead: pp.length ? 30 : 12, paths: pp, past: pastLevels(w), sessions: w.h1.sessions, aplus: w.aplus, h: 560, label: 'Game plan levels and possible paths' })
      + `<div class="lgd">${Object.values(ROLE).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}<span><i style="background:#e8eaf0"></i>Close</span></div>`
      + (pp.length ? `<div class="lgd lgp"><b>Possible paths</b>${pp.map(x => `<span><i style="--c:${esc(x.color)}"></i>${esc(x.name)}</span>`).join('')}<small>Scenarios from the plan, not predictions.</small></div>` : ''))(o.noPaths ? [] : planPaths(w)) });
  if (w.daily) out.push({ id: 'daily', title: 'Daily chart', sub: `${w.daily.bars.length} sessions · EMAs + gaps`,
    html: zchart('daily', w.daily.bars, [], { emas: w.daily.emas, gaps: w.daily.gaps, h: 250, w: 520, label: 'Daily chart' }) + tfNote(w.daily, 'Daily') });
  if (w.h4) out.push({ id: 'h4', title: '4-hour chart', sub: `${w.h4.sessions.length} sessions · EMAs + gaps`,
    html: zchart('h4', w.h4.bars, [], { emas: w.h4.emas, gaps: w.h4.gaps, h: 250, w: 520, label: '4-hour chart' }) + tfNote(w.h4, '4-hour') });
  return out;
}

// Tabs for the plan (call after the HTML is on the page)
export function wire(root) {
  zwire(root);
  root.querySelectorAll('.lm[data-mini]').forEach(el => {
    el.innerHTML = `<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>`;
    const sc = document.createElement('script');
    sc.src = 'https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js'; sc.async = true;
    sc.textContent = JSON.stringify({ symbol: el.dataset.mini, width: '100%', height: 150, locale: 'en', dateRange: '1D', colorTheme: 'dark', isTransparent: true, autosize: false, largeChartUrl: '', noTimeScale: false, chartOnly: false });
    el.querySelector('.tradingview-widget-container').append(sc);
  });
  root.querySelectorAll('.lq[data-sym]').forEach(el => {
    el.innerHTML = `<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>`;
    const sc = document.createElement('script');
    sc.src = 'https://s3.tradingview.com/external-embedding/embed-widget-single-quote.js'; sc.async = true;
    sc.textContent = JSON.stringify({ symbol: el.dataset.sym, width: '100%', colorTheme: 'dark', isTransparent: true, locale: 'en' });
    el.querySelector('.tradingview-widget-container').append(sc);
  });
  root.querySelectorAll('.ptab').forEach(b => b.onclick = () => {
    root.querySelectorAll('.ptab').forEach(x => x.classList.toggle('on', x === b));
    root.querySelectorAll('.ppane').forEach(p => p.hidden = p.dataset.i !== b.dataset.i);
  });
}

export { toned };
