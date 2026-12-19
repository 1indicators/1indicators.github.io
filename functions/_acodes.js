// Access codes (J 4:55am ET 16 Dec): the head admin makes a code in /admin/; whoever types it on the checkout page gets
// that tier with no card and no charge (it sets the same "given by admin" tier as Give access). Each code has a use limit.
import { db, updateUser, setTierRole } from './_lib.js';
import { tvQueue, cleanTv } from './_tv.js';

export const ACODE_RE = /^[A-Z0-9]{4,20}$/;
let made = false;
export async function acTable(env) {
  const d = await db(env);
  if (!made) {
    await d.prepare('CREATE TABLE IF NOT EXISTS access_codes (code TEXT PRIMARY KEY, tier INTEGER NOT NULL, max INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, note TEXT, created INTEGER NOT NULL)').run();
    await d.prepare('CREATE TABLE IF NOT EXISTS access_tries (uid TEXT NOT NULL, at INTEGER NOT NULL)').run();
    made = true;
  }
  return d;
}
export async function acList(env) {
  const d = await acTable(env);
  return ((await d.prepare('SELECT code, tier, max, used, note, created FROM access_codes ORDER BY created DESC').bind().all()).results) || [];
}
const rand = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', u = crypto.getRandomValues(new Uint8Array(8)); return [...u].map(x => A[x % A.length]).join(''); };
export async function acAdd(env, { code, tier, max, note }) {
  const d = await acTable(env);
  code = String(code || '').trim().toUpperCase() || rand();
  if (!ACODE_RE.test(code)) return { error: 'A code is 4 to 20 letters or numbers.' };
  tier = Number(tier); if (![1, 2].includes(tier)) return { error: 'Pick Tier 1 or Tier 2.' };
  max = Math.max(1, Math.min(500, Math.floor(Number(max)) || 1));
  if (await d.prepare('SELECT code FROM access_codes WHERE code = ?').bind(code).first()) return { error: 'That code already exists.' };
  await d.prepare('INSERT INTO access_codes (code, tier, max, used, note, created) VALUES (?, ?, ?, 0, ?, ?)').bind(code, tier, max, String(note || '').slice(0, 120) || null, Math.floor(Date.now() / 1000)).run();
  return { ok: true, code, tier, max };
}
export async function acDel(env, code) {
  const d = await acTable(env);
  await d.prepare('DELETE FROM access_codes WHERE code = ?').bind(String(code || '').toUpperCase()).run();
  return { ok: true };
}
// A signed-in person types a code. Wrong guesses are limited to 8 an hour per account.
export async function acRedeem(env, user, raw, tvRaw) {
  const d = await acTable(env), now = Math.floor(Date.now() / 1000);
  const tries = await d.prepare('SELECT COUNT(*) AS n FROM access_tries WHERE uid = ? AND at > ?').bind(user.id, now - 3600).first();
  if (tries && tries.n >= 8) return { error: 'Too many tries. Wait an hour and try again.' };
  const code = String(raw || '').trim().toUpperCase();
  const row = ACODE_RE.test(code) ? await d.prepare('SELECT * FROM access_codes WHERE code = ?').bind(code).first() : null;
  if (!row) { await d.prepare('INSERT INTO access_tries (uid, at) VALUES (?, ?)').bind(user.id, now).run(); return { error: 'That code isn\'t right. Check it and try again.' }; }
  if ((Number(user.comp_tier) || 0) >= row.tier) return { ok: true, tier: Number(user.comp_tier), already: true };
  // take one use only if one is left (a single statement, so two people can't share the last use)
  const took = await d.prepare('UPDATE access_codes SET used = used + 1 WHERE code = ? AND used < max').bind(code).run();
  if (!took.meta || !took.meta.changes) return { error: 'That code has been used up.' };
  await updateUser(env, user.id, { comp_tier: row.tier, comp_note: ('access code ' + code).slice(0, 120) });
  if (user.discord_id) { try { await setTierRole(env, user.discord_id, row.tier); } catch (e) { console.error('acode role', e.message); } }
  const tv = cleanTv(tvRaw);
  if (tv && /^[A-Za-z0-9_.-]{2,40}$/.test(tv)) {
    try { await tvQueue(env, { uid: user.id, email: user.email, name: [user.first_name, user.last_name].filter(Boolean).join(' '), discord: user.discord_username, tv, tier: row.tier, source: 'admin', note: 'access code ' + code }); } catch (e) { console.error('acode tv', e.message); }
  }
  return { ok: true, tier: row.tier };
}
