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
