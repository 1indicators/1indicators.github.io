// TradingView indicator access queue (J 2:55am ET 15 Dec): every buyer gives their TradingView username; the admin adds
// them to the invite-only scripts by hand on TradingView, then ticks them off here. When a plan ends, a "remove" job appears.
// D1 table tv_access: one row per job. kind 'add' | 'remove'; status 'pending' | 'done'.
import { db } from './_lib.js';

let ready = false;
export async function tvTable(env) {
  const d = await db(env);
  if (!ready) {
    await d.prepare(`CREATE TABLE IF NOT EXISTS tv_access (
      id TEXT PRIMARY KEY, uid TEXT, email TEXT, name TEXT, discord TEXT, tv TEXT NOT NULL, tier INTEGER, kind TEXT NOT NULL,
      status TEXT NOT NULL, source TEXT, note TEXT, created INTEGER NOT NULL, done_at INTEGER, done_by TEXT)`).run();
    try { await d.prepare('ALTER TABLE users ADD COLUMN tv_name TEXT').run(); } catch { /* already there */ }
    ready = true;
  }
  return d;
}
// TradingView usernames: letters, numbers, _ . - (kept loose; we only trim and cap the length)
export const cleanTv = v => String(v || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?tradingview\.com\/u\//i, '').replace(/\/.*$/, '').slice(0, 40);

// queue a job; an identical pending job for the same account is not duplicated
export async function tvQueue(env, { uid, email, name, discord, tv, tier, kind = 'add', source = 'website', note = null }) {
  tv = cleanTv(tv); if (!tv) return null;
  const d = await tvTable(env), now = Math.floor(Date.now() / 1000);
  if (uid) await d.prepare('UPDATE users SET tv_name = ? WHERE id = ?').bind(tv, uid).run();
  const dup = await d.prepare("SELECT id FROM tv_access WHERE status = 'pending' AND kind = ? AND lower(tv) = lower(?) AND (uid = ? OR (uid IS NULL AND ? IS NULL))").bind(kind, tv, uid || null, uid || null).first();
  if (dup) return dup.id;
  // a pending "remove" for someone who just came back cancels out
  if (kind === 'add' && uid) {
    const r = await d.prepare("DELETE FROM tv_access WHERE status = 'pending' AND kind = 'remove' AND uid = ? AND lower(tv) = lower(?)").bind(uid, tv).run();
    if (r && r.meta && r.meta.changes) return null; // never taken off, so nothing to add back
  }
  if (kind === 'remove' && uid) await d.prepare("DELETE FROM tv_access WHERE status = 'pending' AND kind = 'add' AND uid = ?").bind(uid).run();
  const id = crypto.randomUUID();
  await d.prepare('INSERT INTO tv_access (id, uid, email, name, discord, tv, tier, kind, status, source, note, created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id, uid || null, email || null, name || null, discord || null, tv, tier || null, kind, 'pending', source, note, now).run();
  return id;
}
export async function tvList(env) {
  const d = await tvTable(env);
  return ((await d.prepare('SELECT * FROM tv_access ORDER BY created DESC LIMIT 1000').bind().all()).results) || [];
}
// latest job for one account (for the member's own page)
export async function tvMine(env, uid) {
  const d = await tvTable(env);
  const u = await d.prepare('SELECT tv_name FROM users WHERE id = ?').bind(uid).first();
  const j = await d.prepare("SELECT kind, status, created, done_at FROM tv_access WHERE uid = ? ORDER BY created DESC LIMIT 1").bind(uid).first();
  return { tv: (u && u.tv_name) || null, job: j || null };
}
