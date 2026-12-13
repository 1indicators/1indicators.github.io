// Resources tab: a picker (pills on desktop, a dropdown on phones) for the Discord quickstart and each course.
import { COURSES } from '/assets/courses.js?v=1';
import { show as showQS } from '/assets/qs-themes.js?v=10';

const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ITEMS = [{ id: 'quickstart', icon: '🚀', name: 'Discord quickstart', tag: 'Get set up, step by step' }, ...COURSES];

export function mount(out, opts = {}) {
  const tier = opts.tier || 2;
  out.innerHTML = `<div class="rx skin-${opts.skin || 1} tier${tier}">
    <div class="rx-pick">
      <button type="button" class="rx-drop" aria-expanded="false"><span class="rx-drop-ic"></span><span class="rx-drop-tx"><small>Resources</small><b></b></span><span class="rx-chev">▾</span></button>
      <nav class="rx-menu">${ITEMS.map(it => `<button type="button" data-r="${it.id}"${it.color ? ` style="--cc:${it.color}"` : ''}><span class="rx-ic">${it.icon}</span><span><b>${esc(it.name)}</b><small>${esc(it.tag)}</small></span></button>`).join('')}</nav>
    </div>
    <div class="rx-view"></div></div>`;
  const root = out.querySelector('.rx'), view = root.querySelector('.rx-view'), pick = root.querySelector('.rx-pick'), drop = root.querySelector('.rx-drop');
  const setOpen = o => { pick.classList.toggle('open', o); drop.setAttribute('aria-expanded', o); };
  drop.onclick = () => setOpen(!pick.classList.contains('open'));
  document.addEventListener('click', e => { if (!pick.contains(e.target)) setOpen(false); });
  let qsData = null;
  const go = async (id, part, push = true) => {
    const it = ITEMS.find(x => x.id === id) || ITEMS[0];
    root.querySelectorAll('[data-r]').forEach(b => b.classList.toggle('on', b.dataset.r === it.id));
    drop.querySelector('.rx-drop-ic').textContent = it.icon; drop.querySelector('b').textContent = it.name;
    setOpen(false);
    if (push) history.replaceState(null, '', '#' + it.id + (part ? '/' + part : ''));
    view.classList.remove('in'); void view.offsetWidth; view.classList.add('in');
    if (it.id === 'quickstart') {
      view.innerHTML = '<div class="qs-wrap"><p class="note">Loading the quickstart…</p></div>';
      const el = view.firstChild;
      try {
        if (!qsData || qsData.want !== opts.qsTier) {
          const r = await fetch('/api/quickstart' + (opts.qsTier ? '?tier=' + opts.qsTier : ''));
          const d = await r.json(); if (!r.ok || d.error) throw new Error(d.detail || d.error);
          qsData = { want: opts.qsTier, d };
        }
        showQS(el, qsData.d, 'A', { noBanner: true, organized: true });
      } catch (e) { console.error(e); el.innerHTML = '<p class="note">The quickstart could not load right now. It is also pinned at the top of #get-started-here in the Discord.</p>'; }
    } else course(view, it, Math.max(1, Math.min(it.parts.length, +part || 1)), go);
  };
  root.querySelectorAll('[data-r]').forEach(b => b.onclick = () => go(b.dataset.r));
  const [h, p] = location.hash.slice(1).split('/');
  go(ITEMS.some(x => x.id === h) ? h : 'quickstart', p, false);
  return { go, setQsTier: t => { opts.qsTier = t; qsData = null; go('quickstart'); } };
}

// A course: header, the list of parts down the side (a dropdown on phones), one part open at a time.
function course(view, c, n, go) {
  const P = c.parts;
  view.innerHTML = `<div class="cx" style="--cc:${c.color}">
    <header class="cx-head"><span class="cx-ic">${c.icon}</span><div><p class="cx-kick">${P.length} ${P.length === 1 ? 'PART' : 'PARTS'}</p><h2>${esc(c.name)}</h2><p class="note">${esc(c.about)}</p></div></header>
    <div class="qa cx-grid">
      <aside class="qa-side cx-side"><div class="qa-prog"><button type="button" class="qa-drop" aria-expanded="false"><span class="qa-now"></span><span class="qa-chev">▾</span></button><span class="cx-count">${esc(c.name)} · ${P.length} parts</span></div>
        <div class="qa-list">${P.map(([t], i) => `<a class="qa-li${i + 1 < n ? ' past' : ''}${i + 1 === n ? ' cur' : ''}" href="#${c.id}/${i + 1}" data-p="${i + 1}"><span class="qa-dot"></span><em>${i + 1}</em>${esc(t)}</a>`).join('')}</div></aside>
      <article class="cx-part">
        <p class="cx-kick">PART ${n} OF ${P.length}</p><h3>${esc(P[n - 1][0])}</h3>
        <div class="cx-video"><div><span>▶</span><b>Video coming soon</b><small>This lesson's video will play right here.</small></div></div>
        <h4>In this part</h4><ul class="cx-pts">${P[n - 1][1].map(b => `<li>${esc(b)}</li>`).join('')}</ul>
        <nav class="cx-nav">${n > 1 ? `<button type="button" class="btn ghost" data-go="${n - 1}">← Part ${n - 1}</button>` : '<span></span>'}${n < P.length ? `<button type="button" class="btn" data-go="${n + 1}">Part ${n + 1}: ${esc(P[n][0])} →</button>` : ''}</nav>
      </article></div></div>`;
  const side = view.querySelector('.cx-side'), dropB = side.querySelector('.qa-drop');
  side.querySelector('.qa-now').textContent = `Part ${n}: ${P[n - 1][0]}`;
  const setOpen = o => { side.classList.toggle('open', o); dropB.setAttribute('aria-expanded', o); };
  dropB.onclick = () => setOpen(!side.classList.contains('open'));
  view.querySelectorAll('[data-p]').forEach(a => a.onclick = e => { e.preventDefault(); go(c.id, a.dataset.p); });
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { go(c.id, b.dataset.go); view.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
