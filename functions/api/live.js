// Members zone > Live: the YouTube Live stream on the site (J 4:33pm ET 13 Dec).
// GET  /api/live  -> { live, video } for ALL-ACCESS members. Finds the channel's live video on its own
//                    (youtube.com/channel/<id>/live), or uses a video an admin set (for unlisted streams).
// POST /api/live  (admin, JSON { video: url-or-id | '' }) -> sets / clears that video.
import { currentUser, json, db, sameOrigin } from '../_lib.js';
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';

const CHANNEL = 'UCze_rstBAOWHfRe3qK07dgw'; // YouTube #1indicators
export const videoId = v => { const s = String(v || '').trim(); const m = /(?:[?&]v=|youtu\.be\/|\/live\/|\/embed\/|\/shorts\/|\/video\/|\/v\/)([\w-]{11})(?![\w-])/.exec(s); return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : null; };

// What the channel's /live page points at right now. Cached 60s.
export async function channelLive(env) {
  const ch = env.YOUTUBE_CHANNEL_ID || CHANNEL, key = new Request('https://cache.1indicators/ytlive/' + ch);
  const c = typeof caches !== 'undefined' ? caches.default : null;
  if (c) { const hit = await c.match(key); if (hit) return hit.json(); }
  let out = { live: false, video: null, upcoming: false };
  try {
    const html = await (await fetch(`https://www.youtube.com/channel/${ch}/live`, { headers: { 'Accept-Language': 'en-US', 'User-Agent': 'Mozilla/5.0' } })).text();
    out = parseLive(html);
  } catch { /* stays offline */ }
  if (c) await c.put(key, new Response(JSON.stringify(out), { headers: { 'Cache-Control': 'max-age=60', 'Content-Type': 'application/json' } }));
  return out;
}
export function parseLive(html) {
  const canon = /<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/.exec(html);
  if (!canon) return { live: false, video: null, upcoming: false };
  const live = /"isLiveNow":true/.test(html) || /"isLive":true/.test(html);
  const upcoming = !live && /"isUpcoming":true/.test(html);
  return { live, video: live || upcoming ? canon[1] : null, upcoming };
}

export async function onRequestGet(context) {
  const { env } = context;
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  const a = await accessFor(env, user);
  const adm = isAdmin(env, user);
  if (a.tier < 2 && !adm) return json({ error: 'tier', tier: a.tier }, 403);
  const d = await db(env), get = k => d.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first().then(r => r?.v || null);
  const set = await get('live_video'), mode = (await get('live_mode')) === 'pin' ? 'pin' : 'backup';
  const ch = env.YOUTUBE_CHANNEL_ID || CHANNEL, extra = adm ? { set, mode } : {};
  // pin = the admin's link plays no matter what. backup (J 2:35pm ET 14 Dec) = our own YouTube Live comes first;
  // the admin's link plays whenever ours is off or has ended.
  if (set && mode === 'pin') return json({ live: true, video: set, source: 'admin', admin: adm, channel: ch, ...extra });
  const l = await channelLive(env);
  if (set && !l.live) return json({ live: true, video: set, source: 'backup', admin: adm, channel: ch, ...extra });
  return json({ ...l, source: 'youtube', admin: adm, channel: ch, ...extra });
}

export async function onRequestPost(context) {
  const { env, request } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const user = await currentUser(context);
  if (!isAdmin(env, user)) return json({ error: 'admin' }, 403);
  const body = await request.json().catch(() => ({}));
  const d = await db(env);
  if (body.mode === 'pin' || body.mode === 'backup') await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_mode', body.mode).run();
  if (!('video' in body)) return json({ ok: true });
  if (!body.video) { await d.prepare('DELETE FROM settings WHERE k = ?').bind('live_video').run(); return json({ ok: true, video: null }); }
  const id = videoId(body.video);
  if (!id) return json({ error: 'badvideo' }, 400);
  await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_video', id).run();
  return json({ ok: true, video: id });
}
