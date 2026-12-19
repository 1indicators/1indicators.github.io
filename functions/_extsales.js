// Outside sales (J 12:17pm ET 19 Dec "pull a list and put them into our sales"): members who pay through the
// Discord Server Shop or Whop, and their payments. Kept in D1 only (names and emails never go in the repo).
import { db } from './_lib.js';

export async function extTable(env) {
  const d = await db(env);
  await d.prepare(`CREATE TABLE IF NOT EXISTS ext_members (id INTEGER PRIMARY KEY AUTOINCREMENT, src TEXT NOT NULL, name TEXT, email TEXT, discord TEXT,
    tier INTEGER, amount INTEGER, every TEXT, status TEXT, started INTEGER, renews INTEGER, ended INTEGER, product TEXT, note TEXT, by TEXT, created INTEGER)`).run();
  await d.prepare(`CREATE TABLE IF NOT EXISTS ext_pay (id INTEGER PRIMARY KEY AUTOINCREMENT, mid INTEGER, src TEXT NOT NULL, at INTEGER NOT NULL,
    amount INTEGER NOT NULL, kind TEXT, product TEXT, by TEXT, created INTEGER)`).run();
  return d;
}

export async function extLoad(env) {
  const d = await extTable(env);
  const members = ((await d.prepare('SELECT * FROM ext_members ORDER BY started DESC').bind().all()).results) || [];
  const pays = ((await d.prepare('SELECT * FROM ext_pay ORDER BY at DESC LIMIT 5000').bind().all()).results) || [];
  return { members, pays };
}

const SRC = ['discord', 'whop'];
const day = v => { if (typeof v === 'number') return Math.floor(v); const t = Date.parse(String(v || '') + (/T/.test(String(v)) ? '' : 'T17:00:00Z')); return isNaN(t) ? null : Math.floor(t / 1000); };
const cents = v => Math.round(Number(String(v ?? '').replace(/[$,\s]/g, '')) * 100);
const s = (v, n) => String(v ?? '').trim().slice(0, n) || null;

// one member (+ optional payments [{at, amount, kind}]) from the admin form or the bulk import
export async function extAddOne(d, m, by) {
  const src = SRC.includes(m.src) ? m.src : null; if (!src) throw new Error('Pick Discord or Whop.');
  const name = s(m.name, 80); if (!name) throw new Error('Type a name.');
  const amount = cents(m.amount); if (!(amount >= 0)) throw new Error('Type the price.');
  const tier = Number(m.tier) === 1 ? 1 : 2, every = m.every === 'once' ? 'once' : 'month';
  const status = m.status === 'cancelled' ? 'cancelled' : 'active', started = day(m.started) || Math.floor(Date.now() / 1000), now = Math.floor(Date.now() / 1000);
  const r = await d.prepare(`INSERT INTO ext_members (src, name, email, discord, tier, amount, every, status, started, renews, ended, product, note, by, created)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(src, name, s(m.email, 120), s(m.discord, 60), tier, amount, every, status, started,
    day(m.renews), status === 'cancelled' ? (day(m.ended) || now) : null, s(m.product, 80), s(m.note, 200), by, now).run();
  const mid = r.meta && r.meta.last_row_id;
  let pays = Array.isArray(m.pays) ? m.pays : null;
  if (!pays) pays = [{ at: started, amount: m.amount, kind: every === 'once' ? 'once' : 'new' }]; // the first payment by default
  for (const p of pays.slice(0, 60)) {
    const at = day(p.at), a = cents(p.amount); if (!at || !(a > 0)) continue;
    await d.prepare('INSERT INTO ext_pay (mid, src, at, amount, kind, product, by, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(mid, src, at, a, ['new', 'renewal', 'once'].includes(p.kind) ? p.kind : 'renewal', s(m.product, 80), by, now).run();
  }
  return mid;
}
