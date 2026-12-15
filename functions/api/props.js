// GET/POST /api/props -> the signed-in member's own prop firm tracker (J 8:14pm ET 14 Dec): purchases, resets, fees and payouts.
// Private to the member. One D1 row per entry.
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { currentUser, json, db, sameOrigin } from '../_lib.js';

const MAX = 5000, KINDS = ['buy', 'reset', 'activation', 'fee', 'payout', 'pass', 'blown'], STATUS = ['pass', 'blown'];
async function table(d) {
  await d.prepare('CREATE TABLE IF NOT EXISTS prop_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL)').run();
  await d.prepare('CREATE INDEX IF NOT EXISTS prop_entries_uid ON prop_entries (uid, at)').run();
}
const str = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, n);
export function cleanEntry(e) {
  if (!e || typeof e !== 'object' || !KINDS.includes(e.kind)) return null;
  const at = +e.at, st = STATUS.includes(e.kind), amt = st ? 0 : +e.amt; // passed eval / blown carry no money
  if (!Number.isFinite(at) || at < 1e12 || at > 1e13 || !Number.isFinite(amt) || (!st && amt <= 0) || amt > 1e7) return null;
  const firm = str(e.firm, 40); if (!firm) return null;
  return { kind: e.kind, at: Math.round(at), amt: Math.round(amt * 100) / 100, firm, acct: str(e.acct, 40), note: str(e.note, 300) };
}
async function member(context) {
  const u = await currentUser(context); if (!u) return [null, json({ error: 'signin' }, 401)];
  const a = await accessFor(context.env, u, null); if (!a.tier && !isAdmin(context.env, u)) return [null, json({ error: 'members' }, 403)];
  return [u, null];
}
export async function onRequestGet(context) {
  const [u, no] = await member(context); if (no) return no;
  const d = await db(context.env); await table(d);
  const r = await d.prepare('SELECT id, data FROM prop_entries WHERE uid = ? ORDER BY at DESC LIMIT ?').bind(u.id, MAX).all();
  return json({ entries: (r.results || []).map(x => { try { return { ...JSON.parse(x.data), id: x.id }; } catch { return null; } }).filter(Boolean) });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const [u, no] = await member(context); if (no) return no;
  let x; try { x = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const d = await db(env); await table(d);
  if (x.action === 'delete') { await d.prepare('DELETE FROM prop_entries WHERE id = ? AND uid = ?').bind(+x.id || 0, u.id).run(); return json({ ok: true }); }
  const e = cleanEntry(x.entry); if (!e) return json({ error: 'entry' }, 400);
  if (x.action === 'update') { await d.prepare('UPDATE prop_entries SET at = ?, data = ? WHERE id = ? AND uid = ?').bind(e.at, JSON.stringify(e), +x.id || 0, u.id).run(); return json({ ok: true }); }
  const c = await d.prepare('SELECT COUNT(*) AS n FROM prop_entries WHERE uid = ?').bind(u.id).first();
  if (c && c.n >= MAX) return json({ error: 'full' }, 400);
  const r = await d.prepare('INSERT INTO prop_entries (uid, at, data) VALUES (?, ?, ?)').bind(u.id, e.at, JSON.stringify(e)).run();
  return json({ ok: true, id: r.meta && r.meta.last_row_id });
}
