// Who gets into the members area, and at which tier.
// Access the admin set by hand wins outright; otherwise the highest of a website (Stripe) plan or a tier role in Discord
// (covers Whop and Discord Server Shop buyers once their Discord is linked).
import { customerSubs, tierOfPrice } from './_lib.js';

// Discord tier roles from every way to buy. Override with env DISCORD_TIER1_ROLES / DISCORD_TIER2_ROLES (comma lists).
const T1 = ['1570899541170061502', '1581429307136417974']; // Server Shop Tier 1, Whop/website Tier 1
const T2 = ['1570901721549381825', '1524670145463582730']; // Server Shop (managed) Tier 2, Tier 2 ALL-ACCESS
// Staff: the Discord MODERATOR role counts as Tier 2 with nothing to pay (J 4:58am ET 16 Dec). Override with env DISCORD_MOD_ROLES.
const MOD = ['1571236425985298552'];
const list = (v, d) => (v ? String(v).split(/[,\s]+/).filter(Boolean) : d);

// Server Shop roles are handed out by Discord itself; every other tier role on a non-website member came from Whop.
const SHOP = ['1570899541170061502', '1570901721549381825'];
// Roles only Whop hands out (override with env DISCORD_WHOP_ROLES).
const WHOP = ['1581429307136417974'];
// A member's Discord role ids, or null when Discord can't say. Remembered (J 5:50pm ET 17 Dec: Tier 2 from Discord "sometimes
// doesn't show"): Discord rate-limits the bot when many pages ask at once, and a refused answer used to read as "no membership".
// Fresh for 60s; if Discord refuses, the last answer we got (up to a day old) is used instead.
export async function memberRoles(env, discordId) {
  if (!discordId || !env.DISCORD_BOT_TOKEN) return null;
  const ck = new Request('https://roles.cache.1indicators.com/' + discordId), cache = typeof caches !== 'undefined' ? caches.default : null;
  let old = null;
  try { const c = cache && await cache.match(ck); if (c) old = await c.json(); } catch { /* no cache */ }
  let roles = null;
  if (old && Date.now() - old.t < 6e4) roles = old.roles;
  else {
    const ask = () => fetch(`https://discord.com/api/v10/guilds/${env.GUILD_ID}/members/${discordId}`, { headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN } });
    let r = await ask();
    if (r.status === 429) { const w = Math.min(2, Number(r.headers.get('retry-after')) || 1); await new Promise(f => setTimeout(f, w * 1000)); r = await ask(); }
    if (r.ok) roles = (await r.json()).roles || [];
    else if (r.status === 404) roles = []; // not in the server
    else if (old) roles = old.roles; // Discord busy: keep the last answer
    else return null;
    if (r.ok || r.status === 404) try { cache && await cache.put(ck, new Response(JSON.stringify({ t: Date.now(), roles }), { headers: { 'Cache-Control': 'max-age=86400', 'Content-Type': 'application/json' } })); } catch { /* fine */ }
  }
  return roles;
}
// { tier, via } where via is 'discord' (Server Shop) or 'whop': tells the site where that member manages billing.
export async function discordAccess(env, discordId) {
  if (!discordId || !env.DISCORD_BOT_TOKEN) return { tier: 0, via: null };
  const roles = await memberRoles(env, discordId);
  if (!roles) return { tier: 0, via: null };
  const t2 = [...list(env.DISCORD_TIER2_ROLES, T2), env.TIER2_ROLE_ID], t1 = [...list(env.DISCORD_TIER1_ROLES, T1), env.TIER1_ROLE_ID];
  if (!roles.some(x => t2.includes(x)) && roles.some(x => list(env.DISCORD_MOD_ROLES, MOD).includes(x))) return { tier: 2, via: 'staff' };
  const tier = roles.some(x => t2.includes(x)) ? 2 : roles.some(x => t1.includes(x)) ? 1 : 0;
  const mine = roles.filter(x => (tier === 2 ? t2 : t1).includes(x));
  // traced: true only when the role itself proves where they pay (Server Shop roles; the Whop-only Tier 1 role). The main Tier 2
  // role is also handed out by hand, so the admin list shows those as Free access (J 5:57pm ET 17 Dec: Brandon and Cole didn't pay on Whop).
  const shop = mine.some(x => list(env.DISCORD_SHOP_ROLES, SHOP).includes(x));
  return { tier, via: !tier ? null : shop ? 'discord' : 'whop', traced: shop || mine.some(x => list(env.DISCORD_WHOP_ROLES, WHOP).includes(x)) };
}
export async function discordTier(env, discordId) { return (await discordAccess(env, discordId)).tier; }

export async function websiteTier(env, user) {
  if (!user.stripe_customer) return { tier: 0, sub: null };
  const sub = (await customerSubs(env, user.stripe_customer))[0];
  return { tier: sub ? tierOfPrice(env, sub.items.data[0].price.id) : 0, sub };
}

export async function accessFor(env, user, known) {
  const comp = Number(user.comp_tier) || 0;
  // Tier the admin set by hand WINS, up or down, whatever they pay for or hold in Discord (J 2:43am ET 15 Dec). Remove = back to normal.
  if (comp) return { tier: comp, source: 'admin' };
  const web = known || await websiteTier(env, user);
  let disc = 0, via = null;
  if (web.tier < 2 && comp < 2) { try { const d = await discordAccess(env, user.discord_id); disc = d.tier; via = d.via; } catch { /* Discord down: website + comp still count */ } }
  const tier = Math.max(web.tier, comp, disc);
  const source = !tier ? null : web.tier === tier ? 'website' : comp === tier ? 'admin' : 'discord';
  if (source !== 'discord') return { tier, source };
  if (via === 'staff') return { tier, source: 'admin' }; // moderators: shown as access given by the team, no billing links
  // Where this member pays, so the site can send them there to change or cancel.
  const manage = via === 'discord'
    ? { via: 'discord', label: 'Manage on Discord', url: `https://discord.com/channels/${env.GUILD_ID}/shop`, how: 'In Discord: User Settings, then Subscriptions.' }
    : { via: 'whop', label: 'Manage on Whop', url: env.WHOP_MANAGE_URL || 'https://whop.com/@me/settings/orders/', how: 'On Whop: Settings, then Orders, then the ... next to the membership.' };
  return { tier, source, manage };
}

// Discord XP ranks (the level roles the leveling bot hands out), lowest to highest. Matched by role name.
export const LEVELS = [
  [1, 'Paper Hands', '#9aa3ad'], [5, 'Wick Watcher', '#ffd84a'], [10, 'Level Hunter', '#ff8a7a'], [20, 'Sweep Caller', '#ff5a3c'],
  [35, 'Trap Master', '#ff4fd8'], [50, 'Liquidity Lord', '#5ab8ff'], [75, '#1 Bull', '#3fbf3f'], [100, 'King of the Break', '#39ff14'],
];
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
async function guildRoles(env) {
  const key = new Request('https://cache.local/guild-roles/' + env.GUILD_ID);
  const c = typeof caches !== 'undefined' ? caches.default : null;
  const hit = c && await c.match(key);
  if (hit) return hit.json();
  const r = await fetch(`https://discord.com/api/v10/guilds/${env.GUILD_ID}/roles`, { headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN } });
  if (!r.ok) return [];
  const roles = (await r.json()).map(x => ({ id: x.id, name: x.name }));
  if (c) await c.put(key, new Response(JSON.stringify(roles), { headers: { 'Cache-Control': 'max-age=600', 'Content-Type': 'application/json' } }));
  return roles;
}
// Highest XP rank this Discord member holds: { level, name, color, index } or null.
export async function discordLevel(env, discordId) {
  if (!discordId || !env.DISCORD_BOT_TOKEN) return null;
  const rl = await memberRoles(env, discordId);
  if (!rl) return null;
  const mine = new Set(rl);
  const names = (await guildRoles(env)).filter(x => mine.has(x.id)).map(x => norm(x.name));
  let best = null;
  LEVELS.forEach(([level, name, color], index) => { if (names.some(n => n.includes(norm(name)))) best = { level, name, color, index }; });
  // Exact level: the leveling bot (Arcane) posts "<@id> just hit level **N**" in #member-level-ups.
  let exact = null; try { exact = (await exactLevels(env))[discordId] || null; } catch { /* ranks only */ }
  if (exact && (!best || exact >= best.level)) {
    let idx = -1; LEVELS.forEach(([lv], i) => { if (exact >= lv) idx = i; });
    if (!best && idx >= 0) best = { level: LEVELS[idx][0], name: LEVELS[idx][1], color: LEVELS[idx][2], index: idx };
    if (best) best.exact = exact;
  }
  return best;
}
// { discordId: highest level posted } from the level-up channel, newest 1,000 posts, cached 5 minutes.
const LEVELUPS = '1578340176294453348';
export function parseLevelUps(msgs, out = {}, people = null, events = null) {
  for (const m of msgs) {
    const text = [m.content, ...(m.embeds || []).flatMap(e => [e.title, e.description])].filter(Boolean).join(' ');
    const re = /<@!?(\d+)>[^<]*?level\s*\**\s*(\d+)/gi; let x;
    const at = m.timestamp ? Date.parse(m.timestamp) : 0;
    while ((x = re.exec(text))) { const lv = +x[2]; if (!out[x[1]] || lv > out[x[1]]) out[x[1]] = lv; if (events) events.push([x[1], lv, at]); }
    // names for the leaderboard come from the post's mention list (newest post wins)
    if (people) for (const u of m.mentions || []) if (u && u.id && !people[u.id]) people[u.id] = { name: u.global_name || u.username || 'member', avatar: u.avatar || null };
  }
  return out;
}
async function levelUpData(env) {
  const ch = env.LEVELUPS_CHANNEL_ID || LEVELUPS;
  const key = new Request(`https://cache.1indicators/levelups3/${ch}`), cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) { const hit = await cache.match(key); if (hit) return hit.json(); }
  const levels = {}, people = {}, events = []; let before = '';
  for (let page = 0; page < 10; page++) {
    const r = await fetch(`https://discord.com/api/v10/channels/${ch}/messages?limit=100${before ? '&before=' + before : ''}`, { headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN } });
    if (!r.ok) { if (page === 0) throw new Error('levelups ' + r.status); break; }
    const msgs = await r.json(); parseLevelUps(msgs, levels, people, events);
    if (msgs.length < 100) break; before = msgs[msgs.length - 1].id;
  }
  const data = { levels, people, events };
  if (cache) await cache.put(key, new Response(JSON.stringify(data), { headers: { 'Cache-Control': 'max-age=300' } }));
  return data;
}
export async function exactLevels(env) { return (await levelUpData(env)).levels; }
// Leaderboard (J 1:22pm ET 14 Dec): everyone with a level-up post, highest level first.
export async function levelBoard(env) {
  const { levels, people } = await levelUpData(env);
  const rankOf = lv => { let i = -1; LEVELS.forEach(([l], k) => { if (lv >= l) i = k; }); return i; };
  return Object.entries(levels).sort((a, b) => b[1] - a[1]).map(([id, lv], i) => ({ id, pos: i + 1, level: lv, rank: rankOf(lv), name: (people[id] || {}).name || 'member', avatar: (people[id] || {}).avatar || null }));
}
// XP it takes to go from level n to n+1 (Arcane's default curve, the same as MEE6's).
export const xpToNext = n => 5 * n * n + 50 * n + 100;
// Monday 00:00 New York time of the current week, as a UTC ms timestamp.
export function weekStartNY(now = Date.now()) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23', weekday: 'short' });
  const o = Object.fromEntries(f.formatToParts(new Date(now)).map(x => [x.type, x.value]));
  const back = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(o.weekday);
  const sinceMidnight = ((+o.hour * 60 + +o.minute) * 60 + +o.second) * 1000;
  return Math.floor(now / 1000) * 1000 - sinceMidnight - back * 86400000; // DST shift inside the week moves it by an hour at most
}
// Weekly leaderboard (J 1:27pm ET 14 Dec): XP gained since Monday, counted from the level-ups posted this week.
export function weeklyBoard({ levels, people, events }, since) {
  const lvls = {}; // id -> set of levels reached this week
  for (const [id, lv, at] of events || []) if (at >= since) (lvls[id] = lvls[id] || new Set()).add(lv);
  const rankOf = lv => { let i = -1; LEVELS.forEach(([l], k) => { if (lv >= l) i = k; }); return i; };
  return Object.entries(lvls).map(([id, set]) => ({ id, xp: [...set].reduce((t, lv) => t + xpToNext(lv - 1), 0), ups: set.size, level: levels[id] || Math.max(...set) }))
    .sort((a, b) => b.xp - a.xp || b.level - a.level)
    .map((x, i) => ({ ...x, pos: i + 1, rank: rankOf(x.level), name: (people[x.id] || {}).name || 'member', avatar: (people[x.id] || {}).avatar || null }));
}
export async function weekBoard(env) { return weeklyBoard(await levelUpData(env), weekStartNY()); }

// ---- Site XP (J 1:36pm ET 14 Dec): members with only a website username (no Discord linked) earn XP for posts
// from the site's Channels tab, on the same curve and ranks as the Discord level bot. 15-25 XP a post, at most once a minute.
export const XP_MIN = 15, XP_MAX = 25, XP_GAP = 60;
export function levelFromXp(xp) { let n = 0, need = xpToNext(0), left = xp; while (left >= need && n < 200) { left -= need; n++; need = xpToNext(n); } return { n, into: left, need }; }
export function rankFor(n) { let idx = -1; LEVELS.forEach(([lv], i) => { if (n >= lv) idx = i; }); return idx < 0 ? null : { level: LEVELS[idx][0], name: LEVELS[idx][1], color: LEVELS[idx][2], index: idx, exact: n }; }
export async function webXpTable(d) { await d.prepare('CREATE TABLE IF NOT EXISTS web_xp (id TEXT PRIMARY KEY, uid TEXT, xp INTEGER, at INTEGER)').run(); }
// Give XP for one site post (call after the post went through). Returns XP given (0 inside the one-minute gap).
export async function awardWebXp(d, uid, now = Math.floor(Date.now() / 1000)) {
  await webXpTable(d);
  const last = await d.prepare('SELECT MAX(at) AS at FROM web_xp WHERE uid = ?').bind(uid).first();
  if (last && last.at && now - last.at < XP_GAP) return 0;
  const xp = XP_MIN + Math.floor(Math.random() * (XP_MAX - XP_MIN + 1));
  await d.prepare('INSERT INTO web_xp (id, uid, xp, at) VALUES (?, ?, ?, ?)').bind(crypto.randomUUID(), uid, xp, now).run();
  return xp;
}
// Level of a site-only member: same shape as discordLevel (+ xp, into, need), or null below level 1.
export async function webLevel(d, uid) {
  await webXpTable(d);
  const r = await d.prepare('SELECT COALESCE(SUM(xp),0) AS xp FROM web_xp WHERE uid = ?').bind(uid).first();
  const xp = r ? r.xp : 0, L = levelFromXp(xp), rk = rankFor(L.n);
  return rk ? { ...rk, site: true, xp, into: L.into, need: L.need } : null;
}
// Site-only members for the leaderboards: [{ id:'w<uid>', level, xp (all time), week (since), name, avatar:null }]
export async function webBoard(d, since) {
  await webXpTable(d);
  const rows = (await d.prepare(`SELECT x.uid AS uid, SUM(x.xp) AS xp, SUM(CASE WHEN x.at >= ? THEN x.xp ELSE 0 END) AS week, u.web_name AS name
    FROM web_xp x JOIN users u ON u.id = x.uid WHERE u.discord_id IS NULL OR u.discord_id = '' GROUP BY x.uid`).bind(Math.floor(since / 1000)).all()).results || [];
  return rows.map(r => ({ id: 'w' + r.uid, uid: r.uid, level: levelFromXp(r.xp).n, xp: r.xp, week: r.week, name: (r.name || 'member') + ' · web', avatar: null }));
}
