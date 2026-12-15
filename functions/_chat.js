// Discord channels on the website (Members zone > Channels, J 4:24pm ET 13 Dec).
// Read: the 1indi bot reads the channels. Post: one webhook per channel posts under the member's Discord name + picture
// (Discord shows an APP tag). The site only lets a member see or post where their Discord roles let them do it in Discord.
import { db } from './_lib.js';

const API = 'https://discord.com/api/v10';
// p-n-l, payouts, the-pit, trading-vids, then every channel in the TRADES category (new ones show up on their own).
// live-newsfeed 1578239232860749904, quote-of-the-day 1570863868090253554 (J 4:49pm), exclusive-chat 1515934075368636497 (J 4:47pm ET 13 Dec)
// J 4:57pm ET 13 Dec: order quote-of-the-day, exclusive-chat, the-pit, live-newsfeed, trading-vids, p-n-l, payouts; all shown under one "ALL-ACCESS MEMBERS" group
const TOP = '1578340176294453348'; // member-level-ups: first, on its own above ALL-ACCESS MEMBERS (J 4:57pm ET 13 Dec)
const FIXED = [TOP, '1570863868090253554', '1515934075368636497', '1574205190519652472', '1578239232860749904', '1577568163137069146', '1515952641526464662', '1515952519602376735'];
export const FIXED_GROUP = 'ALL-ACCESS MEMBERS';
export const fixedIds = env => new Set(list(env.CHAT_CHANNELS, FIXED).filter(id => id !== TOP));
const CATS = ['1577566715582353559'];
const list = (v, d) => (v ? String(v).split(/[,\s]+/).filter(Boolean) : d);

export const P = { ADMIN: 1n << 3n, VIEW: 1n << 10n, SEND: 1n << 11n, ATTACH: 1n << 15n, HISTORY: 1n << 16n, CONNECT: 1n << 20n };

const bot = env => ({ Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN });
async function cached(key, secs, fn) {
  const c = typeof caches !== 'undefined' ? caches.default : null, k = new Request('https://cache.1indicators/chat/' + key);
  if (c) { const hit = await c.match(k); if (hit) return hit.json(); }
  const v = await fn();
  if (c) await c.put(k, new Response(JSON.stringify(v), { headers: { 'Cache-Control': 'max-age=' + secs, 'Content-Type': 'application/json' } }));
  return v;
}
export async function bust(key) { const c = typeof caches !== 'undefined' ? caches.default : null; if (c) await c.delete(new Request('https://cache.1indicators/chat/' + key)); }
export async function get(env, path) {
  const r = await fetch(API + path, { headers: bot(env) });
  if (!r.ok) throw new Error(`Discord ${path}: ${r.status}`);
  return r.json();
}

export const guildChannels = env => cached('gch', 30, () => get(env, `/guilds/${env.GUILD_ID}/channels`));
export const guildRolesFull = env => cached('groles', 300, () => get(env, `/guilds/${env.GUILD_ID}/roles`));
export const guildMember = (env, id) => cached('mem/' + id, 30, () => get(env, `/guilds/${env.GUILD_ID}/members/${id}`).catch(() => null));

// The chat channels, in order: fixed ones first, then the categories' text channels by position.
export const isAnnounce = c => /announcement/i.test(String(c.name || '').replace(/[^a-z]/gi, ''));
export function pickChannels(env, all) {
  const fixed = list(env.CHAT_CHANNELS, FIXED), cats = list(env.CHAT_CATEGORIES, CATS);
  const text = all.filter(c => c.type === 0 || c.type === 5);
  const out = fixed.map(id => text.find(c => c.id === id)).filter(Boolean);
  // the server's announcements channel goes first, on its own (J 2:06pm ET 14 Dec); found by name, or env CHAT_ANNOUNCE = its id
  const ann = text.find(c => env.CHAT_ANNOUNCE ? c.id === env.CHAT_ANNOUNCE : isAnnounce(c));
  if (ann && !out.includes(ann)) out.unshift(ann);
  const catOrder = id => cats.indexOf(id);
  text.filter(c => cats.includes(c.parent_id) && !fixed.includes(c.id))
    .sort((a, b) => catOrder(a.parent_id) - catOrder(b.parent_id) || a.position - b.position)
    .forEach(c => out.push(c));
  return out;
}

// Voice (and stage) channels this member can see and connect to, in server order (J 12:09pm ET 15 Dec: "Join voice" on the site).
export function voiceChannels(guildId, all, roles, member) {
  const cat = Object.fromEntries(all.filter(c => c.type === 4).map(c => [c.id, c.position]));
  return all.filter(c => c.type === 2 || c.type === 13)
    .filter(c => { const p = permsFor(guildId, roles, member, c); return !!(p & P.VIEW && p & P.CONNECT); })
    .sort((a, b) => (cat[a.parent_id] ?? -1) - (cat[b.parent_id] ?? -1) || a.position - b.position);
}

// Discord's permission maths for one member in one channel.
export function permsFor(guildId, roles, member, channel) {
  if (!member) return 0n;
  const byId = Object.fromEntries(roles.map(r => [r.id, BigInt(r.permissions)]));
  let p = byId[guildId] || 0n;
  for (const r of member.roles || []) p |= byId[r] || 0n;
  if (p & P.ADMIN) return ~0n;
  const ow = channel.permission_overwrites || [], o = id => ow.find(x => x.id === id);
  const ev = o(guildId); if (ev) p = (p & ~BigInt(ev.deny)) | BigInt(ev.allow);
  let a = 0n, d = 0n; for (const r of member.roles || []) { const x = o(r); if (x) { a |= BigInt(x.allow); d |= BigInt(x.deny); } }
  p = (p & ~d) | a;
  const me = o(member.user && member.user.id); if (me) p = (p & ~BigInt(me.deny)) | BigInt(me.allow);
  if (!(p & P.VIEW)) return 0n;
  return p;
}
export const timedOut = m => !!(m && m.communication_disabled_until && Date.parse(m.communication_disabled_until) > Date.now());

const avatarUrl = (a, size = 64) => a.avatar ? `https://cdn.discordapp.com/avatars/${a.id}/${a.avatar}.${a.avatar.startsWith('a_') ? 'gif' : 'png'}?size=${size}`
  : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(a.id) >> 22n) % 6n)}.png`;
export { avatarUrl };

// A Discord message in the shape the page draws.
export function shapeMessage(m, names = {}) {
  const a = m.author || {};
  let text = String(m.content || '');
  for (const u of m.mentions || []) text = text.replace(new RegExp(`<@!?${u.id}>`, 'g'), '@' + (u.global_name || u.username));
  text = text.replace(/<#(\d+)>/g, (x, id) => '#' + (names[id] || 'channel')).replace(/<@&\d+>/g, '@role').replace(/<t:(\d+)(:\w)?>/g, (x, t) => new Date(t * 1000).toISOString());
  const files = (m.attachments || []).map(f => ({ name: f.filename, url: f.url, type: /^image\//.test(f.content_type || '') || /\.(png|jpe?g|gif|webp)$/i.test(f.filename) ? 'image' : /^video\//.test(f.content_type || '') || /\.(mp4|mov|webm)$/i.test(f.filename) ? 'video' : 'file', w: f.width || null, h: f.height || null }));
  const embeds = (m.embeds || []).filter(e => e.title || e.description || e.thumbnail || e.image).slice(0, 2).map(e => ({ title: e.title || null, url: e.url || null, text: e.description ? String(e.description).slice(0, 300) : null,
    img: (e.image && e.image.url) || (e.thumbnail && e.thumbnail.url) || null, video: e.type === 'video' || /youtu/.test(e.url || ''), site: e.provider && e.provider.name || null, color: e.color != null ? '#' + e.color.toString(16).padStart(6, '0') : null }));
  // Website replies (J 5:02pm ET 13 Dec): webhooks can't make real Discord replies, so the post starts with a small line
  // "-# ↪ @name: snippet · [jump](link)" that pings the person; the site shows it like a reply again.
  let wref = null;
  const rm = /^-# ↪ (.+?): (.*?) · \[jump\]\(<?https:\/\/discord\.com\/channels\/\d+\/\d+\/(\d+)>?\)\n?/.exec(text);
  if (rm) { wref = { name: rm[1].replace(/^\*\*|\*\*$/g, '').replace(/^@/, ''), text: rm[2], id: rm[3] }; text = text.slice(rm[0].length); }
  const ref = wref || (m.referenced_message ? { name: m.referenced_message.author ? (m.referenced_message.author.global_name || m.referenced_message.author.username) : '', text: String(m.referenced_message.content || '').slice(0, 90), id: m.referenced_message.id } : null);
  return {
    id: m.id, at: m.timestamp, edited: !!m.edited_timestamp,
    author: { id: a.id, name: a.global_name || a.username || 'Unknown', avatar: a.id ? avatarUrl(a) : null, bot: !!a.bot && !m.webhook_id, app: !!m.webhook_id },
    text, files, embeds, ref,
    reactions: (m.reactions || []).map(r => ({ e: r.emoji.id ? null : r.emoji.name, id: r.emoji.id || null, name: r.emoji.name, anim: !!r.emoji.animated, n: r.count })),
    stickers: (m.sticker_items || []).map(s => s.name),
  };
}

export const readMessages = (env, ch, limit = 50) => cached(`msgs/${ch}/${limit}`, 6, () => get(env, `/channels/${ch}/messages?limit=${limit}`));

// One webhook per channel, made the first time someone posts there and kept in D1.
export async function webhookFor(env, ch, fresh) {
  const d = await db(env), key = 'chat_hook:' + ch;
  if (!fresh) { const v = (await d.prepare('SELECT v FROM settings WHERE k = ?').bind(key).first())?.v; if (v) return JSON.parse(v); }
  const r = await fetch(`${API}/channels/${ch}/webhooks`, { method: 'POST', headers: { ...bot(env), 'Content-Type': 'application/json' }, body: JSON.stringify({ name: '1indicators website' }) });
  if (!r.ok) throw new Error('webhook ' + r.status);
  const w = await r.json(), hook = { id: w.id, token: w.token };
  await d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(key, JSON.stringify(hook)).run();
  return hook;
}

// Webhook names can't contain "discord" or "clyde" and must be 1-80 characters.
export const hookName = n => (String(n || '').replace(/discord/gi, 'D1scord').replace(/clyde/gi, 'Clyd3').trim().slice(0, 80) || 'Member');

// The first line of a website reply (see shapeMessage). Pings the person unless they posted from the site (webhook).
export function replyLine(guild, ch, t) {
  const real = t.author && !t.webhook_id && !t.author.bot;
  const who = real ? `<@${t.author.id}>` : `**${String((t.author && (t.author.global_name || t.author.username)) || 'message').replace(/[*_~`|]/g, '')}**`;
  let snip = String(t.content || '').replace(/^-# ↪ .*\n?/, '').replace(/<a?:(\w+):\d+>/g, ':$1:').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[\r\n]+/g, ' ').replace(/[\[\]()*_~`|>]/g, '').replace(/https?:\/\/\S+/g, 'link').trim();
  if (!snip) snip = (t.attachments || []).length ? 'picture' : '…';
  if (snip.length > 60) snip = snip.slice(0, 59) + '…';
  return { line: `-# ↪ ${who}: ${snip} · [jump](<https://discord.com/channels/${guild}/${ch}/${t.id}>)\n`, ping: real ? t.author.id : null };
}
