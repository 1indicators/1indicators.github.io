// Member Zone > Live: the YouTube Live stream on the site (J 4:33pm ET 13 Dec).
// GET  /api/live  -> { live, video } for ALL-ACCESS members. Finds the channel's live video on its own
//                    (youtube.com/channel/<id>/live), or uses a video an admin set (for unlisted streams).
// POST /api/live  (admin, JSON { video: url-or-id | '' }) -> sets / clears that video.
import { currentUser, json, db, sameOrigin } from '../_lib.js';
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { staffOf } from '../_staff.js';
import { ytLive, ytInfo, panelVideo } from '../_yt.js';
import { announceLive, postToChannel, liveMessage } from '../_announce.js';
import { guildChannels } from '../_chat.js';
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

// STREAM SCHEDULE (J 7:04pm ET 17 Dec "set times where we can set it" + a countdown when we're not live).
// Times are New York time. days: 0 = Sun ... 6 = Sat. Saved in settings live_sched; set in the Admin Portal > Livestream tab.
export const DEF_SCHED = { days: [1, 2, 3, 4, 5], slots: [{ name: 'Public stream', start: '08:00', end: '09:00' }, { name: 'Members stream', start: '09:00', end: '11:00' }] };
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function cleanSched(x) {
  if (!x || typeof x !== 'object') return null;
  const days = [...new Set((Array.isArray(x.days) ? x.days : []).map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort();
  const slots = (Array.isArray(x.slots) ? x.slots : []).slice(0, 6).map(z => ({ name: String(z && z.name || '').trim().slice(0, 40) || 'Livestream', start: String(z && z.start || ''), end: String(z && z.end || '') }));
  if (slots.some(z => !HM.test(z.start) || !HM.test(z.end) || z.end <= z.start)) return null;
  const off = [...new Set((Array.isArray(x.off) ? x.off : []).map(String).filter(d => /^\d{4}-\d\d-\d\d$/.test(d)))].sort().slice(-30);
  return { days, slots: slots.sort((a, b) => a.start < b.start ? -1 : 1), off };
}
const TZ = 'America/New_York';
const etParts = d => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d).map(p => [p.type, p.value]));
// New York wall time -> UTC ms (two passes settle the daylight-saving offset)
export const etToUtc = (y, mo, d, h, mi) => { const want = Date.UTC(y, mo - 1, d, h, mi); let g = want; for (let i = 0; i < 2; i++) { const p = etParts(new Date(g)); g += want - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute); } return g; };
// the next (or current) slot: { name, at, end, on } with ISO times; on = inside the slot right now
export function nextSlot(sc, now = Date.now()) {
  if (!sc || !sc.slots || !sc.slots.length || !sc.days || !sc.days.length) return null;
  const p = etParts(new Date(now)), base = Date.UTC(+p.year, +p.month - 1, +p.day);
  for (let k = 0; k < 15; k++) {
    const dt = new Date(base + k * 864e5), y = dt.getUTCFullYear(), mo = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    if (!sc.days.includes(dt.getUTCDay())) continue;
    if ((sc.off || []).includes(`${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`)) continue;
    for (const z of sc.slots) {
      const [sh, sm] = z.start.split(':').map(Number), [eh, em] = z.end.split(':').map(Number);
      const s = etToUtc(y, mo, d, sh, sm), e = etToUtc(y, mo, d, eh, em);
      if (e > now) return { name: z.name, at: new Date(s).toISOString(), end: new Date(e).toISOString(), on: s <= now };
    }
  }
  return null;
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
  if (own && own.live && context.waitUntil) context.waitUntil(announceLive(env, own).catch(() => {}));
  let sched = null; try { sched = cleanSched(JSON.parse(await get('live_sched') || 'null')); } catch { /* default */ }
  sched = sched || DEF_SCHED;
  let dc = null;
  if (adm) { dc = { ch: await get('live_dc_ch'), ping: (await get('live_dc_ping')) || '', err: (await get('live_dc_err')) || '', chans: [] };
    try { dc.chans = (await guildChannels(env)).filter(c => c.type === 0 || c.type === 5).sort((a, b) => (a.position || 0) - (b.position || 0)).map(c => ({ id: c.id, name: c.name })); } catch { /* list is extra */ } }
  const extra = adm ? { dc, set, mode, setStatus, list, primary, primaryStatus, ownLive: !!own.live, yt: { ...(await ytInfo(env).catch(() => ({ connected: false }))), error: (await get('yt_error')) || '', head: isAdmin(env, user) } } : {};
  // YouTube switch (J 8:09pm ET 17 Dec "have a turn off youtube button"): off = no YouTube player anywhere on the site (streams, members link, default);
  // the Live room from the Studio still plays, and the countdown shows. Settings stay as they are for when it goes back on.
  const ytOff = (await get('yt_off')) === '1';
  const now = ytOff ? { live: false, video: null, source: 'off' } : pick({ set, mode, own, setStatus, list, primary, primaryStatus });
  const panel = {};
  if (!ytOff && new URL(context.request.url).searchParams.has('panel')) {
    const ownShow = now.live && ['youtube','backup','admin'].includes(now.source);
    try {
      const data = ownShow && !adm ? {} : await panelVideo(env,ch,ownShow ? now.video : null).catch(()=>({}));
      if (adm && ownShow && Number.isFinite(data.viewers)) panel.viewers = data.viewers;
      if (!ownShow) {
        const recaps = JSON.parse(await get('recaps') || '{}');
        const hidden = new Set(recaps.hide || []);
        const replay = (data.archive || []).find(v => !hidden.has(v.id) && v.id !== now.video && !/^test(?:\s|$)/i.test(v.title));
        if (replay) panel.replay = replay;
        else {
          const library = (recaps.v || []).filter(v => !hidden.has(v.id) && v.id !== now.video && videoId(v.id) === v.id && v.kind !== 'short' && !/^test(?:\s|$)/i.test(v.title));
          const named = v => /\b(live\s*stream|stream replay|morning breakdown)\b/i.test(v.title);
          const recent = library.filter(named).slice(0,3).concat(library.filter(v=>!named(v) && v.kind === 'video').slice(0,2));
          const status = await Promise.all(recent.map(v => videoStatus(v.id).catch(()=> 'unknown')));
          const last = recent.find((v,i) => status[i] === 'ended' || (named(v) && ['unknown','video'].includes(status[i]) && Number(v.at) < Date.now()-86400000));
          if (last) panel.replay = { id:last.id, title:last.title };
          else { const recap = library.find(v=>v.kind==='recap'); if(recap) panel.recap = {id:recap.id,title:recap.title}; }
        }
      }
    } catch { /* Optional metadata must not interrupt the stream. */ }
  }
  return json({ ...now, ...panel, ytOff, admin: adm, channel: ch, next: nextSlot(sched), sched, ...extra });
}

export async function onRequestPost(context) {
  const { env, request } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const user = await currentUser(context);
  if (!user || !(await canLive(env, user))) return json({ error: 'admin' }, 403);
  const body = await request.json().catch(() => ({}));
  const d = await db(env);
  if (body.dc && typeof body.dc === 'object') { // Discord "We're live" channel (J 7:17pm ET 17 Dec)
    const ch = String(body.dc.ch || ''), ping = ['here', 'everyone'].includes(body.dc.ping) ? body.dc.ping : '';
    if (ch && !/^\d{15,22}$/.test(ch)) return json({ error: 'badch' }, 400);
    if (ch) { await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_dc_ch', ch).run();
      // a stream already running when the channel is picked is not announced late; the next one is
      const now = await channelLive(env).catch(() => null);
      if (now && now.live && now.video) await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_dc_last', now.video).run(); }
    else { await d.prepare('DELETE FROM settings WHERE k = ?').bind('live_dc_ch').run(); await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_dc_off', '1').run(); /* Off picked by hand: the automatic #stream-schedule default stays off */ }
    if (ch) await d.prepare('DELETE FROM settings WHERE k = ?').bind('live_dc_off').run();
    await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_dc_ping', ping).run();
    if (body.dc.test && ch) { try { await postToChannel(env, ch, liveMessage(env, {}, '', true)); } catch (e) { return json({ error: 'dcpost', detail: String(e.message || e) }, 502); } }
    return json({ ok: true });
  }
  if (typeof body.ytOff === 'boolean') {
    if (body.ytOff) await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('yt_off', '1').run();
    else await d.prepare('DELETE FROM settings WHERE k = ?').bind('yt_off').run();
    return json({ ok: true, ytOff: body.ytOff });
  }
  if ('sched' in body) {
    const sc = cleanSched(body.sched); if (!sc) return json({ error: 'badsched' }, 400);
    await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('live_sched', JSON.stringify(sc)).run();
    return json({ ok: true, sched: sc, next: nextSlot(sc) });
  }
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
