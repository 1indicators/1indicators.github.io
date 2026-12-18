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
const CORNERS = ['br', 'bl', 'tr', 'tl'], GUEST_STALE = 45;
const pickTracks = t => { t = t || {}; const p = k => (okName(t[k]) ? t[k] : null); return { screen: p('screen'), cam: p('cam'), mic: p('mic'), sys: p('sys') }; };
async function liveOut(d, live) {
  if (!fresh(live)) return null;
  await d.prepare('DELETE FROM rtc_guest WHERE at < ?').bind(now() - GUEST_STALE).run();
  const rows = (await d.prepare('SELECT uid, name, sess, tracks, scr_at FROM rtc_guest ORDER BY rowid').all()).results || [];
  const people = [{ uid: live.hostUid || 'host', name: live.host || 'Host', session: live.session, tracks: live.tracks || {}, scrAt: live.scr_at || 0, lead: true }]
    .concat(rows.filter(r => r.uid !== live.hostUid).map(r => { let t = {}; try { t = JSON.parse(r.tracks || '{}'); } catch { /* none */ } return { uid: r.uid, name: r.name, session: r.sess, tracks: pickTracks(t), scrAt: r.scr_at || 0, lead: false }; }));
  const L = live.layout || {}, lc = L.cams || {};
  const sharing = people.filter(p => p.tracks.screen);
  const pin = sharing.find(p => p.uid === L.pin);
  const main = pin ? pin.uid : sharing.length ? sharing.reduce((a, b) => (b.scrAt > a.scrAt ? b : a)).uid : null;
  const used = new Set(people.map(p => lc[p.uid] && lc[p.uid].corner).filter(Boolean));
  const cams = people.filter(p => p.tracks.cam).map(p => {
    let c = lc[p.uid] && CORNERS.includes(lc[p.uid].corner) ? lc[p.uid].corner : null;
    if (!c) { c = CORNERS.find(x => !used.has(x)) || 'br'; used.add(c); }
    return { uid: p.uid, corner: c, show: !(lc[p.uid] && lc[p.uid].show === false) };
  });
  return { ...live, people, main, pin: pin ? pin.uid : null, cams };
}
async function voiceList(d, uid) {
  await d.prepare('DELETE FROM rtc_voice WHERE at < ?').bind(now() - STALE).run();
  const rows = (await d.prepare('SELECT uid, name, avatar, sess, track, muted, host_muted, host FROM rtc_voice ORDER BY host DESC, at').all()).results || [];
  return rows.map(r => ({ uid: r.uid, name: r.name, avatar: r.avatar, sess: r.sess, track: r.track, muted: !!r.muted, hostMuted: !!r.host_muted, host: !!r.host, me: r.uid === uid }));
}

export async function onRequestGet(context) {
  const { env } = context, w = await who(context); if (w.err) return w.err;
  const d = await db(env); await tables(d);
  // a heartbeat from someone in the voice room keeps their seat
  await d.prepare('UPDATE rtc_voice SET at = ? WHERE uid = ?').bind(now(), w.user.id).run();
  const live = await liveOut(d, await liveState(d));
  return json({ setup: !!(env.RTC_APP_ID && env.RTC_APP_SECRET), live, voice: await voiceList(d, w.user.id), me: { uid: w.user.id, host: w.host, head: isAdmin(env, w.user), name: nameOf(w.user), lead: !!(live && live.hostUid === w.user.id), guest: !!(live && live.people.some(p => p.uid === w.user.id && !p.lead)) } });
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
        if (!w.host && (b.tracks.length > 1 || await kicked())) return json({ error: 'host' }, 403); // members only ever send one mic track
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
        const tracks = pickTracks(b.tracks), takeover = b.a === 'go_live' || !was;
        const live = { on: true, session: b.session, tracks, scene: SCENES.includes(b.scene) ? b.scene : (was && prev.scene) || 'live',
          title: String(b.title || (was && prev.title) || 'The Morning Breakdown').slice(0, 80), started: takeover && !(was && prev.hostUid === uid) ? now() : prev.started,
          host: nameOf(w.user), hostUid: uid, layout: (was && prev.layout) || {}, scr_at: tracks.screen ? (was && prev.hostUid === uid && prev.tracks && prev.tracks.screen ? prev.scr_at || now() : now()) : 0, v: now(), beat: now() };
        if (b.a === 'go_live') { await d.prepare('DELETE FROM rtc_guest WHERE uid = ?').bind(uid).run(); if (!was) await d.prepare('DELETE FROM rtc_guest').run(); }
        await setS(d, 'rtc_live', JSON.stringify(live));
        if (b.a === 'go_live' && !was && context.waitUntil) context.waitUntil(announceLive(env, { live: true, video: 'room-' + live.started, privacy: 'unlisted' }).catch(() => {})); /* Discord: members stream link (website only) */
        return json({ ok: true, live: await liveOut(d, live) });
      }
      // ---- employees joining the lead's stream ----
      case 'guest': { // join, or send a new set of tracks
        if (!w.host) return json({ error: 'host' }, 403);
        if (!(await mine(b.session))) return json({ error: 'bad' }, 400);
        const live = await liveState(d); if (!fresh(live)) return json({ error: 'off' }, 409);
        if (live.hostUid === uid) return json({ error: 'lead' }, 409);
        const tracks = pickTracks(b.tracks), row = await d.prepare('SELECT tracks, scr_at FROM rtc_guest WHERE uid = ?').bind(uid).first();
        let had = false; try { had = !!(row && JSON.parse(row.tracks || '{}').screen); } catch { /* none */ }
        const scrAt = tracks.screen ? (had ? row.scr_at || now() : now()) : 0;
        await d.prepare(`INSERT INTO rtc_guest (uid, name, sess, tracks, scr_at, at) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(uid) DO UPDATE SET name = excluded.name, sess = excluded.sess, tracks = excluded.tracks, scr_at = excluded.scr_at, at = excluded.at`)
          .bind(uid, nameOf(w.user), b.session, JSON.stringify(tracks), scrAt, now()).run();
        return json({ ok: true, live: await liveOut(d, live) });
      }
      case 'guest_beat': {
        const live = await liveState(d); if (!fresh(live)) return json({ error: 'off' }, 409);
        const r = await d.prepare('UPDATE rtc_guest SET at = ? WHERE uid = ?').bind(now(), uid).run();
        if (!r.meta || !r.meta.changes) return json({ error: 'removed' }, 409);
        return json({ ok: true });
      }
      case 'guest_leave': {
        await d.prepare('DELETE FROM rtc_guest WHERE uid = ?').bind(uid).run();
        return json({ ok: true });
      }
      case 'guest_kick': case 'layout': { // the lead (or the head admin) arranges the stream
        const live = await liveState(d); if (!fresh(live)) return json({ error: 'off' }, 409);
        if (live.hostUid !== uid && !isAdmin(env, w.user)) return json({ error: 'notlead' }, 403);
        if (b.a === 'guest_kick') { await d.prepare('DELETE FROM rtc_guest WHERE uid = ?').bind(String(b.uid || '')).run(); return json({ ok: true, live: await liveOut(d, live) }); }
        const L = live.layout || {}, cams = { ...(L.cams || {}) };
        if ('pin' in b) L.pin = b.pin ? String(b.pin).slice(0, 64) : null;
        if (b.cam && typeof b.cam === 'object') { const u = String(b.cam.uid || '').slice(0, 64); if (u) { const c = { ...(cams[u] || {}) }; if (CORNERS.includes(b.cam.corner)) c.corner = b.cam.corner; if (typeof b.cam.show === 'boolean') c.show = b.cam.show; cams[u] = c; } }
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
        if (SCENES.includes(b.scene) || typeof b.title === 'string') live.v = now();
        live.beat = now(); await setS(d, 'rtc_live', JSON.stringify(live)); /* the studio sends this every 15s: a closed studio tab ends the stream within a minute */
        return json({ ok: true, live: await liveOut(d, live) });
      }
      case 'end': {
        if (!w.host) return json({ error: 'host' }, 403);
        const live = await liveState(d);
        if (fresh(live) && live.hostUid && live.hostUid !== uid && !isAdmin(env, w.user)) return json({ error: 'notlead' }, 403);
        await setS(d, 'rtc_live', JSON.stringify({ on: false, ended: now() }));
        await d.prepare('DELETE FROM rtc_guest').run();
        return json({ ok: true });
      }
      // ---- the voice room ----
      case 'voice_join': {
        if (await kicked()) return json({ error: 'kicked' }, 403);
        if (!(await mine(b.session)) || !okName(b.track) || !okMid(String(b.mid || ''))) return json({ error: 'bad' }, 400);
        const n = (await d.prepare('SELECT COUNT(*) n FROM rtc_voice WHERE at >= ? AND uid <> ?').bind(now() - STALE, uid).first()).n;
        if (n >= VOICE_MAX && !w.host) return json({ error: 'full' }, 409);
        await d.prepare(`INSERT INTO rtc_voice (uid, name, avatar, sess, track, mid, muted, host_muted, host, at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
          ON CONFLICT(uid) DO UPDATE SET name = excluded.name, avatar = excluded.avatar, sess = excluded.sess, track = excluded.track, mid = excluded.mid, muted = excluded.muted, host = excluded.host, at = excluded.at`)
          .bind(uid, nameOf(w.user), avatarOf(w.user), b.session, b.track, String(b.mid), b.muted ? 1 : 0, w.host ? 1 : 0, now()).run();
        return json({ ok: true, voice: await voiceList(d, uid) });
      }
      case 'voice_mute': {
        await d.prepare('UPDATE rtc_voice SET muted = ?, at = ? WHERE uid = ?').bind(b.muted ? 1 : 0, now(), uid).run();
        return json({ ok: true });
      }
      case 'voice_leave': {
        const r = await d.prepare('SELECT sess, mid FROM rtc_voice WHERE uid = ?').bind(uid).first();
        await d.prepare('DELETE FROM rtc_voice WHERE uid = ?').bind(uid).run();
        if (r && r.sess && r.mid) await sfu(env, `/sessions/${r.sess}/tracks/close`, 'PUT', { tracks: [{ mid: r.mid }], force: true }).catch(() => null);
        return json({ ok: true });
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
