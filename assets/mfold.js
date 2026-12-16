// Phone collapsibles for the journal and prop tracker (J 2:51am ET 15 Dec "optimize for mobile, add more collapsables").
// On screens <= 700px each listed card's own <h3> becomes a tap-to-fold header. State kept per device (oneind_m_fold).
const KEY = 'oneind_m_fold';
const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const put = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* private mode */ } };
export const phone = () => innerWidth <= 700;
// items: [[id, cardSelector, foldedByDefault, headerSelector?]]  (header = the card's own h3 unless a selector is given)
export function apply(root, items) {
  const st = get();
  for (const [id, sel, def, hs] of items) {
    const card = root.querySelector(sel); if (!card) continue;
    const h = card.querySelector(hs || ':scope > h3'); if (!h) continue;
    card.classList.add('mfc'); h.classList.add('mfh'); h.setAttribute('role', 'button'); h.tabIndex = 0;
    const folded = phone() && !window.__tourDemo && (id in st ? !!st[id] : def); // the tutorial needs everything open
    card.classList.toggle('mf', folded); h.setAttribute('aria-expanded', String(!folded));
    const tog = e => { if (!phone() || e.target.closest('button,a,input,select,label,summary')) return;
      const f = !card.classList.contains('mf'); card.classList.toggle('mf', f); h.setAttribute('aria-expanded', String(!f)); const o = get(); o[id] = f ? 1 : 0; put(o); };
    h.onclick = tog; h.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(e); } };
  }
}
export function open(root, id, sel) { const o = get(); o[id] = 0; put(o); const c = root.querySelector(sel); if (c) { c.classList.remove('mf'); const h = c.querySelector(':scope > h3'); if (h) h.setAttribute('aria-expanded', 'true'); } }
