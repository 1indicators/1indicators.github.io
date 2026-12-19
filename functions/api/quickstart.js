// GET /api/quickstart -> the Discord quickstart for the member's tier, read live from #get-started-here.
// Tier 2 (ALL-ACCESS) reads the green channel, Tier 1 (INDICATORS) the yellow one. Admins can add ?tier=1|2 to preview.
// Override channel ids with env QUICKSTART_T1_CHANNEL_ID / QUICKSTART_T2_CHANNEL_ID.
import { currentUser, json } from '../_lib.js';
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';

const T1 = '1581222653656698881', T2 = '1579657754786795581';

async function api(env, path) {
  const r = await fetch('https://discord.com/api/v10' + path, { headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN } });
  if (!r.ok) throw new Error(`Discord ${path}: ${r.status}`);
  return r.json();
}

// Whole channel, oldest first (cached 5 minutes).
async function wholeChannel(env, id) {
  const key = new Request(`https://cache.1indicators/quickstart/${id}`);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) { const hit = await cache.match(key); if (hit) return hit.json(); }
  let all = [], before = '';
  for (let i = 0; i < 5; i++) {
    const page = await api(env, `/channels/${id}/messages?limit=100${before ? '&before=' + before : ''}`);
    all = all.concat(page);
    if (page.length < 100) break;
    before = page[page.length - 1].id;
  }
  let names = {};
  try { for (const c of await api(env, `/guilds/${env.GUILD_ID}/channels`)) names[c.id] = c.name; } catch { /* names fall back to #channel */ }
  // Mentioned ids that aren't top-level channels (forum posts, threads): look them up one by one.
  const ids = new Set();
  for (const m of all) for (const x of (m.content || '').matchAll(/<#(\d+)>|discord\.com\/channels\/\d+\/(\d+)/g)) ids.add(x[1] || x[2]);
  for (const id of [...ids].filter(i => !names[i]).slice(0, 15)) {
    try { names[id] = (await api(env, `/channels/${id}`)).name; } catch { /* left to the page's fallback */ }
  }
  const out = {
    names,
    msgs: all.reverse().map(m => ({
      id: m.id, content: m.content || '',
      att: (m.attachments || []).map(a => ({ url: a.url, name: a.filename, type: a.content_type || '', w: a.width || 0, h: a.height || 0 })),
    })),
  };
  if (cache) await cache.put(key, new Response(JSON.stringify(out), { headers: { 'Cache-Control': 'max-age=300' } }));
  return out;
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  let { tier } = await accessFor(env, user);
  const want = Number(new URL(request.url).searchParams.get('tier'));
  if ((want === 1 || want === 2) && isAdmin(env, user)) tier = want;
  if (!tier) return json({ error: 'members' }, 403);
  const id = tier >= 2 ? (env.QUICKSTART_T2_CHANNEL_ID || T2) : (env.QUICKSTART_T1_CHANNEL_ID || T1);
  try {
    const d = await wholeChannel(env, id);
    return json({ tier, channel: id, guild: env.GUILD_ID, ...d });
  } catch (e) {
    return json({ tier, error: 'feed', detail: String(e.message || e) }, 502);
  }
}
