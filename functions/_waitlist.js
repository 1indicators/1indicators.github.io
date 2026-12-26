// Website waitlist (J 8:41pm ET 15 Dec): the public launch is Jan 1 2027 (J 11:41am ET 17 Dec). Until J accepts someone by hand, the website
// checkout sends them to /waitlist/ instead of paying. D1 table waitlist: one row per site account.
// J 8:42pm: they save a card when they join (Stripe Checkout in setup mode) and are charged only when J accepts them
// (the subscription is made then, on the saved card). status 'card' (no card yet) | 'wait' | 'ok' | 'no'. Settings key 'waitlist_on' ("0" = off, anything else / missing = on).
import { db } from './_lib.js';

let ready = false;
export async function wlTable(env) {
  const d = await db(env);
  if (!ready) {
    await d.prepare(`CREATE TABLE IF NOT EXISTS waitlist (uid TEXT PRIMARY KEY, created INTEGER NOT NULL, tier INTEGER, tv TEXT,
      heard TEXT, status TEXT NOT NULL, decided_at INTEGER, decided_by TEXT, mailed INTEGER, pm TEXT, sub TEXT, code TEXT)`).run();
    ready = true;
  }
  return d;
}
export async function wlOn(env) {
  try { const r = await (await db(env)).prepare("SELECT v FROM settings WHERE k = 'waitlist_on'").first(); return !r || r.v !== '"0"'; } catch { return true; }
}
export async function wlMine(env, uid) {
  return (await wlTable(env)).prepare('SELECT * FROM waitlist WHERE uid = ?').bind(uid).first();
}
// where someone waiting sits in the line (1 = next)
export async function wlPlace(env, row) {
  if (!row || row.status !== 'wait') return null;
  const r = await (await wlTable(env)).prepare("SELECT COUNT(*) AS n FROM waitlist WHERE status = 'wait' AND created <= ?").bind(row.created).first();
  return r ? r.n : null;
}
export const cleanTv = v => String(v || '').trim().replace(/^@/, '').slice(0, 40);

// A Discord DM from the 1indi bot (used for "You're in"). Fails quietly: DMs can be closed.
export async function discordDM(env, discordId, content) {
  if (!env.DISCORD_BOT_TOKEN || !discordId) return false;
  const h = { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'Content-Type': 'application/json' };
  try {
    const ch = await (await fetch('https://discord.com/api/v10/users/@me/channels', { method: 'POST', headers: h, body: JSON.stringify({ recipient_id: discordId }) })).json();
    if (!ch || !ch.id) return false;
    const r = await fetch(`https://discord.com/api/v10/channels/${ch.id}/messages`, { method: 'POST', headers: h, body: JSON.stringify({ content, allowed_mentions: { parse: [] } }) });
    return r.ok;
  } catch { return false; }
}
