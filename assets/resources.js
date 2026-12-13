// Resources tab: a picker (pills on desktop, a dropdown on phones) for the Discord quickstart and each course.
import { COURSES } from '/assets/courses.js?v=3';
import { parse as parseQS } from '/assets/qs-themes.js?v=10';

const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mount(out, opts = {}) {
  const tier = opts.qsTier || opts.tier || 2;
  // Tier 1 sees its own quickstart plus a locked ALL-ACCESS one; Tier 2 sees only the ALL-ACCESS quickstart.
  const ITEMS = [{ id: 'quickstart', icon: '🚀', name: 'Discord quickstart', tag: tier >= 2 ? 'Get set up, step by step' : 'INDICATORS: get set up, step by step' },
    ...(tier >= 2 ? [] : [{ id: 'quickstart2', icon: '🔒', name: 'ALL-ACCESS quickstart', tag: 'Unlocks with ALL-ACCESS', locked: true }]), ...COURSES];
  const ns = +new URLSearchParams(location.search).get('notes') || 0; // note-style preview (?notes=1..5)
  out.innerHTML = `<div class="rx skin-${opts.skin || 1} tier${tier}${ns ? ' nst-' + ns : ''}">
    <div class="rx-pick">
      <button type="button" class="rx-drop" aria-expanded="false"><span class="rx-drop-ic"></span><span class="rx-drop-tx"><small>Resources</small><b></b></span><span class="rx-chev">▾</span></button>
      <nav class="rx-menu">${ITEMS.map(it => `<button type="button" data-r="${it.id}"${it.locked ? ' class="lk"' : ''}${it.color ? ` style="--cc:${it.color}"` : ''}><span class="rx-ic">${it.icon}</span><span><b>${esc(it.name)}</b><small>${esc(it.tag)}</small></span></button>`).join('')}</nav>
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
    if (it.locked) locked(view);
    else if (it.id === 'quickstart') {
      view.innerHTML = '<div class="qs-wrap"><p class="note">Loading the quickstart…</p></div>';
      const el = view.firstChild;
      try {
        if (!qsData || qsData.want !== opts.qsTier) {
          const r = await fetch('/api/quickstart' + (opts.qsTier ? '?tier=' + opts.qsTier : ''));
          const d = await r.json(); if (!r.ok || d.error) throw new Error(d.detail || d.error);
          qsData = { want: opts.qsTier, d };
        }
        quick(view, parseQS(qsData.d), tier, +part || 1, go);
      } catch (e) { console.error(e); el.innerHTML = '<p class="note">The quickstart could not load right now. It is also pinned at the top of #get-started-here in the Discord.</p>'; }
    } else if (it.layout === 'grid' && !part) grid(view, it, go);
    else course(view, it, Math.max(1, Math.min(it.parts.length, +part || 1)), go);
  };
  root.querySelectorAll('[data-r]').forEach(b => b.onclick = () => go(b.dataset.r));
  const [h, p] = location.hash.slice(1).split('/');
  go(ITEMS.some(x => x.id === h) ? h : 'quickstart', p, false);
  return { go, setQsTier: t => mount(out, { ...opts, qsTier: t }) };
}

// A course: header, the list of parts down the side (a dropdown on phones), one part open at a time.
function course(view, c, n, go) {
  const P = c.parts.filter(p => p[2] !== 'soon'), G = c.layout === 'grid';
  view.innerHTML = `<div class="cx" style="--cc:${c.color}">
    <header class="cx-head"><span class="cx-ic">${c.icon}</span><div><p class="cx-kick">${P.length} ${G ? (P.length === 1 ? 'LESSON' : 'LESSONS') : P.length === 1 ? 'PART' : 'PARTS'}</p><h2>${esc(c.name)}</h2><p class="note">${esc(c.about)}</p></div></header>
    <div class="qa cx-grid">
      <aside class="qa-side cx-side"><div class="qa-prog"><button type="button" class="qa-drop" aria-expanded="false"><span class="qa-now"></span><span class="qa-chev">▾</span></button><span class="cx-count">${esc(c.name)} · ${P.length} ${G ? 'lessons' : 'parts'}</span></div>
        <div class="qa-list">${P.map(([t], i) => `<a class="qa-li${i + 1 < n ? ' past' : ''}${i + 1 === n ? ' cur' : ''}" href="#${c.id}/${i + 1}" data-p="${i + 1}"><span class="qa-dot"></span>${G ? '' : `<em>${i + 1}</em>`}${esc(t)}</a>`).join('')}</div></aside>
      <article class="cx-part">
        ${G ? `<a class="cx-back" href="#${c.id}" data-back>← All lessons</a>` : ''}<p class="cx-kick">${G ? 'LESSON' : `PART ${n} OF ${P.length}`}</p><h3>${esc(P[n - 1][0])}</h3>
        <div class="cx-video"><div><span>▶</span><b>Video coming soon</b><small>This lesson's video will play right here.</small></div></div>
        <div class="cx-notes"><div class="cx-nh"><h4>${G ? 'Lesson notes' : 'In this part'}</h4><span>${P[n - 1][1].length} key ${P[n - 1][1].length === 1 ? 'point' : 'points'}</span></div>
          <ol class="cx-pts">${P[n - 1][1].map((b, i) => `<li${i === 0 ? ' class="cx-key"' : ''} style="--d:${i * 60}ms"><span class="cx-num">${String(i + 1).padStart(2, '0')}</span><p>${esc(b)}</p></li>`).join('')}</ol></div>
        <nav class="cx-nav">${G ? `<button type="button" class="btn ghost" data-back>← All lessons</button>` : n > 1 ? `<button type="button" class="btn ghost" data-go="${n - 1}">← Part ${n - 1}</button>` : '<span></span>'}${n < P.length ? `<button type="button" class="btn" data-go="${n + 1}">Part ${n + 1}: ${esc(P[n][0])} →</button>` : ''}</nav>
      </article></div></div>`;
  const side = view.querySelector('.cx-side'), dropB = side.querySelector('.qa-drop');
  side.querySelector('.qa-now').textContent = G ? P[n - 1][0] : `Part ${n}: ${P[n - 1][0]}`;
  view.querySelectorAll('[data-back]').forEach(b => b.onclick = e => { e.preventDefault(); history.replaceState(null, '', '#' + c.id); grid(view, c, go); });
  const setOpen = o => { side.classList.toggle('open', o); dropB.setAttribute('aria-expanded', o); };
  dropB.onclick = () => setOpen(!side.classList.contains('open'));
  view.querySelectorAll('[data-p]').forEach(a => a.onclick = e => { e.preventDefault(); go(c.id, a.dataset.p); });
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { go(c.id, b.dataset.go); view.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}

// A course whose lessons stand alone (not in order): a grid of lesson cards; a card opens that lesson.
function grid(view, c, go) {
  const P = c.parts, n = P.filter(p => p[2] !== 'soon').length;
  view.innerHTML = `<div class="cx" style="--cc:${c.color}">
    <header class="cx-head"><span class="cx-ic">${c.icon}</span><div><p class="cx-kick">${n} ${n === 1 ? 'LESSON' : 'LESSONS'} · WATCH IN ANY ORDER</p><h2>${esc(c.name)}</h2><p class="note">${esc(c.about)}</p></div></header>
    <div class="cx-cards">${P.map(([t, pts, f], i) => f === 'soon'
      ? `<div class="cx-card soon"><div class="cx-thumb"><span>＋</span></div><div class="cx-cb"><p class="cx-kick">COMING SOON</p><h3>${esc(t)}</h3><p class="note">${esc(pts[0])}</p></div></div>`
      : `<a class="cx-card" href="#${c.id}/${i + 1}" data-p="${i + 1}"><div class="cx-thumb"><span>▶</span><small>Video coming soon</small></div><div class="cx-cb"><p class="cx-kick">LESSON</p><h3>${esc(t)}</h3><p class="cx-teaser">${esc(pts[0])}</p><div class="cx-meta"><span>${pts.length} key ${pts.length === 1 ? 'point' : 'points'}</span><b class="cx-open">Open lesson →</b></div></div></a>`).join('')}</div></div>`;
  view.querySelectorAll('[data-p]').forEach(a => a.onclick = e => { e.preventDefault(); go(c.id, a.dataset.p); view.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}

// Tier 1 members: the ALL-ACCESS quickstart, locked, with what it unlocks and an upgrade button.
function locked(view) {
  const U = [['📰', 'Daily market digest + levels', 'The nightly plan, key levels and one-tap level inputs'], ['🎧', 'Market Maker audio', 'The daily market overview to listen to'], ['🗞️', 'Live newsfeed + econ calendar', 'Headlines and events as they hit'], ['📺', 'Livestreams', 'The Morning Breakdown, every weekday'], ['💎', 'Trade channels + recaps', 'Live trades, member trades and recaps'], ['💬', 'ALL-ACCESS chat + challenges', 'Trade with the rest of the room']];
  view.innerHTML = `<div class="lk-wrap"><div class="lk-ghost" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<div><i></i><b></b><span></span><span></span></div>`).join('')}</div>
    <div class="lk-card"><div class="lk-ic">🔒</div><p class="cx-kick">ALL-ACCESS ONLY</p><h2>ALL-ACCESS quickstart</h2>
      <p class="note">This is the setup guide for everything ALL-ACCESS adds. Upgrade and it opens right here, step by step.</p>
      <div class="lk-list">${U.map(([i, t, d]) => `<div><span>${i}</span><p><b>${t}</b><small>${d}</small></p></div>`).join('')}</div>
      <a class="btn lk-btn" href="/pricing/">Upgrade to ALL-ACCESS →</a></div></div>`;
}

// The Discord quickstart in the same layout as the courses: header, sections down the side, one section open, its steps as numbered cards.
const vid = v => `<div class="qvid"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${v}" title="Video" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
function quick(view, q, tier, n, go) {
  const C = q.chapters, cc = tier >= 2 ? '#39ff14' : '#ffc400';
  n = Math.max(1, Math.min(C.length, n));
  const ch = C[n - 1], steps = ch.steps;
  view.innerHTML = `<div class="cx qt qx" style="--cc:${cc}">
    <header class="cx-head"><span class="cx-ic">🚀</span><div><p class="cx-kick">${tier >= 2 ? 'ALL-ACCESS' : 'INDICATORS'} · ${C.length} SECTIONS</p><h2>Discord quickstart</h2><p class="note">Everything to get set up in the Discord, in order. It is the same guide that is pinned in #get-started-here, kept in sync.</p></div></header>
    <div class="qa cx-grid">
      <aside class="qa-side cx-side"><div class="qa-prog"><button type="button" class="qa-drop" aria-expanded="false"><span class="qa-now"></span><span class="qa-chev">▾</span></button><span class="cx-count">Quickstart · ${C.length} sections</span></div>
        <div class="qa-list">${C.map((c, i) => `<a class="qa-li${i + 1 < n ? ' past' : ''}${i + 1 === n ? ' cur' : ''}" href="#quickstart/${i + 1}" data-p="${i + 1}"><span class="qa-dot"></span><em>${i + 1}</em>${esc(c.text)}</a>`).join('')}</div></aside>
      <article class="cx-part">
        <p class="cx-kick">SECTION ${n} OF ${C.length}</p><h3>${ch.title}</h3>
        ${ch.intro ? `<div class="qx-intro">${ch.intro}</div>` : ''}
        ${steps.length ? `<div class="cx-notes"><div class="cx-nh"><h4>Steps</h4><span>${steps.length} ${steps.length === 1 ? 'step' : 'steps'}</span></div>
        <ol class="qx-steps">${steps.map((s, i) => `<li style="--d:${i * 60}ms"><span class="cx-num">${String(i + 1).padStart(2, '0')}</span><div class="qx-b"><h5>${s.title}</h5>${s.body}${s.videos.map(vid).join('')}${s.media}</div></li>`).join('')}</ol></div>` : ''}
        <nav class="cx-nav">${n > 1 ? `<button type="button" class="btn ghost" data-go="${n - 1}">← ${esc(C[n - 2].text)}</button>` : '<span></span>'}${n < C.length ? `<button type="button" class="btn" data-go="${n + 1}">Next: ${esc(C[n].text)} →</button>` : ''}</nav>
      </article></div></div>`;
  const side = view.querySelector('.cx-side'), dropB = side.querySelector('.qa-drop');
  side.querySelector('.qa-now').textContent = `${n}. ${ch.text}`;
  dropB.onclick = () => { const o = !side.classList.contains('open'); side.classList.toggle('open', o); dropB.setAttribute('aria-expanded', o); };
  view.querySelectorAll('[data-p]').forEach(a => a.onclick = e => { e.preventDefault(); go('quickstart', a.dataset.p); });
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { go('quickstart', b.dataset.go); view.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
