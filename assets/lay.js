// Movable, resizable sections on a 12-column grid (prop tracker J 8:45pm ET 14 Dec, journal J 8:55pm ET 14 Dec).
// Each page passes its own key (saved on the account through acct-prefs), its default order + widths and the section names.
// Layout entries are {k, w, h?}: w = columns 2-12, h = fixed height in px (0 = auto, the section grows with its content).
const WLAB = { 3: '¼', 4: '⅓', 6: '½', 8: '⅔', 12: 'Full' };

export function make({ key, def, names, LS }) {
  function get() {
    let L = null; try { L = JSON.parse(LS(key) || 'null'); } catch { L = null; }
    const seen = new Set();
    const ok = Array.isArray(L) ? L.filter(x => x && names[x.k] && !seen.has(x.k) && seen.add(x.k) && Number.isInteger(x.w) && x.w >= 2 && x.w <= 12).map(x => ({ k: x.k, w: x.w, h: Number.isInteger(x.h) && x.h >= 100 && x.h <= 4000 ? x.h : 0 })) : [];
    const have = new Set(ok.map(x => x.k)); return [...ok, ...def.filter(([k]) => !have.has(k)).map(([k, w]) => ({ k, w, h: 0 }))];
  }
  const save = L => LS(key, JSON.stringify(L.map(({ k, w, h }) => (h ? { k, w, h } : { k, w }))));

  // header buttons + help line
  const bar = on => `<span class="pt-layb">${on ? '<button type="button" class="btn ghost sm" data-lreset>Reset layout</button><button type="button" class="btn ghost sm" data-lcopy>Copy layout</button><button type="button" class="btn sm" data-ledit>Done</button>' : '<button type="button" class="btn ghost sm" data-ledit>Edit layout</button>'}</span>`;
  const help = on => on ? '<p class="pt-lhelp">Drag a section by its top bar to move it. Drag its bottom-right corner to resize (double-click the corner for auto height). Then press Done. Your layout saves to your account.</p>' : '';

  // B = { key: html } for every section that exists on this view
  const html = (B, on) => `<div class="pt-lay${on ? ' editing' : ''}">${get().map(x => B[x.k] ? `<section class="pt-blk${x.h ? ' fixh' : ''}" data-k="${x.k}" style="--w:${x.w}${x.h ? `;height:${x.h}px` : ''}">${on ? `<div class="pt-eb"><span class="pt-grip" title="Drag to move">⠿ ${names[x.k]}</span><span class="pt-ws">${[3, 4, 6, 8, 12].map(w => `<button type="button" data-w="${w}" class="${x.w === w ? 'on' : ''}">${WLAB[w]}</button>`).join('')}</span><button type="button" data-mv="-1" title="Move up">↑</button><button type="button" data-mv="1" title="Move down">↓</button></div><div class="pt-blkin">${B[x.k]}</div><span class="pt-rz" title="Drag to resize · double-click for auto height"></span>` : B[x.k]}</section>` : '').join('')}</div>`;

  // toggle() flips edit mode and redraws; redraw() redraws after a change
  function wire(root, on, toggle, redraw) {
    root.querySelector('[data-ledit]')?.addEventListener('click', toggle);
    root.querySelector('[data-lreset]')?.addEventListener('click', () => { LS(key, null); redraw(); });
    root.querySelector('[data-lcopy]')?.addEventListener('click', e => { const t = JSON.stringify(get()); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { e.target.textContent = 'Copied ✓'; }).catch(() => prompt('Copy your layout:', t)); });
    if (!on) return;
    const lay = root.querySelector('.pt-lay'); if (!lay) return;
    lay.querySelectorAll('.pt-blk').forEach(b => {
      const k = b.dataset.k, L = get(), i = L.findIndex(x => x.k === k);
      b.querySelectorAll('[data-w]').forEach(x => x.onclick = () => { L[i].w = +x.dataset.w; save(L); redraw(); });
      b.querySelectorAll('[data-mv]').forEach(x => x.onclick = () => { const j = i + +x.dataset.mv; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; save(L); redraw(); });
      // pointer drag (mouse, pen or touch): grab the yellow bar, drop on another section (left half = before it, right half = after)
      const grip = b.querySelector('.pt-eb');
      grip.onpointerdown = e => { if (e.target.closest('button') || e.button > 0) return; e.preventDefault(); b.classList.add('drag'); let over = null, after = false, last = e;
        const as = setInterval(() => { const y = last.clientY, v = y < 90 ? -18 : y > innerHeight - 90 ? 18 : 0; if (v) { scrollBy(0, v); mv(last); } }, 30);
        const mv = ev => { last = ev; const el = document.elementFromPoint(ev.clientX, ev.clientY), t = el && el.closest('.pt-blk'); lay.querySelectorAll('.ins').forEach(x => x.classList.remove('ins', 'ins-a')); over = t && t !== b && lay.contains(t) ? t : null;
          if (over) { const r = over.getBoundingClientRect(); after = over.style.getPropertyValue('--w') === '12' ? ev.clientY > r.top + r.height / 2 : ev.clientX > r.left + r.width / 2; over.classList.add('ins'); over.classList.toggle('ins-a', after); } };
        const up = () => { clearInterval(as); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); b.classList.remove('drag'); if (!over) return;
          const L2 = get(), it = L2.splice(L2.findIndex(x => x.k === k), 1)[0]; let j = L2.findIndex(x => x.k === over.dataset.k); if (after) j++; L2.splice(j, 0, it); save(L2); redraw(); };
        addEventListener('pointermove', mv); addEventListener('pointerup', up); };
      // resize: drag the corner, width snaps to the 12 columns, height is free (double-click = auto)
      const rz = b.querySelector('.pt-rz');
      rz.ondblclick = () => { const L2 = get(), it = L2.find(x => x.k === k); it.h = 0; save(L2); redraw(); };
      rz.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); const r0 = b.getBoundingClientRect(), gap = 12, col = (lay.getBoundingClientRect().width - gap * 11) / 12, x0 = e.clientX, y0 = e.clientY; let w = +b.style.getPropertyValue('--w'), h = 0;
        b.classList.add('sizing'); const tip = document.createElement('i'); tip.className = 'pt-rzt'; b.append(tip);
        const mv = ev => { w = Math.max(2, Math.min(12, Math.round((r0.width + ev.clientX - x0 + gap) / (col + gap)))); h = Math.max(100, Math.round(r0.height + ev.clientY - y0));
          b.style.setProperty('--w', w); b.style.height = h + 'px'; b.classList.add('fixh'); tip.textContent = `${w}/12 wide · ${h}px tall`; };
        const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); b.classList.remove('sizing'); tip.remove(); if (!h) return;
          const L2 = get(), it = L2.find(x => x.k === k); it.w = w; it.h = h; save(L2); redraw(); };
        addEventListener('pointermove', mv); addEventListener('pointerup', up); };
    });
  }
  return { get, save, bar, help, html, wire };
}
