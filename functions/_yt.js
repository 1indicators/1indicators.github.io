// YouTube channel connection (J 6:43pm ET 17 Dec: "Site signs in to YouTube"). The head admin connects the #1 Indicators
// channel once (/auth/youtube); the refresh token sits in D1 settings yt_refresh. With it the site asks YouTube's official API
// for the channel's live broadcast, Public or Unlisted, so the 8-9 public and 9-11 members streams switch on by themselves.
// Uses the site's Google sign-in app (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) unless YT_CLIENT_ID / YT_CLIENT_SECRET are set.
import { db } from './_lib.js';

export const ytClient = env => ({ id: env.YT_CLIENT_ID || env.GOOGLE_CLIENT_ID, secret: env.YT_CLIENT_SECRET || env.GOOGLE_CLIENT_SECRET });
export const YT_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';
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
