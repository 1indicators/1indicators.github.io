// SEND TO YOUTUBE (J 8:38pm ET 17 Dec "i want a send to youtube").
// Cloudflare Stream can't restream a browser (WebRTC) stream, so the lead's Studio tab mixes the program itself
// (assets/ytsend.js: canvas + H.264 + AAC in MPEG-TS pieces) and sends each piece here. This passes it on to
// YouTube's HLS upload (https://developers.google.com/youtube/v3/live/guides/hls-ingestion) with the stream key,
// which only lives in D1 (settings rtc_yt_cid, saved by the head admin in the Studio) and never reaches a browser.
//
// POST /api/ytpush?f=<file name>   body = the .ts piece or the .m3u8 list   -> { ok, status }
import { currentUser, json, db, sameOrigin } from '../_lib.js';
import { isAdmin } from './admin.js';
import { staffOf } from '../_staff.js';

const S = (d, k) => d.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first().then(r => r?.v || null);
const MAX = 12 * 1024 * 1024;

export async function onRequestPost(context) {
  const { env, request } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  const head = isAdmin(env, user);
  if (!head && !(await staffOf(env, user))) return json({ error: 'host' }, 403);
  const d = await db(env);
  // only whoever is leading the stream right now (or the head admin) can send
  let live = null; try { live = JSON.parse((await S(d, 'rtc_live')) || 'null'); } catch { /* none */ }
  if (!head && !(live && live.on && live.hostUid === user.id)) return json({ error: 'notlead' }, 403);
  const cid = await S(d, 'rtc_yt_cid');
  if (!cid) return json({ error: 'nokey' }, 409);
  const f = new URL(request.url).searchParams.get('f') || '';
  if (!/^[A-Za-z0-9_-]{1,60}\.(ts|m3u8)$/.test(f)) return json({ error: 'name' }, 400);
  const body = await request.arrayBuffer();
  if (!body.byteLength || body.byteLength > MAX) return json({ error: 'size' }, 413);
  let res;
  try {
    res = await fetch(`https://a.upload.youtube.com/http_upload_hls?cid=${encodeURIComponent(cid)}&copy=0&file=${f}`, {
      method: 'PUT', body,
      headers: { 'Content-Type': f.endsWith('.ts') ? 'video/mp2t' : 'application/vnd.apple.mpegurl', 'User-Agent': '1indicators / studio / 1' },
    });
  } catch { return json({ ok: false, status: 0 }, 502); }
  if (f.endsWith('.ts') && (res.status === 200 || res.status === 202) && live && live.started) await d.prepare('UPDATE rtc_stats SET yt_secs = yt_secs + 2 WHERE sid = ?').bind(live.started).run().catch(() => {}); /* stream stats: minutes sent to YouTube */
  // 200 ok, 202 = piece arrived before its list (fine), 401 = the key is wrong or expired
  return json({ ok: res.status === 200 || res.status === 202, status: res.status }, res.status >= 500 ? 502 : 200);
}
