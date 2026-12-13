// Home page: a pop-up (top right) when a RADAR alert fires. Shows ticker + price only; the setup is a blurred placeholder.
(() => {
  const KEY = 'oneind_pub_alert_last', COL = { ES: '#ff3b3b', MES: '#ff3b3b', NQ: '#4a9dff', MNQ: '#4a9dff', YM: '#b78cff', MYM: '#b78cff', GC: '#ffd400', MGC: '#ffd400', CL: '#ffffff', MCL: '#ffffff' };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const box = () => document.getElementById('hal') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'hal', className: 'hal' }));
  const show = x => {
    const sc = COL[String(x.sym).toUpperCase().replace(/[^A-Z].*$/, '')] || '#e8eaf0';
    const tm = new Date(x.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
    const el = document.createElement('div'); el.className = 'halc'; el.style.setProperty('--sc', sc);
    el.innerHTML = `<div class="hal-b">${esc(x.sym)}</div><small>ALERT HIT · ${tm} ET</small><div class="hal-px">${esc(x.price)}</div>
      <a class="hal-lock" href="/pricing/">🔒 <span class="hal-hid" aria-hidden="true">██▲ FBO swp</span><b>Unlock</b></a><button class="hal-x" aria-label="Close">✕</button><i class="hal-bar"></i>`;
    const bye = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); };
    el.querySelector('.hal-x').onclick = bye; box().prepend(el); setTimeout(bye, 15000);
    while (box().children.length > 2) box().lastElementChild.remove();
  };
  const poll = async () => {
    let r; try { r = await (await fetch('/api/alerts-public')).json(); } catch { return; }
    const list = (r.alerts || []).slice().sort((a, b) => a.at < b.at ? -1 : 1); if (!list.length) return;
    const last = localStorage.getItem(KEY), newest = list[list.length - 1].at, fresh = x => Date.now() - new Date(x.at) < 30 * 60000;
    // first visit: show the latest one if it is under 30 min old; after that, each new one
    (last ? list.filter(x => x.at > last && fresh(x)).slice(-2) : list.slice(-1).filter(fresh)).forEach(show);
    localStorage.setItem(KEY, newest);
  };
  if (new URLSearchParams(location.search).get('alerttest')) setTimeout(() => show({ at: new Date().toISOString(), sym: 'GC', price: '4,312.40' }), 1000);
  setTimeout(poll, 2500); setInterval(poll, 30000);
})();
