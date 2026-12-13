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
  const t = w.tickers || [];
  const board = t.map(x => {
    const up = x.pts >= 0, d = dec(x.k), last = x.k === 'ZB' ? zb(x.last) : num(x.last, d);
    return `<div class="pr" data-sym="${esc(x.k)}" style="--c:${x.color}"><span class="pbadge">${esc(x.k)}</span>
      <span class="pname">${esc(x.title)}</span><span class="plast" data-last>${last}</span>
      <span class="pchg ${up ? 'up' : 'dn'}" data-chg>${up ? '▲' : '▼'} ${Math.abs(x.pct).toFixed(2)}%</span>
      <span class="pspk">${spark(x.spark, x.color)}</span><span class="ptake">${rich(x.note)}</span></div>`;
  }).join('');
  const news = (w.news || []).map((n, i) => `<details class="hl" ${i < 2 ? 'open' : ''}><summary><span class="hn">${String(i + 1).padStart(2, '0')}</span>${rich(n.title)}</summary><p>${rich(n.body)}</p></details>`).join('');
  const week = (w.schedule || []).map(s => `<div class="wk" style="--c:${TONE[s.tone] || '#8a948c'}"><i></i><small>${esc(s.when)}</small><b>${esc(s.what)}</b><span>${esc(s.note)}</span></div>`).join('');
  const vix = w.vix || {};
  const prev = w.prev || {};
  const prevLv = (prev.levels || []).map(l => ({ ...l, dash: true })).concat(prev.longLine ? [{ price: prev.longLine, role: 'CLOSE', color: '#e8eaf0', label: 'prior close', dash: true }] : []);
  const lv = [...(w.levels || [])].sort((a, b) => b.price - a.price);
  const planLv = lv.map(l => ({ price: l.price, role: l.role, label: l.tag || (ROLE[l.role] || [])[0] }))
    .concat([{ price: w.longLine, role: 'CLOSE', color: '#e8eaf0', label: 'close · long line' }]);
  let closeDone = false;
  const ladder = lv.map(l => {
    const [name, col] = ROLE[l.role] || [l.role, '#fff'];
    let row = '';
    if (!closeDone && l.price < w.longLine) { closeDone = true; row += `<div class="ldc"><span>${num(w.longLine)}</span> Friday's close · nothing above is a long</div>`; }
    return row + `<details class="ld" style="--c:${col}"><summary><b>${num(l.price, l.price % 1 ? 2 : 0)}</b><span class="chip">${name}</span><em>${esc(l.tag || '')}</em></summary><p>${rich(l.note)}</p></details>`;
  }).join('');
  const outlook = (w.outlook || []).map(o => `<div class="olc"><div class="oli">${ICON[o.k] || '•'}</div><b>${esc(o.k)}</b><p>${rich(o.text)}</p></div>`).join('');
  const plan = w.plan || [];
  const tabs = plan.map((p, i) => `<button class="ptab${i ? '' : ' on'}" data-i="${i}">${PLANI[p.k] || ''} ${esc(p.k)}</button>`).join('');
  const panes = plan.map((p, i) => `<p class="ppane" data-i="${i}" ${i ? 'hidden' : ''}>${rich(p.text)}</p>`).join('');
  const expect = (w.expect || []).map(e => `<span class="xp"><b>${esc(e.k)}</b> ${rich(e.text)}</span>`).join('');

  return `
  <section class="pulse"><div class="sech"><h3>Live now</h3><small><i class="livedot"></i>ticks during the session · cash and ETF prices, so they sit a little off the futures</small></div>
    <div class="live">${LIVE.map(([k, sym]) => `<div class="lq" data-k="${k}" data-sym="${sym}"></div>`).join('')}</div>
    <div class="sech" style="margin-top:18px"><h3>At the close</h3><small>${esc(w.session || '')} · futures vs the prior 5pm close</small></div><div class="board">${board}</div></section>

  <div class="duo">
    <section class="panel"><div class="sech"><h3>Headlines</h3><small>what moved and why</small></div><div class="hls">${news}</div></section>
    <div class="stack">
      <section class="panel"><div class="sech"><h3>Sentiment</h3></div>${fgMeter(w.fearGreed.value, w.fearGreed.label, w.fearGreed.asof)}
        <div class="vixr"><span>VIX</span><b>${num(vix.value)}</b><em class="${vix.change < 0 ? 'up' : 'dn'}">${vix.change > 0 ? '+' : ''}${num(vix.change)}</em><small>${vix.value >= 20 ? 'Above 20: expect wider ranges' : 'Under 20: calmer ranges'}</small></div></section>
      <section class="panel"><div class="sech"><h3>Week ahead</h3><small>from ${esc(w.scheduleDay || '')}</small></div><div class="week">${week}</div></section>
    </div>
  </div>

  <section class="tmrw"><div class="tmh"><small>TOMORROW</small><h3>${esc(w.planDay || '')}</h3><div class="xps">${expect}</div></div>
    <div class="olgrid2">${outlook}</div>
    <div class="gpwrap">
      <div class="gpchart"><div class="sech"><h3>Game plan</h3><small>1-hour ES, last three sessions · levels ahead of price</small></div>
        ${w.h1 ? candles(w.h1.bars, planLv, { ahead: 12, sessions: w.h1.sessions, aplus: w.aplus, h: 440, label: 'Game plan levels' }) : ''}
        <div class="lgd">${Object.values(ROLE).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div></div>
      <div class="ladder"><div class="sech"><h3>Levels</h3><small>tap one for the note</small></div>${ladder}
        ${w.targets ? `<div class="tgts">Targets up ${w.targets.map(x => `<b>${x}</b>`).join('<span>›</span>')}</div>` : ''}</div>
    </div>
    <div class="plan2"><div class="ptabs">${tabs}</div>${panes}</div>
  </section>

  ${prev.m15 ? `<details class="panel review"><summary><h3>How ${esc(prev.session || prev.day)} played out</h3><small>15-minute candles against the plan that was out · tap to open</small></summary>
    ${candles(prev.m15, prevLv, { h: 320, label: 'Session candles with the prior plan levels' })}</details>` : ''}`;
}

// Tabs for the plan (call after the HTML is on the page)
export function wire(root) {
  root.querySelectorAll('.lq[data-sym]').forEach(el => {
    el.innerHTML = `<span class="lqk">${el.dataset.k}</span><div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>`;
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
