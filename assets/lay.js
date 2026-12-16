// Movable, resizable sections (prop tracker J 8:45pm ET 14 Dec, journal J 8:55pm ET 14 Dec).
// v2 FREE PLACEMENT (J 9:18pm ET 14 Dec "why cant i put certain things where i want"): sections sit on a 12-column grid of 8px rows,
// so a short section can go under another short one beside a tall one. Drop a section anywhere: what it lands on is pushed down,
// then everything floats up into empty space. Each page passes its own key (saved on the account), default order + widths, names.
// Layout entries are {k, w, x, y, h?}: w = columns 2-12, x = first column 0-11, y = top in 8px rows, h = fixed height px (0 = auto).
// Entries without x/y (defaults, older saves) are packed into the first gap that fits, in order.
const WLAB = { 3: '¼', 4: '⅓', 6: '½', 8: '⅔', 12: 'Full' }, RU = 8, GAP = 12, wide = () => innerWidth > 1100;
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.r && b.y < a.y + a.r;

// TALL SCREENS (J 11:40am ET 15 Dec "for the journal too"): a page may pass defP = its layout for a screen taller than it is wide
// (900px+ wide). That screen gets the grid (not the phone stack), starts from defP, and saves its own arrangement under key + '_p'.
const port = () => innerWidth >= 900 && innerHeight >= innerWidth * 1.15;
export function make({ key: key0, def: def0, defP = null, names, LS, nofold = [], foldDef = [], canFold = false, fit = [] }) { // fit = boxes that are always as tall as what's in them (journal trades, J 1:22pm ET 16 Dec)
  const pv = () => !!defP && port(), isWide = () => wide() || pv();
  let key = key0, def = def0; const sync = () => { key = pv() ? key0 + '_p' : key0; def = pv() ? defP : def0; }; sync(); // canFold: only the prop tracker collapses (J 12:03am ET 15 Dec: none on the journal)
  let ro = null, pos = {};
  function get() { sync();
    let L = null; try { L = JSON.parse(LS(key) || 'null'); } catch { L = null; }
    const seen = new Set();
    const ok = Array.isArray(L) ? L.filter(x => x && names[x.k] && !seen.has(x.k) && seen.add(x.k) && Number.isInteger(x.w) && x.w >= 2 && x.w <= 12).map(x => {
      const q = { k: x.k, w: x.w, h: !fit.includes(x.k) && Number.isInteger(x.h) && x.h >= 100 && x.h <= 4000 ? x.h : 0 };
      if (Number.isInteger(x.x) && Number.isInteger(x.y) && x.y >= 0) { q.x = Math.max(0, Math.min(12 - q.w, x.x)); q.y = x.y; }
      return q; }) : [];
    const have = new Set(ok.map(x => x.k)); return [...ok, ...def.filter(([k]) => !have.has(k)).map(([k, w, x, y]) => (x != null ? { k, w, h: 0, x, y } : { k, w, h: 0 }))];
  }
  const save = L => LS(key, JSON.stringify(L.map(({ k, w, h, x, y }) => { const o = { k, w }; if (x != null) { o.x = x; o.y = y; } if (h) o.h = h; return o; })));

  // collapse (J 11:55pm ET 14 Dec "at the top of the boxes that you can collapse them"): folded section keys, saved on the account
  // nofold = boxes with no collapse button; foldDef = boxes that start collapsed until the member opens or folds anything
  const fold = () => { if (!canFold) return []; try { const f = JSON.parse(LS(key + '_fold') || 'null'); return (Array.isArray(f) ? f : foldDef).filter(k => names[k] && !nofold.includes(k)); } catch { return foldDef; } };
  const bar = on => `<span class="pt-layb">${on ? '<button type="button" class="btn ghost sm" data-lreset>Reset layout</button><button type="button" class="btn ghost sm" data-lcopy>Copy layout</button><button type="button" class="btn sm" data-ledit>Done</button>' : '<button type="button" class="btn ghost sm" data-ledit>Edit layout</button>'}</span>`;
  const help = on => on ? '<p class="pt-lhelp">Drag a section by its yellow bar and drop it anywhere, even under a short section beside a tall one. Drag its bottom-right corner to resize (double-click the corner for auto height). Then press Done. Your layout saves to your account.</p>' : '';

  const html = (B, on) => { const F = fold(); return `<div class="pt-lay free${defP ? ' pv' : ''}${on ? ' editing' : ''}">${get().map(x => B[x.k] ? `<section class="pt-blk${x.h && !(F.includes(x.k) && !on) ? ' fixh' : ''}${F.includes(x.k) && !on ? ' col' : ''}" data-k="${x.k}" style="--w:${x.w}${x.h && !(F.includes(x.k) && !on) ? `;height:${x.h}px` : ''}">${on || !canFold || nofold.includes(x.k) ? '' : `<button type="button" class="pt-colb" data-col="${x.k}" title="${F.includes(x.k) ? 'Open' : 'Collapse'} ${names[x.k]}" aria-expanded="${!F.includes(x.k)}"><i>▾</i><span>${names[x.k]}</span></button>`}${on ? `<div class="pt-eb"><span class="pt-grip" title="Drag to move">⠿ ${names[x.k]}</span><span class="pt-ws">${[3, 4, 6, 8, 12].map(w => `<button type="button" data-w="${w}" class="${x.w === w ? 'on' : ''}">${WLAB[w]}</button>`).join('')}</span></div><div class="pt-blkin">${B[x.k]}</div><span class="pt-rz" title="Drag to resize · double-click for auto height"></span>` : B[x.k]}</section>` : '').join('')}</div>`; };

  // Work out where every section goes. first = a section just dropped: it takes its spot, the rest make room.
  function resolve(L, rows, first, L0Given) {
    const placed = [], fits = q => !placed.some(p => hit(q, p));
    const it = L.filter(x => rows[x.k] != null).map(x => ({ ...x, r: rows[x.k] }));
    const ex = it.filter(q => q.x != null).sort((a, b) => (b.k === first) - (a.k === first) || a.y - b.y || a.x - b.x), im = it.filter(q => q.x == null);
    const rowMode = !L0Given && !LS(key); let ey = 0, ly = null, base = 0; ex.forEach(q => { if (rowMode) { if (q.y !== ly) { ly = q.y; base = ey; } q.y = Math.max(q.y, base); } while (!fits(q)) q.y++; ey = Math.max(ey, rowMode ? q.y + q.r : q.y); placed.push(q); }); // rows stay in order: a box never jumps into a gap above a box that comes before it
    im.forEach(q => { for (let y = 0; ; y++) { let done = false; for (let x = 0; x + q.w <= 12; x++) { q.x = x; q.y = y; if (fits(q)) { done = true; break; } } if (done) break; } placed.push(q); });
    let fl = 0; if (!rowMode) placed.sort((a, b) => a.y - b.y || a.x - b.x).forEach(q => { const top = fl; while (q.y > top) { q.y--; if (placed.some(p => p !== q && hit(q, p))) { q.y++; break; } } fl = Math.max(fl, q.y); }); // a box never floats above one placed before it (keeps the rows in order)
    return placed;
  }
  // measure, place, paint
  function place(lay, first, L0) {
    const bs = [...lay.querySelectorAll(':scope>.pt-blk')];
    if (!isWide()) { const L = get(), P = Object.keys(pos).length ? pos : null; const rk = k => (P && P[k] ? P[k].y * 100 + P[k].x : L.findIndex(x => x.k === k) * 1e4);
      bs.forEach(b => { b.style.gridRow = ''; b.style.gridColumn = ''; b.style.order = rk(b.dataset.k); if (b.classList.contains('fill')) { b.classList.remove('fill'); b.style.height = ''; } }); return; } /* a narrower window drops the stretched heights too (J 2:47pm ET 16 Dec) */
    bs.forEach(b => { if (b.classList.contains('fill')) { b.classList.remove('fill'); b.style.height = ''; } });
    const rows = {}; bs.forEach(b => { b.style.alignSelf = 'start'; }); bs.forEach(b => { rows[b.dataset.k] = Math.max(1, Math.ceil((b.offsetHeight + GAP) / RU)); }); bs.forEach(b => { b.style.alignSelf = ''; }); /* measure what is in the box, not the rows it had, so a box grows when the window gets narrower (J 2:47pm ET 16 Dec) */
    const P = resolve(L0 || get(), rows, first, !!L0); pos = {};
    // NO DEAD SPACE (J 1:08am ET 15 Dec): a box grows down to the box under it (or to the bottom row), so row-mates end level.
    // Not while editing, and never for a box the member sized by hand.
    const ed = lay.classList.contains('editing'), bot = Math.max(...P.map(q => q.y + q.r)), fh = {};
    if (!ed) P.forEach(q => { const it = get().find(x => x.k === q.k); if ((it && it.h) || fit.includes(q.k)) return;
      const below = P.filter(o => o !== q && o.y >= q.y + q.r && o.x < q.x + q.w && q.x < o.x + o.w).map(o => o.y), to = below.length ? Math.min(...below) : bot;
      if (to >= q.y + q.r) { fh[q.k] = (to - q.y) * RU - GAP; q.r = to - q.y; } });
    P.forEach(q => { pos[q.k] = q; const b = lay.querySelector(`:scope>.pt-blk[data-k="${q.k}"]`); if (!b) return;
      b.style.gridColumn = `${q.x + 1} / span ${q.w}`; b.style.gridRow = `${q.y + 1} / span ${q.r}`; b.style.order = '';
      if (fh[q.k]) { b.classList.add('fill'); b.style.height = fh[q.k] + 'px'; } });
    return P;
  }

  function wire(root, on, toggle, redraw) {
    root.querySelector('[data-ledit]')?.addEventListener('click', toggle);
    root.querySelector('[data-lreset]')?.addEventListener('click', () => { LS(key, null); pos = {}; redraw(); });
    root.querySelector('[data-lcopy]')?.addEventListener('click', e => { const t = JSON.stringify(get().map(x => pos[x.k] ? { k: x.k, w: x.w, x: pos[x.k].x, y: pos[x.k].y, ...(x.h ? { h: x.h } : {}) } : x)); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { e.target.textContent = 'Copied ✓'; }).catch(() => prompt('Copy your layout:', t)); });
    const lay = root.querySelector('.pt-lay'); if (!lay) return;
    lay.querySelectorAll(':scope>.pt-blk>[data-col]').forEach(b => b.onclick = () => { const k = b.dataset.col, F = fold(); LS(key + '_fold', JSON.stringify(F.includes(k) ? F.filter(x => x !== k) : [...F, k])); redraw(); });
    // keep it placed as sections grow or shrink (lists opening, show all, window size)
    if (ro) ro.disconnect(); let t = 0;
    const again = () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => { if (lay.isConnected && !lay.querySelector('.drag,.sizing')) place(lay); }); };
    ro = typeof ResizeObserver === 'function' ? new ResizeObserver(again) : null; place(lay);
    lay.querySelectorAll(':scope>.pt-blk, :scope>.pt-blk>*').forEach(b => ro && ro.observe(b)); if (!lay._rz) { lay._rz = 1; addEventListener('resize', again); }
    if (!lay._mo) { lay._mo = 1; lay.addEventListener('toggle', again, true); if (typeof MutationObserver === 'function') new MutationObserver(again).observe(lay, { childList: true, subtree: true }); } // boxes that shrink inside a filled box
    if (!on) return;
    const keep = (k, ch) => { const L = get().map(x => (pos[x.k] ? { ...x, x: pos[x.k].x, y: pos[x.k].y } : x)), it = L.find(x => x.k === k); ch(it); if (it.x != null) it.x = Math.max(0, Math.min(12 - it.w, it.x)); return L; };
    lay.querySelectorAll(':scope>.pt-blk').forEach(b => {
      const k = b.dataset.k;
      b.querySelectorAll('[data-w]').forEach(x => x.onclick = () => { save(keep(k, it => { it.w = +x.dataset.w; })); redraw(); });
      // drag: the section follows the pointer, a dashed box shows where it will land
      b.querySelector('.pt-eb').onpointerdown = e => { if (e.target.closest('button') || e.button > 0) return; e.preventDefault();
        const lr0 = lay.getBoundingClientRect(), r0 = b.getBoundingClientRect(), cw = (lr0.width - GAP * 11) / 12, x0 = e.clientX, y0 = e.clientY + scrollY, p0 = pos[k] || { x: 0, y: 0, r: 10, w: +b.style.getPropertyValue('--w') };
        b.classList.add('drag'); const ph = document.createElement('div'); ph.className = 'pt-ph'; lay.append(ph); let last = e, tx = p0.x, ty = p0.y;
        const mv = ev => { last = ev; const dx = ev.clientX - x0, dy = ev.clientY + scrollY - y0; b.style.transform = `translate(${dx}px,${dy}px)`;
          tx = Math.max(0, Math.min(12 - p0.w, Math.round((r0.left - lr0.left + dx) / (cw + GAP)))); ty = Math.max(0, Math.round((r0.top - lr0.top + dy) / RU));
          ph.style.gridColumn = `${tx + 1} / span ${p0.w}`; ph.style.gridRow = `${ty + 1} / span ${p0.r}`; };
        mv(e);
        const as = setInterval(() => { const y = last.clientY, v = y < 90 ? -18 : y > innerHeight - 90 ? 18 : 0; if (v) { scrollBy(0, v); mv(last); } }, 30);
        const up = () => { clearInterval(as); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); b.classList.remove('drag'); b.style.transform = ''; ph.remove();
          const L = keep(k, it => { it.x = tx; it.y = ty; }), P = place(lay, k, L); save(L.map(x => { const q = P && P.find(p => p.k === x.k); return q ? { ...x, x: q.x, y: q.y } : x; })); redraw(); };
        addEventListener('pointermove', mv); addEventListener('pointerup', up); };
      // resize: drag the corner, width snaps to the 12 columns, height is free (double-click = auto)
      const rz = b.querySelector('.pt-rz');
      rz.ondblclick = () => { save(keep(k, it => { it.h = 0; })); redraw(); };
      rz.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); const r0 = b.getBoundingClientRect(), col = (lay.getBoundingClientRect().width - GAP * 11) / 12, x0 = e.clientX, y0 = e.clientY; let w = +b.style.getPropertyValue('--w'), h = 0;
        const sx = pos[k] ? pos[k].x : 0; b.classList.add('sizing'); const tip = document.createElement('i'); tip.className = 'pt-rzt'; b.append(tip);
        const mv = ev => { w = Math.max(2, Math.min(12 - sx, Math.round((r0.width + ev.clientX - x0 + GAP) / (col + GAP)))); h = Math.max(100, Math.round(r0.height + ev.clientY - y0));
          b.style.setProperty('--w', w); if (pos[k]) b.style.gridColumn = `${sx + 1} / span ${w}`; b.style.height = h + 'px'; b.classList.add('fixh'); tip.textContent = `${w}/12 wide · ${h}px tall`; };
        const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); b.classList.remove('sizing'); tip.remove(); if (!h) return;
          save(keep(k, it => { it.w = w; it.h = h; })); redraw(); };
        addEventListener('pointermove', mv); addEventListener('pointerup', up); };
    });
  }
  return { get, save, bar, help, html, wire };
}
