// Member Zone > Channels (J 4:24pm ET 13 Dec).
// GET  /api/chat              -> the chat channels this member can see in Discord (+ newest message id for unread dots)
// GET  /api/chat?ch=ID        -> the newest 50 messages of that channel
// POST /api/chat (form: ch, text, file?) -> posts in Discord under the member's Discord name and picture
// POST /api/chat (form: action=name, name)  -> members without Discord pick a website username (shown as "name · web")
import { staffOf } from '../_staff.js';
const canModerate = async (env,user) => isAdmin(env,user) || !!(await staffOf(env,user));
import { isAdmin } from './admin.js';
import { currentUser, json, db, sameOrigin, updateUser } from '../_lib.js';
import { accessFor, awardWebXp } from '../_access.js';
import { voiceChannels, isAnnounce, P, guildChannels, guildRolesFull, guildMember, pickChannels, permsFor, FIXED_GROUP, fixedIds, timedOut, readMessages, shapeMessage, webhookFor, hookName, replyLine, get as dget, bust, avatarUrl } from '../_chat.js';

const MAX_FILE = 8 * 1024 * 1024, PER_MIN = 6;
const cleanName = n => String(n || '').replace(/^[^\p{L}\p{N}]+[｜|]\s*/u, '');
const emojiOf = n => { const m = /^([^\p{L}\p{N}]+?)\s*[｜|]/u.exec(String(n || '')); return m ? m[1].trim() : '#'; };

// Website members without Discord see the channels their TIER would open in Discord (J 4:34pm ET 13 Dec).
const TIER_ROLE = { 1: '1581429307136417974', 2: '1524670145463582730' };
export const webName = n => { const s = String(n || '').trim(); return /^[A-Za-z0-9_.]{3,20}$/.test(s) ? s : null; };
async function who(context) {
  const user = await currentUser(context);
  if (!user) return { err: json({ error: 'signin' }, 401) };
  const access = await accessFor(context.env, user);
  if (!access.tier) return { err: json({ error: 'members' }, 403) };
  if (!user.discord_id) {
    const env = context.env, role = (access.tier >= 2 ? env.TIER2_ROLE_ID : env.TIER1_ROLE_ID) || TIER_ROLE[access.tier];
    return { user, web: true, member: { roles: [role], user: { id: '0' } } };
  }
  const member = await guildMember(context.env, user.discord_id);
  if (!member) return { err: json({ error: 'notinserver' }, 403) };
  return { user, member };
}
async function visible(env, member) {
  const [all, roles] = await Promise.all([guildChannels(env), guildRolesFull(env)]);
  const names = Object.fromEntries(all.map(c => [c.id, cleanName(c.name)]));
  const can = p => !!(p & P.VIEW && p & P.HISTORY);
  // Channels the member can't open but ALL-ACCESS (Tier 2) would: shown LOCKED with an upgrade (J 4:47pm ET 13 Dec).
  const t2 = env.TIER2_ROLE_ID || TIER_ROLE[2], up = { ...member, roles: [...(member.roles || []), t2] };
  const rows = pickChannels(env, all).map(c => ({ c, p: permsFor(env.GUILD_ID, roles, member, c) }));
  // Join voice = the LIVESTREAM voice channel only (J 1:50pm ET 15 Dec): env VOICE_CHANNEL = its id, else the one named stream/live, else the first one.
  const vAll = voiceChannels(env.GUILD_ID, all, roles, member);
  const vOne = env.VOICE_CHANNEL ? vAll.filter(c => c.id === env.VOICE_CHANNEL) : [vAll.find(c => /stream|live/i.test(c.name)) || vAll[0]].filter(Boolean);
  const voice = vOne.map(c => ({ id: c.id, name: cleanName(c.name), stage: c.type === 13 }));
  return { voice, names, chans: rows.filter(x => can(x.p)), list: rows.filter(x => can(x.p) || can(permsFor(env.GUILD_ID, roles, up, x.c))) };
}

// live-newsfeed is not a chat channel on the site (J 11:57am ET 14 Dec): the Dashboard news box still reads it with ?ch=, the channel list leaves it out.
const NEWS_FEED = '1578239232860749904';

export async function onRequestGet(context) {
  const { env, request } = context;
  const w = await who(context); if (w.err) return w.err;
  try {
    const { chans, names, list, voice } = await visible(env, w.member);
    const ch = new URL(request.url).searchParams.get('ch');
    if (!ch) {
      const fx = fixedIds(env);
      const cats = Object.fromEntries((await guildChannels(env)).filter(c => c.type === 4).map(c => [c.id, cleanName(c.name)]));
      const muted = timedOut(w.member) || !!w.user.chat_muted;
      // unread COUNTS (J 2:06pm ET 14 Dec): ?seen=ch:lastSeenMsgId,… -> how many newer messages each of those channels has (max 50)
      const counts = {};
      const seenQ = new URL(request.url).searchParams.get('seen');
      if (seenQ) {
        const want = seenQ.split(',').slice(0, 30).map(x => x.split(':')).filter(([c, m]) => /^\d{5,25}$/.test(c) && /^\d{1,25}$/.test(m) && chans.some(y => y.c.id === c));
        await Promise.all(want.map(async ([c, m]) => { try { const list = await readMessages(env, c); counts[c] = list.filter(x => BigInt(x.id) > BigInt(m) && (x.type === 0 || x.type === 19 || x.type === 20)).length; } catch { /* skip */ } }));
      }
      return json({ canModerate: await canModerate(env,w.user), counts, voice: w.web ? [] : voice, guild: env.GUILD_ID, muted, web: !!w.web, webName: w.web ? (w.user.web_name || null) : null, channels: list.filter(({ c }) => c.id !== NEWS_FEED).map(({ c, p }) => chans.some(x => x.c.id === c.id)
        ? { id: c.id, name: cleanName(c.name), emoji: emojiOf(c.name), group: fx.has(c.id) ? FIXED_GROUP : c.id === '1578340176294453348' || isAnnounce(c) ? '' : (cats[c.parent_id] || ''), topic: c.topic || '', last: c.last_message_id || null,
          canSend: !!(p & P.SEND) && !muted, canAttach: !!(p & P.ATTACH) && !muted }
        : { id: c.id, name: cleanName(c.name), emoji: emojiOf(c.name), group: fx.has(c.id) ? FIXED_GROUP : c.id === '1578340176294453348' || isAnnounce(c) ? '' : (cats[c.parent_id] || ''), locked: true, canSend: false, canAttach: false }) });
    }
    if (!chans.some(x => x.c.id === ch)) return json({ error: 'nochannel' }, 403);
    const msgs = await readMessages(env, ch);
    // posts this member sent from the site can be deleted by them (J 1:42pm ET 14 Dec)
    let mine = new Set(); try { mine = new Set(((await (await db(env)).prepare('SELECT msg_id FROM chat_posts WHERE uid = ? AND channel = ?').bind(w.user.id, ch).all()).results || []).map(r => r.msg_id)); } catch { /* no posts yet */ }
    // Match only verified site posts or linked Discord IDs. Never return account details.
    const badges = new Map();
    try {
      const ids = [...new Set(msgs.filter(m => !m.webhook_id && !m.author?.bot).map(m => m.author?.id).filter(Boolean))];
      const posts = msgs.filter(m => m.webhook_id).map(m => m.id);
      const marks = a => a.map(() => '?').join(',') || 'NULL';
      if (ids.length + posts.length) {
        const sql = 'SELECT u.email,u.discord_id,NULL AS post,s.active FROM users u LEFT JOIN staff s ON s.email=lower(u.email) WHERE u.discord_id IN (' + marks(ids) + ')' +
          ' UNION ALL SELECT u.email,NULL,p.msg_id,s.active FROM chat_posts p JOIN users u ON u.id=p.uid LEFT JOIN staff s ON s.email=lower(u.email) WHERE p.channel=? AND p.msg_id IN (' + marks(posts) + ')';
        const rows = await (await db(env)).prepare(sql).bind(...ids,ch,...posts).all();
        for (const r of rows.results || []) {
          const badge = isAdmin(env,r) ? 'Admin' : r.active === 1 ? 'Staff' : '';
          if (badge) badges.set(r.post ? 'p'+r.post : 'd'+r.discord_id,badge);
        }
      }
    } catch { /* Optional badges must never block chat. */ }
    return json({ channel: ch, messages: msgs.filter(m => m.type === 0 || m.type === 19 || m.type === 20).map(m => { const x = shapeMessage(m, names); x.author.badge = badges.get(m.webhook_id ? 'p'+m.id : 'd'+m.author?.id) || ''; if (mine.has(m.id)) x.mine = true; return x; }).reverse() });
  } catch (e) { return json({ error: 'discord', detail: String(e.message || e) }, 502); }
}

export async function onRequestPost(context) {
  const { env, request } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const w = await who(context); if (w.err) return w.err;
  const f = await request.formData();
  if (f.get('action') === 'name') {
    if (!w.web) return json({ error: 'hasdiscord' }, 400);
    const n = webName(f.get('name'));
    if (!n) return json({ error: 'badname' }, 400);
    if (/discord|clyde|admin|mod|jpeezy|1ndicators|1indicators|support/i.test(n)) return json({ error: 'takenname' }, 400);
    const d0 = await db(env);
    const taken = await d0.prepare('SELECT id FROM users WHERE lower(web_name) = lower(?) AND id != ?').bind(n, w.user.id).first();
    if (taken) return json({ error: 'takenname' }, 400);
    await updateUser(env, w.user.id, { web_name: n });
    return json({ ok: true, webName: n });
  }
  if (f.get('action') === 'delete') { // own post or authorized channel moderation
    const ch = String(f.get('ch') || ''), mid = String(f.get('msg') || '');
    if (!/^\d{5,25}$/.test(ch) || !/^\d{5,25}$/.test(mid)) return json({ error: 'bad' }, 400);
    const d = await db(env);
    const row = await d.prepare('SELECT id, uid FROM chat_posts WHERE channel = ? AND msg_id = ?').bind(ch,mid).first().catch(()=>null);
    if (!row || row.uid !== w.user.id) {
      if (!(await canModerate(env,w.user))) return json({error:'notyours'},403);
      const {chans} = await visible(env,w.member);
      if (ch === NEWS_FEED || !chans.some(x=>x.c.id === ch)) return json({error:'nochannel'},403);
    }
    // Only use our webhook for a post recorded as sent through this site.
    const hook = row ? await webhookFor(env,ch).catch(()=>null) : null;
    let r = hook ? await fetch(`https://discord.com/api/v10/webhooks/${hook.id}/${hook.token}/messages/${mid}`,{method:'DELETE'}).catch(()=>null) : null;
    if (r?.status !== 204) r = await fetch(`https://discord.com/api/v10/channels/${ch}/messages/${mid}`,{method:'DELETE',headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN}}).catch(()=>null);
    if (!r || (r.status !== 204 && !(r.status === 404 && (await r.json().catch(()=>({}))).code === 10008))) return json({error:r?.status === 403?'permission':'discord'},502);
    if (row) await d.prepare('DELETE FROM chat_posts WHERE id = ?').bind(row.id).run();
    await bust(`msgs/${ch}/50`);
    return json({ ok: true });
  }
  if (f.get('action') === 'edit') { // edit your own site post (J 7:51pm ET 14 Dec); a reply keeps its "↪ name: …" line
    if (w.user.chat_muted || timedOut(w.member)) return json({ error: 'muted' }, 403);
    const ch = String(f.get('ch') || ''), mid = String(f.get('msg') || ''), text = String(f.get('text') || '').trim();
    if (!/^\d{5,25}$/.test(ch) || !/^\d{5,25}$/.test(mid)) return json({ error: 'bad' }, 400);
    if (!text) return json({ error: 'empty' }, 400);
    if (/(discord\.gg|discord(app)?\.com\/invite)\//i.test(text)) return json({ error: 'invite' }, 400);
    const blk = String(env.CHAT_BLOCK || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
    if (blk.some(b => text.toLowerCase().includes(b))) return json({ error: 'blocked' }, 400);
    const d = await db(env);
    const row = await d.prepare('SELECT id FROM chat_posts WHERE uid = ? AND channel = ? AND msg_id = ?').bind(w.user.id, ch, mid).first().catch(() => null);
    if (!row) return json({ error: 'notyours' }, 403);
    const hook = await webhookFor(env, ch).catch(() => null); if (!hook) return json({ error: 'discord', detail: 'no webhook' }, 502);
    const url = `https://discord.com/api/v10/webhooks/${hook.id}/${hook.token}/messages/${mid}`;
    const g = await fetch(url); if (!g.ok) return json({ error: g.status === 404 ? 'gone' : 'discord', detail: 'get ' + g.status }, g.status === 404 ? 404 : 502);
    const old = await g.json(), pre = (/^-# ↪ [^\n]*\n/.exec(old.content || '') || [''])[0];
    const content = pre + text; if (content.length > 2000) return json({ error: 'long' }, 400);
    const r = await fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content, allowed_mentions: { parse: [] } }) });
    if (!r.ok) return json({ error: 'discord', detail: 'edit ' + r.status }, 502);
    await d.prepare('UPDATE chat_posts SET text = ? WHERE id = ?').bind(text.slice(0, 2000), row.id).run();
    await bust(`msgs/${ch}/50`);
    const x = shapeMessage(await r.json(), {}); x.mine = true;
    return json({ ok: true, message: x });
  }
  if (w.user.chat_muted) return json({ error: 'muted' }, 403);
  if (w.web && !w.user.web_name) return json({ error: 'needname' }, 400);
  const ch = String(f.get('ch') || ''), text = String(f.get('text') || '').trim(), file = f.get('file');
  const hasFile = file && typeof file === 'object' && file.size > 0;
  if (!text && !hasFile) return json({ error: 'empty' }, 400);
  if (text.length > 2000) return json({ error: 'long' }, 400);
  if (hasFile && (file.size > MAX_FILE || !/^image\/(png|jpe?g|gif|webp)$/.test(file.type))) return json({ error: 'file' }, 400);
  if (/(discord\.gg|discord(app)?\.com\/invite)\//i.test(text)) return json({ error: 'invite' }, 400);
  const block = String(env.CHAT_BLOCK || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (block.some(b => text.toLowerCase().includes(b))) return json({ error: 'blocked' }, 400);
  if (timedOut(w.member)) return json({ error: 'muted' }, 403);

  const { chans } = await visible(env, w.member);
  const it = chans.find(x => x.c.id === ch);
  if (!it || !(it.p & P.SEND)) return json({ error: 'nosend' }, 403);
  if (hasFile && !(it.p & P.ATTACH)) return json({ error: 'noattach' }, 403);

  const d = await db(env), now = Math.floor(Date.now() / 1000);
  await d.prepare('CREATE TABLE IF NOT EXISTS chat_posts (id TEXT PRIMARY KEY, uid TEXT, discord_id TEXT, channel TEXT, msg_id TEXT, at INTEGER, text TEXT, file TEXT)').run();
  const recent = await d.prepare('SELECT COUNT(*) AS n FROM chat_posts WHERE uid = ? AND at > ?').bind(w.user.id, now - 60).first();
  if ((recent?.n || 0) >= PER_MIN) return json({ error: 'slow' }, 429);

  const u = w.member.user || { id: w.user.discord_id, avatar: w.user.discord_avatar };
  const name = w.web ? hookName(w.user.web_name + ' · web') : hookName(w.member.nick || u.global_name || w.user.discord_name || u.username);
  const avatar = w.web ? (env.SITE_URL || 'https://1indicators.com') + '/assets/emblem-green.png' : avatarUrl({ id: u.id, avatar: u.avatar }, 128);
  let content = text, mentions = { parse: [] };
  const rid = String(f.get('reply') || '');
  if (/^\d{5,25}$/.test(rid)) { // reply to a message (J 5:02pm ET 13 Dec)
    let t = (await readMessages(env, ch).catch(() => [])).find(x => x.id === rid);
    if (!t) t = await dget(env, `/channels/${ch}/messages/${rid}`).catch(() => null);
    if (!t) return json({ error: 'noreply' }, 400);
    const rl = replyLine(env.GUILD_ID, ch, t);
    content = rl.line + text; if (rl.ping) mentions = { parse: [], users: [rl.ping] };
    if (content.length > 2000) return json({ error: 'long' }, 400);
  }
  const payload = { content, username: name, avatar_url: avatar, allowed_mentions: mentions };
  const send = async hook => {
    const fd = new FormData();
    fd.append('payload_json', JSON.stringify(payload));
    if (hasFile) fd.append('files[0]', file, String(file.name || 'image').replace(/[^\w.-]/g, '_').slice(0, 60));
    return fetch(`https://discord.com/api/v10/webhooks/${hook.id}/${hook.token}?wait=true`, { method: 'POST', body: fd });
  };
  let r;
  try {
    r = await send(await webhookFor(env, ch));
    if (r.status === 404 || r.status === 401) r = await send(await webhookFor(env, ch, true)); // webhook was deleted in Discord
  } catch (e) { return json({ error: 'discord', detail: String(e.message || e) }, 502); }
  if (!r.ok) return json({ error: 'discord', detail: 'post ' + r.status }, 502);
  const m = await r.json();
  await d.prepare('INSERT INTO chat_posts (id, uid, discord_id, channel, msg_id, at, text, file) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), w.user.id, w.user.discord_id || null, ch, m.id, now, text.slice(0, 2000), hasFile ? String(file.name || 'image') : null).run();
  await bust(`msgs/${ch}/50`);
  // site-only members (no Discord linked) earn site XP; the Discord level bot doesn't count webhook posts (J 1:36pm ET 14 Dec)
  let xp = 0; if (!w.user.discord_id) { try { xp = await awardWebXp(d, w.user.id, now); } catch { /* XP is a bonus */ } }
  return json({ ok: true, message: shapeMessage(m), xp });
}
