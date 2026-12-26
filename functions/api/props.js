// GET/POST /api/props -> the signed-in member's own prop firm tracker (J 8:14pm ET 14 Dec): purchases, resets, fees and payouts.
// Private to the member. One D1 row per entry.
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { currentUser, json, db, sameOrigin } from '../_lib.js';

// receipt (J 9:20pm ET 14 Dec "a receipt option ... for writing off taxes", "just a simple file upload"): a picture or PDF kept as a data URL
const MAX_RCPT = 900000, rcpt = p => (typeof p === 'string' && /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(p) && p.length <= MAX_RCPT ? p : null);
const MAX = 5000, KINDS = ['buy', 'reset', 'activation', 'fee', 'payout', 'pass', 'golive', 'blown', 'adj'], STATUS = ['pass', 'golive', 'blown', 'adj'];
async function table(d) {
  await d.prepare('CREATE TABLE IF NOT EXISTS prop_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL)').run();
  await d.prepare('CREATE INDEX IF NOT EXISTS prop_entries_uid ON prop_entries (uid, at)').run();
  // soft delete (J 8:47pm ET 14 Dec: "make sure noone's stuff gets erased"): deleted rows stay 30 days and can be restored
  try { await d.prepare('ALTER TABLE prop_entries ADD COLUMN del INTEGER').run(); } catch { /* already there */ }
  try { await d.prepare('ALTER TABLE prop_entries ADD COLUMN rcpt TEXT').run(); } catch { /* already there */ }
}
const str = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, n);
export function cleanEntry(e) {
  if (!e || typeof e !== 'object' || !KINDS.includes(e.kind)) return null;
  const at = +e.at, st = STATUS.includes(e.kind), amt = st ? 0 : +e.amt; // passed eval / blown carry no money
  if (!Number.isFinite(at) || at < 1e12 || at > 1e13 || !Number.isFinite(amt) || (!st && amt <= 0) || amt > 1e7) return null;
  const firm = str(e.firm, 40); if (!firm) return null;
  const out = { kind: e.kind, at: Math.round(at), amt: Math.round(amt * 100) / 100, firm, acct: str(e.acct, 40), note: str(e.note, 300) };
  // account settings (J 9:57pm ET 14 Dec): size, eval or straight to funded, profit target, drawdown + type, payout target
  const n = v => { const x = +v; return Number.isFinite(x) && x > 0 && x <= 1e8 ? Math.round(x * 100) / 100 : 0; };
  if (e.kind === 'buy') { out.size = n(e.size); out.start = e.start === 'funded' ? 'funded' : 'eval'; out.target = n(e.target); out.dd = n(e.dd); out.ddt = ['static', 'eod', 'intraday'].includes(e.ddt) ? e.ddt : 'static'; out.ptgt = n(e.ptgt); out.dll = n(e.dll); }
  if (e.kind === 'pass' && n(e.ptgt)) out.ptgt = n(e.ptgt);
  // profit adjustment (J 11:47pm ET 14 Dec): moves an account's progress, no money in or out
  if (e.kind === 'adj') { const pl = +e.pl; if (!Number.isFinite(pl) || !pl || Math.abs(pl) > 1e7) return null; out.pl = Math.round(pl * 100) / 100; }
  return out;
}
async function member(context) {
  const u = await currentUser(context); if (!u) return [null, json({ error: 'signin' }, 401)];
  const a = await accessFor(context.env, u, null); if (!a.tier && !isAdmin(context.env, u)) return [null, json({ error: 'members' }, 403)];
  if (a.tier < 2 && !isAdmin(context.env, u)) return [null, json({ error: 'tier' }, 403)]; // prop tracker is ALL-ACCESS (J 2:35am ET 15 Dec)
  return [u, null];
}
export async function onRequestGet(context) {
  const [u, no] = await member(context); if (no) return no;
  const d = await db(context.env); await table(d);
  if (new URL(context.request.url).searchParams.get('trash')) {
    const t = await d.prepare('SELECT id, data, del FROM prop_entries WHERE uid = ? AND del IS NOT NULL ORDER BY del DESC LIMIT 500').bind(u.id).all();
    return json({ trash: (t.results || []).map(x => { try { return { ...JSON.parse(x.data), id: x.id, del: x.del }; } catch { return null; } }).filter(Boolean) });
  }
  const one = new URL(context.request.url).searchParams.get('rcpt');
  if (one) { const x = await d.prepare('SELECT rcpt FROM prop_entries WHERE id = ? AND uid = ?').bind(+one || 0, u.id).first(); return json({ rcpt: (x && x.rcpt) || null }); }
  const r = await d.prepare('SELECT id, data, rcpt IS NOT NULL AS hr FROM prop_entries WHERE uid = ? AND del IS NULL ORDER BY at DESC LIMIT ?').bind(u.id, MAX).all();
  return json({ entries: (r.results || []).map(x => { try { return { ...JSON.parse(x.data), id: x.id, rcpt: !!x.hr }; } catch { return null; } }).filter(Boolean) });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const [u, no] = await member(context); if (no) return no;
  let x; try { x = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const d = await db(env); await table(d);
  if (x.action === 'delete') { const now = Date.now();
    // J 10:15pm ET 14 Dec: anything with a receipt stays on the member's records
    const h = await d.prepare('SELECT rcpt IS NOT NULL AS hr FROM prop_entries WHERE id = ? AND uid = ?').bind(+x.id || 0, u.id).first(); if (h && h.hr) return json({ error: 'receipt' }, 400);
    await d.prepare('UPDATE prop_entries SET del = ? WHERE id = ? AND uid = ?').bind(now, +x.id || 0, u.id).run();
    // J 10:16pm ET 14 Dec: nothing is ever removed for good automatically; deleted rows stay in Recently deleted
    return json({ ok: true }); }
  if (x.action === 'restore') { await d.prepare('UPDATE prop_entries SET del = NULL WHERE id = ? AND uid = ?').bind(+x.id || 0, u.id).run(); return json({ ok: true }); }
  // rename a firm on every one of this member's entries (firm editor, J 9:09pm ET 14 Dec)
  if (x.action === 'renamefirm') {
    const from = String(x.from || '').trim(), to = String(x.to || '').trim().slice(0, 40); if (!from || !to) return json({ error: 'bad' }, 400);
    const rows = (await d.prepare('SELECT id, data FROM prop_entries WHERE uid = ?').bind(u.id).all()).results || [];
    for (const r of rows) { let e; try { e = JSON.parse(r.data); } catch { continue; } if (e.firm !== from) continue; e.firm = to;
      await d.prepare('UPDATE prop_entries SET data = ? WHERE id = ? AND uid = ?').bind(JSON.stringify(e), r.id, u.id).run(); }
    return json({ ok: true });
  }
  // bulk buy: up to 50 entries in one go ("buy 5 accts at a time")
  if (x.action === 'addmany') {
    const list = Array.isArray(x.entries) ? x.entries.slice(0, 120).map(cleanEntry) : []; if (!list.length || list.some(e => !e)) return json({ error: 'entry' }, 400);
    const c = await d.prepare('SELECT COUNT(*) AS n FROM prop_entries WHERE uid = ? AND del IS NULL').bind(u.id).first();
    if (c && c.n + list.length > MAX) return json({ error: 'full' }, 400);
    const rb = x.rcpt ? rcpt(x.rcpt) : null; if (x.rcpt && !rb) return json({ error: 'big' }, 400);
    for (const [i, e] of list.entries()) await d.prepare('INSERT INTO prop_entries (uid, at, data, rcpt) VALUES (?, ?, ?, ?)').bind(u.id, e.at, JSON.stringify(e), i === 0 ? rb : null).run();
    return json({ ok: true, n: list.length });
  }
  const e = cleanEntry(x.entry); if (!e) return json({ error: 'entry' }, 400);
  if (x.rcpt !== undefined && x.rcpt !== null && !rcpt(x.rcpt)) return json({ error: 'big' }, 400);
  const rc = x.rcpt === undefined || x.rcpt === null ? undefined : rcpt(x.rcpt); // a receipt can be replaced, never removed
  if (x.action === 'update') {
    if (rc === undefined) await d.prepare('UPDATE prop_entries SET at = ?, data = ? WHERE id = ? AND uid = ?').bind(e.at, JSON.stringify(e), +x.id || 0, u.id).run();
    else await d.prepare('UPDATE prop_entries SET at = ?, data = ?, rcpt = ? WHERE id = ? AND uid = ?').bind(e.at, JSON.stringify(e), rc, +x.id || 0, u.id).run();
    return json({ ok: true }); }
  const c = await d.prepare('SELECT COUNT(*) AS n FROM prop_entries WHERE uid = ? AND del IS NULL').bind(u.id).first();
  if (c && c.n >= MAX) return json({ error: 'full' }, 400);
  const r = await d.prepare('INSERT INTO prop_entries (uid, at, data, rcpt) VALUES (?, ?, ?, ?)').bind(u.id, e.at, JSON.stringify(e), rc || null).run();
  return json({ ok: true, id: r.meta && r.meta.last_row_id });
}
