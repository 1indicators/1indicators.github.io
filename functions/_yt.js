// YouTube channel connection (J 6:43pm ET 17 Dec: "Site signs in to YouTube"). The head admin connects the #1 Indicators
// channel once (/auth/youtube); the refresh token sits in D1 settings yt_refresh. With it the site asks YouTube's official API
// for the channel's live broadcast, Public or Unlisted, so the 8-9 public and 9-11 members streams switch on by themselves.
// Uses the site's Google sign-in app (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) unless YT_CLIENT_ID / YT_CLIENT_SECRET are set.
import { db } from './_lib.js';

export const ytClient = env => ({ id: env.YT_CLIENT_ID || env.GOOGLE_CLIENT_ID, secret: env.YT_CLIENT_SECRET || env.GOOGLE_CLIENT_SECRET });
// J 1:39am ET 18 Dec "add a title and description of the youtube from our site to push to it": full youtube scope (manage the channel's
// broadcasts), so the Studio can set the live stream's title and description. A token from before this still reads; pushing needs Reconnect.
export const YT_SCOPE = 'https://www.googleapis.com/auth/youtube';
const get = async (env, k) => ((await (await db(env)).prepare('SELECT v FROM settings WHERE k = ?').bind(k).first()) || {}).v || null;
export const ytSet = async (env, k, v) => (await db(env)).prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v).run();
export const ytInfo = async env => { const r = await get(env, 'yt_refresh'); return r ? { connected: true, channel: await get(env, 'yt_channel_title') } : { connected: false }; };

async function accessToken(env) {
  const refresh = await get(env, 'yt_refresh'); if (!refresh) return null;
  const c = ytClient(env); if (!c.id || !c.secret) return null;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, refresh_token: refresh, grant_type: 'refresh_token' }) });
  if (!r.ok) { if (r.status === 400 || r.status === 401) await ytSet(env, 'yt_error', 'Sign-in expired: connect YouTube again (' + new Date().toISOString().slice(0, 16) + ')'); return null; }
  return (await r.json()).access_token || null;
}

// { live, video, upcoming, privacy } from the connected channel, or null when not connected / YouTube didn't answer.
// A live Public stream wins over a live Unlisted one; with none live, the next upcoming one is reported (not played).
export async function ytLive(env) {
  const tok = await accessToken(env); if (!tok) return null;
  const q = s => fetch('https://www.googleapis.com/youtube/v3/liveBroadcasts?part=id,status&maxResults=10&broadcastType=all&broadcastStatus=' + s, { headers: { Authorization: 'Bearer ' + tok } });
  const r = await q('active'); if (!r.ok) return null;
  const items = ((await r.json()).items || []).filter(x => x.status && x.status.lifeCycleStatus === 'live' && x.status.privacyStatus !== 'private');
  const best = items.find(x => x.status.privacyStatus === 'public') || items[0];
  if (best) return { live: true, video: best.id, upcoming: false, privacy: best.status.privacyStatus };
  return { live: false, video: null, upcoming: false };
}

// Set the title / description of the channel's live (or next upcoming) broadcast. Returns { ok, video } or { error }.
// error 'scope' = the saved sign-in is read-only (connect YouTube again), 'none' = no live or upcoming broadcast, 'conn' = not connected.
export async function ytSetMeta(env, { title, description }) {
  const tok = await accessToken(env); if (!tok) return { error: 'conn' };
  const H = { Authorization: 'Bearer ' + tok };
  let pick = null;
  for (const st of ['active', 'upcoming']) {
    const r = await fetch('https://www.googleapis.com/youtube/v3/liveBroadcasts?part=id,snippet,status&maxResults=10&broadcastType=all&broadcastStatus=' + st, { headers: H });
    if (!r.ok) return { error: r.status === 403 ? 'scope' : 'yt' };
    const items = (await r.json()).items || []; pick = items.find(x => x.status && x.status.lifeCycleStatus === 'live') || items[0]; if (pick) break;
  }
  if (!pick) return { error: 'none' };
  const v = await fetch('https://www.googleapis.com/youtube/v3/videos?part=snippet&id=' + pick.id, { headers: H });
  if (!v.ok) return { error: v.status === 403 ? 'scope' : 'yt' };
  const sn = (((await v.json()).items || [])[0] || {}).snippet; if (!sn) return { error: 'none' };
  const body = { id: pick.id, snippet: { title: (title || sn.title).slice(0, 100), description: description != null ? description.slice(0, 5000) : (sn.description || ''), categoryId: sn.categoryId || '22', tags: sn.tags, defaultLanguage: sn.defaultLanguage } };
  const u = await fetch('https://www.googleapis.com/youtube/v3/videos?part=snippet', { method: 'PUT', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!u.ok) { const t = await u.text(); return { error: u.status === 403 && /scope|insufficient/i.test(t) ? 'scope' : 'yt', why: t.slice(0, 200) }; }
  return { ok: true, video: pick.id, title: body.snippet.title };
}

// YouTube viewers right now (J 1:43am ET 18 Dec "can you add youtube viewers too"): { live, viewers, video } or null. Read-only, 2 quota units.
export async function ytViewers(env) {
  const tok = await accessToken(env); if (!tok) return null;
  const H = { Authorization: 'Bearer ' + tok };
  const r = await fetch('https://www.googleapis.com/youtube/v3/liveBroadcasts?part=id,status&maxResults=10&broadcastType=all&broadcastStatus=active', { headers: H }); if (!r.ok) return null;
  const items = ((await r.json()).items || []).filter(x => x.status && x.status.lifeCycleStatus === 'live'); if (!items.length) return { live: false, viewers: 0 };
  const v = await fetch('https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails&id=' + items.map(x => x.id).join(','), { headers: H }); if (!v.ok) return {live:true,viewers:null,video:items[0].id};
  const rows = (await v.json()).items || [];
  const counts = rows.map(x=>x.liveStreamingDetails?.concurrentViewers);
  const n = rows.length===items.length && counts.every(x=>x!=null && Number.isFinite(+x)) ? counts.reduce((sum,x)=>sum+Number(x),0) : null;
  return { live: true, viewers: n, video: items[0].id };
}
// Public, embeddable completed shows only. Never expose Studio metadata to members.
export async function panelVideo(env, channel, current) {
  const key = new Request('https://cache.1indicators/panel-v1/' + encodeURIComponent(channel) + '/' + (current || 'archive'));
  const cache = typeof caches !== 'undefined' && caches.default;
  const hit = cache && await cache.match(key); if (hit) return hit.json();
  const token = await accessToken(env); if (!token) return {};
  const query = async path => {
    const res = await fetch('https://www.googleapis.com/youtube/v3/' + path, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(4000) });
    return res.ok ? (await res.json()).items || [] : [];
  };
  const result = {};
  if (current) {
    const [clip] = await query('videos?part=liveStreamingDetails,status&id=' + encodeURIComponent(current));
    const info = clip?.liveStreamingDetails;
    if (clip?.status?.privacyStatus !== 'private' && info?.actualStartTime && !info.actualEndTime && info.concurrentViewers != null) result.viewers = Number(info.concurrentViewers);
  } else {
    const shows = await query('liveBroadcasts?part=id,snippet,status&broadcastStatus=completed&broadcastType=all&maxResults=50');
    const ids = shows.filter(s => s.status?.privacyStatus === 'public' && s.snippet?.channelId === channel && s.snippet?.actualEndTime).map(s => s.id);
    if (ids.length) {
      const videos = await query('videos?part=liveStreamingDetails,status,snippet&id=' + ids.join(','));
      result.archive = videos.filter(v => v.status?.privacyStatus === 'public' && v.status.embeddable && v.liveStreamingDetails?.actualEndTime && v.snippet?.channelId === channel)
        .map(v => ({ id:v.id, title:v.snippet.title, ended:v.liveStreamingDetails.actualEndTime })).sort((a,b)=>Date.parse(b.ended)-Date.parse(a.ended));
    }
  }
  if (cache) await cache.put(key,new Response(JSON.stringify(result),{headers:{'Cache-Control':'max-age='+(current ? 45 : 600),'Content-Type':'application/json'}}));
  return result;
}
