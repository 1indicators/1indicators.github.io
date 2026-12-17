// Member Zone > Live: the YouTube Live stream on the site (J 4:33pm ET 13 Dec).
// GET  /api/live  -> { live, video } for ALL-ACCESS members. Finds the channel's live video on its own
//                    (youtube.com/channel/<id>/live), or uses a video an admin set (for unlisted streams).
// POST /api/live  (admin, JSON { video: url-or-id | '' }) -> sets / clears that video.
import { currentUser, json, db, sameOrigin } from '../_lib.js';
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { staffOf } from '../_staff.js';
import { ytLive, ytInfo } from '../_yt.js';
// Head admin and employees (Team tab) both get the livestream options (J 5:56pm ET 17 Dec)
const canLive = async (env, user) => isAdmin(env, user) || !!(await staffOf(env, user));

const CHANNEL = 'UCze_rstBAOWHfRe3qK07dgw'; // YouTube #1indicators
export const videoId = v => { const s = String(v || '').trim(); const m = /(?:[?&]v=|youtu\.be\/|\/live\/|\/embed\/|\/shorts\/|\/video\/|\/v\/)([\w-]{11})(?![\w-])/.exec(s); return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : null; };

// What the channel's /live page points at right now. Cached 60s.
export async function channelLive(env) {
  const ch = env.YOUTUBE_CHANNEL_ID || CHANNEL, key = new Request('https://cache.1indicators/ytlive/' + ch);
  const c = typeof caches !== 'undefined' ? caches.default : null;
  if (c) { const hit = await c.match(key); if (hit) return hit.json(); }
  let out = { live: false, video: null, upcoming: false };
  // connected channel (official API, finds Unlisted too); the /live page scrape is the fallback
  let api = null; try { api = await ytLive(env); } catch { /* fall back */ }
  if (api) out = api;
  else try {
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

// One video's state, read off its watch page (J 11:31am ET 15 Dec: backup streams). Cached 60s per video.
// live | upcoming | ended (was a live stream, now over) | bad (private, removed) | video (a normal upload) | unknown (couldn't check)
export function parseStatus(html) {
  if (/"isLiveNow":true/.test(html)) return 'live';
  // YouTube often answers a server with "Sign in to confirm you're not a bot": that tells us nothing (checked live 15 Dec)
  if (/"playabilityStatus":\{"status":"LOGIN_REQUIRED","reason":"[^"]*bot/.test(html)) return 'unknown';
  if (/"playabilityStatus":\{"status":"UNPLAYABLE","reason":"[^"]*live stream recording/.test(html)) return 'ended';
  if (/"playabilityStatus":\{"status":"(ERROR|LOGIN_REQUIRED|UNPLAYABLE)"/.test(html)) return 'bad';
  if (/"isUpcoming":true/.test(html)) return 'upcoming';
  if (/"isLiveContent":true/.test(html)) return 'ended';
  if (/"isLiveContent":false/.test(html)) return 'video';
  return 'unknown';
}
export async function videoStatus(id) {
  const key = new Request('https://cache.1indicators/ytvid/' + id), c = typeof caches !== 'undefined' ? caches.default : null;
  if (c) { const hit = await c.match(key); if (hit) return (await hit.json()).s; }
  let s = 'unknown';
  try { s = parseStatus(await (await fetch('https://www.youtube.com/watch?v=' + id, { headers: { 'Accept-Language': 'en-US', 'User-Agent': 'Mozilla/5.0' } })).text()); } catch { /* unknown */ }
  if (c) await c.put(key, new Response(JSON.stringify({ s }), { headers: { 'Cache-Control': 'max-age=60', 'Content-Type': 'application/json' } }));
  return s;
}
export const SLOTS = 5;
export const readList = v => { let a; try { a = JSON.parse(v || '[]'); } catch { a = []; } a = Array.isArray(a) ? a.slice(0, SLOTS).map(x => (typeof x === 'string' && /^[\w-]{11}$/.test(x) ? x : null)) : []; while (a.length < SLOTS) a.push(null); return a; };
// Who plays: our own live / the "Show this" link as before; when that link has ENDED (or there is none and we're off),
// the first backup slot that is live right now takes over.
// PRIMARY (J 11:44am ET 15 Dec): a standing link that plays whenever "Show this" is empty. Our own live still comes first,
// and when the primary has ended the backups take over, the same as for a Show this link.
export function pick({ set, mode, own, setStatus, list, primary = null, primaryStatus = null }) {
  if (!set && primary) { const r = pick({ set: primary, mode: 'backup', own, setStatus: primaryStatus, list }); return r.source === 'backup' ? { ...r, source: 'primary' } : r; }
  const off = setStatus === 'ended' || setStatus === 'bad';
  // a backup we KNOW is live wins; else the first one YouTube wouldn't let us check (it is not known to be over)
  const bk = () => { const ok = x => x.id && x.id !== set, b = list.find(x => ok(x) && x.status === 'live') || list.find(x => ok(x) && x.status === 'unknown'); return b ? { live: true, video: b.id, source: 'list', slot: list.indexOf(b) + 1 } : null; };
  // members stream over (J 6:39pm ET 17 Dec): the default link comes back, then any old backups
  const prim = () => primary && primary !== set && primaryStatus !== 'ended' && primaryStatus !== 'bad' ? { live: true, video: primary, source: 'primary' } : null;
  if (set && mode === 'pin') return (off && (prim() || bk())) || { live: true, video: set, source: 'admin' };
  if (own.live) return { ...own, source: 'youtube' };
  if (set) return (off && (prim() || bk())) || { live: true, video: set, source: 'backup' };
  return bk() || { ...own, source: 'youtube' };
}

export async function onRequestGet(context) {
  const { env } = context;
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  const a = await accessFor(env, user);
  const adm = await canLive(env, user);
  if (a.tier < 2 && !adm) return json({ error: 'tier', tier: a.tier }, 403);
  const d = await db(env), get = k => d.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first().then(r => r?.v || null);
  const set = await get('live_video'), mode = (await get('live_mode')) === 'pin' ? 'pin' : 'backup', ids = readList(await get('live_list')), pr0 = await get('live_primary'), primary = pr0 && /^[\w-]{11}$/.test(pr0) ? pr0 : null;
  const ch = env.YOUTUBE_CHANNEL_ID || CHANNEL;
  const [own, setStatus, primaryStatus, ...sts] = await Promise.all([channelLive(env), set ? videoStatus(set) : null, primary ? videoStatus(primary) : null, ...ids.map(id => (id ? videoStatus(id) : null))]);
  const list = ids.map((id, i) => ({ id, status: sts[i] }));
  const extra = adm ? { set, mode, setStatus, list, primary, primaryStatus, ownLive: !!own.live, yt: { ...(await ytInfo(env).catch(() => ({ connected: false }))), error: (await get('yt_error')) || '', head: isAdmin(env, user) } } : {};
  return json({ ...pick({ set, mode, own, setStatus, list, primary, primaryStatus }), admin: adm, channel: ch, ...extra });
}

export async function onRequestPost(context) {
  const { env, request } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const user = await currentUser(context);
  if (!user || !(await canLive(env, user))) return json({ error: 'admin' }, 403);
  const body = await request.json().catch(() => ({}));
  const d = await db(env);
  if (body.mode === 'pin' || body.mode === 'backup') await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_mode', body.mode).run();
  if (body.primary && !videoId(body.primary)) return json({ error: 'badvideo' }, 400);
  if (Array.isArray(body.list)) { // the 5 backup slots, in order; an empty slot stays empty
    const raw = body.list.slice(0, SLOTS), ids = raw.map(x => (String(x || '').trim() ? videoId(x) : null));
    const bad = raw.map((x, i) => (String(x || '').trim() && !ids[i] ? i + 1 : 0)).filter(Boolean);
    if (bad.length) return json({ error: 'badlist', bad }, 400);
    while (ids.length < SLOTS) ids.push(null);
    await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_list', JSON.stringify(ids)).run();
    if (!('video' in body) && !('primary' in body)) return json({ ok: true, list: ids });
  }
  if ('primary' in body) {
    if (!body.primary) { await d.prepare('DELETE FROM settings WHERE k = ?').bind('live_primary').run(); return json({ ok: true, primary: null }); }
    const pid = videoId(body.primary); if (!pid) return json({ error: 'badvideo' }, 400);
    await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_primary', pid).run();
    return json({ ok: true, primary: pid });
  }
  if (!('video' in body)) return json({ ok: true });
  if (!body.video) { await d.prepare('DELETE FROM settings WHERE k = ?').bind('live_video').run(); return json({ ok: true, video: null }); }
  const id = videoId(body.video);
  if (!id) return json({ error: 'badvideo' }, 400);
  await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_video', id).run();
  return json({ ok: true, video: id });
}
