// OUR OWN LIVE ROOM (J 7:29pm ET 17 Dec "from the browser site, build it"): a stream sent straight from the browser
// (screen share + camera + mic, with scenes) and a voice room, both through Cloudflare Realtime (SFU), under a second of delay.
// Env (J pastes them in Cloudflare): RTC_APP_ID, RTC_APP_SECRET (Realtime > SFU application).
//
// GET  /api/rtc                     -> { setup, live, voice[], me }   (ALL-ACCESS members + head admin / employees)
// POST /api/rtc { a: ... }          -> see the switch below. Every SFU call goes through here so the app secret stays on the server,
//                                      and a member can only touch the SFU session the server made for them.
import { currentUser, json, db, sameOrigin } from '../_lib.js';
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { staffOf } from '../_staff.js';
import { announceLive } from '../_announce.js';
import { ytSetMeta, ytViewers } from '../_yt.js';

const SFU = 'https://rtc.live.cloudflare.com/v1/apps/';
const VOICE_MAX = 25, STALE = 25; // seconds without a heartbeat = left the room
const canHost = async (env, user) => isAdmin(env, user) || !!(await staffOf(env, user));
const nameOf = u => (u.web_name || u.discord_name || [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Member').slice(0, 40);
const avatarOf = u => u.discord_id && u.discord_avatar ? `https://cdn.discordapp.com/avatars/${u.discord_id}/${u.discord_avatar}.png?size=64` : null;
const SCENES = ['live', 'screen', 'cam', 'brb', 'soon'];
const okName = s => typeof s === 'string' && /^[\w-]{1,64}$/.test(s);
const okMid = s => typeof s === 'string' && /^[\w-]{1,16}$/.test(s);
const okSdp = d => d && (d.type === 'offer' || d.type === 'answer') && typeof d.sdp === 'string' && d.sdp.length < 200000;

export async function sfu(env, path, method = 'POST', body) {
  const r = await fetch(SFU + env.RTC_APP_ID + path, { method, headers: { Authorization: 'Bearer ' + env.RTC_APP_SECRET, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch { /* empty */ }
  if (!r.ok || j.errorCode) throw new Error(j.errorDescription || j.errorCode || 'sfu ' + r.status);
  return j;
}

async function tables(d) {
  await d.prepare('CREATE TABLE IF NOT EXISTS rtc_sess (id TEXT PRIMARY KEY, uid TEXT NOT NULL, at INTEGER NOT NULL)').run();
  await d.prepare(`CREATE TABLE IF NOT EXISTS rtc_voice (uid TEXT PRIMARY KEY, name TEXT, avatar TEXT, sess TEXT, track TEXT, mid TEXT,
    muted INTEGER NOT NULL DEFAULT 0, host_muted INTEGER NOT NULL DEFAULT 0, host INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)`).run();
  await d.prepare('CREATE TABLE IF NOT EXISTS rtc_kick (uid TEXT PRIMARY KEY, until INTEGER NOT NULL)').run();
  await d.prepare('CREATE TABLE IF NOT EXISTS rtc_chat (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, name TEXT, avatar TEXT, text TEXT NOT NULL, host INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)').run();
  await d.prepare('CREATE TABLE IF NOT EXISTS rtc_chat_pic (mid INTEGER PRIMARY KEY, data TEXT NOT NULL)').run(); // pictures in the live chat (J 6:02am ET 19 Dec)
  await d.prepare('CREATE TABLE IF NOT EXISTS rtc_react (mid INTEGER NOT NULL, uid TEXT NOT NULL, name TEXT, emoji TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (mid, uid, emoji))').run();
  await d.prepare('CREATE TABLE IF NOT EXISTS rtc_invite (uid TEXT PRIMARY KEY, name TEXT, at INTEGER NOT NULL)').run();
  await d.prepare('CREATE TABLE IF NOT EXISTS rtc_ask (uid TEXT NOT NULL, kind TEXT NOT NULL, name TEXT, status TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (uid, kind))').run();
  await d.prepare(`CREATE TABLE IF NOT EXISTS rtc_stats (sid INTEGER PRIMARY KEY, title TEXT, host TEXT, started INTEGER NOT NULL, last INTEGER NOT NULL,
    peak INTEGER NOT NULL DEFAULT 0, view_secs INTEGER NOT NULL DEFAULT 0, chat INTEGER NOT NULL DEFAULT 0, voice_peak INTEGER NOT NULL DEFAULT 0, guests_peak INTEGER NOT NULL DEFAULT 0, yt_secs INTEGER NOT NULL DEFAULT 0)`).run();
  await d.prepare('CREATE TABLE IF NOT EXISTS rtc_view (sid INTEGER NOT NULL, uid TEXT NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL, secs INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (sid, uid))').run();
  await d.prepare('CREATE TABLE IF NOT EXISTS rtc_guest (uid TEXT PRIMARY KEY, name TEXT, sess TEXT, tracks TEXT, scr_at INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)').run();
}
const S = (d, k) => d.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first().then(r => r?.v || null);
const setS = (d, k, v) => d.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v).run();
const now = () => Math.floor(Date.now() / 1000);

async function who(context) {
  const { env } = context, user = await currentUser(context);
  if (!user) return { err: json({ error: 'signin' }, 401) };
  const host = await canHost(env, user);
  if (!host) { const a = await accessFor(env, user); if (a.tier < 2) return { err: json({ error: 'tier' }, 403) }; }
  return { user, host };
}
async function liveState(d) { let l = null; try { l = JSON.parse(await S(d, 'rtc_live') || 'null'); } catch { /* none */ } return l; }
const fresh = l => !!(l && l.on && now() - (l.beat || l.v || 0) < 60);
// MULTISTREAM (J 7:59pm ET 17 Dec "give employees access to join the stream ... camera ... pick the corner ... if they stream it would show theirs"):
// the lead (who pressed Go live) + employees who joined as guests. Guests live in their own table so the lead's writes never wipe them.
// Whose screen is the big picture: the lead's pick (layout.pin), else whoever started sharing last. Camera corners: the lead's pick, else the next free corner.
const SHAPES = ['box', 'round', 'circle'], SIZES = ['s', 'm', 'l'];
const num01 = (v, lo, hi) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v * 10) / 10)) : null);
const LAYS = ['auto', 'split', 'focus', 'pip', 'stack', 'grid', 'free'];
// ONE SHARED STUDIO (J 4:02pm ET 20 Dec "its one studio basically not separate"): the desk every host works on together, live or not
// (settings rtc_desk = { scene, title, lay, spos, vert, v, cid, name }), plus who has the Studio open (settings rtc_studio = { uid: { n, at } }).
// CROP per screen (J 5:25pm ET 20 Dec): { 'uid:screen': { x, y, w, h } } as fractions of that screen (what part shows on the stream)
const cropIn = (cur, v) => { const o = { ...(cur || {}) }; if (!v || typeof v !== 'object') return o; for (const [k, c] of Object.entries(v).slice(0, 16)) { const id = String(k).slice(0, 90); if (!/^[^:]+:screen[234]?$/.test(id)) continue;
    if (!c) { delete o[id]; continue; } const n = (t, lo, hi) => (typeof t === 'number' && isFinite(t) ? Math.max(lo, Math.min(hi, Math.round(t * 1000) / 1000)) : null), x = n(c.x, 0, 0.95), y = n(c.y, 0, 0.95), w = n(c.w, 0.05, 1), h = n(c.h, 0.05, 1);
    if (x === null || y === null || w === null || h === null) continue; if (w > 0.995 && h > 0.995) { delete o[id]; continue; } o[id] = { x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y) }; } return Object.fromEntries(Object.entries(o).slice(-16)); };
const ordIn = v => (Array.isArray(v) ? v.slice(0, 16).map(x => String(x).slice(0, 90)).filter(x => /^[^:]+:(screen[234]?|cam)$/.test(x)) : null);
const fracIn = v => { if (!v || typeof v !== 'object') return null; const o = {}; for (const k of ['c', 'c2', 'r']) { if (typeof v[k] === 'number' && isFinite(v[k])) o[k] = Math.max(0.15, Math.min(0.85, Math.round(v[k] * 1000) / 1000)); } return o; }; /* c = top row (or the only) left-right line, c2 = bottom row of the 2x2, r = up-down line */
const deskGet = async d => { try { return JSON.parse((await S(d, 'rtc_desk')) || 'null') || {}; } catch { return {}; } };
// BACKSTAGE (J 4:08pm ET 20 Dec "he doesnt see my stream he sees his own only"): before anyone is live, every host's camera and screens
// are sent to the others in the Studio (settings rtc_room = { uid: { n, s, t, at } }). No mic, so no echo. Members never get this.
const roomList = async d => { let o = {}; try { o = JSON.parse((await S(d, 'rtc_room')) || '{}') || {}; } catch { o = {}; } return o; };
const roomOut = o => Object.entries(o).filter(([, v]) => v.at > now() - 25).map(([uid, v]) => ({ uid, name: v.n, session: v.s, tracks: v.t }));
const studioWho = async (d, user, mark) => { let o = {}; try { o = JSON.parse((await S(d, 'rtc_studio')) || '{}') || {}; } catch { o = {}; } const t = now();
  if (mark && (!o[user.id] || o[user.id].at < t - 8)) { o[user.id] = { n: nameOf(user), at: t }; for (const k of Object.keys(o)) if (o[k].at < t - 120) delete o[k]; await setS(d, 'rtc_studio', JSON.stringify(o)); }
  return Object.entries(o).filter(([, v]) => v.at > t - 25).map(([uid, v]) => ({ uid, name: v.n })); };
const CORNERS = ['br', 'bl', 'tr', 'tl'], GUEST_STALE = 45, GUEST_MAX = 4; // J 8:24pm "up to 4 guests"
// ASK TO JOIN (J 2:36pm ET 20 Dec "if i am already in the stream, my employees can press ask to join and it will alert me. i do not have to ask to join ...
// if you want to share a screen you have to ask me as well"): employees ask the lead (or the head admin answers); the head admin never asks.
// rtc_ask rows: kind join | screen, status wait | ok | no. Cleared when the stream ends or a new one starts.
const ASK_KINDS = ['join', 'screen'];
const askOk = async (d, uid, kind) => !!(await d.prepare("SELECT 1 FROM rtc_ask WHERE uid = ? AND kind = ? AND status = 'ok' AND at > ?").bind(uid, kind, now() - 8 * 3600).first());
// J 3:22pm ET 20 Dec "the employee doesn't have to request to get onto the stream if I'm not on it": asking is only needed while the head admin
// is on the stream, as the lead (live.hostHead) or as a guest (settings rtc_head_guest = last beat).
const headOn = async (d, live) => !!live; /* J 4:00pm ET 20 Dec: ask to join whenever anyone is already live (was: only while the head admin is on) */
const noScreens = t => ({ ...t, screen: null, screen2: null, screen3: null, screen4: null, sys: null });
const invitedOf = async (d, uid) => !!(await d.prepare('SELECT 1 FROM rtc_invite WHERE uid = ? AND at > ?').bind(uid, now() - 3 * 3600).first());
// SITE LIVE CHAT (J 8:22pm "live chat on the right", 8:24pm "a toggle between discord chat and live chat thats only for the site")
async function chatList(d, since) {
  const rows = since > 0 ? (await d.prepare('SELECT id, uid, name, avatar, text, host, at, EXISTS(SELECT 1 FROM rtc_chat_pic p WHERE p.mid = rtc_chat.id) pic FROM rtc_chat WHERE id > ? ORDER BY id LIMIT 100').bind(since).all()).results
    : ((await d.prepare('SELECT id, uid, name, avatar, text, host, at, EXISTS(SELECT 1 FROM rtc_chat_pic p WHERE p.mid = rtc_chat.id) pic FROM rtc_chat ORDER BY id DESC LIMIT 60').all()).results || []).reverse();
  return (rows || []).map(r => ({ id: r.id, uid: r.uid, name: r.name, avatar: r.avatar, text: r.text, host: !!r.host, at: r.at, pic: !!r.pic }));
}
// REACTIONS (J 12:24am ET 18 Dec "be able to give reactions like discord in the live chat"): a fixed emoji set, one of each per person per message,
// click again to take it back. Every chat poll carries the reaction counts for the latest 100 messages.
const REACTS = ['👍', '❤️', '😂', '🔥', '🚀', '💯', '👀', '🎯', '😮', '🙏', '💰', '📈', '📉', '🐂', '🐻', '🤝', '👏', '😭', '💀', '🤑', '✅', '❌', '🟢', '🔴'];
async function rxList(d, uid) {
  const top = await d.prepare('SELECT MAX(id) m FROM rtc_chat').first(); const from = Math.max(0, (top?.m || 0) - 100);
  const rows = (await d.prepare('SELECT mid, emoji, COUNT(*) n, GROUP_CONCAT(name, \', \') names, MAX(uid = ?) mine, MIN(at) a FROM rtc_react WHERE mid > ? GROUP BY mid, emoji ORDER BY mid, a').bind(uid, from).all()).results || [];
  return { from, list: rows.map(r => ({ id: r.mid, e: r.emoji, n: r.n, who: String(r.names || '').slice(0, 300), me: !!r.mine })) };
}
const pickTracks = t => { t = t || {}; const p = k => (okName(t[k]) ? t[k] : null); return { screen: p('screen'), screen2: p('screen2'), screen3: p('screen3'), screen4: p('screen4'), cam: p('cam'), mic: p('mic'), sys: p('sys'), music: p('music') }; };
// up to 4 screens each (J 9:08pm ET 17 Dec "make it possible to share 4 screen"): share ids "uid", "uid#2", "uid#3", "uid#4"
const SCR = ['screen', 'screen2', 'screen3', 'screen4'];
// OVERLAYS (J 9:07pm ET 17 Dec "look at what popular services offer"; StreamYard-style): banner / scrolling ticker, a chat message
// shown on the stream, logo, countdown, brand color. Drawn on every viewer (and in the Studio's YouTube/recording mix).
const ANIMS = ['intro', 'charge', 'target', 'stop', 'aplus', 'rain', 'cta', 'open', 'welive', 'grid', 'onair', 'locked', 'bulllive', 'soaw', 'long', 'short', 'be', 'levels', 'news', 'run', 'green', 'tap', 'breakout', 'reject', 'partial', 'trail', 'flat'];
const BSTY = ['brand', 'dark', 'red', 'gold', 'glass', 'light', 'blue', 'purple', 'neon', 'news'], LOGOP = ['tl', 'tr', 'bl', 'br'], BANP = ['bl', 'bc', 'br', 'tl', 'tc', 'tr'];
const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
function cleanOv(o) {
  const out = {};
  out.banners = Array.isArray(o.banners) ? o.banners.slice(0, 12).map(b => ({ id: str(b && b.id, 12) || Math.random().toString(36).slice(2, 8), text: str(b && b.text, 140), sub: str(b && b.sub, 80) })).filter(b => b.text) : [];
  out.show = o.show && out.banners.some(b => b.id === o.show) ? o.show : null; /* which banner is on screen */
  out.scroll = !!o.scroll; out.style = BSTY.includes(o.style) ? o.style : 'brand';
  out.color = /^#[0-9a-f]{6}$/i.test(o.color || '') ? o.color : '#39ff14';
  for (const prop of ['soonStyle','brbStyle']) out[prop] = Number.isInteger(o[prop]) && o[prop]>=0 && o[prop]<5 ? o[prop] : (prop==='soonStyle'?1:3);
  out.sceneClock = o.sceneClock && ['soon','brb'].includes(o.sceneClock.scene) && Number.isFinite(o.sceneClock.until) && o.sceneClock.until>now() ? {scene:o.sceneClock.scene,until:Math.min(now()+26*3600,Math.floor(o.sceneClock.until))} : null;
  out.logo = !!o.logo; out.logoAt = LOGOP.includes(o.logoAt) ? o.logoAt : 'tr';
  out.names = o.names !== false;
  out.anim = o.anim && typeof o.anim === 'object' && ANIMS.includes(o.anim.k) ? { k: o.anim.k, text: str(o.anim.text, 60), at: +o.anim.at || now() } : null; /* J 10:07pm ET 17 Dec: bull + website animations */
  out.banAt = BANP.includes(o.banAt) ? o.banAt : 'bl'; out.tickAt = o.tickAt === 'top' ? 'top' : 'bottom'; /* J 10:03pm ET 17 Dec: banner spot, ticker speed, logo on banner */
  out.speed = Math.max(1, Math.min(10, Math.round(+o.speed || 5))); out.banLogo = !!o.banLogo;
  /* J 2:42pm ET 20 Dec: drag the banner anywhere on the stream (top-left corner in % of the stream); a preset spot clears it */
  out.tickY = Number.isFinite(+o.tickY) && o.tickY !== null && o.tickY !== '' ? Math.round(Math.max(0, Math.min(96, +o.tickY)) * 10) / 10 : null; /* ticker dragged up/down (% from top) */
  out.banXY = o.banXY && Number.isFinite(+o.banXY.x) && Number.isFinite(+o.banXY.y) ? { x: Math.round(Math.max(0, Math.min(98, +o.banXY.x)) * 10) / 10, y: Math.round(Math.max(0, Math.min(98, +o.banXY.y)) * 10) / 10 } : null;
  /* banner design (J 11:15pm ET 17 Dec "more customization control for the banners like width and text"): 0 width = auto */
  const num = (v, lo, hi, d) => { const n = Math.round(+v); return Number.isFinite(n) && v !== '' && v != null ? Math.max(lo, Math.min(hi, n)) : d; }, hex = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '';
  out.banW = num(o.banW, 0, 96, 0); out.banSz = num(o.banSz, 50, 250, 100); out.banPad = num(o.banPad, 40, 300, 100); out.banRad = num(o.banRad, 0, 40, 10); out.banOp = num(o.banOp, 20, 100, 100);
  out.banFont = ['inter', 'anton', 'mono', 'serif', 'round'].includes(o.banFont) ? o.banFont : 'inter'; out.banAlign = ['left', 'center', 'right'].includes(o.banAlign) ? o.banAlign : 'left';
  out.banTxt = hex(o.banTxt); out.banSub = hex(o.banSub); out.banBg = hex(o.banBg); out.banUp = !!o.banUp; out.banIt = !!o.banIt;
  out.banSubSz = num(o.banSubSz, 50, 200, 100); out.banLs = num(o.banLs, 0, 30, 0); out.banBd = hex(o.banBd); out.banBdw = num(o.banBdw, 0, 8, 0); out.banGlow = !!o.banGlow; out.banShd = o.banShd !== false; out.banAnim = !!o.banAnim;
  out.msg = o.msg && typeof o.msg === 'object' && o.msg.text ? { name: str(o.msg.name, 40), text: str(o.msg.text, 300), at: +o.msg.at || now() } : null;
  /* auto-play animations (J 10:37pm ET 17 Dec "custom set the automations to run at certain times and how often"); the lead's Studio plays them */
  out.auto = Array.isArray(o.auto) ? o.auto.slice(0, 16).filter(a => a && ANIMS.includes(a.k)).map(a => ({ id: str(a.id, 12) || Math.random().toString(36).slice(2, 8), k: a.k, text: str(a.text, 60), mode: a.mode === 'at' ? 'at' : 'every',
    min: Math.max(1, Math.min(240, Math.round(+a.min || 15))), at: /^([01]\d|2[0-3]):[0-5]\d$/.test(a.at || '') ? a.at : '09:30', days: a.days === 'all' ? 'all' : 'wk', on: a.on !== false })) : [];
  out.timer = o.timer && typeof o.timer === 'object' && +o.timer.until > now() ? { until: Math.min(+o.timer.until, now() + 4 * 3600), label: str(o.timer.label, 40) } : null;
  return out;
}
const ovGet = async d => { let o = {}; try { o = JSON.parse((await S(d, 'rtc_ov')) || '{}'); } catch { /* none */ } return cleanOv(o); };
async function liveOut(d, live) {
  if (!fresh(live)) return null;
  await d.prepare('DELETE FROM rtc_guest WHERE at < ?').bind(now() - GUEST_STALE).run();
  const rows = (await d.prepare('SELECT uid, name, sess, tracks, scr_at FROM rtc_guest ORDER BY rowid').all()).results || [];
  const people = [{ uid: live.hostUid || 'host', name: live.host || 'Host', session: live.session, tracks: live.tracks || {}, scrAt: live.scr_at || 0, lead: true }]
    .concat(rows.filter(r => r.uid !== live.hostUid).map(r => { let t = {}; try { t = JSON.parse(r.tracks || '{}'); } catch { /* none */ } return { uid: r.uid, name: r.name, session: r.sess, tracks: pickTracks(t), scrAt: r.scr_at || 0, lead: false }; }));
  const L = live.layout || {}, lc = L.cams || {};
  const split = !!L.split; // J 8:24pm "an option to share both screens": every shared screen side by side
  const grid = !!L.grid; // J 8:52pm "share 2 screens from each person as well as their camera so it would go in a 2x2"
  const sharing = people.filter(p => p.tracks.screen);
  // every screen on stream: "uid" = their first screen, "uid#2" = their second
  const shares = []; people.forEach(p => SCR.forEach((k, i) => { if (p.tracks[k]) shares.push(i ? p.uid + '#' + (i + 1) : p.uid); }));
  const pinOk = L.pin && shares.includes(L.pin) ? L.pin : null;
  const main = pinOk || (sharing.length ? sharing.reduce((a, b) => (b.scrAt > a.scrAt ? b : a)).uid : shares[0] || null);
  const pin = pinOk ? { uid: pinOk } : null;
  // LAYOUTS by how many screens are shared (J 9:01pm ET 17 Dec "have it so how many screen we are sharing have layouts"):
  // auto = one big screen, split = all side by side (3 = row, 4 = 2x2), focus = one big + the rest in a column, pip = one big + the rest small,
  // stack = one above the other, grid = screens and cameras as 4 equal tiles
  let lay = LAYS.includes(L.lay) ? L.lay : grid ? 'grid' : split ? 'split' : 'auto';
  if (lay !== 'grid' && lay !== 'free' && shares.length < 2) lay = 'auto';
  const ordered = main ? [main, ...shares.filter(x => x !== main)] : shares;
  const tiles = []; if (lay === 'grid') people.forEach(p => { [...SCR, 'cam'].forEach(k => { if (p.tracks[k]) tiles.push({ uid: p.uid, k }); }); });
  // SET LAYOUTS KEEP THEIR STRUCTURE (J 5:15pm ET 20 Dec): L.ord = the order of the tiles ('uid:screen', 'uid:screen2', 'uid:cam'), so two can swap places;
  // L.frac = { c, r } where the column and row dividers sit (0.15-0.85), so tiles can be made bigger or smaller
  const ORD = Array.isArray(L.ord) ? L.ord : [], oi = k => { const i = ORD.indexOf(k); return i < 0 ? 999 : i; }, skey = id => { const [u, n] = String(id).split('#'); return u + ':screen' + (n || ''); };
  if (ORD.length) { tiles.sort((a, b) => oi(a.uid + ':' + a.k) - oi(b.uid + ':' + b.k)); shares.sort((a, b) => oi(skey(a)) - oi(skey(b))); ordered.sort((a, b) => oi(skey(a)) - oi(skey(b))); }
  const used = new Set(people.map(p => lc[p.uid] && lc[p.uid].corner).filter(Boolean));
  const cams = people.filter(p => p.tracks.cam).map(p => {
    let c = lc[p.uid] && CORNERS.includes(lc[p.uid].corner) ? lc[p.uid].corner : null;
    if (!c) { c = CORNERS.find(x => !used.has(x)) || 'br'; used.add(c); }
    const o = lc[p.uid] || {}, free = o.free && typeof o.x === 'number' ? { x: o.x, y: o.y, w: o.w, ...(typeof o.h === 'number' ? { h: o.h } : {}) } : null;
    return { uid: p.uid, corner: c, show: o.show !== false, free, shape: SHAPES.includes(o.shape) ? o.shape : 'round', mirror: !!o.mirror, size: SIZES.includes(o.size) ? o.size : 'm' };
  });
  const ov = await ovGet(d);
  return { ...live, headOn: await headOn(d, live), ov, people, main, pin: pin ? pin.uid : null, cams, lay, split: lay === 'split', grid: lay === 'grid', tiles: lay === 'grid' && tiles.length > 1 ? tiles.slice(0, 4) : null, screens: lay === 'auto' || lay === 'grid' ? (main ? [main] : []) : lay === 'free' ? shares.slice(0, 8) : lay === 'split' || lay === 'stack' ? shares.slice(0, 4) : ordered.slice(0, 4),
    mutes: (L.mutes || []).filter(u => people.some(p => p.uid === u)),
    frac: L.frac || null,
    crop: L.crop || null,
    spos: lay === 'free' || lay === 'pip' ? Object.fromEntries(Object.entries(L.spos || {}).filter(([k]) => shares.includes(k))) : null };
}
const L0 = live => (live.layout = live.layout || {});
// VOICE ON STREAM (J 12:53am ET 18 Dec "a toggle to hear all the voice chat in the stream and a toggle per person"): settings rtc_vs {all, on:[uid]}.
// all = everyone in the voice room is heard by the stream's viewers (and in YouTube / the recording); else only the people in on.
async function vsGet(d) { let v = null; try { v = JSON.parse(await S(d, 'rtc_vs') || 'null'); } catch { /* none */ } return { all: !!(v && v.all), on: Array.isArray(v && v.on) ? v.on.filter(x => typeof x === 'string').slice(0, 50) : [] }; }
// Short grants are bound to one socket, one voice session and the configured guild channel.
function bridgeReady(env) {
  return !!(env.VOICE_BRIDGE_KEY?.length>=40 && /^wss:\/\/[a-z0-9.-]+\/voice$/i.test(env.VOICE_BRIDGE_URL||'') && /^\d{15,22}$/.test(env.GUILD_ID||'') && /^\d{15,22}$/.test(env.VOICE_CHANNEL||''));
}
async function bridgeGrant(env,d,uid,b){
  if(!bridgeReady(env))return json({error:'offline'},503);
  if(!/^[a-f0-9]{48}$/.test(b.nonce||'')||!okName(b.session))return json({error:'bad'},400);
  const row=await d.prepare('SELECT muted,host_muted FROM rtc_voice WHERE uid=? AND sess=? AND at>=?').bind(uid,b.session,now()-STALE).first();
  if(!row||row.host_muted)return json({error:'not_in_voice'},403);
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',enc.encode(env.VOICE_BRIDGE_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sign=async text=>btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(text)))));
  const grant=JSON.stringify({nonce:b.nonce,id:await sign('member/'+uid),exp:now()+12,guild:env.GUILD_ID,room:env.VOICE_CHANNEL,speak:!row.muted});
  return json({grant,signature:await sign(grant)});
}
async function voiceList(d, uid) {
  await d.prepare('DELETE FROM rtc_voice WHERE at < ?').bind(now() - STALE).run();
  const rows = (await d.prepare('SELECT uid, name, avatar, sess, track, muted, host_muted, host FROM rtc_voice ORDER BY host DESC, at').all()).results || [];
  return rows.map(r => ({ uid: r.uid, name: r.name, avatar: r.avatar, sess: r.sess, track: r.track, muted: !!r.muted, hostMuted: !!r.host_muted, host: !!r.host, me: r.uid === uid }));
}

// STREAM STATS (J 8:52pm ET 17 Dec "statistics for the stream ... in a livestream tab in the portal with also an overall cost projection").
// A member watching (liveroom.js polls with ?watch=1) is counted at most every 20s, so D1 writes stay low.
const statRow = (d, live) => d.prepare('INSERT OR IGNORE INTO rtc_stats (sid, title, host, started, last) VALUES (?, ?, ?, ?, ?)').bind(live.started, live.title || '', live.host || '', live.started, now()).run();
async function countView(d, live, lo, uid) {
  if (!lo || !live.started || lo.people.some(p => p.uid === uid)) return;
  const sid = live.started, t = now();
  const row = await d.prepare('SELECT last FROM rtc_view WHERE sid = ? AND uid = ?').bind(sid, uid).first();
  let add = 0;
  if (!row) await d.prepare('INSERT INTO rtc_view (sid, uid, first, last, secs) VALUES (?, ?, ?, ?, 0)').bind(sid, uid, t, t).run();
  else { if (t - row.last < 20) return; add = t - row.last <= 45 ? t - row.last : 0; await d.prepare('UPDATE rtc_view SET last = ?, secs = secs + ? WHERE sid = ? AND uid = ?').bind(t, add, sid, uid).run(); }
  await statRow(d, live);
  const n = (await d.prepare('SELECT COUNT(*) n FROM rtc_view WHERE sid = ? AND last > ?').bind(sid, t - 45).first()).n;
  const v = (await d.prepare('SELECT COUNT(*) n FROM rtc_voice').first()).n;
  await d.prepare('UPDATE rtc_stats SET last = ?, view_secs = view_secs + ?, peak = MAX(peak, ?), voice_peak = MAX(voice_peak, ?), guests_peak = MAX(guests_peak, ?) WHERE sid = ?')
    .bind(t, add, n, v, lo.people.length - 1, sid).run();
}
async function statsOut(d) {
  const rows = (await d.prepare(`SELECT s.*, (SELECT COUNT(*) FROM rtc_view v WHERE v.sid = s.sid) viewers FROM rtc_stats s ORDER BY sid DESC LIMIT 60`).all()).results || [];
  return rows.map(r => ({ sid: r.sid, title: r.title, host: r.host, started: r.started, last: r.last, mins: Math.max(0, Math.round((r.last - r.started) / 60)), viewers: r.viewers, peak: r.peak,
    watchMins: Math.round(r.view_secs / 60), chat: r.chat, voicePeak: r.voice_peak, guestsPeak: r.guests_peak, ytMins: Math.round(r.yt_secs / 60) }));
}

export async function onRequestGet(context) {
  const { env } = context, w = await who(context); if (w.err) return w.err;
  const d = await db(env); await tables(d);
  const q = new URL(context.request.url).searchParams;
  if (q.has('stats')) { if (!w.host) return json({ error: 'host' }, 403); return json({ streams: await statsOut(d) }); }
  if (q.has('export')) { if (!w.host) return json({ error: 'host' }, 403); const sid = parseInt(q.get('export'), 10) || 0; const st = await d.prepare('SELECT started, last FROM rtc_stats WHERE sid = ?').bind(sid).first();
    const rows = st ? ((await d.prepare('SELECT name, text, host, at FROM rtc_chat WHERE at >= ? AND at <= ? ORDER BY id').bind(st.started - 600, st.last + 600).all()).results || []) : [];
    return json({ chat: rows }); }
  if (q.has('ytv')) { /* YouTube viewers for the Studio (hosts), asked of YouTube at most every 30 seconds */
    if (!w.host) return json({ error: 'host' }, 403);
    let c = null; try { c = JSON.parse(await S(d, 'rtc_ytv') || 'null'); } catch { /* none */ }
    if (!c || now() - c.at > 30) { const v = await ytViewers(env).catch(() => null); c = { at: now(), ...(v || { live: false, viewers: 0, off: true }) }; await setS(d, 'rtc_ytv', JSON.stringify(c)); }
    return json(c); }
  if (q.has('viewers')) { /* J 11:44pm ET 17 Dec: click "watching" to see who is watching (hosts only) */
    if (!w.host) return json({ error: 'host' }, 403); const raw = await liveState(d); if (!raw || !raw.started) return json({ viewers: [] });
    const rows = (await d.prepare('SELECT v.uid, v.first, v.secs, u.web_name, u.discord_name, u.first_name, u.last_name, u.discord_id, u.discord_avatar FROM rtc_view v LEFT JOIN users u ON u.id = v.uid WHERE v.sid = ? AND v.last > ? ORDER BY v.first').bind(raw.started, now() - 45).all().catch(() => ({ results: [] }))).results || [];
    return json({ viewers: rows.map(r => ({ uid: r.uid, name: nameOf(r), avatar: avatarOf(r), since: r.first, secs: r.secs })) }); }
  if (q.has('chatpic')) { const r = await d.prepare('SELECT data FROM rtc_chat_pic WHERE mid = ?').bind(parseInt(q.get('chatpic'), 10) || 0).first();
    const m = r && /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(r.data); if (!m) return new Response('gone', { status: 404 });
    const bin = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
    return new Response(bin, { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=604800, immutable', 'X-Content-Type-Options': 'nosniff' } }); }
  if (q.has('chat')) return json({ chat: await chatList(d, Math.max(0, parseInt(q.get('chat'), 10) || 0)), rx: await rxList(d, w.user.id), me: { uid: w.user.id, host: w.host } }); /* quick chat poll */
  // a heartbeat from someone in the voice room keeps their seat
  await d.prepare('UPDATE rtc_voice SET at = ? WHERE uid = ?').bind(now(), w.user.id).run();
  // MEMBERS (SITE) SWITCH (J 3:39pm ET 20 Dec): raw.hidden = live, but not shown to members on the site (hosts and invited guests still see it)
  const raw = await liveState(d), liveAll = await liveOut(d, raw), live = liveAll && raw.hidden && !w.host && !(await invitedOf(d, w.user.id)) ? null : liveAll, ytmRaw = w.host ? await S(d, 'rtc_yt_meta') : null;
  // the hosts' vertical look, for members who pick Vertical on a phone (J 5:06pm ET 20 Dec): the look that was changed last
  if (q.has('vlook')) { const dk = await deskGet(d), v = dk.vert || {}; return json({ vlook: v[dk.vertLast] || v.yv || v.tt || v.ig || null }); }
  if (q.has('watch') && live) await countView(d, raw, live, w.user.id).catch(() => {});
  const watching = w.host && live && raw.started ? (await d.prepare('SELECT COUNT(*) n FROM rtc_view WHERE sid = ? AND last > ?').bind(raw.started, now() - 45).first().catch(() => null))?.n ?? null : undefined;
  const head = isAdmin(env, w.user), myAsks = Object.fromEntries((((await d.prepare('SELECT kind, status FROM rtc_ask WHERE uid = ? AND at > ?').bind(w.user.id, now() - 8 * 3600).all()).results) || []).map(r => [r.kind, r.status]));
  const asks = live && (live.hostUid === w.user.id || head) ? ((((await d.prepare("SELECT uid, kind, name, at FROM rtc_ask WHERE status = 'wait' AND at > ? ORDER BY at").bind(now() - 15 * 60).all()).results) || [])) : [];
  return json({ room: w.host && !fresh(raw) ? roomOut(await roomList(d)) : undefined, desk: w.host ? await deskGet(d) : undefined, studio: w.host ? await studioWho(d, w.user, q.has('studio')) : undefined, asks, myAsks, voiceLink:bridgeReady(env)?env.VOICE_BRIDGE_URL:null, setup: !!(env.RTC_APP_ID && env.RTC_APP_SECRET), live, watching, ov: w.host ? await ovGet(d) : undefined, voice: await voiceList(d, w.user.id), vs: await vsGet(d), me: { uid: w.user.id, host: w.host, head: isAdmin(env, w.user), name: nameOf(w.user), lead: !!(live && live.hostUid === w.user.id), guest: !!(live && live.people.some(p => p.uid === w.user.id && !p.lead)), invited: !w.host && await invitedOf(d, w.user.id), yt: w.host ? !!(await S(d, 'rtc_yt_cid')) : undefined, tt: w.host ? !!(await S(d, 'rtc_tt')) : undefined, ig: w.host ? !!(await S(d, 'rtc_ig')) : undefined, yv: w.host ? !!(await S(d, 'rtc_yv')) : undefined, sched: w.host ? (await S(d, 'rtc_sched:' + w.user.id).then(v => { try { return JSON.parse(v || 'null'); } catch { return null; } })) : undefined }, ytm: w.host ? (() => { try { return JSON.parse(ytmRaw || 'null'); } catch { return null; } })() : undefined, invites: w.host ? (((await d.prepare('SELECT uid FROM rtc_invite WHERE at > ?').bind(now() - 3 * 3600).all()).results) || []).map(r => r.uid) : [] });
}

export async function onRequestPost(context) {
  const { env, request } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const w = await who(context); if (w.err) return w.err;
  if (!env.RTC_APP_ID || !env.RTC_APP_SECRET) return json({ error: 'setup' }, 503);
  const b = await request.json().catch(() => ({})), d = await db(env); await tables(d);
  const uid = w.user.id;
  const mine = async s => okName(s) && !!(await d.prepare('SELECT 1 FROM rtc_sess WHERE id = ? AND uid = ?').bind(s, uid).first());
  const kicked = async () => { const k = await d.prepare('SELECT until FROM rtc_kick WHERE uid = ?').bind(uid).first(); return k && k.until > now(); };
  try {
    switch (b.a) {
      case 'session': { // a fresh SFU session that only this account may use
        if (!w.host && await kicked()) return json({ error: 'kicked' }, 403);
        const r = await sfu(env, '/sessions/new');
        await d.prepare('INSERT INTO rtc_sess (id, uid, at) VALUES (?, ?, ?)').bind(r.sessionId, uid, now()).run();
        await d.prepare('DELETE FROM rtc_sess WHERE at < ?').bind(now() - 86400 * 2).run();
        return json({ session: r.sessionId });
      }
      case 'push': { // send our own tracks (the host's stream, or a member's voice)
        if (!(await mine(b.session)) || !okSdp(b.offer) || !Array.isArray(b.tracks) || !b.tracks.length || b.tracks.length > 4) return json({ error: 'bad' }, 400);
        if (!w.host && (await kicked() || (b.tracks.length > 1 && !(await invitedOf(d, uid))))) return json({ error: 'host' }, 403); // members send one mic track, unless the lead put them on stream
        const tracks = b.tracks.map(t => ({ location: 'local', mid: String(t.mid), trackName: String(t.name) }));
        if (tracks.some(t => !okMid(t.mid) || !okName(t.trackName))) return json({ error: 'bad' }, 400);
        const r = await sfu(env, `/sessions/${b.session}/tracks/new`, 'POST', { sessionDescription: b.offer, tracks });
        return json({ answer: r.sessionDescription, tracks: r.tracks });
      }
      case 'pull': { // play someone's tracks: the stream, or the other voices
        if (!(await mine(b.session)) || !Array.isArray(b.tracks) || !b.tracks.length || b.tracks.length > 40) return json({ error: 'bad' }, 400);
        const tracks = b.tracks.map(t => ({ location: 'remote', sessionId: String(t.session), trackName: String(t.name) }));
        if (tracks.some(t => !okName(t.sessionId) || !okName(t.trackName))) return json({ error: 'bad' }, 400);
        const r = await sfu(env, `/sessions/${b.session}/tracks/new`, 'POST', { tracks });
        return json({ offer: r.sessionDescription, renegotiate: !!r.requiresImmediateRenegotiation, tracks: r.tracks });
      }
      case 'answer': {
        if (!(await mine(b.session)) || !okSdp(b.answer)) return json({ error: 'bad' }, 400);
        await sfu(env, `/sessions/${b.session}/renegotiate`, 'PUT', { sessionDescription: b.answer });
        return json({ ok: true });
      }
      case 'close': {
        if (!(await mine(b.session)) || !Array.isArray(b.mids) || !b.mids.length || b.mids.some(m => !okMid(String(m)))) return json({ error: 'bad' }, 400);
        await sfu(env, `/sessions/${b.session}/tracks/close`, 'PUT', { tracks: b.mids.map(m => ({ mid: String(m) })), force: true }).catch(() => null);
        return json({ ok: true });
      }
      // ---- the host's stream ----
      case 'go_live': case 'tracks': {
        if (!w.host) return json({ error: 'host' }, 403);
        if (!(await mine(b.session))) return json({ error: 'bad' }, 400);
        const prev = await liveState(d), was = fresh(prev);
        if (b.a === 'tracks' && was && prev.hostUid && prev.hostUid !== uid) return json({ error: 'notlead' }, 409);
        if (b.a === 'go_live' && was && prev.hostUid && prev.hostUid !== uid && !isAdmin(env, w.user)) return json({ error: 'ask' }, 409); /* employees ask to join instead of taking over */
        const tracks = pickTracks(b.tracks), takeover = b.a === 'go_live' || !was;
        const live = { on: true, session: b.session, tracks, scene: SCENES.includes(b.scene) ? b.scene : (was && prev.scene) || 'live',
          title: String(b.title || (was && prev.title) || 'The Morning Breakdown').slice(0, 80), started: takeover && !(was && prev.hostUid === uid) ? now() : prev.started,
          host: nameOf(w.user), hostUid: uid, hostHead: isAdmin(env, w.user), hidden: b.a === 'go_live' ? b.hidden === true : !!(was && prev.hidden), layout: (was && prev.layout) || {}, scr_at: tracks.screen ? (was && prev.hostUid === uid && prev.tracks && prev.tracks.screen ? prev.scr_at || now() : now()) : 0, v: now(), beat: now() };
        if (b.a === 'go_live') { await d.prepare('DELETE FROM rtc_guest WHERE uid = ?').bind(uid).run(); if (!was) { await d.prepare('DELETE FROM rtc_guest').run(); await d.prepare('DELETE FROM rtc_ask').run(); } }
        await setS(d, 'rtc_live', JSON.stringify(live));
        if (live.started) await statRow(d, live).catch(() => {});
        if (b.a === 'go_live' && !was && !live.hidden && context.waitUntil) context.waitUntil(announceLive(env, { live: true, video: 'room-' + live.started, privacy: 'unlisted' }).catch(() => {})); /* Discord: members stream link (website only) */
        return json({ ok: true, live: await liveOut(d, live) });
      }
      // ---- employees joining the lead's stream ----
      case 'guest': { // join, or send a new set of tracks (employees, or a member the lead invited: J 8:25pm "or we can choose all members")
        if (!w.host && !(await invitedOf(d, uid))) return json({ error: 'host' }, 403);
        if (!(await mine(b.session))) return json({ error: 'bad' }, 400);
        const live = await liveState(d); if (!fresh(live)) return json({ error: 'off' }, 409);
        if (live.hostUid === uid) return json({ error: 'lead' }, 409);
        const head = isAdmin(env, w.user), onNow = !!(await d.prepare('SELECT 1 FROM rtc_guest WHERE uid = ?').bind(uid).first());
        const hOn = await headOn(d, live); if (head) await setS(d, 'rtc_head_guest', String(now()));
        if (!head && hOn && w.host && !onNow && !(await askOk(d, uid, 'join'))) return json({ error: 'ask' }, 403);
        const others = (await d.prepare('SELECT COUNT(*) n FROM rtc_guest WHERE uid <> ? AND at >= ?').bind(uid, now() - GUEST_STALE).first()).n;
        if (others >= GUEST_MAX) return json({ error: 'full' }, 409);
        let tracks = pickTracks(b.tracks), scrAsk = false; const row = await d.prepare('SELECT tracks, scr_at FROM rtc_guest WHERE uid = ?').bind(uid).first();
        if (!head && hOn && (tracks.screen || tracks.screen2 || tracks.screen3 || tracks.screen4) && !(await askOk(d, uid, 'screen'))) { tracks = noScreens(tracks); scrAsk = true; }
        let had = false; try { had = !!(row && JSON.parse(row.tracks || '{}').screen); } catch { /* none */ }
        const scrAt = tracks.screen ? (had ? row.scr_at || now() : now()) : 0;
        await d.prepare(`INSERT INTO rtc_guest (uid, name, sess, tracks, scr_at, at) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(uid) DO UPDATE SET name = excluded.name, sess = excluded.sess, tracks = excluded.tracks, scr_at = excluded.scr_at, at = excluded.at`)
          .bind(uid, nameOf(w.user), b.session, JSON.stringify(tracks), scrAt, now()).run();
        return json({ ok: true, live: await liveOut(d, live), scr: scrAsk ? 'ask' : undefined });
      }
      case 'ask': { // an employee asks the lead to join, or to share a screen
        const live = await liveState(d); if (!fresh(live)) return json({ error: 'off' }, 409);
        if (!ASK_KINDS.includes(b.kind)) return json({ error: 'bad' }, 400);
        if (!w.host && !(await invitedOf(d, uid))) return json({ error: 'host' }, 403);
        const st = isAdmin(env, w.user) || !(await headOn(d, live)) ? 'ok' : 'wait';
        await d.prepare('INSERT INTO rtc_ask (uid, kind, name, status, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(uid, kind) DO UPDATE SET name = excluded.name, status = excluded.status, at = excluded.at')
          .bind(uid, b.kind, nameOf(w.user), st, now()).run();
        return json({ ok: true, status: st });
      }
      case 'ask_cancel': { await d.prepare('DELETE FROM rtc_ask WHERE uid = ? AND kind = ?').bind(uid, String(b.kind || '')).run(); return json({ ok: true }); }
      case 'ask_answer': { // the lead (or the head admin) says yes or not now
        const live = await liveState(d); if (!fresh(live)) return json({ error: 'off' }, 409);
        if (live.hostUid !== uid && !isAdmin(env, w.user)) return json({ error: 'notlead' }, 403);
        const t = String(b.uid || '').slice(0, 64); if (!t || !ASK_KINDS.includes(b.kind)) return json({ error: 'bad' }, 400);
        await d.prepare('UPDATE rtc_ask SET status = ?, at = ? WHERE uid = ? AND kind = ?').bind(b.ok ? 'ok' : 'no', now(), t, b.kind).run();
        return json({ ok: true });
      }
      case 'guest_beat': {
        const live = await liveState(d); if (!fresh(live)) return json({ error: 'off' }, 409);
        const r = await d.prepare('UPDATE rtc_guest SET at = ? WHERE uid = ?').bind(now(), uid).run();
        if (!r.meta || !r.meta.changes) return json({ error: 'removed' }, 409);
        if (isAdmin(env, w.user)) await setS(d, 'rtc_head_guest', String(now()));
        return json({ ok: true });
      }
      case 'guest_leave': {
        await d.prepare('DELETE FROM rtc_guest WHERE uid = ?').bind(uid).run(); if (isAdmin(env, w.user)) await setS(d, 'rtc_head_guest', '0');
        return json({ ok: true });
      }
      case 'invite': case 'uninvite': case 'guest_kick': case 'layout': { // the lead (or the head admin) arranges the stream
        const live = await liveState(d); if (!fresh(live)) return json({ error: 'off' }, 409);
        if (live.hostUid !== uid && !w.host) return json({ error: 'notlead' }, 403); /* J 11:39pm ET 17 Dec: employees get everything in the Studio */
        const t = String(b.uid || '').slice(0, 64);
        if (b.a === 'invite') { const v = await d.prepare('SELECT name FROM rtc_voice WHERE uid = ?').bind(t).first(); if (!t) return json({ error: 'bad' }, 400);
          await d.prepare('INSERT INTO rtc_invite (uid, name, at) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET at = excluded.at').bind(t, v ? v.name : '', now()).run(); return json({ ok: true }); }
        if (b.a === 'uninvite' || b.a === 'guest_kick') { await d.prepare('DELETE FROM rtc_invite WHERE uid = ?').bind(t).run(); }
        if (b.a === 'uninvite') return json({ ok: true });
        if (b.a === 'guest_kick') { await d.prepare('DELETE FROM rtc_guest WHERE uid = ?').bind(t).run(); await d.prepare('DELETE FROM rtc_ask WHERE uid = ?').bind(t).run(); return json({ ok: true, live: await liveOut(d, live) }); }
        if (typeof b.split === 'boolean') { L0(live).split = b.split; if (b.split) live.layout.grid = false; }
        if (typeof b.grid === 'boolean') { L0(live).grid = b.grid; if (b.grid) live.layout.split = false; }
        // J 9:08pm "grab and resize the screen in the window": Free layout, each screen dragged (x, y, width in %)
        if (b.spos && typeof b.spos === 'object') { const id = String(b.spos.id || '').slice(0, 70), x = num01(b.spos.x, -20, 100), y = num01(b.spos.y, -20, 100), wd = num01(b.spos.w, 8, 100);
          if (id && x !== null && y !== null && wd !== null) { const l = L0(live); const o = { ...(l.spos || {}) }; delete o[id]; o[id] = { x, y, w: wd }; { const hh = num01(b.spos.h, 5, 120); if (hh !== null && b.spos.h != null) o[id].h = hh; /* own height: the screen is cropped to that box (J 5:03pm ET 20 Dec) */ } l.spos = o; /* last moved goes on top */ l.spos = Object.fromEntries(Object.entries(l.spos).slice(-16)); if (l.lay !== 'pip') l.lay = 'free'; l.split = l.grid = false; } } /* PiP keeps its layout when its small picture is moved (J 12:14am ET 18 Dec) */
        if (b.crop && typeof b.crop === 'object') L0(live).crop = cropIn(L0(live).crop, b.crop);
        if (b.reset === true) { const l = L0(live); l.ord = []; l.frac = {}; l.spos = {}; } /* pressing a layout again = back to its clean form (J 5:29pm ET 20 Dec) */
        if (b.ord !== undefined) { const o = ordIn(b.ord); if (o) L0(live).ord = o; }
        if (b.frac !== undefined) { const f = fracIn(b.frac); if (f) L0(live).frac = { ...(L0(live).frac || {}), ...f }; }
        if (LAYS.includes(b.lay)) { const l = L0(live); l.lay = b.lay; l.split = b.lay === 'split'; l.grid = b.lay === 'grid'; }
        else if (typeof b.split === 'boolean' || typeof b.grid === 'boolean') L0(live).lay = live.layout.grid ? 'grid' : live.layout.split ? 'split' : 'auto';
        const L = L0(live), cams = { ...(L.cams || {}) };
        if ('pin' in b) L.pin = b.pin ? String(b.pin).slice(0, 64) : null;
        if (b.cam && typeof b.cam === 'object') { const u = String(b.cam.uid || '').slice(0, 64); if (u) { const c = { ...(cams[u] || {}) }; if (CORNERS.includes(b.cam.corner)) { c.corner = b.cam.corner; c.free = false; } if (typeof b.cam.show === 'boolean') c.show = b.cam.show;
          // J 9:07pm ET 17 Dec "add a section where we can move our cameras": dragged anywhere (x, y, width in % of the stream)
          if (b.cam.free === true) { const x = num01(b.cam.x, 0, 95), y = num01(b.cam.y, 0, 95), wd = num01(b.cam.w, 8, 100); if (x !== null && y !== null && wd !== null) { Object.assign(c, { free: true, x, y, w: wd }); const hh = b.cam.h != null ? num01(b.cam.h, 5, 100) : null; if (hh !== null) c.h = hh; else delete c.h; /* own height: any shape of camera box (J 5:24pm ET 20 Dec) */ } }
          if (SHAPES.includes(b.cam.shape)) c.shape = b.cam.shape; if (SIZES.includes(b.cam.size)) c.size = b.cam.size; if (typeof b.cam.mirror === 'boolean') c.mirror = b.cam.mirror;
          cams[u] = c; } }

        if (b.mute && typeof b.mute === 'object') { const u = String(b.mute.uid || '').slice(0, 64), m = new Set(L.mutes || []); if (u) { if (b.mute.on) m.add(u); else m.delete(u); } L.mutes = [...m].slice(-12); } /* J 10:07pm ET 17 Dec: lead mutes someone on stream */
        L.cams = Object.fromEntries(Object.entries(cams).slice(-12)); live.layout = L; live.v = now();
        await setS(d, 'rtc_live', JSON.stringify(live));
        return json({ ok: true, live: await liveOut(d, live) });
      }
      case 'scene': {
        if (!w.host) return json({ error: 'host' }, 403);
        const live = await liveState(d); if (!live || !live.on) return json({ error: 'off' }, 409);
        if (live.hostUid && live.hostUid !== uid) return json({ error: 'notlead' }, 409);
        if (SCENES.includes(b.scene)) live.scene = b.scene;
        if (typeof b.title === 'string') live.title = b.title.slice(0, 80);
        if (typeof b.hidden === 'boolean') live.hidden = b.hidden;
        if (SCENES.includes(b.scene) || typeof b.title === 'string' || typeof b.hidden === 'boolean') live.v = now();
        live.beat = now(); await setS(d, 'rtc_live', JSON.stringify(live));
        if (live.started) await d.prepare('UPDATE rtc_stats SET last = ?, title = ? WHERE sid = ?').bind(now(), live.title || '', live.started).run().catch(() => {}); /* the studio sends this every 15s: a closed studio tab ends the stream within a minute */
        return json({ ok: true, live: await liveOut(d, live) });
      }
      case 'room': case 'room_leave': {
        if (!w.host) return json({ error: 'host' }, 403);
        const o = await roomList(d); for (const k of Object.keys(o)) if (o[k].at < now() - 60) delete o[k];
        if (b.a === 'room_leave') delete o[uid];
        else { if (!(await mine(b.session))) return json({ error: 'bad' }, 400); const t = pickTracks(b.tracks); t.mic = null; /* screen sound + music are shared, the mic is not (no echo) */ o[uid] = { n: nameOf(w.user), s: b.session, t, at: now() }; }
        await setS(d, 'rtc_room', JSON.stringify(o)); return json({ ok: true, room: roomOut(o) });
      }
      case 'desk': { // any host changes the shared Studio desk; while a stream is on, the scene and title go to the stream too
        if (!w.host) return json({ error: 'host' }, 403);
        const desk = await deskGet(d), live = await liveState(d); let lv = false;
        if (SCENES.includes(b.scene)) { desk.scene = b.scene; if (fresh(live)) { live.scene = b.scene; lv = true; } }
        if (typeof b.title === 'string') { desk.title = b.title.slice(0, 80); if (fresh(live)) { live.title = desk.title; lv = true; } }
        if (LAYS.includes(b.lay)) desk.lay = b.lay;
        if ('pin' in b) desk.pin = b.pin ? String(b.pin).slice(0, 70) : null;
        if (b.crop && typeof b.crop === 'object') desk.crop = cropIn(desk.crop, b.crop);
        if (b.reset === true) { desk.ord = []; desk.frac = {}; desk.spos = {}; }
        if (b.ord !== undefined) { const o = ordIn(b.ord); if (o) desk.ord = o; }
        if (b.frac !== undefined) { const f = fracIn(b.frac); if (f) desk.frac = { ...(desk.frac || {}), ...f }; }
        if (b.spos && typeof b.spos === 'object') { const o = {}; for (const [k, v] of Object.entries(b.spos).slice(-16)) { const x = num01(v && v.x, -20, 100), y = num01(v && v.y, -20, 100), wd = num01(v && v.w, 8, 100); if (x !== null && y !== null && wd !== null) { o[String(k).slice(0, 70)] = { x, y, w: wd }; const hh = v && v.h != null ? num01(v.h, 5, 120) : null; if (hh !== null) o[String(k).slice(0, 70)].h = hh; } } desk.spos = o; }
        if (b.cams && typeof b.cams === 'object') { const cc = { ...(desk.cams || {}) }; for (const [u, c] of Object.entries(b.cams).slice(0, 8)) { if (!c || typeof c !== 'object') continue; const o = { ...(cc[String(u).slice(0, 64)] || {}) };
          if (CORNERS.includes(c.corner)) o.corner = c.corner; if (SHAPES.includes(c.shape)) o.shape = c.shape; if (SIZES.includes(c.size)) o.size = c.size; if (typeof c.mirror === 'boolean') o.mirror = c.mirror; if (typeof c.show === 'boolean') o.show = c.show;
          if (c.free === null) o.free = null; else if (c.free && typeof c.free === 'object') { const x = num01(c.free.x, 0, 95), y = num01(c.free.y, 0, 95), wd = num01(c.free.w, 8, 100); if (x !== null && y !== null && wd !== null) { o.free = { x, y, w: wd }; const hh = c.free.h != null ? num01(c.free.h, 5, 100) : null; if (hh !== null) o.free.h = hh; } }
          delete cc[String(u).slice(0, 64)]; cc[String(u).slice(0, 64)] = o; } desk.cams = Object.fromEntries(Object.entries(cc).slice(-12)); } /* camera spots before going live, shared by everyone in the Studio (J 4:15pm ET 20 Dec) */
        if (b.vert && typeof b.vert === 'object') { const vv = { ...(desk.vert || {}) }; for (const k of ['yv', 'tt', 'ig']) { const t = b.vert[k]; if (typeof t === 'string' && t.length < 6000) { try { if (JSON.parse(t) && typeof JSON.parse(t) === 'object') { vv[k] = t; desk.vertLast = k; } } catch { /* not a look */ } } } desk.vert = vv; }
        desk.v = Date.now(); desk.cid = String(b.cid || '').slice(0, 16); desk.name = nameOf(w.user);
        await setS(d, 'rtc_desk', JSON.stringify(desk));
        if (lv) { live.v = now(); await setS(d, 'rtc_live', JSON.stringify(live)); }
        return json({ ok: true, desk, live: fresh(live) ? await liveOut(d, live) : null });
      }
      case 'end': {
        if (!w.host) return json({ error: 'host' }, 403);
        const live = await liveState(d);
        if (fresh(live) && live.hostUid && live.hostUid !== uid && !w.host) return json({ error: 'notlead' }, 403);
        await setS(d, 'rtc_live', JSON.stringify({ on: false, ended: now() }));
        await d.prepare('DELETE FROM rtc_guest').run(); await d.prepare('DELETE FROM rtc_invite').run(); await d.prepare('DELETE FROM rtc_ask').run();
        return json({ ok: true });
      }
      // ---- the site's live chat ----
      case 'chat_send': {
        if (await kicked()) return json({ error: 'kicked' }, 403);
        const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 300), pic = typeof b.pic === 'string' ? b.pic : '';
        if (pic && (pic.length > 700000 || !/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(pic))) return json({ error: 'pic' }, 400);
        if (!text && !pic) return json({ error: 'empty' }, 400);
        const last = await d.prepare('SELECT at FROM rtc_chat WHERE uid = ? ORDER BY id DESC LIMIT 1').bind(uid).first();
        if (last && now() - last.at < 1 && !w.host) return json({ error: 'slow' }, 429);
        const ins = await d.prepare('INSERT INTO rtc_chat (uid, name, avatar, text, host, at) VALUES (?, ?, ?, ?, ?, ?)').bind(uid, nameOf(w.user), avatarOf(w.user), text, w.host ? 1 : 0, now()).run();
        if (pic) await d.prepare('INSERT OR REPLACE INTO rtc_chat_pic (mid, data) VALUES (?, ?)').bind(ins.meta.last_row_id, pic).run();
        { const lv = await liveState(d); if (fresh(lv) && lv.started) await d.prepare('UPDATE rtc_stats SET chat = chat + 1 WHERE sid = ?').bind(lv.started).run().catch(() => {}); }
        await d.prepare('DELETE FROM rtc_chat WHERE at < ?').bind(now() - 86400 * 7).run();
        await d.prepare('DELETE FROM rtc_chat_pic WHERE mid NOT IN (SELECT id FROM rtc_chat)').run();
        await d.prepare('DELETE FROM rtc_react WHERE at < ?').bind(now() - 86400 * 7).run();
        return json({ ok: true, chat: await chatList(d, Math.max(0, +b.since || 0)), rx: await rxList(d, uid) });
      }
      case 'chat_react': { // toggle one emoji on one message
        if (await kicked()) return json({ error: 'kicked' }, 403);
        const id = +b.id || 0, e = String(b.e || ''); if (!REACTS.includes(e)) return json({ error: 'emoji' }, 400);
        if (!(await d.prepare('SELECT 1 FROM rtc_chat WHERE id = ?').bind(id).first())) return json({ error: 'gone' }, 404);
        const had = await d.prepare('SELECT 1 FROM rtc_react WHERE mid = ? AND uid = ? AND emoji = ?').bind(id, uid, e).first();
        if (had) await d.prepare('DELETE FROM rtc_react WHERE mid = ? AND uid = ? AND emoji = ?').bind(id, uid, e).run();
        else {
          const c = await d.prepare('SELECT COUNT(*) n FROM rtc_react WHERE mid = ? AND uid = ?').bind(id, uid).first();
          if ((c?.n || 0) >= 10) return json({ error: 'many' }, 429);
          await d.prepare('INSERT INTO rtc_react (mid, uid, name, emoji, at) VALUES (?, ?, ?, ?, ?)').bind(id, uid, nameOf(w.user), e, now()).run();
        }
        return json({ ok: true, rx: await rxList(d, uid) });
      }
      // ---- SEND TO YOUTUBE (J 8:38pm ET 17 Dec "i want a send to youtube"): the head admin saves the HLS stream URL from YouTube once.
      // Only its key (cid) is kept, server side, and it is never sent back to any browser. functions/api/ytpush.js uses it.
      // ---- TEMPLATES (J 3:25pm ET 20 Dec): each host account saves its own Studio setups (settings rtc_tpl:<uid> = { name: { ls, ov } }) ----
      case 'tpl_list': case 'tpl_get': case 'tpl_save': case 'tpl_del': {
        if (!w.host) return json({ error: 'host' }, 403);
        const tk = 'rtc_tpl:' + uid; let all = {}; try { all = JSON.parse((await S(d, tk)) || '{}') || {}; } catch { all = {}; }
        const name = String(b.name || '').replace(/[<>"]/g, '').trim().slice(0, 30);
        if (b.a === 'tpl_list') return json({ ok: true, names: Object.keys(all) });
        if (!name) return json({ error: 'bad' }, 400);
        if (b.a === 'tpl_get') return json({ ok: true, tpl: all[name] || null });
        if (b.a === 'tpl_del') { delete all[name]; await setS(d, tk, JSON.stringify(all)); return json({ ok: true }); }
        const t = b.tpl && typeof b.tpl === 'object' ? b.tpl : null; if (!t) return json({ error: 'bad' }, 400);
        const ls = {}; Object.entries(t.ls && typeof t.ls === 'object' ? t.ls : {}).slice(0, 60).forEach(([k, v]) => { if (/^oneind_(studio_|vert_)[a-z0-9_]{1,30}$/.test(k) && typeof v === 'string') ls[k] = v; });
        const one = { ls, ov: t.ov && typeof t.ov === 'object' ? cleanOv(t.ov) : null, at: now() };
        if (JSON.stringify(one).length > 120000) return json({ error: 'big' }, 413);
        if (!all[name] && Object.keys(all).length >= 12) return json({ error: 'full' }, 409);
        all[name] = one; await setS(d, tk, JSON.stringify(all)); return json({ ok: true });
      }
      case 'sched_save': { // the Studio schedule, kept on the account so it never depends on one browser's storage (J 3:38pm ET 20 Dec "it still didn't save them")
        if (!w.host) return json({ error: 'host' }, 403);
        const sc = b.sched && typeof b.sched === 'object' ? b.sched : {}, rows = {}, hm = v => (/^\d\d:\d\d$/.test(String(v || '')) ? String(v) : '');
        for (const p of ['site', 'yt', 'yv', 'tt', 'ig']) { const r = sc.rows && sc.rows[p]; if (r && (hm(r.s) || hm(r.e))) rows[p] = { s: hm(r.s), e: hm(r.e) }; }
        await setS(d, 'rtc_sched:' + uid, JSON.stringify({ on: !!sc.on, rows })); return json({ ok: true });
      }
      case 'yt_key': {
        if (!w.host) return json({ error: 'head' }, 403);
        const raw = String(b.url || '').trim();
        if (!raw) { await setS(d, 'rtc_yt_cid', ''); return json({ ok: true, yt: false }); }
        let cid = raw; try { if (/^https?:/i.test(raw)) cid = new URL(raw).searchParams.get('cid') || ''; } catch { cid = ''; }
        if (!/^[A-Za-z0-9_-]{8,80}$/.test(cid)) return json({ error: 'ytkey' }, 400);
        await setS(d, 'rtc_yt_cid', cid); return json({ ok: true, yt: true });
      }
      // ---- SEND TO TIKTOK (J 11:42am ET 20 Dec): the head admin saves TikTok's Server URL + Stream Key once (TikTok LIVE Producer).
      // Kept only in D1 (settings rtc_tt) and never sent back to a browser. functions/api/ttrelay.js uses it.
      case 'tt_key': case 'ig_key': case 'yv_key': { /* yv = YouTube vertical (second YouTube stream key, RTMP) */ /* ig = Instagram Live Producer (J 11:46am ET 20 Dec), same shape */
        if (!w.host) return json({ error: 'host' }, 403); /* like yt_key: everyone with Studio controls */
        const sk = b.a === 'ig_key' ? 'rtc_ig' : b.a === 'yv_key' ? 'rtc_yv' : 'rtc_tt';
        const url = String(b.url || '').trim(), key = String(b.key || '').trim();
        if (!url && !key) { await setS(d, sk, ''); return json({ ok: true, on: false }); }
        if (!/^rtmps?:\/\/[A-Za-z0-9.-]+(:\d{2,5})?\/\S+$/.test(url)) return json({ error: 'tturl' }, 400);
        if (!/^[\x21-\x7e]{4,400}$/.test(key)) return json({ error: 'ttkey' }, 400);
        await setS(d, sk, JSON.stringify({ url, key })); return json({ ok: true, on: true });
      }
      case 'yt_meta': { // the YouTube stream's title + description, typed in the Studio (J 1:39am ET 18 Dec). push = send to YouTube now.
        if (!w.host) return json({ error: 'host' }, 403);
        const meta = { title: String(b.title || '').replace(/[<>]/g, '').trim().slice(0, 100), description: String(b.description || '').replace(/[<>]/g, '').slice(0, 5000) };
        await setS(d, 'rtc_yt_meta', JSON.stringify(meta));
        if (!b.push) return json({ ok: true, meta });
        if (!meta.title) return json({ error: 'title' }, 400);
        const r = await ytSetMeta(env, meta).catch(e => ({ error: 'yt', why: String(e && e.message || e) }));
        return json(r.ok ? { ok: true, meta, video: r.video } : { error: r.error, why: r.why || '' }, r.ok ? 200 : 409);
      }
      case 'overlay': { // banners, ticker, shown chat message, logo, countdown, brand color. Saved between streams.
        if (!w.host) return json({ error: 'host' }, 403);
        const live = await liveState(d);
        if (fresh(live) && live.hostUid !== uid && !w.host) return json({ error: 'notlead' }, 403);
        if (!b.ov || typeof b.ov !== 'object') return json({ error: 'bad' }, 400);
        const ov = cleanOv({ ...(await ovGet(d)), ...b.ov });
        await setS(d, 'rtc_ov', JSON.stringify(ov));
        if (fresh(live)) { live.v = now(); await setS(d, 'rtc_live', JSON.stringify(live)); }
        return json({ ok: true, ov });
      }
      case 'chat_del': {
        if (!w.host) return json({ error: 'host' }, 403);
        await d.prepare('DELETE FROM rtc_chat WHERE id = ?').bind(+b.id || 0).run();
        await d.prepare('DELETE FROM rtc_react WHERE mid = ?').bind(+b.id || 0).run();
        await d.prepare('DELETE FROM rtc_chat_pic WHERE mid = ?').bind(+b.id || 0).run();
        return json({ ok: true });
      }
      // ---- the voice room ----
      case 'discord_roster': {
        if(!bridgeReady(env)||await kicked())return json({people:[]});
        try{
          const r=await d.prepare('SELECT stamp,people FROM voice_presence WHERE id=1').first();
          if(r&&Date.now()-r.stamp<28000)return json({people:JSON.parse(r.people)});
          if(r&&r.people!=='[]')await d.prepare('DELETE FROM voice_presence WHERE id=1 AND stamp=?').bind(r.stamp).run();
        }catch{}
        return json({people:[]});
      }
      case 'bridge_grant': return await bridgeGrant(env,d,uid,b);
      case 'voice_join': {
        if (await kicked()) return json({ error: 'kicked' }, 403);
        if (!(await mine(b.session)) || !okName(b.track) || !okMid(String(b.mid || ''))) return json({ error: 'bad' }, 400);
        const n = (await d.prepare('SELECT COUNT(*) n FROM rtc_voice WHERE at >= ? AND uid <> ?').bind(now() - STALE, uid).first()).n;
        if (n >= VOICE_MAX && !w.host) return json({ error: 'full' }, 409);
        await d.prepare(`INSERT INTO rtc_voice (uid, name, avatar, sess, track, mid, muted, host_muted, host, at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
          ON CONFLICT(uid) DO UPDATE SET name = excluded.name, avatar = excluded.avatar, sess = excluded.sess, track = excluded.track, mid = excluded.mid, muted = excluded.muted, host = excluded.host, at = excluded.at`)
          .bind(uid, nameOf(w.user), avatarOf(w.user), b.session, b.track, String(b.mid), b.muted ? 1 : 0, w.host ? 1 : 0, now()).run();
        return json({ ok: true, voiceLink:bridgeReady(env)?env.VOICE_BRIDGE_URL:null, voice: await voiceList(d, uid) });
      }
      case 'voice_mute': {
        await d.prepare('UPDATE rtc_voice SET muted = ?, at = ? WHERE uid = ? AND (? IS NULL OR sess = ?)').bind(b.muted ? 1 : 0, now(), uid, b.session ?? null, b.session ?? null).run();
        return json({ ok: true });
      }
      case 'voice_leave': {
        const r = await d.prepare('SELECT sess, mid FROM rtc_voice WHERE uid = ?').bind(uid).first();
        if (!r || (b.session && b.session !== r.sess)) return json({ ok: true });
        await d.prepare('DELETE FROM rtc_voice WHERE uid = ? AND sess = ? AND mid = ?').bind(uid, r.sess, r.mid).run();
        if (r && r.sess && r.mid) await sfu(env, `/sessions/${r.sess}/tracks/close`, 'PUT', { tracks: [{ mid: r.mid }], force: true }).catch(() => null);
        return json({ ok: true });
      }
      case 'voice_stream': { // host: put the whole voice room, or one person, on the stream's sound
        if (!w.host) return json({ error: 'host' }, 403);
        const vs = await vsGet(d);
        if (typeof b.all === 'boolean') vs.all = b.all;
        if (typeof b.uid === 'string' && b.uid.length < 80) { const set = new Set(vs.on); if (b.on) set.add(b.uid); else set.delete(b.uid); vs.on = [...set].slice(0, 50); }
        await setS(d, 'rtc_vs', JSON.stringify(vs));
        const live = await liveState(d); if (fresh(live)) { live.v = now(); await setS(d, 'rtc_live', JSON.stringify(live)); }
        return json({ ok: true, vs });
      }
      case 'mod': { // host: mute / unmute / kick someone in the voice room
        if (!w.host) return json({ error: 'host' }, 403);
        const t = String(b.uid || ''); const r = await d.prepare('SELECT sess, mid FROM rtc_voice WHERE uid = ?').bind(t).first();
        if (!r) return json({ error: 'gone' }, 404);
        if (b.act === 'mute' || b.act === 'unmute') await d.prepare('UPDATE rtc_voice SET host_muted = ? WHERE uid = ?').bind(b.act === 'mute' ? 1 : 0, t).run();
        else if (b.act === 'kick') {
          await d.prepare('DELETE FROM rtc_voice WHERE uid = ?').bind(t).run();
          await d.prepare('INSERT INTO rtc_kick (uid, until) VALUES (?, ?) ON CONFLICT(uid) DO UPDATE SET until = excluded.until').bind(t, now() + 3600).run();
          if (r.sess && r.mid) await sfu(env, `/sessions/${r.sess}/tracks/close`, 'PUT', { tracks: [{ mid: r.mid }], force: true }).catch(() => null);
        } else return json({ error: 'bad' }, 400);
        return json({ ok: true, voice: await voiceList(d, uid) });
      }
      default: return json({ error: 'bad' }, 400);
    }
  } catch (e) { return json({ error: 'sfu', detail: String(e.message || e).slice(0, 200) }, 502); }
}
