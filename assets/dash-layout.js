// Customizable dashboard: drag to reorder, pick a size, hide/show, reset. Saved per browser.
const KEY = 'oneind_dash_v18'; // v18: news far left (J 4:07pm ET 13 Dec)
// Cards that stay where the default puts them (no drag, size or hide)
export const LOCKED = ['markets', 'audio'];
export const SIZES = { XS: 2, S: 4, M: 6, L: 8, F: 12 };
// A size is a button name above or a column count (2-12) used by the default layout
export const span = s => SIZES[s] || Math.max(1.5, Math.min(12, Math.round((parseFloat(s) || 6) * 2) / 2));
const bucket = n => n <= 2 ? 'XS' : n <= 4 ? 'S' : n <= 6 ? 'M' : n <= 10 ? 'L' : 'F';
const okSize = s => !!SIZES[s] || (/^\d+(\.5)?$/.test(String(s)) && +s >= 1.5 && +s <= 12);
const SIZE_NAMES = { XS: 'Narrow', S: 'Small', M: 'Half', L: 'Large', F: 'Full width' };
export const DEFAULTS = [
  // J's layout (12 Dec): page 1 = news, schedule, fear & greed, alerts across the top; the day's chart with the
  // market tiles locked down the right; outlook and what to expect under the chart. Page 2 = game plan + the plan,
  // then daily and 4-hour side by side.
  // J 3:48am ET 13 Dec: a little Market Maker box on top of the markets column (markets pushed down a bit); alerts shorter.
  ['pdf1', 'L'], ['news', '4'], ['schedule', '3.5'], ['gauges', '1.5'], ['audio', '3'], ['markets', '3'],
  ['prevday', '9'], ['outlook', '12'],
  ['gameplan', '8'], ['daily', '4'], ['h4', '4'], ['pdf2', 'L'],
]
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }
function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} }

// Merge saved state with the widgets that exist today (new widgets go in at their default spot)
export function resolve(ids, saved) {
  const def = DEFAULTS.filter(([id]) => ids.includes(id)).concat(ids.filter(id => !DEFAULTS.some(d => d[0] === id)).map(id => [id, 'M']));
  if (!saved || !Array.isArray(saved.order)) return { order: def.map(d => d[0]), size: Object.fromEntries(def), hidden: [] };
  const order = saved.order.filter(id => ids.includes(id));
  def.forEach(([id], i) => { if (!order.includes(id)) { const after = def.slice(0, i).map(d => d[0]).filter(x => order.includes(x)).pop(); order.splice(after ? order.indexOf(after) + 1 : 0, 0, id); } });
  const size = Object.fromEntries(def.map(([id, s]) => [id, okSize(saved.size?.[id]) ? String(saved.size[id]) : s]));
  // Locked cards: default size, never hidden, at their default spot
  LOCKED.filter(id => ids.includes(id)).forEach(id => {
    size[id] = def.find(d => d[0] === id)[1];
    order.splice(order.indexOf(id), 1);
    const before = def.slice(0, def.findIndex(d => d[0] === id)).map(d => d[0]).filter(x => order.includes(x)).pop();
    order.splice(before ? order.indexOf(before) + 1 : 0, 0, id);
  });
  return { order, size, hidden: (saved.hidden || []).filter(id => ids.includes(id) && !LOCKED.includes(id)) };
}

export function mount(root, widgets, onShow) {
  const byId = Object.fromEntries(widgets.map(w => [w.id, w]));
  let st = resolve(widgets.map(w => w.id), load());
  root.innerHTML = `<div class="wgbar"><button class="wgbtn" id="wgedit" type="button">✥ <span>Customize layout</span></button>
      <div class="wgtools" hidden><span class="note">Drag a card by its top bar. Pick a size, or ✕ to hide it.</span>
        <div class="wgadd" id="wgadd"></div><button class="wgbtn ghost" id="wgreset" type="button">Reset layout</button></div></div>
    <div class="wgrid" id="wgrid">${widgets.map(w => `<section class="wg${LOCKED.includes(w.id) ? ' locked' : ''}" data-id="${w.id}">
      <header class="wgh"><span class="wgrip" aria-hidden="true">⠿</span><div class="wgt"><b>${esc(w.title)}</b><small>${esc(w.sub || '')}${w.key ? ' ' + w.key : ''}</small></div>
        <div class="wgctl">${Object.keys(SIZES).map(k => `<button type="button" data-sz="${k}" title="${SIZE_NAMES[k]}">${k}</button>`).join('')}<button type="button" class="wgx" title="Hide this card" aria-label="Hide ${esc(w.title)}">✕</button></div></header>
      <div class="wgb">${w.html}</div></section>`).join('')}</div>`;
  const grid = root.querySelector('#wgrid'), el = id => grid.querySelector(`.wg[data-id="${id}"]`);
  // Masonry: 4px rows. Each card takes its own height, then grows down until it meets the card
  // under it (no dead space, and a short card never stretches to match a tall neighbour).
  const ROW = 4, GAP = 16, STRETCH = ['news', 'schedule', 'gauges'], FIT = ['h4', 'gameplan'], ALIGN = [['h4', 'gameplan'], ['gameplan', 'h4'], ['markets', 'prevday']];  /* markets column ends with the day chart beside it, tiles grow to fill (J 12:40am ET 17 Dec "why is there a space") */  // only these grow (J 11:32pm ET 12-12)
  let busy = false, pend = 0;
  const layout = () => {
    if (busy || !grid.offsetParent) return; busy = true;
    // Hold the page height while cards are re-measured, or the page shrinks for a moment and the
    // browser jumps the scroll back up (phones fire resize whenever the address bar hides/shows).
    const sy = scrollY; grid.style.minHeight = grid.offsetHeight + 'px';
    const cards = [...grid.querySelectorAll('.wg')].filter(w => !w.hidden);
    grid.classList.add('measure');
    cards.forEach(w => { w.style.gridRow = 'span 1'; });
    const Z = +grid.style.zoom || 1;   // the digest size buttons zoom the grid: rects come back scaled, rows are in unscaled px
    const nat = cards.map(w => w.getBoundingClientRect().height / Z);
    cards.forEach((w, i) => { w.style.gridRow = `span ${Math.ceil((nat[i] + GAP) / ROW)}`; });
    grid.classList.remove('measure');
    const spanOf = w => Number((w.style.gridRow.match(/\d+/) || [1])[0]);
    // Side cards line up with the card beside them (J's drawing 11:38pm ET 12-12):
    // Live alerts ends with the day chart; What to expect and the outlook end together.
    for (let k = 0; k < 4; k++) {
      let moved = false;
      ALIGN.forEach(([a, b]) => {
        const A = el(a), B = el(b);
        if (!A || !B || A.hidden || B.hidden) return;
        const ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect();
        if (ra.top > rb.bottom || rb.top > ra.bottom) return;   // not side by side
        const add = Math.ceil((rb.bottom - ra.bottom - 1) / Z / ROW);
        if (add <= 0) return;
        const zc = A.querySelector('.zc');
        if (zc && FIT.includes(a)) {   // grow the chart itself (no empty space); the redraw re-runs the layout
          const px = (rb.bottom - ra.bottom) / Z;
          if (px > 6 && (A._fits = (A._fits || 0) + 1) < 6) zc.dispatchEvent(new CustomEvent('zfit', { detail: px }));
        }
        A.style.gridRow = `span ${spanOf(A) + add}`; moved = true;
      });
      if (!moved) break;
    }
    const r = cards.map(w => w.getBoundingClientRect());
    cards.forEach((w, i) => {
      if (!STRETCH.includes(w.dataset.id)) return;
      let below = Infinity;
      r.forEach((o, j) => { if (j !== i && o.left < r[i].right - 2 && o.right > r[i].left + 2 && o.top >= r[i].bottom - 2) below = Math.min(below, o.top); });
      if (below === Infinity) return;
      const extra = Math.floor(((below - r[i].bottom) / Z - GAP) / ROW);
      if (extra > 0) w.style.gridRow = `span ${spanOf(w) + extra}`;
    });
    grid.style.minHeight = ''; if (Math.abs(scrollY - sy) > 2) scrollTo(0, sy);
    busy = false;
  };
  const relayout = () => { cancelAnimationFrame(pend); pend = requestAnimationFrame(layout); };
  const fit = () => {};
  let lastW = innerWidth;   // only re-lay out when the width changes (not when a phone's address bar moves)
  addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; relayout(); } });
  addEventListener('wgrelayout', relayout);
  // Alerts ends with the day chart: re-run when the chart's height settles (J 3:53am ET 13 Dec)
  if (window.ResizeObserver) { let ph = 0; const ro = new ResizeObserver(es => { const h = Math.round(es[0].contentRect.height); if (Math.abs(h - ph) > 2) { ph = h; relayout(); } }); const pd = el('prevday'); if (pd) ro.observe(pd.querySelector('.wgb') || pd.lastElementChild || pd); }
  [600, 1800].forEach(t => setTimeout(relayout, t));
  addEventListener('load', relayout);
  new MutationObserver(relayout).observe(grid, { childList: true, subtree: true, characterData: true });
  document.fonts?.ready.then(relayout);
  [300, 1200, 3000].forEach(t => setTimeout(relayout, t));

  const apply = () => {
    st.order.forEach(id => grid.append(el(id)));
    grid.querySelectorAll('.wg').forEach(w => {
      const id = w.dataset.id, s = st.size[id] || 'M';
      w.dataset.size = bucket(span(s)); w.style.gridColumn = `span ${span(s) * 2}`; w.hidden = st.hidden.includes(id);
      w.querySelectorAll('[data-sz]').forEach(b => b.classList.toggle('on', b.dataset.sz === s));
    });
    root.querySelector('#wgadd').innerHTML = st.hidden.length ? '<span class="note">Hidden:</span>' + st.hidden.map(id => `<button type="button" class="wgchip" data-show="${id}">+ ${esc(byId[id].title)}</button>`).join('') : '';
    relayout();
  };
  const commit = () => { save(st); apply(); };
  apply();
  onShow && onShow(grid);

  // Edit mode
  const eb = root.querySelector('#wgedit');
  eb.onclick = () => {
    const on = !root.classList.contains('editing');
    root.classList.toggle('editing', on);
    root.querySelector('.wgtools').hidden = !on;
    eb.querySelector('span').textContent = on ? 'Done' : 'Customize layout';
    eb.classList.toggle('on', on);
  };
  root.querySelector('#wgreset').onclick = () => { st = resolve(widgets.map(w => w.id), null); commit(); };
  root.addEventListener('click', e => {
    const sz = e.target.closest('[data-sz]'), x = e.target.closest('.wgx'), show = e.target.closest('[data-show]');
    if (sz) { st.size[sz.closest('.wg').dataset.id] = sz.dataset.sz; commit(); }
    if (x) { st.hidden.push(x.closest('.wg').dataset.id); commit(); }
    if (show) { st.hidden = st.hidden.filter(id => id !== show.dataset.show); commit(); }
  });

  // Drag to reorder (mouse, pen and touch)
  let drag = null;
  grid.addEventListener('pointerdown', e => {
    const h = e.target.closest('.wgh');
    if (!h || !root.classList.contains('editing') || e.target.closest('button')) return;
    const w = h.closest('.wg');
    if (w.classList.contains('locked')) return;
    e.preventDefault();
    const ghost = document.createElement('div');
    ghost.className = 'wgghost'; ghost.textContent = w.querySelector('.wgt b').textContent;
    document.body.append(ghost);
    drag = { w, ghost, id: e.pointerId };
    w.classList.add('dragging'); document.body.classList.add('wgdragging');
    h.setPointerCapture(e.pointerId);
    move(e);
  });
  const move = e => {
    if (!drag) return;
    drag.ghost.style.transform = `translate(${e.clientX + 12}px, ${e.clientY + 12}px)`;
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.wg');
    if (t && t !== drag.w && grid.contains(t) && !t.classList.contains('locked')) {
      const r = t.getBoundingClientRect();
      const before = e.clientY < r.top + r.height / 2 && (e.clientX < r.left + r.width / 2 || e.clientY < r.top + r.height / 4);
      const ref = before ? t : t.nextElementSibling;
      if (ref !== drag.w && drag.w.nextElementSibling !== ref) grid.insertBefore(drag.w, ref);
    }
    // Scroll the page when dragging near the top or bottom edge
    if (e.clientY < 70) window.scrollBy(0, -14); else if (e.clientY > innerHeight - 70) window.scrollBy(0, 14);
  };
  grid.addEventListener('pointermove', move);
  const end = () => {
    if (!drag) return;
    drag.w.classList.remove('dragging'); drag.ghost.remove(); document.body.classList.remove('wgdragging');
    st.order = [...grid.querySelectorAll('.wg')].map(w => w.dataset.id);
    st = resolve(widgets.map(w => w.id), st);
    drag = null; commit();
  };
  grid.addEventListener('pointerup', end); grid.addEventListener('pointercancel', end);
  return { get state() { return st; } };
}
