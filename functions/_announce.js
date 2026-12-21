// "We're live" post in Discord (J 7:17pm ET 17 Dec, picked "Auto 'We're live' post").
// When our own YouTube stream goes live, the site posts once per stream in the channel picked in
// Admin Portal > Livestream (settings live_dc_ch, live_dc_ping = '' | 'here' | 'everyone').
// Public stream: the YouTube link. Unlisted members stream: only the website link (the Unlisted link stays private).
import { db } from './_lib.js';
import { webhookFor, guildChannels } from './_chat.js';

const SITE = env => (env.SITE_URL || 'https://1indicators.com').replace(/\/$/, '');
const sget = (d, k) => d.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first().then(r => r?.v || null);
const sset = (d, k, v) => d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v).run();

export function liveMessage(env, own, ping, test) {
  const pre = ping === 'everyone' ? '@everyone ' : ping === 'here' ? '@here ' : '';
  const site = SITE(env) + '/members/'; // the Dashboard is the live room (J 19 Dec)
  // J 5:50pm ET 20 Dec "change the stream note for morning stream and night stream": 5am-5pm New York time = Morning Stream, 5pm-5am = Night Stream
  const hr = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' }).format(new Date(Date.now() - 5 * 3600e3)) % 24 /* clock moved back 5h: 5am-5pm = Morning, 5pm-5am = Night (J 5:52pm ET 20 Dec) */, when = hr < 12 ? 'Morning Stream' : 'Night Stream', ic = hr < 12 ? '☀️' : '🌙';
  const content = test
    ? `🧪 Test from the website: "We're live" posts will show up in this channel.`
    : own.privacy === 'unlisted'
      ? `${pre}🔴 **WE'RE LIVE: ${when}** ${ic}\nLevels, live trades and the voice room are open.\nWatch here → ${site}`
      : `${pre}🔴 **WE'RE LIVE ON YOUTUBE: ${when}** ${ic}\nhttps://youtu.be/${own.video}\nALL-ACCESS members: watch on the site with the game plan → <${site}>`;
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
  const d = await db(env); let ch = await sget(d, 'live_dc_ch');
  // J 10:47am ET 21 Dec "have it just be automatic": nothing picked yet (and not switched Off by hand) = the #stream-schedule channel with @everyone
  if (!ch && !(await sget(d, 'live_dc_off'))) { try { const all = await guildChannels(env), c = (all || []).find(x => (x.type === 0 || x.type === 5) && String(x.name || '').toLowerCase().replace(/[^a-z]/g, '') === 'streamschedule');
      if (c) { ch = c.id; await sset(d, 'live_dc_ch', ch); const pr = await d.prepare("SELECT v FROM settings WHERE k = 'live_dc_ping'").first(); if (!pr) await sset(d, 'live_dc_ping', 'everyone'); }
      else await sset(d, 'live_dc_err', 'no #stream-schedule channel found'); } catch (e) { await sset(d, 'live_dc_err', 'channel list: ' + String(e.message || e)).catch(() => {}); } }
  if (!ch) return false;
  await d.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('live_dc_last', '')").run();
  const won = await d.prepare("UPDATE settings SET v = ? WHERE k = 'live_dc_last' AND v <> ?").bind(own.video, own.video).run();
  if (!won.meta || !won.meta.changes) return false;
  // J 5:49pm ET 20 Dec "only one every 12am-12pm and once 12pm-12am", then 5:52pm "once from 5am-5pm and 5pm-5am": one post per half-day, New York time, halves start at 5am and 5pm (slot = date + AM/PM)
  { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(Date.now() - 5 * 3600e3)).map(x => [x.type, x.value]));
    const slot = `${p.year}-${p.month}-${p.day}${+p.hour % 24 < 12 ? 'A' : 'P'}`; await d.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('live_dc_at', '')").run();
    const ok = await d.prepare("UPDATE settings SET v = ? WHERE k = 'live_dc_at' AND v <> ?").bind(slot, slot).run();
    if (!ok.meta || !ok.meta.changes) return false; }
  try { await postToChannel(env, ch, liveMessage(env, own, await sget(d, 'live_dc_ping'))); await sset(d, 'live_dc_err', ''); return true; }
  catch (e) { await sset(d, 'live_dc_err', String(e.message || e)); await sset(d, 'live_dc_at', '').catch(() => {}); /* a failed post does not use up the window: the next Go live tries again */ return false; }
}
