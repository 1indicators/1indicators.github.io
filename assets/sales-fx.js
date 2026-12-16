// Sales dashboard extras (J 1:44am ET 16 Dec "look and run as advanced as you can"):
// numbers count up, sparklines in the top tiles, hover read-outs on every chart, live "updated" pill + refresh, keys 1-7 switch the period.
const prev = new Map();
let seen = false, tipEl = null, tick = null;
const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;

function countUp(b, key) {
  const txt = b.textContent.trim(), m = txt.match(/^([^0-9\-–]*)(-?[0-9][0-9,]*\.?[0-9]*)(.*)$/);
  if (!m) { prev.delete(key); return; }
  const to = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length, from = prev.has(key) ? prev.get(key) : 0;
  prev.set(key, to);
  if (calm() || from === to || !isFinite(to)) return;
  if (seen) { b.classList.remove('sd-flash'); void b.offsetWidth; b.classList.add('sd-flash'); }
  const t0 = performance.now(), dur = 750, fmt = v => m[1] + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3];
  const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); b.textContent = fmt(from + (to - from) * e); if (p < 1 && b.isConnected) requestAnimationFrame(step); else if (b.isConnected) b.textContent = txt; };
  requestAnimationFrame(step);
}

function spark(vals, color) {
  if (!vals || vals.length < 2) return '';
  if (vals.length > 12 && vals.some(v => !v)) { let t = 0; vals = vals.map(v => (t += v)); } // spiky daily counts read better as a running total
  const W = 120, H = 30, max = Math.max(...vals), min = Math.min(...vals), r = max - min || 1;
  const pts = vals.map((v, i) => [i / (vals.length - 1) * W, H - 3 - (v - min) / r * (H - 6)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const id = 'sg' + Math.random().toString(36).slice(2, 8);
  return `<svg class="sd-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${line} L${W} ${H} L0 ${H} Z" fill="url(#${id})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}

function tips(box) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'sd-tip'; document.body.append(tipEl); }
  // native <title> bubbles are slow and tiny: lift their text into our own read-out
  box.querySelectorAll('svg title').forEach(t => { const p = t.parentNode; p.setAttribute('data-tip', t.textContent); t.remove(); });
  box.querySelectorAll('.sd-hm [title], .sd-cc[title]').forEach(n => { n.setAttribute('data-tip', n.getAttribute('title')); n.removeAttribute('title'); });
  const show = e => { const n = e.target.closest && e.target.closest('[data-tip]'); if (!n || !box.contains(n)) { tipEl.classList.remove('on'); return; }
    const raw = n.getAttribute('data-tip'), i = raw.indexOf(': ');
    tipEl.innerHTML = i > 0 ? `<small></small><b></b>` : `<b></b>`;
    if (i > 0) { tipEl.firstChild.textContent = raw.slice(0, i); tipEl.lastChild.textContent = raw.slice(i + 2); } else tipEl.firstChild.textContent = raw;
    tipEl.classList.add('on');
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight; let x = e.clientX + 14, y = e.clientY - h - 12;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y < 8) y = e.clientY + 18;
    tipEl.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; };
  box.onpointermove = show; box.onpointerleave = () => tipEl.classList.remove('on');
}

function livePill(box) {
  const bar = box.querySelector('.sd-bar0'); if (!bar) return;
  const p = document.createElement('button'); p.type = 'button'; p.className = 'sd-live'; p.title = 'Refresh now';
  p.innerHTML = '<i></i><span></span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>';
  bar.append(p);
  const say = () => { const s = Math.round((Date.now() - (window.__sdAt || Date.now())) / 1000); p.querySelector('span').textContent = s < 10 ? 'Live · just now' : s < 60 ? `Live · ${s}s ago` : `Live · ${Math.floor(s / 60)}m ago`; };
  say(); clearInterval(tick); tick = setInterval(() => { if (p.isConnected) say(); else clearInterval(tick); }, 5000);
  p.onclick = () => { p.classList.add('spin'); window.dispatchEvent(new CustomEvent('sd:refresh')); };
}

export function enhance(box, sp) {
  box.querySelectorAll('.sd-k').forEach(k => { const b = k.querySelector('b'); if (b) countUp(b, k.dataset.k || k.querySelector('small').textContent); });
  const col = { rev: '#39ff14', ren: '#2fb4ff', act: '#2fe6c8', new: '#39ff14', su: '#9aa39a' };
  Object.keys(col).forEach(k => { const t = box.querySelector(`.sd-k[data-k="${k}"]`); if (t && sp && sp[k]) { const h = spark(sp[k], col[k]); if (h) { t.insertAdjacentHTML('beforeend', h); t.classList.add('has-spark'); } } });
  tips(box);
  livePill(box);
  box.classList.toggle('sd-first', !seen);
  seen = true;
}

window.addEventListener('sd:fresh', () => { window.__sdAt = Date.now(); });
if (!window.__sdAt) window.__sdAt = Date.now();
// keys 1-7 switch the period (not while typing)
document.addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
  const n = +e.key; if (n >= 1 && n <= 7) { const b = document.querySelectorAll('#sdash [data-per]')[n - 1]; if (b) b.click(); } });
