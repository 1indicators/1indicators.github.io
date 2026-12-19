// "Recently deleted" for the journal and prop tracker (J 8:47pm ET 14 Dec: nobody's stuff gets erased by accident).
// Deleted rows stay on the account (never purged automatically, J 10:16pm ET 14 Dec); this lists them with a Restore button.
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export async function open(box, api, label, done) {
  box.hidden = false; box.innerHTML = '<p class="note">Loading recently deleted…</p>';
  let r; try { r = await (await fetch(api + '?trash=1', { credentials: 'same-origin' })).json(); } catch { r = null; }
  const L = (r && r.trash) || [];
  box.innerHTML = `<div class="tr-h"><b>Recently deleted</b><small>Kept on your account until you restore them.</small><button type="button" class="jr-x" data-trclose>✕</button></div>` +
    (L.length ? L.map(x => `<div class="tr-r"><span>${label(x)}</span><small>deleted ${esc(new Date(x.del).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}</small><button type="button" class="btn ghost sm" data-restore="${esc(x.id)}">Restore</button></div>`).join('') : '<p class="note">Nothing deleted in the last 30 days.</p>');
  box.querySelector('[data-trclose]').onclick = () => { box.hidden = true; };
  box.querySelectorAll('[data-restore]').forEach(b => b.onclick = async () => { b.disabled = true; b.textContent = 'Restoring…';
    try { await fetch(api, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'restore', id: b.dataset.restore }) }); } catch { /* shown below */ }
    done(); });
}
