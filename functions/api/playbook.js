// GET/POST /api/playbook -> the signed-in member's own Playbook (J 6:14pm ET 15 Dec; open to every tier).
// One D1 row per setup: name, side, what it looks like, the rules, stop, target, when to skip it, and a small picture.
// Private to the member, like the journal. The journal's setup chips match a setup here by its name.
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { currentUser, json, db, sameOrigin } from '../_lib.js';

const MAX = 60, MAX_PIC = 400000;
async function table(d) {
  await d.prepare('CREATE TABLE IF NOT EXISTS playbook (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL, pic TEXT, del INTEGER)').run();
  await d.prepare('CREATE INDEX IF NOT EXISTS playbook_uid ON playbook (uid)').run();
}
const str = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, n);
export function cleanSetup(s) {
  if (!s || typeof s !== 'object') return null;
  const name = str(s.name, 30); if (!name) return null;
  return {
    name, side: s.side === 'L' || s.side === 'S' ? s.side : 'B', color: /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : '#39ff14',
    sum: str(s.sum, 600), rules: (Array.isArray(s.rules) ? s.rules : []).map(r => str(r, 160)).filter(Boolean).slice(0, 12),
    stop: str(s.stop, 200), target: str(s.target, 200), avoid: str(s.avoid, 400),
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
  if (one) { const r = await d.prepare('SELECT pic FROM playbook WHERE id = ? AND uid = ? AND del IS NULL').bind(+one || 0, u.id).first(); return json({ pic: (r && r.pic) || null }); }
  const r = await d.prepare('SELECT id, at, data, pic IS NOT NULL AS hp FROM playbook WHERE uid = ? AND del IS NULL ORDER BY id LIMIT ?').bind(u.id, MAX).all();
  return json({ setups: (r.results || []).map(x => { try { return { ...JSON.parse(x.data), id: x.id, at: x.at, pic: !!x.hp }; } catch { return null; } }).filter(Boolean) });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const [u, no] = await member(context); if (no) return no;
  const body = await request.text(); if (body.length > MAX_PIC + 20000) return json({ error: 'big' }, 413);
  let x; try { x = JSON.parse(body); } catch { return json({ error: 'bad' }, 400); }
  const d = await db(env); await table(d);
  // nothing is removed for good: a deleted setup is only marked (same rule as the journal)
  if (x.action === 'delete') { await d.prepare('UPDATE playbook SET del = ? WHERE id = ? AND uid = ?').bind(Date.now(), +x.id || 0, u.id).run(); return json({ ok: true }); }
  const s = cleanSetup(x.setup); if (!s) return json({ error: 'setup' }, 400);
  const p = x.pic === null ? null : pic(x.pic);
  if (x.action === 'update') {
    const id = +x.id || 0;
    if (x.pic === undefined) await d.prepare('UPDATE playbook SET data = ? WHERE id = ? AND uid = ?').bind(JSON.stringify(s), id, u.id).run();
    else await d.prepare('UPDATE playbook SET data = ?, pic = ? WHERE id = ? AND uid = ?').bind(JSON.stringify(s), p, id, u.id).run();
    return json({ ok: true, id });
  }
  const c = await d.prepare('SELECT COUNT(*) AS n FROM playbook WHERE uid = ? AND del IS NULL').bind(u.id).first();
  if (c && c.n >= MAX) return json({ error: 'full' }, 400);
  const r = await d.prepare('INSERT INTO playbook (uid, at, data, pic) VALUES (?, ?, ?, ?)').bind(u.id, Date.now(), JSON.stringify(s), p).run();
  return json({ ok: true, id: r.meta && r.meta.last_row_id });
}
