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
const dec = k => (k === 'CL' || k === 'DXY' ? 2 : k === 'ZB' ? 3 : k === 'GC' ? 1 : k === 'YM' ? 0 : 2);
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

// Candles with horizontal levels. opts.ahead: extra empty space on the right (plan levels sit ahead of price).
function candles(bars, levels, opts = {}) {
  const W = 760, H = opts.h || 360, padR = 150, padL = 8, padT = 12, padB = 22;
  const n = bars.length, ahead = opts.ahead || 0, slots = n + ahead;
  const prices = bars.flatMap(b => [b[1], b[2]]).concat(levels.map(l => l.price));
  let lo = Math.min(...prices), hi = Math.max(...prices); const pad = (hi - lo) * 0.04; lo -= pad; hi += pad;
  const y = p => padT + (hi - p) / (hi - lo) * (H - padT - padB);
  const cw = (W - padL - padR) / slots, bw = Math.max(1.5, cw * 0.62);
  let g = '';
  for (let i = 0; i <= 4; i++) { const p = lo + (hi - lo) * i / 4; g += `<line x1="${padL}" x2="${W - padR}" y1="${y(p)}" y2="${y(p)}" stroke="#16201a"/>`; }
  (opts.sessions || []).forEach(s => { const x = padL + s.i * cw; g += `<line x1="${x}" x2="${x}" y1="${padT}" y2="${H - padB}" stroke="#1d2a20" stroke-dasharray="3 4"/><text x="${x + 4}" y="${H - 6}" fill="#6f7a74" font-size="11">${esc(s.label)}</text>`; });
  bars.forEach((b, i) => {
    const [o, h, l, c] = b, x = padL + i * cw + cw / 2, up = c >= o, col = up ? '#39ff14' : '#ff4d4d';
    g += `<line x1="${x}" x2="${x}" y1="${y(h)}" y2="${y(l)}" stroke="${col}" stroke-opacity=".8"/>`;
    g += `<rect x="${x - bw / 2}" y="${Math.min(y(o), y(c))}" width="${bw}" height="${Math.max(1, Math.abs(y(o) - y(c)))}" fill="${col}" fill-opacity="${up ? .85 : .85}"/>`;
  });
  const used = [];
  levels.forEach(l => {
    const [name, col] = ROLE[l.role] || [l.role, l.color || '#fff'];
    const yy = y(l.price), x0 = opts.ahead ? padL + (n - 0.5) * cw : padL;
    g += `<line x1="${x0}" x2="${W - padR + 6}" y1="${yy}" y2="${yy}" stroke="${l.color || col}" stroke-width="${l.role === 'APLUS' ? 2 : 1.3}" ${l.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
    let ty = yy + 4; while (used.some(u => Math.abs(u - ty) < 12)) ty += 12; used.push(ty);
    g += `<text x="${W - padR + 10}" y="${ty}" fill="${l.color || col}" font-size="12" font-weight="700">${esc(num(l.price, l.price % 1 ? 2 : 0))}</text><text x="${W - padR + 62}" y="${ty}" fill="#8a948c" font-size="11">${esc(l.label || name)}</text>`;
  });
  if (opts.aplus) { const a = opts.aplus; g = `<rect x="${padL + (n - 0.5) * cw}" y="${y(a.level)}" width="${W - padR - padL - (n - 0.5) * cw}" height="${Math.max(2, y(a.flush) - y(a.level))}" fill="#00e0ef" fill-opacity=".14"/>` + g; }
  return `<svg class="cchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || 'chart')}">${g}</svg>`;
}

export function digestSections(w) {
  const t = w.tickers || [];
  const tiles = t.map(x => {
    const up = x.pts >= 0, d = dec(x.k), last = x.k === 'ZB' ? zb(x.last) : num(x.last, d);
    return `<div class="tk" style="--c:${x.color}"><div class="tkh"><b>${esc(x.k)}</b><small>${esc(x.title)}</small></div>
      <div class="tkv">${last}</div><div class="tkc ${up ? 'up' : 'dn'}">${up ? '+' : ''}${x.pct.toFixed(2)}% <span>${up ? '+' : ''}${x.k === 'ZB' ? (x.pts * 32).toFixed(0) + '/32' : num(x.pts, d)}</span></div>
      ${spark(x.spark, x.color)}<p>${rich(x.note)}</p></div>`;
  }).join('');
  const news = (w.news || []).map(n => `<div class="nw"><b>${rich(n.title)}</b><p>${rich(n.body)}</p></div>`).join('');
  const sched = (w.schedule || []).map(s => `<div class="sc" style="--c:${TONE[s.tone] || '#8a948c'}"><small>${esc(s.when)}</small><b>${esc(s.what)}</b><span>${esc(s.note)}</span></div>`).join('');
  const prev = w.prev || {};
  const prevLv = (prev.levels || []).map(l => ({ ...l, dash: true })).concat(prev.longLine ? [{ price: prev.longLine, role: 'CLOSE', color: '#e8eaf0', label: 'prior close', dash: true }] : []);
  const vix = w.vix || {};

  const outlook = (w.outlook || []).map(o => `<div class="ol"><small>${esc(o.k)}</small><p>${rich(o.text)}</p></div>`).join('');
  const lv = w.levels || [];
  const planLv = lv.map(l => ({ price: l.price, role: l.role, label: l.tag || (ROLE[l.role] || [])[0] }))
    .concat([{ price: w.longLine, role: 'CLOSE', color: '#e8eaf0', label: 'close · long line' }]);
  const table = lv.map(l => { const [name, col] = ROLE[l.role] || [l.role, '#fff'];
    return `<tr><td class="lp" style="color:${col}">${num(l.price, l.price % 1 ? 2 : 0)}</td><td><span class="chip" style="--c:${col}">${name}</span></td><td>${rich(l.note)}</td></tr>`; }).join('');
  const plan = (w.plan || []).map(p => `<div class="pl"><b>${esc(p.k)}</b><p>${rich(p.text)}</p></div>`).join('');
  const expect = (w.expect || []).map(e => `<div class="ex"><b>${esc(e.k)}</b><span>${rich(e.text)}</span></div>`).join('');

  return `
  <section class="dcard dsec"><div class="dh"><b>📈 Markets at the close</b><small>${esc(w.session || '')} · change vs the prior 5pm close</small></div>
    <div class="tkgrid">${tiles}</div></section>

  <section class="dcard dsec"><div class="dh"><b>📰 News of the day</b><small>what moved and why</small></div>
    <div class="nwgrid">${news}</div></section>

  <div class="dpair">
    <section class="dcard dsec gcard"><div class="dh"><b>😨 Fear &amp; Greed</b></div>${gauge(w.fearGreed.value, w.fearGreed.label, w.fearGreed.asof)}</section>
    <section class="dcard dsec gcard"><div class="dh"><b>⚡ VIX</b></div><div class="gv">${num(vix.value)}</div>
      <div class="gl ${vix.change < 0 ? 'up' : 'dn'}">${vix.change > 0 ? '+' : ''}${num(vix.change)} on the day</div>
      <small class="note">${vix.value >= 20 ? 'Above 20: wider ranges.' : 'Under 20: calmer ranges.'}</small></section>
    <section class="dcard dsec"><div class="dh"><b>🗓️ Schedule</b><small>${esc(w.scheduleDay || '')} and the week</small></div><div class="scgrid">${sched}</div></section>
  </div>

  ${prev.m15 ? `<section class="dcard dsec"><div class="dh"><b>🔁 ${esc(prev.session || prev.day)} against its levels</b><small>15-minute candles with the plan that was out for the day</small></div>
    ${candles(prev.m15, prevLv, { h: 320, label: 'Session candles with the prior plan levels' })}</section>` : ''}

  <div class="dhead2"><h3>Tomorrow · ${esc(w.planDay || '')}</h3></div>
  <section class="dcard dsec"><div class="dh"><b>🧭 ES outlook</b><small>what we're looking for</small></div><div class="olgrid">${outlook}</div></section>

  <section class="dcard dsec"><div class="dh"><b>🎯 The game plan</b><small>1-hour candles, last three sessions, with tomorrow's levels ahead of price</small></div>
    ${w.h1 ? candles(w.h1.bars, planLv, { ahead: 12, sessions: w.h1.sessions, aplus: w.aplus, h: 420, label: 'Game plan levels' }) : ''}
    <div class="lgd">${Object.values(ROLE).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}<span><i style="background:#e8eaf0"></i>Close (nothing above it is a long)</span></div>
    <table class="lvtab"><thead><tr><th>Level</th><th>Role</th><th>Note</th></tr></thead><tbody>${table}</tbody></table>
    ${w.targets ? `<p class="note">Targets up: ${w.targets.map(x => `<b>${x}</b>`).join(' → ')}</p>` : ''}</section>

  <div class="dpair two">
    <section class="dcard dsec"><div class="dh"><b>📝 The plan</b></div>${plan}</section>
    <section class="dcard dsec"><div class="dh"><b>👀 What to expect</b></div><div class="exgrid">${expect}</div></section>
  </div>`;
}
