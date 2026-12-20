// "We're live" post in Discord (J 7:17pm ET 17 Dec, picked "Auto 'We're live' post").
// When our own YouTube stream goes live, the site posts once per stream in the channel picked in
// Admin Portal > Livestream (settings live_dc_ch, live_dc_ping = '' | 'here' | 'everyone').
// Public stream: the YouTube link. Unlisted members stream: only the website link (the Unlisted link stays private).
import { db } from './_lib.js';
import { webhookFor } from './_chat.js';

const SITE = env => (env.SITE_URL || 'https://1indicators.com').replace(/\/$/, '');
const sget = (d, k) => d.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first().then(r => r?.v || null);
const sset = (d, k, v) => d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v).run();

export function liveMessage(env, own, ping, test) {
  const pre = ping === 'everyone' ? '@everyone ' : ping === 'here' ? '@here ' : '';
  const site = SITE(env) + '/members/'; // the Dashboard is the live room (J 19 Dec)
  const content = test
    ? `🧪 Test from the website: "We're live" posts will show up in this channel.`
    : own.privacy === 'unlisted'
      ? `${pre}🔴 **The members stream is LIVE.**\nALL-ACCESS members, watch it here → ${site}`
      : `${pre}🔴 **#1 Indicators is LIVE on YouTube!**\nhttps://youtu.be/${own.video}\nALL-ACCESS members: watch on the site with the game plan → <${site}>`;
  return { content, username: '#1 Indicators', avatar_url: SITE(env) + '/bull-logo.png', allowed_mentions: { parse: ping ? ['everyone'] : [] } };
}

export async function postToChannel(env, ch, body) {
  let hook = await webhookFor(env, ch);
  const send = h => fetch(`https://discord.com/api/v10/webhooks/${h.id}/${h.token}?wait=true`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let r = await send(hook);
  if (r.status === 404 || r.status === 401) { hook = await webhookFor(env, ch, true); r = await send(hook); } // webhook was deleted in Discord: make a new one
  if (!r.ok) throw new Error('discord ' + r.status);
  return true;
}

// once per stream: the D1 update only "wins" for the first request that sees this video
export async function announceLive(env, own) {
  if (!own || !own.live || !own.video) return false;
  const d = await db(env), ch = await sget(d, 'live_dc_ch');
  if (!ch) return false;
  await d.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('live_dc_last', '')").run();
  const won = await d.prepare("UPDATE settings SET v = ? WHERE k = 'live_dc_last' AND v <> ?").bind(own.video, own.video).run();
  if (!won.meta || !won.meta.changes) return false;
  // J 5:47pm ET 20 Dec "make it only once for every 12 hours": a second stream inside 12 hours of the last post stays quiet
  { const t = Math.floor(Date.now() / 1000); await d.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('live_dc_at', '0')").run();
    const ok = await d.prepare("UPDATE settings SET v = ? WHERE k = 'live_dc_at' AND CAST(v AS INTEGER) <= ?").bind(String(t), t - 12 * 3600).run();
    if (!ok.meta || !ok.meta.changes) return false; }
  try { await postToChannel(env, ch, liveMessage(env, own, await sget(d, 'live_dc_ping'))); await sset(d, 'live_dc_err', ''); return true; }
  catch (e) { await sset(d, 'live_dc_err', String(e.message || e)); return false; }
}
