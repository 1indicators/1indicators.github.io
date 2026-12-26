import { db as getDb } from './_lib.js';
// Daily content for the members dashboard, read from the Discord channels the bots already post in:
//   #market-digest  -> Prof. Digest PDF + the one-tap inputs link (its key opens the encrypted inputs)
//   #exclusive-chat -> Market Maker audio (market-overview-YYYY-MM-DD.mp3)
//   #all-alerts     -> RADAR alerts from TradingView
// Channel ids can be overridden with env DIGEST_CHANNEL_ID, AUDIO_CHANNEL_ID, ALERTS_CHANNEL_ID.
const DIGEST = '1528697996651401258', AUDIO = '1515934075368636497', ALERTS = '1570865451708186634';
const INPUTS_URL = 'https://jpeezy4197.github.io/copy-inputs/inputs.enc.json';
export const channels = env => ({ digest: env.DIGEST_CHANNEL_ID || DIGEST, audio: env.AUDIO_CHANNEL_ID || AUDIO, alerts: env.ALERTS_CHANNEL_ID || ALERTS });

// Last messages of a channel (newest first). Cached for a minute so page views don't hit Discord each time.
export async function readChannel(env, channelId, limit = 50) {
  const cacheKey = new Request(`https://cache.1indicators/discord/${channelId}/${limit}`);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) { const hit = await cache.match(cacheKey); if (hit) return hit.json(); }
  const r = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages?limit=${limit}`, { headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN } });
  if (!r.ok) throw new Error(`Discord channel ${channelId}: ${r.status}`);
  const msgs = await r.json();
  if (cache) await cache.put(cacheKey, new Response(JSON.stringify(msgs), { headers: { 'Cache-Control': 'max-age=60' } }));
  return msgs;
}

const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function openInputs(key) {
  const r = await fetch(INPUTS_URL + '?t=' + Date.now(), { cf: { cacheTtl: 60 } });
  if (!r.ok) throw new Error('Inputs unavailable');
  const j = await r.json();
  const k = await crypto.subtle.importKey('raw', b64u(key), { name: 'AES-GCM' }, false, ['decrypt']);
  const d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64u(j.iv) }, k, b64u(j.ct))));
  return { date: d.date, block: d.block };
}
// Messages are newest first. Never retry an older link if the latest fails.
export async function digestInputs(messages) {
  for (const message of messages) {
    const match = /copy-inputs\/#k=([A-Za-z0-9_-]+)/.exec(message.content || '');
    if (match) return openInputs(match[1]);
  }
  return null;
}
const dateFromDigest = name => {
  const m = /DIGEST_([A-Za-z]+)-(\d{1,2})-(\d{4})/.exec(name) || [];
  if (m[1]) { const t = new Date(`${m[1]} ${m[2]}, ${m[3]} 12:00 UTC`); if (!isNaN(t)) return t.toISOString().slice(0, 10); }
  const iso = /(\d{4}-\d{2}-\d{2})/.exec(name); return iso ? iso[1] : null;
};

// digest/web/#1DAILY_DIGEST_<Month>-<D>-<YYYY>.json in the voice-bot repo (env DIGEST_REPO overrides), cached 5 min at the edge.
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
async function repoDigest(env, date) {
  const [y, m, d] = date.split('-').map(Number);
  const file = `#1DAILY_DIGEST_${MONTHS[m - 1]}-${d}-${y}.json`;
  const repo = env.DIGEST_REPO || 'jpeezy4197/voice-bot';
  const url = `https://api.github.com/repos/${repo}/contents/digest/web/${encodeURIComponent(file)}?ref=main`;
  const key = new Request('https://cache.local/digest-web/' + date);
  const hit = await caches.default.match(key);
  if (hit) return hit.json();
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github.raw+json', 'User-Agent': '1indicators-site' } });
  if (!r.ok) return null;
  const txt = await r.text();
  await caches.default.put(key, new Response(txt, { headers: { 'Cache-Control': 'max-age=300' } }));
  return JSON.parse(txt);
}

// Newest digest PDF, audio file and inputs. withInputs: also open the inputs (Tier 2 only).
export async function daily(env, withInputs) {
  const ch = channels(env), out = { digest: null, audio: null, inputs: null };
  const dm = await readChannel(env, ch.digest);
  const pdfMsg = dm.find(m => (m.attachments || []).some(a => /\.pdf$/i.test(a.filename)));
  if (pdfMsg) {
    const a = pdfMsg.attachments.find(x => /\.pdf$/i.test(x.filename));
    out.digest = { name: a.filename, date: dateFromDigest(a.filename), posted: pdfMsg.timestamp, url: a.url };
  }
  // The same digest as data (export_web.py), once posted as a .json next to the PDF (older days): the dashboard lays it out itself.
  if (withInputs) {
    const jm = dm.find(m => (m.attachments || []).some(a => /DIGEST.*\.json$/i.test(a.filename)));
    const ja = jm && jm.attachments.find(x => /DIGEST.*\.json$/i.test(x.filename));
    if (ja && (!out.digest || dateFromDigest(ja.filename) === out.digest.date)) {
      try { const w = await (await fetch(ja.url)).json(); if (w && w.v === 1) out.web = w; } catch { /* PDF view stays */ }
    }
    // Or the copy the digest routine commits to the private voice-bot repo (digest/web/), read with env.GITHUB_TOKEN
    if (!out.web && out.digest?.date && env.GITHUB_TOKEN) {
      try { const w = await repoDigest(env, out.digest.date); if (w && w.v === 1) out.web = w; } catch { /* next fallback */ }
    }
    // Or one an admin loaded on the site (admin action digest_web), kept in D1 settings as digest_web:<date>
    if (!out.web && out.digest?.date && env.DB) {
      try {
        const db = await getDb(env);
        const v = (await db.prepare('SELECT v FROM settings WHERE k = ?').bind('digest_web:' + out.digest.date).first())?.v;
        if (v) { const w = JSON.parse(v); if (w && w.v === 1) out.web = w; }
      } catch { /* PDF view stays */ }
    }
  }
  if (withInputs) {
    try { out.inputs = await digestInputs(dm); } catch { out.inputs = null; }
  }
  const am = await readChannel(env, ch.audio);
  const audMsg = am.find(m => (m.attachments || []).some(a => /^market-overview.*\.mp3$/i.test(a.filename)));
  if (audMsg) {
    const a = audMsg.attachments.find(x => /\.mp3$/i.test(x.filename));
    out.audio = { name: a.filename, date: (/(\d{4}-\d{2}-\d{2})/.exec(a.filename) || [])[1] || null, posted: audMsg.timestamp, url: a.url };
  }
  return out;
}

// RADAR alerts: "**ES1!** · 🔴⬇️ FBO sweep · 7084.50"
export async function alerts(env, limit = 30) {
  const msgs = await readChannel(env, channels(env).alerts, 50);
  const out = [];
  for (const m of msgs) {
    const text = [m.content, ...(m.embeds || []).flatMap(e => [e.title, e.description])].filter(Boolean).join(' ').trim();
    if (!text) continue;
    const parts = text.split('·').map(s => s.replace(/\*\*/g, '').trim());
    const sym = (parts[0] || '').replace(/1!$/, '');
    const up = /🟢|⬆️/.test(text), down = /🔴|⬇️/.test(text);
    out.push({ at: m.timestamp, sym: sym.slice(0, 12), dir: up ? 'up' : down ? 'down' : null,
      label: (parts[1] || '').replace(/[🟢🔴⬆️⬇️]/gu, '').trim().slice(0, 60), price: (parts[2] || '').slice(0, 20), raw: parts.length < 3 ? text.slice(0, 120) : null });
    if (out.length >= limit) break;
  }
  return out;
}
