// Employee admins (J 2:07am ET 16 Dec): the head admin (ADMIN_EMAILS) switches on and off which parts of /admin/
// each employee can see. Employees only look, except they can log expenses. They never count as isAdmin anywhere
// else on the site, and only the head admin can add, change or remove them.
// D1 table staff: one row per employee email. perms = JSON {section: 1}.
import { db } from './_lib.js';

export const SECTIONS = ['sales', 'payments', 'expenses', 'queue', 'members', 'codes', 'tools'];

let ready = false;
export async function staffTable(env) {
  const d = await db(env);
  if (!ready) {
    await d.prepare('CREATE TABLE IF NOT EXISTS staff (email TEXT PRIMARY KEY, name TEXT, perms TEXT, active INTEGER NOT NULL DEFAULT 1, created INTEGER, by TEXT)').run();
    ready = true;
  }
  return d;
}
const parse = v => { const o = {}; try { const p = JSON.parse(v || '{}'); for (const k of SECTIONS) if (p && p[k]) o[k] = 1; } catch { /* no sections */ } return o; };

// null when this account isn't a switched-on employee
export async function staffOf(env, user) {
  if (!user || !user.email) return null;
  try {
    const r = await (await staffTable(env)).prepare('SELECT name, perms FROM staff WHERE email = ? AND active = 1').bind(String(user.email).toLowerCase()).first();
    return r ? { name: r.name || '', perms: parse(r.perms) } : null;
  } catch { return null; }
}
export async function staffList(env) {
  const r = await (await staffTable(env)).prepare('SELECT email, name, perms, active, created FROM staff ORDER BY created').bind().all();
  return (r.results || []).map(x => ({ email: x.email, name: x.name || '', perms: parse(x.perms), active: !!x.active, created: x.created }));
}
