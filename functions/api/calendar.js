// GET/POST /api/calendar -> the Members zone Calendar tab (J 6:14pm ET 15 Dec; open to every tier).
// GET  : { econ: { 'YYYY-MM-DD': [{ t, what, tone, note? }] }, events: [...], admin }
//        econ = the week's economic calendar from each digest, kept by date so past weeks stay on the calendar.
//        Tier 1 gets the event names and times (public facts); the digest's own notes stay ALL-ACCESS.
//        events = what an admin added by hand (stream times, anything else), optionally repeating weekly.
// POST : admins only. { action: 'add', ev } | { action: 'delete', id }
// Market holidays and contract dates are worked out in the browser (assets/calendar.js).
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { currentUser, json, db, sameOrigin } from '../_lib.js';
import { daily } from '../_feeds.js';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const str = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, n);
const iso = d => d.toISOString().slice(0, 10);
const get = async (d, k) => { try { const r = await d.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first(); return r && r.v ? JSON.parse(r.v) : null; } catch { return null; } };
const put = (d, k, v) => d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, JSON.stringify(v)).run();

// "8:30am" -> "08:30"; anything else (all day) -> ""
export function clock(s) {
  const m = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(String(s || '')); if (!m) return '';
  let h = +m[1] % 12; if (/pm/i.test(m[3])) h += 12;
  return String(h).padStart(2, '0') + ':' + (m[2] || '00');
}
// The digest's schedule says "Mon 8:30am": turn the plan day's week into real dates.
export function weekOf(w) {
  if (!w || !Array.isArray(w.schedule) || !/^\d{4}-\d{2}-\d{2}$/.test(w.date || '')) return {};
  const base = new Date(w.date + 'T12:00:00Z');
  let plan = null;
  const m = /(\d{1,2})\s+([A-Za-z]{3})|([A-Za-z]{3})[a-z]*\s+(\d{1,2})/.exec(String(w.planDay || w.scheduleDay || ''));
  if (m) {
    const day = +(m[1] || m[4]), mo = MON.indexOf(String(m[2] || m[3]).toLowerCase());
    if (mo > -1 && day) { plan = new Date(Date.UTC(base.getUTCFullYear(), mo, day, 12)); if (plan < base - 200 * 864e5) plan.setUTCFullYear(plan.getUTCFullYear() + 1); }
  }
  if (!plan || Math.abs(plan - base) > 10 * 864e5) { plan = new Date(base); do plan.setUTCDate(plan.getUTCDate() + 1); while ([0, 6].includes(plan.getUTCDay())); }
  const mon = new Date(plan); mon.setUTCDate(mon.getUTCDate() - ((mon.getUTCDay() + 6) % 7));
  const out = {};
  for (const x of w.schedule.slice(0, 60)) {
    const i = DOW.indexOf(String(x.when || '').slice(0, 3)); if (i < 0) continue;
    const d = new Date(mon); d.setUTCDate(d.getUTCDate() + i);
    const what = str(x.what, 80); if (!what) continue;
    (out[iso(d)] = out[iso(d)] || []).push({ t: clock(x.when), what, tone: ['r', 'a', 'g'].includes(x.tone) ? x.tone : 'g', note: str(x.note, 160) });
  }
  return out;
}
function cleanEv(e) {
  if (!e || typeof e !== 'object') return null;
  const d = str(e.d, 10), what = str(e.what, 80);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !what) return null;
  return { d, t: /^\d{2}:\d{2}$/.test(e.t || '') ? e.t : '', what, note: str(e.note, 200), kind: e.kind === 'stream' ? 'stream' : 'event', rep: e.rep === 'weekly' ? 'weekly' : undefined };
}

async function member(context) {
  const u = await currentUser(context); if (!u) return [null, null, json({ error: 'signin' }, 401)];
  const a = await accessFor(context.env, u, null), adm = isAdmin(context.env, u);
  if (!a.tier && !adm) return [null, null, json({ error: 'members' }, 403)];
  return [u, { tier: adm ? 2 : a.tier, admin: adm }, null];
}
export async function onRequestGet(context) {
  const [, who, no] = await member(context); if (no) return no;
  const d = await db(context.env);
  let econ = (await get(d, 'cal_econ')) || {};
  try { // fold this week's schedule in; past weeks stay
    const dd = await daily(context.env, false), wk = weekOf(dd && dd.web);
    if (Object.keys(wk).length) {
      const next = { ...econ, ...wk }, cut = iso(new Date(Date.now() - 400 * 864e5));
      for (const k of Object.keys(next)) if (k < cut) delete next[k];
      if (JSON.stringify(next) !== JSON.stringify(econ)) { econ = next; await put(d, 'cal_econ', econ); }
    }
  } catch { /* the saved weeks still show */ }
  if (who.tier < 2) econ = Object.fromEntries(Object.entries(econ).map(([k, v]) => [k, v.map(({ note, ...x }) => x)]));
  return json({ econ, events: (await get(d, 'cal_events')) || [], admin: who.admin });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const [, who, no] = await member(context); if (no) return no;
  if (!who.admin) return json({ error: 'admin' }, 403);
  let x; try { x = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const d = await db(env); let evs = (await get(d, 'cal_events')) || [];
  if (x.action === 'delete') evs = evs.filter(e => e.id !== x.id);
  else if (x.action === 'add') {
    const e = cleanEv(x.ev); if (!e) return json({ error: 'event' }, 400);
    if (evs.length >= 300) return json({ error: 'full' }, 400);
    evs.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...e });
  } else return json({ error: 'bad' }, 400);
  await put(d, 'cal_events', evs);
  return json({ ok: true, events: evs });
}
