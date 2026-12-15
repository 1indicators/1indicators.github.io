// GET/POST /api/journal -> the signed-in member's own trade journal (J 7:54pm ET 14 Dec). Private to the member: nobody else
// (admins included) reads it through this endpoint. One D1 row per trade; the chart picture is a small JPEG data URL made in the browser.
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { currentUser, json, db, sameOrigin } from '../_lib.js';

const MAX_TRADES = 3000, MAX_PIC = 400000, TICKERS = /^[A-Z0-9]{1,6}$/;
async function table(d) {
  await d.prepare('CREATE TABLE IF NOT EXISTS journal (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL, pic TEXT, made INTEGER)').run();
  await d.prepare('CREATE INDEX IF NOT EXISTS journal_uid ON journal (uid, at)').run();
  // soft delete (J 8:47pm ET 14 Dec: "make sure noone's stuff gets erased"): deleted rows stay 30 days and can be restored
  try { await d.prepare('ALTER TABLE journal ADD COLUMN del INTEGER').run(); } catch { /* already there */ }
}
const num = (v, lo = -1e7, hi = 1e7) => { const n = +v; return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n * 1e4) / 1e4 : null; };
const str = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, n);
export function cleanTrade(t) {
  if (!t || typeof t !== 'object') return null;
  const sym = str(t.sym, 6).toUpperCase(), at = num(t.at, 1e12, 1e13), entry = num(t.entry), exit = num(t.exit), qty = num(t.qty, 0.01, 10000);
  if (!TICKERS.test(sym) || !at || entry == null || exit == null || !qty) return null;
  // partials: the exits must add up to the contracts (the page sends exit = their average)
  return {
    exits: Array.isArray(t.exits) && t.exits.length > 1 ? t.exits.slice(0, 20).map(e => ({ q: num(e && e.q, 0.01, 10000), p: num(e && e.p) })).filter(e => e.q && e.p != null) : undefined,
    sym, at: Math.round(at), side: t.side === 'S' ? 'S' : 'L', entry, exit, qty, stop: num(t.stop), fees: num(t.fees, 0, 1e5) || 0,
    pv: num(t.pv, 0.01, 1e5), setup: str(t.setup, 30), plan: t.plan === false ? false : t.plan === true ? true : null,
    pa: Array.isArray(t.pa) && t.pa.length ? [...new Set(t.pa.slice(0, 60).map(x => Math.floor(+x)).filter(x => Number.isFinite(x) && x > 0))] : undefined, // prop accounts that took the trade
    pm: t.pm && typeof t.pm === 'object' && !Array.isArray(t.pm) ? (o => (Object.keys(o).length ? o : undefined))(Object.fromEntries(Object.entries(t.pm).slice(0, 60).map(([k, v]) => [Math.floor(+k), num(v, 0.1, 50)]).filter(([k, v]) => k > 0 && v && v !== 1))) : undefined, // multiplier per account
    mood: Number.isInteger(t.mood) && t.mood >= 1 && t.mood <= 5 ? t.mood : null, notes: str(t.notes, 2000), lesson: str(t.lesson, 500), ai: str(t.ai, 600), // what the AI read off the chart picture
    pl: t.pl == null || t.pl === '' ? undefined : num(t.pl) ?? undefined, // P&L typed in by hand (replaces the worked-out one)
  };
}
const pic = p => (typeof p === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p) && p.length <= MAX_PIC ? p : null);

async function member(context) {
  const u = await currentUser(context); if (!u) return [null, json({ error: 'signin' }, 401)];
  const a = await accessFor(context.env, u, null); if (!a.tier && !isAdmin(context.env, u)) return [null, json({ error: 'members' }, 403)];
  return [u, null];
}
export async function onRequestGet(context) {
  const [u, no] = await member(context); if (no) return no;
  const d = await db(context.env); await table(d);
  const one = new URL(context.request.url).searchParams.get('pic');
  if (one) { const r = await d.prepare('SELECT pic FROM journal WHERE id = ? AND uid = ?').bind(+one || 0, u.id).first(); return json({ pic: (r && r.pic) || null }); }
  if (new URL(context.request.url).searchParams.get('trash')) {
    const t = await d.prepare('SELECT id, data, del FROM journal WHERE uid = ? AND del IS NOT NULL ORDER BY del DESC LIMIT 500').bind(u.id).all();
    return json({ trash: (t.results || []).map(x => { try { return { ...JSON.parse(x.data), id: x.id, del: x.del }; } catch { return null; } }).filter(Boolean) });
  }
  const r = await d.prepare('SELECT id, data, pic IS NOT NULL AS hp FROM journal WHERE uid = ? AND del IS NULL ORDER BY at DESC LIMIT ?').bind(u.id, MAX_TRADES).all();
  const trades = (r.results || []).map(x => { try { return { ...JSON.parse(x.data), id: x.id, pic: !!x.hp }; } catch { return null; } }).filter(Boolean);
  return json({ trades });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const [u, no] = await member(context); if (no) return no;
  const body = await request.text(); if (body.length > MAX_PIC + 20000) return json({ error: 'big' }, 413);
  let x; try { x = JSON.parse(body); } catch { return json({ error: 'bad' }, 400); }
  const d = await db(env); await table(d);
  const now = Math.floor(Date.now() / 1000);
  if (x.action === 'delete') { const now = Date.now();
    await d.prepare('UPDATE journal SET del = ? WHERE id = ? AND uid = ?').bind(now, +x.id || 0, u.id).run();
    // J 10:16pm ET 14 Dec: nothing is ever removed for good automatically; deleted rows stay in Recently deleted
    return json({ ok: true }); }
  if (x.action === 'restore') { await d.prepare('UPDATE journal SET del = NULL WHERE id = ? AND uid = ?').bind(+x.id || 0, u.id).run(); return json({ ok: true }); }
  if (x.action === 'addmany') { // IMPORT from a trade log (J 1:52am ET 15 Dec)
    const ts = (Array.isArray(x.trades) ? x.trades.slice(0, 1000) : []).map(cleanTrade).filter(Boolean); if (!ts.length) return json({ error: 'trade' }, 400);
    const c = await d.prepare('SELECT COUNT(*) AS n FROM journal WHERE uid = ? AND del IS NULL').bind(u.id).first();
    if (c && c.n + ts.length > MAX_TRADES) return json({ error: 'full' }, 400);
    const st = d.prepare('INSERT INTO journal (uid, at, data, pic, made) VALUES (?, ?, ?, NULL, ?)');
    for (let i = 0; i < ts.length; i += 50) await d.batch(ts.slice(i, i + 50).map(t => st.bind(u.id, t.at, JSON.stringify(t), now)));
    return json({ ok: true, n: ts.length });
  }
  const t = cleanTrade(x.trade); if (!t) return json({ error: 'trade' }, 400);
  const p = x.pic === null ? null : pic(x.pic);
  if (x.action === 'update') {
    const id = +x.id || 0;
    if (x.pic === undefined) await d.prepare('UPDATE journal SET at = ?, data = ? WHERE id = ? AND uid = ?').bind(t.at, JSON.stringify(t), id, u.id).run();
    else await d.prepare('UPDATE journal SET at = ?, data = ?, pic = ? WHERE id = ? AND uid = ?').bind(t.at, JSON.stringify(t), p, id, u.id).run();
    return json({ ok: true, id });
  }
  const c = await d.prepare('SELECT COUNT(*) AS n FROM journal WHERE uid = ? AND del IS NULL').bind(u.id).first();
  if (c && c.n >= MAX_TRADES) return json({ error: 'full' }, 400);
  const r = await d.prepare('INSERT INTO journal (uid, at, data, pic, made) VALUES (?, ?, ?, ?, ?)').bind(u.id, t.at, JSON.stringify(t), p, now).run();
  return json({ ok: true, id: r.meta && r.meta.last_row_id });
}
