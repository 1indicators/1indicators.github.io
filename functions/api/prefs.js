// GET/POST /api/prefs -> the signed-in member's saved dashboard templates (J 1:51pm ET 14 Dec), kept on the account so they follow
// the member to any device. Shape: { dash: { active: null | name, templates: { name: { it, rh, z } } } }. active null = our default.
import { currentUser, json, db, sameOrigin } from '../_lib.js';

const MAX_T = 12, MAX_BYTES = 24000;
async function table(d) { await d.prepare('CREATE TABLE IF NOT EXISTS user_prefs (uid TEXT PRIMARY KEY, dash TEXT, at INTEGER)').run(); }
function clean(x) {
  const out = { active: null, templates: {} };
  if (!x || typeof x !== 'object') return out;
  const t = x.templates && typeof x.templates === 'object' ? x.templates : {};
  for (const [name, v] of Object.entries(t).slice(0, MAX_T)) {
    const n = String(name).replace(/[<>]/g, '').trim().slice(0, 30); if (!n || !v || typeof v !== 'object' || !v.it || typeof v.it !== 'object') continue;
    const it = {}; for (const [k, q] of Object.entries(v.it)) if (/^[a-z]{2,12}$/.test(k) && q && ['x', 'y', 'w', 'h'].every(p => Number.isFinite(q[p]))) it[k] = { x: q.x | 0, y: q.y | 0, w: q.w | 0, h: q.h | 0 };
    out.templates[n] = { it, rh: Number.isFinite(v.rh) ? Math.max(10, Math.min(60, v.rh | 0)) : 34, z: Number.isFinite(v.z) ? Math.max(.45, Math.min(1.4, +v.z)) : 1 };
  }
  if (typeof x.active === 'string' && (out.templates[x.active] || x.active === '__d2' || x.active === '__d3')) out.active = x.active; // our Default 2 / 3
  return out;
}
export async function onRequestGet(context) {
  const u = await currentUser(context); if (!u) return json({ error: 'signin' }, 401);
  const d = await db(context.env); await table(d);
  const r = await d.prepare('SELECT dash FROM user_prefs WHERE uid = ?').bind(u.id).first();
  let dash = null; try { dash = r && r.dash ? JSON.parse(r.dash) : null; } catch { dash = null; }
  return json({ dash: clean(dash) });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const u = await currentUser(context); if (!u) return json({ error: 'signin' }, 401);
  const body = await request.text(); if (body.length > MAX_BYTES) return json({ error: 'big' }, 413);
  let x; try { x = JSON.parse(body); } catch { return json({ error: 'bad' }, 400); }
  const dash = clean(x.dash);
  const d = await db(env); await table(d);
  await d.prepare('INSERT INTO user_prefs (uid, dash, at) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET dash = excluded.dash, at = excluded.at').bind(u.id, JSON.stringify(dash), Math.floor(Date.now() / 1000)).run();
  return json({ ok: true, dash });
}
