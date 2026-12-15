// GET/POST /api/recaps -> the Members zone Recaps tab (J 6:14pm ET 15 Dec; open to every tier).
// GET  : { videos: [{ id, title, at, kind: 'recap' | 'short' | 'video' }], admin }
//        Read from the channel's own public upload feed (YouTube's RSS, the newest 15 uploads) every 15 minutes and
//        kept in D1 settings 'recaps', so the list grows over time. Only public uploads are in that feed.
// POST : admins only. { action: 'add', url } (an older video, title read from YouTube's oEmbed) | { action: 'hide' | 'show', id }
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { currentUser, json, db, sameOrigin } from '../_lib.js';

const CHANNEL = 'UCze_rstBAOWHfRe3qK07dgw'; // YouTube #1indicators
const EVERY = 15 * 60e3, MAX = 400;
const ent = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '').replace(/&gt;/g, '').trim().slice(0, 160);
const kindOf = (title, short) => (short || /#shorts?\b/i.test(title) ? 'short' : /recap/i.test(title) ? 'recap' : 'video');
export const videoId = s => { const m = /(?:v=|youtu\.be\/|\/shorts\/|\/live\/|\/embed\/|\/video\/)([\w-]{11})/.exec(String(s || '')) || /^([\w-]{11})$/.exec(String(s || '').trim()); return m ? m[1] : null; };

export function parseFeed(xml) {
  return String(xml || '').split('<entry>').slice(1).map(e => {
    const id = (/<yt:videoId>([\w-]{11})</.exec(e) || [])[1]; if (!id) return null;
    const title = ent((/<title>([\s\S]*?)<\/title>/.exec(e) || [])[1]), at = Date.parse((/<published>([^<]+)</.exec(e) || [])[1]) || Date.now();
    return { id, title, at, kind: kindOf(title, /<link[^>]+href="[^"]*\/shorts\//.test(e)) };
  }).filter(Boolean);
}
const get = async (d, k) => { try { const r = await d.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first(); return r && r.v ? JSON.parse(r.v) : null; } catch { return null; } };
const put = (d, k, v) => d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, JSON.stringify(v)).run();
const merge = (old, fresh) => { const m = new Map(old.map(v => [v.id, v])); for (const v of fresh) m.set(v.id, { ...m.get(v.id), ...v }); return [...m.values()].sort((a, b) => b.at - a.at).slice(0, MAX); };

async function member(context) {
  const u = await currentUser(context); if (!u) return [null, json({ error: 'signin' }, 401)];
  const a = await accessFor(context.env, u, null), adm = isAdmin(context.env, u);
  if (!a.tier && !adm) return [null, json({ error: 'members' }, 403)];
  return [{ admin: adm }, null];
}
export async function onRequestGet(context) {
  const [who, no] = await member(context); if (no) return no;
  const d = await db(context.env);
  let s = (await get(d, 'recaps')) || { at: 0, v: [], hide: [] }, feed = null;
  if (Date.now() - (s.at || 0) > EVERY) {
    try {
      const r = await fetch('https://www.youtube.com/feeds/videos.xml?channel_id=' + CHANNEL, { headers: { Accept: 'application/atom+xml' } });
      feed = r.ok; if (r.ok) s.v = merge(s.v || [], parseFeed(await r.text()));
    } catch { feed = false; }
    s.at = Date.now(); s.feed = feed;
    try { await put(d, 'recaps', s); } catch { /* shows what we have */ }
  }
  const hide = new Set(s.hide || []);
  return json({ videos: (s.v || []).filter(v => who.admin || !hide.has(v.id)).map(v => ({ ...v, hidden: hide.has(v.id) || undefined })), admin: who.admin, feed: who.admin ? s.feed : undefined });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const [who, no] = await member(context); if (no) return no;
  if (!who.admin) return json({ error: 'admin' }, 403);
  let x; try { x = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const d = await db(env), s = (await get(d, 'recaps')) || { at: 0, v: [], hide: [] };
  if (x.action === 'hide' || x.action === 'show') {
    const id = videoId(x.id); if (!id) return json({ error: 'video' }, 400);
    s.hide = (s.hide || []).filter(h => h !== id); if (x.action === 'hide') s.hide.push(id);
  } else if (x.action === 'add') {
    const id = videoId(x.url); if (!id) return json({ error: 'video' }, 400);
    let title = ent(x.title);
    if (!title) try { // YouTube's public oEmbed gives the title for a link
      const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id));
      if (r.ok) title = ent((await r.json()).title);
    } catch { /* falls back below */ }
    const short = /\/shorts\//.test(String(x.url));
    s.v = merge(s.v || [], [{ id, title: title || 'Video', at: Date.parse(x.date) || Date.now(), kind: x.kind === 'recap' || x.kind === 'short' || x.kind === 'video' ? x.kind : kindOf(title, short) }]);
  } else return json({ error: 'bad' }, 400);
  await put(d, 'recaps', s);
  return json({ ok: true });
}
