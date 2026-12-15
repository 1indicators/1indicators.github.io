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
      <a class="hal-lock" href="/pricing/">🔒 <span class="hal-hid" aria-hidden="true">██▲ FBO swp</span><b>Unlock</b></a><span class="hal-more">Members see the full setup.</span><button class="hal-x" aria-label="Close">✕</button><i class="hal-bar"></i>`;
    const bye = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); };
    el.querySelector('.hal-x').onclick = bye; box().prepend(el); setTimeout(bye, 15000);
    while (box().children.length > 2) box().lastElementChild.remove();
  };
  // slim "last alert" strip under the hero: ticker + price + how long ago, never the setup
  const tick = x => {
    const t = document.getElementById('rtick'); if (!t) return;
    const m = Math.max(0, Math.round((Date.now() - new Date(x.at)) / 60000));
    const ago = m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' hr ago' : Math.round(m / 1440) + ' d ago';
    t.querySelector('.rt-s').textContent = x.sym; t.querySelector('.rt-p').textContent = x.price; t.querySelector('.rt-t').textContent = ago; t.hidden = false;
  };
  const poll = async () => {
    let r; try { r = await (await fetch('/api/alerts-public')).json(); } catch { return; }
    const list = (r.alerts || []).slice().sort((a, b) => a.at < b.at ? -1 : 1); if (!list.length) return;
    tick(list[list.length - 1]);
    const last = localStorage.getItem(KEY), newest = list[list.length - 1].at, fresh = x => Date.now() - new Date(x.at) < 30 * 60000;
    // first visit: show the latest one if it is under 30 min old; after that, each new one
    (last ? list.filter(x => x.at > last && fresh(x)).slice(-2) : list.slice(-1).filter(fresh)).forEach(show);
    localStorage.setItem(KEY, newest);
  };
  if (new URLSearchParams(location.search).get('alerttest')) { setTimeout(() => show({ at: new Date().toISOString(), sym: 'GC', price: '4,312.40' }), 1000); tick({ at: new Date(Date.now() - 180000).toISOString(), sym: 'GC', price: '4,312.40' }); }
  setTimeout(poll, 2500); setInterval(poll, 30000);
})();
