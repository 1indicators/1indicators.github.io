// GET/POST /api/prefs -> the signed-in member's saved dashboard templates (J 1:51pm ET 14 Dec), kept on the account so they follow
// the member to any device. Also `tools`: the journal / prop tracker settings (tax rate, goals, setups, filters...) so they follow
// the member too (J 8:36pm ET 14 Dec). Shape: { dash: { active: null | name, templates: { name: { it, rh, z } } } }. active null = our default.
import { currentUser, json, db, sameOrigin } from '../_lib.js';

const MAX_T = 12, MAX_BYTES = 24000;
async function table(d) {
  await d.prepare('CREATE TABLE IF NOT EXISTS user_prefs (uid TEXT PRIMARY KEY, dash TEXT, at INTEGER)').run();
  try { await d.prepare('ALTER TABLE user_prefs ADD COLUMN tools TEXT').run(); } catch { /* already there */ }
}
const TOOL_KEY = /^oneind_(jr|prop|tour)_[a-z0-9_-]{1,30}$/, MAX_TOOLS = 300;
export function cleanTools(x, base) {
  const out = {}; const src = { ...(base && typeof base === 'object' ? base : {}), ...(x && typeof x === 'object' ? x : {}) };
  for (const [k, v] of Object.entries(src)) { if (!TOOL_KEY.test(k)) continue; if (v === null) continue; const s = String(v).slice(0, 2000); out[k] = s; if (Object.keys(out).length >= MAX_TOOLS) break; }
  return out;
}
function clean(x) {
  const out = { active: null, templates: {} };
  if (!x || typeof x !== 'object') return out;
  const t = x.templates && typeof x.templates === 'object' ? x.templates : {};
  for (const [name, v] of Object.entries(t).slice(0, MAX_T)) {
    const n = String(name).replace(/[<>]/g, '').trim().slice(0, 30); if (!n || !v || typeof v !== 'object' || !v.it || typeof v.it !== 'object') continue;
    const it = {}; for (const [k, q] of Object.entries(v.it)) if (/^[a-z]{2,12}$/.test(k) && q && ['x', 'y', 'w', 'h'].every(p => Number.isFinite(q[p]))) it[k] = { x: q.x | 0, y: q.y | 0, w: q.w | 0, h: q.h | 0 };
    out.templates[n] = { it, rh: Number.isFinite(v.rh) ? Math.max(10, Math.min(60, v.rh | 0)) : 34, z: Number.isFinite(v.z) ? Math.max(.45, Math.min(1.4, +v.z)) : 1 };
  }
  if (typeof x.active === 'string' && out.templates[x.active]) out.active = x.active;
  return out;
}
export async function onRequestGet(context) {
  const u = await currentUser(context); if (!u) return json({ error: 'signin' }, 401);
  const d = await db(context.env); await table(d);
  const r = await d.prepare('SELECT dash, tools FROM user_prefs WHERE uid = ?').bind(u.id).first();
  let dash = null, tools = null; try { dash = r && r.dash ? JSON.parse(r.dash) : null; } catch { dash = null; } try { tools = r && r.tools ? JSON.parse(r.tools) : null; } catch { tools = null; }
  return json({ dash: clean(dash), tools: cleanTools(tools) });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const u = await currentUser(context); if (!u) return json({ error: 'signin' }, 401);
  const body = await request.text(); if (body.length > MAX_BYTES) return json({ error: 'big' }, 413);
  let x; try { x = JSON.parse(body); } catch { return json({ error: 'bad' }, 400); }
  const d = await db(env); await table(d);
  if (x.tools && typeof x.tools === 'object') { // merge: send only the keys that changed (null removes one)
    const r = await d.prepare('SELECT tools FROM user_prefs WHERE uid = ?').bind(u.id).first(); let cur = {}; try { cur = r && r.tools ? JSON.parse(r.tools) : {}; } catch { cur = {}; }
    const merged = cleanTools(x.tools, cur); for (const [k, v] of Object.entries(x.tools)) if (v === null) delete merged[k];
    const t = JSON.stringify(merged); if (t.length > 60000) return json({ error: 'big' }, 413);
    await d.prepare('INSERT INTO user_prefs (uid, tools, at) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET tools = excluded.tools, at = excluded.at').bind(u.id, t, Math.floor(Date.now() / 1000)).run();
    if (!x.dash) return json({ ok: true });
  }
  const dash = clean(x.dash);
  await d.prepare('INSERT INTO user_prefs (uid, dash, at) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET dash = excluded.dash, at = excluded.at').bind(u.id, JSON.stringify(dash), Math.floor(Date.now() / 1000)).run();
  return json({ ok: true, dash });
}
