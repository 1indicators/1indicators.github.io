import { lockPage } from './lockpg.js?v=1';
import * as AP from '/assets/acct-prefs.js?v=2';
// Finished parts (J 11:23am ET 15 Dec): pressing Next ticks that part's circle in the side list. Saved on the account, per course.
const doneKey = id => 'oneind_tour_crs_' + String(id).toLowerCase().replace(/[^a-z0-9_-]/g, '');
const doneGet = id => { try { const a = JSON.parse(AP.get(doneKey(id)) || '[]'); return new Set(Array.isArray(a) ? a.map(Number) : []); } catch { return new Set(); } };
const doneAdd = (id, n) => { const s = doneGet(id); n = +n; if (!n || s.has(n)) return; s.add(n); AP.set(doneKey(id), JSON.stringify([...s].sort((a, b) => a - b))); };
const donePaint = (view, id) => { const s = doneGet(id); view.querySelectorAll('.qa-li[data-p]').forEach(a => a.classList.toggle('done', s.has(+a.dataset.p))); };
// Resources tab: cards for the Discord quickstart and each course (J 15 Dec); the old picker is kept hidden for its state.
import { COURSES } from '/assets/courses.js?v=6';
import { parse as parseQS } from '/assets/qs-themes.js?v=10';

// Neon line icons for the courses (J's pick 13 Dec: candles, level bounce, toolbox, brain), drawn in each course color.
const NI = {
  futures101: '<path d="M5 4v16"/><rect x="3" y="8" width="4" height="7" rx=".6"/><path d="M12 2v20"/><rect x="10" y="5" width="4" height="12" rx=".6"/><path d="M19 7v12"/><rect x="17" y="10" width="4" height="6" rx=".6"/>',
  '1strat': '<path d="M2 16h20" stroke-dasharray="2 2.5"/><path d="M2 5l4 6 3-2 4 7 3-4 3 2 3-6"/><circle class="f" cx="13" cy="16" r="1.4"/>',
  toolkit: '<rect x="2" y="8" width="20" height="12" rx="2"/><path d="M8 8V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V8M2 13h20M10 12v2h4v-2"/>',
  psych: '<path d="M12 4.5a3 3 0 0 0-5.5-.8A3 3 0 0 0 4 8a3 3 0 0 0 .5 5 3 3 0 0 0 2 4.5 3 3 0 0 0 5.5.5z"/><path d="M12 4.5a3 3 0 0 1 5.5-.8A3 3 0 0 1 20 8a3 3 0 0 1-.5 5 3 3 0 0 1-2 4.5 3 3 0 0 1-5.5.5z"/><path d="M12 1.5v21"/><rect class="f" x="10.6" y="9" width="2.8" height="6" rx=".5"/>',
};
const QIC = '<svg class="nic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c3.5 2.5 5 6 5 10l-2 4H9l-2-4c0-4 1.5-7.5 5-10z"/><circle cx="12" cy="9.5" r="1.8"/><path d="M7 12l-3 3v3l3-2M17 12l3 3v3l-3-2M10 19l2 3 2-3"/></svg>';
const LIC = '<svg class="nic" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/><circle class="f" cx="12" cy="16" r="1.5"/></svg>';
const CRS = COURSES.map(c => NI[c.id] ? { ...c, icon: `<svg class="nic" viewBox="0 0 24 24" aria-hidden="true">${NI[c.id]}</svg>` } : c);
// website tutorial card picture (J 2:14am ET 15 Dec): a page with a spotlight and a cursor clicking through it
const TIC = '<svg viewBox="0 0 24 24" class="tic"><rect x="2" y="3.5" width="15" height="11" rx="1.6"/><rect x="4.5" y="6" width="6" height="3.4" rx=".8" class="f tic-s"/><path d="M4.5 12h9"/><path d="M14 13l7 2.8-3 1 2.4 3.6-1.4 1-2.4-3.6-2 2z" class="f tic-c"/></svg>';
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mount(out, opts = {}) {
  const tier = opts.qsTier || opts.tier || 2;
  // Trading Psychology is ALL-ACCESS (J 2:36am ET 15 Dec): Tier 1 sees it locked, blurred, titles only
  const lock2 = opts.qsTier ? opts.qsTier < 2 : opts.full === false;
  // Tier 1 sees its own quickstart plus a locked ALL-ACCESS one; Tier 2 sees only the ALL-ACCESS quickstart.
  const ITEMS = [{ id: 'quickstart', icon: QIC, color: '#ff8a1f', name: 'Discord quickstart', tag: tier >= 2 ? 'Get set up, step by step' : 'INDICATORS: get set up, step by step' },
    { id: 'tutorial', icon: TIC, color: '#ffd400', name: 'Website tutorial', tag: 'A click-through tour of everything on the site', tour: true },
    ...(tier >= 2 ? [] : [{ id: 'quickstart2', icon: LIC, name: 'ALL-ACCESS quickstart', tag: 'Unlocks with ALL-ACCESS', locked: true }]), ...CRS.map(c => c.id === 'psych' && lock2 ? { ...c, lk2: true } : c)];
  const ns = +new URLSearchParams(location.search).get('notes') || 19; // lesson-note style: 19 icon tiles (J's pick 13 Dec); ?notes=N previews others
  out.innerHTML = `<div class="rx skin-${opts.skin || 1} tier${tier}${ns ? ' nst-' + ns : ''}">
    <div class="rx-pick">
      <button type="button" class="rx-drop" aria-expanded="false"><span class="rx-drop-ic"></span><span class="rx-drop-tx"><small>Resources</small><b></b></span><span class="rx-chev">▾</span></button>
      <nav class="rx-menu">${ITEMS.map(it => `<button type="button" data-r="${it.id}"${it.locked ? ' class="lk"' : ''}${it.color ? ` style="--cc:${it.color}"` : ''}><span class="rx-ic">${it.icon}</span><span><b>${esc(it.name)}</b><small>${esc(it.tag)}</small></span></button>`).join('')}</nav>
    </div>
    <div class="rx-top" hidden><button type="button" class="rx-back">← All resources</button></div>
    <div class="rx-view"></div></div>`;
  const root = out.querySelector('.rx'), view = root.querySelector('.rx-view'), pick = root.querySelector('.rx-pick'), drop = root.querySelector('.rx-drop');
  const setOpen = o => { pick.classList.toggle('open', o); drop.setAttribute('aria-expanded', o); };
  drop.onclick = () => setOpen(!pick.classList.contains('open'));
  document.addEventListener('click', e => { if (!pick.contains(e.target)) setOpen(false); });
  let qsData = null;
  // Resources start as CARDS, like the Members zone welcome page (J 7:00pm ET 15 Dec); a card opens that guide or course, "← All resources" comes back.
  const top = root.querySelector('.rx-top');
  const home = (push = true) => { top.hidden = true; root.classList.add('home'); if (push) history.replaceState(null, '', location.pathname + location.search);
    view.classList.remove('in'); void view.offsetWidth; view.classList.add('in');
    // courses with a cover (J 2:00am ET 15 Dec: his 4 covers, all the same size, each card glowing in its own colour) sit in their own row under the quickstart cards
    const cv = it => { const vids = it.videos ? Object.keys(it.videos).length : 0, n = it.parts ? it.parts.filter(p => p[2] !== 'soon').length : 0, G = it.layout === 'grid';
      return `<a class="rxc-cv${it.lk2 ? ' lk2' : ''}" href="#${it.id}" data-card="${it.id}" style="--c:${it.color}">${it.series ? `<i class="rxc-flag">${it.series}</i>` : ''}<span class="rxc-img"><img src="${it.cover}" alt="${esc(it.name)}" loading="lazy"></span><span class="rxc-cb"><b class="rxc-t">${esc(it.name)}</b><span class="rxc-d">${esc(it.tag)}</span><span class="rxc-f"><small>${n} ${G ? (n === 1 ? 'lesson' : 'lessons') : n === 1 ? 'part' : 'parts'}${vids ? ` · ${vids} ${vids === 1 ? 'video' : 'videos'}` : ''}</small><em>${it.lk2 ? 'ALL-ACCESS · Look inside ›' : 'Open ›'}</em></span></span></a>`; };
    view.innerHTML = `<div class="rxc-head"><h2>Resources</h2><p class="note">Pick where to start. Each card opens its own page with the videos and key points.</p></div><div class="rxc rxc-setup">${ITEMS.filter(it => !it.cover).map(it => {
      const vids = it.videos ? Object.keys(it.videos).length : 0, n = it.parts ? it.parts.filter(p => p[2] !== 'soon').length : 0, G = it.layout === 'grid';
      const meta = it.tour ? `${window.__tour ? window.__tour.steps : 29} stops · about 2 minutes` : it.id === 'quickstart' ? 'Step by step setup' : it.locked ? 'ALL-ACCESS only' : `${n} ${G ? (n === 1 ? 'lesson' : 'lessons') : n === 1 ? 'part' : 'parts'}${vids ? ` · ${vids} ${vids === 1 ? 'video' : 'videos'}` : ''}`;
      const flag = it.tour ? 'NEW HERE?' : it.id === 'quickstart' ? 'START HERE' : it.id === 'psych' ? 'NEW MONTHLY' : '';
      return `<a class="rxc-card${it.locked ? ' lk' : ''}" href="${it.locked ? '/pricing/' : it.tour ? '/members/welcome/?tour=1' : '#' + it.id}" data-card="${it.id}" style="--c:${it.locked ? '#ffd400' : it.color || '#39ff14'};--cc:${it.locked ? '#ffd400' : it.color || '#39ff14'}">${flag ? `<i class="rxc-flag">${flag}</i>` : ''}<b class="rxc-t">${esc(it.name)}</b><span class="rxc-art"><span class="rxc-ic">${it.icon}</span></span><span class="rxc-d">${esc(it.tag)}</span><span class="rxc-f"><small>${meta}</small><em>${it.locked ? 'Upgrade ›' : it.tour ? 'Start ›' : 'Open ›'}</em></span></a>`; }).join('')}</div><h3 class="rxc-sub">Courses</h3><div class="rxc-cvs">${ITEMS.filter(it => it.cover).map(cv).join('')}</div>`;
    view.querySelectorAll('[data-card]').forEach(a => a.onclick = e => { const it = ITEMS.find(x => x.id === a.dataset.card); if (it && it.locked) return; if (it && it.tour) { e.preventDefault(); if (window.__tour) window.__tour.start(0); else location.href = '/members/welcome/?tour=1'; return; } e.preventDefault(); go(a.dataset.card); scrollTo(0, 0); }); };
  top.querySelector('.rx-back').onclick = () => { home(); scrollTo(0, 0); };
  const go = async (id, part, push = true) => {
    const it = ITEMS.find(x => x.id === id) || ITEMS[0]; top.hidden = false; root.classList.remove('home');
    root.querySelectorAll('[data-r]').forEach(b => b.classList.toggle('on', b.dataset.r === it.id));
    drop.querySelector('.rx-drop-ic').innerHTML = it.icon; drop.style.setProperty('--cc', it.color || '#39ff14'); drop.querySelector('b').textContent = it.name;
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
    } else if (it.lk2) { grid(view, it, go); lockPage(view.querySelector('.cx'), { title: it.name, text: 'A new trading psychology lesson the first Sunday of every month, with the video and the key points. Part of ALL-ACCESS.' }); }
    else if (it.layout === 'grid' && !part) grid(view, it, go);
    else course(view, it, Math.max(1, Math.min(it.parts.length, +part || 1)), go);
  };
  root.querySelectorAll('[data-r]').forEach(b => b.onclick = () => go(b.dataset.r));
  const [h, p] = location.hash.slice(1).split('/');
  if (ITEMS.some(x => x.id === h && !x.tour)) go(h, p, false); else home(false);
  return { go, setQsTier: t => mount(out, { ...opts, qsTier: t }) };
}

// A course: header, the list of parts down the side (a dropdown on phones), one part open at a time.
function course(view, c, n, go) {
  const P = c.parts.filter(p => p[2] !== 'soon'), G = c.layout === 'grid';
  view.innerHTML = `<div class="cx${G ? ' solo' : ''}" style="--cc:${c.color}">
    <header class="cx-head"><span class="cx-ic">${c.icon}</span><div><p class="cx-kick">${c.series ? c.series + ' · ' : ''}${P.length} ${G ? (P.length === 1 ? 'LESSON' : 'LESSONS') : P.length === 1 ? 'PART' : 'PARTS'}</p><h2>${esc(c.name)}</h2><p class="note">${esc(c.about)}</p></div>${c.cover ? `<img class="cx-cov" src="${c.cover}" alt="">` : ''}</header>
    <div class="qa cx-grid">
      <aside class="qa-side cx-side"><div class="qa-prog"><button type="button" class="qa-drop" aria-expanded="false"><span class="qa-now"></span><span class="qa-chev">▾</span></button><span class="cx-count">${esc(c.name)} · ${P.length} ${G ? 'lessons' : 'parts'}</span></div>
        <div class="qa-list">${P.map(([t], i) => `<a class="qa-li${i + 1 < n ? ' past' : ''}${i + 1 === n ? ' cur' : ''}" href="#${c.id}/${i + 1}" data-p="${i + 1}"><span class="qa-dot"></span>${G ? '' : `<em>${i + 1}</em>`}${esc(t)}</a>`).join('')}</div></aside>
      <article class="cx-part">
        ${G ? `<a class="cx-back" href="#${c.id}" data-back>← All lessons</a>` : ''}<p class="cx-kick">${G ? esc(c.name.toUpperCase()) : `PART ${n} OF ${P.length}`}</p><h3>${esc(P[n - 1][0])}</h3>
        ${c.videos && c.videos[n] ? `<div class="cx-video has"><iframe src="https://www.youtube-nocookie.com/embed/${c.videos[n]}?rel=0&modestbranding=1" title="${esc(P[n - 1][0])}" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>` : `<div class="cx-video"><div><span>▶</span><b>Video coming soon</b><small>This lesson's video will play right here.</small></div></div>`}
        <div class="cx-notes"><div class="cx-nh"><h4>${G ? 'Lesson notes' : 'In this part'}</h4><span>${P[n - 1][1].length} key ${P[n - 1][1].length === 1 ? 'point' : 'points'}</span></div>
          <ol class="cx-pts">${P[n - 1][1].map((b, i) => `<li${i === 0 ? ' class="cx-key"' : ''} style="--d:${i * 60}ms"><span class="cx-num" data-ic="${icon(b, i)}">${String(i + 1).padStart(2, '0')}</span><p>${esc(b)}</p></li>`).join('')}</ol></div>
        <nav class="cx-nav">${G ? `<button type="button" class="btn ghost" data-back>← All lessons</button>` : n > 1 ? `<button type="button" class="btn ghost" data-go="${n - 1}">← Part ${n - 1}</button>` : '<span></span>'}${n < P.length ? `<button type="button" class="btn" data-go="${n + 1}">Part ${n + 1}: ${esc(P[n][0])} →</button>` : G ? '' : `<button type="button" class="btn" data-fin>${doneGet(c.id).has(n) ? '✓ Course finished' : 'Finish the course ✓'}</button>`}</nav>
      </article></div></div>`;
  const side = view.querySelector('.cx-side'), dropB = side.querySelector('.qa-drop');
  side.querySelector('.qa-now').textContent = G ? P[n - 1][0] : `Part ${n}: ${P[n - 1][0]}`;
  view.querySelectorAll('[data-back]').forEach(b => b.onclick = e => { e.preventDefault(); history.replaceState(null, '', '#' + c.id); grid(view, c, go); });
  const setOpen = o => { side.classList.toggle('open', o); dropB.setAttribute('aria-expanded', o); };
  dropB.onclick = () => setOpen(!side.classList.contains('open'));
  view.querySelectorAll('[data-p]').forEach(a => a.onclick = e => { e.preventDefault(); go(c.id, a.dataset.p); });
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (+b.dataset.go > n) doneAdd(c.id, n); go(c.id, b.dataset.go); view.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  { const f = view.querySelector('[data-fin]'); if (f) f.onclick = () => { doneAdd(c.id, n); donePaint(view, c.id); f.textContent = '✓ Course finished'; }; }
  donePaint(view, c.id); AP.pull().then(() => donePaint(view, c.id));
}

// A course whose lessons stand alone (not in order): a grid of lesson cards; a card opens that lesson.
function grid(view, c, go) {
  const P = c.parts, n = P.filter(p => p[2] !== 'soon').length;
  view.innerHTML = `<div class="cx" style="--cc:${c.color}">
    <header class="cx-head"><span class="cx-ic">${c.icon}</span><div><p class="cx-kick">${c.series ? c.series + ' · ' : ''}${n} ${n === 1 ? 'LESSON' : 'LESSONS'} · WATCH IN ANY ORDER</p><h2>${esc(c.name)}</h2><p class="note">${esc(c.about)}</p></div>${c.cover ? `<img class="cx-cov" src="${c.cover}" alt="">` : ''}</header>
    <div class="cx-cards">${P.map(([t, pts, f], i) => f === 'soon'
      ? `<div class="cx-card soon"><div class="cx-thumb"><span>＋</span></div><div class="cx-cb"><p class="cx-kick">COMING SOON</p><h3>${esc(t)}</h3><p class="note">${esc(pts[0])}</p></div></div>`
      : `<a class="cx-card" href="#${c.id}/${i + 1}" data-p="${i + 1}">${c.videos && c.videos[i + 1] ? `<div class="cx-thumb has" style="background-image:linear-gradient(#0003,#0008),url(https://i.ytimg.com/vi/${c.videos[i + 1]}/hqdefault.jpg)"><span>▶</span><small>Watch the lesson</small></div>` : `<div class="cx-thumb"><span>▶</span><small>Video coming soon</small></div>`}<div class="cx-cb"><p class="cx-kick">LESSON</p><h3>${esc(t)}</h3><p class="cx-teaser">${esc(pts[0])}</p><div class="cx-meta"><span>${pts.length} key ${pts.length === 1 ? 'point' : 'points'}</span><b class="cx-open">Open lesson →</b></div></div></a>`).join('')}</div></div>`;
  view.querySelectorAll('[data-p]').forEach(a => a.onclick = e => { e.preventDefault(); go(c.id, a.dataset.p); view.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}

// Tier 1 members: the ALL-ACCESS quickstart, locked, with what it unlocks and an upgrade button.
function locked(view) {
  const U = [['📰', 'Daily market digest + levels', 'The nightly plan, key levels and one-tap level inputs'], ['🎧', 'Market Maker audio', 'The daily market overview to listen to'], ['🗞️', 'Live newsfeed + econ calendar', 'Headlines and events as they hit'], ['📺', 'Livestreams', 'The Morning Breakdown, every weekday'], ['💎', 'Trade channels + recaps', 'Live trades, member trades and recaps'], ['💬', 'ALL-ACCESS chat + challenges', 'Trade with the rest of the room']];
  view.innerHTML = `<div class="lk-wrap"><div class="lk-ghost" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<div><i></i><b></b><span></span><span></span></div>`).join('')}</div>
    <div class="lk-card"><div class="lk-ic">${LIC}</div><p class="cx-kick">ALL-ACCESS ONLY</p><h2>ALL-ACCESS quickstart</h2>
      <p class="note">This is the setup guide for everything ALL-ACCESS adds. Upgrade and it opens right here, step by step.</p>
      <div class="lk-list">${U.map(([i, t, d]) => `<div><span>${i}</span><p><b>${t}</b><small>${d}</small></p></div>`).join('')}</div>
      <a class="btn lk-btn" href="/pricing/">Upgrade to ALL-ACCESS →</a></div></div>`;
}

// The Discord quickstart in the same layout as the courses: header, sections down the side, one section open, its steps as numbered cards.
const vid = v => `<div class="qvid"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${v}" title="Video" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
function quick(view, q, tier, n, go) {
  const C = q.chapters, cc = '#ff8a1f';  // quickstart theme is orange for every tier (J 4:03am ET 13 Dec)
  n = Math.max(1, Math.min(C.length, n));
  const ch = C[n - 1], steps = ch.steps;
  view.innerHTML = `<div class="cx qt qx" style="--cc:${cc}">
    <header class="cx-head"><span class="cx-ic">${QIC}</span><div><p class="cx-kick">${tier >= 2 ? 'ALL-ACCESS' : 'INDICATORS'} · ${C.length} SECTIONS</p><h2>Discord quickstart</h2><p class="note">Everything to get set up in the Discord, in order. It is the same guide that is pinned in #get-started-here, kept in sync.</p></div></header>
    <div class="qa cx-grid">
      <aside class="qa-side cx-side"><div class="qa-prog"><button type="button" class="qa-drop" aria-expanded="false"><span class="qa-now"></span><span class="qa-chev">▾</span></button><span class="cx-count">Quickstart · ${C.length} sections</span></div>
        <div class="qa-list">${C.map((c, i) => `<a class="qa-li${i + 1 < n ? ' past' : ''}${i + 1 === n ? ' cur' : ''}" href="#quickstart/${i + 1}" data-p="${i + 1}"><span class="qa-dot"></span><em>${i + 1}</em>${esc(c.text)}</a>`).join('')}</div></aside>
      <article class="cx-part">
        <p class="cx-kick">SECTION ${n} OF ${C.length}</p><h3>${ch.title}</h3>
        ${ch.intro ? `<div class="qx-intro">${ch.intro}</div>` : ''}
        ${steps.length ? `<div class="cx-notes"><div class="cx-nh"><h4>Steps</h4><span>${steps.length} ${steps.length === 1 ? 'step' : 'steps'}</span></div>
        <ol class="qx-steps">${steps.map((s, i) => `<li style="--d:${i * 60}ms"><span class="cx-num">${String(i + 1).padStart(2, '0')}</span><div class="qx-b"><h5>${s.title}</h5>${s.body}${s.videos.map(vid).join('')}${s.media}</div></li>`).join('')}</ol></div>` : ''}
        <nav class="cx-nav">${n > 1 ? `<button type="button" class="btn ghost" data-go="${n - 1}">← ${esc(C[n - 2].text)}</button>` : '<span></span>'}${n < C.length ? `<button type="button" class="btn" data-go="${n + 1}">Next: ${esc(C[n].text)} →</button>` : `<button type="button" class="btn" data-fin>${doneGet('quickstart' + tier).has(n) ? '✓ All done' : 'Finish ✓'}</button>`}</nav>
      </article></div></div>`;
  const side = view.querySelector('.cx-side'), dropB = side.querySelector('.qa-drop');
  side.querySelector('.qa-now').textContent = `${n}. ${ch.text}`;
  dropB.onclick = () => { const o = !side.classList.contains('open'); side.classList.toggle('open', o); dropB.setAttribute('aria-expanded', o); };
  view.querySelectorAll('[data-p]').forEach(a => a.onclick = e => { e.preventDefault(); go('quickstart', a.dataset.p); });
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (+b.dataset.go > n) doneAdd('quickstart' + tier, n); go('quickstart', b.dataset.go); view.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  { const f = view.querySelector('[data-fin]'); if (f) f.onclick = () => { doneAdd('quickstart' + tier, n); donePaint(view, 'quickstart' + tier); f.textContent = '✓ All done'; }; }
  donePaint(view, 'quickstart' + tier); AP.pull().then(() => donePaint(view, 'quickstart' + tier));
}

// An icon for each lesson point, picked from its words (first match wins).
const ICONS = [[/psycholog|mindset|fear|emotion|zone|mental|patience|trust|slump|loser|losing streak/i, '🧠'], [/risk|stop|loss|size|position size|dollar/i, '🛡️'], [/fee|cost|commission|margin|leverage|money|account|prop firm|payout/i, '💵'],
  [/volume/i, '📊'], [/level|low|high|shelf|support|resistance|map/i, '📍'], [/chart|candle|timeframe|trend/i, '📈'], [/break|sweep|flush|trap|bait|fail/i, '🪤'], [/reclaim|flip|revers|back up/i, '🔁'],
  [/entry|enter|buffer|trigger|click/i, '🎯'], [/target|take profit|runner|exit|squeeze/i, '🚀'], [/indicator|#1strat|setting|alert|input|tradingview|plot/i, '⚙️'], [/session|hour|time|open|close|calendar|news/i, '⏰'],
  [/contract|future|symbol|tick|point|micro|es\b|nq|roll/i, '📄'], [/order|limit|market order|bracket/i, '🧾'], [/study|research|percent|%|math|statistic|sample/i, '🔬'], [/rule|question|checklist|truth|principle/i, '📋'],
  [/week|exercise|practice|journal|twenty|20-trade|rehears/i, '📝'], [/why|what|how/i, '💡']];
const PICK = {"What a futures contract actually is, explained with a farmer and a bakery": "🌾", "The two kinds of players in the market": "👥", "Why no truck of corn ever shows up at your house": "🚚", "The major markets that have futures contracts": "🌎", "How futures differ from stocks": "⚖️", "Trading both directions: long and short": "↕️", "What real moves are worth on one contract, and why leverage cuts both ways": "💥", "The five contracts this course is built on: ES, NQ, YM, GC and CL": "5️⃣", "Points and ticks, and what each one is worth on every market": "📏", "How much one contract really controls": "🏋️", "Micros: one-tenth the size": "🔬", "Working out your risk and reward in dollars before you click": "🧮", "Fees on every trade, win or lose": "🧾", "What a symbol like ESZ6 means, and why contracts roll": "🔁", "Margin is a deposit, not a price": "🏦", "Live accounts: what you need to deposit to trade each mini and micro": "💰", "Day-trade margin, and why it runs out before the close": "⏳", "What happens when your balance hits the margin line": "🚨", "Prop accounts: simulated accounts that run on two numbers": "🧪", "Why a $50K prop account is not $50,000": "🎭", "How prop firms let you trade bigger than it looks": "📐", "Live account vs. prop account, side by side": "🆚", "When the futures day and week actually start and end": "🗓️", "The three sessions, and regular hours vs. overnight": "🌗", "The busy and quiet parts of the New York day": "🗽", "Scheduled news: red, orange and yellow folder events": "📰", "The reports you'll see on the calendar, and where to check them": "📅", "Why some prop firms don't let you trade the news": "🚫", "Each market’s busy hours, and knowing your cutoff before you enter": "⏰", "Bid, ask and the spread, and why you start a market order slightly down": "💱", "Typical spreads on each ticker, and what they do when the market gets fast": "📶", "Market, limit and stop orders: what each one does and when to use it": "🧾", "Slippage: why your fill can be worse than the price you asked for": "🐌", "Brackets: your entry, stop and target as one order, and how OCO cancels the other side": "🧩", "Taking partials when you trade more than one contract": "✂️", "Real trades: one that hits the target and one that hits the stop": "✅", "The beginner order mistakes, and why you practice in sim first": "🧪", "Why traders who win 62% of their trades still lose money": "📉", "What a stop costs in dollars on every mini and micro": "💵", "The contracts formula: stop first, size second": "🧮", "The 1% starting point, losing streaks and the math of a drawdown": "📊", "Risk to reward: thinking in R, and why you can be wrong most of the time": "⚖️", "Daily loss limit, daily profit target and locking yourself out": "🔒", "Sizing a prop account from its drawdown, with a common rule of thumb for each market": "📏", "How many losses it takes to blow a 25K, 50K, 100K and 150K": "💣", "Ideas from Best Loser Wins and Trading in the Zone": "📚", "How a prop firm works: the fee, the evaluation, the funded account and the payout": "🏢", "What is simulated and what is real": "🎮", "The honest pass and payout numbers": "📊", "Intraday trailing vs. end-of-day vs. static drawdown, shown on the same trade": "📈", "The consistency rule: how to work it out and how to stay inside it": "📋", "The rest of the rule book: daily loss limit, max contracts, scaling, minimum days, news, the close, inactivity and banned practices": "📖", "What it really costs, and how payouts work": "💸", "Trading your own live account, and prop vs. live side by side": "🆚", "Seven questions to answer before you buy an evaluation": "❓", "Why price moves from level to level": "🪜", "Support and resistance, and why levels work at all": "🧱", "How a level changes jobs, and why it's a zone and not one exact price": "🔄", "Where levels come from: yesterday, overnight, last week, swings, round numbers and the open": "📍", "What makes one level stronger than another": "💪", "Market structure: uptrend, downtrend and range, and how to tell when a trend is changing": "🏗️", "Zooming out first: which chart to use for what": "🔭", "Drawing your map before the open": "🗺️", "How one level gives you an entry, a stop and a target": "🎯", "What to do now that the course is done": "🏁", "Why the break below the low is often the bait": "🪤", "Stairs up, elevator down: how markets actually move": "🛗", "What is sitting under every obvious low, and who wants it": "🧲", "Why we never guess the low and wait for the reclaim instead": "⏳", "How trapped shorts become the fuel for the move up": "⛽", "The mirror setup: the Failed Breakout": "🪞", "What #1STRAT marks for you, and the three calls that stay yours": "🤖", "Why the same sweep works at one low and fails at another": "🎯", "The three kinds of significant low: prior day's low, a multi-hour low, a shelf of lows": "📍", "What does not count as a level": "🚫", "Why location makes a low stronger, and every test makes it weaker": "📌", "Knowing the next low down after a sweep": "⬇️", "Flipping it all for the Failed Breakout": "🔁", "The four questions before a level goes on your map": "❓", "The sweep: price trades under the low, shallow or deep": "🧹", "Why the few points above the low are a trap": "⚠️", "The buffer: where the entry actually is": "🛡️", "Why touching the buffer is not enough": "✋", "What a BNR is: swept, no buffer, then a break": "💥", "The Reload Zone, for when you missed it": "🔄", "The short side: the Failed Breakout, same rules flipped": "🩳", "The four checks before every entry": "✅", "Where the stop goes: at the sweep low, or a set distance under it": "🛑", "Why the stop belongs where the trade is wrong": "🎯", "What to do when the low is too far away": "📏", "How the stop gives you your unit of risk (1R)": "🧱", "Why a $50,000 account is really a $2,000 account": "💰", "Sizing every trade from the stop": "⚖️", "How many losses the account can take, and when you are done for the day": "🔢", "The three jobs after the entry: get paid, protect it, manage the runner": "3️⃣", "Why most of the position comes off at 1R": "💵", "Moving the stop, and why it only ever moves up": "⬆️", "Giving the runner room to breathe": "🏃", "One full trade, worked through in dollars": "🧾", "Checking a trade has room to 1R before you enter": "📐", "The two kinds of days when runners rarely run": "📆", "Every setting on #1STRAT, what it does and when to change it": "⚙️", "Loading the daily levels and game plan input": "📥", "Setting the stop distance, targets and alerts the way we trade them": "🔔", "Real ES trades worked through with #1STRAT on the chart": "📈", "Coming soon": "🔜", "Volume areas of interest to stack with your levels": "📊", "Reading volume around a sweep and reclaim": "🔍", "When volume makes a level stronger, and when it does not": "💪", "Where the daily input comes from": "📬", "One-tap copy from the digest post, or page 3 of the PDF": "📲", "Pasting it into #1STRAT and checking the levels loaded": "✅", "The study: traders who were right 62% of the time and still lost": "🔬", "Why more tools and being right more often don't fix it": "🧰", "Why we hold losers and cut winners, and how to flip it": "🔄", "Hougaard's four rules, and controlling the only thing you can": "📜", "How the Failed Breakdown is built on trapped traders, and the mindset it takes to trade it": "🪤", "His tools: the Book of Truths, twenty trades and rehearsing the loss": "📓", "Trust, patience, process and getting through a slump": "🧘", "Three things to do this week": "📝", "The study where 97% of day traders who lasted a year lost money": "🔬", "Why knowing more about the market doesn't make you consistent": "📚", "The four fears behind almost every trading mistake, and the research on why losses hurt twice as much": "😨", "Thinking like a casino: random on one trade, consistent over a hundred": "🎰", "The math on losing streaks, sample size and reward to risk": "🧮", "Douglas's five truths, three stages and seven principles": "📖", "The Failed Breakdown as our house edge, and #1STRAT as your mechanical stage": "🏠", "The 20-trade exercise and three things to do this week": "📝", "Drops the first Sunday of the month at 9 AM ET": "🗓️"};
const icon = (t, i) => PICK[t] || (ICONS.find(([r]) => r.test(t)) || [, ['⚡', '💡', '🎯', '📌', '🔑'][i % 5]])[1];
