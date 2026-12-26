// Journal + prop tracker settings saved ON THE ACCOUNT (J 8:36pm ET 14 Dec: "does all of this save to their account?").
// Trades and prop entries already live in D1. This covers the small settings that used to stay in one browser:
// tax rate, quarterly "paid" ticks, weekly goals, custom setups, filters, fees, last ticker/firm, chosen view.
// pull() copies the account's values into localStorage (account wins); set() saves locally and sends the change (batched).
const KEY = /^oneind_(jr|prop|tour)_[a-z0-9_-]{1,30}$/;
let pulled = null, queue = {}, timer = 0;
export function pull() {
  if (!pulled) pulled = fetch('/api/prefs', { credentials: 'same-origin' }).then(r => r.json()).then(r => {
    const t = r && r.tools; if (!t || typeof t !== 'object') return;
    for (const [k, v] of Object.entries(t)) if (KEY.test(k)) try { localStorage.setItem(k, v); } catch { /* storage off */ }
  }).catch(() => {});
  return pulled;
}
function flush() {
  timer = 0; const body = queue; queue = {}; if (!Object.keys(body).length) return;
  fetch('/api/prefs', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tools: body }) }).catch(() => {});
}
export function get(k) { try { return localStorage.getItem(k); } catch { return null; } }
export function set(k, v) {
  try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage off */ }
  if (!KEY.test(k)) return; queue[k] = v == null ? null : String(v); clearTimeout(timer); timer = setTimeout(flush, 900);
}
addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); flush(); } });
