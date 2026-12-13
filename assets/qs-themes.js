// Four looks for the Discord quickstart (preview page /members/quickstart-themes/). Same live data as quickstart.js.
import { inline, block, media, isDivider } from '/assets/quickstart.js?v=6';

const BL = /^[\s⠀]*$/;
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEYCAP = /^([0-9])️?⃣\s*/;

// Channel messages -> { banner, chapters: [{ title, intro, steps: [{ n, title, body, media, videos }] }] }
export function parse(d) {
  const ctx = { names: d.names || {}, guild: d.guild, videos: [] };
  let banner = null;
  const chapters = [];
  let ch = null, st = null;
  const newCh = title => { ch = { title: title ? inline(title, ctx) : '', intro: '', steps: [] }; chapters.push(ch); st = null; };
  const newStep = (title, lvl) => {
    if (!ch) newCh('');
    const m = KEYCAP.exec(title);
    st = { n: m ? +m[1] : null, title: inline(title.replace(KEYCAP, ''), ctx), lvl, body: '', media: '', imgs: [], videos: [] };
    ch.steps.push(st);
  };
  d.msgs.forEach((msg, i) => {
    const imgs = msg.att.filter(a => !isDivider(a));
    if (i === 0 && BL.test(msg.content) && imgs.length) { banner = imgs[0].url; return; }
    if (BL.test(msg.content) && msg.att.length && msg.att.every(isDivider)) { st = null; return; }
    // split the text at headings so a message with several "## " parts makes several steps
    let buf = [];
    const flush = () => {
      const t = buf.join('\n'); buf = [];
      if (BL.test(t)) return;
      ctx.videos = [];
      const h = block(t, ctx);
      if (st) { st.body += h; st.videos.push(...ctx.videos); }
      else { if (!ch) newCh(''); ch.intro += h; }
    };
    for (const line of msg.content.split('\n')) {
      const m = /^(#{1,3})\s+(.*)$/.exec(line.replace(/^⠀+/, ''));
      if (m) {
        flush();
        const caps = m[2].replace(/[^A-Za-z]/g, ''); // an ALL-CAPS heading starts a chapter too
        if (m[1] === '#' || (caps.length > 4 && caps === caps.toUpperCase())) newCh(m[2]);
        else newStep(m[2], m[1].length);
      } else buf.push(line);
    }
    flush();
    if (imgs.length) {
      const target = st || (ch && ch.steps[ch.steps.length - 1]);
      if (target) { target.media += media(imgs); target.imgs.push(...imgs.filter(a => /^image\//.test(a.type)).map(a => a.url)); }
      else { if (!ch) newCh(''); ch.intro += media(imgs); }
    }
  });
  // chapters without a big heading take their first step's title
  for (const c of chapters) if (!c.title && c.steps.length) { const s = c.steps.shift(); c.title = s.title; c.intro = s.body + s.videos.map(vid).join('') + s.media + c.intro; c.img = s.imgs[0]; }
  const plain = h => titleOf(h);
  for (const c of chapters) { c.text = plain(c.title); c.id = 'c' + chapters.indexOf(c); }
  return { banner, chapters: chapters.filter(c => c.title || c.steps.length) };
}

const vid = v => `<div class="qvid"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${v}" title="Video" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
const full = s => s.body + s.videos.map(vid).join('') + s.media;
const titleOf = h => { const t = document.createElement('textarea'); t.innerHTML = h.replace(/<[^>]+>/g, ' '); return t.value.replace(/\s+/g, ' ').trim(); };
const allSteps = P => P.chapters.flatMap(c => [{ chapter: true, c }, ...c.steps.map(s => ({ s, c }))]);

// A · Mission checklist: sticky side menu, check off each step, progress bar
function themeA(P, tier, opts = {}) {
  const org = !!opts.organized;
  const key = 'oneind_qs_done_t' + tier, done = new Set(JSON.parse(localStorage.getItem(key) || '[]'));
  if (org) done.clear();
  let k = 0;
  const steps = P.chapters.map(c => ({ c, items: c.steps.map(s => ({ s, id: 's' + (k++) })) }));
  const total = k;
  const html = `<div class="qa">
    <aside class="qa-side"><div class="qa-prog"><button type="button" class="qa-drop" aria-expanded="false" aria-label="All steps"><span class="qa-now"></span><span class="qa-chev">▾</span></button>${org ? `<span class="cx-count">${P.chapters.length} sections · ${total} steps</span>` : `<b><span id="qadone">0</span>/${total}</b> steps done<div class="qa-bar"><i id="qabar"></i></div>`}</div><div class="qa-list">
      ${steps.map(({ c, items }) => `<a class="qa-ch" href="#${c.id}">${esc(c.text)}</a>${items.map(({ s, id }) => `<a class="qa-li" href="#${id}" data-id="${id}"><span class="qa-dot"></span>${s.n ? `<em>${s.n}</em>` : ''}${esc(titleOf(s.title))}</a>`).join('')}`).join('')}</div></aside>
    <div class="qa-main">${P.banner ? `<img class="qa-banner" src="${esc(P.banner)}" alt="">` : ''}
      ${steps.map(({ c, items }) => `<section class="qa-chap" id="${c.id}"><h2>${c.title}</h2>${c.intro}
        ${items.map(({ s, id }) => `<article class="qa-step" id="${id}" data-id="${id}"><header>${s.n ? `<span class="qa-num">${s.n}</span>` : '<span class="qa-num i">•</span>'}<h3>${s.title}</h3>
          ${org ? '' : `<button type="button" class="qa-check" data-id="${id}" aria-pressed="false"><span>✓</span> Mark done</button>`}</header><div class="qa-body">${full(s)}</div></article>`).join('')}</section>`).join('')}</div></div>`;
  const wire = root => {
    const sync = () => {
      root.querySelectorAll('[data-id]').forEach(e => e.classList.toggle('done', done.has(e.dataset.id)));
      root.querySelectorAll('.qa-check').forEach(b => { const d = done.has(b.dataset.id); b.setAttribute('aria-pressed', d); b.lastChild.textContent = d ? ' Done' : ' Mark done'; });
      if (org) return;
      root.querySelector('#qadone').textContent = done.size; root.querySelector('#qabar').style.width = (100 * done.size / Math.max(1, total)) + '%';
    };
    root.querySelectorAll('.qa-check').forEach(b => b.onclick = () => { done.has(b.dataset.id) ? done.delete(b.dataset.id) : done.add(b.dataset.id); localStorage.setItem(key, JSON.stringify([...done])); sync(); });
    sync();
    // highlight the step on screen in the side menu and keep it in view
    const side = root.querySelector('.qa-side'), links = {};
    root.querySelectorAll('.qa-li').forEach(a => links[a.dataset.id] = a);
    let cur = null;
    const io = new IntersectionObserver(es => {
      const vis = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!vis) return;
      const a = links[vis.target.dataset.id]; if (!a || a === cur) return;
      cur?.classList.remove('cur'); a.classList.add('cur'); cur = a;
      side.querySelector('.qa-now').textContent = a.textContent.trim();
      root.querySelectorAll('.qa-step.cur').forEach(x => x.classList.remove('cur')); vis.target.classList.add('cur');
      let past = true; for (const l of Object.values(links)) { if (l === a) past = false; l.classList.toggle('past', past); }
      const list = side.querySelector('.qa-list') || side;
      list.scrollTo({ top: a.offsetTop - list.clientHeight / 2.6, behavior: 'smooth' });
    }, { rootMargin: '-15% 0px -70% 0px' });
    root.querySelectorAll('.qa-step').forEach(s => io.observe(s));
    const fade = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); fade.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
    root.querySelectorAll('.qa-step').forEach(s => fade.observe(s));
    // phones: the progress bar is a dropdown with every step
    const drop = side.querySelector('.qa-drop'), setOpen = o => { side.classList.toggle('open', o); drop.setAttribute('aria-expanded', o); };
    drop.onclick = () => setOpen(!side.classList.contains('open'));
    side.querySelector('.qa-prog').addEventListener('click', e => { if (matchMedia('(max-width:800px)').matches && !e.target.closest('.qa-drop')) setOpen(!side.classList.contains('open')); });
    document.addEventListener('click', e => { if (!side.contains(e.target)) setOpen(false); });
    root.querySelectorAll('.qa-li,.qa-ch').forEach(a => a.addEventListener('click', () => setOpen(false)));
    root.querySelectorAll('.qa-li,.qa-ch').forEach(a => a.onclick = e => { const t = root.querySelector(a.getAttribute('href')); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  };
  return { html, wire };
}

// B · Walkthrough: one step at a time, big picture, Back / Next, chapter pills
function themeB(P) {
  const slides = [];
  P.chapters.forEach(c => {
    slides.push({ c, cover: true });
    c.steps.forEach(s => slides.push({ c, s }));
  });
  const html = `<div class="qb"><div class="qb-pills">${P.chapters.map(c => `<button type="button" data-ch="${c.id}">${esc(c.text)}</button>`).join('')}</div>
    <div class="qb-stage">${slides.map((x, i) => x.cover
      ? `<div class="qb-slide qb-cover" data-i="${i}" data-ch="${x.c.id}"><div class="qb-txt"><p class="qb-kick">CHAPTER ${P.chapters.indexOf(x.c) + 1} OF ${P.chapters.length}</p><h2>${x.c.title}</h2>${x.c.intro.replace(/<img[^>]*>|<video[\s\S]*?<\/video>/g, '')}<p class="qb-count">${x.c.steps.length ? x.c.steps.length + ' steps' : ''}</p></div>
          <div class="qb-pic">${(/<img[^>]*>/.exec(x.c.intro) || [''])[0] || (x.c.img ? `<img src="${esc(x.c.img)}" alt="">` : (P.banner && !i ? `<img src="${esc(P.banner)}" alt="">` : ''))}</div></div>`
      : `<div class="qb-slide" data-i="${i}" data-ch="${x.c.id}"><div class="qb-txt"><p class="qb-kick">${esc(x.c.text)}</p>${x.s.n ? `<span class="qb-num">${x.s.n}</span>` : ''}<h2>${x.s.title}</h2>${x.s.body}${x.s.videos.map(vid).join('')}</div>
          <div class="qb-pic">${x.s.media || ''}</div></div>`).join('')}</div>
    <div class="qb-nav"><button type="button" class="btn ghost" id="qbprev">← Back</button><div class="qb-dots">${slides.map((_, i) => `<i data-i="${i}"></i>`).join('')}</div><button type="button" class="btn" id="qbnext">Next →</button></div></div>`;
  const wire = root => {
    let cur = 0;
    const go = i => {
      cur = Math.max(0, Math.min(slides.length - 1, i));
      root.querySelectorAll('.qb-slide').forEach(s => s.classList.toggle('on', +s.dataset.i === cur));
      root.querySelectorAll('.qb-dots i').forEach(d => d.classList.toggle('on', +d.dataset.i <= cur));
      const ch = slides[cur].c.id; root.querySelectorAll('.qb-pills button').forEach(b => b.classList.toggle('on', b.dataset.ch === ch));
      root.querySelector('#qbprev').disabled = !cur; root.querySelector('#qbnext').textContent = cur === slides.length - 1 ? 'Done ✓' : 'Next →';
    };
    root.querySelector('#qbprev').onclick = () => go(cur - 1);
    root.querySelector('#qbnext').onclick = () => go(cur + 1);
    root.querySelectorAll('.qb-dots i').forEach(d => d.onclick = () => go(+d.dataset.i));
    root.querySelectorAll('.qb-pills button').forEach(b => b.onclick = () => go(slides.findIndex(s => s.c.id === b.dataset.ch)));
    root.tabIndex = 0; root.onkeydown = e => { if (e.key === 'ArrowRight') go(cur + 1); if (e.key === 'ArrowLeft') go(cur - 1); };
    go(0);
  };
  return { html, wire };
}

// C · Bento board: every chapter a row of tiles, tap a tile to open it
function themeC(P) {
  let k = 0; const map = {};
  const tile = (c, s) => {
    const id = 't' + (k++); map[id] = { c, s };
    const img = s ? s.imgs[0] : (c.img || (/src="([^"]+)"/.exec(c.intro) || [])[1]);
    const txt = titleOf(s ? s.body : c.intro);
    return `<button type="button" class="qc-tile${img ? ' pic' : ''}" data-t="${id}">${img ? `<span class="qc-img" style="background-image:url('${esc(img)}')"></span>` : ''}
      <span class="qc-cap">${s && s.n ? `<em>${s.n}</em>` : ''}<b>${esc(titleOf(s ? s.title : c.title))}</b><small>${esc(txt.slice(0, 110))}${txt.length > 110 ? '…' : ''}</small></span></button>`;
  };
  const html = `<div class="qc">${P.banner ? `<div class="qc-hero" style="background-image:url('${esc(P.banner)}')"></div>` : ''}
    ${P.chapters.map((c, i) => `<section class="qc-row"><div class="qc-head"><span>${String(i + 1).padStart(2, '0')}</span><h2>${c.title}</h2></div>
      <div class="qc-grid">${c.steps.length ? c.steps.map(s => tile(c, s)).join('') : tile(c, null)}</div></section>`).join('')}
    <div class="qc-modal" hidden><div class="qc-box"><button type="button" class="qc-x" aria-label="Close">✕</button><div class="qc-in"></div></div></div></div>`;
  const wire = root => {
    const m = root.querySelector('.qc-modal'), inner = m.querySelector('.qc-in');
    root.querySelectorAll('.qc-tile').forEach(t => t.onclick = () => {
      const { c, s } = map[t.dataset.t];
      inner.innerHTML = s ? `<p class="qb-kick">${esc(c.text)}</p><h2>${s.n ? s.n + '. ' : ''}${s.title}</h2>${full(s)}` : `<h2>${c.title}</h2>${c.intro}`;
      m.hidden = false; document.body.style.overflow = 'hidden';
    });
    const close = () => { m.hidden = true; inner.innerHTML = ''; document.body.style.overflow = ''; };
    m.querySelector('.qc-x').onclick = close; m.onclick = e => { if (e.target === m) close(); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) close(); });
  };
  return { html, wire };
}

// D · Neon timeline: glowing spine down the middle, steps alternate sides, fade in on scroll
function themeD(P) {
  let k = 0;
  const html = `<div class="qd">${P.banner ? `<img class="qd-banner" src="${esc(P.banner)}" alt="">` : ''}
    ${P.chapters.map((c, ci) => `<section class="qd-chap"><div class="qd-ch"><span>CHAPTER ${ci + 1}</span><h2>${c.title}</h2></div>
      ${c.intro ? `<div class="qd-item qd-wide"><div class="qd-card">${c.intro}</div></div>` : ''}
      ${c.steps.map(s => { const side = (k++) % 2 ? 'r' : 'l'; return `<div class="qd-item ${side}"><span class="qd-node">${s.n || '◆'}</span>
        <div class="qd-card"><h3>${s.title}</h3>${s.body}${s.videos.map(vid).join('')}</div><div class="qd-media">${s.media}</div></div>`; }).join('')}</section>`).join('')}</div>`;
  const wire = root => {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    root.querySelectorAll('.qd-item,.qd-ch').forEach(x => io.observe(x));
  };
  return { html, wire };
}

export const THEMES = {
  A: ['Mission checklist', 'Side menu + check off each step, saves progress', themeA],
  B: ['Walkthrough', 'One step at a time with Back / Next', themeB],
  C: ['Bento board', 'Tiles per chapter, tap to open', themeC],
  D: ['Neon timeline', 'Glowing line, steps zig-zag down', themeD],
};

export function show(el, d, theme, opts = {}) {
  const P = parse(d);
  if (opts.noBanner) P.banner = null;
  const { html, wire } = THEMES[theme][2](P, d.tier, opts);
  el.className = 'qt qt-' + theme + ' tier' + d.tier;
  el.innerHTML = html;
  wire(el);
}
