// Locked pages for Tier 1 (J 2:35am ET 15 Dec): the page is drawn, everything is blurred except the
// titles, nothing on it can be clicked, and an upgrade card floats over it.
const LOCKI = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2Zm-8 0V7a3 3 0 0 1 6 0v2H9Z"/></svg>';
export function lockPage(el, { title, text, tag = 'ALL-ACCESS ONLY' }) {
  if (!el) return;
  el.classList.add('lkpg');
  el.querySelectorAll(':scope > .lkpg-cw').forEach(x => x.remove());
  [...el.children].forEach(c => c.setAttribute('inert', ''));
  const cw = document.createElement('div'); cw.className = 'lkpg-cw';
  cw.innerHTML = `<div class="lkpg-card"><div class="lkpg-ic">${LOCKI}</div><small>${tag}</small><h2>${title}</h2><p class="note">${text}</p><a class="btn" href="/pricing/">Upgrade to ALL-ACCESS →</a></div>`;
  el.prepend(cw);
}
