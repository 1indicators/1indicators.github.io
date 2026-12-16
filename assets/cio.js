// Check it out page: scroll reveal, copy-inputs demo, live RADAR card (ticker + price only).
(() => {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('.rv').forEach((el, i) => { el.style.transitionDelay = (i % 4) * 80 + 'ms'; io.observe(el); });
  const cp = document.getElementById('cioCopy');
  if (cp) setInterval(() => { cp.classList.add('ok'); cp.textContent = '✓ Copied'; setTimeout(() => { cp.classList.remove('ok'); cp.textContent = '⧉ Copy inputs'; }, 1600); }, 4200);
  const COL = { ES: '#ff4d4d', NQ: '#3fa9ff', YM: '#b36bff', GC: '#ffd60a', CL: '#ffffff' };
  const P = document.getElementById('cioRaP'), T = document.getElementById('cioRaT'), N = document.getElementById('cioRaN'), B = document.querySelector('#cioRa .hal-b');
  const ago = t => { const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; };
  const load = async () => {
    let r; try { r = await (await fetch('/api/alerts-public')).json(); } catch { return; }
    const a = r && r.alerts && r.alerts[0]; if (!a) { N.textContent = 'RADAR posts here the moment a setup forms. Ticker and price only. Members see the setup.'; return; }
    B.textContent = a.sym; B.style.setProperty('--sc', COL[a.sym] || '#39ff14');
    P.textContent = a.price; T.textContent = 'LATEST RADAR ALERT · ' + ago(a.at).toUpperCase();
  };
  load(); setInterval(load, 60000);
})();

// RADAR scope: on every sweep each dot lights up as a different ticker in a new spot, timed to the beam.
(() => {
  const sc = document.getElementById('cioScope'); if (!sc || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const T = [['ES', '#ff4d4d'], ['NQ', '#3fa9ff'], ['YM', '#c77dff'], ['GC', '#ffd60a'], ['CL', '#ffffff']], SPIN = 4000;
  const blips = [...sc.querySelectorAll('.blip')], sw = sc.querySelector('.sweep'); let k = 0, timers = [];
  sc.classList.add('js');
  const cycle = () => {
    blips.forEach((b, i) => {
      const ang = (i + .15 + Math.random() * .7) * 360 / blips.length, r = 18 + Math.random() * 24, rad = ang * Math.PI / 180;
      timers.push(setTimeout(() => {
        const [tk, c] = T[k++ % T.length];
        b.style.setProperty('--x', (50 + r * Math.sin(rad)).toFixed(1) + '%'); b.style.setProperty('--y', (50 - r * Math.cos(rad)).toFixed(1) + '%');
        b.style.setProperty('--bc', c); b.firstElementChild.textContent = tk;
        b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      }, ang / 360 * SPIN));
    });
  };
  let iv; const start = () => { sw.style.animation = 'none'; void sw.offsetWidth; sw.style.animation = ''; cycle(); iv = setInterval(cycle, SPIN); };
  const stop = () => { clearInterval(iv); timers.forEach(clearTimeout); timers = []; };
  start(); document.addEventListener('visibilitychange', () => { stop(); if (!document.hidden) start(); });
})();

// The climb: "YOU" walks the trail rank by rank; ranks unlock as it passes, then it starts over.
(() => {
  const box = document.getElementById('cioClimb'); if (!box) return;
  const N = [...box.querySelectorAll('.cl-n')], fill = document.getElementById('clFill'), me = document.getElementById('clMe');
  const lv = document.getElementById('clLv'), nm = document.getElementById('clNm'), xp = document.getElementById('clXp'), hud = box.querySelector('.cl-hud');
  const xy = N.map(n => n.getAttribute('transform').match(/-?[\d.]+/g).map(Number)), len = fill.getTotalLength();
  // path length at each node: nearest point search along the path
  const at = xy.map(([x, y]) => { let b = 0, bd = 1e9; for (let l = 0; l <= len; l += 2) { const p = fill.getPointAtLength(l), d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; b = l; } } return b; });
  fill.style.strokeDasharray = len;
  const set = i => {
    N.forEach((n, k) => { n.classList.toggle('on', k <= i); n.classList.toggle('cur', k === i); });
    fill.style.strokeDashoffset = len - at[i]; me.setAttribute('transform', ''); me.style.transform = `translate(${xy[i][0]}px,${xy[i][1]}px)`;
    const n = N[i], c = n.style.getPropertyValue('--rc'); hud.style.setProperty('--rc', c);
    me.style.opacity = i === N.length - 1 ? 0 : 1; lv.textContent = 'LVL ' + n.dataset.lv; nm.textContent = n.dataset.n; xp.style.width = (i / (N.length - 1) * 100) + '%';
  };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) { box.classList.add('static'); set(N.length - 1); N.forEach(n => n.classList.remove('cur')); return; }
  let i = 0, t; set(0);
  const step = () => { i = (i + 1) % N.length; set(i); t = setTimeout(step, i === N.length - 1 ? 3600 : i === 0 ? 1800 : 1400); };
  new IntersectionObserver(es => { clearTimeout(t); if (es[0].isIntersecting) t = setTimeout(step, 900); }, { threshold: .25 }).observe(box);
})();
// chapter nav: highlight the section on screen (v4)
(() => {
  const nav = document.querySelector('.cio-nav'); if (!nav || !('IntersectionObserver' in window)) return;
  const links = [...nav.querySelectorAll('a[href^="#"]')], map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; links.forEach(a => a.classList.remove('on')); const a = map.get(e.target.id); if (a) { a.classList.add('on'); a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }), { rootMargin: '-45% 0px -50% 0px' });
  map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
})();
// A DAY INSIDE: the line fills as you scroll, steps light up, today's live step says NOW, the quote types itself (J 10:57pm ET 15 Dec)
(() => {
  const tl = document.getElementById('cioTl'); if (!tl) return;
  const lis = [...tl.querySelectorAll('li')];
  const tick = () => { const r = tl.getBoundingClientRect(), mark = innerHeight * .62;
    tl.style.setProperty('--p', Math.max(0, Math.min(1, (mark - r.top) / r.height)).toFixed(3));
    lis.forEach(li => li.classList.toggle('lit', li.getBoundingClientRect().top + 14 < mark)); };
  let raf = 0; addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; tick(); }); }, { passive: true }); addEventListener('resize', tick); tick();
  // which step is happening right now, New York time
  const ny = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })), d = ny.getDay(), m = ny.getHours() * 60 + ny.getMinutes();
  let i = -1;
  if (d >= 1 && d <= 5) i = m < 510 ? 0 : m < 540 ? 1 : m < 570 ? 2 : m < 960 ? 3 : 4;
  else if (d === 0 && ny.getDate() <= 7) i = 5;
  if (i >= 0 && lis[i]) lis[i].classList.add('now');
  // quote: type it out the first time it comes into view
  const bq = document.getElementById('dqText'); if (!bq || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const io = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; io.disconnect();
    let tries = 0; const go = () => { const full = bq.textContent.trim(); if (!full) { if (tries++ < 25) setTimeout(go, 200); return; }
      const h = bq.offsetHeight; bq.style.minHeight = h + 'px'; bq.textContent = ''; bq.classList.add('typing'); let n = 0;
      const step = () => { n += 1; bq.textContent = full.slice(0, n); if (n < full.length) setTimeout(step, full[n - 1] === ' ' ? 45 : 28); else setTimeout(() => bq.classList.remove('typing'), 1400); }; step(); };
    go(); }, { threshold: .5 });
  io.observe(bq);
})();
// Tier toggle (J 11:08pm ET 15 Dec): Tier 2 shows everything; Tier 1 lists what you get, what's locked, and greys out the ALL-ACCESS parts
(() => {
  const box = document.getElementById('tierView'); if (!box) return;
  const locks = new Set();
  document.querySelectorAll('.tag.aa').forEach(t => {
    if (t.closest('#tierView, #tiers, .cio-final')) return;
    const el = t.closest('.cio-head') ? t.closest('section') : (t.closest('.cio-tx') ? t.closest('.cio-tx').parentElement : t.closest('li, .cio-card, .cio-crs')) || t.parentElement;
    if (el) locks.add(el); });
  document.querySelectorAll('.cio-crs').forEach(c => { const s = c.querySelector(':scope > span'); if (s && /ALL-ACCESS/.test(s.textContent)) locks.add(c); });
  const set = v => { box.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === v));
    box.querySelectorAll('[data-p]').forEach(p => { p.hidden = p.dataset.p !== v; });
    document.body.classList.toggle('t1v', v === '1'); locks.forEach(el => el.classList.toggle('aa-lock', v === '1'));
    const miss = document.getElementById('tierMiss'); if (miss) miss.hidden = v !== '1';
    document.querySelectorAll('.cio-nav a[href^="#"]').forEach(a => { const t = document.querySelector(a.getAttribute('href')); a.hidden = !!(t && t.classList.contains('aa-lock')); }); };
  box.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) set(b.dataset.t); });
  set('2');
})();
